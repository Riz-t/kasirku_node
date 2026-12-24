# ADR-009: Desain Sistem UI/UX & Pengujian E2E Otomatis

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

KasirKu digunakan di meja kasir toko retail yang umumnya terang dan menuntut pembacaan cepat atas angka Rupiah, stok, serta kode produk (`kode_harga` vs `barcode`). Selain itu, kualitas alur operasional inti wajib dijamin dengan pengujian End-to-End otomatis.

## Keputusan

### 1. Desain Sistem UI/UX (`ui-ux-pro-max`)
Dokumentasi visual lengkap disimpan di `design-system/kasirku/MASTER.md` beserta *page overrides* di `design-system/kasirku/pages/`. Keputusan utama:
- **Light Mode Only** (tanpa Dark Mode toggle) untuk kontras dan keterbacaan optimal di lingkungan kasir terang.
- **Palette:** Neutral Slate & Emerald Operational — Primary **`#059669`** (Emerald 600), Background `#F8FAFC`, Card `#FFFFFF`, Foreground `#0F172A`, Muted `#F1F5F9` / `#475569`, Border `#E2E8F0`, Warning Amber `#D97706`, Danger Red `#DC2626`, Info Blue `#2563EB`.
- **Tipografi:** **`Fira Sans`** (heading & body) + **`Fira Code`** (kode produk, nomor nota, nominal Rupiah) dengan **`tabular-nums`** agar seluruh kolom angka sejajar vertikal.
- **Ikon:** **Phosphor Icons** (`@phosphor-icons/react`), dilarang memakai emoji sebagai ikon struktural.
- **Pill Pembeda Dual-Code:**
  - `kode_harga`: tint Indigo (`#EEF2FF` / `#3730A3` / border `#C7D2FE`) + ikon label/tag.
  - `barcode`: tint Teal/Slate (`#F0FDFA` / `#115E59` / border `#99F6E4`) + ikon barcode.
- **Ergonomi Input Angka:** Ruang padding lega, `inputMode="numeric"`, tanpa spinner bawaan browser (`appearance-none`), dan pelindung scroll tak sengaja (`onWheel={(e) => e.currentTarget.blur()}`).
- **Aksesibilitas & Feedback:** Focus ring terlihat jelas, modal `Dialog` shadcn/ui mengelola focus-trap otomatis, inline validation error terhubung `aria-describedby` + focusable error summary untuk form multi-field, toast auto-dismiss 3–5 detik, dan grafik penjualan 7 hari (Recharts) disertai fallback data tabel/ringkasan yang aksesibel.
- **Tanpa tab Kategori di sidebar.**

### 2. Pengujian E2E Otomatis (Playwright)
- Suite E2E di folder `e2e/` dijalankan terhadap aplikasi penuh (API + Web + database MySQL khusus test yang di-reset & di-seed sebelum suite).
- Mencakup minimal skenario:
  1. Login/logout, proteksi redirect tanpa sesi, dan verifikasi **RBAC Admin vs Kasir** (termasuk Kasir gagal mengakses User/Supplier/Settings/Audit Log/Void, Kasir hanya lihat transaksi sendiri, Kasir boleh soft-delete produk dan tercatat di Audit Log).
  2. CRUD Produk & Kategori via modal + tombol `+` cepat di form produk + reuse barcode setelah soft-delete.
  3. Transaksi POS lengkap: scan dual-code (prioritas `barcode`, dropdown `kode_harga` duplikat), validasi stok, **Hold Cart** multi-slot persisten & resume lintas sesi/kasir, diskon nominal/persen, toggle PPN, bayar cepat (`Uang Pas`, `+10rb/+20rb/+50rb/+100rb`), multi-metode bayar, pengurangan stok atomik, serta preview struk 58mm.
  4. **Admin Void Transaksi** + verifikasi stok kembali & tercatat di Audit Log + dikecualikan dari KPI/Laporan.
  5. **Pembelian Baru** (supplier opsional, item stok 0, edit `harga_beli`, auto-update `product.harga_beli`, tanpa Hold Cart & tanpa filter toolbar, preview nota 58mm).
  6. Tabel interaktif (debounce 500ms, filter, sort, pagination, sync URL) & **Universal Quick Search `Ctrl+K`** dengan navigasi keyboard.
  7. **Simulasi HID Scanner** lintas halaman (POS tambah keranjang, Form Produk isi barcode tanpa submit, halaman lain 1 cocok redirect Edit / >1 cocok redirect `/products?search=<code>` / 0 cocok toast).
  8. **Laporan & Export**: verifikasi total WITA, unduh `.xlsx` & `.pdf` mengembalikan status `200` dengan `Content-Type` sesuai.
  9. **Profil, Ubah Password, Pengaturan Toko, & Audit Log**.

## Konsekuensi

### Positif
- Konsistensi tampilan lintas halaman dan kecepatan baca angka kasir meningkat tajam.
- Setiap regresi pada stok atomik, RBAC, Void, atau dual-code langsung terdeteksi oleh Playwright sebelum rilis.

### Negatif / Trade-off
- Menjaga database test terisolasi membutuhkan skrip setup/seed otomatis sebelum menjalankan Playwright; diatasi dengan satu skrip perintah `pnpm test:e2e`.

## Alternatif yang Ditolak

- **Menambahkan Dark Mode toggle:** Pengguna secara eksplisit memilih Light Mode Only.
- **Pengujian manual saja:** Pengguna secara eksplisit meminta pengujian E2E otomatis untuk semua alur utama.
