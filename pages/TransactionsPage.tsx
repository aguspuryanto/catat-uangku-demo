import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileDown, Plus, ReceiptText, Search, SearchX, X } from 'lucide-react';
import { useData } from '../store/data';
import { useSettings } from '../store/settings';
import { useRouter } from '../store/router';
import { useTxActions } from '../store/ui';
import TransactionList from '../components/finance/TransactionList';
import { Card, EmptyState, Money, PageHeader, Skeleton } from '../components/ui/Display';
import { Input, Segmented, Select } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { buildActivity } from '../lib/finance';
import { cycleLabel, formatRange, getCycle, inRange, type DateRange } from '../lib/period';
import { formatDate, toISODate, toLocalDate } from '../lib/format';
import { downloadCSV } from '../lib/csv';
import { NO_SUB } from '../lib/catalog';

type TypeFilter = 'all' | 'income' | 'expense' | 'transfer';
type SortKey = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';
const PAGE_SIZE = 20;

const TransactionsPage: React.FC = () => {
  const { loading, transactions, transfers, categories, accounts, schemaReady, accountName, connected } = useData();
  const { settings } = useSettings();
  const { query } = useRouter();
  const { openForm } = useTxActions();

  const [q, setQ] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [category, setCategory] = useState(query.get('category') ?? '');
  const [account, setAccount] = useState(query.get('account') ?? '');
  // Periode: "c0".."c11" = siklus aktif & sebelumnya (perilaku lama), "year", "all", "custom".
  const [periodKey, setPeriodKey] = useState(query.get('period') ?? 'c0');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [sort, setSort] = useState<SortKey>('date-desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(query.get('category') ?? '');
    if (query.get('account')) setAccount(query.get('account')!);
  }, [query]);

  const periodOptions = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const r = getCycle(now, settings.periodStartDay, -i);
      return { key: `c${i}`, label: i === 0 ? `Periode aktif (${cycleLabel(r)})` : cycleLabel(r, true), range: r };
    });
  }, [settings.periodStartDay]);

  const range: DateRange | null = useMemo(() => {
    if (periodKey === 'all') return null;
    if (periodKey === 'year') {
      const y = new Date().getFullYear();
      return { start: new Date(y, 0, 1), end: new Date(y, 11, 31) };
    }
    if (periodKey === 'custom') {
      if (!custom.from || !custom.to) return null;
      const s = toLocalDate(custom.from);
      const e = toLocalDate(custom.to);
      return s <= e ? { start: s, end: e } : { start: e, end: s };
    }
    return periodOptions.find((o) => o.key === periodKey)?.range ?? periodOptions[0].range;
  }, [periodKey, custom, periodOptions]);

  const allRows = useMemo(() => buildActivity(transactions, transfers, accountName), [transactions, transfers, accountName]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = allRows.filter((r) => {
      if (range && !inRange(r.date, range)) return false;
      if (type !== 'all' && r.type !== type) return false;
      if (category && r.category !== category) return false;
      if (account) {
        const acc = account === 'none' ? null : account;
        if (r.kind === 'transfer' ? r.accountId !== acc && r.toAccountId !== acc : (r.accountId ?? null) !== acc) return false;
      }
      if (needle) {
        const hay = [r.title, r.category, r.subCategory !== NO_SUB ? r.subCategory : '', accountName(r.accountId), r.paymentMethod ?? '', String(r.amount)]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const dateVal = (s: string) => toLocalDate(s).getTime();
    rows.sort((a, b) => {
      switch (sort) {
        case 'date-asc':
          return dateVal(a.date) - dateVal(b.date);
        case 'amount-desc':
          return b.amount - a.amount;
        case 'amount-asc':
          return a.amount - b.amount;
        default:
          return dateVal(b.date) - dateVal(a.date);
      }
    });
    return rows;
  }, [allRows, range, type, category, account, q, sort, accountName]);

  useEffect(() => setPage(1), [q, type, category, account, periodKey, custom, sort]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => {
          if (r.type === 'income') acc.income += r.amount;
          else if (r.type === 'expense') acc.expense += r.amount;
          return acc;
        },
        { income: 0, expense: 0 },
      ),
    [filtered],
  );

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const grouped = sort.startsWith('date');
  const hasFilter = !!(q || type !== 'all' || category || account);

  const resetFilters = () => {
    setQ('');
    setType('all');
    setCategory('');
    setAccount('');
  };

  const exportCSV = () => {
    downloadCSV(
      `transaksi_catat_uangku_${toISODate(new Date())}.csv`,
      ['Tanggal', 'Jenis', 'Kategori Utama', 'Sub Kategori', 'Keterangan', 'Akun', 'Metode', 'Jumlah'],
      filtered.map((r) => [
        toISODate(toLocalDate(r.date)),
        r.type === 'income' ? 'Pemasukan' : r.type === 'expense' ? 'Pengeluaran' : 'Transfer',
        r.category,
        r.subCategory === NO_SUB ? '-' : r.subCategory,
        r.kind === 'transfer' ? r.transfer?.description || r.title : r.tx?.description || '',
        r.kind === 'transfer' ? `${accountName(r.accountId)} → ${accountName(r.toAccountId)}` : schemaReady ? accountName(r.accountId) : '-',
        r.paymentMethod ?? '-',
        r.amount,
      ]),
    );
  };

  const catOptions = useMemo(() => {
    const names = new Set(categories.map((c) => c.name));
    transactions.forEach((t) => names.add(t.mainCategory));
    return [...names].sort((a, b) => a.localeCompare(b, 'id'));
  }, [categories, transactions]);

  return (
    <div>
      <PageHeader
        title="Transaksi"
        description="Cari, filter, dan kelola seluruh catatan keuangan Anda."
        actions={
          <>
            <Button variant="outline" icon={<FileDown size={16} />} onClick={exportCSV} disabled={!filtered.length}>
              Export CSV
            </Button>
            <Button icon={<Plus size={18} />} onClick={() => openForm()}>
              Tambah
            </Button>
          </>
        }
      />

      {connected === false && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-expense-soft p-3.5 text-sm font-medium text-expense dark:border-red-500/20">
          Gagal terhubung ke Supabase. Periksa koneksi internet lalu muat ulang halaman.
        </div>
      )}

      <Card className="mb-4 space-y-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari catatan, kategori, akun, atau nominal…" className="pl-10 pr-10" aria-label="Cari transaksi" type="search" />
          {q && (
            <button onClick={() => setQ('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink" aria-label="Hapus pencarian">
              <X size={16} />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Select aria-label="Periode" value={periodKey} onChange={(e) => setPeriodKey(e.target.value)}>
            {periodOptions.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
            <option value="year">Tahun ini</option>
            <option value="all">Semua waktu</option>
            <option value="custom">Rentang kustom…</option>
          </Select>
          <Select aria-label="Kategori" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Semua kategori</option>
            {catOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          {schemaReady ? (
            <Select aria-label="Akun" value={account} onChange={(e) => setAccount(e.target.value)}>
              <option value="">Semua akun</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
              <option value="none">Tanpa akun</option>
            </Select>
          ) : (
            <div className="hidden md:block" />
          )}
          <Select aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="date-desc">Terbaru</option>
            <option value="date-asc">Terlama</option>
            <option value="amount-desc">Nominal terbesar</option>
            <option value="amount-asc">Nominal terkecil</option>
          </Select>
        </div>
        {periodKey === 'custom' && (
          <div className="grid grid-cols-2 gap-2 sm:max-w-md">
            <Input type="date" aria-label="Dari tanggal" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
            <Input type="date" aria-label="Sampai tanggal" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          </div>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented<TypeFilter>
            label="Jenis transaksi"
            size="sm"
            value={type}
            onChange={setType}
            className="sm:w-auto"
            options={[
              { value: 'all', label: 'Semua' },
              { value: 'income', label: 'Pemasukan', activeClass: 'text-income' },
              { value: 'expense', label: 'Pengeluaran', activeClass: 'text-expense' },
              ...(schemaReady ? [{ value: 'transfer' as const, label: 'Transfer', activeClass: 'text-transfer' }] : []),
            ]}
          />
          <p className="text-sm text-muted">
            {range ? formatRange(range) : 'Semua waktu'} · <span className="font-medium text-ink">{filtered.length}</span> transaksi
          </p>
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: 'Pemasukan', value: totals.income, cls: 'text-income' },
          { label: 'Pengeluaran', value: totals.expense, cls: 'text-expense' },
          { label: 'Selisih', value: totals.income - totals.expense, cls: 'text-ink', signed: true },
        ].map((s) => (
          <div key={s.label} className="card px-3 py-3 sm:px-4">
            <p className="text-xs text-muted sm:text-sm">{s.label}</p>
            <Money value={s.value} signed={s.signed} className={`mt-0.5 block truncate text-sm font-bold sm:text-lg ${s.cls}`} />
          </div>
        ))}
      </div>

      <Card padded={false} className="p-2 sm:p-3">
        {loading ? (
          <div className="space-y-3 p-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        ) : pageRows.length ? (
          <TransactionList rows={pageRows} grouped={grouped} />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="Belum ada transaksi"
            description="Catat pemasukan atau pengeluaran pertama Anda — hanya butuh beberapa detik."
            action={
              <Button icon={<Plus size={18} />} onClick={() => openForm()}>
                Catat transaksi
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={SearchX}
            title="Tidak ada transaksi yang cocok"
            description={hasFilter ? 'Coba ubah kata kunci atau filter yang digunakan.' : `Tidak ada transaksi pada ${range ? formatRange(range) : 'periode ini'}.`}
            action={
              hasFilter ? (
                <Button variant="outline" onClick={resetFilters}>
                  Reset filter
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setPeriodKey('all')}>
                  Tampilkan semua waktu
                </Button>
              )
            }
          />
        )}
      </Card>

      {pages > 1 && (
        <nav aria-label="Paginasi" className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} dari {filtered.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} aria-label="Halaman sebelumnya">
              <ChevronLeft size={18} />
            </Button>
            <span className="num px-3 text-sm font-medium text-ink">
              {page} / {pages}
            </span>
            <Button variant="outline" size="icon" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page === pages} aria-label="Halaman berikutnya">
              <ChevronRight size={18} />
            </Button>
          </div>
        </nav>
      )}
      <p className="sr-only" aria-live="polite">
        {filtered.length} transaksi ditemukan{range ? `, ${formatDate(range.start)} sampai ${formatDate(range.end)}` : ''}
      </p>
    </div>
  );
};

export default TransactionsPage;
