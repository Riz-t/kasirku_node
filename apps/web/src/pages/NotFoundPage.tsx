import { Link } from 'react-router-dom';
import { Compass } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-12">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 pt-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-muted)] text-[var(--color-muted-foreground)]">
            <Compass size={26} weight="bold" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-[var(--color-foreground)]">
              Halaman Tidak Ditemukan (404)
            </h1>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              Alamat halaman yang Anda buka tidak tersedia di KasirKu.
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
