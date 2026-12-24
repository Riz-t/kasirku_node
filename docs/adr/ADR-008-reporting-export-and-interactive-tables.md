# ADR-008: Laporan, Export & Tabel Interaktif

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

Pengguna membutuhkan navigasi cepat lintas modul (`Ctrl+K`), tabel data yang responsif tanpa reload halaman penuh dengan state tersinkron ke URL (mudah di-bookmark/di-refresh), serta pelaporan penjualan dan pembelian akurat berdasarkan timezone operasional **WITA (`Asia/Makassar`)** yang dapat diekspor ke spreadsheet dan PDF.

## Keputusan

### 1. Timezone Operasional WITA (`Asia/Makassar`, UTC+8)
- Seluruh kalkulasi batas tanggal (KPI "hari ini" & "bulan ini", bucket grafik 7 hari terakhir, preset cepat tanggal, filter laporan, dan prefix nomor nota `TRX`/`PB`) wajib dihitung berdasarkan **WITA (`Asia/Makassar`)**, bukan UTC server.
- Backend mengonversi rentang tanggal input `YYYY-MM-DD` (WITA `00:00:00.000` hingga `23:59:59.999`) menjadi rentang UTC (`Date`) saat melakukan query MySQL `createdAt`.
- Utilitas konversi WITA ditempatkan terpusat di `packages/shared` agar konsisten antara API dan Web.

### 2. Universal Quick Search (Navbar, `Ctrl+K`)
- Shortcut global `Ctrl+K` (dan `Cmd+K` di macOS) membuka command palette/dropdown di navbar.
- Debounce **500ms**, menampilkan hasil terkelompok:
  - **Produk** (nama, `barcode`, `kode_harga`, harga jual, stok)
  - **Transaksi** (no. nota, total, status — **RBAC: Kasir hanya melihat transaksi miliknya sendiri**)
  - **Pembelian** (no. nota, supplier, total)
  - **Supplier** (nama, telepon — **RBAC: disembunyikan untuk Kasir**)
- Mendukung navigasi keyboard penuh (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`).

### 3. Pola Tabel Interaktif Tanpa Reload
Diterapkan konsisten pada halaman **Produk**, **Supplier**, **Riwayat Transaksi**, **Riwayat Pembelian**, dan **Audit Log**:
- Pencarian debounce **500ms** + dropdown autocomplete/preview singkat.
- Filter sesuai konteks:
  - **Produk:** Kategori, Status Stok (`all` / `low` `<= 10` / `out` `= 0` / `available`), Status Barcode (`all` / `has` / `none`).
  - **Riwayat Transaksi / Pembelian:** Rentang tanggal + preset cepat WITA (*Hari Ini*, *Kemarin*, *7 Hari Terakhir*, *Bulan Ini*, *Bulan Lalu*) + status (`COMPLETED` / `VOIDED` pada Transaksi).
  - **Audit Log:** Actor/User, Jenis Aksi, Entitas, Rentang Tanggal WITA.
- Sorting kolom server-side, pagination server-side, dan **sinkronisasi dua arah dengan URL query params** (`useSearchParams`).
- **Pengecualian:** Halaman **Pembelian Baru** tidak memiliki toolbar filter daftar.

### 4. Laporan & Export (`.xlsx` & `.pdf`)
- Halaman `/reports` menyediakan tab/tampilan **Penjualan** dan **Pembelian** berdasarkan rentang tanggal WITA + preset cepat.
- Ringkasan total penjualan menampilkan:
  - Total transaksi aktif (`COMPLETED`), subtotal, total diskon, total PPN, grand total bersih.
  - Informasi terpisah untuk transaksi **`VOIDED`** (jumlah & total nominal yang dibatalkan) agar audit transparan tanpa mencampur angka omzet aktif.
- Ringkasan total pembelian menampilkan jumlah nota, total item masuk, dan total nominal pembelian.
- **Export Spreadsheet (`.xlsx`):** Dibangkitkan di backend menggunakan **ExcelJS** dengan header rapi, lebar kolom otomatis, format angka Rupiah, dan baris total.
- **Export PDF (`.pdf`):** Dibangkitkan di backend menggunakan **PDFKit** (`Content-Disposition: attachment` atau inline preview) plus dukungan **cetak PDF/browser print view** yang bersih dari halaman laporan.

## Konsekuensi

### Positif
- Refresh browser atau share link tabel mempertahankan filter, pencarian, sort, dan halaman aktif.
- Tidak ada pergeseran hari omzet sekitar tengah malam akibat perbedaan UTC vs WITA.
- File `.xlsx` dan `.pdf` dari server terstruktur rapi dan bebas masalah rendering font/CSS antar browser pengguna.

### Negatif / Trade-off
- Menambah dependensi backend (`exceljs`, `pdfkit`) dan membutuhkan pengelolaan streaming response agar hemat memori untuk rentang tanggal panjang.

## Alternatif yang Ditolak

- **Export `.csv` saja:** Pengguna memilih `.xlsx` (ExcelJS) + `.pdf` (PDFKit).
- **Timezone UTC atau `Asia/Jakarta` (WIB):** Pengguna secara eksplisit memilih **WITA (`Asia/Makassar`)**.
