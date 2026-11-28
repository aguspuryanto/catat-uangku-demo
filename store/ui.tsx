import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ArrowLeftRight, Calendar, CreditCard, FileText, Pencil, Tag, Trash2, Wallet } from 'lucide-react';
import type { ActivityRow } from '../types';
import TransactionForm, { type TxFormInit } from '../components/finance/TransactionForm';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { CategoryIcon, Money } from '../components/ui/Display';
import { useData } from './data';
import { useConfirm } from './feedback';
import { formatDate, formatRupiah } from '../lib/format';
import { NO_SUB } from '../lib/catalog';

interface UIValue {
  openForm: (init?: TxFormInit) => void;
  openDetail: (row: ActivityRow) => void;
  openEdit: (row: ActivityRow) => void;
  confirmDelete: (row: ActivityRow) => Promise<boolean>;
}

const UIContext = createContext<UIValue | null>(null);

export const UIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { deleteTransaction, deleteTransfer, categoryByName, accountName, schemaReady } = useData();
  const confirm = useConfirm();
  const [formInit, setFormInit] = useState<TxFormInit | null>(null);
  const [detail, setDetail] = useState<ActivityRow | null>(null);

  const openForm = useCallback((init: TxFormInit = {}) => setFormInit(init), []);
  const openDetail = useCallback((row: ActivityRow) => setDetail(row), []);
  const openEdit = useCallback((row: ActivityRow) => {
    setDetail(null);
    setFormInit(row.kind === 'transfer' ? { transfer: row.transfer } : { tx: row.tx });
  }, []);

  const confirmDelete = useCallback(
    async (row: ActivityRow) => {
      const ok = await confirm({
        title: row.kind === 'transfer' ? 'Hapus transfer ini?' : 'Hapus transaksi ini?',
        description: (
          <>
            <span className="font-medium text-ink">{row.title}</span> sebesar <span className="num font-medium text-ink">{formatRupiah(row.amount)}</span> akan dihapus
            permanen dan saldo akan dihitung ulang.
          </>
        ),
        confirmLabel: 'Hapus',
      });
      if (!ok) return false;
      const done = row.kind === 'transfer' ? await deleteTransfer(row.id) : await deleteTransaction(row.id);
      if (done) setDetail(null);
      return done;
    },
    [confirm, deleteTransaction, deleteTransfer],
  );

  const value = useMemo(() => ({ openForm, openDetail, openEdit, confirmDelete }), [openForm, openDetail, openEdit, confirmDelete]);

  const cat = detail ? categoryByName(detail.category) : null;
  const isTransfer = detail?.type === 'transfer';

  return (
    <UIContext.Provider value={value}>
      {children}
      <TransactionForm open={!!formInit} init={formInit ?? {}} onClose={() => setFormInit(null)} />

      {/* Detail transaksi */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={isTransfer ? 'Detail Transfer' : 'Detail Transaksi'}
        size="sm"
        sheet
        footer={
          detail && (
            <div className="flex gap-2">
              <Button variant="danger-outline" className="flex-1" icon={<Trash2 size={16} />} onClick={() => confirmDelete(detail)}>
                Hapus
              </Button>
              <Button className="flex-1" icon={<Pencil size={16} />} onClick={() => openEdit(detail)}>
                Edit
              </Button>
            </div>
          )
        }
      >
        {detail && cat && (
          <div>
            <div className="flex flex-col items-center pb-5 text-center">
              {isTransfer ? (
                <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-transfer-soft text-transfer">
                  <ArrowLeftRight size={22} />
                </span>
              ) : (
                <div className="mb-3">
                  <CategoryIcon category={cat} size="lg" />
                </div>
              )}
              <p className="text-sm text-muted">{isTransfer ? 'Transfer' : detail.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</p>
              <Money
                value={isTransfer ? detail.amount : detail.type === 'income' ? detail.amount : -detail.amount}
                signed={!isTransfer}
                className={`mt-1 text-3xl font-bold tracking-tight ${isTransfer ? 'text-transfer' : detail.type === 'income' ? 'text-income' : 'text-ink'}`}
              />
              <p className="mt-1 text-[15px] font-medium text-ink">{detail.title}</p>
            </div>
            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              {isTransfer ? (
                <>
                  <DetailRow icon={Wallet} label="Dari" value={accountName(detail.accountId)} />
                  <DetailRow icon={Wallet} label="Ke" value={accountName(detail.toAccountId)} />
                </>
              ) : (
                <>
                  <DetailRow icon={Tag} label="Kategori" value={detail.category} />
                  {detail.subCategory && detail.subCategory !== NO_SUB && <DetailRow icon={Tag} label="Sub kategori" value={detail.subCategory} />}
                  {schemaReady && <DetailRow icon={Wallet} label="Akun" value={accountName(detail.accountId)} />}
                  {detail.paymentMethod && <DetailRow icon={CreditCard} label="Metode" value={detail.paymentMethod} />}
                </>
              )}
              <DetailRow icon={Calendar} label="Tanggal" value={formatDate(detail.date, 'full')} />
              {(detail.tx?.description || detail.transfer?.description) && (
                <DetailRow icon={FileText} label="Catatan" value={detail.tx?.description || detail.transfer?.description || ''} />
              )}
            </dl>
          </div>
        )}
      </Modal>
    </UIContext.Provider>
  );
};

const DetailRow: React.FC<{ icon: React.ElementType; label: string; value: string }> = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3 px-3.5 py-3">
    <Icon size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />
    <dt className="w-24 shrink-0 text-muted">{label}</dt>
    <dd className="min-w-0 flex-1 break-words text-right font-medium text-ink">{value}</dd>
  </div>
);

export const useTxActions = () => {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useTxActions must be used within UIProvider');
  return ctx;
};
