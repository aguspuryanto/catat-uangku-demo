-- =====================================================================
-- Catat Uangku — Redesign modules migration (ADDITIVE ONLY)
-- ---------------------------------------------------------------------
-- Aman dijalankan berulang kali (idempotent).
-- TIDAK mengubah, memindahkan, atau menghapus data yang sudah ada.
--   * Membuat tabel baru: akun, transfer, kategori, anggaran, target_keuangan
--   * Menambah 2 kolom NULLABLE di tabel transaksi: account_id, payment_method
--     (transaksi lama tetap valid, nilainya NULL = "Tanpa akun")
--
-- Cara menjalankan: Supabase Dashboard → SQL Editor → paste → Run.
-- =====================================================================

-- ---------- 1. Akun / dompet ----------
create table if not exists public.akun (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  type             text not null default 'cash'
                     check (type in ('cash', 'bank', 'ewallet', 'other')),
  initial_balance  numeric(15,2) not null default 0,
  color            text,
  archived         boolean not null default false,
  created_at       timestamptz not null default now()
);

-- ---------- 2. Kolom baru (nullable) di transaksi ----------
alter table public.transaksi
  add column if not exists account_id uuid references public.akun(id) on delete set null;
alter table public.transaksi
  add column if not exists payment_method text;

create index if not exists idx_transaksi_account_id on public.transaksi(account_id);

-- ---------- 3. Transfer antar akun ----------
-- Disimpan terpisah dari transaksi agar transfer TIDAK PERNAH terhitung
-- sebagai pemasukan / pengeluaran (mencegah double counting).
create table if not exists public.transfer (
  id               uuid primary key default gen_random_uuid(),
  from_account_id  uuid not null references public.akun(id) on delete restrict,
  to_account_id    uuid not null references public.akun(id) on delete restrict,
  amount           numeric(15,2) not null check (amount > 0),
  date             date not null default current_date,
  description      text,
  created_at       timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);

create index if not exists idx_transfer_from on public.transfer(from_account_id);
create index if not exists idx_transfer_to   on public.transfer(to_account_id);

-- ---------- 4. Kategori ----------
-- transaksi.main_category tetap menyimpan NAMA kategori (teks) seperti sebelumnya.
create table if not exists public.kategori (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique,
  type           text not null default 'expense'
                   check (type in ('income', 'expense', 'both')),
  icon           text not null default 'wallet',
  color          text not null default '#64748b',
  subcategories  text[] not null default '{}',
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now()
);

-- Seed kategori bawaan (sesuai kategori yang sudah dipakai aplikasi).
insert into public.kategori (name, type, icon, color, subcategories, sort_order) values
  ('Pemasukan',            'income',  'banknote',     '#16a34a', array['Pembayaran Hutang','Tabungan','Dan lain2'], 1),
  ('Angsuran KPR',         'expense', 'home',         '#257de0', '{}', 2),
  ('Kebutuhan Harian',     'expense', 'shopping-bag', '#f47230', array['Iuran & Air','Internet','Listrik','Bensin','Pulsa','Makan','Belanja Online','Dan lain2'], 3),
  ('Dana Darurat',         'expense', 'shield',       '#ec4647', '{}', 4),
  ('Investasi',            'expense', 'trending-up',  '#00b894', array['Saham','Reksadana','Kripto','Deposito'], 5),
  ('Dana Sosial/Cadangan', 'expense', 'heart',        '#ee7fac', '{}', 6),
  ('Pinjaman',             'both',    'credit-card',  '#f2a600', array['Pinjaman Online','Pinjaman Pribadi','Pinjaman Bank','Cicilan Kartu Kredit'], 7)
on conflict (name) do nothing;

-- ---------- 5. Anggaran (berulang setiap periode) ----------
create table if not exists public.anggaran (
  id          uuid primary key default gen_random_uuid(),
  category    text not null unique,      -- nama kategori pengeluaran
  amount      numeric(15,2) not null check (amount > 0),
  created_at  timestamptz not null default now()
);

-- ---------- 6. Target keuangan ----------
create table if not exists public.target_keuangan (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  type            text not null default 'saving'
                    check (type in ('emergency', 'saving', 'purchase')),
  target_amount   numeric(15,2) not null check (target_amount > 0),
  current_amount  numeric(15,2) not null default 0 check (current_amount >= 0),
  deadline        date,
  color           text,
  created_at      timestamptz not null default now()
);

-- ---------- 7. RLS ----------
-- Mengikuti pola yang sudah dipakai tabel `transaksi` (login aplikasi masih
-- hardcoded dan memakai anon key). Lihat catatan keamanan di docs/REDESIGN_REPORT.md.
do $$
declare t text;
begin
  foreach t in array array['akun','transfer','kategori','anggaran','target_keuangan'] loop
    execute format('alter table public.%I enable row level security', t);
    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'Allow public access'
    ) then
      execute format('create policy "Allow public access" on public.%I for all using (true) with check (true)', t);
    end if;
  end loop;
end $$;

-- Refresh schema cache PostgREST agar kolom/tabel baru langsung terbaca.
notify pgrst, 'reload schema';
