# Glosarium Domain, Matriks RBAC & ERD — KasirKu

Dokumen ini mendefinisikan *Ubiquitous Language* (bahasa domain yang seragam antara bisnis, API, database, dan UI), matriks hak akses lengkap (**Admin** vs **Kasir**), serta diagram relasi entitas (**ERD**) aplikasi **KasirKu**.

---

## 1. Glosarium Domain

| Istilah Domain | Identifikasi Teknis / DB | Definisi & Aturan Bisnis |
|---|---|---|
| **Admin** | `Role.ADMIN` | Peran dengan akses penuh termasuk kelola Kategori, Supplier, User, Pengaturan Toko, Audit Log, Void Transaksi, dan melihat seluruh riwayat transaksi. |
| **Kasir** | `Role.KASIR` | Peran operasional harian: Dashboard, POS, Pembelian Baru & Riwayat Pembelian, Riwayat Transaksi **miliknya sendiri**, Produk (lihat/tambah/edit/soft-delete tercatat di Audit Log), Laporan, dan Profil. |
| **Produk** | `Product` (`products`) | Barang dagangan retail. Memiliki `name`, `categoryId` (opsional), `kodeHarga`, `barcode`, `hargaBeli` (auto-update dari Pembelian), `hargaJual`, `stock`, dan `deletedAt`. |
| **Dual-Code** | `kodeHarga` + `barcode` | Skema dua kode per produk. Resolusi selalu memprioritaskan `barcode` (unik) terlebih dahulu, lalu `kodeHarga` (boleh duplikat). |
| **Kode Harga** | `kodeHarga` (`kode_harga`) | Kode internal toko (opsional, **boleh duplikat**). Dipakai untuk barang curah/non-barcode atau pengelompokan harga. Jika >1 produk cocok saat scan, muncul dropdown pemilih. |
| **Barcode** | `barcode` + `activeBarcode` | Kode unik produk (opsional, **unik di antara produk aktif**). Menggunakan MySQL generated column `active_barcode` agar barcode dari produk yang di-soft-delete dapat dipakai kembali. |
| **Kategori** | `Category` (`categories`) | Pengelompokan produk. **Tidak memiliki tab sidebar**; dikelola Admin melalui modal di halaman Produk atau tombol `+` cepat di form produk. Ditolak hapus jika masih dipakai produk aktif. |
| **Supplier** | `Supplier` (`suppliers`) | Pemasok barang untuk transaksi Pembelian. Bersifat **opsional** saat mencatat Pembelian Baru. Mendukung soft-delete (`deletedAt`). |
| **Harga Beli** | `hargaBeli` (`harga_beli`) | Biaya modal satuan produk dalam Rupiah bulat. Di-prefill pada form Pembelian Baru dan otomatis diperbarui saat Pembelian disimpan (perubahan dicatat di Audit Log). |
| **Harga Jual** | `hargaJual` (`harga_jual`) | Harga jual satuan ke pelanggan dalam Rupiah bulat (tanpa desimal). |
| **Stok Menipis** | `stock <= 10` | Ambang peringatan stok di Dashboard dan filter cepat halaman Produk (`LOW_STOCK_THRESHOLD = 10`). |
| **Transaksi (Penjualan)** | `Transaction` (`transactions`) | Nota penjualan POS dengan nomor **`TRX-YYYYMMDD-0001`** (tanggal WITA). Status: `COMPLETED` atau `VOIDED`. |
| **Item Transaksi** | `TransactionItem` (`transaction_items`) | Snapshot barang pada nota penjualan (`productName`, `productBarcode`, `productKodeHarga`, `unitCost`, `unitPrice`, `qty`, `subtotal`). |
| **Diskon Transaksi** | `discountType`, `discountValue`, `discountAmount` | Potongan harga di level nota penjualan (`NONE`, `NOMINAL`, atau `PERCENT`), dihitung sebelum pajak/PPN. |
| **Pajak / PPN** | `taxEnabled`, `taxRate`, `taxAmount` | Pajak opsional per transaksi (toggle aktif/tidak). Nilai default diatur Admin di Pengaturan Toko. Dihitung dari `(subtotal - discountAmount) * taxRate / 100` dibulatkan ke Rupiah terdekat. |
| **Metode Bayar** | `PaymentMethod` | `TUNAI`, `QRIS`, `TRANSFER`, atau `DEBIT`. Hanya `TUNAI` yang menampilkan tombol bayar cepat (`Uang Pas`, `+10rb`, `+20rb`, `+50rb`, `+100rb`) dan perhitungan kembalian. |
| **Hold Cart** | `HeldCart` (`held_carts`) | Keranjang POS tertunda yang disimpan **shared di database** (semua kasir bisa resume), tanpa batas slot, label opsional, **tidak me-reserve stok**. Divalidasi ulang saat resume & checkout. |
| **Void Transaksi** | `TransactionStatus.VOIDED` | Pembatalan resmi transaksi `COMPLETED` oleh **Admin** dengan alasan wajib. Mengembalikan stok secara atomik, mencatat Audit Log, dan mengecualikan nominal dari KPI/Laporan aktif. |
| **Pembelian (Stok Masuk)** | `Purchase` (`purchases`) | Pencatatan barang masuk dengan nomor **`PB-YYYYMMDD-0001`** (tanggal WITA). Supplier & catatan opsional, boleh stok 0, tanpa Hold Cart & tanpa filter toolbar daftar. Menambah stok & auto-update `hargaBeli`. |
| **Item Pembelian** | `PurchaseItem` (`purchase_items`) | Snapshot barang pada nota pembelian (`productName`, `productBarcode`, `productKodeHarga`, `unitCost`, `qty`, `subtotal`). |
| **Nomor Urut Harian** | `DailySequence` (`daily_sequences`) | Counter atomik per `(type, dateKey)` WITA (`TRX`/`PB` + `YYYYMMDD`) untuk mencegah duplikasi nomor nota saat transaksi konkuren. |
| **Pengaturan Toko** | `StoreSetting` (`store_settings`) | Tabel singleton (`id = 1`) berisi nama toko, alamat, telepon, footer struk 58mm, serta default PPN (aktif/tidak dan tarif %). |
| **Audit Log** | `AuditLog` (`audit_logs`) | Catatan *append-only* atas seluruh aktivitas rawan (login/gagal login/logout, void, soft-delete, perubahan harga, kelola user/role/password, hapus kategori, ubah pengaturan toko). |
| **WITA** | `Asia/Makassar` (UTC+8) | Zona waktu operasional tunggal untuk KPI, grafik 7 hari, preset tanggal, laporan, dan prefix tanggal nomor nota. |
| **ESC/POS 58mm** | `WebSerial` / `WebUSB` + Fallback | Protokol cetak langsung printer thermal 58mm (32 karakter/baris) dengan fallback `window.print()` CSS `@page { size: 58mm auto; margin: 0; }`. |
| **Scanner HID** | `useHidScanner` | Listener keyboard global (`interKeyMs < 50ms`, `>= 3` karakter, diakhiri `Enter`) yang bekerja di luar kolom input dan mengikuti aturan rute halaman aktif. |

---

## 2. Matriks Hak Akses (RBAC)

| Modul / Aksi | Admin | Kasir | Dicatat di Audit Log? |
|---|:---:|:---:|---|
| Login & Logout | ✅ | ✅ | Ya (`AUTH_LOGIN`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`) |
| Profil & Ubah Password sendiri | ✅ | ✅ | Ya (`PASSWORD_CHANGE`) |
| Dashboard (KPI, Grafik 7 Hari, Stok `<= 10`, Transaksi Terakhir) | ✅ (semua) | ✅ (ringkasan toko; transaksi terakhir milik sendiri) | Tidak |
| Universal Quick Search (`Ctrl+K`) | ✅ (Produk, Transaksi semua, Pembelian, Supplier) | ✅ (Produk, Transaksi sendiri, Pembelian; **tanpa Supplier**) | Tidak |
| POS / Transaksi Baru (Checkout, Diskon, PPN, Multi-Bayar) | ✅ | ✅ | Tidak |
| Hold Cart Shared (Simpan, Lihat, Resume, Hapus slot) | ✅ | ✅ | Tidak |
| Riwayat Transaksi & Detail / Cetak Ulang 58mm | ✅ (semua kasir) | ✅ (**hanya milik sendiri**) | Tidak |
| **Void Transaksi** | ✅ | ❌ (403) | Ya (`TRANSACTION_VOID`) |
| Pembelian Baru (Stok Masuk) | ✅ | ✅ | Hanya jika `harga_beli` berubah (`PRODUCT_PRICE_CHANGE`) |
| Riwayat Pembelian & Detail / Cetak Ulang 58mm | ✅ | ✅ | Tidak |
| Produk — Lihat Daftar, Cari & Scan | ✅ | ✅ | Tidak |
| Produk — Tambah & Edit | ✅ | ✅ | Jika harga berubah (`PRODUCT_PRICE_CHANGE`) |
| Produk — **Soft-Delete** | ✅ | ✅ | Ya (`PRODUCT_SOFT_DELETE`) |
| Kategori — CRUD Modal & Tombol `+` Cepat | ✅ | ❌ (403) | Ya saat hapus (`CATEGORY_DELETE`) |
| Supplier — CRUD & Soft-Delete | ✅ | ❌ (403) | Ya saat soft-delete (`SUPPLIER_SOFT_DELETE`) |
| User — CRUD, Role, Aktif/Nonaktif, Reset Password, Soft-Delete | ✅ | ❌ (403) | Ya (`USER_CREATE`, `USER_UPDATE_ROLE_STATUS`, `USER_RESET_PASSWORD`, `USER_SOFT_DELETE`) |
| Laporan Penjualan & Pembelian + Export `.xlsx` / `.pdf` | ✅ | ✅ | Tidak |
| Pengaturan Toko (Identitas, Footer Struk, Default PPN) | ✅ (baca & ubah) | 👁️ (baca info struk/PPN saja; ubah 403) | Ya saat ubah (`STORE_SETTINGS_UPDATE`) |
| Halaman Audit Log | ✅ | ❌ (403) | Tidak |

---

## 3. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS {
        int id PK
        string username UK
        string name
        string passwordHash
        enum role "ADMIN | KASIR"
        boolean isActive
        int tokenVersion
        datetime deletedAt
        datetime createdAt
        datetime updatedAt
    }

    CATEGORIES {
        int id PK
        string name UK
        datetime createdAt
        datetime updatedAt
    }

    SUPPLIERS {
        int id PK
        string name
        string phone
        text address
        text notes
        datetime deletedAt
        datetime createdAt
        datetime updatedAt
    }

    PRODUCTS {
        int id PK
        int categoryId FK "nullable"
        string name
        string kodeHarga "nullable, indexed"
        string barcode "nullable"
        string activeBarcode "generated stored UK"
        int hargaBeli "Rupiah bulat"
        int hargaJual "Rupiah bulat"
        int stock
        datetime deletedAt
        datetime createdAt
        datetime updatedAt
    }

    TRANSACTIONS {
        int id PK
        string invoiceNumber UK "TRX-YYYYMMDD-0001"
        int cashierId FK
        enum status "COMPLETED | VOIDED"
        int subtotal
        enum discountType "NONE | NOMINAL | PERCENT"
        int discountValue
        int discountAmount
        boolean taxEnabled
        int taxRate
        int taxAmount
        int grandTotal
        enum paymentMethod "TUNAI | QRIS | TRANSFER | DEBIT"
        string paymentRef "nullable"
        int paidAmount
        int changeAmount
        text voidReason "nullable"
        int voidedByUserId FK "nullable"
        datetime voidedAt "nullable"
        datetime createdAt
    }

    TRANSACTION_ITEMS {
        int id PK
        int transactionId FK
        int productId FK
        string productName
        string productBarcode "nullable"
        string productKodeHarga "nullable"
        int unitCost
        int unitPrice
        int qty
        int subtotal
    }

    PURCHASES {
        int id PK
        string purchaseNumber UK "PB-YYYYMMDD-0001"
        int supplierId FK "nullable"
        int createdByUserId FK
        text notes "nullable"
        int totalAmount
        datetime createdAt
    }

    PURCHASE_ITEMS {
        int id PK
        int purchaseId FK
        int productId FK
        string productName
        string productBarcode "nullable"
        string productKodeHarga "nullable"
        int unitCost
        int qty
        int subtotal
    }

    HELD_CARTS {
        int id PK
        string label "nullable"
        int createdByUserId FK
        enum discountType "NONE | NOMINAL | PERCENT"
        int discountValue
        boolean taxEnabled
        int taxRate
        datetime createdAt
        datetime updatedAt
    }

    HELD_CART_ITEMS {
        int id PK
        int heldCartId FK
        int productId FK
        int qty
        int snapshotPrice
    }

    STORE_SETTINGS {
        int id PK "singleton = 1"
        string storeName
        text storeAddress "nullable"
        string storePhone "nullable"
        text receiptFooter "nullable"
        boolean defaultTaxEnabled
        int defaultTaxRate
        int updatedByUserId FK "nullable"
        datetime updatedAt
    }

    AUDIT_LOGS {
        int id PK
        int actorUserId FK "nullable"
        string actorUsername
        string action
        string entityType
        string entityId "nullable"
        json metadata "nullable"
        string ipAddress "nullable"
        string userAgent "nullable"
        datetime createdAt
    }

    DAILY_SEQUENCES {
        enum type PK "TRX | PB"
        string dateKey PK "YYYYMMDD WITA"
        int lastValue
    }

    CATEGORIES ||--o{ PRODUCTS : "mengelompokkan"
    SUPPLIERS ||--o{ PURCHASES : "memasok"
    USERS ||--o{ TRANSACTIONS : "melayani"
    USERS ||--o{ TRANSACTIONS : "mem-void"
    USERS ||--o{ PURCHASES : "mencatat"
    USERS ||--o{ HELD_CARTS : "membuat"
    USERS ||--o{ AUDIT_LOGS : "pelaku"
    USERS ||--o{ STORE_SETTINGS : "memperbarui"
    TRANSACTIONS ||--|{ TRANSACTION_ITEMS : "memiliki"
    PRODUCTS ||--o{ TRANSACTION_ITEMS : "terjual_di"
    PURCHASES ||--|{ PURCHASE_ITEMS : "memiliki"
    PRODUCTS ||--o{ PURCHASE_ITEMS : "dibeli_di"
    HELD_CARTS ||--|{ HELD_CART_ITEMS : "memuat"
    PRODUCTS ||--o{ HELD_CART_ITEMS : "tertunda_di"
```
