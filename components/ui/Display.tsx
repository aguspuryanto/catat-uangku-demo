import React from 'react';
import { ArrowDownRight, ArrowUpRight, Database, type LucideIcon } from 'lucide-react';
import { getCategoryIcon } from '../../lib/catalog';
import type { Category } from '../../types';
import { formatPercent } from '../../lib/format';
import { useRouter } from '../../store/router';

// ---------- Card ----------

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }> = ({
  className = '',
  padded = true,
  children,
  ...rest
}) => (
  <div className={`card ${padded ? 'p-4 sm:p-5' : ''} ${className}`} {...rest}>
    {children}
  </div>
);

export const CardHeader: React.FC<{ title: string; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string }> = ({
  title,
  subtitle,
  action,
  className = 'mb-4',
}) => (
  <div className={`flex items-start justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

// ---------- PageHeader ----------

export const PageHeader: React.FC<{ title: string; description?: string; actions?: React.ReactNode }> = ({ title, description, actions }) => (
  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
      {description && <p className="mt-1 text-[15px] text-muted">{description}</p>}
    </div>
    {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

// ---------- Badge ----------

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
const TONES: Record<Tone, string> = {
  neutral: 'bg-subtle text-ink-2',
  success: 'bg-income-soft text-income',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-expense-soft text-expense',
  info: 'bg-transfer-soft text-transfer',
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
};

export const Badge: React.FC<{ tone?: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string }> = ({
  tone = 'neutral',
  icon: Icon,
  children,
  className = '',
}) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`}>
    {Icon && <Icon size={12} aria-hidden />}
    {children}
  </span>
);

// ---------- Progress ----------

export const ProgressBar: React.FC<{ value: number; tone?: 'brand' | 'success' | 'warning' | 'danger'; label?: string; className?: string; color?: string }> = ({
  value,
  tone = 'brand',
  label,
  className = '',
  color,
}) => {
  const pct = Math.max(0, Math.min(100, value * 100));
  const bar = { brand: 'bg-brand-500', success: 'bg-income', warning: 'bg-amber-500', danger: 'bg-expense' }[tone];
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`h-2 w-full overflow-hidden rounded-full bg-subtle ${className}`}
    >
      <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${color ? '' : bar}`} style={{ width: `${pct}%`, background: color }} />
    </div>
  );
};

// ---------- CategoryIcon ----------

export const CategoryIcon: React.FC<{ category: Pick<Category, 'icon' | 'color'>; size?: 'sm' | 'md' | 'lg' }> = ({ category, size = 'md' }) => {
  const Icon = getCategoryIcon(category.icon);
  const box = { sm: 'h-8 w-8 rounded-lg', md: 'h-10 w-10 rounded-xl', lg: 'h-12 w-12 rounded-xl' }[size];
  const icon = { sm: 16, md: 18, lg: 22 }[size];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${box}`}
      style={{ backgroundColor: `${category.color}1f`, color: category.color }}
      aria-hidden
    >
      <Icon size={icon} />
    </span>
  );
};

// ---------- Trend ----------

/** Perubahan vs periode sebelumnya. `goodWhenUp=false` untuk pengeluaran. */
export const Trend: React.FC<{ value: number | null; goodWhenUp?: boolean; className?: string }> = ({ value, goodWhenUp = true, className = '' }) => {
  if (value === null) return <span className={`text-xs text-muted ${className}`}>Tidak ada pembanding</span>;
  const up = value >= 0;
  const good = up === goodWhenUp;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${className}`}>
      <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold ${value === 0 ? 'bg-subtle text-muted' : good ? 'bg-income-soft text-income' : 'bg-expense-soft text-expense'}`}>
        <Icon size={12} aria-hidden />
        {formatPercent(Math.abs(value), Math.abs(value) < 10 ? 1 : 0)}
      </span>
      <span className="text-muted">vs periode lalu</span>
    </span>
  );
};

// ---------- EmptyState ----------

export const EmptyState: React.FC<{ icon: LucideIcon; title: string; description?: string; action?: React.ReactNode; compact?: boolean }> = ({
  icon: Icon,
  title,
  description,
  action,
  compact,
}) => (
  <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-8' : 'py-14'}`}>
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
      <Icon size={26} aria-hidden />
    </div>
    <p className="text-base font-semibold text-ink">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

// ---------- Skeleton ----------

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => <div className={`skeleton ${className}`} aria-hidden />;

/** LoadingSkeleton — kerangka halaman generik saat data dimuat. */
export const PageSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Memuat data">
    <div className="space-y-2">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="card space-y-3 p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card p-5 lg:col-span-2">
        <Skeleton className="h-64 w-full" />
      </div>
      <div className="card space-y-4 p-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ---------- Banner migrasi ----------

export const SchemaBanner: React.FC<{ feature: string }> = ({ feature }) => {
  const { navigate } = useRouter();
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-300/60 bg-warning-soft p-4 sm:flex-row sm:items-center">
      <Database size={20} className="shrink-0 text-warning" aria-hidden />
      <div className="flex-1 text-sm">
        <p className="font-semibold text-ink">{feature} membutuhkan pembaruan database</p>
        <p className="mt-0.5 text-muted">
          Jalankan migrasi <code className="rounded bg-surface px-1 py-0.5 text-xs">001_redesign_modules.sql</code> sekali di Supabase. Data
          yang sudah ada tidak diubah.
        </p>
      </div>
      <button
        onClick={() => navigate('pengaturan', { tab: 'data' })}
        className="self-start rounded-lg bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-subtle sm:self-center"
      >
        Lihat caranya
      </button>
    </div>
  );
};

// ---------- Stat ----------

export const Money: React.FC<{ value: number; className?: string; hidden?: boolean; signed?: boolean }> = ({ value, className = '', hidden, signed }) => {
  if (hidden) return <span className={`num ${className}`}>Rp ••••••</span>;
  const abs = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(Math.abs(value)));
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  return <span className={`num ${className}`}>{`${sign}Rp ${abs}`}</span>;
};
