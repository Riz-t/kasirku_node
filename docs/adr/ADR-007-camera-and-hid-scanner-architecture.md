# ADR-007: Arsitektur Scanner Kamera & Scanner Fisik (HID)

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

KasirKu harus mendukung dua perangkat pemindai secara bersamaan:
1. **Scanner Kamera** (webcam laptop, kamera USB eksternal, maupun kamera virtual seperti OBS/DroidCam).
2. **Scanner Fisik HID** (USB/dongle 2.4GHz/Bluetooth keyboard emulation) yang mengetik karakter cepat lalu menekan `Enter`, termasuk ketika fokus kursor sedang **tidak berada di dalam kolom input**.

## Keputusan

### 1. Scanner Kamera (`@zxing/browser`)
- Menggunakan **`@zxing/browser`** (`BrowserMultiFormatReader`) untuk mendukung format: **EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, dan QR Code**.
- **Deteksi Semua Kamera:** Memanggil `navigator.mediaDevices.enumerateDevices()` (setelah izin kamera diberikan agar label perangkat terisi) untuk menampilkan **semua kamera videoinput** termasuk kamera virtual/eksternal.
- **Ganti Kamera Live:** Dropdown pemilih kamera di dalam modal scanner menghentikan track stream aktif dan langsung memulai ulang stream ke `deviceId` yang baru tanpa menutup modal. ID kamera terakhir yang dipilih disimpan di `localStorage`.
- **Perilaku Berdasarkan Konteks:**
  - **Halaman POS (`/pos`):** Modal kamera **tetap terbuka** setelah scan berhasil agar kasir bisa memindai banyak barang berturut-turut. Dilengkapi **jeda anti-duplikat 1200ms** (kode yang sama tidak dibaca ulang dalam jendela 1200ms; direkomendasikan cooldown per kode agar scan barang berbeda tetap cepat), **efek kilat visual (flash)** pada viewfinder, **bunyi beep via Web Audio API** (tanpa file audio eksternal), dan **notifikasi toast**.
  - **Form Lain (Produk & Pembelian):** Modal kamera **otomatis menutup** setelah satu kode berhasil terbaca, memutar beep singkat + toast, lalu mengisi field atau memasukkan item.

### 2. Scanner Fisik (HID Global Keyboard Hook)
- Dipasang sebagai global hook (`useHidScanner`) pada root layout terautentikasi (`window.addEventListener('keydown', ..., { capture: true })`).
- **Heuristik Deteksi Scan Cepat:**
  - Mengukur jeda antar karakter `delta = now - lastKeyTimestamp`.
  - Buffer dikumpulkan selama `delta < 50ms` untuk karakter printable tunggal (`event.key.length === 1`).
  - Jika `delta >= 50ms`, buffer di-reset ke karakter baru.
  - Scan diakui saat tombol **`Enter`** diterima, `buffer.length >= 3`, dan seluruh burst berada dalam ambang kecepatan scanner.
  - Saat burst terdeteksi sebagai scan di dalam input biasa, lakukan `event.preventDefault()` dan `event.stopPropagation()` agar tidak men-submit form secara tidak sengaja atau meninggalkan sampah karakter (atau bersihkan karakter scan pada input aktif jika bukan input scan khusus).
  - Tidak boleh mengganggu ketikan manusia normal di dalam `<input>`, `<textarea>`, atau `<select>`.
- **Routing Berdasarkan Konteks Halaman:**
  - **Halaman POS (`/pos`):** Resolve dual-code (`barcode` → `kode_harga`), langsung tambah ke keranjang (atau buka dropdown jika `kode_harga` cocok >1 produk).
  - **Halaman Pembelian Baru (`/purchases/new`):** Resolve dual-code (termasuk stok 0), langsung tambah ke keranjang pembelian (atau buka dropdown jika >1).
  - **Form Tambah/Edit Produk (modal/halaman form produk terbuka):** Langsung isi field **`barcode`** dengan hasil scan **tanpa auto-submit** form.
  - **Halaman Lain (Dashboard, Riwayat, Supplier, dsb.):**
    - Panggil endpoint resolve dual-code:
      - **1 produk cocok:** redirect langsung ke **Edit Produk** untuk produk tersebut (mis. `/products?edit=<id>`).
      - **>1 produk cocok (`kode_harga` duplikat):** redirect ke **`/products?search=<code>`**.
      - **0 produk cocok:** tampilkan **toast peringatan** ("Produk dengan kode `...` tidak ditemukan").

## Konsekuensi

### Positif
- Pengalaman kasir tetap mulus bahkan saat kursor berada di sembarang tempat atau saat memindai banyak item memakai kamera.
- Dukungan penuh untuk kamera virtual dan eksternal memudahkan pengujian serta setup perangkat toko yang beragam.
- Beep via Web Audio API bebas kegagalan loading aset suara eksternal/offline.

### Negatif / Trade-off
- Heuristik `interKeyMs < 50ms` mungkin perlu sedikit penyesuaian konfigurasi jika toko memakai scanner Bluetooth sangat lambat; karena itu ambang waktu disimpan dalam satu konstanta terpusat (`HID_MAX_INTER_KEY_MS = 50`).
- Pada beberapa browser, `AudioContext` harus di-resume pada interaksi klik pertama pengguna.

## Alternatif yang Ditolak

- **Menutup kamera setiap kali scan di POS:** Memperlambat proses kasir saat memindai keranjang penuh.
- **Hanya mengandalkan fokus `<input>` untuk HID scanner:** Tidak memenuhi kebutuhan tangkap scan global di luar kolom input.
- **Redirect Edit Produk hanya berdasarkan barcode unik:** Pengguna memilih mendukung resolusi dual-code dengan fallback `/products?search=<code>` jika >1 produk cocok.
