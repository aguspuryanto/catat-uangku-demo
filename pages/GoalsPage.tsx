import React, { useMemo, useState } from 'react';
import { Plus, Target } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useConfirm } from '../store/feedback';
import { FinancialGoalCard } from '../components/finance/Cards';
import { Card, EmptyState, Money, PageHeader, PageSkeleton, ProgressBar, SchemaBanner } from '../components/ui/Display';
import { AmountInput, Field, Input, Segmented } from '../components/ui/Field';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { CATEGORY_COLORS, GOAL_TYPES } from '../lib/catalog';
import { filterByRange, summarize } from '../lib/finance';
import { lastCycles } from '../lib/period';
import { formatRupiah, todayISO } from '../lib/format';
import type { Goal, GoalType } from '../types';

const GoalsPage: React.FC = () => {
  const { loading, schemaReady, goals, transactions, saveGoal, deleteGoal } = useData();
  const { settings } = useSettings();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Goal | 'new' | null>(null);
  const [contributing, setContributing] = useState<Goal | null>(null);

  const totals = useMemo(() => {
    const target = goals.reduce((s, g) => s + g.targetAmount, 0);
    const saved = goals.reduce((s, g) => s + Math.min(g.currentAmount, g.targetAmount), 0);
    return { target, saved, ratio: target ? saved / target : 0 };
  }, [goals]);

  // Rekomendasi dana darurat: 6× rata-rata pengeluaran 3 periode terakhir.
  const emergencySuggestion = useMemo(() => {
    const cycles = lastCycles(new Date(), settings.periodStartDay, 4).slice(0, 3);
    const avg = cycles.reduce((s, r) => s + summarize(filterByRange(transactions, r)).expense, 0) / 3;
    return Math.round((avg * 6) / 100000) * 100000;
  }, [transactions, settings.periodStartDay]);

  if (loading) return <PageSkeleton />;

  return (
    <div>
      <PageHeader
        title="Target Keuangan"
        description="Rencanakan dana darurat, tabungan, dan target pembelian."
        actions={
          schemaReady && (
            <Button icon={<Plus size={18} />} onClick={() => setEditing('new')}>
              Tambah target
            </Button>
          )
        }
      />
      {!schemaReady && <SchemaBanner feature="Target keuangan" />}

      {schemaReady && goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={Target}
            title="Belum ada target"
            description={
              emergencySuggestion > 0
                ? `Mulai dari dana darurat. Berdasarkan pengeluaran Anda, target ideal sekitar ${formatRupiah(emergencySuggestion)} (6 bulan pengeluaran).`
                : 'Mulai dari dana darurat sebesar 3–6 kali pengeluaran bulanan Anda.'
            }
            action={
              <Button icon={<Plus size={18} />} onClick={() => setEditing('new')}>
                Buat target pertama
              </Button>
            }
          />
        </Card>
      ) : (
        schemaReady && (
          <>
            <Card className="mb-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm text-muted">Total terkumpul</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-ink">
                    <Money value={totals.saved} /> <span className="text-base font-medium text-muted">/ {formatRupiah(totals.target)}</span>
                  </p>
                </div>
                <p className="num text-lg font-bold text-brand-600 dark:text-brand-400">{Math.round(totals.ratio * 100)}%</p>
              </div>
              <ProgressBar value={totals.ratio} className="mt-3 h-2.5" label="Progres semua target" />
            </Card>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {goals.map((g) => (
                <FinancialGoalCard
                  key={g.id}
                  goal={g}
                  onContribute={() => setContributing(g)}
                  onEdit={() => setEditing(g)}
                  onDelete={async () => {
                    if (await confirm({ title: `Hapus target "${g.name}"?`, description: 'Progres yang tercatat pada target ini akan hilang. Transaksi tidak terpengaruh.' })) deleteGoal(g.id);
                  }}
                />
              ))}
            </div>
          </>
        )
      )}

      <GoalFormModal state={editing} onClose={() => setEditing(null)} onSave={saveGoal} emergencySuggestion={emergencySuggestion} />
      <ContributeModal goal={contributing} onClose={() => setContributing(null)} onSave={saveGoal} />
    </div>
  );
};

const GoalFormModal: React.FC<{
  state: Goal | 'new' | null;
  onClose: () => void;
  onSave: (g: Partial<Goal> & { name: string; targetAmount: number }) => Promise<boolean>;
  emergencySuggestion: number;
}> = ({ state, onClose, onSave, emergencySuggestion }) => {
  const prev = state && state !== 'new' ? state : undefined;
  const [name, setName] = useState('');
  const [type, setType] = useState<GoalType>('saving');
  const [target, setTarget] = useState(0);
  const [current, setCurrent] = useState(0);
  const [deadline, setDeadline] = useState('');
  const [color, setColor] = useState(CATEGORY_COLORS[2]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!state) return;
    setErrors({});
    setName(prev?.name ?? '');
    setType(prev?.type ?? 'saving');
    setTarget(prev?.targetAmount ?? 0);
    setCurrent(prev?.currentAmount ?? 0);
    setDeadline(prev?.deadline ?? '');
    setColor(prev?.color ?? CATEGORY_COLORS[2]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Nama target wajib diisi.';
    if (!target || target <= 0) e.target = 'Nominal target harus lebih dari 0.';
    if (deadline && deadline < todayISO() && !prev) e.deadline = 'Tenggat tidak boleh di masa lalu.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const ok = await onSave({ id: prev?.id, name: name.trim(), type, targetAmount: target, currentAmount: current, deadline: deadline || null, color });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={prev ? 'Edit target' : 'Tambah target'}
      size="md"
      sheet
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} loading={saving}>
            Simpan
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium text-ink-2">Jenis target</p>
          <Segmented<GoalType>
            label="Jenis target"
            value={type}
            onChange={(t) => {
              setType(t);
              if (t === 'emergency' && !name) setName('Dana Darurat');
            }}
            options={(Object.keys(GOAL_TYPES) as GoalType[]).map((k) => ({ value: k, label: GOAL_TYPES[k].label }))}
          />
          <p className="mt-1.5 text-xs text-muted">{GOAL_TYPES[type].hint}</p>
        </div>
        <Field label="Nama target" error={errors.name}>
          {(id, d) => <Input id={id} aria-describedby={d} aria-invalid={!!errors.name} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Laptop baru" data-autofocus />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nominal target" error={errors.target}>
            {(id, d) => <AmountInput id={id} aria-describedby={d} aria-invalid={!!errors.target} value={target} onValueChange={setTarget} />}
          </Field>
          <Field label="Sudah terkumpul" optional>
            {(id) => <AmountInput id={id} value={current} onValueChange={setCurrent} />}
          </Field>
        </div>
        {type === 'emergency' && emergencySuggestion > 0 && target !== emergencySuggestion && (
          <button type="button" onClick={() => setTarget(emergencySuggestion)} className="w-full rounded-lg bg-subtle px-3 py-2.5 text-left text-sm text-ink-2 hover:bg-line">
            Saran: 6× pengeluaran bulanan = <span className="num font-semibold text-ink">{formatRupiah(emergencySuggestion)}</span> ·{' '}
            <span className="font-semibold text-brand-600 dark:text-brand-400">Gunakan</span>
          </button>
        )}
        <Field label="Tenggat" optional error={errors.deadline}>
          {(id, d) => <Input id={id} aria-describedby={d} type="date" value={deadline} min={prev ? undefined : todayISO()} onChange={(e) => setDeadline(e.target.value)} />}
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-2">Warna</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} aria-label={`Warna ${c}`} className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-surface ${color === c ? 'ring-2 ring-ink' : ''}`} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
      </div>
    </Modal>
  );
};

const ContributeModal: React.FC<{ goal: Goal | null; onClose: () => void; onSave: (g: Partial<Goal> & { name: string; targetAmount: number }) => Promise<boolean> }> = ({
  goal,
  onClose,
  onSave,
}) => {
  const [mode, setMode] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!goal) return;
    setMode('in');
    setAmount(0);
    setError('');
  }, [goal]);

  if (!goal) return null;
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

  const submit = async () => {
    if (!amount || amount <= 0) return setError('Masukkan nominal lebih dari 0.');
    if (mode === 'out' && amount > goal.currentAmount) return setError(`Maksimal ${formatRupiah(goal.currentAmount)}.`);
    setSaving(true);
    const next = mode === 'in' ? goal.currentAmount + amount : goal.currentAmount - amount;
    const ok = await onSave({ ...goal, currentAmount: next });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={goal.name}
      description={`Terkumpul ${formatRupiah(goal.currentAmount)} dari ${formatRupiah(goal.targetAmount)}`}
      size="sm"
      sheet
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} loading={saving}>
            {mode === 'in' ? 'Tambah dana' : 'Tarik dana'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Segmented<'in' | 'out'>
          label="Jenis perubahan"
          value={mode}
          onChange={(m) => (setMode(m), setError(''))}
          options={[
            { value: 'in', label: 'Tambah dana', activeClass: 'text-income' },
            { value: 'out', label: 'Tarik dana', activeClass: 'text-expense' },
          ]}
        />
        <Field label="Nominal" error={error}>
          {(id, d) => (
            <AmountInput id={id} aria-describedby={d} aria-invalid={!!error} size="xl" value={amount} onValueChange={(v) => (setAmount(v), setError(''))} data-autofocus onKeyDown={(e) => e.key === 'Enter' && submit()} />
          )}
        </Field>
        {mode === 'in' && remaining > 0 && (
          <button type="button" onClick={() => setAmount(remaining)} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
            Lunasi sisa {formatRupiah(remaining)}
          </button>
        )}
        <p className="text-xs text-muted">Catatan: ini hanya memperbarui progres target, tidak membuat transaksi. Catat transaksi terpisah bila uang berpindah antar akun.</p>
      </div>
    </Modal>
  );
};

export default GoalsPage;
