import React from 'react';
import { ArrowLeftRight, Pencil, Trash2 } from 'lucide-react';
import type { ActivityRow } from '../../types';
import { useData } from '../../store/data';
import { CategoryIcon, Money } from '../ui/Display';
import { formatDate } from '../../lib/format';
import { NO_SUB } from '../../lib/catalog';

interface Props {
  row: ActivityRow;
  onOpen: (row: ActivityRow) => void;
  onEdit?: (row: ActivityRow) => void;
  onDelete?: (row: ActivityRow) => void;
  showDate?: boolean;
  /** Dalam konteks satu akun: transfer keluar/masuk ditandai arah. */
  perspectiveAccountId?: string;
}

/** TransactionItem — satu baris aktivitas (transaksi atau transfer). */
const TransactionItem: React.FC<Props> = ({ row, onOpen, onEdit, onDelete, showDate = false, perspectiveAccountId }) => {
  const { categoryByName, accountName, schemaReady } = useData();
  const isTransfer = row.type === 'transfer';
  const cat = categoryByName(row.category);

  let amountClass = row.type === 'income' ? 'text-income' : 'text-ink';
  let signedValue = row.type === 'income' ? row.amount : -row.amount;
  if (isTransfer) {
    if (perspectiveAccountId) {
      const incoming = row.toAccountId === perspectiveAccountId;
      signedValue = incoming ? row.amount : -row.amount;
      amountClass = incoming ? 'text-income' : 'text-ink';
    } else {
      signedValue = row.amount;
      amountClass = 'text-transfer';
    }
  }

  const meta: string[] = [];
  if (isTransfer) meta.push(`${accountName(row.accountId)} → ${accountName(row.toAccountId)}`);
  else {
    meta.push(row.subCategory && row.subCategory !== NO_SUB ? `${row.category} · ${row.subCategory}` : row.category);
    if (schemaReady && row.accountId) meta.push(accountName(row.accountId));
  }
  if (showDate) meta.push(formatDate(row.date, 'medium'));

  return (
    <div className="group relative flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-subtle sm:px-3">
      <button
        type="button"
        onClick={() => onOpen(row)}
        className="absolute inset-0 rounded-xl"
        aria-label={`Lihat detail ${row.title}, ${isTransfer ? 'transfer' : row.type === 'income' ? 'pemasukan' : 'pengeluaran'}`}
      />
      {isTransfer ? (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-transfer-soft text-transfer" aria-hidden>
          <ArrowLeftRight size={18} />
        </span>
      ) : (
        <CategoryIcon category={cat} />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-ink">{row.title}</p>
        <p className="truncate text-[13px] text-muted">{meta.join(' · ')}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Money value={signedValue} signed={!isTransfer || !!perspectiveAccountId} className={`text-[15px] font-semibold ${amountClass}`} />
        {(onEdit || onDelete) && (
          <div className="relative z-10 ml-1 hidden items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 md:flex">
            {onEdit && (
              <button onClick={() => onEdit(row)} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink" aria-label={`Edit ${row.title}`}>
                <Pencil size={15} />
              </button>
            )}
            {onDelete && (
              <button onClick={() => onDelete(row)} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-expense" aria-label={`Hapus ${row.title}`}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(TransactionItem);
