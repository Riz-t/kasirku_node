import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Eye, MagnifyingGlass } from '@phosphor-icons/react';
import {
  AUDIT_ACTIONS,
  formatWitaDateTime,
  getWitaIsoDate,
  type AuditLogItem,
  type PaginatedResponse,
} from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

function actionBadgeVariant(action: string): 'destructive' | 'warning' | 'info' | 'default' {
  if (action.includes('VOID') || action.includes('DELETE') || action.includes('FAILED')) {
    return 'destructive';
  }
  if (action.includes('PRICE') || action.includes('PASSWORD') || action.includes('SETTINGS')) {
    return 'warning';
  }
  if (action.includes('LOGIN') || action.includes('CREATE')) {
    return 'info';
  }
  return 'default';
}

export function AuditLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = React.useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 500);
  const [detailItem, setDetailItem] = React.useState<AuditLogItem | null>(null);

  const actionFilter = searchParams.get('action') ?? '';
  const startDate = searchParams.get('startDate') ?? '';
  const endDate = searchParams.get('endDate') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  React.useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (debouncedSearch.trim()) next.set('search', debouncedSearch.trim());
    else next.delete('search');
    if (debouncedSearch.trim() !== (searchParams.get('search') ?? '')) {
      next.set('page', '1');
    }
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [debouncedSearch, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const applyPreset = (preset: 'today' | '7d' | 'month' | 'all') => {
    const next = new URLSearchParams(searchParams);
    const today = getWitaIsoDate(new Date());
    if (preset === 'all') {
      next.delete('startDate');
      next.delete('endDate');
    } else if (preset === 'today') {
      next.set('startDate', today);
      next.set('endDate', today);
    } else if (preset === '7d') {
      const start = getWitaIsoDate(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000));
      next.set('startDate', start);
      next.set('endDate', today);
    } else {
      next.set('startDate', `${today.slice(0, 7)}-01`);
      next.set('endDate', today);
    }
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const queryString = React.useMemo(() => {
    const p = new URLSearchParams();
    p.set('page', String(page));
    p.set('pageSize', '20');
    if (searchParams.get('search')) p.set('search', searchParams.get('search')!);
    if (actionFilter) p.set('action', actionFilter);
    if (startDate) p.set('startDate', startDate);
    if (endDate) p.set('endDate', endDate);
    return p.toString();
  }, [page, actionFilter, startDate, endDate, searchParams]);

  const logsQuery = useQuery({
    queryKey: ['audit-logs', queryString],
    queryFn: () => apiFetch<PaginatedResponse<AuditLogItem>>(`/api/v1/audit-logs?${queryString}`),
  });

  const data = logsQuery.data;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit Log</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Catatan append-only untuk seluruh aktivitas sensitif (login, void, hapus data, harga, user,
          dan pengaturan). Zona waktu WITA.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Cari username, aksi, atau entity ID..."
                className="pl-9"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter aksi audit"
              value={actionFilter}
              onChange={(e) => updateParam('action', e.target.value)}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 font-mono text-xs"
            >
              <option value="">Semua Aksi</option>
              {AUDIT_ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <Input
              type="date"
              aria-label="Tanggal mulai"
              className="w-full lg:w-40"
              value={startDate}
              onChange={(e) => updateParam('startDate', e.target.value)}
            />
            <Input
              type="date"
              aria-label="Tanggal akhir"
              className="w-full lg:w-40"
              value={endDate}
              onChange={(e) => updateParam('endDate', e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => applyPreset('today')}>
              Hari Ini
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('7d')}>
              7 Hari Terakhir
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('month')}>
              Bulan Ini
            </Button>
            <Button variant="ghost" size="sm" onClick={() => applyPreset('all')}>
              Semua Tanggal
            </Button>
          </div>

          <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <tr>
                  <th className="px-4 py-3">Waktu (WITA)</th>
                  <th className="px-4 py-3">Pelaku</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Entitas</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] bg-white">
                {logsQuery.isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                      Memuat audit log...
                    </td>
                  </tr>
                ) : !data?.items.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                      Belum ada catatan audit yang cocok.
                    </td>
                  </tr>
                ) : (
                  data.items.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums whitespace-nowrap">
                        {formatWitaDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-medium">{log.actorUsername}</td>
                      <td className="px-4 py-3">
                        <Badge variant={actionBadgeVariant(log.action)} className="font-mono text-[11px]">
                          {log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--color-muted-foreground)]">
                        {log.entityType}
                        {log.entityId ? ` #${log.entityId}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDetailItem(log)}
                          aria-label={`Lihat detail log #${log.id}`}
                        >
                          <Eye size={15} aria-hidden="true" />
                          Detail
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {data && data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-[var(--color-muted-foreground)]">
              <span className="tabular-nums">
                Halaman {data.meta.page} dari {data.meta.totalPages} ({data.meta.total} log)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.set('page', String(page - 1));
                    setSearchParams(next, { replace: true });
                  }}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.set('page', String(page + 1));
                    setSearchParams(next, { replace: true });
                  }}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={Boolean(detailItem)} onOpenChange={(o) => !o && setDetailItem(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Detail Audit Log #{detailItem?.id}</DialogTitle>
            <DialogDescription>
              {detailItem ? formatWitaDateTime(detailItem.createdAt) : ''}
            </DialogDescription>
          </DialogHeader>
          {detailItem ? (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-xs">
                <div>
                  <span className="text-[var(--color-muted-foreground)]">Pelaku:</span>{' '}
                  <strong className="font-mono">{detailItem.actorUsername}</strong>
                </div>
                <div>
                  <span className="text-[var(--color-muted-foreground)]">Aksi:</span>{' '}
                  <strong className="font-mono">{detailItem.action}</strong>
                </div>
                <div>
                  <span className="text-[var(--color-muted-foreground)]">Entitas:</span>{' '}
                  <strong className="font-mono">
                    {detailItem.entityType}
                    {detailItem.entityId ? ` #${detailItem.entityId}` : ''}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--color-muted-foreground)]">IP:</span>{' '}
                  <strong className="font-mono">{detailItem.ipAddress ?? '-'}</strong>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-[var(--color-muted-foreground)]">Metadata</p>
                <pre className="max-h-64 overflow-auto rounded-md border border-[var(--color-border)] bg-slate-950 p-3 font-mono text-xs text-slate-100">
                  {JSON.stringify(detailItem.metadata ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
