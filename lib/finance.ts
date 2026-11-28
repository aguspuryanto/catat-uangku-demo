import type { Account, ActivityRow, Budget, Goal, Pinjaman, Transaction, Transfer } from '../types';
import { inRange, type DateRange } from './period';
import { toLocalDate } from './format';
import { NO_SUB } from './catalog';

/**
 * Seluruh perhitungan keuangan ada di sini (pure functions) agar dashboard,
 * laporan, anggaran, dan akun selalu memakai rumus yang sama.
 *
 * Aturan:
 *  - Pemasukan menambah saldo, pengeluaran mengurangi saldo.
 *  - Transfer TIDAK dihitung sebagai pemasukan/pengeluaran; hanya memindahkan
 *    saldo antar akun (net nol terhadap total saldo) → tidak ada double counting.
 */

export interface Summary {
  income: number;
  expense: number;
  net: number;
  count: number;
}

export const summarize = (txs: Transaction[]): Summary => {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, net: income - expense, count: txs.length };
};

export const filterByRange = (txs: Transaction[], range: DateRange) => txs.filter((t) => inRange(t.createdAt, range));

/** Perubahan relatif (%) — null bila pembanding nol. */
export const pctChange = (current: number, previous: number): number | null => {
  if (!previous) return current ? null : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
};

// ---------- Saldo ----------

/** Saldo per akun (id) + kunci 'none' untuk transaksi lama tanpa akun. */
export const accountBalances = (accounts: Account[], txs: Transaction[], transfers: Transfer[], upTo?: Date) => {
  const map = new Map<string, number>();
  for (const a of accounts) map.set(a.id, a.initialBalance);
  map.set('none', 0);
  const ok = (d: string) => !upTo || toLocalDate(d) <= upTo;

  for (const t of txs) {
    if (!ok(t.createdAt)) continue;
    const key = t.accountId && map.has(t.accountId) ? t.accountId : 'none';
    map.set(key, (map.get(key) || 0) + (t.type === 'income' ? t.amount : -t.amount));
  }
  for (const tr of transfers) {
    if (!ok(tr.date)) continue;
    map.set(tr.fromAccountId, (map.get(tr.fromAccountId) || 0) - tr.amount);
    map.set(tr.toAccountId, (map.get(tr.toAccountId) || 0) + tr.amount);
  }
  return map;
};

/** Total saldo = saldo awal semua akun + Σ pemasukan − Σ pengeluaran (transfer net nol). */
export const totalBalance = (accounts: Account[], txs: Transaction[], upTo?: Date): number => {
  let total = accounts.reduce((s, a) => s + a.initialBalance, 0);
  for (const t of txs) {
    if (upTo && toLocalDate(t.createdAt) > upTo) continue;
    total += t.type === 'income' ? t.amount : -t.amount;
  }
  return total;
};

// ---------- Kategori ----------

export interface CategorySlice {
  name: string;
  value: number;
  count: number;
  share: number; // 0..1
}

export const categoryBreakdown = (txs: Transaction[], type: 'income' | 'expense' = 'expense'): CategorySlice[] => {
  const map = new Map<string, { value: number; count: number }>();
  let total = 0;
  for (const t of txs) {
    if (t.type !== type) continue;
    const cur = map.get(t.mainCategory) || { value: 0, count: 0 };
    cur.value += t.amount;
    cur.count += 1;
    map.set(t.mainCategory, cur);
    total += t.amount;
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v, share: total ? v.value / total : 0 }))
    .sort((a, b) => b.value - a.value);
};

export const subCategoryBreakdown = (txs: Transaction[], category: string) => {
  const map = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    if (t.mainCategory !== category) continue;
    const key = t.subCategory && t.subCategory !== NO_SUB ? t.subCategory : 'Lainnya';
    const cur = map.get(key) || { total: 0, count: 0 };
    cur.total += t.type === 'income' ? t.amount : -t.amount;
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
};

// ---------- Anggaran ----------

export type BudgetStatus = 'safe' | 'warning' | 'over';

export interface BudgetUsage {
  budget: Budget;
  spent: number;
  remaining: number;
  ratio: number; // 0..∞
  status: BudgetStatus;
}

export const budgetStatus = (ratio: number): BudgetStatus => (ratio > 1 ? 'over' : ratio >= 0.8 ? 'warning' : 'safe');

export const budgetUsage = (budgets: Budget[], txsInPeriod: Transaction[]): BudgetUsage[] => {
  const spentBy = new Map<string, number>();
  for (const t of txsInPeriod) {
    if (t.type === 'expense') spentBy.set(t.mainCategory, (spentBy.get(t.mainCategory) || 0) + t.amount);
  }
  return budgets
    .map((b) => {
      const spent = spentBy.get(b.category) || 0;
      const ratio = b.amount ? spent / b.amount : 0;
      return { budget: b, spent, remaining: b.amount - spent, ratio, status: budgetStatus(ratio) };
    })
    .sort((a, b) => b.ratio - a.ratio);
};

// ---------- Target ----------

export const goalProjection = (goal: Goal, now = new Date()) => {
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const progress = goal.targetAmount ? Math.min(1, goal.currentAmount / goal.targetAmount) : 0;
  const created = new Date(goal.createdAt);
  const monthsElapsed = Math.max(1, (now.getTime() - created.getTime()) / (86400000 * 30.44));
  const pacePerMonth = goal.currentAmount / monthsElapsed;
  const monthsToGo = remaining === 0 ? 0 : pacePerMonth > 0 ? Math.ceil(remaining / pacePerMonth) : null;

  let monthsLeftToDeadline: number | null = null;
  let requiredPerMonth: number | null = null;
  if (goal.deadline) {
    const dl = toLocalDate(goal.deadline);
    monthsLeftToDeadline = Math.max(0, (dl.getTime() - now.getTime()) / (86400000 * 30.44));
    requiredPerMonth = remaining === 0 ? 0 : remaining / Math.max(1, Math.ceil(monthsLeftToDeadline));
  }
  const eta = monthsToGo === null ? null : new Date(now.getFullYear(), now.getMonth() + monthsToGo, 1);
  const onTrack =
    remaining === 0 || (goal.deadline && eta ? eta <= toLocalDate(goal.deadline) : monthsToGo !== null);
  return { remaining, progress, pacePerMonth, monthsToGo, eta, requiredPerMonth, monthsLeftToDeadline, onTrack };
};

// ---------- Kesehatan finansial ----------

export interface HealthFactor {
  label: string;
  value: string;
  score: number; // 0..100
  hint: string;
}

export interface HealthResult {
  score: number;
  level: 'good' | 'fair' | 'poor' | 'none';
  label: string;
  factors: HealthFactor[];
}

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

/**
 * Skor 0–100 dari 4 faktor:
 *  1. Rasio tabungan periode (net / pemasukan) — target ≥ 20%
 *  2. Kepatuhan anggaran — porsi anggaran yang tidak terlampaui
 *  3. Dana cadangan — saldo ÷ rata-rata pengeluaran bulanan — target ≥ 3 bulan
 *  4. Beban cicilan — angsuran bulanan aktif ÷ pemasukan — target ≤ 30%
 */
export const financialHealth = (params: {
  period: Summary;
  balance: number;
  avgMonthlyExpense: number;
  budgets: BudgetUsage[];
  monthlyDebt: number;
  avgMonthlyIncome: number;
}): HealthResult => {
  const { period, balance, avgMonthlyExpense, budgets, monthlyDebt, avgMonthlyIncome } = params;
  if (period.count === 0 && balance === 0) {
    return { score: 0, level: 'none', label: 'Belum ada data', factors: [] };
  }
  const factors: HealthFactor[] = [];

  const savingRate = period.income ? period.net / period.income : period.net >= 0 ? 0 : -1;
  factors.push({
    label: 'Rasio tabungan',
    value: `${Math.round(savingRate * 100)}%`,
    score: clamp((savingRate / 0.2) * 100),
    hint: 'Sisihkan minimal 20% dari pemasukan',
  });

  if (budgets.length) {
    const okCount = budgets.filter((b) => b.status !== 'over').length;
    factors.push({
      label: 'Kepatuhan anggaran',
      value: `${okCount}/${budgets.length} aman`,
      score: (okCount / budgets.length) * 100,
      hint: 'Jaga pengeluaran tetap di bawah anggaran',
    });
  }

  const coverage = avgMonthlyExpense ? balance / avgMonthlyExpense : balance > 0 ? 6 : 0;
  factors.push({
    label: 'Dana cadangan',
    value: `${coverage.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bln`,
    score: clamp((coverage / 3) * 100),
    hint: 'Saldo idealnya menutup ≥ 3 bulan pengeluaran',
  });

  if (monthlyDebt > 0) {
    const ratio = avgMonthlyIncome ? monthlyDebt / avgMonthlyIncome : 1;
    factors.push({
      label: 'Beban cicilan',
      value: `${Math.round(ratio * 100)}%`,
      score: clamp(100 - Math.max(0, ratio - 0.3) * 250),
      hint: 'Cicilan sebaiknya ≤ 30% pemasukan',
    });
  }

  const score = Math.round(factors.reduce((s, f) => s + f.score, 0) / factors.length);
  const level = score >= 70 ? 'good' : score >= 45 ? 'fair' : 'poor';
  const label = level === 'good' ? 'Sehat' : level === 'fair' ? 'Cukup' : 'Perlu perhatian';
  return { score, level, label, factors };
};

/** Angsuran bulanan dari pinjaman yang masih punya cicilan belum terbayar. */
export const activeMonthlyDebt = (loans: Pinjaman[]) =>
  loans.reduce((s, l) => {
    const next = l.angsuran.find((a) => a.status === 'belum_terbayar');
    return s + (next ? next.jumlah : 0);
  }, 0);

// ---------- Aktivitas gabungan ----------

export const buildActivity = (txs: Transaction[], transfers: Transfer[], accountName: (id: string | null | undefined) => string): ActivityRow[] => {
  const rows: ActivityRow[] = txs.map((t) => ({
    key: `tx:${t.id}`,
    kind: 'tx',
    type: t.type,
    id: t.id,
    amount: t.amount,
    date: t.createdAt,
    title: t.description || (t.subCategory && t.subCategory !== NO_SUB ? t.subCategory : t.mainCategory),
    category: t.mainCategory,
    subCategory: t.subCategory,
    accountId: t.accountId ?? null,
    paymentMethod: t.paymentMethod ?? null,
    tx: t,
  }));
  for (const tr of transfers) {
    rows.push({
      key: `tr:${tr.id}`,
      kind: 'transfer',
      type: 'transfer',
      id: tr.id,
      amount: tr.amount,
      date: tr.date,
      title: tr.description || `${accountName(tr.fromAccountId)} → ${accountName(tr.toAccountId)}`,
      category: 'Transfer',
      subCategory: NO_SUB,
      accountId: tr.fromAccountId,
      toAccountId: tr.toAccountId,
      transfer: tr,
    });
  }
  return rows;
};

/** Urutkan berdasarkan tanggal (desc), stabil terhadap id. */
export const sortByDateDesc = <T extends { date: string }>(rows: T[]) =>
  [...rows].sort((a, b) => toLocalDate(b.date).getTime() - toLocalDate(a.date).getTime());
