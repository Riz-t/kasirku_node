import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FoundationPage } from '@/pages/FoundationPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<FoundationPage />} />
          <Route path="/pos" element={<FoundationPage sectionTitle="Kasir (POS) — Fase 4" />} />
          <Route
            path="/purchases/new"
            element={<FoundationPage sectionTitle="Pembelian Baru — Fase 5" />}
          />
          <Route path="/products" element={<FoundationPage sectionTitle="Produk & Kategori — Fase 3" />} />
          <Route
            path="/transactions"
            element={<FoundationPage sectionTitle="Riwayat Transaksi — Fase 4" />}
          />
          <Route
            path="/purchases"
            element={<FoundationPage sectionTitle="Riwayat Pembelian — Fase 5" />}
          />
          <Route path="/reports" element={<FoundationPage sectionTitle="Laporan — Fase 7" />} />
          <Route path="/suppliers" element={<FoundationPage sectionTitle="Supplier — Fase 3" />} />
          <Route path="/users" element={<FoundationPage sectionTitle="Pengguna — Fase 2" />} />
          <Route
            path="/settings"
            element={<FoundationPage sectionTitle="Pengaturan Toko — Fase 6" />}
          />
          <Route path="/audit-logs" element={<FoundationPage sectionTitle="Audit Log — Fase 2" />} />
          <Route path="/profile" element={<FoundationPage sectionTitle="Profil Saya — Fase 2" />} />
          <Route path="*" element={<FoundationPage sectionTitle="Halaman Tidak Ditemukan" />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
