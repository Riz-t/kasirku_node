import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { FilePdf, FileXls, Printer } from '@phosphor-icons/react';
import {
  PAYMENT_METHODS,
  formatNumberId,
  formatRupiah,
  formatWitaDateTime,
  getWitaIsoDate,
  type PurchasesReportDto,
  type SalesReportDto,
} from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type ReportTab = 'sales' | 'purchases';

function getMonthRange(offsetMonths: number): { start: string; end: string } {
  const today = getWitaIsoDate(new Date());
  const [yStr, mStr] = today.split('-');
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + offsetMonths, 1));
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    start: `${year}-${pad(month)}-01`,
    end: offsetMonths === 0 ? today : `${year}-${pad(month)}-${pad(lastDay)}`,
  };
}

export function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const today = getWitaIsoDate(new Date());
  const defaultStart = `${today.slice(0, 7)}-01`;

  const tab = (searchParams.get('tab') === 'purchases' ? 'purchases' : 'sales') as ReportTab;
  const startDate = searchParams.get('startDate') ?? defaultStart;
  const endDate = searchParams.get('endDate') ?? today;

  const updateParams = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setSearchParams(next, { replace: true });
  };

  const applyPreset = (preset: 'today' | '7d' | 'month' | 'prevMonth') => {
    if (preset === 'today') {
      updateParams({ startDate: today, endDate: today });
    } else if (preset === '7d') {
      updateParams({
        startDate: getWitaIsoDate(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)),
        endDate: today,
      });
    } else if (preset === 'month') {
      const r = getMonthRange(0);
      updateParams({ startDate: r.start, endDate: r.end });
    } else {
      const r = getMonthRange(-1);
      updateParams({ startDate: r.start, endDate: r.end });
    }
  };

  const qs = `startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;

  const salesQuery = useQuery({
    queryKey: ['reports', 'sales', qs],
    queryFn: () => apiFetch<SalesReportDto>(`/api/v1/reports/sales?${qs}`),
    enabled: tab === 'sales',
  });

  const purchasesQuery = useQuery({
    queryKey: ['reports', 'purchases', qs],
    queryFn: () => apiFetch<PurchasesReportDto>(`/api/v1/reports/purchases?${qs}`),
    enabled: tab === 'purchases',
  });

  const handlePrint = () => {
    document.body.classList.add('printing-report');
    const cleanup = () => {
      document.body.classList.remove('printing-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1000);
  };

  const sales = salesQuery.data;
  const purchases = purchasesQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Laporan</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Rekap penjualan &amp; pembelian per rentang tanggal WITA (Asia/Makassar).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href={`/api/v1/reports/${tab}/export.xlsx?${qs}`} download>
              <FileXls size={16} weight="bold" aria-hidden="true" />
              Export Excel (.xlsx)
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={`/api/v1/reports/${tab}/export.pdf?${qs}`} download>
              <FilePdf size={16} weight="bold" aria-hidden="true" />
              Unduh PDF (.pdf)
            </a>
          </Button>
          <Button variant="secondary" onClick={handlePrint}>
            <Printer size={16} aria-hidden="true" />
            Cetak Laporan
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] p-1">
              <button
                type="button"
                onClick={() => updateParams({ tab: 'sales' })}
                className={cn(
                  'cursor-pointer rounded px-4 py-1.5 text-sm font-semibold transition-colors',
                  tab === 'sales'
                    ? 'bg-white text-[var(--color-primary-cta)] shadow-xs'
                    : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]',
                )}
              >
                Penjualan
              </button>
              <button
                type="button"
                onClick={() => updateParams({ tab: 'purchases' })}
                className={cn(
                  'cursor-pointer rounded px-4 py-1.5 text-sm font-semibold transition-colors',
                  tab === 'purchases'
                    ? 'bg-white text-[var(--color-primary-cta)] shadow-xs'
                    : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]',
                )}
              >
                Pembelian
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label="Tanggal mulai laporan"
                className="w-40"
                value={startDate}
                onChange={(e) => updateParams({ startDate: e.target.value })}
              />
              <span className="text-xs text-[var(--color-muted-foreground)]">s.d.</span>
              <Input
                type="date"
                aria-label="Tanggal akhir laporan"
                className="w-40"
                value={endDate}
                onChange={(e) => updateParams({ endDate: e.target.value })}
              />
            </div>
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
            <Button variant="outline" size="sm" onClick={() => applyPreset('prevMonth')}>
              Bulan Lalu
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="report-print-area space-y-5">
        <div className="hidden print:block">
          <h2 className="text-lg font-bold">
            KasirKu — Laporan {tab === 'sales' ? 'Penjualan' : 'Pembelian'}
          </h2>
          <p className="text-xs">
            Periode (WITA): {startDate} s.d. {endDate}
          </p>
        </div>

        {tab === 'sales' ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">
                    Total Penjualan Bersih
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--color-primary-cta)]">
                    {sales ? formatRupiah(sales.summary.grandTotal) : '—'}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                    {sales ? `${sales.summary.activeCount} transaksi aktif` : ''}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">Total Diskon</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                    {sales ? formatRupiah(sales.summary.discountTotal) : '—'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">Total PPN</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                    {sales ? formatRupiah(sales.summary.taxTotal) : '—'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">
                    Voided (Dikecualikan)
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--color-destructive-text)]">
                    {sales ? formatRupiah(sales.summary.voidedAmount) : '—'}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                    {sales ? `${sales.summary.voidedCount} transaksi void` : ''}
                  </p>
                </CardContent>
              </Card>
            </div>

            {sales ? (
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <div
                    key={m}
                    className="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--color-muted-foreground)]">{m}: </span>
                    <span className="font-mono font-bold tabular-nums">
                      {formatRupiah(sales.summary.byPaymentMethod[m])}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>Rincian Transaksi Penjualan</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase text-[var(--color-muted-foreground)]">
                      <tr>
                        <th className="px-4 py-2.5">No. Nota</th>
                        <th className="px-4 py-2.5">Waktu (WITA)</th>
                        <th className="px-4 py-2.5">Kasir</th>
                        <th className="px-4 py-2.5">Metode</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Diskon</th>
                        <th className="px-4 py-2.5 text-right">PPN</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] bg-white">
                      {salesQuery.isLoading ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                            Memuat laporan penjualan...
                          </td>
                        </tr>
                      ) : !sales?.items.length ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                            Tidak ada transaksi pada periode ini.
                          </td>
                        </tr>
                      ) : (
                        sales.items.map((item) => (
                          <tr
                            key={item.id}
                            className={item.status === 'VOIDED' ? 'bg-red-50/40' : ''}
                          >
                            <td className="px-4 py-2.5">
                              <Link
                                to={`/transactions/${item.id}`}
                                className="font-mono text-xs font-semibold text-[var(--color-info)] hover:underline"
                              >
                                {item.invoiceNumber}
                              </Link>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs tabular-nums">
                              {formatWitaDateTime(item.createdAt)}
                            </td>
                            <td className="px-4 py-2.5">{item.cashierName}</td>
                            <td className="px-4 py-2.5">
                              <Badge variant="info" className="font-mono text-[11px]">
                                {item.paymentMethod}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge
                                variant={item.status === 'VOIDED' ? 'destructive' : 'success'}
                                className="font-mono text-[11px]"
                              >
                                {item.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                              {formatRupiah(item.discountAmount)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                              {formatRupiah(item.taxAmount)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold tabular-nums">
                              {formatRupiah(item.grandTotal)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">Total Pembelian</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--color-primary-cta)]">
                    {purchases ? formatRupiah(purchases.summary.totalAmount) : '—'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">Jumlah Nota</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                    {purchases ? formatNumberId(purchases.summary.purchaseCount) : '—'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-[var(--color-muted-foreground)]">Total Unit Masuk</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                    {purchases ? formatNumberId(purchases.summary.totalQty) : '—'}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Rincian Nota Pembelian</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase text-[var(--color-muted-foreground)]">
                      <tr>
                        <th className="px-4 py-2.5">No. Nota</th>
                        <th className="px-4 py-2.5">Waktu (WITA)</th>
                        <th className="px-4 py-2.5">Supplier</th>
                        <th className="px-4 py-2.5">Oleh</th>
                        <th className="px-4 py-2.5 text-right">Qty</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] bg-white">
                      {purchasesQuery.isLoading ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                            Memuat laporan pembelian...
                          </td>
                        </tr>
                      ) : !purchases?.items.length ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                            Tidak ada pembelian pada periode ini.
                          </td>
                        </tr>
                      ) : (
                        purchases.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-2.5">
                              <Link
                                to={`/purchases/${item.id}`}
                                className="font-mono text-xs font-semibold text-[var(--color-info)] hover:underline"
                              >
                                {item.purchaseNumber}
                              </Link>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs tabular-nums">
                              {formatWitaDateTime(item.createdAt)}
                            </td>
                            <td className="px-4 py-2.5">{item.supplierName ?? 'Tanpa Supplier'}</td>
                            <td className="px-4 py-2.5">{item.createdByName}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                              {item.totalQty}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold tabular-nums">
                              {formatRupiah(item.totalAmount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
