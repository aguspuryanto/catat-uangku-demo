import React from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine,
} from 'recharts';
import { useSettings } from '../../store/settings';
import { formatCompact, formatRupiah } from '../../lib/format';

/** Warna grafik per tema (dark mode = step tersendiri, bukan inversi otomatis). */
export const useChartTheme = () => {
  const { resolvedTheme } = useSettings();
  const dark = resolvedTheme === 'dark';
  return {
    income: dark ? '#22c55e' : '#16a34a',
    expense: dark ? '#f87171' : '#dc2626',
    brand: dark ? '#34d399' : '#059669',
    net: dark ? '#60a5fa' : '#2563eb',
    grid: dark ? '#1f2a3c' : '#e2e8f0',
    axis: dark ? '#94a3b8' : '#64748b',
    surface: dark ? '#111827' : '#ffffff',
    cursor: dark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)',
  };
};

// ---------- Tooltip ----------

interface TooltipItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string | number;
  payload?: { fill?: string };
}

const ChartTooltip: React.FC<{ active?: boolean; payload?: TooltipItem[]; label?: string }> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[160px] rounded-xl border border-line bg-surface px-3 py-2.5 text-sm shadow-[var(--shadow-pop)]">
      {label && <p className="mb-1.5 text-xs font-medium text-muted">{label}</p>}
      <div className="space-y-1">
        {payload.map((p) => (
          <div key={String(p.dataKey ?? p.name)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-ink-2">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} aria-hidden />
              {p.name}
            </span>
            <span className="num font-semibold text-ink">{formatRupiah(Number(p.value) || 0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const Legend: React.FC<{ items: { label: string; color: string; dashed?: boolean }[] }> = ({ items }) => (
  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
    {items.map((i) => (
      <li key={i.label} className="flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-sm ${i.dashed ? 'h-0.5 w-3.5 rounded-none' : ''}`} style={{ background: i.color }} aria-hidden />
        {i.label}
      </li>
    ))}
  </ul>
);

const axisProps = (color: string) => ({
  stroke: color,
  fontSize: 11,
  tickLine: false,
  axisLine: false,
});

// ---------- IncomeExpenseChart ----------

export interface FlowPoint {
  label: string;
  income: number;
  expense: number;
  net?: number;
}

/** Pemasukan vs pengeluaran per bucket waktu (bar berpasangan). */
export const IncomeExpenseChart: React.FC<{ data: FlowPoint[]; height?: number; showNet?: boolean }> = ({ data, height = 260, showNet = false }) => {
  const c = useChartTheme();
  const barSize = data.length > 20 ? 6 : data.length > 10 ? 10 : 16;
  return (
    <div>
      <div className="mb-3">
        <Legend
          items={[
            { label: 'Pemasukan', color: c.income },
            { label: 'Pengeluaran', color: c.expense },
            ...(showNet ? [{ label: 'Cash flow bersih', color: c.net, dashed: true }] : []),
          ]}
        />
      </div>
      <div style={{ height }} role="img" aria-label="Grafik pemasukan dan pengeluaran">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 200 }}>
          <ComposedChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="label" {...axisProps(c.axis)} interval="preserveStartEnd" minTickGap={12} dy={6} />
            <YAxis {...axisProps(c.axis)} width={64} tickFormatter={(v) => formatCompact(v).replace('Rp ', '')} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: c.cursor }} />
            <Bar dataKey="income" name="Pemasukan" fill={c.income} radius={[4, 4, 0, 0]} barSize={barSize} />
            <Bar dataKey="expense" name="Pengeluaran" fill={c.expense} radius={[4, 4, 0, 0]} barSize={barSize} />
            {showNet && <ReferenceLine y={0} stroke={c.axis} strokeOpacity={0.4} />}
            {showNet && <Line dataKey="net" name="Cash flow bersih" stroke={c.net} strokeWidth={2} strokeDasharray="4 3" dot={{ r: 3, strokeWidth: 0, fill: c.net }} type="monotone" />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

// ---------- BalanceTrendChart ----------

export const BalanceTrendChart: React.FC<{ data: { label: string; balance: number }[]; height?: number }> = ({ data, height = 220 }) => {
  const c = useChartTheme();
  const id = React.useId().replace(/:/g, '');
  return (
    <div style={{ height }} role="img" aria-label="Grafik tren saldo">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 200 }}>
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`bal-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.brand} stopOpacity={0.22} />
              <stop offset="100%" stopColor={c.brand} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={c.grid} />
          <XAxis dataKey="label" {...axisProps(c.axis)} interval="preserveStartEnd" minTickGap={16} dy={6} />
          <YAxis {...axisProps(c.axis)} width={64} tickFormatter={(v) => formatCompact(v).replace('Rp ', '')} domain={['auto', 'auto']} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: c.axis, strokeDasharray: '3 3' }} />
          <Area type="monotone" dataKey="balance" name="Saldo" stroke={c.brand} strokeWidth={2} fill={`url(#bal-${id})`} activeDot={{ r: 5, strokeWidth: 2, stroke: c.surface }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

// ---------- ExpenseCategoryChart ----------

export type Slice = {
  name: string;
  value: number;
  color: string;
};

/** Donut distribusi + pusat total. Identitas juga dari daftar berlabel di sampingnya. */
export const DonutChart: React.FC<{ data: Slice[]; total: number; centerLabel?: string; size?: number }> = ({ data, total, centerLabel = 'Total', size = 200 }) => {
  const c = useChartTheme();
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} role="img" aria-label={`Diagram distribusi, total ${formatRupiah(total)}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 200 }}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={data.length > 1 ? 1.5 : 0} stroke={c.surface} strokeWidth={2} startAngle={90} endAngle={-270}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs text-muted">{centerLabel}</span>
        <span className="num text-base font-bold text-ink">{formatCompact(total)}</span>
      </div>
    </div>
  );
};

// ---------- Budget vs Actual ----------

export const BudgetVsActualChart: React.FC<{ data: { name: string; budget: number; actual: number }[] }> = ({ data }) => {
  const c = useChartTheme();
  const height = Math.max(180, data.length * 44 + 40);
  return (
    <div>
      <div className="mb-3">
        <Legend items={[{ label: 'Anggaran', color: c.grid === '#e2e8f0' ? '#cbd5e1' : '#334155' }, { label: 'Realisasi', color: c.brand }]} />
      </div>
      <div style={{ height }} role="img" aria-label="Grafik anggaran dibanding realisasi">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 200 }}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid horizontal={false} stroke={c.grid} />
            <XAxis type="number" {...axisProps(c.axis)} tickFormatter={(v) => formatCompact(v).replace('Rp ', '')} />
            <YAxis type="category" dataKey="name" {...axisProps(c.axis)} width={110} tick={{ fontSize: 12, fill: c.axis }} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: c.cursor }} />
            <Bar dataKey="budget" name="Anggaran" fill={c.grid === '#e2e8f0' ? '#cbd5e1' : '#334155'} radius={[0, 4, 4, 0]} barSize={10} />
            <Bar dataKey="actual" name="Realisasi" radius={[0, 4, 4, 0]} barSize={10}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.actual > d.budget ? c.expense : d.actual >= d.budget * 0.8 ? '#f59e0b' : c.brand} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
