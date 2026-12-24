# ADR-005: Pembelian Baru (Stok Masuk)

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

Alur barang masuk (Pembelian Baru) perlu sederhana dan cepat untuk Admin maupun Kasir agar stok produk (termasuk produk dengan stok 0 / habis) dapat segera diperbarui, sekaligus mencatat histori biaya beli dan supplier apabila tersedia.

## Keputusan

1. **Akses:** Dapat diakses oleh **Admin** dan **Kasir** (baik halaman Pembelian Baru maupun Riwayat Pembelian).
2. **Supplier & Catatan Opsional:**
   - Field **`supplierId` bersifat opsional** (`NULL` diperbolehkan untuk pembelian bebas/pasar tanpa supplier terdaftar).
   - Field **`notes` bersifat opsional**.
3. **Dual-Code Search/Scan (Termasuk Stok 0):**
   - Mendukung scan kamera (auto-close setelah berhasil), scanner fisik HID (langsung masuk keranjang pembelian), dan pencarian teks debounce 500ms dengan disambiguasi `barcode` → `kode_harga`.
   - Produk dengan `stock = 0` tetap muncul dan dapat ditambahkan.
4. **Edit Harga Beli & Kuantitas per Item:**
   - Saat produk masuk daftar pembelian, `unitCost` (`harga_beli`) otomatis di-prefill dari `product.harga_beli`.
   - Pengguna dapat mengubah `unitCost` dan `qty` (`>= 1`) per item.
   - Saat disimpan dalam satu `prisma.$transaction`:
     - Buat header `purchases` (nomor **`PB-YYYYMMDD-0001`** WITA dari `daily_sequences`) dan detail `purchase_items` (menyimpan snapshot nama, kode, `unitCost`, `qty`, `subtotal`).
     - Tambah stok setiap produk secara atomik (`increment: item.qty`).
     - **Auto-update `product.harga_beli`** ke `unitCost` terbaru dari pembelian. Apabila `unitCost` berbeda dari nilai `harga_beli` sebelumnya, tulis event **`PRODUCT_PRICE_CHANGE`** ke `audit_logs` dengan metadata sumber `PURCHASE` dan `purchaseId`.
     - Jika ada item produk duplikat dalam satu nota pembelian, konsolidasikan qty atau gunakan `unitCost` baris terakhir (direkomendasikan konsolidasi otomatis di keranjang pembelian sehingga 1 produk = 1 baris).
5. **Batasan Antarmuka Eksplisit:**
   - **Tanpa fitur Hold Cart** pada halaman Pembelian Baru.
   - **Tanpa toolbar filter daftar** pada halaman Pembelian Baru (berbeda dengan halaman Riwayat Pembelian yang memiliki toolbar pencarian, filter tanggal, sort, dan pagination).
6. **Cetak & Preview Nota 58mm:** Setelah pembelian tersimpan, tersedia preview & cetak nota stok masuk 58mm (serta cetak ulang dari halaman Detail Pembelian).

## Konsekuensi

### Positif
- Alur restok tetap ringan dan langsung selesai tanpa gangguan tombol Hold Cart atau filter tambahan.
- `harga_beli` pada master produk selalu mencerminkan biaya perolehan terakhir untuk keperluan analisis dan prefill pembelian berikutnya.

### Negatif / Trade-off
- Pembelian tidak memiliki fitur Hold Cart/draft atau fitur Void di luar spesifikasi yang diminta pengguna (transaksi pembelian bersifat final setelah disimpan).

## Alternatif yang Ditolak

- **Supplier wajib diisi:** Pengguna secara eksplisit memilih Supplier opsional.
- **Menyertakan Hold Cart / filter toolbar di Pembelian Baru:** Dilarang eksplisit oleh kebutuhan pengguna.
