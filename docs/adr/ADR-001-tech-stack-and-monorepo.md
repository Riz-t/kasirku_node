# ADR-001: Tech Stack & Struktur Monorepo

- **Status:** Accepted
- **Tanggal:** 2026-12-24

## Konteks

KasirKu membutuhkan aplikasi Point of Sale (POS) web untuk toko retail dengan kebutuhan kecepatan kasir, keandalan transaksi stok atomik, dukungan hardware (scanner kamera, scanner HID keyboard, printer thermal 58mm via WebSerial/WebUSB), serta export laporan `.xlsx` dan `.pdf`. Lingkungan pengembangan lokal menggunakan Windows dan Laragon (MySQL sudah tersedia).

## Keputusan

1. **Package Manager & Struktur Monorepo:** Menggunakan **pnpm workspace** dengan **TypeScript** di seluruh workspace:
   - `apps/api` — Backend REST API berbasis **Express.js**
   - `apps/web` — Frontend Single Page Application (SPA) berbasis **React + Vite**
   - `packages/shared` — Tipe TypeScript bersama, skema validasi Zod, helper format Rupiah, utilitas timezone WITA (`Asia/Makassar`), dan konstanta RBAC/audit event
   - `e2e` — Suite pengujian otomatis End-to-End berbasis **Playwright**
2. **Database & ORM:** **MySQL** (Laragon) dengan **Prisma ORM** untuk migrasi skema terkontrol, query type-safe, dan transaksi atomik (`prisma.$transaction`).
3. **UI Framework & Ikon:** **Tailwind CSS**, **shadcn/ui** (komponen aksesibel berbasis Radix), dan **Phosphor Icons** (`@phosphor-icons/react`).
4. **Testing E2E:** **Playwright** menjalankan skenario alur utama terhadap build/server lokal dan database test terisolasi.

## Konsekuensi

### Positif
- Kontrak request/response, skema Zod, dan enum status/role dibagi langsung dari `packages/shared` tanpa duplikasi.
- SPA React Vite memberikan pengalaman tanpa reload halaman untuk tabel interaktif, kasir POS, dan listener HID/kamera yang harus tetap aktif lintas navigasi.
- Express.js memudahkan integrasi middleware HttpOnly cookie, streaming export ExcelJS/PDFKit, dan kontrol header keamanan.

### Negatif / Trade-off
- Memerlukan konfigurasi CORS/credentials (atau Vite dev proxy) agar HttpOnly cookie bekerja mulus saat development lokal.
- Harus menjaga dua proses saat development (`apps/api` dan `apps/web`), diatasi dengan skrip root `pnpm dev`.

## Alternatif yang Ditolak

- **Next.js App Router fullstack:** Tidak dipilih karena pengguna secara eksplisit memilih arsitektur terpisah Express.js (API) + React Vite (SPA).
- **Drizzle ORM / SQLite:** Tidak dipilih karena pengguna memilih MySQL (Laragon) + Prisma ORM.
- **Cypress / npm:** Tidak dipilih karena pengguna memilih Playwright + pnpm.
