import type * as React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldWarning } from '@phosphor-icons/react';
import type { Role } from '@kasirku/shared';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)]">
        <p className="text-sm font-medium text-[var(--color-muted-foreground)]">
          Memuat sesi pengguna...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  return <>{children}</>;
}

export function RoleGuard({
  roles,
  children,
}: {
  roles: Role[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 pt-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-destructive-soft)] text-[var(--color-destructive)]">
              <ShieldWarning size={26} weight="bold" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-[var(--color-foreground)]">
                Akses Ditolak (403)
              </h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Halaman ini hanya dapat diakses oleh Administrator.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/">Kembali ke Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
