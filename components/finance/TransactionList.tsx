import React, { useMemo } from 'react';
import type { ActivityRow } from '../../types';
import TransactionItem from './TransactionItem';
import { formatDayHeading, toISODate, toLocalDate } from '../../lib/format';
import { Money } from '../ui/Display';
import { useTxActions } from '../../store/ui';

interface Props {
  rows: ActivityRow[];
  grouped?: boolean;
  perspectiveAccountId?: string;
  actions?: boolean;
}

/** TransactionList — dikelompokkan per tanggal dengan subtotal harian. */
const TransactionList: React.FC<Props> = ({ rows, grouped = true, perspectiveAccountId, actions = true }) => {
  const { openDetail, openEdit, confirmDelete } = useTxActions();

  const groups = useMemo(() => {
    if (!grouped) return [{ key: 'all', rows, net: 0 }];
    const map = new Map<string, ActivityRow[]>();
    for (const r of rows) {
      const k = toISODate(toLocalDate(r.date));
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(r);
    }
    return [...map.entries()].map(([key, list]) => ({
      key,
      rows: list,
      net: list.reduce((s, r) => s + (r.type === 'income' ? r.amount : r.type === 'expense' ? -r.amount : 0), 0),
    }));
  }, [rows, grouped]);

  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g.key} aria-label={grouped ? formatDayHeading(g.key) : undefined}>
          {grouped && (
            <div className="mb-1 flex items-center justify-between px-2 sm:px-3">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{formatDayHeading(g.key)}</h4>
              {g.net !== 0 && <Money value={g.net} signed className="text-xs font-medium text-muted" />}
            </div>
          )}
          <div>
            {g.rows.map((r) => (
              <TransactionItem
                key={r.key}
                row={r}
                onOpen={openDetail}
                onEdit={actions ? openEdit : undefined}
                onDelete={actions ? confirmDelete : undefined}
                perspectiveAccountId={perspectiveAccountId}
                showDate={!grouped}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

export default TransactionList;
