import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, Clock, WarningCircle } from '@phosphor-icons/react';
import { formatRupiah, formatWitaDateTime } from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { NumericInput } from '@/components/shared/NumericInput';
import { ProductCodePill } from '@/components/shared/ProductCodePill';

interface HealthResponse {
  status: string;
  service: string;
  timezone: string;
  witaTime: string;
  timestamp: string;
}

export function FoundationPage({ sectionTitle }: { sectionTitle?: string }) {
  const [price, setPrice] = React.useState('15000');

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResponse>('/api/v1/health'),
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
            {sectionTitle ?? 'KasirKu — Fondasi Monorepo'}
          </h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Fase 1 aktif: pnpm workspace, <code className="font-mono">@kasirku/shared</code>,
            Express API, React Vite, Tailwind v4, shadcn/ui, dan Phosphor Icons.
          </p>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
          <Clock size={14} aria-hidden="true" />
          <span>{formatWitaDateTime(new Date())}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status API Backend</CardTitle>
            <CardDescription>Pemeriksaan langsung ke GET /api/v1/health</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {healthQuery.isLoading ? (
              <p className="text-sm text-[var(--color-muted-foreground)]">Memeriksa koneksi API...</p>
            ) : healthQuery.isError ? (
              <Badge variant="destructive">
                <WarningCircle size={14} weight="bold" aria-hidden="true" />
                API belum berjalan
              </Badge>
            ) : (
              <div className="space-y-2">
                <Badge variant="success">
                  <CheckCircle size={14} weight="bold" aria-hidden="true" />
                  Terhubung ({healthQuery.data?.timezone})
                </Badge>
                <p className="font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
                  {healthQuery.data?.witaTime}
                </p>
              </div>
            )}
            <div>
              <Button variant="outline" size="sm" onClick={() => healthQuery.refetch()}>
                Cek Ulang Status
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Komponen Operasional KasirKu</CardTitle>
            <CardDescription>Pill dual-code, input angka anti-spinner/scroll, dan modal</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ProductCodePill type="barcode" value="8992761111014" />
              <ProductCodePill type="kode_harga" value="KH-3500" />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="demo-harga"
                className="text-xs font-medium text-[var(--color-muted-foreground)]"
              >
                Contoh Input Harga (Rp)
              </label>
              <NumericInput
                id="demo-harga"
                prefix="Rp"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                min={0}
              />
              <p className="font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
                Terformat: {formatRupiah(Number(price || 0))}
              </p>
            </div>

            <Dialog>
              <DialogTrigger asChild>
                <Button>Buka Contoh Dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Dialog Aksesibel (Radix)</DialogTitle>
                  <DialogDescription>
                    Focus trap aktif otomatis dan dapat ditutup dengan tombol Escape.
                  </DialogDescription>
                </DialogHeader>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  Semua modal form produk, kelola kategori, scanner kamera, dan preview struk 58mm
                  akan menggunakan komponen ini.
                </p>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
