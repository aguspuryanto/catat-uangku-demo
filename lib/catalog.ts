import {
  Baby, Banknote, Briefcase, Car, Coins, CreditCard, Film, GraduationCap, Gift, Heart, Home,
  Landmark, PiggyBank, Plane, Receipt, Shield, Shirt, ShoppingBag, Smartphone, Stethoscope,
  TrendingUp, Utensils, Wallet, Wifi, Zap, Smartphone as EWallet, Building2, Target, Umbrella,
  type LucideIcon,
} from 'lucide-react';
import type { AccountType, Category, GoalType } from '../types';

/** Ikon kategori yang bisa dipilih (key disimpan di DB). */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  wallet: Wallet,
  banknote: Banknote,
  home: Home,
  'shopping-bag': ShoppingBag,
  shield: Shield,
  'trending-up': TrendingUp,
  heart: Heart,
  'credit-card': CreditCard,
  utensils: Utensils,
  car: Car,
  zap: Zap,
  wifi: Wifi,
  smartphone: Smartphone,
  'graduation-cap': GraduationCap,
  stethoscope: Stethoscope,
  gift: Gift,
  plane: Plane,
  film: Film,
  shirt: Shirt,
  baby: Baby,
  'piggy-bank': PiggyBank,
  briefcase: Briefcase,
  receipt: Receipt,
  coins: Coins,
  landmark: Landmark,
};

export const getCategoryIcon = (key?: string): LucideIcon => (key && CATEGORY_ICONS[key]) || Wallet;

/**
 * Palet kategori — urutan tetap (CVD-safe, divalidasi skill dataviz).
 * Warna mengikuti entitas kategori, bukan peringkatnya.
 */
export const CATEGORY_COLORS = [
  '#257de0', // biru
  '#f47230', // oranye
  '#00b894', // aqua
  '#f2a600', // kuning
  '#ee7fac', // magenta
  '#008a17', // hijau
  '#6a4ce2', // ungu
  '#ec4647', // merah
  '#64748b', // abu
];

const DEFAULTS: Omit<Category, 'id'>[] = [
  { name: 'Pemasukan', type: 'income', icon: 'banknote', color: '#16a34a', subcategories: ['Pembayaran Hutang', 'Tabungan', 'Dan lain2'], sortOrder: 1 },
  { name: 'Angsuran KPR', type: 'expense', icon: 'home', color: '#257de0', subcategories: [], sortOrder: 2 },
  { name: 'Kebutuhan Harian', type: 'expense', icon: 'shopping-bag', color: '#f47230', subcategories: ['Iuran & Air', 'Internet', 'Listrik', 'Bensin', 'Pulsa', 'Makan', 'Belanja Online', 'Dan lain2'], sortOrder: 3 },
  { name: 'Dana Darurat', type: 'expense', icon: 'shield', color: '#ec4647', subcategories: [], sortOrder: 4 },
  { name: 'Investasi', type: 'expense', icon: 'trending-up', color: '#00b894', subcategories: ['Saham', 'Reksadana', 'Kripto', 'Deposito'], sortOrder: 5 },
  { name: 'Dana Sosial/Cadangan', type: 'expense', icon: 'heart', color: '#ee7fac', subcategories: [], sortOrder: 6 },
  { name: 'Pinjaman', type: 'both', icon: 'credit-card', color: '#f2a600', subcategories: ['Pinjaman Online', 'Pinjaman Pribadi', 'Pinjaman Bank', 'Cicilan Kartu Kredit'], sortOrder: 7 },
];

/** Kategori bawaan — dipakai bila tabel `kategori` belum ada. */
export const DEFAULT_CATEGORIES: Category[] = DEFAULTS.map((c) => ({ ...c, id: `builtin:${c.name}`, builtin: true }));

/** Kategori fallback untuk nama yang tidak dikenal di data lama. */
export const fallbackCategory = (name: string): Category => ({
  id: `unknown:${name}`,
  name,
  type: 'expense',
  icon: 'wallet',
  color: '#64748b',
  subcategories: [],
  sortOrder: 999,
  builtin: true,
});

export const ACCOUNT_TYPES: Record<AccountType, { label: string; icon: LucideIcon }> = {
  cash: { label: 'Tunai', icon: Wallet },
  bank: { label: 'Bank', icon: Building2 },
  ewallet: { label: 'E-Wallet', icon: EWallet },
  other: { label: 'Lainnya', icon: Landmark },
};

export const PAYMENT_METHODS = ['Tunai', 'Transfer Bank', 'QRIS', 'Kartu Debit', 'Kartu Kredit', 'E-Wallet'];

export const GOAL_TYPES: Record<GoalType, { label: string; icon: LucideIcon; hint: string }> = {
  emergency: { label: 'Dana Darurat', icon: Umbrella, hint: 'Idealnya 3–6× pengeluaran bulanan' },
  saving: { label: 'Tabungan', icon: PiggyBank, hint: 'Simpanan untuk tujuan jangka menengah' },
  purchase: { label: 'Target Pembelian', icon: Target, hint: 'Gadget, kendaraan, liburan, dll.' },
};

export const NO_SUB = 'None';
