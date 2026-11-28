import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Account, Budget, Category, Goal, Pinjaman, Transaction, Transfer } from '../types';
import * as api from '../utils/supabase';
import { DEFAULT_CATEGORIES, fallbackCategory } from '../lib/catalog';
import { useToast } from './feedback';

type TxInput = Omit<Transaction, 'id'>;

interface DataValue {
  loading: boolean;
  connected: boolean | null;
  schemaReady: boolean;
  transactions: Transaction[];
  accounts: Account[];
  transfers: Transfer[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  loans: Pinjaman[];
  loansError: boolean;
  /** Kolom pinjaman.nama tersedia (migrasi 002). */
  loanNameReady: boolean;

  reload: () => Promise<void>;
  categoryByName: (name: string) => Category;
  accountName: (id: string | null | undefined) => string;

  addTransaction: (t: TxInput) => Promise<boolean>;
  updateTransaction: (id: string, t: TxInput) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;

  saveTransfer: (t: Omit<Transfer, 'id' | 'createdAt'> & { id?: string }) => Promise<boolean>;
  deleteTransfer: (id: string) => Promise<boolean>;

  saveAccount: (a: Partial<Account> & { name: string }) => Promise<boolean>;
  deleteAccount: (id: string) => Promise<boolean>;

  saveCategory: (c: Omit<Category, 'id' | 'sortOrder'> & { id?: string }, previousName?: string) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<boolean>;

  saveBudget: (b: { id?: string; category: string; amount: number }) => Promise<boolean>;
  deleteBudget: (id: string) => Promise<boolean>;

  saveGoal: (g: Partial<Goal> & { name: string; targetAmount: number }) => Promise<boolean>;
  deleteGoal: (id: string) => Promise<boolean>;

  reloadLoans: () => Promise<void>;
  createLoan: (p: Omit<Pinjaman, 'id'>) => Promise<boolean>;
  setAngsuranStatus: (angsuranId: string, status: 'terbayar' | 'belum_terbayar', payment?: { tanggalBayar: string; buktiBayar: string | null }) => Promise<boolean>;
  deleteLoan: (id: string) => Promise<boolean>;
}

const DataContext = createContext<DataValue | null>(null);

const sortTx = (list: Transaction[]) =>
  [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [schemaReady, setSchemaReady] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [dbCategories, setDbCategories] = useState<Category[] | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loans, setLoans] = useState<Pinjaman[]>([]);
  const [loansError, setLoansError] = useState(false);
  const [loanNameReady, setLoanNameReady] = useState(false);

  const fail = useCallback(
    (title: string, error: unknown) => {
      console.error(title, error);
      toast.error(title, api.friendlyError(error));
      return false;
    },
    [toast],
  );

  const reloadLoans = useCallback(async () => {
    const { data, error } = await api.getPinjaman();
    setLoansError(!!error && !api.isMissingSchemaError(error));
    setLoans(data);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    const [txRes, ready, nameReady] = await Promise.all([
      api.getTransactions(),
      api.checkSchema().catch(() => false),
      api.checkLoanName().catch(() => false),
      reloadLoans(),
    ]);
    setLoanNameReady(nameReady);
    setTransactions(txRes.data);
    setConnected(!txRes.error);
    setSchemaReady(ready);

    if (ready) {
      const results = await Promise.allSettled([
        api.getAccounts(),
        api.getTransfers(),
        api.getCategories(),
        api.getBudgets(),
        api.getGoals(),
      ]);
      const val = <T,>(r: PromiseSettledResult<T>, fallback: T) => (r.status === 'fulfilled' ? r.value : fallback);
      setAccounts(val(results[0], []));
      setTransfers(val(results[1], []));
      const cats = val(results[2], [] as Category[]);
      setDbCategories(cats.length ? cats : null);
      setBudgets(val(results[3], []));
      setGoals(val(results[4], []));
      if (results.some((r) => r.status === 'rejected')) toast.error('Sebagian data gagal dimuat', 'Coba muat ulang halaman.');
    }
    setLoading(false);
  }, [reloadLoans, toast]);

  useEffect(() => {
    reload();
  }, [reload]);

  const categories = dbCategories ?? DEFAULT_CATEGORIES;

  const categoryByName = useCallback(
    (name: string) => categories.find((c) => c.name === name) ?? fallbackCategory(name),
    [categories],
  );

  const accountName = useCallback(
    (id: string | null | undefined) => (id ? accounts.find((a) => a.id === id)?.name ?? 'Akun terhapus' : 'Tanpa akun'),
    [accounts],
  );

  // ---------- Transaksi ----------
  const addTransaction = useCallback(
    async (t: TxInput) => {
      try {
        const saved = await api.createTransaction(t, schemaReady);
        setTransactions((prev) => sortTx([saved, ...prev]));
        toast.success('Transaksi tersimpan');
        return true;
      } catch (e) {
        return fail('Gagal menyimpan transaksi', e);
      }
    },
    [schemaReady, toast, fail],
  );

  const updateTransaction = useCallback(
    async (id: string, t: TxInput) => {
      try {
        const saved = await api.updateTransaction(id, t, schemaReady);
        setTransactions((prev) => sortTx(prev.map((x) => (x.id === id ? saved : x))));
        toast.success('Transaksi diperbarui');
        return true;
      } catch (e) {
        return fail('Gagal memperbarui transaksi', e);
      }
    },
    [schemaReady, toast, fail],
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      try {
        await api.removeTransaction(id);
        setTransactions((prev) => prev.filter((x) => x.id !== id));
        toast.success('Transaksi dihapus');
        return true;
      } catch (e) {
        return fail('Gagal menghapus transaksi', e);
      }
    },
    [toast, fail],
  );

  // ---------- Transfer ----------
  const saveTransfer = useCallback<DataValue['saveTransfer']>(
    async (t) => {
      try {
        const saved = await api.saveTransfer(t);
        setTransfers((prev) => (t.id ? prev.map((x) => (x.id === t.id ? saved : x)) : [saved, ...prev]));
        toast.success(t.id ? 'Transfer diperbarui' : 'Transfer tersimpan');
        return true;
      } catch (e) {
        return fail('Gagal menyimpan transfer', e);
      }
    },
    [toast, fail],
  );

  const deleteTransfer = useCallback(
    async (id: string) => {
      try {
        await api.deleteTransfer(id);
        setTransfers((prev) => prev.filter((x) => x.id !== id));
        toast.success('Transfer dihapus');
        return true;
      } catch (e) {
        return fail('Gagal menghapus transfer', e);
      }
    },
    [toast, fail],
  );

  // ---------- Akun ----------
  const saveAccount = useCallback<DataValue['saveAccount']>(
    async (a) => {
      try {
        const saved = await api.saveAccount(a);
        setAccounts((prev) => (a.id ? prev.map((x) => (x.id === a.id ? saved : x)) : [...prev, saved]));
        toast.success(a.id ? 'Akun diperbarui' : 'Akun ditambahkan');
        return true;
      } catch (e) {
        return fail('Gagal menyimpan akun', e);
      }
    },
    [toast, fail],
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      try {
        await api.deleteAccount(id);
        setAccounts((prev) => prev.filter((x) => x.id !== id));
        toast.success('Akun dihapus');
        return true;
      } catch (e) {
        return fail('Gagal menghapus akun', e);
      }
    },
    [toast, fail],
  );

  // ---------- Kategori ----------
  const saveCategory = useCallback<DataValue['saveCategory']>(
    async (c, previousName) => {
      try {
        const saved = await api.saveCategory(c);
        if (previousName && previousName !== c.name) {
          // Nama kategori disimpan sebagai teks → perbarui referensinya.
          await api.renameTransactionCategory(previousName, c.name);
          await api.renameBudgetCategory(previousName, c.name);
          setTransactions((prev) => prev.map((t) => (t.mainCategory === previousName ? { ...t, mainCategory: c.name } : t)));
          setBudgets((prev) => prev.map((b) => (b.category === previousName ? { ...b, category: c.name } : b)));
        }
        setDbCategories((prev) => {
          const list = prev ?? [];
          return c.id ? list.map((x) => (x.id === c.id ? saved : x)) : [...list, saved];
        });
        toast.success(c.id ? 'Kategori diperbarui' : 'Kategori ditambahkan');
        return true;
      } catch (e) {
        return fail('Gagal menyimpan kategori', e);
      }
    },
    [toast, fail],
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      try {
        await api.deleteCategory(id);
        setDbCategories((prev) => (prev ?? []).filter((x) => x.id !== id));
        toast.success('Kategori dihapus');
        return true;
      } catch (e) {
        return fail('Gagal menghapus kategori', e);
      }
    },
    [toast, fail],
  );

  // ---------- Anggaran ----------
  const saveBudget = useCallback<DataValue['saveBudget']>(
    async (b) => {
      try {
        const saved = await api.saveBudget(b);
        setBudgets((prev) => (b.id ? prev.map((x) => (x.id === b.id ? saved : x)) : [...prev, saved]));
        toast.success(b.id ? 'Anggaran diperbarui' : 'Anggaran ditambahkan');
        return true;
      } catch (e) {
        return fail('Gagal menyimpan anggaran', e);
      }
    },
    [toast, fail],
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      try {
        await api.deleteBudget(id);
        setBudgets((prev) => prev.filter((x) => x.id !== id));
        toast.success('Anggaran dihapus');
        return true;
      } catch (e) {
        return fail('Gagal menghapus anggaran', e);
      }
    },
    [toast, fail],
  );

  // ---------- Target ----------
  const saveGoal = useCallback<DataValue['saveGoal']>(
    async (g) => {
      try {
        const saved = await api.saveGoal(g);
        setGoals((prev) => (g.id ? prev.map((x) => (x.id === g.id ? saved : x)) : [...prev, saved]));
        toast.success(g.id ? 'Target diperbarui' : 'Target ditambahkan');
        return true;
      } catch (e) {
        return fail('Gagal menyimpan target', e);
      }
    },
    [toast, fail],
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      try {
        await api.deleteGoal(id);
        setGoals((prev) => prev.filter((x) => x.id !== id));
        toast.success('Target dihapus');
        return true;
      } catch (e) {
        return fail('Gagal menghapus target', e);
      }
    },
    [toast, fail],
  );

  // ---------- Pinjaman ----------
  const createLoan = useCallback(
    async (p: Omit<Pinjaman, 'id'>) => {
      const { error } = await api.createPinjaman(p);
      if (error) return fail('Gagal membuat pinjaman', error);
      await reloadLoans();
      toast.success('Pinjaman dibuat', `${p.tenorBulan} jadwal angsuran ditambahkan.`);
      return true;
    },
    [reloadLoans, toast, fail],
  );

  const setAngsuranStatus = useCallback<DataValue['setAngsuranStatus']>(
    async (angsuranId, status, payment) => {
      const snapshot = loans;
      // Optimistic update
      setLoans((prev) =>
        prev.map((l) => ({
          ...l,
          angsuran: l.angsuran.map((a) =>
            a.id === angsuranId
              ? { ...a, status, ...(status === 'terbayar' && payment ? { tanggalBayar: payment.tanggalBayar, buktiBayar: payment.buktiBayar } : {}) }
              : a,
          ),
        })),
      );
      const { error } = await api.updateAngsuranStatus(angsuranId, status, payment);
      if (error) {
        setLoans(snapshot);
        return fail(status === 'terbayar' ? 'Gagal mengonfirmasi pembayaran' : 'Gagal membatalkan pembayaran', error);
      }
      toast.success(status === 'terbayar' ? 'Pembayaran dikonfirmasi' : 'Pembayaran dibatalkan');
      return true;
    },
    [loans, toast, fail],
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      const { error } = await api.deletePinjaman(id);
      if (error) return fail('Gagal menghapus pinjaman', error);
      setLoans((prev) => prev.filter((l) => l.id !== id));
      toast.success('Pinjaman dihapus');
      return true;
    },
    [toast, fail],
  );

  const value = useMemo<DataValue>(
    () => ({
      loading, connected, schemaReady, transactions, accounts, transfers, categories, budgets, goals, loans, loansError, loanNameReady,
      reload, categoryByName, accountName,
      addTransaction, updateTransaction, deleteTransaction,
      saveTransfer, deleteTransfer, saveAccount, deleteAccount,
      saveCategory, deleteCategory, saveBudget, deleteBudget, saveGoal, deleteGoal,
      reloadLoans, createLoan, setAngsuranStatus, deleteLoan,
    }),
    [
      loading, connected, schemaReady, transactions, accounts, transfers, categories, budgets, goals, loans, loansError, loanNameReady,
      reload, categoryByName, accountName,
      addTransaction, updateTransaction, deleteTransaction,
      saveTransfer, deleteTransfer, saveAccount, deleteAccount,
      saveCategory, deleteCategory, saveBudget, deleteBudget, saveGoal, deleteGoal,
      reloadLoans, createLoan, setAngsuranStatus, deleteLoan,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
};
