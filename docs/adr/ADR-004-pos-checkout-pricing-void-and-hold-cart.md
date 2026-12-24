# ADR-004: POS Checkout, Pricing, Void & Shared Hold Cart

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

Halaman Kasir (POS) adalah pusat operasional toko yang menuntut kecepatan scan, kejelasan perhitungan diskon/PPN, fleksibilitas pembayaran multi-metode, kemampuan menunda keranjang pelanggan antar kasir, dan mekanisme koreksi resmi (Void) oleh Admin tanpa merusak histori keuangan.

## Keputusan

### 1. Pencarian & Disambiguasi Dual-Code
- Input pencarian POS menggunakan debounce **500ms** (untuk ketikan manual) dan eksekusi instan pada `Enter`/scan HID/scan kamera.
- Prioritas resolusi kode:
  1. Cek kecocokan persis **`barcode`** pada produk aktif (`deletedAt IS NULL`). Jika ketemu (pasti maksimal 1), langsung masukkan ke keranjang.
  2. Jika tidak ada, cek kecocokan **`kode_harga`** pada produk aktif. Jika cocok **1 produk**, langsung tambahkan ke keranjang; jika cocok **>1 produk**, tampilkan **dropdown pemilih** berisi nama produk, kategori, harga jual, stok, dan pill `kode_harga`.
  3. Jika tidak cocok persis saat mengetik manual, tampilkan hasil pencarian nama/kode parsial.
- Validasi stok dilakukan saat menambahkan item, mengubah qty, me-resume Hold Cart, dan sekali lagi secara atomik di server saat Bayar.

### 2. Perhitungan Harga (Diskon & PPN Opsional)
Semua nominal berupa integer Rupiah bulat. Urutan perhitungan **server-authoritative** (client hanya preview, server wajib menghitung ulang):

1. `subtotal = sum(item.unitPrice * item.qty)`
2. **Diskon per transaksi** (`discountType`: `NONE` | `NOMINAL` | `PERCENT`):
   - `NONE`: `discountAmount = 0`
   - `NOMINAL`: `discountAmount = clamp(discountValue, 0, subtotal)`
   - `PERCENT`: `discountAmount = Math.round(subtotal * clamp(discountValue, 0, 100) / 100)`
3. `taxableBase = subtotal - discountAmount`
4. **Pajak / PPN opsional** (toggle aktif/tidak per transaksi; nilai default `defaultTaxEnabled` & `defaultTaxRate` diambil dari `store_settings`):
   - Jika aktif: `taxAmount = Math.round(taxableBase * taxRate / 100)`
   - Jika nonaktif: `taxAmount = 0`, `taxRate = 0`
5. `grandTotal = taxableBase + taxAmount`

Backend menyimpan snapshot `productName`, `productBarcode`, `productKodeHarga`, `unitCost` (`harga_beli` saat transaksi), `unitPrice` (`harga_jual` saat transaksi), `discountType`, `discountValue`, `discountAmount`, `taxEnabled`, `taxRate`, `taxAmount`, `grandTotal` sehingga perubahan harga atau PPN di masa depan tidak mengubah transaksi lama.

### 3. Multi-Metode Pembayaran & Tombol Bayar Cepat
- Metode pembayaran yang didukung: **`TUNAI`**, **`QRIS`**, **`TRANSFER`**, **`DEBIT`**.
- **TUNAI:**
  - Tombol bayar cepat: **`Uang Pas`** (set `paidAmount = grandTotal`), serta tombol penambah nominal: **`+10.000`**, **`+20.000`**, **`+50.000`**, **`+100.000`** (menambahkan nominal ke input `paidAmount` saat ini).
  - Wajib `paidAmount >= grandTotal`.
  - `changeAmount = paidAmount - grandTotal`.
- **Non-Tunai (`QRIS`, `TRANSFER`, `DEBIT`):**
  - `paidAmount = grandTotal`, `changeAmount = 0`.
  - Tersedia kolom catatan/referensi pembayaran opsional (`paymentRef`, mis. nomor referensi EDC/transfer).

### 4. Penomoran Nota Harian WITA
- Format nomor transaksi: **`TRX-YYYYMMDD-0001`** berdasarkan tanggal lokal **WITA (`Asia/Makassar`, UTC+8)**.
- Sequence di-generate secara atomik di dalam `prisma.$transaction` melalui tabel **`daily_sequences`** dengan primary key `(type, dateKey)` (`type = 'TRX' | 'PB'`, `dateKey = 'YYYYMMDD'`).

### 5. Shared Persistent Hold Cart
- Disimpan di database MySQL (`held_carts` dan `held_cart_items`), **bersifat shared** (semua kasir dapat melihat dan me-resume slot Hold Cart siapa pun).
- **Tanpa batas slot**, mendukung **label opsional** (mis. "Ibu Baju Biru"), menyimpan informasi diskon/PPN sementara dan `createdByUserId`.
- **Stok TIDAK di-reserve** saat Hold Cart disimpan.
- Saat di-resume ke keranjang POS: backend memeriksa ulang keberadaan produk, status aktif (`deletedAt IS NULL`), harga terkini, dan kecukupan stok terkini. Jika ada item berubah harga, stok berkurang, atau sudah di-soft-delete, tampilkan peringatan toast/banner yang jelas kepada kasir.
- Setelah slot berhasil di-resume ke keranjang (atau dihapus manual), slot Hold Cart tersebut dihapus dari DB.

### 6. Void Transaksi (Khusus Admin)
- Status transaksi: `COMPLETED` → `VOIDED`.
- Hanya **Admin** yang dapat melakukan Void dengan **alasan wajib** (`voidReason`).
- Di dalam satu `prisma.$transaction`:
  - Update kondisional status `WHERE id = ? AND status = 'COMPLETED'` (mencegah double-void).
  - Simpan `voidReason`, `voidedByUserId`, `voidedAt`.
  - Kembalikan stok setiap item secara atomik (`increment`).
  - Catat event `TRANSACTION_VOID` di `audit_logs`.
- Transaksi `VOIDED` tetap tampil di Riwayat Transaksi dengan badge merah `VOIDED`, **dikecualikan** dari KPI penjualan aktif & total penjualan laporan (tetap ditampilkan jumlah/nilai void sebagai informasi terpisah).

## Konsekuensi

### Positif
- Shared Hold Cart memungkinkan perpindahan antrean antar meja/tab kasir dengan aman tanpa kehilangan keranjang.
- Snapshot harga dan perhitungan server-side menjamin akurasi pembukuan meski ada perubahan harga barang atau manipulasi request klien.
- Nomor nota harian WITA bebas duplikat walaupun banyak kasir checkout serentak.

### Negatif / Trade-off
- Karena Hold Cart tidak me-reserve stok, kasir dapat menghadapi pesan stok kurang saat resume jika produk sudah dibeli kasir lain — ini adalah trade-off yang sengaja dipilih agar stok fisik tidak "terkunci" oleh pelanggan yang belum jadi bayar.

## Alternatif yang Ditolak

- **Hold Cart di `localStorage`:** Tidak memenuhi kebutuhan shared lintas kasir/perangkat.
- **Reserve stok saat Hold Cart:** Menyebabkan stok semu terkunci jika keranjang lupa di-resume.
- **Transaksi immutable tanpa Void:** Pengguna secara eksplisit meminta fitur Void Admin dengan pengembalian stok atomik.
