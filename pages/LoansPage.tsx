import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Calendar, CheckCircle2, Clock, Paperclip, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useData } from '../store/data';
import { useConfirm } from '../store/feedback';
import { useRouter } from '../store/router';
import { Badge, Card, CardHeader, EmptyState, Money, PageHeader, PageSkeleton, ProgressBar } from '../components/ui/Display';
import { AmountInput, Field, Input, Select } from '../components/ui/Field';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { formatDate, formatRupiah, toISODate, toLocalDate, todayISO } from '../lib/format';
import { NO_SUB } from '../lib/catalog';
import { daysBetween } from '../lib/period';
import type { Angsuran, Pinjaman } from '../types';

/**
 * Jadwal angsuran bunga flat (logika existing): bunga per bulan = pokok × bunga tahunan / 12,
 * pokok dibagi rata sesuai tenor, jatuh tempo setiap tanggal 5 mulai bulan setelah pencairan.
 */
export const generateSchedule = (jumlah: number, bungaTahunan: number, tenor: number, tanggal: string): Omit<Pinjaman, 'id'> => {
  const bungaPerBulan = jumlah * (bungaTahunan / 100 / 12);
  const pokok = jumlah / tenor;
  const start = toLocalDate(tanggal);
  let sisa = jumlah;
  const angsuran: Angsuran[] = Array.from({ length: tenor }, (_, idx) => {
    const i = idx + 1;
    sisa -= pokok;
    return {
      id: `draft-${i}`,
      bulan: i,
      jumlah: pokok + bungaPerBulan,
      bunga: bungaPerBulan,
      pokok,
      sisaPinjaman: Math.max(0, Math.round(sisa * 100) / 100),
      jatuhTempo: toISODate(new Date(start.getFullYear(), start.getMonth() + i, 5)),
      status: 'belum_terbayar',
    };
  });
  return { jumlahPinjaman: jumlah, bungaTahunan, tenorBulan: tenor, tanggalPinjaman: tanggal, angsuran };
};

export const loanLabel = (l: Pick<Pinjaman, 'nama' | 'jumlahPinjaman'>) => l.nama?.trim() || `Pinjaman ${formatRupiah(l.jumlahPinjaman)}`;

const LoansPage: React.FC = () => {
  const { loading, loans, loansError, reloadLoans, createLoan, setAngsuranStatus, deleteLoan, loanNameReady } = useData();
  const confirm = useConfirm();
  const { navigate } = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [paying, setPaying] = useState<Angsuran | null>(null);
  const [showPaid, setShowPaid] = useState<boolean | null>(null);

  useEffect(() => {
    if (!selectedId && loans.length) setSelectedId(loans[0].id);
    if (selectedId && !loans.some((l) => l.id === selectedId)) setSelectedId(loans[0]?.id ?? null);
  }, [loans, selectedId]);

  const loan = loans.find((l) => l.id === selectedId) ?? null;

  const stats = useMemo(() => {
    if (!loan) return null;
    const total = loan.angsuran.reduce((s, a) => s + a.jumlah, 0);
    const paid = loan.angsuran.filter((a) => a.status === 'terbayar').reduce((s, a) => s + a.jumlah, 0);
    const paidCount = loan.angsuran.filter((a) => a.status === 'terbayar').length;
    const next = loan.angsuran.find((a) => a.status === 'belum_terbayar') ?? null;
    return { total, paid, unpaid: total - paid, ratio: total ? paid / total : 0, paidCount, next };
  }, [loan]);

  if (loading) return <PageSkeleton />;

  // Banyak angsuran lunas → sembunyikan secara default agar angsuran berikutnya langsung terlihat.
  const hasUnpaid = !!stats?.next;
  const paidShown = !hasUnpaid || (showPaid ?? (stats?.paidCount ?? 0) <= 6);
  const visibleAngsuran = loan ? (paidShown ? loan.angsuran : loan.angsuran.filter((a) => a.status === 'belum_terbayar')) : [];

  const cancelPayment = async (a: Angsuran) => {
    if (
      await confirm({
        title: `Batalkan pembayaran angsuran ke-${a.bulan}?`,
        description: 'Status akan kembali menjadi belum terbayar. Transaksi pengeluaran yang sudah tercatat tidak ikut dihapus — hapus manual di halaman Transaksi bila perlu.',
        confirmLabel: 'Batalkan pembayaran',
      })
    )
      await setAngsuranStatus(a.id, 'belum_terbayar');
  };

  const today = toLocalDate(todayISO());
  const dueBadge = (a: Angsuran) => {
    if (a.status === 'terbayar') return <Badge tone="success" icon={CheckCircle2}>Lunas</Badge>;
    const d = daysBetween(today, toLocalDate(a.jatuhTempo));
    if (d < 0) return <Badge tone="danger" icon={Clock}>Terlambat</Badge>;
    if (d <= 7) return <Badge tone="warning" icon={Clock}>{d === 0 ? 'Hari ini' : `${d} hari lagi`}</Badge>;
    return <Badge icon={Clock}>Belum</Badge>;
  };

  return (
    <div>
      <PageHeader
        title="Pinjaman"
        description="Pantau jadwal angsuran dan status pembayaran pinjaman."
        actions={
          <>
            {loan && (
              <Button
                variant="outline"
                icon={<Trash2 size={16} />}
                onClick={async () => {
                  if (await confirm({ title: 'Hapus pinjaman ini?', description: 'Pinjaman beserta seluruh jadwal angsurannya akan dihapus permanen.' })) deleteLoan(loan.id);
                }}
              >
                Hapus
              </Button>
            )}
            <Button icon={<Plus size={18} />} onClick={() => setFormOpen(true)}>
              Pinjaman baru
            </Button>
          </>
        }
      />

      {!loanNameReady && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-300/60 bg-warning-soft p-4 text-sm sm:flex-row sm:items-center">
          <p className="flex-1 text-ink">
            <span className="font-semibold">KPR Rumah GBR belum ada di daftar pinjaman.</span>{' '}
            <span className="text-muted">Jalankan migrasi 002 sekali di Supabase untuk menambahkan nama pinjaman dan jadwal KPR (sisa 16 angsuran).</span>
          </p>
          <Button size="sm" variant="outline" onClick={() => navigate('pengaturan', { tab: 'data' })}>
            Lihat caranya
          </Button>
        </div>
      )}

      {loansError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-expense-soft p-3.5 text-sm text-expense">
          Gagal memuat data pinjaman.
          <Button size="sm" variant="outline" onClick={reloadLoans}>
            Coba lagi
          </Button>
        </div>
      )}

      {!loan || !stats ? (
        <Card>
          <EmptyState
            icon={Calculator}
            title="Belum ada pinjaman"
            description="Buat pinjaman untuk menghasilkan jadwal angsuran otomatis dan pengingat jatuh tempo."
            action={
              <Button icon={<Plus size={18} />} onClick={() => setFormOpen(true)}>
                Buat pinjaman
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {loans.length > 1 && (
            <div className="max-w-sm">
              <Select aria-label="Pilih pinjaman" value={selectedId ?? ''} onChange={(e) => setSelectedId(e.target.value)}>
                {loans.map((l) => {
                  const done = !l.angsuran.some((a) => a.status === 'belum_terbayar');
                  return (
                    <option key={l.id} value={l.id}>
                      {loanLabel(l)} · {done ? 'Lunas' : `sisa ${formatRupiah(l.angsuran.filter((a) => a.status === 'belum_terbayar').reduce((s, a) => s + a.jumlah, 0))}`}
                    </option>
                  );
                })}
              </Select>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl bg-navy p-5 text-white dark:bg-[#0f1a2e] dark:ring-1 dark:ring-white/5 lg:col-span-2">
              <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl" aria-hidden />
              <div className="relative">
                <p className="text-[15px] font-semibold text-white">{loanLabel(loan)}</p>
                <p className="mt-2 text-sm text-slate-300">Total pinjaman (pokok)</p>
                <Money value={loan.jumlahPinjaman} className="mt-1 block text-[30px] font-bold tracking-tight" />
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300">
                  <span>Bunga {loan.bungaTahunan}%/tahun (flat)</span>
                  <span>Tenor {loan.tenorBulan} bulan</span>
                  <span>Mulai {formatDate(loan.tanggalPinjaman, 'medium')}</span>
                </div>
                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="text-slate-300">
                      {stats.paidCount} dari {loan.angsuran.length} angsuran lunas
                    </span>
                    <span className="num font-semibold">{Math.round(stats.ratio * 100)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={Math.round(stats.ratio * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progres pelunasan">
                    <div className="h-full rounded-full bg-brand-400 transition-[width] duration-700" style={{ width: `${stats.ratio * 100}%` }} />
                  </div>
                </div>
              </div>
            </div>
            <Card className="flex flex-col justify-between gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted">Terbayar</p>
                  <Money value={stats.paid} className="text-lg font-bold text-income" />
                </div>
                <div>
                  <p className="text-xs text-muted">Sisa tagihan</p>
                  <Money value={stats.unpaid} className="text-lg font-bold text-ink" />
                </div>
              </div>
              {stats.next ? (
                <div className="rounded-xl bg-subtle p-3">
                  <p className="text-xs text-muted">Angsuran berikutnya · ke-{stats.next.bulan}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <Money value={stats.next.jumlah} className="text-base font-bold text-ink" />
                    {dueBadge(stats.next)}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">Jatuh tempo {formatDate(stats.next.jatuhTempo, 'long')}</p>
                  <Button className="mt-3 w-full" size="sm" onClick={() => setPaying(stats.next)}>
                    Bayar sekarang
                  </Button>
                </div>
              ) : (
                <p className="flex items-center gap-2 rounded-xl bg-income-soft p-3 text-sm font-medium text-income">
                  <CheckCircle2 size={16} /> Pinjaman lunas 🎉
                </p>
              )}
            </Card>
          </div>

          <Card padded={false}>
            <div className="p-4 sm:p-5">
              <CardHeader
                className="mb-0"
                title="Jadwal angsuran"
                subtitle={paidShown ? 'Status pembayaran per bulan' : `${loan.angsuran.length - stats.paidCount} angsuran belum dibayar`}
                action={
                  hasUnpaid &&
                  stats.paidCount > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => setShowPaid(!paidShown)} aria-expanded={paidShown}>
                      {paidShown ? 'Sembunyikan yang lunas' : `Tampilkan yang lunas (${stats.paidCount})`}
                    </Button>
                  )
                }
              />
            </div>
            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-line bg-subtle/60 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th scope="col" className="px-5 py-2.5">No</th>
                    <th scope="col" className="px-5 py-2.5">Jatuh tempo</th>
                    <th scope="col" className="hidden px-5 py-2.5 text-right lg:table-cell">Pokok</th>
                    <th scope="col" className="hidden px-5 py-2.5 text-right lg:table-cell">Bunga</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Total</th>
                    <th scope="col" className="hidden px-5 py-2.5 text-right lg:table-cell">Sisa pinjaman</th>
                    <th scope="col" className="px-5 py-2.5">Status</th>
                    <th scope="col" className="px-5 py-2.5 text-right">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleAngsuran.map((a) => (
                    <tr key={a.id} className={a.status === 'terbayar' ? 'bg-income-soft/40' : ''}>
                      <td className="num px-5 py-3 text-muted">{a.bulan}</td>
                      <td className="px-5 py-3">
                        <span className="font-medium text-ink">{formatDate(a.jatuhTempo, 'medium')}</span>
                        {a.status === 'terbayar' && a.tanggalBayar && <span className="block text-xs text-income">Dibayar {formatDate(a.tanggalBayar, 'medium')}</span>}
                        {a.buktiBayar && (
                          <span className="flex items-center gap-1 text-xs text-muted">
                            <Paperclip size={11} /> {a.buktiBayar}
                          </span>
                        )}
                      </td>
                      <td className="hidden px-5 py-3 text-right lg:table-cell"><Money value={a.pokok} className="text-ink-2" /></td>
                      <td className="hidden px-5 py-3 text-right lg:table-cell"><Money value={a.bunga} className="text-ink-2" /></td>
                      <td className="px-5 py-3 text-right"><Money value={a.jumlah} className="font-semibold text-ink" /></td>
                      <td className="hidden px-5 py-3 text-right lg:table-cell"><Money value={a.sisaPinjaman} className="text-ink-2" /></td>
                      <td className="px-5 py-3">{dueBadge(a)}</td>
                      <td className="px-5 py-3 text-right">
                        {a.status === 'belum_terbayar' ? (
                          <Button size="sm" variant="outline" onClick={() => setPaying(a)}>
                            Bayar
                          </Button>
                        ) : (
                          <button onClick={() => cancelPayment(a)} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink" aria-label={`Batalkan pembayaran angsuran ke-${a.bulan}`}>
                            <RotateCcw size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-subtle/60 font-semibold">
                    <td colSpan={2} className="px-5 py-3 text-ink">Total</td>
                    <td className="hidden lg:table-cell" colSpan={2} />
                    <td className="px-5 py-3 text-right"><Money value={stats.total} className="text-ink" /></td>
                    <td colSpan={3} className="hidden lg:table-cell" />
                    <td colSpan={2} className="lg:hidden" />
                  </tr>
                </tfoot>
              </table>
            </div>
            {/* Mobile */}
            <ul className="divide-y divide-line border-t border-line md:hidden">
              {visibleAngsuran.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${a.status === 'terbayar' ? 'bg-income-soft text-income' : 'bg-subtle text-ink-2'}`}>
                    {a.status === 'terbayar' ? <CheckCircle2 size={16} /> : a.bulan}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <Money value={a.jumlah} className="text-[15px] font-semibold text-ink" />
                      {dueBadge(a)}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-muted">
                      <Calendar size={11} /> {formatDate(a.jatuhTempo, 'medium')}
                      {a.status === 'terbayar' && a.tanggalBayar && <span className="text-income"> · dibayar {formatDate(a.tanggalBayar, 'short')}</span>}
                    </p>
                  </div>
                  {a.status === 'belum_terbayar' ? (
                    <Button size="sm" variant="outline" onClick={() => setPaying(a)}>
                      Bayar
                    </Button>
                  ) : (
                    <button onClick={() => cancelPayment(a)} className="rounded-lg p-2 text-muted hover:bg-subtle" aria-label={`Batalkan pembayaran angsuran ke-${a.bulan}`}>
                      <RotateCcw size={16} />
                    </button>
                  )}
                </li>
              ))}
              <li className="flex justify-between bg-subtle/60 px-4 py-3 text-sm font-semibold text-ink">
                <span>Total</span>
                <Money value={stats.total} />
              </li>
            </ul>
          </Card>
        </div>
      )}

      <PaymentModal loan={loan} angsuran={paying} onClose={() => setPaying(null)} onConfirm={(data) => setAngsuranStatus(paying!.id, 'terbayar', data)} />
      <LoanFormModal open={formOpen} onClose={() => setFormOpen(false)} onCreate={createLoan} nameReady={loanNameReady} />
    </div>
  );
};

// Preferensi pencatatan pengeluaran saat bayar angsuran (per pinjaman).
const PAY_PREF_KEY = 'catat_uangku_loan_payment_pref';
type PayPref = { record: boolean; byLoan: Record<string, { category: string; sub: string; accountId: string }> };
const readPayPref = (): PayPref => {
  try {
    return { record: true, byLoan: {}, ...JSON.parse(localStorage.getItem(PAY_PREF_KEY) || '{}') };
  } catch {
    return { record: true, byLoan: {} };
  }
};
const writePayPref = (p: PayPref) => {
  try {
    localStorage.setItem(PAY_PREF_KEY, JSON.stringify(p));
  } catch {
    /* abaikan */
  }
};

const PaymentModal: React.FC<{
  loan: Pinjaman | null;
  angsuran: Angsuran | null;
  onClose: () => void;
  onConfirm: (data: { tanggalBayar: string; buktiBayar: string | null }) => Promise<boolean>;
}> = ({ loan, angsuran, onClose, onConfirm }) => {
  const { categories, accounts, schemaReady, addTransaction } = useData();
  const expenseCats = categories.filter((c) => c.type !== 'income');
  const [date, setDate] = useState(todayISO());
  const [file, setFile] = useState<File | null>(null);
  const [record, setRecord] = useState(true);
  const [category, setCategory] = useState('');
  const [sub, setSub] = useState(NO_SUB);
  const [accountId, setAccountId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!angsuran || !loan) return;
    setDate(todayISO());
    setFile(null);
    setError('');
    const pref = readPayPref();
    setRecord(pref.record);
    const saved = pref.byLoan[loan.id];
    const has = (name: string) => expenseCats.some((c) => c.name === name);
    // Default: KPR → "Angsuran KPR", lainnya → "Pinjaman".
    const guess = /kpr|rumah/i.test(loan.nama ?? '') && has('Angsuran KPR') ? 'Angsuran KPR' : has('Pinjaman') ? 'Pinjaman' : expenseCats[0]?.name ?? '';
    setCategory(saved && has(saved.category) ? saved.category : guess);
    setSub(saved?.sub ?? NO_SUB);
    setAccountId(saved && accounts.some((a) => a.id === saved.accountId) ? saved.accountId : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [angsuran, loan]);

  const subs = categories.find((c) => c.name === category)?.subcategories ?? [];

  const submit = async () => {
    if (!date) return setError('Pilih tanggal pembayaran.');
    if (file && file.size > 5 * 1024 * 1024) return setError('Ukuran file maksimal 5MB.');
    if (record && !category) return setError('Pilih kategori pengeluaran.');
    if (!angsuran || !loan) return;
    setSaving(true);
    // Perilaku existing: yang disimpan adalah nama file bukti bayar.
    const ok = await onConfirm({ tanggalBayar: date, buktiBayar: file?.name ?? null });
    if (ok && record) {
      await addTransaction({
        type: 'expense',
        mainCategory: category,
        subCategory: subs.includes(sub) ? sub : NO_SUB,
        amount: angsuran.jumlah,
        createdAt: date,
        description: `Angsuran ${angsuran.bulan} ${loanLabel(loan)}`,
        accountId: accountId || null,
        paymentMethod: null,
      });
    }
    const pref = readPayPref();
    writePayPref({ record, byLoan: { ...pref.byLoan, [loan.id]: { category, sub, accountId } } });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={!!angsuran}
      onClose={onClose}
      title="Konfirmasi pembayaran"
      size="sm"
      sheet
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} loading={saving} icon={<CheckCircle2 size={16} />}>
            Konfirmasi bayar
          </Button>
        </div>
      }
    >
      {angsuran && (
        <div className="space-y-4">
          <div className="rounded-xl bg-subtle p-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted">Angsuran ke-{angsuran.bulan}</span>
              <span className="font-medium text-ink">{formatDate(angsuran.jatuhTempo, 'medium')}</span>
            </div>
            <Money value={angsuran.jumlah} className="mt-1 block text-2xl font-bold text-ink" />
          </div>
          <Field label="Tanggal pembayaran" error={error}>
            {(id, d) => <Input id={id} aria-describedby={d} type="date" value={date} onChange={(e) => setDate(e.target.value)} data-autofocus />}
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-2">
              Bukti pembayaran <span className="text-xs font-normal text-muted">· opsional</span>
            </p>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong p-4 hover:border-brand-500 focus-within:border-brand-500">
              <Paperclip size={18} className="text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{file ? file.name : 'Pilih file bukti bayar'}</span>
                <span className="text-xs text-muted">PNG, JPG, atau PDF · maks. 5MB</span>
              </span>
              <input type="file" accept="image/*,.pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>

          <div className="rounded-xl border border-line">
            <label className="flex cursor-pointer items-start gap-3 p-3.5">
              <input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>
                <span className="block text-sm font-medium text-ink">Catat juga sebagai pengeluaran</span>
                <span className="text-xs text-muted">
                  Membuat transaksi "Angsuran {angsuran.bulan} {loan ? loanLabel(loan) : ''}" sebesar {formatRupiah(angsuran.jumlah)} agar saldo & laporan ikut terhitung.
                </span>
              </span>
            </label>
            {record && (
              <div className="grid gap-3 border-t border-line p-3.5 sm:grid-cols-2">
                <Field label="Kategori">
                  {(id) => (
                    <Select id={id} value={category} onChange={(e) => (setCategory(e.target.value), setSub(NO_SUB))}>
                      {expenseCats.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                {subs.length > 0 && (
                  <Field label="Sub kategori" optional>
                    {(id) => (
                      <Select id={id} value={sub} onChange={(e) => setSub(e.target.value)}>
                        <option value={NO_SUB}>Tanpa sub kategori</option>
                        {subs.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                )}
                {schemaReady && accounts.length > 0 && (
                  <Field label="Akun" optional>
                    {(id) => (
                      <Select id={id} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                        <option value="">Tanpa akun</option>
                        {accounts.filter((a) => !a.archived).map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};

const LoanFormModal: React.FC<{ open: boolean; onClose: () => void; onCreate: (p: Omit<Pinjaman, 'id'>) => Promise<boolean>; nameReady: boolean }> = ({
  open,
  onClose,
  onCreate,
  nameReady,
}) => {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(10000000);
  const [rate, setRate] = useState('3');
  const [tenor, setTenor] = useState('10');
  const [date, setDate] = useState(todayISO());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setName('');
      setDate(todayISO());
    }
  }, [open]);

  const rateNum = Number(rate.replace(',', '.'));
  const tenorNum = Math.floor(Number(tenor));
  const valid = amount > 0 && rateNum >= 0 && rateNum <= 100 && tenorNum >= 1 && tenorNum <= 360;
  const preview = valid ? generateSchedule(amount, rateNum, tenorNum, date) : null;

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!amount || amount <= 0) e.amount = 'Masukkan jumlah pinjaman.';
    if (Number.isNaN(rateNum) || rateNum < 0 || rateNum > 100) e.rate = 'Bunga 0–100%.';
    if (!tenorNum || tenorNum < 1 || tenorNum > 360) e.tenor = 'Tenor 1–360 bulan.';
    if (!date) e.date = 'Pilih tanggal.';
    setErrors(e);
    if (Object.keys(e).length || !preview) return;
    setSaving(true);
    const ok = await onCreate({ ...preview, nama: name.trim() || null });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pinjaman baru"
      description="Jadwal angsuran dihitung otomatis (bunga flat)."
      size="md"
      sheet
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit} loading={saving}>
            Buat pinjaman
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nama pinjaman" optional hint={nameReady ? undefined : 'Nama akan tersimpan setelah migrasi 002 dijalankan (Pengaturan → Data & akun).'}>
          {(id, d) => <Input id={id} aria-describedby={d} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Pinjaman teman, Cicilan motor" data-autofocus />}
        </Field>
        <Field label="Jumlah pinjaman" error={errors.amount}>
          {(id, d) => <AmountInput id={id} aria-describedby={d} value={amount} onValueChange={setAmount} />}
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Bunga / tahun" error={errors.rate}>
            {(id, d) => (
              <div className="relative">
                <Input id={id} aria-describedby={d} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className="pr-8" />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">%</span>
              </div>
            )}
          </Field>
          <Field label="Tenor (bulan)" error={errors.tenor}>
            {(id, d) => <Input id={id} aria-describedby={d} inputMode="numeric" value={tenor} onChange={(e) => setTenor(e.target.value.replace(/\D/g, ''))} />}
          </Field>
          <Field label="Tanggal" error={errors.date}>
            {(id, d) => <Input id={id} aria-describedby={d} type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-2.5 text-sm" />}
          </Field>
        </div>
        {preview && (
          <div className="rounded-xl bg-subtle p-4 text-sm">
            <p className="mb-2 font-semibold text-ink">Ringkasan</p>
            <dl className="space-y-1.5">
              {[
                ['Angsuran / bulan', formatRupiah(preview.angsuran[0].jumlah)],
                ['Bunga / bulan', formatRupiah(preview.angsuran[0].bunga)],
                ['Total dibayar', formatRupiah(preview.angsuran.reduce((s, a) => s + a.jumlah, 0))],
                ['Jatuh tempo pertama', formatDate(preview.angsuran[0].jatuhTempo, 'long')],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="num font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default LoansPage;
