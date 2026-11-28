Berikut saya buatkan **Master Prompt AI untuk Re-Design Catat Uangku**. Prompt ini bisa digunakan di Claude Code, Cursor, Windsurf, Lovable, Bolt, atau AI coding agent lainnya.

Arah desain yang saya sarankan: mengubah Catat Uangku dari aplikasi pencatatan transaksi sederhana menjadi **Personal Finance Management Dashboard** yang modern, profesional, intuitif, dan nyaman digunakan sehari-hari.

# **1. Konsep redesign**

[Coinest Dashboard V2 Page – Finance Management Dashboard Figma by Ahmad S. Afandi for Peterdraw Studio on Dribbble](https://images.openai.com/static-rsc-4/r08kubTVZryzQnzjp8CrQ7oyM6Pw2SwEUE7VvsFLUpR7HTuSnSSL10ory7IYTRkEOTmByN32F5oIoMC09WqBQ2Up3WUHK4gJ25xTPBzzBhuvWvC0sML_T9gqK1hMyAH-e1xT3uvqW535sHIm20j8o0zLrdBYgxF1sZOwZgIg6lk?purpose=inline)

[Smart Expense Tracker App | Wallet & Spend Analysis by Majid Ali on Dribbble](https://images.openai.com/static-rsc-4/RknQ12G1Ylty_rJq59jUU9Lg_ToqHdxY4em4Phfx6FlDBcQanQKfzlxORCEF0t3-wiSbVpZ9-R6VgeeS_7pFHDtJoCG9mgspo2wg7mBEVFKR8wfPFeKpL81z4lbmti4MSPJYzKz0p45JiH3WoxmgKbVzW2a7k3p44xX7t8-DsmQ?purpose=inline)

[Finance Transaction Dashboard by Pickolab Studio on Dribbble](https://images.openai.com/static-rsc-4/4vw_jJ1PB3EvFJUnI7XLTE9nWwSMptHgC09buXOOuxAR2c9J3eHY_4pTOvSdNNugHOZgQrCCGU-vuKJfgi3fTsu5f0ZA7nZFsk-O8T7RLTQrRmi3tCf-mbKqEL8Y-oNNAp0ZH_qTEY9_shT4Gz1XzUw4OBl5viuud6a51YhgyLw?purpose=inline)

17

**Nama aplikasi**

Catat Uangku

**Konsep**

Personal Finance Dashboard

**Visual style**

Modern Minimalist

**Target**

Individu dan keluarga

**Referensi aplikasi desain:**

- Monarch Money
- YNAB
- Wallet by BudgetBakers
- Linear — referensi kualitas UI dan UX.

# **2. Master prompt AI — Redesign Catat Uangku**

Salin prompt berikut ke AI coding agent:

**MASTER PROMPT**

Ready to use

Redesign aplikasi existing · Nuxt 4 · Tailwind CSS

&#x20;Salin Master Prompt

# **3. Rekomendasi visual dashboard**

Berikut arah visual yang saya rekomendasikan untuk halaman utama.

[Smart Financial Dashboard UI by Atiqur Rahman ✪‌ for ILmix Studio on Dribbble](https://images.openai.com/static-rsc-4/3vEG5HaBM1W7w0ISzcq7DYcwtJFWLd7XcIeuC_LAiHxblhEooLgxDwae2SpvqpmHbLGs0MmWyHR6WRJAHFenpBWNM9sDVTws67rEe1-SIos9VnVZlmfyRdDJQ1L_BmS45t-Eu_90dqgaOV5BUrCyUhGju3HHt74_XWwe496Xg8I?purpose=inline)

[dribbble.com](https://dribbble.com/shots/27075685-Smart-Financial-Dashboard-UI?utm_source=chatgpt.com)

Komposisi dashboard:

| Komponen    | Informasi                         |
| ----------- | --------------------------------- |
| Total Saldo | Saldo seluruh akun                |
| Pemasukan   | Total uang masuk                  |
| Pengeluaran | Total uang keluar                 |
| Cash Flow   | Selisih pemasukan dan pengeluaran |
| Grafik      | Tren keuangan bulanan             |
| Budget      | Persentase pemakaian anggaran     |
| Transaksi   | Aktivitas terbaru                 |

# **4. Design system yang disarankan**

**Palet warna Catat Uangku**

Primary#059669

Navy#0F172A

Background#F8FAFC

Expense#DC2626

Income#16A34A

**Typography**

- Font: Plus Jakarta Sans
- Heading: SemiBold / Bold
- Body: Regular
- Angka saldo: Bold, tabular numbers

  **Visual style**
- Border radius: 12–16 px
- Card shadow: subtle
- Button: rounded-lg
- Icon: Lucide
- Layout: 240 px sidebar + flexible content

# **5. Prioritas pengerjaan**

Saya menyarankan jangan langsung membangun semua modul sekaligus. Urutkan seperti ini:

| Prioritas | Modul               | Tujuan                |
| --------- | ------------------- | --------------------- |
| P0        | Dashboard           | Tampilan utama        |
| P0        | Transaksi           | Fungsi utama aplikasi |
| P0        | Form transaksi      | Input cepat           |
| P1        | Akun/dompet         | Pengelolaan saldo     |
| P1        | Anggaran            | Kontrol pengeluaran   |
| P1        | Laporan             | Analisis keuangan     |
| P2        | Target keuangan     | Perencanaan finansial |
| P2        | Export & notifikasi | Fitur tambahan        |

**Saran penting:** Jangan sampai redesign hanya menghasilkan dashboard yang cantik tetapi perhitungan keuangannya tidak akurat. Untuk aplikasi Catat Uangku, konsistensi saldo, transaksi, transfer, dan laporan harus menjadi fondasi utama.

## **Rekomendasi akhir**

Saya menyarankan positioning baru:

**Catat Uangku — Kendalikan Uangmu, Rencanakan Masa Depanmu.**

Bukan sekadar aplikasi untuk mencatat uang masuk dan keluar, tetapi aplikasi yang membantu pengguna memahami kondisi keuangannya, mengontrol pengeluaran, membangun dana darurat, dan mencapai target finansial.

Langkah berikutnya yang paling bagus adalah membuat **redesign UI lengkap untuk 5 halaman utama (Dashboard, Transaksi, Tambah Transaksi, Anggaran, dan Laporan)** sebagai satu sistem desain yang konsisten sebelum mengimplementasikan seluruh aplikasi.