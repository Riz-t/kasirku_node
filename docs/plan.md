# Master Implementation Plan — KasirKu (POS Web Retail)

> **Status Dokumen:** Siap direview (belum ada scaffolding kode atau instalasi paket sebelum disetujui).
> **Acuan Terkait:** [Indeks ADR](./adr/README.md) · [Glosarium, RBAC & ERD](./glossary.md) · [Design System MASTER.md](../design-system/kasirku/MASTER.md)

---

## 1. Ringkasan Eksekutif & Cakupan Sistem

**KasirKu** adalah aplikasi Point of Sale (POS) web untuk toko retail berbasis **pnpm monorepo TypeScript** (**Express.js API + Prisma ORM + MySQL Laragon** dan **React Vite SPA + Tailwind CSS + shadcn/ui + Phosphor Icons**). Seluruh keputusan teknis dan bisnis dikunci dari hasil wawancara *grill-with-docs* tanpa asumsi tersembunyi:

- **Auth & RBAC:** Login `username` + HttpOnly Cookie (tanpa registrasi publik), role `ADMIN` & `KASIR` (termasuk Kasir boleh tambah/edit/soft-delete produk tercatat di Audit Log, akses Pembelian, akses Laporan, dan hanya melihat Riwayat Transaksi miliknya sendiri), Profil & Ubah Password, serta halaman **Audit Log khusus Admin**.
- **Dual-Code Produk & Stok Atomik:** `kode_harga` (opsional, boleh duplikat) dan `barcode` (opsional, unik aktif via generated column MySQL), `harga_beli` auto-update dari Pembelian, `harga_jual`, soft-delete, serta transaksi stok atomik.
- **POS & Hold Cart:** Disambiguasi dual-code, validasi stok, **Hold Cart shared DB** tanpa batas slot, **Diskon per transaksi** (`NONE`/`NOMINAL`/`PERCENT`), **PPN opsional**, **multi-metode bayar** (`TUNAI`, `QRIS`, `TRANSFER`, `DEBIT`), tombol bayar cepat **`Uang Pas` / `+10rb` / `+20rb` / `+50rb` / `+100rb`**, Void Admin, dan penomoran **`TRX-YYYYMMDD-0001`** (WITA).
- **Pembelian Baru:** Supplier & catatan opsional, termasuk produk stok 0, edit `harga_beli` & qty, auto-update `product.harga_beli`, **tanpa Hold Cart dan tanpa filter toolbar daftar**, penomoran **`PB-YYYYMMDD-0001`** (WITA).
- **Printing & Pengaturan Toko:** **WebSerial / WebUSB ESC/POS 58mm** + fallback **`window.print()`**, modal preview 58mm, dan tabel singleton `store_settings` di DB.
- **Scanner Ganda:** Kamera **`@zxing/browser`** (deteksi semua kamera incl. virtual/eksternal, live switcher, mode persisten di POS dengan cooldown 1200ms/flash/beep/toast, auto-close di form lain) + HID Keyboard global (`<50ms` inter-key, `>=3` char, `Enter`) dengan routing konteks.
- **Operasional & Laporan:** Universal Quick Search `Ctrl+K`, tabel interaktif tanpa reload (debounce 500ms, dropdown, filter, sort, pagination, sync URL), zona waktu **WITA (`Asia/Makassar`)**, export **`.xlsx` (ExcelJS)** dan **`.pdf` (PDFKit)**.
- **UI/UX & E2E:** Light Mode Only (`ui-ux-pro-max`, Neutral Slate & Emerald `#059669`, `Fira Sans` + `Fira Code tabular-nums`), dan pengujian otomatis **Playwright E2E**.

---

## 2. Struktur Monorepo Target

```text
kasirku_node/
├── package.json                  # Scripts root: dev, build, lint, test:e2e, db:migrate, db:seed
├── pnpm-workspace.yaml           # apps/*, packages/*
├── tsconfig.base.json
├── .env.example
├── docs/
│   ├── adr/                      # ADR-001 s.d. ADR-009 + README.md
│   ├── glossary.md               # Glosarium, Matriks RBAC, ERD
│   └── plan.md                   # Dokumen ini
├── design-system/
│   └── kasirku/
│       ├── MASTER.md
│       └── pages/
│           ├── pos.md
│           ├── dashboard.md
│           ├── products.md
│           └── receipt-58mm.md
├── packages/
│   └── shared/                   # Tipe TS, Zod schemas, WITA date helper, Rupiah formatter, RBAC & Audit constants
│       ├── package.json
│       └── src/
│           ├── constants/        # roles, auditActions, paymentMethods, thresholds
│           ├── schemas/          # auth, product, category, supplier, transaction, purchase, holdCart, settings, report
│           ├── utils/            # currency.ts, witaDate.ts, pricing.ts, escposLayout.ts
│           └── index.ts
├── apps/
│   ├── api/                      # Express.js + TypeScript + Prisma + MySQL
│   │   ├── package.json
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/       # Termasuk custom SQL generated column active_barcode
│   │   │   └── seed.ts           # Seed Admin default, Kasir sample, store_settings, kategori & produk demo
│   │   └── src/
│   │       ├── config/           # env.ts, prisma.ts
│   │       ├── middleware/       # auth.ts, rbac.ts, validate.ts, errorHandler.ts, rateLimit.ts
│   │       ├── services/         # auditLog.ts, sequence.ts, pricing.ts, exportXlsx.ts, exportPdf.ts
│   │       ├── modules/          # auth, profile, users, settings, categories, suppliers, products,
│   │       │                     # transactions, heldCarts, purchases, dashboard, reports, search, auditLogs
│   │       ├── app.ts
│   │       └── server.ts
│   └── web/                      # React + Vite + Tailwind CSS + shadcn/ui + Phosphor Icons
│       ├── package.json
│       ├── index.html
│       └── src/
│           ├── lib/              # api.ts, queryClient.ts, escposPrinter.ts, cameraAudio.ts, cn.ts
│           ├── hooks/            # useAuth.tsx, useHidScanner.ts, useDebounce.ts, useUrlTableState.ts
│           ├── components/
│           │   ├── ui/           # shadcn/ui components
│           │   ├── layout/       # AppShell, Sidebar, Navbar, GlobalQuickSearch (Ctrl+K)
│           │   ├── shared/       # NumericInput, ProductCodePill, DataTable, DateRangePresets, ConfirmDialog
│           │   ├── scanner/      # CameraScannerModal, HidScannerProvider
│           │   └── receipt/      # Receipt58mmPreview, PrintControls, PrinterManagerModal
│           ├── pages/            # Login, Dashboard, Pos, PurchasesNew, PurchasesHistory, PurchaseDetail,
│           │                     # TransactionsHistory, TransactionDetail, Products, Suppliers, Users,
│           │                     # Reports, Settings, AuditLogs, Profile
│           ├── App.tsx
│           ├── main.tsx
│           └── index.css
└── e2e/                          # Playwright E2E test suites
    ├── playwright.config.ts
    ├── fixtures/                 # auth helpers, db reset/seed, fake HID scan helper
    └── tests/
```

---

## 3. Rancangan Skema Database (MySQL / Prisma)

| Tabel / Model | Kolom Kunci & Tipe | Index / Constraint & Catatan |
|---|---|---|
| `users` (`User`) | `id` (PK), `username` (UK), `name`, `passwordHash`, `role` (`ADMIN`\|`KASIR`), `isActive` (bool, default true), `tokenVersion` (int, default 0), `deletedAt`, `createdAt`, `updatedAt` | `@@index([role, isActive, deletedAt])`. `tokenVersion++` otomatis mencabut sesi aktif. |
| `categories` (`Category`) | `id` (PK), `name` (UK), `createdAt`, `updatedAt` | Hapus ditolak (409) bila masih dirujuk produk aktif (`deletedAt IS NULL`). |
| `suppliers` (`Supplier`) | `id` (PK), `name`, `phone?`, `address?`, `notes?`, `deletedAt`, `createdAt`, `updatedAt` | `@@index([name, deletedAt])`. Soft-delete saja bila sudah terelasi pembelian. |
| `products` (`Product`) | `id` (PK), `categoryId?` (FK), `name`, `kodeHarga?` (`VARCHAR(64)`), `barcode?` (`VARCHAR(100)`), `hargaBeli` (INT UNSIGNED), `hargaJual` (INT UNSIGNED), `stock` (INT, default 0), `deletedAt`, `createdAt`, `updatedAt` | `@@index([kodeHarga, deletedAt])`, `@@index([name, deletedAt])`, `@@index([stock, deletedAt])`. **Custom SQL migration:** `active_barcode VARCHAR(100) GENERATED ALWAYS AS (IF(deleted_at IS NULL, barcode, NULL)) STORED, UNIQUE KEY products_active_barcode_key (active_barcode)`. |
| `transactions` (`Transaction`) | `id` (PK), `invoiceNumber` (UK), `cashierId` (FK), `status` (`COMPLETED`\|`VOIDED`), `subtotal`, `discountType` (`NONE`\|`NOMINAL`\|`PERCENT`), `discountValue`, `discountAmount`, `taxEnabled` (bool), `taxRate` (int), `taxAmount`, `grandTotal`, `paymentMethod` (`TUNAI`\|`QRIS`\|`TRANSFER`\|`DEBIT`), `paymentRef?`, `paidAmount`, `changeAmount`, `voidReason?`, `voidedByUserId?` (FK), `voidedAt?`, `createdAt` | `@@index([createdAt, status])`, `@@index([cashierId, createdAt])`. |
| `transaction_items` (`TransactionItem`) | `id` (PK), `transactionId` (FK), `productId` (FK), `productName`, `productBarcode?`, `productKodeHarga?`, `unitCost`, `unitPrice`, `qty`, `subtotal` | Snapshot permanen saat checkout. |
| `purchases` (`Purchase`) | `id` (PK), `purchaseNumber` (UK), `supplierId?` (FK), `createdByUserId` (FK), `notes?`, `totalAmount`, `createdAt` | `@@index([createdAt])`, `@@index([supplierId])`. |
| `purchase_items` (`PurchaseItem`) | `id` (PK), `purchaseId` (FK), `productId` (FK), `productName`, `productBarcode?`, `productKodeHarga?`, `unitCost`, `qty`, `subtotal` | Snapshot permanen saat pembelian disimpan. |
| `held_carts` (`HeldCart`) | `id` (PK), `label?`, `createdByUserId` (FK), `discountType`, `discountValue`, `taxEnabled`, `taxRate`, `createdAt`, `updatedAt` | Shared antar semua kasir; tidak me-reserve stok. |
| `held_cart_items` (`HeldCartItem`) | `id` (PK), `heldCartId` (FK `onDelete: Cascade`), `productId` (FK), `qty`, `snapshotPrice` | Divalidasi ulang terhadap stok & harga aktif saat resume. |
| `store_settings` (`StoreSetting`) | `id` (PK = `1`), `storeName`, `storeAddress?`, `storePhone?`, `receiptFooter?`, `defaultTaxEnabled` (bool), `defaultTaxRate` (int), `updatedByUserId?`, `updatedAt` | Singleton row (`id = 1`), diisi saat `seed.ts`. |
| `audit_logs` (`AuditLog`) | `id` (PK), `actorUserId?` (FK), `actorUsername`, `action`, `entityType`, `entityId?`, `metadata` (JSON), `ipAddress?`, `userAgent?`, `createdAt` | `@@index([createdAt])`, `@@index([action, createdAt])`, `@@index([actorUserId, createdAt])`. Append-only. |
| `daily_sequences` (`DailySequence`) | `type` (`TRX`\|`PB`), `dateKey` (`VARCHAR(8)` WITA `YYYYMMDD`), `lastValue` (int) | Composite PK `(type, dateKey)`. Atomic `INSERT ... ON DUPLICATE KEY UPDATE last_value = LAST_INSERT_ID(last_value + 1)` atau `upsert` di dalam `prisma.$transaction`. |

---

## 4. Katalog REST API (`/api/v1`)

Seluruh endpoint selain `/auth/login` dan `/health` wajib terautentikasi via HttpOnly Cookie.

| Modul | Method & Path | Role | Keterangan & Audit Event |
|---|---|---|---|
| **Health** | `GET /health` | Public | Status API & koneksi DB |
| **Auth** | `POST /auth/login` | Public (rate-limited) | Validasi `username` + password, set HttpOnly cookie. Audit: `AUTH_LOGIN` / `AUTH_LOGIN_FAILED` |
| | `POST /auth/logout` | Auth | Clear cookie. Audit: `AUTH_LOGOUT` |
| | `GET /auth/me` | Auth | Profil user aktif + role |
| **Profile** | `PATCH /profile` | Auth | Ubah nama tampilan sendiri |
| | `POST /profile/change-password` | Auth | Verifikasi password lama, increment `tokenVersion`, re-issue cookie. Audit: `PASSWORD_CHANGE` |
| **Users** | `GET /users`, `POST /users`, `PATCH /users/:id`, `POST /users/:id/reset-password`, `DELETE /users/:id` | **ADMIN** | CRUD, ubah role/status aktif, reset password, soft-delete. Audit: `USER_CREATE`, `USER_UPDATE_ROLE_STATUS`, `USER_RESET_PASSWORD`, `USER_SOFT_DELETE` |
| **Settings** | `GET /settings/public` | Auth | Identitas toko, footer struk, default PPN (untuk POS & print) |
| | `GET /settings`, `PATCH /settings` | **ADMIN** | Kelola `store_settings`. Audit: `STORE_SETTINGS_UPDATE` |
| **Categories** | `GET /categories` | Auth | Daftar kategori + jumlah produk aktif |
| | `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` | **ADMIN** | Tolak hapus (409) bila dipakai produk aktif. Audit: `CATEGORY_DELETE` |
| **Suppliers** | `GET /suppliers` | **ADMIN** (atau dropdown minimal di Pembelian Baru: `GET /suppliers/options` untuk Auth!) | **Catatan penting:** `GET /suppliers/options` (hanya `id` & `name`) terbuka bagi `KASIR` agar dropdown opsional di Pembelian Baru berfungsi, sedangkan CRUD penuh & daftar detail `/suppliers` khusus `ADMIN`. Audit: `SUPPLIER_SOFT_DELETE` |
| | `POST /suppliers`, `PATCH /suppliers/:id`, `DELETE /suppliers/:id` | **ADMIN** | CRUD & soft-delete supplier |
| **Products** | `GET /products` | Auth | Filter (`search`, `categoryId`, `stockStatus`, `hasBarcode`), sort, pagination |
| | `GET /products/lookup?code=...&includeZeroStock=true` | Auth | Resolusi dual-code (`barcode` exact → `kodeHarga` exact; mengembalikan `matchType: 'BARCODE' \| 'KODE_HARGA_SINGLE' \| 'KODE_HARGA_MULTIPLE' \| 'NONE'` & array produk) |
| | `GET /products/:id` | Auth | Detail produk aktif |
| | `POST /products`, `PATCH /products/:id` | Auth (`ADMIN` & `KASIR`) | Validasi `active_barcode` (409 jika duplikat). Audit: `PRODUCT_PRICE_CHANGE` jika harga berubah |
| | `DELETE /products/:id` | Auth (`ADMIN` & `KASIR`) | Soft-delete (`deletedAt`). Audit: `PRODUCT_SOFT_DELETE` |
| **Hold Carts** | `GET /held-carts`, `POST /held-carts`, `POST /held-carts/:id/resume`, `DELETE /held-carts/:id` | Auth | Shared DB; `resume` memvalidasi ulang stok/harga/status aktif dan menghapus slot saat sukses |
| **Transactions** | `GET /transactions` | Auth | Filter tanggal WITA, status, search, sort, pagination (**`KASIR` dipaksa `cashierId = req.user.id`**) |
| | `GET /transactions/:id` | Auth | Detail + data struk 58mm (**`KASIR` 403 jika bukan miliknya**) |
| | `POST /transactions` | Auth | Checkout atomik: hitung ulang harga/diskon/PPN server-side, `TRX-YYYYMMDD-0001`, atomic decrement stok `gte: qty` |
| | `POST /transactions/:id/void` | **ADMIN** | Alasan wajib, kondisional `COMPLETED -> VOIDED`, restore stok atomik. Audit: `TRANSACTION_VOID` |
| **Purchases** | `GET /purchases`, `GET /purchases/:id`, `POST /purchases` | Auth | Riwayat filter WITA, detail nota 58mm, simpan atomik `PB-YYYYMMDD-0001`, increment stok, auto-update `hargaBeli`. Audit: `PRODUCT_PRICE_CHANGE` bila `hargaBeli` berubah |
| **Dashboard** | `GET /dashboard/summary` | Auth | 4 KPI WITA, 7-day sales buckets, produk stok `<= 10`, 10 transaksi terakhir (RBAC-aware) |
| **Reports** | `GET /reports/sales`, `GET /reports/purchases` | Auth | Rekap & detail rentang tanggal WITA (`COMPLETED` vs `VOIDED` terpisah) |
| | `GET /reports/sales/export.xlsx`, `GET /reports/purchases/export.xlsx` | Auth | Stream file `.xlsx` (ExcelJS) |
| | `GET /reports/sales/export.pdf`, `GET /reports/purchases/export.pdf` | Auth | Stream file `.pdf` (PDFKit) |
| **Search** | `GET /search?q=...` | Auth | Universal Quick Search terkelompok (`products`, `transactions`, `purchases`, `suppliers` — RBAC-aware: Kasir hanya transaksi sendiri & tanpa supplier) |
| **Audit Logs** | `GET /audit-logs` | **ADMIN** | Filter `actorUserId`, `action`, `entityType`, tanggal WITA, search, sort, pagination |

---

## 5. Peta Route Frontend & Struktur Sidebar

| Route | Halaman | Sidebar Group | Admin | Kasir |
|---|---|---|:---:|:---:|
| `/login` | Login (`username` + password) | — | Public | Public |
| `/` | Dashboard | Operasional | ✅ | ✅ |
| `/pos` | Kasir / Transaksi Baru | Operasional | ✅ | ✅ |
| `/purchases/new` | Pembelian Baru (tanpa Hold Cart & filter toolbar) | Operasional | ✅ | ✅ |
| `/products` | Produk (+ Modal Kelola Kategori khusus Admin) | Operasional | ✅ | ✅ |
| `/transactions` & `/transactions/:id` | Riwayat & Detail Transaksi | Operasional | ✅ (semua) | ✅ (milik sendiri) |
| `/purchases` & `/purchases/:id` | Riwayat & Detail Pembelian | Operasional | ✅ | ✅ |
| `/reports` | Laporan Penjualan & Pembelian | Operasional | ✅ | ✅ |
| `/suppliers` | Kelola Supplier | Administrasi | ✅ | ❌ (redirect/403) |
| `/users` | Kelola Pengguna | Administrasi | ✅ | ❌ |
| `/settings` | Pengaturan Toko & Printer | Administrasi | ✅ | ❌ |
| `/audit-logs` | Audit Log Aktivitas Rawan | Administrasi | ✅ | ❌ |
| `/profile` | Profil & Ubah Password | Footer Sidebar | ✅ | ✅ |

> **Penegasan:** Tidak ada tab/menu **Kategori** di sidebar.

---

## 6. Arsitektur Scanner (Kamera & HID) dan Printer 58mm

### 6.1 Scanner Kamera (`CameraScannerModal`)
- Library: **`@zxing/browser`** (`BrowserMultiFormatReader`), mendukung EAN-13, EAN-8, UPC-A/E, Code 128, Code 39, QR Code.
- Deteksi semua kamera `videoinput` via `enumerateDevices()` setelah `getUserMedia` aktif; dropdown ganti kamera *live* + simpan `deviceId` terakhir di `localStorage`.
- Prop `mode`:
  - `'continuous'` (POS): tetap terbuka, cooldown anti-duplikat per kode `1200ms`, flash visual `150ms`, beep Web Audio API, toast hasil, counter sesi.
  - `'single'` (Form Produk & Pembelian): otomatis menutup modal saat satu kode terbaca.

### 6.2 Scanner Fisik (`useHidScanner`)
- Listener `keydown` capture global dengan `HID_MAX_INTER_KEY_MS = 50`, `HID_MIN_LENGTH = 3`, terminator `Enter`.
- State handler berbasis konteks rute (`HidScannerContext`):
  - Jika modal Form Produk aktif → daftarkan handler sementara: isi field `barcode` **tanpa auto-submit**.
  - Jika halaman `/pos` atau `/purchases/new` aktif → panggil `/products/lookup` (dengan `includeZeroStock=true` di Pembelian) lalu tambah ke keranjang atau buka dropdown `kode_harga`.
  - Di halaman lain → panggil `/products/lookup`:
    - `1` produk cocok → `navigate('/products?edit=' + id)`
    - `>1` produk cocok → `navigate('/products?search=' + encodeURIComponent(code))`
    - `0` produk cocok → toast warning.

### 6.3 Printer Thermal 58mm (`escposPrinter.ts`)
- Pembangun command buffer 32 karakter/baris (reused dari `packages/shared/src/utils/escposLayout.ts` sehingga paritas preview modal, `window.print()`, dan byte ESC/POS 100% identik).
- Mendukung WebSerial (`navigator.serial.requestPort`) dan WebUSB (`navigator.usb.requestDevice`) dengan fallback otomatis ke `window.print()` bila tidak tersedia/gagal/dibatalkan.

---

## 7. Roadmap Implementasi Bertahap (Fase 1–8)

| Fase | Cakupan Utama | Definition of Done (DoD) |
|---|---|---|
| **Fase 1: Monorepo & Fondasi** | Setup pnpm workspace, `tsconfig.base.json`, `packages/shared` (types, Zod, WITA, Rupiah, pricing, escposLayout), `apps/api` skeleton, `apps/web` skeleton (Tailwind + `Fira Sans`/`Fira Code` + shadcn/ui + Phosphor Icons + CSS tokens dari `MASTER.md`). | `pnpm build` & typecheck semua workspace hijau; `/api/v1/health` mengembalikan `200`. |
| **Fase 2: Database, Auth, RBAC & Audit Log** | Skema Prisma + migrasi SQL custom `active_barcode`, `seed.ts` (Admin, Kasir, `store_settings`, sampel produk/kategori/supplier), Auth HttpOnly Cookie + `tokenVersion`, middleware RBAC, service Audit Log, API Users, Profile, Settings, dan Audit Logs. | Login/logout/cookie/RBAC/audit log terverifikasi lewat test API; barcode bisa dipakai ulang setelah soft-delete. |
| **Fase 3: Master Data & Tabel Interaktif** | API & UI Produk, Kategori (modal Admin + tombol `+` cepat), Supplier, `DataTable` reusable (debounce 500ms, dropdown, filter, sort, pagination, sync URL), Universal Quick Search `Ctrl+K`, `ProductCodePill`, `NumericInput`. | Tidak ada tab Kategori di sidebar; URL sync bertahan setelah refresh; `Ctrl+K` keyboard nav & RBAC akurat. |
| **Fase 4: POS, Hold Cart, Pembayaran & Void** | API & UI `/pos`, Hold Cart shared DB, diskon/PPN server-authoritative, multi-metode bayar + tombol bayar cepat (`Uang Pas`, `+10rb/+20rb/+50rb/+100rb`), checkout atomik `TRX-YYYYMMDD-0001`, Riwayat & Detail Transaksi (Kasir own-only), Void Admin. | Uji race condition stok tidak pernah minus; Void mengembalikan stok & tercatat di Audit Log; Hold Cart bisa di-resume antar user. |
| **Fase 5: Pembelian Baru & Riwayat** | API & UI `/purchases/new` (supplier opsional, stok 0, edit `harga_beli`, auto-update `product.harga_beli`, **tanpa Hold Cart & tanpa filter toolbar**), `/purchases` & `/purchases/:id` (`PB-YYYYMMDD-0001`). | Stok bertambah atomik; perubahan `harga_beli` otomatis terupdate & tercatat `PRODUCT_PRICE_CHANGE`. |
| **Fase 6: Hardware (Scanner & Printer 58mm)** | `CameraScannerModal` (`@zxing/browser`, semua kamera + live switch, mode POS persisten vs single), `useHidScanner` global lintas konteks, `escposPrinter.ts` (WebSerial/WebUSB + fallback `window.print()`), `Receipt58mmPreview`, halaman `/settings`. | Preview 58mm & print CSS rapi di 32 karakter/baris; HID & kamera teruji sesuai spesifikasi tiap halaman. |
| **Fase 7: Dashboard, Laporan & Export** | API & UI Dashboard (4 KPI WITA, Recharts 7-day + fallback tabel, stok `<= 10`, transaksi terakhir), halaman `/reports` (rekap WITA, `VOIDED` terpisah), export `.xlsx` (ExcelJS), export `.pdf` (PDFKit), print view. | Total laporan cocok dengan DB WITA; file `.xlsx` dan `.pdf` valid & bisa dibuka tanpa error. |
| **Fase 8: Playwright E2E & Polish Akhir** | Setup database test terisolasi, tulis & jalankan seluruh suite E2E Playwright (9 kelompok skenario), audit aksesibilitas & responsif (`375px`, `768px`, `1024px`, `1440px`), build produksi penuh. | 100% test E2E hijau, nol console error, checklist `MASTER.md` terpenuhi. |

---

## 8. Matriks Pengujian E2E Otomatis (Playwright)

1. **Auth & RBAC:** Redirect guest ke `/login`, login/logout Admin & Kasir, gagal login tercatat di Audit Log, Kasir ditolak akses `/users`, `/suppliers`, `/settings`, `/audit-logs`, tombol Void & CRUD Kategori tidak muncul/403, Kasir hanya melihat transaksinya sendiri, Kasir berhasil soft-delete produk dan tercatat di Audit Log.
2. **Produk & Kategori:** CRUD Kategori lewat modal + tombol `+` cepat di form produk, buat produk dual-code, validasi tolak barcode duplikat aktif (409), soft-delete produk lalu buat produk baru dengan barcode sama (sukses via `active_barcode`), tolak hapus kategori yang masih punya produk aktif.
3. **POS Core Flow:** Scan `barcode` (auto-add), scan `kode_harga` duplikat (muncul dropdown pilih), validasi melebihi stok, diskon `NOMINAL` & `PERCENT`, toggle PPN, bayar `TUNAI` memakai **`Uang Pas` / `+10rb` / `+20rb` / `+50rb` / `+100rb`** & cek kembalian, bayar `QRIS`/`TRANSFER`/`DEBIT`, pengurangan stok atomik, modal preview struk 58mm.
4. **Shared Hold Cart:** Kasir A menahan 2 slot dengan label berbeda → logout → Kasir B melihat & me-resume slot → validasi peringatan bila stok berubah saat menunggu → checkout menghapus slot.
5. **Admin Void:** Admin mem-void transaksi dengan alasan wajib → badge berubah `VOIDED`, stok produk kembali tepat, Audit Log mencatat `TRANSACTION_VOID`, KPI Dashboard & Laporan aktif tidak lagi menghitung nominal void tersebut.
6. **Pembelian Baru:** Verifikasi tidak ada tombol Hold Cart dan tidak ada filter toolbar daftar; simpan pembelian tanpa supplier dengan produk stok 0 + ubah `harga_beli` → stok bertambah, `product.harga_beli` terupdate, Audit Log mencatat `PRODUCT_PRICE_CHANGE`, preview nota 58mm muncul.
7. **Tabel Interaktif & `Ctrl+K`:** Pencarian debounce 500ms, filter kategori/stok/barcode & preset tanggal WITA, sort, pagination, reload browser mempertahankan query params URL; `Ctrl+K` menampilkan hasil terkelompok sesuai RBAC dan mendukung navigasi keyboard `ArrowDown`/`Enter`/`Esc`.
8. **Simulasi HID Scanner:** Kirim burst keystroke cepat + `Enter` di luar input: (a) di `/pos` masuk keranjang, (b) di modal Edit/Tambah Produk mengisi input `barcode` tanpa submit, (c) di `/` dengan 1 cocok redirect ke Edit Produk, (d) di `/` dengan >1 cocok redirect ke `/products?search=<code>`, (e) di `/` dengan 0 cocok muncul toast peringatan.
9. **Laporan, Export & Pengaturan:** Verifikasi total penjualan/pembelian WITA, unduh `.xlsx` & `.pdf` (cek HTTP 200, header `Content-Type`, ukuran file > 0), ubah nama toko/footer/default PPN di `/settings` dan pastikan langsung tercermin di POS & preview struk 58mm.

---

## 9. Pitfalls & Mitigasi Teknis

| Risiko / Pitfall | Dampak | Mitigasi |
|---|---|---|
| **MySQL Unique + Soft-Delete** | Tidak bisa membuat produk baru dengan barcode produk yang sudah di-soft-delete | Gunakan generated column MySQL `active_barcode` (ADR-003) & selalu pakai `prisma migrate` (hindari `prisma db push`). |
| **Race Condition Stok / Nomor Nota** | Stok minus atau nomor `TRX-YYYYMMDD-0001` bentrok saat 2 kasir bayar bersamaan | Conditional atomic `updateMany` (`stock: { gte: qty }`) & tabel `daily_sequences` di dalam `prisma.$transaction`. |
| **Pergeseran Tanggal UTC vs WITA** | Omzet transaksi pukul 00:00–07:59 WITA masuk ke hari kemarin bila dihitung UTC | Semua boundary tanggal dibuat dengan helper `Asia/Makassar` di `packages/shared`. |
| **HID Scanner Ganggu Ketikan Manusia** | Form tersubmit mendadak atau teks input kotor | Threshold `interKeyMs < 50ms` + `minLength >= 3`, `preventDefault()` hanya saat terdeteksi pola burst scanner. |
| **WebSerial/WebUSB Dibatasi Browser** | Tidak jalan di Firefox/Safari atau HTTP non-localhost | Selalu tampilkan status kapabilitas & sediakan fallback `window.print()` CSS 58mm yang siap pakai. |
| **Scroll-Wheel Ubah Input Angka** | Kasir tak sengaja mengubah harga/qty saat scroll halaman | Komponen `NumericInput` terpusat tanpa spinner + `onWheel={(e) => e.currentTarget.blur()}` + `inputMode="numeric"`. |
| **Kasir Bocor Data Transaksi / Supplier** | Manipulasi URL `/transactions/:id` atau `Ctrl+K` menampilkan data terlarang | Guard RBAC & filter `cashierId` selalu ditegakkan di backend API, bukan hanya disembunyikan di UI. |
| **E2E Dropdown Kasir di Pembelian Baru** | `KASIR` perlu memilih supplier opsional tetapi dilarang mengakses CRUD Supplier | Pisahkan endpoint ringan `GET /api/v1/suppliers/options` (hanya `id`, `name` untuk dropdown Auth) dari endpoint manajemen penuh `/api/v1/suppliers` (khusus `ADMIN`). |
