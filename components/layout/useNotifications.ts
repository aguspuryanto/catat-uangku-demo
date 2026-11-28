import { useMemo } from 'react';
import { useData } from '../../store/data';
import { useSettings } from '../../store/settings';
import { budgetUsage, filterByRange, goalProjection } from '../../lib/finance';
import { getCycle, daysBetween } from '../../lib/period';
import { formatDate, formatRupiah, toLocalDate } from '../../lib/format';
import type { RouteKey } from '../../store/router';

export interface AppNotification {
  id: string;
  tone: 'danger' | 'warning' | 'info';
  title: string;
  body: string;
  route: RouteKey;
}

/** Notifikasi in-app yang dihitung dari data (anggaran, angsuran, target). */
export const useNotifications = (): AppNotification[] => {
  const { budgets, transactions, loans, goals } = useData();
  const { settings } = useSettings();

  return useMemo(() => {
    const list: AppNotification[] = [];
    const now = new Date();
    const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (settings.notifyBudget && budgets.length) {
      const cycle = getCycle(todayLocal, settings.periodStartDay);
      for (const u of budgetUsage(budgets, filterByRange(transactions, cycle))) {
        if (u.status === 'over')
          list.push({ id: `b-over-${u.budget.id}`, tone: 'danger', title: `Anggaran ${u.budget.category} terlampaui`, body: `Lebih ${formatRupiah(-u.remaining)} dari anggaran periode ini.`, route: 'anggaran' });
        else if (u.status === 'warning')
          list.push({ id: `b-warn-${u.budget.id}`, tone: 'warning', title: `Anggaran ${u.budget.category} ${Math.round(u.ratio * 100)}% terpakai`, body: `Sisa ${formatRupiah(u.remaining)} untuk periode ini.`, route: 'anggaran' });
      }
    }

    if (settings.notifyLoan) {
      for (const loan of loans) {
        const next = loan.angsuran.find((a) => a.status === 'belum_terbayar');
        if (!next) continue;
        const days = daysBetween(todayLocal, toLocalDate(next.jatuhTempo));
        if (days < 0)
          list.push({ id: `l-${next.id}`, tone: 'danger', title: `Angsuran ke-${next.bulan} lewat jatuh tempo`, body: `${formatRupiah(next.jumlah)} · jatuh tempo ${formatDate(next.jatuhTempo)}`, route: 'pinjaman' });
        else if (days <= 7)
          list.push({ id: `l-${next.id}`, tone: 'warning', title: `Angsuran ke-${next.bulan} jatuh tempo ${days === 0 ? 'hari ini' : `${days} hari lagi`}`, body: `${formatRupiah(next.jumlah)} · ${formatDate(next.jatuhTempo)}`, route: 'pinjaman' });
      }
    }

    if (settings.notifyGoal) {
      for (const g of goals) {
        const p = goalProjection(g);
        if (p.remaining > 0 && g.deadline) {
          const days = daysBetween(todayLocal, toLocalDate(g.deadline));
          if (days >= 0 && days <= 30)
            list.push({ id: `g-${g.id}`, tone: 'info', title: `Tenggat target "${g.name}" ${days} hari lagi`, body: `Masih kurang ${formatRupiah(p.remaining)}.`, route: 'target' });
        }
      }
    }
    return list;
  }, [budgets, transactions, loans, goals, settings]);
};
