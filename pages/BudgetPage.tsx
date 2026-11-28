import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, OctagonAlert, PiggyBank, Plus } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useConfirm } from '../store/feedback';
import { useRouter } from '../store/router';
import { BudgetProgress } from '../components/finance/Cards';
import { BudgetVsActualChart } from '../components/finance/Charts';
import { Card, CardHeader, CategoryIcon, EmptyState, Money, PageHeader, PageSkeleton, ProgressBar, SchemaBanner } from '../components/ui/Display';
import { AmountInput, Field, Select } from '../components/ui/Field';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { budgetUsage, categoryBreakdown, filterByRange, summarize } from '../lib/finance';
import { cycleLabel, formatRange, getCycle } from '../lib/period';
import { formatRupiah } from '../lib/format';
import type { Budget } from '../types';

const BudgetPage: React.FC = () => {
  const { loading, schemaReady, budgets, transactions, categories, categoryByName, saveBudget, deleteBudget } = useData();
  const { settings } = useSettings();
  const { navigate } = useRouter();
  const confirm = useConfirm();
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<{ budget?: Budget; category?: string } | null>(null);

  const cycle = useMemo(() => getCycle(new Date(), settings.periodStartDay, offset), [settings.periodStartDay, offset]);
  const inCycle = useMemo(() => filterByRange(transactions, cycle), [transactions, cycle]);
  const usage = useMemo(() => budgetUsage(budgets, inCycle), [budgets, inCycle]);
  const totals = useMemo(() => {
    const budget = usage.reduce((s, u) => s + u.budget.amount, 0);
    const spent = usage.reduce((s, u) => s + u.spent, 0);
    return { budget, spent, remaining: budget - spent, ratio: budget ? spent / budget : 0 };
  }, [usage]);
  const unbudgeted = useMemo(() => {
    const set = new Set(budgets.map((b) => b.category));
    return categoryBreakdown(inCycle, 'expense').filter((s) => !set.has(s.name));
  }, [inCycle, budgets]);

  if (loading) return <PageSkeleton />;

  const warnCount = usage.filter((u) => u.status === 'warning').length;
  const overCount = usage.filter((u) => u.status === 'over').length;
  const periodExpense = summarize(inCycle).expense;

  const remove = async (b: Budget) => {
    if (await confirm({ title: `Hapus anggaran ${b.category}?`, description: 'Transaksi tidak terpengaruh. Hanya batas anggarannya yang dihapus.' })) await deleteBudget(b.id);
  };

  return (
    <div>
      <PageHeader
        title="Anggaran"
        description="Tetapkan batas pengeluaran bulanan per kategori dan pantau pemakaiannya."
        actions={
          schemaReady && (
            <Button icon={<Plus size={18} />} onClick={() => setEditing({})}>
              Tambah anggaran
            </Button>
          )
        }
      />
      {!schemaReady && <SchemaBanner feature="Anggaran" />}

      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => setOffset((o) => o - 1)} aria-label="Periode sebelumnya">
            <ChevronLeft size={18} />
          </Button>
          <div className="min-w-[150px] px-2 text-center">
            <p className="text-[15px] font-semibold text-ink">{cycleLabel(cycle, true)}</p>
            <p className="text-xs text-muted">{formatRange(cycle)}</p>
          </div>
          <Button variant="outline" size="icon" onClick={() => setOffset((o) => o + 1)} disabled={offset >= 0} aria-label="Periode berikutnya">
            <ChevronRight size={18} />
          </Button>
        </div>
        {offset !== 0 && (
          <Button variant="ghost" size="sm" onClick={() => setOffset(0)}>
            Periode aktif
          </Button>
        )}
      </div>

      {schemaReady && budgets.length === 0 ? (
        <Card>
          <EmptyState
            icon={PiggyBank}
            title="Belum ada anggaran"
            description="Mulai dari kategori dengan pengeluaran terbesar. Anda akan diberi peringatan saat pemakaian mencapai 80%."
            action={
              <Button icon={<Plus size={18} />} onClick={() => setEditing({})}>
                Buat anggaran pertama
              </Button>
            }
          />
        </Card>
      ) : (
        schemaReady && (
          <div className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-sm text-muted">Terpakai dari total anggaran</p>
                    <p className="mt-1 text-2xl font-bold tracking-tight text-ink">
                      <Money value={totals.spent} /> <span className="text-base font-medium text-muted">/ {formatRupiah(totals.budget)}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted">{totals.remaining >= 0 ? 'Sisa anggaran' : 'Melebihi anggaran'}</p>
                    <Money value={Math.abs(totals.remaining)} className={`text-xl font-bold ${totals.remaining < 0 ? 'text-expense' : 'text-income'}`} />
                  </div>
                </div>
                <ProgressBar value={totals.ratio} tone={totals.ratio > 1 ? 'danger' : totals.ratio >= 0.8 ? 'warning' : 'success'} className="mt-4 h-2.5" label="Total pemakaian anggaran" />
                <p className="mt-2 text-sm text-muted">
                  {Math.round(totals.ratio * 100)}% terpakai · total pengeluaran periode ini {formatRupiah(periodExpense)}
                </p>
              </Card>
              <Card>
                <p className="mb-3 text-sm font-semibold text-ink">Status</p>
                <ul className="space-y-2.5 text-sm">
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-ink-2">
                      <OctagonAlert size={16} className="text-expense" /> Over budget
                    </span>
                    <span className="num font-semibold text-ink">{overCount}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-ink-2">
                      <AlertTriangle size={16} className="text-warning" /> Mencapai ≥ 80%
                    </span>
                    <span className="num font-semibold text-ink">{warnCount}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="text-ink-2">Aman</span>
                    <span className="num font-semibold text-ink">{usage.length - overCount - warnCount}</span>
                  </li>
                </ul>
              </Card>
            </div>

            {(overCount > 0 || warnCount > 0) && offset === 0 && (
              <div role="status" className={`flex items-start gap-3 rounded-xl p-3.5 text-sm ${overCount ? 'bg-expense-soft' : 'bg-warning-soft'}`}>
                {overCount ? <OctagonAlert size={18} className="mt-0.5 shrink-0 text-expense" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />}
                <p className="text-ink">
                  {overCount > 0 && <strong>{overCount} kategori melebihi anggaran. </strong>}
                  {warnCount > 0 && <span>{warnCount} kategori sudah memakai ≥ 80% anggaran. </span>}
                  Pertimbangkan menahan pengeluaran hingga periode berikutnya.
                </p>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              {usage.map((u) => (
                <BudgetProgress
                  key={u.budget.id}
                  usage={u}
                  onEdit={() => setEditing({ budget: u.budget })}
                  onDelete={() => remove(u.budget)}
                  onOpen={() => navigate('transaksi', { category: u.budget.category })}
                />
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader title="Anggaran vs realisasi" subtitle={cycleLabel(cycle, true)} />
                <BudgetVsActualChart data={usage.map((u) => ({ name: u.budget.category, budget: u.budget.amount, actual: u.spent }))} />
              </Card>
              <Card>
                <CardHeader title="Tanpa anggaran" subtitle="Kategori dengan pengeluaran tetapi belum dianggarkan" />
                {unbudgeted.length === 0 ? (
                  <p className="text-sm text-muted">Semua pengeluaran periode ini sudah tercakup anggaran. 👍</p>
                ) : (
                  <ul className="space-y-1">
                    {unbudgeted.map((s) => (
                      <li key={s.name} className="flex items-center gap-3 py-1.5">
                        <CategoryIcon category={categoryByName(s.name)} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{s.name}</p>
                          <Money value={s.value} className="text-xs text-muted" />
                        </div>
                        <Button size="sm" variant="outline" onClick={() => setEditing({ category: s.name })}>
                          Anggarkan
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )
      )}

      <BudgetFormModal
        state={editing}
        onClose={() => setEditing(null)}
        categories={categories.filter((c) => c.type !== 'income').map((c) => c.name)}
        used={budgets.map((b) => b.category)}
        suggest={(cat) => {
          const totalsByCycle = [1, 2, 3].map((i) => {
            const r = getCycle(new Date(), settings.periodStartDay, -i);
            return filterByRange(transactions, r).filter((t) => t.type === 'expense' && t.mainCategory === cat).reduce((s, t) => s + t.amount, 0);
          });
          return Math.round(totalsByCycle.reduce((a, b) => a + b, 0) / 3 / 1000) * 1000;
        }}
        onSave={saveBudget}
      />
    </div>
  );
};

const BudgetFormModal: React.FC<{
  state: { budget?: Budget; category?: string } | null;
  onClose: () => void;
  categories: string[];
  used: string[];
  suggest: (category: string) => number;
  onSave: (b: { id?: string; category: string; amount: number }) => Promise<boolean>;
}> = ({ state, onClose, categories, used, suggest, onSave }) => {
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const available = categories.filter((c) => !used.includes(c) || c === state?.budget?.category);

  React.useEffect(() => {
    if (!state) return;
    setErrors({});
    setCategory(state.budget?.category ?? state.category ?? available[0] ?? '');
    setAmount(state.budget?.amount ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const avg = category ? suggest(category) : 0;

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const errs: Record<string, string> = {};
    if (!category) errs.category = 'Pilih kategori.';
    if (!amount || amount <= 0) errs.amount = 'Masukkan nominal anggaran lebih dari 0.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    const ok = await onSave({ id: state?.budget?.id, category, amount });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={state?.budget ? 'Edit anggaran' : 'Tambah anggaran'}
      description="Berlaku setiap periode bulanan."
      size="sm"
      sheet
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => submit()} loading={saving}>
            Simpan
          </Button>
        </div>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Kategori pengeluaran" error={errors.category}>
          {(id, d) => (
            <Select id={id} aria-describedby={d} value={category} onChange={(e) => setCategory(e.target.value)} disabled={!!state?.budget}>
              {available.length === 0 && <option value="">Semua kategori sudah dianggarkan</option>}
              {available.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Batas per periode" error={errors.amount}>
          {(id, d) => <AmountInput id={id} aria-describedby={d} aria-invalid={!!errors.amount} value={amount} onValueChange={setAmount} data-autofocus />}
        </Field>
        {avg > 0 && (
          <button type="button" onClick={() => setAmount(avg)} className="w-full rounded-lg bg-subtle px-3 py-2.5 text-left text-sm text-ink-2 hover:bg-line">
            Rata-rata 3 periode terakhir: <span className="num font-semibold text-ink">{formatRupiah(avg)}</span> · <span className="font-semibold text-brand-600 dark:text-brand-400">Gunakan</span>
          </button>
        )}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
};

export default BudgetPage;
