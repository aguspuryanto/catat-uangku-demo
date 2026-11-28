import React, { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, LogOut, MoreHorizontal, Plus, Settings, Wallet } from 'lucide-react';
import { NAV, navLabel } from './nav';
import { useNotifications, type AppNotification } from './useNotifications';
import { useRouter, type RouteKey } from '../../store/router';
import { useSettings } from '../../store/settings';
import { useTxActions } from '../../store/ui';
import { useConfirm } from '../../store/feedback';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

interface ShellProps {
  email: string;
  onLogout: () => void;
  children: React.ReactNode;
}

const useDisplayName = (email: string) => {
  const { settings } = useSettings();
  return settings.displayName.trim() || email.split('@')[0];
};

const Logo: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className="flex items-center gap-2.5">
    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm" aria-hidden>
      <Wallet size={18} strokeWidth={2.25} />
    </span>
    {!compact && (
      <div className="leading-tight">
        <p className="text-[15px] font-bold tracking-tight text-ink">Catat Uangku</p>
        <p className="text-[11px] text-muted">Personal finance</p>
      </div>
    )}
  </div>
);

const Avatar: React.FC<{ name: string; size?: number }> = ({ name, size = 36 }) => (
  <span
    className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
    style={{ width: size, height: size, fontSize: size * 0.4 }}
    aria-hidden
  >
    {name.slice(0, 1).toUpperCase()}
  </span>
);

// ---------- AppSidebar ----------

const AppSidebar: React.FC<{ email: string; onLogout: () => void }> = ({ email, onLogout }) => {
  const { route, navigate } = useRouter();
  const { openForm } = useTxActions();
  const name = useDisplayName(email);
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
      <div className="px-5 pb-4 pt-5">
        <Logo />
      </div>
      <div className="px-3 pb-2">
        <Button className="w-full" icon={<Plus size={18} />} onClick={() => openForm()}>
          Tambah transaksi
        </Button>
      </div>
      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-0.5">
          {NAV.map((item) => {
            const active = route === item.key;
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <a
                  href={item.key === 'dashboard' ? '/' : `/${item.key}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.key);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    active ? 'bg-brand-50 font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'font-medium text-ink-2 hover:bg-subtle hover:text-ink'
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.25 : 2} aria-hidden />
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex items-center gap-3 border-t border-line p-3">
        <Avatar name={name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{name}</p>
          <p className="truncate text-xs text-muted">{email}</p>
        </div>
        <button onClick={onLogout} className="rounded-lg p-2 text-muted hover:bg-expense-soft hover:text-expense" aria-label="Keluar">
          <LogOut size={17} />
        </button>
      </div>
    </aside>
  );
};

// ---------- Notifications ----------

const NotificationMenu: React.FC = () => {
  const items = useNotifications();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const dot = (n: AppNotification) => ({ danger: 'bg-expense', warning: 'bg-amber-500', info: 'bg-transfer' })[n.tone];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-ink-2 hover:bg-subtle hover:text-ink"
        aria-label={`Notifikasi${items.length ? `, ${items.length} baru` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell size={20} />
        {items.length > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-expense px-1 text-[10px] font-bold text-white">{items.length}</span>
        )}
      </button>
      {open && (
        <div className="dialog-in absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-pop)]">
          <div className="border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifikasi</p>
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Semua aman. Tidak ada notifikasi.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => {
                      navigate(n.route);
                      setOpen(false);
                    }}
                    className="flex w-full gap-3 px-4 py-3 text-left hover:bg-subtle"
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot(n)}`} aria-hidden />
                    <span>
                      <span className="block text-sm font-medium text-ink">{n.title}</span>
                      <span className="block text-xs text-muted">{n.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

// ---------- AppHeader ----------

const AppHeader: React.FC<{ email: string }> = ({ email }) => {
  const { route, navigate } = useRouter();
  const { openForm } = useTxActions();
  const name = useDisplayName(email);
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        <div className="lg:hidden">
          <Logo compact />
        </div>
        <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm lg:flex">
          <button onClick={() => navigate('dashboard')} className="text-muted hover:text-ink">
            Catat Uangku
          </button>
          <ChevronRight size={14} className="text-muted" aria-hidden />
          <span className="font-semibold text-ink" aria-current="page">
            {navLabel(route)}
          </span>
        </nav>
        <p className="flex-1 truncate text-[15px] font-semibold text-ink lg:hidden">{navLabel(route)}</p>
        <div className="flex items-center gap-1 sm:gap-2">
          <Button size="sm" icon={<Plus size={16} />} onClick={() => openForm()} className="hidden sm:inline-flex lg:hidden">
            Tambah
          </Button>
          <NotificationMenu />
          <button onClick={() => navigate('pengaturan')} className="rounded-full p-0.5 hover:ring-2 hover:ring-line lg:hidden" aria-label="Profil & pengaturan">
            <Avatar name={name} size={32} />
          </button>
          <button
            onClick={() => navigate('pengaturan')}
            className="hidden rounded-lg p-2 text-ink-2 hover:bg-subtle hover:text-ink lg:inline-flex"
            aria-label="Pengaturan"
          >
            <Settings size={20} />
          </button>
        </div>
      </div>
    </header>
  );
};

// ---------- MobileBottomNavigation ----------

const PRIMARY: RouteKey[] = ['dashboard', 'transaksi', 'anggaran'];

const MobileBottomNavigation: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const { route, navigate } = useRouter();
  const { openForm } = useTxActions();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = NAV.filter((n) => PRIMARY.includes(n.key));
  const more = NAV.filter((n) => !PRIMARY.includes(n.key));
  const moreActive = more.some((n) => n.key === route);

  const tab = (key: RouteKey, label: string, Icon: React.ElementType, active: boolean, onClick: () => void) => (
    <button
      key={key}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${active ? 'text-brand-600 dark:text-brand-400' : 'text-muted'}`}
    >
      <Icon size={22} strokeWidth={active ? 2.25 : 1.9} aria-hidden />
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <>
      <nav aria-label="Navigasi bawah" className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch px-2">
          {tab(primary[0].key, 'Beranda', primary[0].icon, route === 'dashboard', () => navigate('dashboard'))}
          {tab(primary[1].key, primary[1].label, primary[1].icon, route === 'transaksi', () => navigate('transaksi'))}
          <div className="flex flex-1 items-start justify-center">
            <button
              onClick={() => openForm()}
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition-transform active:scale-95"
              aria-label="Tambah transaksi"
            >
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>
          {tab(primary[2].key, primary[2].label, primary[2].icon, route === 'anggaran', () => navigate('anggaran'))}
          {tab('pengaturan', 'Lainnya', MoreHorizontal, moreActive, () => setMoreOpen(true))}
        </div>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Menu lainnya" size="sm" sheet>
        <ul className="grid grid-cols-3 gap-2">
          {more.map((item) => {
            const Icon = item.icon;
            const active = route === item.key;
            return (
              <li key={item.key}>
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(item.key);
                  }}
                  className={`flex w-full flex-col items-center gap-2 rounded-xl border p-3 text-center text-xs font-medium ${
                    active ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line text-ink-2 hover:bg-subtle'
                  }`}
                >
                  <Icon size={22} aria-hidden />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
        <button
          onClick={() => {
            setMoreOpen(false);
            onLogout();
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-semibold text-expense hover:bg-expense-soft"
        >
          <LogOut size={16} /> Keluar
        </button>
      </Modal>
    </>
  );
};

// ---------- Shell ----------

const AppShell: React.FC<ShellProps> = ({ email, onLogout, children }) => {
  const confirm = useConfirm();
  const { route } = useRouter();
  const logout = async () => {
    if (await confirm({ title: 'Keluar dari Catat Uangku?', description: 'Data Anda tetap tersimpan di cloud.', confirmLabel: 'Keluar', tone: 'primary' })) onLogout();
  };

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow">
        Lewati ke konten
      </a>
      <AppSidebar email={email} onLogout={logout} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader email={email} />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
          <div key={route} className="page-enter">
            {children}
          </div>
        </main>
      </div>
      <MobileBottomNavigation onLogout={logout} />
    </div>
  );
};

export default AppShell;
