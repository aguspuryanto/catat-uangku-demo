import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, ReceiptText, Scale, Sparkles, PiggyBank } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useRouter } from '../store/router';
import { useTxActions } from '../store/ui';
import DateRangeFilter, { usePeriod } from '../components/finance/DateRangeFilter';
import { BalanceCard, BudgetProgress, HealthIndicator, SummaryCard } from '../components/finance/Cards';
import { BalanceTrendChart, IncomeExpenseChart } from '../components/finance/Charts';
import { CategoryBreakdownModal, ExpenseCategoryChart } from '../components/finance/CategoryBreakdown';
import TransactionList from '../components/finance/TransactionList';
import { Card, CardHeader, EmptyState, PageSkeleton } from '../components/ui/Display';
import Button from '../components/ui/Button';
import {
  activeMonthlyDebt, budgetUsage, buildActivity, filterByRange, financialHealth, pctChange, sortByDateDesc, summarize, totalBalance,
} from '../lib/finance';
import { bucketize, formatRange, getCycle, getPreviousRange, inRange, lastCycles, type DateRange } from '../lib/period';
import { greeting, formatDate } from '../lib/format';

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const DashboardPage: React.FC<{ email: string }> = ({ email }) => {
  const { loading, transactions, accounts, transfers, budgets, loans, accountName, schemaReady } = useData();
  const { settings } = useSettings();
  const { navigate } = useRouter();
  const { openForm } = useTxActions();
  const period = usePeriod('month');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const { preset, range } = period.value;
  const startDay = settings.periodStartDay;

  const data = useMemo(() => {
    const prevRange = getPreviousRange(range, preset, startDay);
    const inPeriod = filterByRange(transactions, range);
    const cur = summarize(inPeriod);
    const prev = summarize(filterByRange(transactions, prevRange));

    const balance = totalBalance(accounts, transactions);
    const balanceBefore = totalBalance(accounts, transactions, addDays(range.start, -1));
    const balanceEnd = totalBalance(accounts, transactions, range.end);
    const balanceChange = balanceBefore ? pctChange(balanceEnd, balanceBefore) : null;

    // Grafik: rentang < 7 hari diperluas ke 7 hari terakhir agar tetap bermakna.
    const days = Math.round((range.end.getTime() - range.start.getTime()) / 86400000) + 1;
    const chartRange: DateRange = days < 7 ? { start: addDays(range.end, -6), end: range.end } : range;
    const buckets = bucketize(chartRange, startDay);
    const flow = buckets.map((b) => {
      const s = summarize(transactions.filter((t) => inRange(t.createdAt, b.range)));
      return { label: b.label, income: s.income, expense: s.expense };
    });
    let running = totalBalance(accounts, transactions, addDays(chartRange.start, -1));
    const trend = buckets.map((b, i) => {
      running += flow[i].income - flow[i].expense;
      return { label: b.label, balance: running };
    });

    const cycle = getCycle(new Date(), startDay);
    const usage = budgetUsage(budgets, filterByRange(transactions, cycle));

    const last3 = lastCycles(new Date(), startDay, 4).slice(0, 3).map((r) => summarize(filterByRange(transactions, r)));
    const avgExpense = last3.reduce((s, x) => s + x.expense, 0) / 3;
    const avgIncome = last3.reduce((s, x) => s + x.income, 0) / 3;
    const health = financialHealth({
      period: cur,
      balance,
      avgMonthlyExpense: avgExpense || cur.expense,
      avgMonthlyIncome: avgIncome || cur.income,
      budgets: usage,
      monthlyDebt: activeMonthlyDebt(loans),
    });

    const recent = sortByDateDesc(buildActivity(transactions.slice(0, 30), transfers.slice(0, 10), accountName)).slice(0, 6);

    return { prevRange, inPeriod, cur, prev, balance, balanceChange, flow, trend, chartRange, usage, cycle, health, recent };
  }, [transactions, accounts, transfers, budgets, loans, range, preset, startDay, accountName]);

  if (loading) return <PageSkeleton />;

  const name = settings.displayName.trim() || email.split('@')[0];
  const empty = transactions.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-muted">{formatDate(new Date(), 'full')}</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            {greeting()}, {name} 👋
          </h1>
        </div>
        <DateRangeFilter value={period.value} onPreset={period.setPreset} onCustom={period.setCustom} />
      </div>

      {empty ? (
        <Card>
          <EmptyState
            icon={Sparkles}
            title="Selamat datang di Catat Uangku"
            description="Mulai dengan mencatat transaksi pertama Anda. Dashboard akan terisi otomatis dengan ringkasan, grafik, dan insight keuangan."
            action={
              <Button icon={<Plus size={18} />} onClick={() => openForm()}>
                Catat transaksi pertama
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <BalanceCard balance={data.balance} change={data.balanceChange} accountsCount={accounts.length} onAccounts={schemaReady ? () => navigate('akun') : undefined} />
            <SummaryCard label="Pemasukan" value={data.cur.income} icon={ArrowDownLeft} tone="income" change={pctChange(data.cur.income, data.prev.income)} />
            <SummaryCard label="Pengeluaran" value={data.cur.expense} icon={ArrowUpRight} tone="expense" change={pctChange(data.cur.expense, data.prev.expense)} goodWhenUp={false} />
            <SummaryCard label="Cash flow bersih" value={data.cur.net} icon={Scale} tone="neutral" signed change={pctChange(data.cur.net, data.prev.net)} />
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Pemasukan vs pengeluaran" subtitle={formatRange(data.chartRange)} />
              <IncomeExpenseChart data={data.flow} height={340} />
            </Card>
            <Card>
              <CardHeader
                title="Pengeluaran terbesar"
                subtitle="Per kategori"
                action={
                  <button onClick={() => navigate('laporan')} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
                    Laporan
                  </button>
                }
              />
              <ExpenseCategoryChart transactions={data.inPeriod} limit={5} onSelect={setSelectedCategory} />
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="Transaksi terakhir"
                action={
                  <button onClick={() => navigate('transaksi')} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
                    Lihat semua
                  </button>
                }
              />
              {data.recent.length ? (
                <div className="-mx-2 sm:-mx-3">
                  <TransactionList rows={data.recent} />
                </div>
              ) : (
                <EmptyState compact icon={ReceiptText} title="Belum ada transaksi" />
              )}
            </Card>
            <Card>
              <CardHeader
                title="Ringkasan anggaran"
                subtitle={formatRange(data.cycle)}
                action={
                  budgets.length > 0 && (
                    <button onClick={() => navigate('anggaran')} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
                      Kelola
                    </button>
                  )
                }
              />
              {data.usage.length ? (
                <div className="divide-y divide-line">
                  {data.usage.slice(0, 4).map((u) => (
                    <BudgetProgress key={u.budget.id} usage={u} compact />
                  ))}
                </div>
              ) : (
                <EmptyState
                  compact
                  icon={PiggyBank}
                  title="Belum ada anggaran"
                  description="Atur batas pengeluaran per kategori agar lebih terkontrol."
                  action={
                    <Button size="sm" variant="outline" onClick={() => navigate('anggaran')}>
                      Buat anggaran
                    </Button>
                  }
                />
              )}
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader title="Tren saldo" subtitle="Saldo total di akhir setiap hari/bulan" />
              <BalanceTrendChart data={data.trend} />
            </Card>
            <HealthIndicator health={data.health} />
          </div>
        </>
      )}

      <CategoryBreakdownModal category={selectedCategory} transactions={data.inPeriod} onClose={() => setSelectedCategory(null)} periodLabel={formatRange(range)} />
    </div>
  );
};

export default DashboardPage;
