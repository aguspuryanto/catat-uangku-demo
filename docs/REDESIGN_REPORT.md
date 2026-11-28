# Catat Uangku — Laporan Redesign

Tanggal: 28 November 2026 · Stack: React 19 + Vite 6 + Tailwind CSS 4 + Recharts 3 + lucide-react + Supabase

> **Catatan stack.** Brief menyebut Nuxt 4/Vue, tetapi aplikasi existing adalah React + Vite.
> Diputuskan untuk **tetap di React** agar integrasi Supabase & business logic tidak berisiko regresi.
> Login hardcoded (`admin@example.com`) **dipertahankan** sesuai keputusan proyek.

---

## 1. Hasil audit aplikasi existing

| Area | Temuan |
|---|---|
| Halaman | Login, Dashboard, Transaksi (form + daftar), Pinjaman — navigasi via state tab (tanpa URL) |
| Database | `transaksi` (type, main_category, sub_category, amount, created_at, description, parent_id), `pinjaman`, `angsuran` |
| Periode | Siklus gajian **29 → 28** dipakai di dashboard & daftar transaksi |
| Fitur | Ringkasan saldo/pemasukan/pengeluaran, kartu kategori + modal rincian sub kategori, grafik pie & bar, filter 12 periode, export CSV, detail transaksi, jadwal angsuran bunga flat + konfirmasi bayar dengan nama file bukti |
| Bug | **Pinjaman baru tidak pernah tersimpan** (`createPinjaman` tidak dipanggil) · hapus transaksi gagal diam-diam · tidak ada edit transaksi · `getPinjaman` N+1 query · tombol "See All" tidak berfungsi · branding tidak konsisten ("UangKita", indigo vs emerald) |
| Tidak ada | Akun/dompet, transfer, anggaran, kategori kustom, target, laporan, pengaturan, dark mode |

## 2. Design system

Token didefinisikan di [`index.css`](../index.css) (CSS variables + `@theme`), light & dark dipilih terpisah.

| Token | Light | Dark |
|---|---|---|
| Primary (`brand-600`) | `#059669` | `#34d399` (aksen) |
| Ink / teks utama | `#0F172A` | `#F1F5F9` |
| Background | `#F8FAFC` | `#0B1120` |
| Surface | `#FFFFFF` | `#111827` |
| Income | `#16A34A` | `#22C55E` |
| Expense | `#DC2626` | `#F87171` |
| Transfer | `#2563EB` | `#60A5FA` |

- **Tipografi:** Plus Jakarta Sans; angka nominal `tabular-nums` (`.num`).
- **Radius:** kartu 16px, kontrol 8px; **shadow** subtle (`--shadow-card`, `--shadow-pop`).
- **Warna kategori:** 8 hue urutan tetap (CVD-safe), mengikuti entitas — bukan peringkat.
- **Motion:** fade/slide 180–280ms, dinonaktifkan oleh `prefers-reduced-motion`.

## 3. Arsitektur

```
lib/        format.ts · period.ts · finance.ts (semua rumus) · catalog.ts · csv.ts
store/      router (History API) · settings · feedback (toast + confirm) · data (Supabase) · ui (form & detail global)
components/ ui/ (Button, Modal, Field, Display) · layout/ (AppShell, nav, notifikasi) · finance/ (kartu, grafik, form, list)
pages/      Dashboard · Transaksi · Anggaran · Laporan · Kategori · Akun · Target · Pinjaman · Pengaturan · Login
supabase/migrations/001_redesign_modules.sql
```

Komponen yang diminta brief: AppSidebar, AppHeader, MobileBottomNavigation, BalanceCard, SummaryCard, IncomeExpenseChart,
ExpenseCategoryChart, TransactionList, TransactionItem, TransactionForm, BudgetProgress, AccountCard, FinancialGoalCard,
DateRangeFilter, EmptyState, LoadingSkeleton (`PageSkeleton`), ConfirmationDialog (`useConfirm`), ToastNotification (`useToast`).

## 4. Database — migrasi aditif (WAJIB dijalankan sekali)

File: [`supabase/migrations/001_redesign_modules.sql`](../supabase/migrations/001_redesign_modules.sql) — juga bisa disalin dari **Pengaturan → Data & akun**.

- Membuat tabel baru: `akun`, `transfer`, `kategori` (di-seed dengan 7 kategori existing), `anggaran`, `target_keuangan`.
- Menambah 2 kolom **nullable** di `transaksi`: `account_id`, `payment_method`.
- **Tidak mengubah/menghapus data apa pun.** Idempotent (aman dijalankan ulang).
- Sebelum migrasi, aplikasi tetap berjalan penuh untuk fitur lama; modul baru menampilkan banner panduan.

**Aturan keuangan** (di `lib/finance.ts`):
- Pemasukan menambah saldo, pengeluaran mengurangi saldo.
- Transfer disimpan di tabel terpisah → tidak pernah dihitung sebagai pemasukan/pengeluaran; Σ saldo akun = total saldo.
- Transaksi lama tanpa akun tampil sebagai "Tanpa akun" dan tetap masuk total saldo.
- Rename kategori ikut memperbarui `transaksi.main_category` & `anggaran.category` (dengan konfirmasi).
  Kategori/akun yang masih dipakai tidak bisa dihapus (akun bisa diarsipkan).

## 5. Fitur per halaman

| Halaman | Isi |
|---|---|
| Dashboard | Sapaan, filter Hari ini/Minggu ini/Bulan ini/Tahun ini/Custom, total saldo (bisa disembunyikan), pemasukan/pengeluaran/cash flow + % vs periode lalu, grafik pemasukan vs pengeluaran, tren saldo, kategori terbesar (donut + drill-down sub kategori), transaksi terakhir, ringkasan anggaran, skor kesehatan finansial |
| Transaksi | Pencarian, filter jenis/kategori/akun/periode (12 siklus + tahun + semua + kustom), sort tanggal/nominal, paginasi 20, grup per hari, detail, edit, hapus dengan konfirmasi, export CSV, empty state |
| Form transaksi | Pengeluaran/Pemasukan/Transfer, nominal Rupiah terformat (keyboard numerik), kategori 1-tap, sub kategori, tanggal + "Hari ini/Kemarin", akun, metode pembayaran, catatan, validasi, "Simpan & tambah lagi", mengingat kategori & akun terakhir, bottom sheet di mobile |
| Anggaran | Anggaran bulanan per kategori, navigasi periode, progres, sisa, peringatan ≥ 80%, over budget, grafik budget vs realisasi, kategori tanpa anggaran, saran nominal dari rata-rata 3 periode |
| Laporan | Ringkasan + perbandingan, cash flow 12 periode (bar + garis bersih), kategori pemasukan/pengeluaran, top 5 pengeluaran, tabel perbandingan per kategori, tabel tren bulanan, export CSV, cetak/PDF |
| Kategori | Tab pengeluaran/pemasukan, ikon & warna, sub kategori, tambah/edit/hapus |
| Akun | Tunai/Bank/E-wallet/Lainnya, saldo awal, saldo per akun, arus masuk/keluar periode, riwayat mutasi, transfer, arsip |
| Target | Dana darurat/tabungan/pembelian, progres, tenggat, kebutuhan per bulan, estimasi tercapai, tambah/tarik dana, saran dana darurat 6× pengeluaran |
| Pinjaman | Semua fitur lama + pilih pinjaman, bayar dari kartu "angsuran berikutnya", batalkan pembayaran, hapus pinjaman, preview jadwal sebelum dibuat, badge jatuh tempo |
| Pengaturan | Profil (nama tampilan), mata uang IDR, format tanggal Indonesia, tanggal mulai periode (default 29), tema terang/gelap/sistem, toggle notifikasi, status koneksi & migrasi, ekspor CSV/JSON, keluar |

Notifikasi in-app (ikon lonceng): anggaran ≥ 80%/terlampaui, angsuran ≤ 7 hari/terlambat, tenggat target ≤ 30 hari.

## 6. Pengujian

| Uji | Hasil |
|---|---|
| `tsc --noEmit` | ✅ 0 error |
| `vite build` | ✅ sukses, code-split per halaman |
| Unit test logika (31 kasus, TZ Asia/Jakarta & UTC) | ✅ 31/31 — termasuk **ekuivalensi siklus 29→28 dengan implementasi lama untuk setiap hari 2023–2028**, kontinuitas siklus, saldo per akun, transfer net-nol, status anggaran, format Rupiah |
| Sweep browser headless (Chrome, data Supabase asli, read-only) | ✅ 9 halaman desktop + 4 mobile + dark mode: tanpa exception JS, tanpa horizontal overflow |
| Ditemukan & diperbaiki saat uji | Donut terpotong di kartu sempit, kelas `hidden` kalah oleh `inline-flex` di Button, warna teks tombol hapus, "-0%", peringatan ukuran Recharts |

**Belum diuji (perlu dilakukan setelah migrasi dijalankan):** alur tulis ke tabel baru (akun, transfer, anggaran, kategori, target) dan CRUD transaksi end-to-end. Sweep otomatis sengaja read-only agar tidak menulis ke data produksi.

## 7. Perubahan perilaku yang disengaja

- **Jatuh tempo angsuran pertama** kini tanggal 5 bulan *setelah* pencairan (sesuai contoh di `SQL_PINJAMAN.md`). Kode lama menghasilkan tanggal 5 di bulan yang sama (bisa sebelum tanggal pinjaman). Hanya berlaku untuk pinjaman baru.
- Sub kategori pengeluaran kini opsional (data lama `None` tetap valid).
- Dashboard "Total saldo" kini saldo kumulatif seluruh waktu (+ saldo awal akun). Sebelumnya angka itu = selisih periode berjalan, yang sekarang tampil sebagai "Cash flow bersih".
- File yang tidak dipakai dihapus: `components/optimized/*`, `hooks/useOptimizedData.ts`, `storage.ts`, `constants.ts`, dan komponen lama yang sudah digantikan.

## 8. Catatan keamanan

Login masih hardcoded dan RLS memakai policy publik (pola existing, diterapkan juga ke tabel baru). Siapa pun yang memiliki anon key dapat membaca/menulis data.
Rekomendasi fase berikutnya: Supabase Auth + kolom `user_id` + policy `auth.uid()`.
