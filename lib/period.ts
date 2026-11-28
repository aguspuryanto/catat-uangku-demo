import { MONTHS_LONG, MONTHS_SHORT, toISODate, toLocalDate } from './format';

/**
 * Periode keuangan.
 *
 * Aplikasi existing memakai "periode gajian" 29 → 28 (start day = 29).
 * Logika ini digeneralisasi: startDay bisa diatur di Pengaturan (default 29),
 * dan perilakunya identik dengan implementasi lama untuk startDay = 29
 * (termasuk kasus Februari, karena new Date() menggulirkan tanggal yang overflow).
 */

export interface DateRange {
  start: Date; // inklusif, jam 00:00 lokal
  end: Date; // inklusif, jam 00:00 lokal
}

export type PeriodPreset = 'today' | 'week' | 'month' | 'year' | 'custom';

export const PRESET_LABELS: Record<PeriodPreset, string> = {
  today: 'Hari ini',
  week: 'Minggu ini',
  month: 'Bulan ini',
  year: 'Tahun ini',
  custom: 'Custom',
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Awal siklus untuk "bulan" (year, month) — overflow dibiarkan seperti implementasi lama. */
const cycleStartFor = (year: number, month: number, startDay: number) => new Date(year, month, startDay);

/**
 * Siklus yang memuat tanggal `ref`, digeser `offset` siklus (0 = aktif, -1 = sebelumnya).
 */
export const getCycle = (ref: Date, startDay: number, offset = 0): DateRange => {
  const r = startOfDay(ref);
  if (startDay <= 1) {
    const start = new Date(r.getFullYear(), r.getMonth() + offset, 1);
    return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 0) };
  }
  let y = r.getFullYear();
  let m = r.getMonth();
  if (r < cycleStartFor(y, m, startDay)) m -= 1;
  m += offset;
  const start = cycleStartFor(y, m, startDay);
  const end = addDays(cycleStartFor(y, m + 1, startDay), -1);
  return { start, end };
};

/** Label siklus berdasarkan bulan tanggal akhir (sama seperti label "displayMonth" lama). */
export const cycleLabel = (range: DateRange, long = false): string => {
  const months = long ? MONTHS_LONG : MONTHS_SHORT;
  return `${months[range.end.getMonth()]} ${range.end.getFullYear()}`;
};

export const getPresetRange = (preset: PeriodPreset, startDay: number, now = new Date()): DateRange => {
  const today = startOfDay(now);
  switch (preset) {
    case 'today':
      return { start: today, end: today };
    case 'week': {
      const dow = (today.getDay() + 6) % 7; // Senin = 0
      const start = addDays(today, -dow);
      return { start, end: addDays(start, 6) };
    }
    case 'year':
      return { start: new Date(today.getFullYear(), 0, 1), end: new Date(today.getFullYear(), 11, 31) };
    case 'month':
    default:
      return getCycle(today, startDay, 0);
  }
};

const dayCount = (r: DateRange) => Math.round((r.end.getTime() - r.start.getTime()) / 86400000) + 1;

/** Periode pembanding dengan durasi yang sama tepat sebelum `range`. */
export const getPreviousRange = (range: DateRange, preset: PeriodPreset, startDay: number): DateRange => {
  if (preset === 'month') return getCycle(addDays(range.start, -1), startDay, 0);
  if (preset === 'year') {
    const y = range.start.getFullYear() - 1;
    return { start: new Date(y, 0, 1), end: new Date(y, 11, 31) };
  }
  const n = dayCount(range);
  return { start: addDays(range.start, -n), end: addDays(range.start, -1) };
};

export const inRange = (dateStr: string, range: DateRange): boolean => {
  const d = toLocalDate(dateStr);
  return d >= range.start && d <= range.end;
};

export const formatRange = (range: DateRange): string => {
  const sameYear = range.start.getFullYear() === range.end.getFullYear();
  const startOpts: Intl.DateTimeFormatOptions = sameYear
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  const s = range.start.toLocaleDateString('id-ID', startOpts);
  const e = range.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  return toISODate(range.start) === toISODate(range.end) ? e : `${s} – ${e}`;
};

/** N siklus terakhir yang berakhir pada siklus yang memuat `ref` (urut lama → baru). */
export const lastCycles = (ref: Date, startDay: number, count: number): DateRange[] =>
  Array.from({ length: count }, (_, i) => getCycle(ref, startDay, i - (count - 1)));

/** Pembagian rentang menjadi bucket untuk grafik: harian (≤ 62 hari) atau per siklus bulanan. */
export interface Bucket {
  label: string;
  range: DateRange;
}

export const bucketize = (range: DateRange, startDay: number): Bucket[] => {
  const n = dayCount(range);
  if (n <= 62) {
    return Array.from({ length: n }, (_, i) => {
      const d = addDays(range.start, i);
      return {
        label: n <= 7 ? d.toLocaleDateString('id-ID', { weekday: 'short' }) : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`,
        range: { start: d, end: d },
      };
    });
  }
  // Rentang panjang: bucket bulan kalender, dipotong ke batas rentang.
  void startDay;
  const buckets: Bucket[] = [];
  let cursor = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
  let guard = 0;
  while (cursor <= range.end && guard < 240) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    buckets.push({
      label: `${MONTHS_SHORT[cursor.getMonth()]}${range.start.getFullYear() !== range.end.getFullYear() ? ` ${String(cursor.getFullYear()).slice(2)}` : ''}`,
      range: {
        start: cursor < range.start ? range.start : cursor,
        end: monthEnd > range.end ? range.end : monthEnd,
      },
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    guard++;
  }
  return buckets;
};

export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
