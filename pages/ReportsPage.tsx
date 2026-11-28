import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BarChart3, FileDown, Percent, Printer, Scale } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useTxActions } from '../store/ui';
import DateRangeFilter, { usePeriod } from '../components/finance/DateRangeFilter';
import { SummaryCard } from '../components/finance/Cards';
import { IncomeExpenseChart } from '../components/finance/Charts';
import { CategoryBreakdownModal, ExpenseCategoryChart } from '../components/finance/CategoryBreakdown';
import { Card, CardHeader, CategoryIcon, EmptyState, Money, PageHeader, PageSkeleton } from '../components/ui/Display';
import { Segmented } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { buildActivity, categoryBreakdown, filterByRange, pctChange, summarize } from '../lib/finance';
import { cycleLabel, formatRange, getCycle, getPreviousRange } from '../lib/period';
import { formatDate, formatPercent, toISODate, toLocalDate } from '../lib/format';
import { downloadCSV } from '../lib/csv';
import { NO_SUB } from '../lib/catalog';

const ReportsPage: React.FC = () => {
  const { loading, transactions, categoryByName, accountName } = useData();
  const { settings } = useSettings();
  const { openDetail } = useTxActions();
  const period = usePeriod('month');
  const { preset, range } = period.value;
  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense');
  const [selected, setSelected] = useState<string | null>(null);
  const startDay = settings.periodStartDay;

  const report = useMemo(() => {
    const prevRange = getPreviousRange(range, preset, startDay);
    const cur = filterByRange(transactions, range);
    const prev = filterByRange(transactions, prevRange);
    const s = summarize(cur);
    const p = summarize(prev);
    const savingRate = s.income ? (s.net / s.income) * 100 : 0;
    const prevSavingRate = p.income ? (p.net / p.income) * 100 : 0;

    // Tren 12 periode bulanan yang berakhir di periode terpilih.
    const monthly = Array.from({ length: 12 }, (_, i) => getCycle(range.end, startDay, i - 11)).map((r) => {
      const m = summarize(filterByRange(transactions, r));
      return { label: cycleLabel(r), range: r, income: m.income, expense: m.expense, net: m.net };
    });

    const curCats = categoryBreakdown(cur, 'expense');
    const prevCats = categoryBreakdown(prev, 'expense');
    const names = [...new Set([...curCats.map((c) => c.name), ...prevCats.map((c) => c.name)])];
    const comparison = names
      .map((name) => {
        const a = curCats.find((c) => c.name === name)?.value ?? 0;
        const b = prevCats.find((c) => c.name === name)?.value ?? 0;
        return { name, current: a, previous: b, delta: a - b, pct: pctChange(a, b) };
      })
      .sort((x, y) => y.current - x.current);

    const topTx = [...cur].filter((t) => t.type === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5);
    return { prevRange, cur, s, p, savingRate, prevSavingRate, monthly, comparison, topTx, curCats };
  }, [transactions, range, preset, startDay]);

  if (loading) return <PageSkeleton />;

  const exportCSV = () => {
    const rows: (string | number)[][] = [
      ['RINGKASAN', formatRange(range), '', ''],
      ['Pemasukan', report.s.income, '', ''],
      ['Pengeluaran', report.s.expense, '', ''],
      ['Cash flow bersih', report.s.net, '', ''],
      ['Rasio tabungan (%)', Math.round(report.savingRate), '', ''],
      ['', '', '', ''],
      ['PENGELUARAN PER KATEGORI', 'Periode ini', 'Periode lalu', 'Selisih'],
      ...report.comparison.map((c) => [c.name, c.current, c.previous, c.delta]),
      ['', '', '', ''],
      ['TREN BULANAN', 'Pemasukan', 'Pengeluaran', 'Bersih'],
      ...report.monthly.map((m) => [m.label, m.income, m.expense, m.net]),
      ['', '', '', ''],
      ['TRANSAKSI', 'Jenis', 'Kategori', 'Jumlah'],
      ...report.cur.map((t) => [
        `${toISODate(toLocalDate(t.createdAt))} ${t.description}`.trim(),
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.subCategory && t.subCategory !== NO_SUB ? `${t.mainCategory} / ${t.subCategory}` : t.mainCategory,
        t.amount,
      ]),
    ];
    downloadCSV(`laporan_catat_uangku_${toISODate(range.start)}_${toISODate(range.end)}.csv`, ['Laporan Keuangan Catat Uangku', '', '', ''], rows);
  };

  const topRows = buildActivity(report.topTx, [], accountName);

  return (
    <div>
      <PageHeader
        title="Laporan Keuangan"
        description="Analisis arus kas, kategori, dan tren dari waktu ke waktu."
        actions={
          <>
            <Button variant="outline" icon={<Printer size={16} />} onClick={() => window.print()}>
              Cetak / PDF
            </Button>
            <Button variant="outline" icon={<FileDown size={16} />} onClick={exportCSV} disabled={!transactions.length}>
              Export CSV
            </Button>
          </>
        }
      />
      <div className="no-print mb-5 flex justify-start">
        <DateRangeFilter value={period.value} onPreset={period.setPreset} onCustom={period.setCustom} presets={['week', 'month', 'year', 'custom']} />
      </div>
      <p className="mb-4 hidden text-sm text-muted print:block">Periode: {formatRange(range)}</p>

      {transactions.length === 0 ? (
        <Card>
          <EmptyState icon={BarChart3} title="Belum ada data untuk dilaporkan" description="Laporan akan tersedia setelah Anda mencatat transaksi." />
        </Card>
      ) : (
        <div className="space-y-5">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan laporan">
            <SummaryCard label="Pemasukan" value={report.s.income} icon={ArrowDownLeft} tone="income" change={pctChange(report.s.income, report.p.income)} />
            <SummaryCard label="Pengeluaran" value={report.s.expense} icon={ArrowUpRight} tone="expense" change={pctChange(report.s.expense, report.p.expense)} goodWhenUp={false} />
            <SummaryCard label="Cash flow bersih" value={report.s.net} icon={Scale} tone="neutral" signed change={pctChange(report.s.net, report.p.net)} />
            <Card className="flex flex-col">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted">Rasio tabungan</p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400" aria-hidden>
                  <Percent size={16} />
                </span>
              </div>
              <p className={`num mt-2 text-xl font-bold tracking-tight sm:text-2xl ${report.savingRate < 0 ? 'text-expense' : 'text-ink'}`}>{formatPercent(report.savingRate)}</p>
              <p className="mt-2 text-xs text-muted">
                Periode lalu <span className="num font-semibold text-ink-2">{formatPercent(report.prevSavingRate)}</span> · ideal ≥ 20%
              </p>
            </Card>
          </section>

          <Card>
            <CardHeader title="Cash flow 12 periode" subtitle={`${formatRange(report.monthly[0].range)} — ${formatRange(report.monthly[11].range)}`} />
            <IncomeExpenseChart data={report.monthly} height={280} showNet />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Berdasarkan kategori"
                subtitle={formatRange(range)}
                action={
                  <Segmented<'expense' | 'income'>
                    label="Jenis kategori"
                    size="sm"
                    value={breakdownType}
                    onChange={setBreakdownType}
                    options={[
                      { value: 'expense', label: 'Pengeluaran' },
                      { value: 'income', label: 'Pemasukan' },
                    ]}
                  />
                }
              />
              <ExpenseCategoryChart transactions={report.cur} type={breakdownType} limit={7} onSelect={setSelected} horizontal />
            </Card>

            <Card>
              <CardHeader title="Top pengeluaran" subtitle="5 transaksi terbesar periode ini" />
              {topRows.length ? (
                <ol className="space-y-1">
                  {topRows.map((r, i) => (
                    <li key={r.key}>
                      <button onClick={() => openDetail(r)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-subtle">
                        <span className="num w-5 text-sm font-semibold text-muted">{i + 1}</span>
                        <CategoryIcon category={categoryByName(r.category)} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{r.title}</span>
                          <span className="block text-xs text-muted">
                            {r.category} · {formatDate(r.date, 'short')}
                          </span>
                        </span>
                        <Money value={r.amount} className="text-sm font-semibold text-ink" />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-6 text-center text-sm text-muted">Tidak ada pengeluaran pada periode ini.</p>
              )}
            </Card>
          </div>

          <Card padded={false}>
            <div className="p-4 sm:p-5">
              <CardHeader className="mb-0" title="Perbandingan periode" subtitle={`${formatRange(range)} vs ${formatRange(report.prevRange)}`} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-y border-line bg-subtle/60 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th scope="col" className="px-5 py-2.5">Kategori</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Periode ini</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Periode lalu</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Perubahan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {report.comparison.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-6 text-center text-muted">
                        Tidak ada pengeluaran pada kedua periode.
                      </td>
                    </tr>
                  )}
                  {report.comparison.map((c) => (
                    <tr key={c.name}>
                      <th scope="row" className="px-5 py-3 text-left font-medium text-ink">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: categoryByName(c.name).color }} aria-hidden />
                          {c.name}
                        </span>
                      </th>
                      <td className="px-5 py-3 text-right">
                        <Money value={c.current} className="text-ink" />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Money value={c.previous} className="text-muted" />
                      </td>
                      <td className={`num px-5 py-3 text-right font-semibold ${c.delta > 0 ? 'text-expense' : c.delta < 0 ? 'text-income' : 'text-muted'}`}>
                        {c.pct === null ? 'Baru' : `${c.delta > 0 ? '+' : c.delta < 0 ? '−' : ''}${formatPercent(Math.abs(c.pct))}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card padded={false}>
            <div className="p-4 sm:p-5">
              <CardHeader className="mb-0" title="Tren bulanan" subtitle="Tabel data grafik cash flow" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-y border-line bg-subtle/60 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th scope="col" className="px-5 py-2.5">Periode</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Pemasukan</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Pengeluaran</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Bersih</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Tabungan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...report.monthly].reverse().map((m) => (
                    <tr key={m.label}>
                      <th scope="row" className="px-5 py-3 text-left font-medium text-ink">
                        {m.label}
                        <span className="block text-xs font-normal text-muted">{formatRange(m.range)}</span>
                      </th>
                      <td className="px-5 py-3 text-right"><Money value={m.income} className="text-income" /></td>
                      <td className="px-5 py-3 text-right"><Money value={m.expense} className="text-ink" /></td>
                      <td className="px-5 py-3 text-right"><Money value={m.net} signed className={`font-semibold ${m.net < 0 ? 'text-expense' : 'text-ink'}`} /></td>
                      <td className="num px-5 py-3 text-right text-muted">{m.income ? formatPercent((m.net / m.income) * 100) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <CategoryBreakdownModal category={selected} transactions={report.cur} onClose={() => setSelected(null)} periodLabel={formatRange(range)} />
    </div>
  );
};

export default ReportsPage;
