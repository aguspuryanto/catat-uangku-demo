import React, { useState } from 'react';
import { ArrowRight, BarChart3, Eye, EyeOff, PiggyBank, ShieldCheck, Wallet } from 'lucide-react';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

interface LoginPageProps {
  onLogin: (email: string) => void;
}

// Login existing (hardcoded demo account) dipertahankan sesuai keputusan proyek.
const DEMO = { email: 'admin@example.com', password: 'password123' };

const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [email, setEmail] = useState(DEMO.email);
  const [password, setPassword] = useState(DEMO.password);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Email dan kata sandi wajib diisi.');
    setLoading(true);
    setTimeout(() => {
      if (email.trim().toLowerCase() === DEMO.email && password === DEMO.password) onLogin(DEMO.email);
      else {
        setError('Email atau kata sandi salah.');
        setLoading(false);
      }
    }, 250);
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-brand-700/30 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500">
            <Wallet size={20} />
          </span>
          <span className="text-lg font-bold">Catat Uangku</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">Kendalikan uangmu, rencanakan masa depanmu.</h1>
          <p className="mt-4 text-slate-300">Catat transaksi dalam hitungan detik, pantau anggaran, dan lihat kondisi keuangan Anda secara utuh.</p>
          <ul className="mt-8 space-y-4">
            {[
              { icon: BarChart3, text: 'Dashboard & laporan arus kas yang jelas' },
              { icon: PiggyBank, text: 'Anggaran per kategori dengan peringatan 80%' },
              { icon: ShieldCheck, text: 'Data tersimpan aman di cloud' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-200">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
                  <Icon size={18} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-400">© {new Date().getFullYear()} Catat Uangku</p>
      </div>

      <div className="flex items-center justify-center bg-bg p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Wallet size={20} />
            </span>
            <span className="text-lg font-bold text-ink">Catat Uangku</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Masuk ke akun</h2>
          <p className="mt-1 text-[15px] text-muted">Selamat datang kembali 👋</p>

          <form onSubmit={handleLogin} className="mt-8 space-y-4" noValidate>
            <Field label="Email">
              {(id) => <Input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" />}
            </Field>
            <Field label="Kata sandi">
              {(id) => (
                <div className="relative">
                  <Input id={id} type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" />
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink" aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              )}
            </Field>
            {error && (
              <p role="alert" className="rounded-lg bg-expense-soft px-3 py-2.5 text-sm text-expense">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Masuk <ArrowRight size={18} />
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-line bg-surface p-4 text-sm">
            <p className="font-medium text-ink">Akun demo</p>
            <p className="num mt-1 text-muted">
              {DEMO.email} · {DEMO.password}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
