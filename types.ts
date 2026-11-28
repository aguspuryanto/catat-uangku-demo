export type TransactionType = 'income' | 'expense';

/** Kategori bawaan yang sudah dipakai oleh data existing (disimpan sebagai teks di transaksi.main_category). */
export enum MainCategory {
  INCOME = 'Pemasukan',
  MORTGAGE = 'Angsuran KPR',
  DAILY = 'Kebutuhan Harian',
  EMERGENCY = 'Dana Darurat',
  INVESTMENT = 'Investasi',
  SOCIAL = 'Dana Sosial/Cadangan',
  LOAN = 'Pinjaman',
}

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Nama kategori (teks bebas — kategori kustom diperbolehkan). */
  mainCategory: string;
  /** Sub kategori, 'None' bila tidak ada (kompatibel dengan data lama). */
  subCategory: string;
  amount: number;
  createdAt: string;
  description: string;
  accountId?: string | null;
  paymentMethod?: string | null;
}

export type AccountType = 'cash' | 'bank' | 'ewallet' | 'other';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  initialBalance: number;
  color: string | null;
  archived: boolean;
  createdAt: string;
}

export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: string;
  description: string;
  createdAt: string;
}

export type CategoryType = 'income' | 'expense' | 'both';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  subcategories: string[];
  sortOrder: number;
  /** true bila berasal dari daftar bawaan lokal (database belum dimigrasi). */
  builtin?: boolean;
}

export interface Budget {
  id: string;
  category: string;
  amount: number;
}

export type GoalType = 'emergency' | 'saving' | 'purchase';

export interface Goal {
  id: string;
  name: string;
  type: GoalType;
  targetAmount: number;
  currentAmount: number;
  deadline: string | null;
  color: string | null;
  createdAt: string;
}

export interface User {
  email: string;
  isAuthenticated: boolean;
}

export interface Angsuran {
  id: string;
  bulan: number;
  jumlah: number;
  bunga: number;
  pokok: number;
  sisaPinjaman: number;
  jatuhTempo: string;
  status: 'terbayar' | 'belum_terbayar';
  tanggalBayar?: string | null;
  buktiBayar?: string | null;
}

export interface Pinjaman {
  id: string;
  /** Nama pinjaman (kolom dari migrasi 002; null untuk data lama / sebelum migrasi). */
  nama?: string | null;
  jumlahPinjaman: number;
  bungaTahunan: number;
  tenorBulan: number;
  tanggalPinjaman: string;
  angsuran: Angsuran[];
}

/** Baris aktivitas ternormalisasi (transaksi + transfer) untuk daftar & riwayat. */
export interface ActivityRow {
  key: string;
  kind: 'tx' | 'transfer';
  type: 'income' | 'expense' | 'transfer';
  id: string;
  amount: number;
  date: string;
  title: string;
  category: string;
  subCategory: string;
  accountId: string | null;
  toAccountId?: string | null;
  paymentMethod?: string | null;
  tx?: Transaction;
  transfer?: Transfer;
}
