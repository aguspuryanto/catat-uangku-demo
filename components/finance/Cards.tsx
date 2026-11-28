import React from 'react';
import {
  AlertTriangle, CheckCircle2, Eye, EyeOff, HeartPulse, MoreHorizontal, OctagonAlert, Pencil, Trash2, type LucideIcon,
} from 'lucide-react';
import type { Account, Goal } from '../../types';
import { Badge, Card, CategoryIcon, Money, ProgressBar, Trend } from '../ui/Display';
import { ACCOUNT_TYPES, GOAL_TYPES } from '../../lib/catalog';
import { formatCompact, formatDate, formatRupiah, MONTHS_LONG } from '../../lib/format';
import { goalProjection, type BudgetUsage, type HealthResult } from '../../lib/finance';
import { useData } from '../../store/data';
import { useSettings } from '../../store/settings';

// ---------- SummaryCard ----------

export const SummaryCard: React.FC<{
  label: string;
  value: number;
  icon: LucideIcon;
  tone: 'income' | 'expense' | 'neutral';
  change?: number | null;
  goodWhenUp?: boolean;
  signed?: boolean;
}> = ({ label, value, icon: Icon, tone, change, goodWhenUp = true, signed }) => {
  const { settings } = useSettings();
  const iconCls = {
    income: 'bg-income-soft text-income',
    expense: 'bg-expense-soft text-expense',
    neutral: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
  }[tone];
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${iconCls}`} aria-hidden>
          <Icon size={16} />
        </span>
      </div>
      <Money value={value} signed={signed} hidden={settings.hideBalance} className="mt-2 text-xl font-bold tracking-tight text-ink sm:text-2xl" />
      {change !== undefined && <Trend value={change} goodWhenUp={goodWhenUp} className="mt-2" />}
    </Card>
  );
};

// ---------- BalanceCard ----------

export const BalanceCard: React.FC<{ balance: number; change: number | null; accountsCount: number; onAccounts?: () => void }> = ({
  balance,
  change,
  accountsCount,
  onAccounts,
}) => {
  const { settings, update } = useSettings();
  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-navy p-5 text-white shadow-sm dark:bg-[#0f1a2e] dark:ring-1 dark:ring-white/5">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" aria-hidden />
      <div className="relative">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-300">Total saldo</p>
          <button
            onClick={() => update({ hideBalance: !settings.hideBalance })}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label={settings.hideBalance ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
          >
            {settings.hideBalance ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <Money value={balance} hidden={settings.hideBalance} className="mt-2 block text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]" />
      </div>
      <div className="relative mt-5 flex items-center justify-between gap-2 text-sm">
        {change === null ? (
          <span className="text-slate-400">Semua akun & transaksi</span>
        ) : (
          <span className="text-slate-300">
            <span className={change >= 0 ? 'font-semibold text-emerald-300' : 'font-semibold text-red-300'}>
              {change >= 0 ? '▲' : '▼'} {Math.abs(change).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
            </span>{' '}
            periode ini
          </span>
        )}
        {onAccounts && (
          <button onClick={onAccounts} className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/15">
            {accountsCount ? `${accountsCount} akun` : 'Kelola akun'}
          </button>
        )}
      </div>
    </div>
  );
};

// ---------- BudgetProgress ----------

export const budgetTone = (u: BudgetUsage) => (u.status === 'over' ? 'danger' : u.status === 'warning' ? 'warning' : 'success');

export const BudgetStatusBadge: React.FC<{ usage: BudgetUsage }> = ({ usage }) =>
  usage.status === 'over' ? (
    <Badge tone="danger" icon={OctagonAlert}>
      Over budget
    </Badge>
  ) : usage.status === 'warning' ? (
    <Badge tone="warning" icon={AlertTriangle}>
      Hampir habis
    </Badge>
  ) : (
    <Badge tone="success" icon={CheckCircle2}>
      Aman
    </Badge>
  );

export const BudgetProgress: React.FC<{ usage: BudgetUsage; compact?: boolean; onEdit?: () => void; onDelete?: () => void; onOpen?: () => void }> = ({
  usage,
  compact,
  onEdit,
  onDelete,
  onOpen,
}) => {
  const { categoryByName } = useData();
  const cat = categoryByName(usage.budget.category);
  const pct = Math.round(usage.ratio * 100);
  return (
    <div className={compact ? 'py-2.5' : 'card p-4'}>
      <div className="flex items-center gap-3">
        <CategoryIcon category={cat} size={compact ? 'sm' : 'md'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            {onOpen ? (
              <button onClick={onOpen} className="truncate text-left text-[15px] font-medium text-ink hover:underline">
                {cat.name}
              </button>
            ) : (
              <p className="truncate text-[15px] font-medium text-ink">{cat.name}</p>
            )}
            {compact ? (
              <span className={`num shrink-0 text-sm font-semibold ${usage.status === 'over' ? 'text-expense' : usage.status === 'warning' ? 'text-warning' : 'text-ink-2'}`}>{pct}%</span>
            ) : (
              <BudgetStatusBadge usage={usage} />
            )}
          </div>
          <p className="num text-[13px] text-muted">
            {formatRupiah(usage.spent)} dari {formatRupiah(usage.budget.amount)}
          </p>
        </div>
        {(onEdit || onDelete) && (
          <div className="flex shrink-0 gap-0.5">
            {onEdit && (
              <button onClick={onEdit} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink" aria-label={`Edit anggaran ${cat.name}`}>
                <Pencil size={15} />
              </button>
            )}
            {onDelete && (
              <button onClick={onDelete} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-expense" aria-label={`Hapus anggaran ${cat.name}`}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>
      <ProgressBar value={usage.ratio} tone={budgetTone(usage)} label={`Pemakaian anggaran ${cat.name}`} className="mt-3" />
      {!compact && (
        <p className={`num mt-2 text-[13px] ${usage.remaining < 0 ? 'font-medium text-expense' : 'text-muted'}`}>
          {usage.remaining < 0 ? `Lebih ${formatRupiah(-usage.remaining)}` : `Sisa ${formatRupiah(usage.remaining)}`} · {pct}% terpakai
        </p>
      )}
    </div>
  );
};

// ---------- AccountCard ----------

export const AccountCard: React.FC<{
  account: Account | null;
  balance: number;
  inflow: number;
  outflow: number;
  onOpen: () => void;
  onMenu?: () => void;
}> = ({ account, balance, inflow, outflow, onOpen, onMenu }) => {
  const { settings } = useSettings();
  const meta = account ? ACCOUNT_TYPES[account.type] : { label: 'Transaksi lama', icon: MoreHorizontal };
  const Icon = meta.icon;
  const color = account?.color || '#64748b';
  return (
    <div className={`card group relative p-4 transition-shadow hover:shadow-md ${account?.archived ? 'opacity-60' : ''}`}>
      <button onClick={onOpen} className="absolute inset-0 rounded-2xl" aria-label={`Lihat riwayat ${account?.name ?? 'Tanpa akun'}`} />
      <div className="flex items-start justify-between">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${color}1f`, color }} aria-hidden>
          <Icon size={18} />
        </span>
        <div className="flex items-center gap-1">
          {account?.archived && <Badge>Diarsipkan</Badge>}
          {onMenu && (
            <button onClick={onMenu} className="relative z-10 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink" aria-label={`Edit akun ${account?.name}`}>
              <Pencil size={15} />
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 truncate text-[15px] font-semibold text-ink">{account?.name ?? 'Tanpa akun'}</p>
      <p className="text-xs text-muted">{meta.label}</p>
      <Money value={balance} hidden={settings.hideBalance} className={`mt-3 block text-xl font-bold tracking-tight ${balance < 0 ? 'text-expense' : 'text-ink'}`} />
      <div className="mt-3 flex gap-3 border-t border-line pt-3 text-xs">
        <span className="text-muted">
          Masuk <span className="num font-semibold text-income">{formatCompact(inflow)}</span>
        </span>
        <span className="text-muted">
          Keluar <span className="num font-semibold text-expense">{formatCompact(outflow)}</span>
        </span>
      </div>
    </div>
  );
};

// ---------- FinancialGoalCard ----------

export const FinancialGoalCard: React.FC<{ goal: Goal; onContribute: () => void; onEdit: () => void; onDelete: () => void }> = ({
  goal,
  onContribute,
  onEdit,
  onDelete,
}) => {
  const p = goalProjection(goal);
  const meta = GOAL_TYPES[goal.type] ?? GOAL_TYPES.saving;
  const Icon = meta.icon;
  const color = goal.color || '#059669';
  const done = p.remaining === 0;
  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${color}1f`, color }} aria-hidden>
            <Icon size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink">{goal.name}</p>
            <p className="text-xs text-muted">{meta.label}</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-0.5">
          <button onClick={onEdit} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink" aria-label={`Edit target ${goal.name}`}>
            <Pencil size={15} />
          </button>
          <button onClick={onDelete} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-expense" aria-label={`Hapus target ${goal.name}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div>
          <Money value={goal.currentAmount} className="text-xl font-bold tracking-tight text-ink" />
          <p className="num text-xs text-muted">dari {formatRupiah(goal.targetAmount)}</p>
        </div>
        <span className="num text-lg font-bold" style={{ color }}>
          {Math.round(p.progress * 100)}%
        </span>
      </div>
      <ProgressBar value={p.progress} color={color} className="mt-2" label={`Progres ${goal.name}`} />

      <div className="mt-4 space-y-1.5 text-[13px]">
        {done ? (
          <p className="flex items-center gap-1.5 font-medium text-income">
            <CheckCircle2 size={14} /> Target tercapai 🎉
          </p>
        ) : (
          <>
            <Row label="Kurang" value={formatRupiah(p.remaining)} />
            {goal.deadline && <Row label="Tenggat" value={formatDate(goal.deadline, 'medium')} />}
            {p.requiredPerMonth !== null && <Row label="Perlu / bulan" value={formatRupiah(p.requiredPerMonth)} />}
            <Row
              label="Estimasi tercapai"
              value={p.eta ? `${MONTHS_LONG[p.eta.getMonth()]} ${p.eta.getFullYear()}` : 'Mulai menabung dulu'}
              tone={goal.deadline && p.eta && !p.onTrack ? 'text-warning' : undefined}
            />
          </>
        )}
      </div>
      <button
        onClick={onContribute}
        className="mt-4 h-10 w-full rounded-lg border border-line text-sm font-semibold text-ink transition-colors hover:bg-subtle"
      >
        Tambah / tarik dana
      </button>
    </Card>
  );
};

const Row: React.FC<{ label: string; value: string; tone?: string }> = ({ label, value, tone }) => (
  <div className="flex justify-between gap-3">
    <span className="text-muted">{label}</span>
    <span className={`num font-medium ${tone ?? 'text-ink'}`}>{value}</span>
  </div>
);

// ---------- Financial health ----------

export const HealthIndicator: React.FC<{ health: HealthResult }> = ({ health }) => {
  const color = { good: '#16a34a', fair: '#d97706', poor: '#dc2626', none: '#94a3b8' }[health.level];
  const r = 34;
  const circ = 2 * Math.PI * r;
  return (
    <Card>
      <div className="mb-4 flex items-center gap-2">
        <HeartPulse size={18} className="text-brand-600 dark:text-brand-400" aria-hidden />
        <h3 className="text-[15px] font-semibold text-ink">Kesehatan finansial</h3>
      </div>
      {health.level === 'none' ? (
        <p className="text-sm text-muted">Catat beberapa transaksi untuk melihat skor kesehatan finansial Anda.</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`Skor ${health.score} dari 100, ${health.label}`}>
              <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
                <circle cx="40" cy="40" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
                <circle cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - health.score / 100)} className="transition-[stroke-dashoffset] duration-700" />
              </svg>
              <span className="num absolute inset-0 flex items-center justify-center text-xl font-bold text-ink">{health.score}</span>
            </div>
            <div>
              <p className="text-lg font-bold" style={{ color }}>
                {health.label}
              </p>
              <p className="text-sm text-muted">Skor dari {health.factors.length} indikator utama</p>
            </div>
          </div>
          <ul className="mt-4 space-y-3">
            {health.factors.map((f) => (
              <li key={f.label}>
                <div className="flex justify-between text-[13px]">
                  <span className="text-ink-2" title={f.hint}>
                    {f.label}
                  </span>
                  <span className="num font-semibold text-ink">{f.value}</span>
                </div>
                <ProgressBar value={f.score / 100} tone={f.score >= 70 ? 'success' : f.score >= 45 ? 'warning' : 'danger'} className="mt-1.5 h-1.5" label={f.label} />
                <p className="mt-1 text-xs text-muted">{f.hint}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
};
