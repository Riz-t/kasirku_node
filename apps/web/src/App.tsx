import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { ProtectedRoute, RoleGuard } from '@/components/auth/RouteGuards';
import { AppShell } from '@/components/layout/AppShell';
import { AuditLogsPage } from '@/pages/AuditLogsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { FoundationPage } from '@/pages/FoundationPage';
import { LoginPage } from '@/pages/LoginPage';
import { PosPage } from '@/pages/PosPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { PurchaseDetailPage } from '@/pages/PurchaseDetailPage';
import { PurchasesNewPage } from '@/pages/PurchasesNewPage';
import { PurchasesPage } from '@/pages/PurchasesPage';
import { ReportsPage } from '@/pages/ReportsPage';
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
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/pos" element={<PosPage />} />
                    <Route path="/purchases/new" element={<PurchasesNewPage />} />
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/transactions/:id" element={<TransactionDetailPage />} />
                    <Route path="/purchases" element={<PurchasesPage />} />
                    <Route path="/purchases/:id" element={<PurchaseDetailPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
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
