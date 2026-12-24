# ADR-002: Autentikasi, RBAC & Audit Log Aktivitas Rawan

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

Aplikasi dipakai oleh dua peran (**Admin** dan **Kasir**) di lingkungan toko retail. Harus ada pemisahan akses yang jelas namun tetap mendukung kebutuhan operasional harian Kasir (termasuk tambah/edit/soft-delete produk, pembelian stok masuk, dan laporan), sekaligus menjaga akuntabilitas penuh atas aktivitas sensitif.

## Keputusan

### 1. Autentikasi
- Login menggunakan **`username` + password** (hash `argon2` atau `bcrypt`).
- **Tidak ada registrasi publik**; hanya Admin yang dapat membuat akun baru.
- Sesi menggunakan **HttpOnly Cookie** (`SameSite=Lax`, `Secure` di production, `Path=/`) berisi token JWT yang ditandatangani (atau opaque session token terverifikasi di DB agar bisa di-revoke segera saat logout/nonaktif/ubah password).
- Direkomendasikan menyimpan kolom `tokenVersion` pada tabel `users` yang di-increment saat ubah password, reset password, ubah role/status nonaktif, atau soft-delete, sehingga sesi lama langsung tidak berlaku.
- Halaman **Profil & Ubah Password** tersedia untuk semua pengguna terautentikasi.

### 2. Matriks Peran (RBAC)
- **Admin:** Akses penuh ke seluruh fitur: Dashboard, POS/Transaksi Baru, Pembelian Baru, Riwayat Pembelian, Riwayat Transaksi **semua kasir**, Produk (view/create/edit/soft-delete), **Kategori CRUD modal + tombol `+` cepat di form produk**, Supplier CRUD, User CRUD, Laporan, Pengaturan Toko, Audit Log, dan **Void Transaksi**.
- **Kasir:** Akses operasional harian:
  - Dashboard
  - POS / Transaksi Baru (termasuk Hold Cart shared)
  - Pembelian Baru & Riwayat Pembelian
  - Riwayat Transaksi (**hanya transaksi miliknya sendiri**; difilter tegas di backend menggunakan `cashierId = req.user.id`)
  - Produk (view, tambah, edit, dan **soft-delete** — wajib tercatat di Audit Log)
  - Laporan (penjualan & pembelian, export `.xlsx`/`.pdf` — mengikuti kebijakan akses halaman Laporan)
  - Profil & Ubah Password
  - **Ditolak (HTTP 403):** CRUD Kategori (modal & tombol `+`), CRUD Supplier, CRUD User, Pengaturan Toko, Audit Log, dan Void Transaksi.
- **Catatan Navigasi:** Tidak ada tab **Kategori** di sidebar untuk role mana pun.

### 3. Audit Log Aktivitas Rawan
- Disimpan di tabel `audit_logs` yang bersifat *append-only* (tidak dapat diubah/dihapus lewat UI).
- Disediakan halaman **Audit Log khusus Admin** dengan filter actor/user, jenis aksi, entitas, rentang tanggal WITA, pencarian, sort, dan pagination.
- Daftar event wajib tercatat:
  - `AUTH_LOGIN`
  - `AUTH_LOGIN_FAILED`
  - `AUTH_LOGOUT`
  - `TRANSACTION_VOID`
  - `PRODUCT_SOFT_DELETE`
  - `PRODUCT_PRICE_CHANGE` (dari edit produk maupun auto-update `harga_beli` via Pembelian)
  - `CATEGORY_DELETE`
  - `SUPPLIER_SOFT_DELETE`
  - `USER_CREATE`
  - `USER_UPDATE_ROLE_STATUS`
  - `USER_RESET_PASSWORD`
  - `USER_SOFT_DELETE`
  - `PASSWORD_CHANGE`
  - `STORE_SETTINGS_UPDATE`
- Setiap log menyimpan `actorUserId` (nullable untuk `AUTH_LOGIN_FAILED` dengan username tak dikenal), `actorUsername`, `action`, `entityType`, `entityId`, `metadata` (JSON ringkas berisi `before`/`after` relevan tanpa pernah menyimpan password/hash/token), `ipAddress`, `userAgent`, dan `createdAt`.

## Konsekuensi

### Positif
- Risiko pencurian token via XSS ditekan berkat HttpOnly Cookie.
- Izin soft-delete produk bagi Kasir tetap aman secara operasional karena seluruh jejaknya terekam di Audit Log.
- Penegakan filter `cashierId` di sisi server mencegah Kasir melihat transaksi kasir lain meski memanipulasi URL/query param.

### Negatif / Trade-off
- Menambah beban tulis ringan untuk setiap aksi rawan dan login gagal; dimitigasi dengan index pada `createdAt`, `action`, dan `actorUserId`.
- Pada endpoint login perlu proteksi *rate limiting* dasar agar `AUTH_LOGIN_FAILED` tidak membanjiri tabel audit.

## Alternatif yang Ditolak

- **Bearer JWT di `localStorage`:** Rentan terhadap XSS dibanding HttpOnly Cookie.
- **Login berbasis email:** Pengguna memilih login menggunakan `username`.
- **Audit Log tanpa UI (hanya cek DB):** Pengguna meminta halaman Audit Log khusus Admin.
