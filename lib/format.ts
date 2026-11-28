const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** Rp 1.250.000 */
export const formatRupiah = (amount: number): string =>
  rupiahFormatter.format(Math.round(amount || 0)).replace(/ /g, ' ');

/** +Rp 1.250.000 / −Rp 1.250.000 */
export const formatSigned = (amount: number): string =>
  `${amount < 0 ? '−' : '+'}${formatRupiah(Math.abs(amount))}`;

/** Rp 1,2 jt — untuk sumbu grafik & ruang sempit. */
export const formatCompact = (amount: number): string => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  const fmt = (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  if (abs >= 1e12) return `${sign}Rp ${fmt(abs / 1e12)} T`;
  if (abs >= 1e9) return `${sign}Rp ${fmt(abs / 1e9)} M`;
  if (abs >= 1e6) return `${sign}Rp ${fmt(abs / 1e6)} jt`;
  if (abs >= 1e3) return `${sign}Rp ${fmt(abs / 1e3)} rb`;
  return `${sign}Rp ${fmt(abs)}`;
};

/** Format angka saat mengetik: "1250000" → "1.250.000" */
export const formatNumberInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return numberFormatter.format(Number(digits));
};

export const parseNumberInput = (formatted: string): number => {
  const digits = formatted.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
};

export const formatPercent = (value: number, digits = 0): string => {
  const rounded = Number(value.toFixed(digits)) || 0; // hindari "-0%"
  return `${rounded.toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
};

// ---------- Tanggal ----------

/**
 * Ubah string tanggal dari DB menjadi Date lokal.
 * 'YYYY-MM-DD' diperlakukan sebagai tanggal lokal (bukan UTC) agar tidak bergeser hari.
 */
export const toLocalDate = (value: string | Date): Date => {
  if (value instanceof Date) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const dt = new Date(value);
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

/** Date → 'YYYY-MM-DD' (lokal) */
export const toISODate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const todayISO = (): string => toISODate(new Date());

export const formatDate = (value: string | Date, style: 'short' | 'medium' | 'long' | 'full' = 'medium'): string => {
  const d = toLocalDate(value);
  const opts: Record<string, Intl.DateTimeFormatOptions> = {
    short: { day: 'numeric', month: 'short' },
    medium: { day: 'numeric', month: 'short', year: 'numeric' },
    long: { day: 'numeric', month: 'long', year: 'numeric' },
    full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  };
  return d.toLocaleDateString('id-ID', opts[style]);
};

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Label grup tanggal di daftar transaksi: "Hari ini", "Kemarin", "Senin, 3 Nov 2026" */
export const formatDayHeading = (iso: string): string => {
  const d = toLocalDate(iso);
  const today = toLocalDate(todayISO());
  const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
};

export const greeting = (date = new Date()): string => {
  const h = date.getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
};
