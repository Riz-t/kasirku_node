# Page Override: Dashboard

Mengoverride dan melengkapi [MASTER.md](../MASTER.md) khusus untuk rute `/`.

## 1. Struktur Grid (Atas ke Bawah)

1. **Header Ringkas:** Judul `"Dashboard"` + indikator tanggal aktif **WITA (`Asia/Makassar`)** + tombol cepat **`Buka Kasir (POS)`** (`bg-emerald-700`).
2. **Baris 4 Kartu KPI (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4`):**
   - **Penjualan Hari Ini** (`CurrencyCircleDollar`, Emerald accent) — total transaksi `COMPLETED` hari ini (WITA).
   - **Transaksi Hari Ini** (`Receipt`, Info Blue accent) — jumlah nota `COMPLETED` hari ini (WITA).
   - **Penjualan Bulan Ini** (`TrendUp`, Emerald accent) — total transaksi `COMPLETED` bulan berjalan (WITA).
   - **Pembelian Bulan Ini** (`ShoppingBag`, Slate/Amber accent) — total nota pembelian bulan berjalan (WITA).
   - Seluruh angka KPI wajib menggunakan **`font-mono font-bold tabular-nums`**.
3. **Baris Utama (`grid-cols-1 lg:grid-cols-12 gap-4`):**
   - **Grafik Penjualan 7 Hari (`lg:col-span-8`):**
     - Kartu dengan **Recharts AreaChart/LineChart**, warna garis `#059669`, grid horizontal halus `#E2E8F0`, tooltip Rupiah & jumlah transaksi per tanggal WITA.
     - Tombol toggle ringan **`Grafik | Tabel`** untuk aksesibilitas dan pembacaan presisi.
   - **Peringatan Stok Menipis (`lg:col-span-4`):**
     - Daftar produk aktif dengan `stock <= 10`, diurutkan dari stok terendah (`0` paling atas).
     - Tiap baris menampilkan nama produk, pill kode ringkas, badge stok (`0` merah `"Habis"`, `1–10` amber `"Sisa N"`).
     - Tautan footer **`"Lihat semua di Produk →"`** menuju `/products?stockStatus=low`.
4. **Transaksi Terakhir (Full width):**
   - Tabel ringkas 10 transaksi terakhir (untuk `ADMIN`: semua kasir; untuk `KASIR`: transaksi miliknya sendiri).
   - Kolom: No. Nota (`font-mono`), Waktu (WITA), Kasir, Metode Bayar, Status (`COMPLETED` / `VOIDED`), Total (`font-mono tabular-nums text-right`), Aksi Detail.
