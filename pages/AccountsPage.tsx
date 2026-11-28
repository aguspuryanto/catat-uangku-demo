import React, { useMemo, useState } from 'react';
import { Archive, ArrowLeftRight, Plus, Trash2, Wallet } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useConfirm, useToast } from '../store/feedback';
import { useTxActions } from '../store/ui';
import { AccountCard } from '../components/finance/Cards';
import TransactionList from '../components/finance/TransactionList';
import { Card, EmptyState, Money, PageHeader, PageSkeleton, SchemaBanner } from '../components/ui/Display';
import { AmountInput, Field, Input, Segmented } from '../components/ui/Field';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { accountBalances, buildActivity, sortByDateDesc, totalBalance } from '../lib/finance';
import { formatRange, getCycle, inRange } from '../lib/period';
import { ACCOUNT_TYPES, CATEGORY_COLORS } from '../lib/catalog';
import type { Account, AccountType } from '../types';

const AccountsPage: React.FC = () => {
  const { loading, schemaReady, accounts, transactions, transfers, accountName, saveAccount, deleteAccount } = useData();
  const { settings } = useSettings();
  const { openForm } = useTxActions();
  const confirm = useConfirm();
  const toast = useToast();
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [detail, setDetail] = useState<Account | 'none' | null>(null);

  const cycle = useMemo(() => getCycle(new Date(), settings.periodStartDay), [settings.periodStartDay]);
  const balances = useMemo(() => accountBalances(accounts, transactions, transfers), [accounts, transactions, transfers]);
  const total = useMemo(() => totalBalance(accounts, transactions), [accounts, transactions]);

  const flows = useMemo(() => {
    const map = new Map<string, { in: number; out: number }>();
    const add = (k: string, field: 'in' | 'out', v: number) => {
      const cur = map.get(k) || { in: 0, out: 0 };
      cur[field] += v;
      map.set(k, cur);
    };
    for (const t of transactions) if (inRange(t.createdAt, cycle)) add(t.accountId || 'none', t.type === 'income' ? 'in' : 'out', t.amount);
    for (const tr of transfers)
      if (inRange(tr.date, cycle)) {
        add(tr.fromAccountId, 'out', tr.amount);
        add(tr.toAccountId, 'in', tr.amount);
      }
    return map;
  }, [transactions, transfers, cycle]);

  const usageCount = (id: string) => transactions.filter((t) => t.accountId === id).length + transfers.filter((t) => t.fromAccountId === id || t.toAccountId === id).length;

  const detailRows = useMemo(() => {
    if (!detail) return [];
    const id = detail === 'none' ? null : detail.id;
    const txs = transactions.filter((t) => (t.accountId ?? null) === id || (id === null && t.accountId && !accounts.some((a) => a.id === t.accountId)));
    const trs = id ? transfers.filter((t) => t.fromAccountId === id || t.toAccountId === id) : [];
    return sortByDateDesc(buildActivity(txs, trs, accountName));
  }, [detail, transactions, transfers, accounts, accountName]);

  if (loading) return <PageSkeleton />;

  const visible = accounts.filter((a) => showArchived || !a.archived);
  const unassigned = balances.get('none') ?? 0;
  const hasUnassigned = transactions.some((t) => !t.accountId || !accounts.some((a) => a.id === t.accountId));

  const remove = async (a: Account) => {
    const used = usageCount(a.id);
    if (used > 0) {
      toast.error('Akun masih memiliki riwayat', `${used} transaksi/transfer memakai akun ini. Arsipkan akun agar riwayat tetap utuh.`);
      return false;
    }
    if (await confirm({ title: `Hapus akun ${a.name}?`, description: 'Akun ini belum memiliki transaksi. Tindakan ini tidak dapat dibatalkan.' })) return deleteAccount(a.id);
    return false;
  };

  return (
    <div>
      <PageHeader
        title="Akun & Dompet"
        description="Kelola saldo tunai, rekening bank, dan e-wallet."
        actions={
          schemaReady && (
            <>
              <Button variant="outline" icon={<ArrowLeftRight size={16} />} onClick={() => openForm({ kind: 'transfer' })} disabled={accounts.filter((a) => !a.archived).length < 2}>
                Transfer
              </Button>
              <Button icon={<Plus size={18} />} onClick={() => setEditing('new')}>
                Tambah akun
              </Button>
            </>
          )
        }
      />
      {!schemaReady && <SchemaBanner feature="Akun, dompet & transfer" />}

      <Card className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted">Total saldo semua akun</p>
          <Money value={total} hidden={settings.hideBalance} className="mt-1 block text-[28px] font-bold tracking-tight text-ink" />
          <p className="mt-1 text-xs text-muted">Transfer antar akun tidak mengubah total saldo.</p>
        </div>
        {accounts.some((a) => a.archived) && (
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Tampilkan akun diarsipkan
          </label>
        )}
      </Card>

      {schemaReady && accounts.length === 0 && !hasUnassigned ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title="Belum ada akun"
            description="Tambahkan dompet tunai, rekening bank, atau e-wallet untuk melacak saldo masing-masing."
            action={
              <Button icon={<Plus size={18} />} onClick={() => setEditing('new')}>
                Tambah akun pertama
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((a) => (
            <AccountCard
              key={a.id}
              account={a}
              balance={balances.get(a.id) ?? 0}
              inflow={flows.get(a.id)?.in ?? 0}
              outflow={flows.get(a.id)?.out ?? 0}
              onOpen={() => setDetail(a)}
              onMenu={() => setEditing(a)}
            />
          ))}
          {hasUnassigned && (
            <AccountCard account={null} balance={unassigned} inflow={flows.get('none')?.in ?? 0} outflow={flows.get('none')?.out ?? 0} onOpen={() => setDetail('none')} />
          )}
        </div>
      )}
      {hasUnassigned && schemaReady && (
        <p className="mt-3 text-xs text-muted">
          "Tanpa akun" berisi transaksi yang dicatat sebelum fitur akun tersedia. Edit transaksinya untuk memindahkan ke akun tertentu.
        </p>
      )}
      <p className="mt-1 text-xs text-muted">Arus masuk/keluar dihitung untuk periode {formatRange(cycle)}.</p>

      {/* Riwayat mutasi */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail === 'none' ? 'Tanpa akun' : detail?.name ?? ''}
        description="Riwayat mutasi"
        size="lg"
        sheet
        footer={
          detail &&
          detail !== 'none' &&
          !detail.archived && (
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" icon={<ArrowLeftRight size={16} />} onClick={() => (setDetail(null), openForm({ kind: 'transfer', accountId: detail.id }))} disabled={accounts.filter((a) => !a.archived).length < 2}>
                Transfer
              </Button>
              <Button className="flex-1" icon={<Plus size={16} />} onClick={() => (setDetail(null), openForm({ accountId: detail.id }))}>
                Catat transaksi
              </Button>
            </div>
          )
        }
      >
        {detail && (
          <>
            <div className="mb-4 rounded-xl bg-subtle p-4">
              <p className="text-sm text-muted">Saldo saat ini</p>
              <Money value={balances.get(detail === 'none' ? 'none' : detail.id) ?? 0} className="text-2xl font-bold tracking-tight text-ink" />
              {detail !== 'none' && detail.initialBalance !== 0 && (
                <p className="mt-1 text-xs text-muted">
                  Termasuk saldo awal <Money value={detail.initialBalance} />
                </p>
              )}
            </div>
            {detailRows.length ? (
              <div className="-mx-2">
                <TransactionList rows={detailRows} perspectiveAccountId={detail === 'none' ? undefined : detail.id} />
              </div>
            ) : (
              <EmptyState compact icon={Wallet} title="Belum ada mutasi" description="Transaksi dan transfer untuk akun ini akan muncul di sini." />
            )}
          </>
        )}
      </Modal>

      <AccountFormModal
        state={editing}
        onClose={() => setEditing(null)}
        onSave={saveAccount}
        onDelete={async (a) => {
          if (await remove(a)) setEditing(null);
        }}
      />
    </div>
  );
};

const AccountFormModal: React.FC<{
  state: Account | 'new' | null;
  onClose: () => void;
  onSave: (a: Partial<Account> & { name: string }) => Promise<boolean>;
  onDelete: (a: Account) => void;
}> = ({ state, onClose, onSave, onDelete }) => {
  const prev = state && state !== 'new' ? state : undefined;
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('cash');
  const [initial, setInitial] = useState(0);
  const [negative, setNegative] = useState(false);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [archived, setArchived] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!state) return;
    setError('');
    setName(prev?.name ?? '');
    setType(prev?.type ?? 'cash');
    setInitial(Math.abs(prev?.initialBalance ?? 0));
    setNegative((prev?.initialBalance ?? 0) < 0);
    setColor(prev?.color ?? CATEGORY_COLORS[0]);
    setArchived(prev?.archived ?? false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const submit = async () => {
    if (!name.trim()) return setError('Nama akun wajib diisi.');
    setSaving(true);
    const ok = await onSave({ id: prev?.id, name: name.trim(), type, initialBalance: negative ? -initial : initial, color, archived });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={prev ? 'Edit akun' : 'Tambah akun'}
      size="md"
      sheet
      footer={
        <div className="flex items-center justify-between gap-2">
          {prev ? (
            <Button variant="danger-outline" icon={<Trash2 size={16} />} onClick={() => onDelete(prev)}>
              Hapus
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={submit} loading={saving}>
              Simpan
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="Nama akun" error={error}>
          {(id, d) => <Input id={id} aria-describedby={d} aria-invalid={!!error} value={name} maxLength={40} onChange={(e) => (setName(e.target.value), setError(''))} placeholder="Contoh: BCA, GoPay, Dompet" data-autofocus />}
        </Field>
        <div>
          <p className="mb-2 text-sm font-medium text-ink-2">Jenis akun</p>
          <Segmented<AccountType> label="Jenis akun" value={type} onChange={setType} options={(Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => ({ value: k, label: ACCOUNT_TYPES[k].label }))} />
        </div>
        <Field label="Saldo awal" hint="Saldo saat akun mulai dicatat di aplikasi.">
          {(id, d) => (
            <div className="space-y-2">
              <AmountInput id={id} aria-describedby={d} value={initial} onValueChange={setInitial} />
              <label className="flex items-center gap-2 text-sm text-ink-2">
                <input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} className="h-4 w-4 accent-brand-600" />
                Saldo minus (misal: kartu kredit / utang)
              </label>
            </div>
          )}
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-2">Warna</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} aria-label={`Warna ${c}`} className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-surface ${color === c ? 'ring-2 ring-ink' : ''}`} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
        {prev && (
          <label className="flex items-start gap-3 rounded-xl border border-line p-3">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                <Archive size={14} /> Arsipkan akun
              </span>
              <span className="text-xs text-muted">Akun disembunyikan dari pilihan, riwayat dan saldo tetap dihitung.</span>
            </span>
          </label>
        )}
      </div>
    </Modal>
  );
};

export default AccountsPage;
