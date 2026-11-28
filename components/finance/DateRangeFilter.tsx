import React, { useEffect, useRef, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { PRESET_LABELS, formatRange, getPresetRange, type DateRange, type PeriodPreset } from '../../lib/period';
import { toISODate, toLocalDate } from '../../lib/format';
import { useSettings } from '../../store/settings';
import Button from '../ui/Button';
import { Input } from '../ui/Field';

export interface PeriodValue {
  preset: PeriodPreset;
  range: DateRange;
}

export const usePeriod = (initial: PeriodPreset = 'month') => {
  const { settings } = useSettings();
  const [preset, setPreset] = useState<PeriodPreset>(initial);
  const [custom, setCustom] = useState<DateRange | null>(null);
  const range = preset === 'custom' && custom ? custom : getPresetRange(preset === 'custom' ? 'month' : preset, settings.periodStartDay);
  return {
    value: { preset, range } as PeriodValue,
    setPreset,
    setCustom: (r: DateRange) => {
      setCustom(r);
      setPreset('custom');
    },
  };
};

interface Props {
  value: PeriodValue;
  onPreset: (p: PeriodPreset) => void;
  onCustom: (r: DateRange) => void;
  presets?: PeriodPreset[];
}

/** DateRangeFilter — preset cepat + rentang kustom. */
const DateRangeFilter: React.FC<Props> = ({ value, onPreset, onCustom, presets = ['today', 'week', 'month', 'year', 'custom'] }) => {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(toISODate(value.range.start));
  const [to, setTo] = useState(toISODate(value.range.end));
  const [error, setError] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setFrom(toISODate(value.range.start));
    setTo(toISODate(value.range.end));
    setError('');
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const apply = () => {
    if (!from || !to) return setError('Isi kedua tanggal.');
    const s = toLocalDate(from);
    const e = toLocalDate(to);
    if (s > e) return setError('Tanggal awal harus sebelum tanggal akhir.');
    onCustom({ start: s, end: e });
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-1.5 sm:items-end" ref={ref}>
      <div className="relative">
        <div role="group" aria-label="Filter periode" className="scrollbar-none flex max-w-full gap-1 overflow-x-auto rounded-xl bg-subtle p-1">
          {presets.map((p) => {
            const active = value.preset === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                aria-expanded={p === 'custom' ? open : undefined}
                onClick={() => (p === 'custom' ? setOpen((o) => !o) : onPreset(p))}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                  active ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                }`}
              >
                {p === 'custom' && <CalendarRange size={14} aria-hidden />}
                {PRESET_LABELS[p]}
              </button>
            );
          })}
        </div>
        {open && (
          <div className="dialog-in absolute right-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-pop)]" role="dialog" aria-label="Rentang tanggal kustom">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-muted">
                Dari
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-10 px-2.5 text-sm" />
              </label>
              <label className="text-xs font-medium text-muted">
                Sampai
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 h-10 px-2.5 text-sm" />
              </label>
            </div>
            {error && <p className="mt-2 text-xs text-expense">{error}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button size="sm" onClick={apply}>
                Terapkan
              </Button>
            </div>
          </div>
        )}
      </div>
      <p className="px-1 text-xs text-muted">{formatRange(value.range)}</p>
    </div>
  );
};

export default DateRangeFilter;
