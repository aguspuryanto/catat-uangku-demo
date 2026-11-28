import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/** Router ringan berbasis History API (tanpa dependency tambahan). */
export type RouteKey =
  | 'dashboard'
  | 'transaksi'
  | 'anggaran'
  | 'laporan'
  | 'kategori'
  | 'akun'
  | 'target'
  | 'pinjaman'
  | 'pengaturan';

const PATHS: Record<RouteKey, string> = {
  dashboard: '/',
  transaksi: '/transaksi',
  anggaran: '/anggaran',
  laporan: '/laporan',
  kategori: '/kategori',
  akun: '/akun',
  target: '/target',
  pinjaman: '/pinjaman',
  pengaturan: '/pengaturan',
};

const fromPath = (pathname: string): RouteKey => {
  const entry = (Object.entries(PATHS) as [RouteKey, string][]).find(([, p]) => p !== '/' && pathname.startsWith(p));
  return entry ? entry[0] : 'dashboard';
};

interface RouterValue {
  route: RouteKey;
  query: URLSearchParams;
  navigate: (route: RouteKey, query?: Record<string, string>) => void;
}

const RouterContext = createContext<RouterValue | null>(null);

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [location, setLocation] = useState(() => ({ path: window.location.pathname, search: window.location.search }));

  useEffect(() => {
    const onPop = () => setLocation({ path: window.location.pathname, search: window.location.search });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((route: RouteKey, query?: Record<string, string>) => {
    const search = query && Object.keys(query).length ? `?${new URLSearchParams(query).toString()}` : '';
    const url = PATHS[route] + search;
    if (url !== window.location.pathname + window.location.search) window.history.pushState({}, '', url);
    setLocation({ path: PATHS[route], search });
    window.scrollTo({ top: 0 });
  }, []);

  const value = useMemo(
    () => ({ route: fromPath(location.path), query: new URLSearchParams(location.search), navigate }),
    [location, navigate],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
};

export const useRouter = () => {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
};
