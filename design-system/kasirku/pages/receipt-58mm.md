# Page Override: Struk & Nota Thermal 58mm

Spesifikasi visual dan paritas tata letak antara **Modal Preview 58mm**, **Cetak Browser (`window.print()`)**, dan **ESC/POS Direct Print (WebSerial/WebUSB)** untuk **Struk Penjualan (`TRX`)** maupun **Nota Pembelian (`PB`)**.

## 1. Ukuran & Tipografi Kertas 58mm

- **Lebar kertas fisik:** `58mm` (area cetak efektif ~`48mm`).
- **Lebar karakter ESC/POS:** **`32` karakter monospace per baris** (font normal Font A).
- **Font preview & print browser:** `'Fira Code', monospace`, ukuran `9.5pt` saat print / `12px` saat preview, `line-height: 1.25`, `font-variant-numeric: tabular-nums`, teks hitam murni `#000000` di atas `#FFFFFF`.
- **Garis pemisah:** `--------------------------------` (32 tanda minus `-`) atau `================================` untuk penekanan total.

## 2. Tata Letak Struk Penjualan (`TRX`) — 32 Karakter

```text
         NAMA TOKO ANDA          (Center, Bold)
    Jl. Contoh No. 12, Makassar  (Center)
        HP: 0812-3456-7890       (Center)
--------------------------------
No   : TRX-20261224-0001
Tgl  : 24/12/2026 14:20 WITA
Kasir: Budi
Stat : LUNAS  (atau *** VOIDED ***)
--------------------------------
Indomie Goreng Original
  2 x 3.500                7.000
Aqua Botol 600ml
  1 x 4.000                4.000
--------------------------------
Subtotal                  11.000
Diskon (10%)              -1.100
PPN (11%)                  1.089
================================
TOTAL                     10.989 (Bold)
TUNAI                     20.000
KEMBALI                    9.011
--------------------------------
   Terima kasih telah belanja    (Footer dari store_settings)
   Barang yg dibeli tidak dpt
          ditukar.
```

*(Catatan: Untuk metode non-tunai `QRIS`/`TRANSFER`/`DEBIT`, tampilkan label metode, nominal = TOTAL, dan `Ref: ...` bila diisi. Jika transaksi berstatus `VOIDED`, cetak watermark teks `*** TRANSAKSI DIBATALKAN ***` beserta alasan singkat.)*

## 3. Tata Letak Nota Pembelian (`PB`) — 32 Karakter

```text
         NAMA TOKO ANDA          (Center, Bold)
      NOTA PEMBELIAN / MASUK     (Center)
--------------------------------
No    : PB-20261224-0001
Tgl   : 24/12/2026 15:05 WITA
Oleh  : Sari
Suppl : PT Maju Jaya (atau -)
--------------------------------
Indomie Goreng Original
  40 x 2.800             112.000
--------------------------------
TOTAL                    112.000 (Bold)
Catatan: Stok mingguan
--------------------------------
```

## 4. Aturan CSS Print (`window.print()`)

```css
@media print {
  @page {
    size: 58mm auto;
    margin: 0;
  }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
  }
  body * {
    visibility: hidden;
  }
  .receipt-58mm-print,
  .receipt-58mm-print * {
    visibility: visible;
  }
  .receipt-58mm-print {
    position: absolute;
    left: 0;
    top: 0;
    width: 58mm;
    padding: 3mm 2mm;
    color: #000000;
    background: #ffffff;
    font-family: 'Fira Code', monospace;
    font-size: 9pt;
    line-height: 1.25;
  }
}
```
