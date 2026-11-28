import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Shapes, Trash2, X } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useConfirm, useToast } from '../store/feedback';
import { useRouter } from '../store/router';
import { Badge, Card, CategoryIcon, EmptyState, Money, PageHeader, PageSkeleton, SchemaBanner } from '../components/ui/Display';
import { Field, Input, Segmented } from '../components/ui/Field';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../lib/catalog';
import { filterByRange } from '../lib/finance';
import { getCycle } from '../lib/period';
import type { Category, CategoryType } from '../types';

const CategoriesPage: React.FC = () => {
  const { loading, schemaReady, categories, transactions, saveCategory, deleteCategory } = useData();
  const { settings } = useSettings();
  const { navigate } = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  const stats = useMemo(() => {
    const cycle = getCycle(new Date(), settings.periodStartDay);
    const inCycle = filterByRange(transactions, cycle);
    const map = new Map<string, { count: number; period: number }>();
    for (const t of transactions) {
      const s = map.get(t.mainCategory) || { count: 0, period: 0 };
      s.count++;
      map.set(t.mainCategory, s);
    }
    for (const t of inCycle) {
      const s = map.get(t.mainCategory)!;
      s.period += t.amount;
    }
    return map;
  }, [transactions, settings.periodStartDay]);

  if (loading) return <PageSkeleton />;

  const list = categories.filter((c) => (tab === 'income' ? c.type !== 'expense' : c.type !== 'income'));

  const remove = async (c: Category) => {
    const used = stats.get(c.name)?.count ?? 0;
    if (used > 0) {
      toast.error('Kategori sedang dipakai', `${used} transaksi memakai "${c.name}". Pindahkan transaksinya dulu agar data tidak hilang.`);
      return;
    }
    if (await confirm({ title: `Hapus kategori ${c.name}?`, description: 'Kategori ini belum dipakai transaksi mana pun.' })) await deleteCategory(c.id);
  };

  return (
    <div>
      <PageHeader
        title="Kategori"
        description="Atur kategori pemasukan & pengeluaran beserta ikon dan warnanya."
        actions={
          schemaReady && (
            <Button icon={<Plus size={18} />} onClick={() => setEditing('new')}>
              Tambah kategori
            </Button>
          )
        }
      />
      {!schemaReady && <SchemaBanner feature="Mengelola kategori" />}

      <Segmented<'expense' | 'income'>
        label="Jenis kategori"
        value={tab}
        onChange={setTab}
        className="mb-5 max-w-xs"
        options={[
          { value: 'expense', label: 'Pengeluaran' },
          { value: 'income', label: 'Pemasukan' },
        ]}
      />

      {list.length === 0 ? (
        <Card>
          <EmptyState icon={Shapes} title="Belum ada kategori" action={schemaReady && <Button onClick={() => setEditing('new')}>Tambah kategori</Button>} />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const s = stats.get(c.name);
            return (
              <Card key={c.id} className="flex flex-col">
                <div className="flex items-start gap-3">
                  <CategoryIcon category={c} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[15px] font-semibold text-ink">{c.name}</p>
                      {c.type === 'both' && <Badge tone="info">Keduanya</Badge>}
                    </div>
                    <p className="text-[13px] text-muted">
                      {s?.count ?? 0} transaksi · bulan ini <Money value={s?.period ?? 0} className="font-medium text-ink-2" />
                    </p>
                  </div>
                  {schemaReady && (
                    <div className="flex shrink-0 gap-0.5">
                      <button onClick={() => setEditing(c)} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink" aria-label={`Edit kategori ${c.name}`}>
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => remove(c)} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-expense" aria-label={`Hapus kategori ${c.name}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
                {c.subcategories.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.subcategories.map((sub) => (
                      <span key={sub} className="rounded-full bg-subtle px-2 py-0.5 text-xs text-ink-2">
                        {sub}
                      </span>
                    ))}
                  </div>
                )}
                {(s?.count ?? 0) > 0 && (
                  <button onClick={() => navigate('transaksi', { category: c.name, period: 'all' })} className="mt-auto pt-3 text-left text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
                    Lihat transaksi →
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <CategoryFormModal
        state={editing}
        defaultType={tab}
        onClose={() => setEditing(null)}
        existingNames={categories.map((c) => c.name)}
        usageOf={(name) => stats.get(name)?.count ?? 0}
        onSave={async (data, prev) => {
          if (prev && prev.name !== data.name) {
            const used = stats.get(prev.name)?.count ?? 0;
            if (
              used > 0 &&
              !(await confirm({
                title: 'Ganti nama kategori?',
                description: `${used} transaksi dan anggaran terkait akan ikut diperbarui dari "${prev.name}" menjadi "${data.name}".`,
                confirmLabel: 'Ganti nama',
                tone: 'primary',
              }))
            )
              return false;
          }
          return saveCategory({ ...data, id: prev?.id }, prev?.name);
        }}
      />
    </div>
  );
};

const CategoryFormModal: React.FC<{
  state: Category | 'new' | null;
  defaultType: 'expense' | 'income';
  onClose: () => void;
  existingNames: string[];
  usageOf: (name: string) => number;
  onSave: (c: Omit<Category, 'id' | 'sortOrder'>, prev?: Category) => Promise<boolean>;
}> = ({ state, defaultType, onClose, existingNames, onSave }) => {
  const prev = state && state !== 'new' ? state : undefined;
  const [name, setName] = useState('');
  const [type, setType] = useState<CategoryType>('expense');
  const [icon, setIcon] = useState('wallet');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [subs, setSubs] = useState<string[]>([]);
  const [subInput, setSubInput] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!state) return;
    setError('');
    setSubInput('');
    setName(prev?.name ?? '');
    setType(prev?.type ?? defaultType);
    setIcon(prev?.icon ?? 'wallet');
    setColor(prev?.color ?? CATEGORY_COLORS[existingNames.length % CATEGORY_COLORS.length]);
    setSubs(prev?.subcategories ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const addSub = () => {
    const v = subInput.trim();
    if (v && !subs.includes(v) && v !== 'None') setSubs([...subs, v]);
    setSubInput('');
  };

  const submit = async () => {
    const n = name.trim();
    if (!n) return setError('Nama kategori wajib diisi.');
    if (n.toLowerCase() === 'transfer') return setError('"Transfer" adalah nama sistem.');
    if (existingNames.some((x) => x.toLowerCase() === n.toLowerCase() && x !== prev?.name)) return setError('Nama kategori sudah dipakai.');
    setSaving(true);
    const ok = await onSave({ name: n, type, icon, color, subcategories: subInput.trim() ? [...subs, subInput.trim()] : subs }, prev);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={prev ? 'Edit kategori' : 'Tambah kategori'}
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
        <div className="flex items-end gap-3">
          <CategoryIcon category={{ icon, color }} size="lg" />
          <Field label="Nama kategori" error={error} className="flex-1">
            {(id, d) => (
              <Input id={id} aria-describedby={d} aria-invalid={!!error} value={name} maxLength={40} onChange={(e) => (setName(e.target.value), setError(''))} placeholder="Contoh: Transportasi" data-autofocus />
            )}
          </Field>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-ink-2">Jenis</p>
          <Segmented<CategoryType>
            label="Jenis kategori"
            value={type}
            onChange={setType}
            options={[
              { value: 'expense', label: 'Pengeluaran' },
              { value: 'income', label: 'Pemasukan' },
              { value: 'both', label: 'Keduanya' },
            ]}
          />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-2">Ikon</legend>
          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(key)}
                aria-pressed={icon === key}
                aria-label={`Ikon ${key}`}
                className={`flex aspect-square items-center justify-center rounded-lg border ${icon === key ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line text-ink-2 hover:bg-subtle'}`}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-2">Warna</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-pressed={color === c}
                aria-label={`Warna ${c}`}
                className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition ${color === c ? 'ring-2 ring-ink' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <div>
          <p className="mb-2 text-sm font-medium text-ink-2">
            Sub kategori <span className="text-xs font-normal text-muted">· opsional</span>
          </p>
          <div className="flex gap-2">
            <Input
              value={subInput}
              onChange={(e) => setSubInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSub())}
              placeholder="Ketik lalu tekan Enter"
              aria-label="Tambah sub kategori"
              maxLength={40}
            />
            <Button variant="outline" onClick={addSub}>
              Tambah
            </Button>
          </div>
          {subs.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {subs.map((s) => (
                <span key={s} className="inline-flex items-center gap-1 rounded-full bg-subtle py-1 pl-2.5 pr-1 text-sm text-ink-2">
                  {s}
                  <button onClick={() => setSubs(subs.filter((x) => x !== s))} className="rounded-full p-0.5 hover:bg-line" aria-label={`Hapus sub kategori ${s}`}>
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default CategoriesPage;
