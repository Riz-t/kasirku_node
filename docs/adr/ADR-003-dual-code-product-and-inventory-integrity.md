# ADR-003: Dual-Code Produk & Integritas Stok

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

Toko retail sering memiliki produk pabrikan ber-barcode unik sekaligus barang curah/non-barcode yang memakai kode harga internal bersama (mis. dua barang seharga sama berbagi `kode_harga`). Selain itu, produk yang sudah pernah masuk transaksi atau pembelian tidak boleh dihapus permanen agar histori nota dan laporan tetap akurat, tetapi barcode dari produk yang di-soft-delete harus bisa dipakai kembali saat membuat produk baru.

## Keputusan

### 1. Skema Dual-Code
- **`kode_harga`**: `VARCHAR(64) NULL`, opsional, **boleh duplikat**, diberi index biasa untuk pencarian cepat.
- **`barcode`**: `VARCHAR(100) NULL`, opsional, **unik di antara produk aktif** (`deleted_at IS NULL`).

### 2. Penanganan Unique Barcode + Soft-Delete di MySQL
Pada MySQL standar, unique index biasa tetap memperhitungkan baris yang sudah memiliki `deleted_at IS NOT NULL`. Untuk menjamin keunikan hanya pada produk aktif sekaligus memungkinkan penggunaan ulang barcode setelah soft-delete, digunakan **MySQL Stored Generated Column**:

```sql
active_barcode VARCHAR(100)
  GENERATED ALWAYS AS (IF(`deleted_at` IS NULL, `barcode`, NULL)) STORED,
UNIQUE KEY `products_active_barcode_key` (`active_barcode`)
```

- Karena di MySQL beberapa nilai `NULL` diperbolehkan pada kolom `UNIQUE`, semua produk tanpa barcode dan semua produk yang sudah di-soft-delete memiliki `active_barcode = NULL` sehingga tidak pernah bentrok.
- Pada `prisma/schema.prisma`, kolom `barcode` tetap dipetakan normal (tanpa `@unique` Prisma langsung), sementara migrasi SQL menambahkan `active_barcode` + unique index tersebut. Backend tetap melakukan validasi awal sebelum insert/update dan memetakan error MySQL `P2002` menjadi HTTP `409 Conflict` yang ramah pengguna.

### 3. Harga & Mata Uang
- Produk menyimpan **`harga_beli`** (`INT UNSIGNED`, harga modal/pembelian terakhir) dan **`harga_jual`** (`INT UNSIGNED`, harga jual retail) dalam **Rupiah bulat tanpa desimal**.
- Saat transaksi **Pembelian Baru** disimpan, `product.harga_beli` diperbarui otomatis ke `harga_beli` terbaru dari item pembelian tersebut. Jika nilainya berubah, backend wajib menulis event `PRODUCT_PRICE_CHANGE` di `audit_logs`.
- Saat edit produk mengubah `harga_beli` atau `harga_jual`, backend juga wajib menulis `PRODUCT_PRICE_CHANGE` di `audit_logs`.

### 4. Soft-Delete Data Terelasi
- **Produk, Supplier, User:** Menggunakan `deletedAt DATETIME NULL` (soft-delete). Record terhapus disembunyikan dari daftar aktif dan pencarian POS/Pembelian, tetapi tetap dapat dirujuk oleh histori transaksi, pembelian, dan audit log lama.
- **Kategori:** Tidak di-soft-delete jika belum terpakai; **tolak hapus kategori** apabila masih ada produk aktif (`deletedAt IS NULL`) yang merujuk ke kategori tersebut (HTTP `409`), dengan opsi memindahkan produk terlebih dahulu atau pesan error jelas. Jika hanya dirujuk oleh produk yang sudah di-soft-delete, `categoryId` pada produk terhapus tersebut boleh di-set `NULL` (atau blokir — direkomendasikan `categoryId` nullable pada relasi `Product` dengan pesan konfirmasi / pengecekan produk aktif saja agar pengelolaan kategori tidak macet). Setiap penghapusan kategori dicatat ke `CATEGORY_DELETE`.

### 5. Integritas Stok Atomik
- Seluruh perubahan stok wajib dijalankan di dalam `prisma.$transaction`.
- **Pengurangan stok (POS Checkout):** Menggunakan *conditional atomic update* per item:
  ```ts
  const updated = await tx.product.updateMany({
    where: {
      id: item.productId,
      deletedAt: null,
      stock: { gte: item.qty },
    },
    data: {
      stock: { decrement: item.qty },
    },
  });
  if (updated.count !== 1) {
    throw new InsufficientStockError(item.productId);
  }
  ```
  Pendekatan ini mencegah stok minus akibat dua kasir menekan Bayar pada saat bersamaan (*race condition*).
- **Penambahan stok (Pembelian Baru & Void Transaksi):** Menggunakan atomic `{ increment: item.qty }` di dalam transaksi database yang sama dengan pembuatan pembelian atau pembaruan status void.

## Konsekuensi

### Positif
- Pencarian scan selalu konsisten dan tidak pernah mengizinkan dua produk aktif memiliki barcode sama.
- Barcode produk lama yang sudah di-soft-delete dapat langsung dipakai ulang tanpa perlu trik suffix aneh pada data asli.
- Tidak mungkin terjadi stok negatif atau selisih stok akibat checkout bersamaan.

### Negatif / Trade-off
- Migrasi `active_barcode` membutuhkan penyesuaian SQL manual di file migrasi Prisma (karena sintaks generated column MySQL tidak diekspresikan penuh oleh DSL Prisma standar). Harus didokumentasikan dan dijaga agar `prisma db push` tidak menghapus index tersebut — selalu gunakan **`prisma migrate`**.

## Alternatif yang Ditolak

- **Menambahkan suffix `__deleted_<timestamp>` ke kolom `barcode`:** Merusak integritas data histori asli yang pernah dicatat.
- **Cek stok di JavaScript lalu `update` tanpa kondisi `gte`:** Rentan *race condition* antar kasir konkuren.
- **Tidak menyimpan `harga_beli` di tabel produk:** Pengguna secara eksplisit memilih `harga_beli` ada di Produk dan auto-update dari Pembelian.
