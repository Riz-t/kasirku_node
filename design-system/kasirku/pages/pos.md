# Page Override: Kasir / Transaksi Baru (POS)

Mengoverride dan melengkapi [MASTER.md](../MASTER.md) khusus untuk rute `/pos`.

## 1. Tujuan & Layout Utama

Dioptimalkan untuk **kecepatan tinggi** dengan minim klik dan minim scroll pada layar `>= 1024px`.

- **Split 2 Kolom (Desktop `lg:grid-cols-12`, gap `16px`):**
  - **Kolom Kiri (`col-span-7` atau `col-span-8`):**
    1. **Bar Pencarian & Scan Dual-Code** (sticky di atas kolom kiri):
       - Input lebar `h-12` fokus awal otomatis, placeholder: `"Scan barcode / ketik kode harga atau nama produk..."`.
       - Tombol ikon **Kamera (`Camera`)** di sebelah kanan input untuk membuka modal scanner kamera mode **persisten**.
       - Indikator ringan status listener HID (`Barcode` siap).
       - Dropdown hasil pencarian (debounce **500ms**) & disambiguasi otomatis bila `kode_harga` cocok `> 1` produk: tiap baris menampilkan nama produk, kategori, pill `kode_harga` / `barcode`, badge stok (`<= 10` kuning, `0` merah disabled), dan harga jual rata kanan `tabular-nums`.
    2. **Tabel Keranjang Aktif:**
       - Kolom: Produk (nama + pill dual-code + harga satuan), Qty (tombol `-`, input angka lega tanpa spinner, tombol `+`, info sisa stok), Subtotal (`font-mono tabular-nums text-right`), Aksi Hapus (`Trash`).
       - Baris produk dengan qty melebihi stok disorot merah (`bg-red-50`) dan tombol Bayar dinonaktifkan hingga diperbaiki.
       - Empty state ringkas memandu kasir untuk scan/ketik produk.
    3. **Bar Hold Cart Shared:**
       - Tombol **"Tahan Keranjang"** (`PauseCircle`) membuka modal kecil untuk input label opsional.
       - Daftar badge/tombol **"Keranjang Tertunda (N)"** (`Queue`) menampilkan semua slot shared dari DB (siapa pun kasir yang membuat, label, jumlah item, estimasi total, waktu relatif WITA) dengan aksi **Resume** & **Hapus**.
  - **Kolom Kanan (`col-span-4` atau `col-span-5`, sticky panel):**
    1. **Ringkasan Harga:** Subtotal, kontrol **Diskon per Transaksi** (toggle `Tidak Ada` / `Rp` / `%` + input lega), kontrol **Pajak / PPN** (switch toggle + rate % prefill dari `store_settings`), dan **Grand Total** berukuran besar (`text-3xl font-mono font-bold tabular-nums text-emerald-700`).
    2. **Metode Pembayaran (Segmented Tabs):** `TUNAI` | `QRIS` | `TRANSFER` | `DEBIT`.
    3. **Area Input Bayar:**
       - Bila `TUNAI`: Input `Uang Diterima` (`h-12 text-xl font-mono tabular-nums`), baris tombol bayar cepat: **`Uang Pas`**, **`+10.000`**, **`+20.000`**, **`+50.000`**, **`+100.000`**, tombol kecil `Reset`, serta kotak **Kembalian** kontras tinggi (hijau bila cukup, merah `"Kurang Rp..."` bila belum cukup).
       - Bila `QRIS`/`TRANSFER`/`DEBIT`: Nominal otomatis terkunci = Grand Total, field opsional `Referensi / Catatan Pembayaran`.
    4. **Tombol Utama:** **`Bayar & Simpan`** (`h-12 w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold`, disabled bila keranjang kosong, stok tidak valid, atau uang kurang).

## 2. Modal Scanner Kamera Persisten (Khusus POS)

- Modal **tetap terbuka** setelah scan berhasil.
- Dropdown pemilih kamera di header modal (mendeteksi semua kamera termasuk virtual/eksternal) dengan **live switch**.
- Overlay bingkai bidik persegi di tengah viewfinder.
- Saat kode terbaca (melewati cooldown anti-duplikat `1200ms`):
  - **Kilat visual (flash)** putih/emerald singkat (`150ms`) di bingkai viewfinder (dihormati sebagai border highlight jika `prefers-reduced-motion`).
  - **Beep** via Web Audio API.
  - **Toast** nama produk ditambahkan (atau peringatan jika tidak ditemukan / stok habis).
  - Counter kecil `"Terpindai sesi ini: N"` di footer modal agar kasir yakin scan masuk tanpa menutup kamera.

## 3. Pasca Checkout (Modal Preview Struk 58mm)

- Setelah transaksi berhasil, buka modal preview struk **58mm** ([receipt-58mm.md](./receipt-58mm.md)) dengan tombol:
  - **`Cetak Langsung (ESC/POS)`** (atau otomatis fallback jika belum terhubung)
  - **`Cetak Browser (58mm)`** (`window.print()`)
  - **`Transaksi Baru`** (`Esc` / klik — membersihkan modal & mengembalikan fokus ke input scan).

## 4. Responsif (`375px` – `768px`)

- Pada layar `< 1024px`, panel kiri dan kanan bertumpuk vertikal dengan bar ringkasan total sticky di bawah layar yang langsung menggulir ke panel pembayaran saat ditekan.
