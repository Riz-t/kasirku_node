# Design System: KasirKu (MASTER)

Dokumen ini adalah sumber kebenaran tunggal (*Single Source of Truth*) untuk arah visual, token warna, tipografi, komponen, aksesibilitas, dan ergonomi operasional aplikasi **KasirKu**, disusun dengan panduan skill `ui-ux-pro-max`.

> **Aturan Hierarki:** Saat membangun halaman tertentu, cek apakah ada file override di `design-system/kasirku/pages/<nama-halaman>.md`. Jika ada, aturan pada file override memprioritaskan/melengkapi aturan di `MASTER.md` ini.

---

## 1. Arah Visual & Design Dials

- **Gaya:** Minimalism & Swiss Style — bersih, fungsional, grid presisi, fokus kecepatan kasir, kontras tinggi.
- **Mode Warna:** **Light Mode Only** (tanpa Dark Mode toggle) untuk keterbacaan maksimal di meja kasir retail yang terang.
- **Density:** `7/10` (Operational Standard — cukup padat agar banyak item keranjang/baris tabel terbaca tanpa scroll berlebih, namun tetap lega pada kontrol klik dan input angka).
- **Motion:** Subtle micro-interactions (`150ms–200ms`, `ease-out`), menghormati `prefers-reduced-motion: reduce`.

---

## 2. Token Warna (Neutral Slate & Emerald Operational)

Seluruh pasangan teks dan latar belakang memenuhi rasio kontras WCAG AA minimum **4.5:1** untuk teks normal dan **3:1** untuk komponen/ikon non-teks.

| Role | Hex | CSS Variable | Penggunaan |
|---|---|---|---|
| **Primary** | `#059669` | `--color-primary` | Tombol aksi utama (Bayar, Simpan), status aktif, link penting |
| **Primary Hover** | `#047857` | `--color-primary-hover` | Hover state tombol utama |
| **On Primary** | `#FFFFFF` | `--color-on-primary` | Teks di atas Primary (`#059669` vs putih ≈ 3.77:1 untuk teks tebal/besar; untuk tombol teks normal 14px gunakan `#047857` sebagai fill CTA utama atau font `font-semibold` kontras tinggi — gunakan `--color-primary-cta: #047857` untuk tombol berlabel 14px agar >5.4:1!) |
| **Primary Soft** | `#ECFDF5` | `--color-primary-soft` | Latar item sidebar aktif, highlight sukses ringan |
| **Background** | `#F8FAFC` | `--color-background` | Latar kanvas halaman utama |
| **Card / Surface** | `#FFFFFF` | `--color-card` | Panel, kartu KPI, tabel, modal, navbar |
| **Foreground** | `#0F172A` | `--color-foreground` | Teks utama, angka KPI, judul |
| **Muted Surface** | `#F1F5F9` | `--color-muted` | Header tabel, latar tombol sekunder, area non-aktif |
| **Muted Foreground** | `#475569` | `--color-muted-foreground` | Label sekunder, placeholder penting, meta timestamp |
| **Border** | `#E2E8F0` | `--color-border` | Garis pemisah tabel, border kartu, divider |
| **Input Border** | `#CBD5E1` | `--color-input-border` | Border input form & dropdown |
| **Ring / Focus** | `#059669` | `--color-ring` | Focus ring keyboard (`focus-visible:ring-2 ring-offset-2`) |
| **Warning / Low Stock** | `#D97706` | `--color-warning` | Peringatan stok menipis (`<= 10`), toast warning |
| **Warning Soft** | `#FFFBEB` | `--color-warning-soft` | Badge/latar baris peringatan stok (teks `#92400E`) |
| **Destructive / Void** | `#DC2626` | `--color-destructive` | Tombol hapus/void, badge `VOIDED`, stok habis (`= 0`) |
| **Destructive Soft** | `#FEF2F2` | `--color-destructive-soft` | Badge error/void (teks `#991B1B`) |
| **Info** | `#2563EB` | `--color-info` | Status informasi, metode non-tunai, link detail |
| **Info Soft** | `#EFF6FF` | `--color-info-soft` | Badge info (teks `#1E40AF`) |

### Token Pill Pembeda Dual-Code

| Jenis Kode | Latar | Teks | Border | Ikon (Phosphor) |
|---|---|---|---|---|
| **`kode_harga`** | `#EEF2FF` | `#3730A3` | `#C7D2FE` | `Tag` |
| **`barcode`** | `#F0FDFA` | `#115E59` | `#99F6E4` | `Barcode` |

---

## 3. Tipografi & Angka Sejajar (`tabular-nums`)

- **Font Pairing (ui-ux-pro-max `Dashboard Data`):**
  - **UI & Heading:** `Fira Sans` (`400`, `500`, `600`, `700`)
  - **Data, Kode, Nomor Nota & Nominal:** `Fira Code` (`400`, `500`, `600`, `700`) dengan **`font-variant-numeric: tabular-nums`** (`tabular-nums`)
- **Google Fonts Import:**
  ```css
  @import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=Fira+Sans:wght@400;500;600;700&display=swap');
  ```
- **Skala Tipografi:**
  - Page Title: `24px / 32px`, `font-semibold`, `tracking-tight`
  - Section Title: `18px / 24px`, `font-semibold`
  - KPI Value: `28px / 34px`, `font-mono font-bold tabular-nums`
  - Body / Table Cell: `14px / 20px`, `font-normal`
  - Compact Label / Badge / Pill: `12px / 16px`, `font-medium`
  - Receipt 58mm Preview: `12px / 15px`, `font-mono tabular-nums`
- **Aturan Format Angka:** Seluruh harga, total, subtotal, diskon, PPN, kembalian, stok, kuantitas, nomor nota (`TRX-...`/`PB-...`), dan kode (`kode_harga`/`barcode`) **wajib** memakai `font-mono tabular-nums` dan rata kanan (`text-right`) pada kolom tabel numerik. Mata uang diformat Rupiah bulat: `Rp15.000` (tanpa `,00`).

---

## 4. Ikonografi (`@phosphor-icons/react`)

- **Dilarang memakai emoji** sebagai ikon navigasi, tombol, badge, atau indikator status.
- Gunakan **`@phosphor-icons/react`** dengan ketebalan konsisten: `weight="regular"` untuk navigasi/inline, `weight="bold"` untuk penekanan CTA/badge kecil, `weight="fill"` hanya untuk indikator status titik/dot bila perlu.
- Skala ukuran ikon: `icon-sm = 16px`, `icon-md = 20px`, `icon-lg = 24px`.
- Ikon dekoratif di samping teks wajib diberi `aria-hidden="true"`. Tombol ikon-saja (mis. hapus baris, buka kamera, tutup modal) wajib memiliki `aria-label` deskriptif dan `title`.

---

## 5. Spesifikasi Komponen Kunci

### 5.1 Sidebar & Navbar
- **Sidebar Kiri (Desktop `240px`, Mobile drawer):**
  - Brand **KasirKu** di atas.
  - Grup menu operasional: Dashboard, Kasir (POS), Pembelian Baru, Produk, Riwayat Transaksi, Riwayat Pembelian, Laporan.
  - **Tidak ada tab Kategori di sidebar.**
  - Grup Admin (hanya tampil untuk `ADMIN`): Supplier, Pengguna, Pengaturan Toko, Audit Log.
  - Footer sidebar: Profil & Logout.
- **Navbar Atas (`56px`, sticky):**
  - Tombol trigger **Universal Quick Search (`Ctrl+K`)** yang menampilkan hint keyboard `<kbd>Ctrl</kbd> <kbd>K</kbd>`.
  - Indikator status printer 58mm (opsional ikon status kecil yang membuka Printer Connection Manager).
  - Chip pengguna aktif (nama + badge role `ADMIN` / `KASIR`).

### 5.2 Input Angka Lega (Anti-Spinner & Anti-Scroll)
Seluruh input angka (harga beli, harga jual, stok, qty, nominal diskon, persen PPN, uang bayar):
- **Tinggi minimal `40px`** (di panel bayar POS: `48px` dengan ukuran teks `18px–20px` `font-mono tabular-nums`).
- **Padding horizontal lega (`px-3` / `pr-4`)** sehingga tidak pernah tertutup panah spinner.
- **Hilangkan spinner bawaan browser** (`appearance-none` + CSS `::-webkit-inner-spin-button, ::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }`).
- **Pelindung scroll tak sengaja:** wajib memasang `onWheel={(e) => e.currentTarget.blur()}`.
- Gunakan `inputMode="numeric"` untuk keyboard numerik ramah tablet/mobile.

### 5.3 Pill Pembeda Dual-Code (`<ProductCodePill />`)
- Menampilkan `barcode` atau `kode_harga` dalam pill kompak `whitespace-nowrap inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono border`.
- Jika produk memiliki keduanya, tampilkan keduanya berdampingan dengan jelas (tidak pernah digabung jadi teks mentah tanpa label).

### 5.4 DataTable (`TanStack Table` + shadcn `Table`)
- Struktur semantik lengkap: `<TableHeader>`, `<TableHead>`, `<TableBody>`, `<TableRow>`, `<TableCell>`.
- Kolom header yang dapat di-sort menampilkan ikon panah (`CaretUp`/`CaretDown`/`CaretUpDown`) dan `aria-sort`.
- Search bar **debounce 500ms** + dropdown hasil cepat (untuk memilih/langsung navigasi) + tombol clear.
- Sinkronisasi state filter/search/sort/page ke URL query params (`useSearchParams`).
- Empty state & loading skeleton yang tenang (tanpa layout shift).

### 5.5 Modal (`Dialog` shadcn/ui)
- Seluruh overlay form/konfirmasi/detail/scanner/preview struk menggunakan **`<Dialog>`** (fokus otomatis terperangkap/trapped, mendukung tombol `Escape`).
- Jangan memakai `<Alert>` sebagai pengganti modal atau `window.alert`/`window.confirm` bawaan browser.

### 5.6 Validasi Form & Toast Notifications
- **Validasi inline:** Setiap field invalid menampilkan pesan spesifik di bawah input, terhubung via `aria-describedby` dan `aria-invalid="true"`.
- **Error summary:** Untuk form multi-field yang gagal submit, tampilkan ringkasan `role="alert"` yang dapat difokuskan (`tabIndex={-1}`) di bagian atas form dengan tautan langsung ke setiap field bermasalah.
- **Toast:** Notifikasi sementara (auto-dismiss **3–5 detik**, dapat ditutup manual), diposisikan konsisten di pojok kanan atas/bawah agar tidak menutupi tombol Bayar di POS.

### 5.7 Grafik Dashboard (Recharts)
- Grafik garis/area **Penjualan 7 Hari Terakhir** (`Recharts`) dengan tooltip interaktif, sumbu Y format Rupiah ringkas, dan warna Emerald `#059669` + area fill transparan.
- Sediakan ringkasan teks & tombol/tabel fallback yang aksesibel untuk pengguna keyboard/screen reader.

---

## 6. Ritme Spacing & Breakpoints

- Skala spacing berbasis kelipatan **4px / 8px** (`4, 8, 12, 16, 20, 24, 32`).
- Radius konsisten: kartu `10px` (`rounded-lg`), input/tombol `8px` (`rounded-md`), pill/badge `6px` (`rounded-md`).
- Breakpoints uji wajib: **`375px`** (mobile), **`768px`** (tablet kasir), **`1024px`** (laptop kecil), **`1440px`** (monitor kasir desktop).

---

## 7. Pre-Delivery Checklist (Web & Kasir)

- [ ] Light Mode only, tanpa toggle dark mode, seluruh teks utama & sekunder memenuhi kontras `>= 4.5:1`.
- [ ] Nol emoji digunakan sebagai ikon struktural (100% Phosphor Icons SVG).
- [ ] Seluruh nominal, kode produk, stok, qty, dan nomor nota memakai `font-mono tabular-nums`.
- [ ] Pill `kode_harga` dan `barcode` tampil berbeda warna + ikon + label aksesibel.
- [ ] Seluruh input angka bebas spinner bawaan dan aman dari `wheel` scroll.
- [ ] `focus-visible:ring-2` terlihat jelas di seluruh kontrol interaktif termasuk di dalam modal & dropdown `Ctrl+K`.
- [ ] `prefers-reduced-motion` dihormati pada animasi modal, toast, dan flash scanner kamera.
- [ ] Tidak ada tab Kategori di sidebar.
- [ ] Verifikasi tampilan di `375px`, `768px`, `1024px`, dan `1440px` tanpa horizontal overflow tak disengaja.
