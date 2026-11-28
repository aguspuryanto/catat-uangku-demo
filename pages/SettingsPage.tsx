import React, { useState } from 'react';
import { Bell, Check, CheckCircle2, Copy, Database, Download, LogOut, Monitor, Moon, Palette, RefreshCw, SlidersHorizontal, Sun, User, XCircle } from 'lucide-react';
import migrationSQL from '../supabase/migrations/001_redesign_modules.sql?raw';
import migration002SQL from '../supabase/migrations/002_loan_name_and_kpr.sql?raw';
import { useSettings, type ThemeMode } from '../store/settings';
import { useData } from '../store/data';
import { useRouter } from '../store/router';
import { useConfirm, useToast } from '../store/feedback';
import { Badge, Card, PageHeader } from '../components/ui/Display';
import { Field, Input, Select } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { formatDate, formatRupiah, toISODate, toLocalDate } from '../lib/format';
import { cycleLabel, formatRange, getCycle } from '../lib/period';
import { downloadCSV, downloadJSON } from '../lib/csv';
import { NO_SUB } from '../lib/catalog';

type Tab = 'profil' | 'preferensi' | 'tampilan' | 'notifikasi' | 'data';
const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'profil', label: 'Profil', icon: User },
  { key: 'preferensi', label: 'Preferensi', icon: SlidersHorizontal },
  { key: 'tampilan', label: 'Tampilan', icon: Palette },
  { key: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { key: 'data', label: 'Data & akun', icon: Database },
];

const SettingsPage: React.FC<{ email: string; onLogout: () => void }> = ({ email, onLogout }) => {
  const { query, navigate } = useRouter();
  const initial = (query.get('tab') as Tab) || 'profil';
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.key === initial) ? initial : 'profil');

  return (
    <div>
      <PageHeader title="Pengaturan" description="Profil, preferensi, tampilan, dan pengelolaan data." />
      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Bagian pengaturan" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => {
                  setTab(t.key);
                  navigate('pengaturan', { tab: t.key });
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active ? 'bg-surface text-ink shadow-sm ring-1 ring-line' : 'text-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                <Icon size={17} aria-hidden />
                {t.label}
              </button>
            );
          })}
        </nav>
        <div className="min-w-0">
          {tab === 'profil' && <ProfileSection email={email} />}
          {tab === 'preferensi' && <PreferencesSection />}
          {tab === 'tampilan' && <AppearanceSection />}
          {tab === 'notifikasi' && <NotificationSection />}
          {tab === 'data' && <DataSection onLogout={onLogout} />}
        </div>
      </div>
    </div>
  );
};

const Section: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
  <Card className="space-y-5">
    <div>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
    </div>
    {children}
  </Card>
);

const ProfileSection: React.FC<{ email: string }> = ({ email }) => {
  const { settings, update } = useSettings();
  const toast = useToast();
  const [name, setName] = useState(settings.displayName || email.split('@')[0]);
  return (
    <Section title="Profil pengguna" description="Nama yang ditampilkan di sapaan dashboard.">
      <form
        className="space-y-4 sm:max-w-md"
        onSubmit={(e) => {
          e.preventDefault();
          update({ displayName: name.trim() });
          toast.success('Profil disimpan');
        }}
      >
        <Field label="Nama tampilan">{(id) => <Input id={id} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Email" hint="Email login tidak dapat diubah.">
          {(id, d) => <Input id={id} aria-describedby={d} value={email} disabled />}
        </Field>
        <Button type="submit">Simpan profil</Button>
      </form>
    </Section>
  );
};

const PreferencesSection: React.FC = () => {
  const { settings, update } = useSettings();
  const cycle = getCycle(new Date(), settings.periodStartDay);
  return (
    <Section title="Preferensi" description="Mata uang, format tanggal, dan periode bulanan.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mata uang" hint={`Contoh: ${formatRupiah(1250000)}`}>
          {(id, d) => (
            <Select id={id} aria-describedby={d} value="IDR" disabled>
              <option value="IDR">Rupiah Indonesia (IDR)</option>
            </Select>
          )}
        </Field>
        <Field label="Format tanggal" hint={`Contoh: ${formatDate(new Date(), 'full')}`}>
          {(id, d) => (
            <Select id={id} aria-describedby={d} value="id-ID" disabled>
              <option value="id-ID">Indonesia (DD MMMM YYYY)</option>
            </Select>
          )}
        </Field>
        <Field label="Tanggal mulai periode bulanan" hint={`Periode aktif: ${formatRange(cycle)} (${cycleLabel(cycle, true)})`} className="sm:col-span-2 sm:max-w-sm">
          {(id, d) => (
            <Select id={id} aria-describedby={d} value={settings.periodStartDay} onChange={(e) => update({ periodStartDay: Number(e.target.value) })}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'Tanggal 1 (bulan kalender)' : `Tanggal ${n}${n === 29 ? ' (default · periode gajian 29–28)' : ''}`}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
    </Section>
  );
};

const AppearanceSection: React.FC = () => {
  const { settings, update } = useSettings();
  const options: { value: ThemeMode; label: string; icon: React.ElementType }[] = [
    { value: 'light', label: 'Terang', icon: Sun },
    { value: 'dark', label: 'Gelap', icon: Moon },
    { value: 'system', label: 'Ikuti sistem', icon: Monitor },
  ];
  return (
    <Section title="Tema" description="Pilih tampilan terang, gelap, atau mengikuti perangkat.">
      <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-3 sm:max-w-lg">
        {options.map((o) => {
          const Icon = o.icon;
          const active = settings.theme === o.value;
          return (
            <button
              key={o.value}
              role="radio"
              aria-checked={active}
              onClick={() => update({ theme: o.value })}
              className={`relative flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition ${
                active ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line text-ink-2 hover:bg-subtle'
              }`}
            >
              {active && <Check size={14} className="absolute right-2 top-2" aria-hidden />}
              <Icon size={22} aria-hidden />
              {o.label}
            </button>
          );
        })}
      </div>
      <label className="flex items-center justify-between gap-4 rounded-xl border border-line p-3.5">
        <span>
          <span className="block text-sm font-medium text-ink">Sembunyikan nominal saldo</span>
          <span className="text-xs text-muted">Berguna saat membuka aplikasi di tempat umum.</span>
        </span>
        <Toggle checked={settings.hideBalance} onChange={(v) => update({ hideBalance: v })} label="Sembunyikan nominal saldo" />
      </label>
    </Section>
  );
};

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-brand-600' : 'bg-line-strong'}`}
  >
    <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
  </button>
);

const NotificationSection: React.FC = () => {
  const { settings, update } = useSettings();
  const items = [
    { key: 'notifyBudget' as const, title: 'Peringatan anggaran', body: 'Saat pemakaian anggaran mencapai 80% atau terlampaui.' },
    { key: 'notifyLoan' as const, title: 'Pengingat angsuran', body: '7 hari sebelum jatuh tempo dan saat terlambat.' },
    { key: 'notifyGoal' as const, title: 'Tenggat target keuangan', body: '30 hari sebelum tenggat target yang belum tercapai.' },
  ];
  return (
    <Section title="Notifikasi" description="Notifikasi tampil di ikon lonceng pada header.">
      <div className="divide-y divide-line rounded-xl border border-line">
        {items.map((i) => (
          <div key={i.key} className="flex items-center justify-between gap-4 p-3.5">
            <span>
              <span className="block text-sm font-medium text-ink">{i.title}</span>
              <span className="text-xs text-muted">{i.body}</span>
            </span>
            <Toggle checked={settings[i.key]} onChange={(v) => update({ [i.key]: v })} label={i.title} />
          </div>
        ))}
      </div>
    </Section>
  );
};

const MigrationBlock: React.FC<{ title: string; description: string; file: string; sql: string }> = ({ title, description, file, sql }) => {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      toast.success('SQL disalin', 'Tempel di Supabase → SQL Editor, lalu klik Run.');
    } catch {
      toast.error('Gagal menyalin', `Salin manual dari file supabase/migrations/${file}`);
    }
  };
  return (
    <Section title={title} description={description}>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
        <li>Buka Supabase Dashboard → SQL Editor.</li>
        <li>
          Salin SQL di bawah, tempel, lalu klik <strong>Run</strong>. Aman dijalankan ulang.
        </li>
        <li>Kembali ke sini dan klik "Muat ulang & cek ulang".</li>
      </ol>
      <div className="relative">
        <pre className="max-h-64 overflow-auto rounded-xl bg-navy p-4 text-xs leading-relaxed text-slate-200">{sql}</pre>
        <Button size="sm" variant="secondary" className="absolute right-3 top-3" icon={<Copy size={14} />} onClick={copy}>
          Salin
        </Button>
      </div>
    </Section>
  );
};

const DataSection: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const data = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const [checking, setChecking] = useState(false);

  const recheck = async () => {
    setChecking(true);
    await data.reload();
    setChecking(false);
  };

  const exportCSV = () =>
    downloadCSV(
      `semua_transaksi_${toISODate(new Date())}.csv`,
      ['Tanggal', 'Jenis', 'Kategori Utama', 'Sub Kategori', 'Keterangan', 'Akun', 'Metode', 'Jumlah'],
      data.transactions.map((t) => [
        toISODate(toLocalDate(t.createdAt)),
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.mainCategory,
        t.subCategory === NO_SUB ? '-' : t.subCategory,
        t.description,
        data.schemaReady ? data.accountName(t.accountId) : '-',
        t.paymentMethod ?? '-',
        t.amount,
      ]),
    );

  const exportJSON = () =>
    downloadJSON(`backup_catat_uangku_${toISODate(new Date())}.json`, {
      exportedAt: new Date().toISOString(),
      transactions: data.transactions,
      accounts: data.accounts,
      transfers: data.transfers,
      categories: data.categories,
      budgets: data.budgets,
      goals: data.goals,
      loans: data.loans,
    });

  return (
    <div className="space-y-5">
      <Section title="Status sistem">
        <ul className="divide-y divide-line rounded-xl border border-line text-sm">
          <li className="flex items-center justify-between gap-3 p-3.5">
            <span className="text-ink-2">Koneksi Supabase</span>
            {data.connected ? <Badge tone="success" icon={CheckCircle2}>Terhubung</Badge> : <Badge tone="danger" icon={XCircle}>Tidak terhubung</Badge>}
          </li>
          <li className="flex items-center justify-between gap-3 p-3.5">
            <span className="text-ink-2">Modul akun, transfer, anggaran, kategori & target</span>
            {data.schemaReady ? <Badge tone="success" icon={CheckCircle2}>Aktif</Badge> : <Badge tone="warning">Perlu migrasi</Badge>}
          </li>
          <li className="flex items-center justify-between gap-3 p-3.5">
            <span className="text-ink-2">Nama pinjaman & data KPR</span>
            {data.loanNameReady ? <Badge tone="success" icon={CheckCircle2}>Aktif</Badge> : <Badge tone="warning">Perlu migrasi</Badge>}
          </li>
          <li className="flex items-center justify-between gap-3 p-3.5">
            <span className="text-ink-2">Jumlah transaksi</span>
            <span className="num font-semibold text-ink">{data.transactions.length.toLocaleString('id-ID')}</span>
          </li>
        </ul>
        <Button variant="outline" icon={<RefreshCw size={16} className={checking ? 'animate-spin' : ''} />} onClick={recheck} disabled={checking}>
          Muat ulang & cek ulang
        </Button>
      </Section>

      {!data.schemaReady && (
        <MigrationBlock
          title="Migrasi 001 · Aktifkan modul baru"
          description="Menambah tabel akun, transfer, kategori, anggaran & target, serta 2 kolom opsional di transaksi. Data yang ada tidak diubah atau dihapus."
          file="001_redesign_modules.sql"
          sql={migrationSQL}
        />
      )}
      {!data.loanNameReady && (
        <MigrationBlock
          title="Migrasi 002 · Nama pinjaman & KPR Rumah GBR"
          description="Menambah kolom nama pinjaman dan membuat pinjaman KPR (72 angsuran, 1–56 lunas, sisa 16 × Rp 3.239.000). Transaksi tidak disentuh."
          file="002_loan_name_and_kpr.sql"
          sql={migration002SQL}
        />
      )}

      <Section title="Ekspor data" description="Unduh salinan data Anda kapan saja.">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={<Download size={16} />} onClick={exportCSV} disabled={!data.transactions.length}>
            Semua transaksi (CSV)
          </Button>
          <Button variant="outline" icon={<Download size={16} />} onClick={exportJSON}>
            Backup lengkap (JSON)
          </Button>
        </div>
      </Section>

      <Section title="Pengelolaan akun">
        <Button
          variant="danger-outline"
          icon={<LogOut size={16} />}
          onClick={async () => {
            if (await confirm({ title: 'Keluar dari Catat Uangku?', description: 'Data Anda tetap tersimpan di cloud.', confirmLabel: 'Keluar', tone: 'primary' })) onLogout();
          }}
        >
          Keluar
        </Button>
      </Section>
    </div>
  );
};

export default SettingsPage;
