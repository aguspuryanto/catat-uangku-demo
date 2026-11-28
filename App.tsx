import React, { Suspense, useState } from 'react';
import LoginPage from './pages/LoginPage';
import AppShell from './components/layout/AppShell';
import { PageSkeleton } from './components/ui/Display';
import { SettingsProvider } from './store/settings';
import { FeedbackProvider } from './store/feedback';
import { DataProvider } from './store/data';
import { UIProvider } from './store/ui';
import { RouterProvider, useRouter } from './store/router';
import type { User } from './types';

// Code splitting per halaman.
const DashboardPage = React.lazy(() => import('./pages/DashboardPage'));
const TransactionsPage = React.lazy(() => import('./pages/TransactionsPage'));
const BudgetPage = React.lazy(() => import('./pages/BudgetPage'));
const ReportsPage = React.lazy(() => import('./pages/ReportsPage'));
const CategoriesPage = React.lazy(() => import('./pages/CategoriesPage'));
const AccountsPage = React.lazy(() => import('./pages/AccountsPage'));
const GoalsPage = React.lazy(() => import('./pages/GoalsPage'));
const LoansPage = React.lazy(() => import('./pages/LoansPage'));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage'));

const SESSION_KEY = 'user_session'; // kunci sesi existing dipertahankan

const Pages: React.FC<{ email: string; onLogout: () => void }> = ({ email, onLogout }) => {
  const { route } = useRouter();
  switch (route) {
    case 'transaksi':
      return <TransactionsPage />;
    case 'anggaran':
      return <BudgetPage />;
    case 'laporan':
      return <ReportsPage />;
    case 'kategori':
      return <CategoriesPage />;
    case 'akun':
      return <AccountsPage />;
    case 'target':
      return <GoalsPage />;
    case 'pinjaman':
      return <LoansPage />;
    case 'pengaturan':
      return <SettingsPage email={email} onLogout={onLogout} />;
    default:
      return <DashboardPage email={email} />;
  }
};

const App: React.FC = () => {
  const [user, setUser] = useState<User>(() => {
    const saved = localStorage.getItem(SESSION_KEY);
    return saved ? { email: saved, isAuthenticated: true } : { email: '', isAuthenticated: false };
  });

  const handleLogin = (email: string) => {
    localStorage.setItem(SESSION_KEY, email);
    setUser({ email, isAuthenticated: true });
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setUser({ email: '', isAuthenticated: false });
    window.history.replaceState({}, '', '/');
  };

  return (
    <SettingsProvider>
      <FeedbackProvider>
        {!user.isAuthenticated ? (
          <LoginPage onLogin={handleLogin} />
        ) : (
          <RouterProvider>
            <DataProvider>
              <UIProvider>
                <AppShell email={user.email} onLogout={handleLogout}>
                  <Suspense fallback={<PageSkeleton />}>
                    <Pages email={user.email} onLogout={handleLogout} />
                  </Suspense>
                </AppShell>
              </UIProvider>
            </DataProvider>
          </RouterProvider>
        )}
      </FeedbackProvider>
    </SettingsProvider>
  );
};

export default App;
