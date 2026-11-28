import { createClient, type PostgrestError } from '@supabase/supabase-js';
import type { Account, Angsuran, Budget, Category, Goal, Pinjaman, Transaction, Transfer } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);

// Kompatibilitas: helper format lama kini tinggal di lib/format.
export { formatRupiah } from '../lib/format';

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

/** Error karena tabel/kolom belum ada (migrasi belum dijalankan). */
export const isMissingSchemaError = (error: Partial<PostgrestError> | null | undefined) =>
  !!error && ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(String(error.code));

/** Pesan error yang ramah pengguna. */
export const friendlyError = (error: unknown): string => {
  const e = error as Partial<PostgrestError> & { message?: string };
  if (!e) return 'Terjadi kesalahan tak terduga.';
  if (e.code === '42501') return 'Akses database ditolak (RLS). Jalankan SQL di FIX_DATABASE_ACCESS.md.';
  if (e.code === '23503') return 'Data masih dipakai oleh data lain sehingga tidak bisa dihapus.';
  if (e.code === '23505') return 'Data dengan nama yang sama sudah ada.';
  if (isMissingSchemaError(e)) return 'Fitur ini membutuhkan migrasi database. Buka Pengaturan → Data.';
  if (e.message?.includes('Failed to fetch')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return e.message || 'Terjadi kesalahan tak terduga.';
};

/** Cek apakah migrasi 001_redesign_modules sudah dijalankan. */
export const checkSchema = async (): Promise<boolean> => {
  const [akun, cols] = await Promise.all([
    supabase.from('akun').select('id').limit(1),
    supabase.from('transaksi').select('account_id,payment_method').limit(1),
  ]);
  return !akun.error && !cols.error;
};

// =====================================================================
// TRANSAKSI
// =====================================================================

const mapTransaction = (t: any): Transaction => ({
  id: String(t.id),
  type: t.type,
  mainCategory: t.main_category,
  subCategory: t.sub_category ?? 'None',
  amount: num(t.amount),
  createdAt: t.created_at,
  description: t.description ?? '',
  accountId: t.account_id ?? null,
  paymentMethod: t.payment_method ?? null,
});

export const getTransactions = async (): Promise<{ data: Transaction[]; error: any }> => {
  const { data, error } = await supabase
    .from('transaksi')
    .select('*')
    .is('parent_id', null)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching transactions:', error);
    return { data: [], error };
  }
  return { data: (data || []).map(mapTransaction), error: null };
};

type TxInput = Omit<Transaction, 'id'>;

const txPayload = (t: Partial<TxInput>, withExtended: boolean) => {
  const payload: Record<string, unknown> = {};
  if (t.type !== undefined) payload.type = t.type;
  if (t.mainCategory !== undefined) payload.main_category = t.mainCategory;
  if (t.subCategory !== undefined) payload.sub_category = t.subCategory;
  if (t.amount !== undefined) payload.amount = t.amount;
  if (t.createdAt !== undefined) payload.created_at = t.createdAt;
  if (t.description !== undefined) payload.description = t.description;
  // Kolom baru hanya dikirim bila migrasi sudah dijalankan.
  if (withExtended) {
    if (t.accountId !== undefined) payload.account_id = t.accountId || null;
    if (t.paymentMethod !== undefined) payload.payment_method = t.paymentMethod || null;
  }
  return payload;
};

export const createTransaction = async (transaction: TxInput, withExtended = false): Promise<Transaction> => {
  const { data, error } = await supabase
    .from('transaksi')
    .insert(txPayload(transaction, withExtended))
    .select()
    .single();
  if (error) throw error;
  return mapTransaction(data);
};

export const updateTransaction = async (id: string, changes: Partial<TxInput>, withExtended = false): Promise<Transaction> => {
  const { data, error } = await supabase
    .from('transaksi')
    .update(txPayload(changes, withExtended))
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return mapTransaction(data);
};

export const removeTransaction = async (id: string) => {
  const { error } = await supabase.from('transaksi').delete().eq('id', id);
  if (error) throw error;
};

/** Ganti nama kategori pada transaksi existing (dipakai saat kategori di-rename). */
export const renameTransactionCategory = async (from: string, to: string) => {
  const { error } = await supabase.from('transaksi').update({ main_category: to }).eq('main_category', from);
  if (error) throw error;
};

// =====================================================================
// AKUN
// =====================================================================

const mapAccount = (a: any): Account => ({
  id: String(a.id),
  name: a.name,
  type: a.type,
  initialBalance: num(a.initial_balance),
  color: a.color,
  archived: !!a.archived,
  createdAt: a.created_at,
});

export const getAccounts = async (): Promise<Account[]> => {
  const { data, error } = await supabase.from('akun').select('*').order('created_at');
  if (error) throw error;
  return (data || []).map(mapAccount);
};

export const saveAccount = async (a: Partial<Account> & { name: string }): Promise<Account> => {
  const payload = {
    name: a.name,
    type: a.type ?? 'cash',
    initial_balance: a.initialBalance ?? 0,
    color: a.color ?? null,
    archived: a.archived ?? false,
  };
  const q = a.id
    ? supabase.from('akun').update(payload).eq('id', a.id).select().single()
    : supabase.from('akun').insert(payload).select().single();
  const { data, error } = await q;
  if (error) throw error;
  return mapAccount(data);
};

export const deleteAccount = async (id: string) => {
  const { error } = await supabase.from('akun').delete().eq('id', id);
  if (error) throw error;
};

// =====================================================================
// TRANSFER
// =====================================================================

const mapTransfer = (t: any): Transfer => ({
  id: String(t.id),
  fromAccountId: String(t.from_account_id),
  toAccountId: String(t.to_account_id),
  amount: num(t.amount),
  date: t.date,
  description: t.description ?? '',
  createdAt: t.created_at,
});

export const getTransfers = async (): Promise<Transfer[]> => {
  const { data, error } = await supabase.from('transfer').select('*').order('date', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapTransfer);
};

export const saveTransfer = async (t: Omit<Transfer, 'id' | 'createdAt'> & { id?: string }): Promise<Transfer> => {
  const payload = {
    from_account_id: t.fromAccountId,
    to_account_id: t.toAccountId,
    amount: t.amount,
    date: t.date,
    description: t.description || null,
  };
  const q = t.id
    ? supabase.from('transfer').update(payload).eq('id', t.id).select().single()
    : supabase.from('transfer').insert(payload).select().single();
  const { data, error } = await q;
  if (error) throw error;
  return mapTransfer(data);
};

export const deleteTransfer = async (id: string) => {
  const { error } = await supabase.from('transfer').delete().eq('id', id);
  if (error) throw error;
};

// =====================================================================
// KATEGORI
// =====================================================================

const mapCategory = (c: any): Category => ({
  id: String(c.id),
  name: c.name,
  type: c.type,
  icon: c.icon,
  color: c.color,
  subcategories: c.subcategories || [],
  sortOrder: c.sort_order ?? 0,
});

export const getCategories = async (): Promise<Category[]> => {
  const { data, error } = await supabase.from('kategori').select('*').order('sort_order').order('name');
  if (error) throw error;
  return (data || []).map(mapCategory);
};

export const saveCategory = async (c: Omit<Category, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }): Promise<Category> => {
  const payload = {
    name: c.name,
    type: c.type,
    icon: c.icon,
    color: c.color,
    subcategories: c.subcategories,
    ...(c.sortOrder !== undefined ? { sort_order: c.sortOrder } : {}),
  };
  const q = c.id
    ? supabase.from('kategori').update(payload).eq('id', c.id).select().single()
    : supabase.from('kategori').insert(payload).select().single();
  const { data, error } = await q;
  if (error) throw error;
  return mapCategory(data);
};

export const deleteCategory = async (id: string) => {
  const { error } = await supabase.from('kategori').delete().eq('id', id);
  if (error) throw error;
};

// =====================================================================
// ANGGARAN
// =====================================================================

const mapBudget = (b: any): Budget => ({ id: String(b.id), category: b.category, amount: num(b.amount) });

export const getBudgets = async (): Promise<Budget[]> => {
  const { data, error } = await supabase.from('anggaran').select('*').order('created_at');
  if (error) throw error;
  return (data || []).map(mapBudget);
};

export const saveBudget = async (b: { id?: string; category: string; amount: number }): Promise<Budget> => {
  const payload = { category: b.category, amount: b.amount };
  const q = b.id
    ? supabase.from('anggaran').update(payload).eq('id', b.id).select().single()
    : supabase.from('anggaran').insert(payload).select().single();
  const { data, error } = await q;
  if (error) throw error;
  return mapBudget(data);
};

export const deleteBudget = async (id: string) => {
  const { error } = await supabase.from('anggaran').delete().eq('id', id);
  if (error) throw error;
};

export const renameBudgetCategory = async (from: string, to: string) => {
  const { error } = await supabase.from('anggaran').update({ category: to }).eq('category', from);
  if (error) throw error;
};

// =====================================================================
// TARGET KEUANGAN
// =====================================================================

const mapGoal = (g: any): Goal => ({
  id: String(g.id),
  name: g.name,
  type: g.type,
  targetAmount: num(g.target_amount),
  currentAmount: num(g.current_amount),
  deadline: g.deadline,
  color: g.color,
  createdAt: g.created_at,
});

export const getGoals = async (): Promise<Goal[]> => {
  const { data, error } = await supabase.from('target_keuangan').select('*').order('created_at');
  if (error) throw error;
  return (data || []).map(mapGoal);
};

export const saveGoal = async (g: Partial<Goal> & { name: string; targetAmount: number }): Promise<Goal> => {
  const payload: Record<string, unknown> = {
    name: g.name,
    type: g.type ?? 'saving',
    target_amount: g.targetAmount,
    deadline: g.deadline || null,
    color: g.color ?? null,
  };
  if (g.currentAmount !== undefined) payload.current_amount = g.currentAmount;
  const q = g.id
    ? supabase.from('target_keuangan').update(payload).eq('id', g.id).select().single()
    : supabase.from('target_keuangan').insert(payload).select().single();
  const { data, error } = await q;
  if (error) throw error;
  return mapGoal(data);
};

export const deleteGoal = async (id: string) => {
  const { error } = await supabase.from('target_keuangan').delete().eq('id', id);
  if (error) throw error;
};

// =====================================================================
// PINJAMAN (existing)
// =====================================================================

const mapAngsuran = (a: any): Angsuran => ({
  id: String(a.id),
  bulan: a.bulan,
  jumlah: num(a.jumlah),
  bunga: num(a.bunga),
  pokok: num(a.pokok),
  sisaPinjaman: num(a.sisa_pinjaman),
  jatuhTempo: a.jatuh_tempo,
  status: a.status,
  tanggalBayar: a.tanggal_bayar,
  buktiBayar: a.bukti_bayar,
});

export const getPinjaman = async (): Promise<{ data: Pinjaman[]; error: any }> => {
  const { data: pinjamanData, error: pinjamanError } = await supabase
    .from('pinjaman')
    .select('*')
    .order('created_at', { ascending: false });

  if (pinjamanError) return { data: [], error: pinjamanError };
  if (!pinjamanData || pinjamanData.length === 0) return { data: [], error: null };

  // Satu query untuk semua angsuran (menggantikan N+1 query sebelumnya).
  const ids = pinjamanData.map((p: any) => p.id);
  const { data: angsuranData, error: angsuranError } = await supabase
    .from('angsuran')
    .select('*')
    .in('pinjaman_id', ids)
    .order('bulan', { ascending: true });
  if (angsuranError) return { data: [], error: angsuranError };

  const byLoan = new Map<string, Angsuran[]>();
  for (const a of angsuranData || []) {
    const key = String(a.pinjaman_id);
    if (!byLoan.has(key)) byLoan.set(key, []);
    byLoan.get(key)!.push(mapAngsuran(a));
  }

  return {
    data: pinjamanData.map((p: any) => ({
      id: String(p.id),
      nama: p.nama ?? null,
      jumlahPinjaman: num(p.jumlah_pinjaman),
      bungaTahunan: num(p.bunga_tahunan),
      tenorBulan: p.tenor_bulan,
      tanggalPinjaman: p.tanggal_pinjaman,
      angsuran: byLoan.get(String(p.id)) || [],
    })),
    error: null,
  };
};

/** Cek apakah kolom pinjaman.nama sudah ada (migrasi 002). */
export const checkLoanName = async (): Promise<boolean> => {
  const { error } = await supabase.from('pinjaman').select('nama').limit(1);
  return !error;
};

export const createPinjaman = async (pinjaman: Omit<Pinjaman, 'id'>): Promise<{ data: any; error: any }> => {
  const base = {
    jumlah_pinjaman: pinjaman.jumlahPinjaman,
    bunga_tahunan: pinjaman.bungaTahunan,
    tenor_bulan: pinjaman.tenorBulan,
    tanggal_pinjaman: pinjaman.tanggalPinjaman,
  };
  let { data: pinjamanData, error: pinjamanError } = await supabase
    .from('pinjaman')
    .insert(pinjaman.nama ? { ...base, nama: pinjaman.nama } : base)
    .select()
    .single();
  // Kolom `nama` belum ada (migrasi 002 belum dijalankan) → simpan tanpa nama.
  if (pinjamanError && pinjaman.nama && isMissingSchemaError(pinjamanError)) {
    ({ data: pinjamanData, error: pinjamanError } = await supabase.from('pinjaman').insert(base).select().single());
  }

  if (pinjamanError) return { data: null, error: pinjamanError };

  const { error: angsuranError } = await supabase.from('angsuran').insert(
    pinjaman.angsuran.map((a) => ({
      pinjaman_id: pinjamanData.id,
      bulan: a.bulan,
      jumlah: a.jumlah,
      bunga: a.bunga,
      pokok: a.pokok,
      sisa_pinjaman: a.sisaPinjaman,
      jatuh_tempo: a.jatuhTempo,
      status: a.status,
    })),
  );

  if (angsuranError) {
    // Hindari pinjaman tanpa jadwal angsuran.
    await supabase.from('pinjaman').delete().eq('id', pinjamanData.id);
    return { data: null, error: angsuranError };
  }
  return { data: pinjamanData, error: null };
};

export const updateAngsuranStatus = async (
  angsuranId: string,
  status: 'terbayar' | 'belum_terbayar',
  paymentData?: { tanggalBayar?: string; buktiBayar?: string | null },
): Promise<{ error: any }> => {
  const updateData: Record<string, unknown> = { status };
  if (status === 'terbayar' && paymentData) {
    updateData.tanggal_bayar = paymentData.tanggalBayar;
    updateData.bukti_bayar = paymentData.buktiBayar;
  }
  const { error } = await supabase.from('angsuran').update(updateData).eq('id', angsuranId);
  return { error: error ?? null };
};

export const deletePinjaman = async (pinjamanId: string): Promise<{ error: any }> => {
  const { error } = await supabase.from('pinjaman').delete().eq('id', pinjamanId);
  return { error: error ?? null };
};
