import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { ProtectedRoute, RoleGuard } from '@/components/auth/RouteGuards';
import { AppShell } from '@/components/layout/AppShell';
import { AuditLogsPage } from '@/pages/AuditLogsPage';
import { FoundationPage } from '@/pages/FoundationPage';
import { LoginPage } from '@/pages/LoginPage';
import { PosPage } from '@/pages/PosPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SuppliersPage } from '@/pages/SuppliersPage';
import { TransactionDetailPage } from '@/pages/TransactionDetailPage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { UsersPage } from '@/pages/UsersPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <AppShell>
                  <Routes>
                    <Route path="/" element={<FoundationPage />} />
                    <Route path="/pos" element={<PosPage />} />
                    <Route
                      path="/purchases/new"
                      element={<FoundationPage sectionTitle="Pembelian Baru — Fase 5" />}
                    />
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/transactions/:id" element={<TransactionDetailPage />} />
                    <Route
                      path="/purchases"
                      element={<FoundationPage sectionTitle="Riwayat Pembelian — Fase 5" />}
                    />
                    <Route
                      path="/reports"
                      element={<FoundationPage sectionTitle="Laporan — Fase 7" />}
                    />
                    <Route
                      path="/suppliers"
                      element={
                        <RoleGuard roles={['ADMIN']}>
                          <SuppliersPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="/users"
                      element={
                        <RoleGuard roles={['ADMIN']}>
                          <UsersPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="/settings"
                      element={
                        <RoleGuard roles={['ADMIN']}>
                          <SettingsPage />
                        </RoleGuard>
                      }
                    />
                    <Route
                      path="/audit-logs"
                      element={
                        <RoleGuard roles={['ADMIN']}>
                          <AuditLogsPage />
                        </RoleGuard>
                      }
                    />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route
                      path="*"
                      element={<FoundationPage sectionTitle="Halaman Tidak Ditemukan" />}
                    />
                  </Routes>
                </AppShell>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
