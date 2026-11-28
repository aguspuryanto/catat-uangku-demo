import {
  BarChart3, Calculator, LayoutDashboard, PiggyBank, ReceiptText, Settings, Shapes, Target, Wallet, type LucideIcon,
} from 'lucide-react';
import type { RouteKey } from '../../store/router';

export interface NavItem {
  key: RouteKey;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, description: 'Ringkasan keuangan' },
  { key: 'transaksi', label: 'Transaksi', icon: ReceiptText, description: 'Semua pemasukan & pengeluaran' },
  { key: 'anggaran', label: 'Anggaran', icon: PiggyBank, description: 'Kontrol pengeluaran per kategori' },
  { key: 'laporan', label: 'Laporan', icon: BarChart3, description: 'Analisis & ekspor' },
  { key: 'kategori', label: 'Kategori', icon: Shapes, description: 'Atur kategori transaksi' },
  { key: 'akun', label: 'Akun', icon: Wallet, description: 'Dompet, bank & e-wallet' },
  { key: 'target', label: 'Target', icon: Target, description: 'Dana darurat & tabungan' },
  { key: 'pinjaman', label: 'Pinjaman', icon: Calculator, description: 'Jadwal angsuran' },
  { key: 'pengaturan', label: 'Pengaturan', icon: Settings, description: 'Profil & preferensi' },
];

export const navLabel = (key: RouteKey) => NAV.find((n) => n.key === key)?.label ?? 'Dashboard';
