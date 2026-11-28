import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { AmountInput, Field, Input, Segmented, Select } from '../ui/Field';
import { CategoryIcon } from '../ui/Display';
import { useData } from '../../store/data';
import { NO_SUB, PAYMENT_METHODS } from '../../lib/catalog';
import { toISODate, toLocalDate, todayISO } from '../../lib/format';
import type { Transaction, Transfer } from '../../types';

export type FormKind = 'expense' | 'income' | 'transfer';

export interface TxFormInit {
  kind?: FormKind;
  tx?: Transaction;
  transfer?: Transfer;
  accountId?: string;
  category?: string;
}

interface Props {
  open: boolean;
  init: TxFormInit;
  onClose: () => void;
}

const MEMORY_KEY = 'catat_uangku_last_input';
const readMemory = (): { expense?: string; income?: string; accountId?: string } => {
  try {
    return JSON.parse(localStorage.getItem(MEMORY_KEY) || '{}');
  } catch {
    return {};
  }
};
const writeMemory = (patch: Record<string, string | undefined>) => {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify({ ...readMemory(), ...patch }));
  } catch {
    /* abaikan */
  }
};

const yesterdayISO = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toISODate(d);
};

/**
 * TransactionForm — pemasukan / pengeluaran / transfer.
 * Dioptimalkan untuk input < 10 detik: nominal autofocus, kategori sekali tap,
 * kategori & akun terakhir diingat, Enter untuk menyimpan.
 */
const TransactionForm: React.FC<Props> = ({ open, init, onClose }) => {
  const { categories, accounts, schemaReady, addTransaction, updateTransaction, saveTransfer } = useData();
  const activeAccounts = accounts.filter((a) => !a.archived || a.id === init.tx?.accountId || a.id === init.transfer?.fromAccountId || a.id === init.transfer?.toAccountId);
  const isEdit = !!(init.tx || init.transfer);
  const canTransfer = schemaReady && activeAccounts.length >= 2;

  const [kind, setKind] = useState<FormKind>('expense');
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState('');
  const [sub, setSub] = useState(NO_SUB);
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const initialDate = useRef('');
  const amountRef = useRef<HTMLInputElement>(null);

  const categoriesFor = (k: FormKind) =>
    categories.filter((c) => (k === 'income' ? c.type === 'income' || c.type === 'both' : c.type === 'expense' || c.type === 'both'));

  // Inisialisasi setiap kali form dibuka.
  useEffect(() => {
    if (!open) return;
    const mem = readMemory();
    setErrors({});
    setSaving(false);
    if (init.transfer) {
      const t = init.transfer;
      setKind('transfer');
      setAmount(t.amount);
      setDate(t.date);
      setDescription(t.description);
      setAccountId(t.fromAccountId);
      setToAccountId(t.toAccountId);
      initialDate.current = t.date;
      return;
    }
    if (init.tx) {
      const t = init.tx;
      const d = toISODate(toLocalDate(t.createdAt));
      setKind(t.type);
      setAmount(t.amount);
      setCategory(t.mainCategory);
      setSub(t.subCategory || NO_SUB);
      setDate(d);
      setDescription(t.description);
      setAccountId(t.accountId ?? '');
      setPaymentMethod(t.paymentMethod ?? '');
      initialDate.current = d;
      return;
    }
    const k = init.kind === 'transfer' && !canTransfer ? 'expense' : init.kind ?? 'expense';
    setKind(k);
    setAmount(0);
    setDate(todayISO());
    setDescription('');
    setPaymentMethod('');
    const acc = init.accountId ?? (activeAccounts.some((a) => a.id === mem.accountId) ? mem.accountId! : '');
    setAccountId(acc);
    setToAccountId('');
    if (k !== 'transfer') {
      const list = categoriesFor(k);
      const remembered = init.category ?? (k === 'income' ? mem.income : mem.expense);
      setCategory(list.some((c) => c.name === remembered) ? remembered! : list[0]?.name ?? '');
      setSub(NO_SUB);
    }
    initialDate.current = '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, init]);

  const onKindChange = (k: FormKind) => {
    setKind(k);
    setErrors({});
    if (k === 'transfer') return;
    const list = categoriesFor(k);
    if (!list.some((c) => c.name === category)) {
      const mem = readMemory();
      const remembered = k === 'income' ? mem.income : mem.expense;
      setCategory(list.some((c) => c.name === remembered) ? remembered! : list[0]?.name ?? '');
      setSub(NO_SUB);
    }
  };

  const currentCategory = categories.find((c) => c.name === category);
  const visibleCategories = useMemo(() => {
    const list = kind === 'transfer' ? [] : categoriesFor(kind);
    // Saat edit transaksi lama dengan kategori di luar daftar, tetap tampilkan.
    if (category && kind !== 'transfer' && !list.some((c) => c.name === category)) {
      return [...list, { id: 'legacy', name: category, type: kind, icon: 'wallet', color: '#64748b', subcategories: [], sortOrder: 999 }];
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, categories, category]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!amount || amount <= 0) e.amount = 'Masukkan nominal lebih dari 0.';
    else if (amount > 1e13) e.amount = 'Nominal terlalu besar.';
    if (!date || Number.isNaN(toLocalDate(date).getTime())) e.date = 'Tanggal tidak valid.';
    if (kind === 'transfer') {
      if (!accountId) e.from = 'Pilih akun asal.';
      if (!toAccountId) e.to = 'Pilih akun tujuan.';
      if (accountId && toAccountId && accountId === toAccountId) e.to = 'Akun tujuan harus berbeda dari akun asal.';
    } else if (!category) e.category = 'Pilih kategori.';
    setErrors(e);
    if (e.amount) amountRef.current?.focus();
    return Object.keys(e).length === 0;
  };

  const submit = async (keepOpen = false) => {
    if (saving || !validate()) return;
    setSaving(true);
    let ok: boolean;
    if (kind === 'transfer') {
      ok = await saveTransfer({ id: init.transfer?.id, fromAccountId: accountId, toAccountId, amount, date, description: description.trim() });
    } else {
      const payload: Omit<Transaction, 'id'> = {
        type: kind,
        mainCategory: category,
        subCategory: sub || NO_SUB,
        amount,
        createdAt: date,
        description: description.trim(),
        accountId: accountId || null,
        paymentMethod: paymentMethod || null,
      };
      if (init.tx) {
        // Jangan menimpa timestamp asli bila tanggal tidak diubah.
        const { createdAt, ...rest } = payload;
        ok = await updateTransaction(init.tx.id, date === initialDate.current ? ({ ...rest, createdAt: init.tx.createdAt } as Omit<Transaction, 'id'>) : { ...rest, createdAt });
      } else {
        ok = await addTransaction(payload);
      }
      if (ok) writeMemory({ [kind]: category, accountId: accountId || undefined });
    }
    setSaving(false);
    if (!ok) return;
    if (keepOpen) {
      setAmount(0);
      setDescription('');
      setErrors({});
      amountRef.current?.focus();
    } else onClose();
  };

  const title = isEdit ? (kind === 'transfer' ? 'Edit Transfer' : 'Edit Transaksi') : 'Catat Transaksi';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="lg"
      sheet
      footer={
        <div className="flex items-center gap-2 sm:justify-end">
          <Button variant="ghost" onClick={onClose} className="hidden sm:inline-flex">
            Batal
          </Button>
          {!isEdit && (
            <Button variant="outline" size="lg" className="sm:h-10 sm:text-sm" onClick={() => submit(true)} disabled={saving} aria-label="Simpan dan tambah lagi">
              <span className="sm:hidden">+ Lagi</span>
              <span className="hidden sm:inline">Simpan & tambah lagi</span>
            </Button>
          )}
          <Button size="lg" className="flex-1 sm:h-10 sm:flex-none sm:text-sm" onClick={() => submit(false)} loading={saving} icon={<Check size={18} />}>
            {isEdit ? 'Simpan perubahan' : 'Simpan'}
          </Button>
        </div>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
        className="space-y-5"
        noValidate
      >
        <Segmented<FormKind>
          label="Jenis transaksi"
          value={kind}
          onChange={(k) => {
            if (k === 'transfer' && !canTransfer) return;
            if (isEdit && (k === 'transfer') !== (kind === 'transfer')) return; // tidak bisa ubah tx ↔ transfer
            onKindChange(k);
          }}
          options={[
            { value: 'expense', label: 'Pengeluaran', activeClass: 'text-expense' },
            { value: 'income', label: 'Pemasukan', activeClass: 'text-income' },
            { value: 'transfer', label: 'Transfer', activeClass: 'text-transfer' },
          ]}
        />
        {!canTransfer && !isEdit && (
          <p className="-mt-3 text-xs text-muted">
            {schemaReady ? 'Transfer tersedia setelah Anda memiliki minimal 2 akun.' : 'Transfer & akun tersedia setelah migrasi database.'}
          </p>
        )}

        <Field label="Nominal" error={errors.amount}>
          {(id, d) => (
            <AmountInput
              ref={amountRef}
              id={id}
              aria-describedby={d}
              aria-invalid={!!errors.amount}
              size="xl"
              value={amount}
              onValueChange={(v) => {
                setAmount(v);
                if (errors.amount) setErrors((e) => ({ ...e, amount: '' }));
              }}
              data-autofocus
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), submit(false))}
            />
          )}
        </Field>

        {kind !== 'transfer' ? (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink-2">Kategori</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Kategori">
                {visibleCategories.map((c) => {
                  const active = c.name === category;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setCategory(c.name);
                        setSub(NO_SUB);
                        setErrors((e) => ({ ...e, category: '' }));
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all ${
                        active ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/10' : 'border-line hover:border-line-strong hover:bg-subtle'
                      }`}
                    >
                      <CategoryIcon category={c} size="sm" />
                      <span className={`line-clamp-2 text-xs leading-tight ${active ? 'font-semibold text-ink' : 'text-ink-2'}`}>{c.name}</span>
                    </button>
                  );
                })}
              </div>
              {errors.category && <p className="mt-1.5 text-xs text-expense">{errors.category}</p>}
            </fieldset>

            {currentCategory && currentCategory.subcategories.length > 0 && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-ink-2">
                  Sub kategori <span className="text-xs font-normal text-muted">· opsional</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {currentCategory.subcategories.map((s) => {
                    const active = s === sub;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSub(active ? NO_SUB : s)}
                        className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                          active ? 'border-brand-500 bg-brand-600 font-medium text-white' : 'border-line text-ink-2 hover:bg-subtle'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </>
        ) : (
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <Field label="Dari akun" error={errors.from}>
              {(id, d) => (
                <Select id={id} aria-describedby={d} aria-invalid={!!errors.from} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <option value="">Pilih akun</option>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <button
              type="button"
              onClick={() => {
                setAccountId(toAccountId);
                setToAccountId(accountId);
              }}
              className="mx-auto mb-1 rounded-full border border-line p-2 text-muted hover:bg-subtle hover:text-ink"
              aria-label="Tukar akun asal dan tujuan"
            >
              <ArrowLeftRight size={16} />
            </button>
            <Field label="Ke akun" error={errors.to}>
              {(id, d) => (
                <Select id={id} aria-describedby={d} aria-invalid={!!errors.to} value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                  <option value="">Pilih akun</option>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal" error={errors.date}>
            {(id, d) => (
              <div className="flex gap-1.5">
                <Input
                  id={id}
                  aria-describedby={d}
                  aria-invalid={!!errors.date}
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-w-0 flex-1"
                />
                {[
                  { label: 'Hari ini', value: todayISO() },
                  { label: 'Kemarin', value: yesterdayISO() },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => setDate(q.value)}
                    aria-pressed={date === q.value}
                    className={`h-11 shrink-0 rounded-lg border px-2.5 text-xs font-medium ${
                      date === q.value ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line text-muted hover:bg-subtle'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}
          </Field>

          {kind !== 'transfer' && schemaReady && activeAccounts.length > 0 && (
            <Field label="Akun" optional>
              {(id) => (
                <Select id={id} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <option value="">Tanpa akun</option>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
        </div>

        {kind !== 'transfer' && schemaReady && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink-2">
              Metode pembayaran <span className="text-xs font-normal text-muted">· opsional</span>
            </legend>
            <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {PAYMENT_METHODS.map((m) => {
                const active = m === paymentMethod;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPaymentMethod(active ? '' : m)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${
                      active ? 'border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line text-ink-2 hover:bg-subtle'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <Field label="Catatan" optional>
          {(id) => (
            <Input
              id={id}
              value={description}
              maxLength={200}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={kind === 'transfer' ? 'Contoh: Isi saldo e-wallet' : 'Contoh: Belanja bulanan di pasar'}
            />
          )}
        </Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
};

export default TransactionForm;
