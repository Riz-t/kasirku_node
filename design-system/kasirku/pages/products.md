# Page Override: Produk & Kategori (Modal)

Mengoverride dan melengkapi [MASTER.md](../MASTER.md) khusus untuk rute `/products`.

## 1. Aturan Navigasi Penting

- **Tidak ada tab Kategori di sidebar.**
- CRUD Kategori (**khusus Admin**) diakses hanya dari:
  1. Tombol **`Kelola Kategori`** di header halaman Produk (membuka **Modal Kelola Kategori**).
  2. Tombol **`+`** cepat di sebelah dropdown Kategori di dalam **Modal Form Produk**.
- Untuk role **Kasir**, tombol `Kelola Kategori` dan `+` disembunyikan (API juga menolak `403`). Kasir tetap dapat melihat, menambah, mengedit, dan men-**soft-delete** produk (aksi soft-delete wajib lewat dialog konfirmasi dan dicatat di Audit Log).

## 2. Layout Halaman Produk

- **Header:** Judul `"Produk"`, subtitle jumlah produk aktif, tombol sekunder **`Kelola Kategori`** (Admin saja), dan tombol utama **`+ Tambah Produk`**.
- **Toolbar Interaktif (Sync URL):**
  - Search bar debounce **500ms** + dropdown autocomplete preview cepat (cari nama, `barcode`, `kode_harga`).
  - Filter **Kategori** (`Semua` + daftar kategori).
  - Filter **Status Stok** (`Semua`, `Menipis ≤ 10`, `Habis = 0`, `Tersedia > 10`).
  - Filter **Status Barcode** (`Semua`, `Ada Barcode`, `Tanpa Barcode`).
  - Tombol `Reset Filter` saat ada filter aktif.
- **Tabel Produk (`TanStack Table`):**
  - Kolom: Nama Produk (+ Kategori badge kecil), Dual-Code (pill `barcode` & pill `kode_harga`), Harga Beli (`font-mono tabular-nums text-right`), Harga Jual (`font-mono tabular-nums text-right`), Stok (badge `0` merah, `<= 10` amber, `> 10` netral), Aksi (`Edit`, `Hapus`).
  - Sortable pada: `name`, `hargaBeli`, `hargaJual`, `stock`, `updatedAt`.
  - Pagination server-side + info `"Menampilkan X–Y dari Z produk"`.

## 3. Modal Form Produk (Tambah / Edit)

- Focusable error summary di atas form bila ada error validasi.
- Field:
  - **Nama Produk** (wajib)
  - **Kategori** (dropdown + tombol **`+`** cepat di sampingnya untuk Admin)
  - **Kode Harga** (opsional, boleh duplikat — beri helper text `"Opsional, boleh sama antar produk"`)
  - **Barcode** (opsional, unik — dilengkapi tombol **`Scan Kamera`** auto-close; juga otomatis terisi oleh scanner HID **tanpa auto-submit**)
  - **Harga Beli (Rp)** & **Harga Jual (Rp)** (grid 2 kolom, input angka lega tanpa spinner, `onWheel` blur guard)
  - **Stok Awal / Saat Ini** (input angka lega)
- Seluruh field memakai inline validation `aria-describedby`.
- Jika `edit` query param aktif (`/products?edit=<id>`, mis. dari redirect HID scanner di halaman lain), modal Edit Produk otomatis terbuka untuk produk tersebut.
