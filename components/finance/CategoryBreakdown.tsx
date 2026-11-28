import React, { useMemo } from 'react';
import { PieChart as PieIcon } from 'lucide-react';
import type { Transaction } from '../../types';
import { categoryBreakdown, subCategoryBreakdown, buildActivity, sortByDateDesc } from '../../lib/finance';
import { useData } from '../../store/data';
import { DonutChart } from './Charts';
import { CategoryIcon, EmptyState, Money } from '../ui/Display';
import Modal from '../ui/Modal';
import TransactionList from './TransactionList';
import { formatPercent, formatRupiah } from '../../lib/format';

/** ExpenseCategoryChart — donut distribusi + daftar kategori teratas (berlabel, bukan warna saja). */
export const ExpenseCategoryChart: React.FC<{
  transactions: Transaction[];
  type?: 'income' | 'expense';
  limit?: number;
  onSelect?: (category: string) => void;
  /** Donut di samping daftar (untuk kartu lebar). Default: ditumpuk. */
  horizontal?: boolean;
}> = ({ transactions, type = 'expense', limit = 6, onSelect, horizontal = false }) => {
  const { categoryByName } = useData();
  const slices = useMemo(() => categoryBreakdown(transactions, type), [transactions, type]);
  const total = slices.reduce((s, x) => s + x.value, 0);

  if (!slices.length) {
    return <EmptyState compact icon={PieIcon} title={type === 'expense' ? 'Belum ada pengeluaran' : 'Belum ada pemasukan'} description="Data akan muncul setelah Anda mencatat transaksi pada periode ini." />;
  }

  // Lebih dari `limit` kategori dilipat ke "Lainnya" (tidak membuat warna baru).
  const top = slices.slice(0, limit);
  const rest = slices.slice(limit);
  const chartData = top.map((s) => ({ name: s.name, value: s.value, color: categoryByName(s.name).color }));
  if (rest.length) chartData.push({ name: 'Lainnya', value: rest.reduce((a, b) => a + b.value, 0), color: '#94a3b8' });

  return (
    <div className={`flex flex-col items-center gap-5 ${horizontal ? 'md:flex-row md:items-start' : ''}`}>
      <div className="shrink-0">
        <DonutChart data={chartData} total={total} centerLabel={type === 'expense' ? 'Pengeluaran' : 'Pemasukan'} size={176} />
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1">
        {top.map((s) => {
          const cat = categoryByName(s.name);
          const content = (
            <>
              <CategoryIcon category={cat} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2">
                  <span className="truncate text-sm font-medium text-ink">{s.name}</span>
                  <Money value={s.value} className="shrink-0 text-sm font-semibold text-ink" />
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
                    <div className="h-full rounded-full" style={{ width: `${s.share * 100}%`, background: cat.color }} />
                  </div>
                  <span className="num w-10 text-right text-xs text-muted">{formatPercent(s.share * 100)}</span>
                </div>
              </div>
            </>
          );
          return (
            <li key={s.name}>
              {onSelect ? (
                <button onClick={() => onSelect(s.name)} className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left hover:bg-subtle" aria-label={`Lihat rincian ${s.name}`}>
                  {content}
                </button>
              ) : (
                <div className="flex items-center gap-3 p-1.5">{content}</div>
              )}
            </li>
          );
        })}
        {rest.length > 0 && (
          <li className="px-1.5 pt-1 text-xs text-muted">
            + {rest.length} kategori lain ({formatRupiah(rest.reduce((a, b) => a + b.value, 0))})
          </li>
        )}
      </ul>
    </div>
  );
};

/** Rincian satu kategori: total, per sub kategori, dan daftar transaksinya. */
export const CategoryBreakdownModal: React.FC<{ category: string | null; transactions: Transaction[]; onClose: () => void; periodLabel?: string }> = ({
  category,
  transactions,
  onClose,
  periodLabel,
}) => {
  const { categoryByName, accountName } = useData();
  const list = useMemo(() => (category ? transactions.filter((t) => t.mainCategory === category) : []), [transactions, category]);
  const subs = useMemo(() => (category ? subCategoryBreakdown(list, category) : []), [list, category]);
  const rows = useMemo(() => sortByDateDesc(buildActivity(list, [], accountName)), [list, accountName]);
  const net = list.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
  const showSubs = !(subs.length === 1 && subs[0].name === 'Lainnya');
  const cat = category ? categoryByName(category) : null;

  return (
    <Modal open={!!category} onClose={onClose} title={category ?? ''} description={`${list.length} transaksi${periodLabel ? ` · ${periodLabel}` : ''}`} size="lg" sheet>
      {cat && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl bg-subtle p-4">
            <CategoryIcon category={cat} size="lg" />
            <div>
              <p className="text-sm text-muted">Total bersih</p>
              <Money value={Math.abs(net)} className="text-2xl font-bold tracking-tight text-ink" />
            </div>
          </div>
          {showSubs && subs.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-ink">Per sub kategori</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {subs.map((s) => (
                  <div key={s.name} className="rounded-xl border border-line p-3">
                    <div className="flex justify-between gap-2 text-xs text-muted">
                      <span className="truncate font-medium text-ink-2">{s.name}</span>
                      <span className="num shrink-0">
                        {s.count} trx · {formatPercent(net ? (Math.abs(s.total) / Math.abs(net)) * 100 : 0)}
                      </span>
                    </div>
                    <Money value={Math.abs(s.total)} className="mt-1 block text-base font-semibold text-ink" />
                  </div>
                ))}
              </div>
            </div>
          )}
          <div>
            <h3 className="mb-1 text-sm font-semibold text-ink">Transaksi</h3>
            {rows.length ? <TransactionList rows={rows} /> : <p className="py-6 text-center text-sm text-muted">Tidak ada transaksi untuk kategori ini.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
};
