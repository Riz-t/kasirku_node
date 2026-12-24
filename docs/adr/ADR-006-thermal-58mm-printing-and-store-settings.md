# ADR-006: Cetak Thermal 58mm & Pengaturan Toko

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

Operasional retail menggunakan printer thermal kertas **58mm** (~32 karakter per baris pada font normal). Browser modern (Chromium desktop) mendukung pencetakan langsung ke printer thermal melalui **WebSerial API** atau **WebUSB API** menggunakan protokol **ESC/POS**, namun sebagian browser/perangkat (mis. Firefox, Safari, HTTP non-localhost, atau printer driver OS biasa) tidak mendukung WebSerial/WebUSB secara langsung. Selain itu, header dan footer struk harus dapat diubah Admin tanpa mengedit `.env` atau redeploy.

## Keputusan

### 1. Strategi Dual-Path Printing (ESC/POS + Fallback)
- **Jalur Utama — Direct Print WebSerial / WebUSB ESC/POS:**
  - Modul `escposPrinter.ts` membangun buffer byte ESC/POS standar untuk lebar **58mm / 32 karakter per baris**:
    - Initialize (`ESC @`)
    - Alignment (`ESC a 0/1/2`)
    - Bold on/off (`ESC E 1/0`)
    - Double height/width judul toko jika perlu
    - Line feed & partial/full paper cut (`GS V 66 0` jika didukung printer)
  - Menyediakan **Printer Connection Manager** (simpan preferensi mode/status koneksi di client, tombol Hubungkan WebSerial / WebUSB, putuskan, dan uji cetak).
  - Menangani pengecekan kapabilitas (`'serial' in navigator`, `'usb' in navigator`) dan syarat *secure context* (`https://` atau `http://localhost`).
- **Jalur Fallback — `window.print()` CSS 58mm:**
  - Otomatis digunakan (atau dipilih manual oleh pengguna) apabila WebSerial/WebUSB tidak didukung, belum terhubung, atau gagal mengirim byte.
  - Menggunakan stylesheet print khusus:
    ```css
    @media print {
      @page {
        size: 58mm auto;
        margin: 0;
      }
      body * { visibility: hidden; }
      .receipt-58mm-print, .receipt-58mm-print * { visibility: visible; }
      .receipt-58mm-print {
        position: absolute;
        left: 0;
        top: 0;
        width: 58mm;
        padding: 3mm 2mm;
        font-family: 'Fira Code', monospace;
        font-size: 9.5pt;
        line-height: 1.25;
      }
    }
    ```
- **Preview Modal 58mm:** Tersedia di POS (setelah bayar), Pembelian Baru (setelah simpan), Detail Transaksi, dan Detail Pembelian. Layout preview mencerminkan lebar 58mm / 32 karakter agar paritas visual dengan hasil cetak terjaga.

### 2. Pengaturan Toko di Database (`store_settings`)
- Menggunakan tabel singleton `store_settings` (`id = 1`) di MySQL:
  - `storeName` (string, wajib)
  - `storeAddress` (text, opsional)
  - `storePhone` (string, opsional)
  - `receiptFooter` (text, opsional — mis. "Terima kasih telah berbelanja!")
  - `defaultTaxEnabled` (boolean, default `false`)
  - `defaultTaxRate` (integer/decimal persen, mis. `11` atau `12`, default `0`)
  - `updatedByUserId`, `updatedAt`
- Hanya **Admin** yang dapat mengubah melalui halaman `/settings`. Setiap perubahan wajib mencatat event **`STORE_SETTINGS_UPDATE`** di `audit_logs`.
- Endpoint pembacaan ringkas info toko untuk header struk dan default PPN tersedia bagi Admin maupun Kasir (authenticated read).

## Konsekuensi

### Positif
- Mendukung pencetakan thermal tanpa dialog browser di Chrome/Edge melalui ESC/POS langsung, sekaligus tetap berfungsi 100% di semua browser melalui fallback `window.print()`.
- Admin dapat memperbarui identitas toko, footer struk, dan default PPN kapan saja dari UI.

### Negatif / Trade-off
- WebSerial/WebUSB hanya bekerja pada *secure context* (`localhost` atau `HTTPS`) dan memerlukan interaksi klik pertama pengguna untuk pairing perangkat; hal ini harus ditampilkan jelas pada UI Printer Manager.

## Alternatif yang Ditolak

- **Hanya `window.print()` tanpa ESC/POS:** Pengguna secara eksplisit memilih WebSerial/WebUSB ESC/POS + fallback `window.print()`.
- **Menyimpan info toko di `.env`:** Tidak fleksibel bagi Admin dan menyulitkan perubahan default PPN secara dinamis.
