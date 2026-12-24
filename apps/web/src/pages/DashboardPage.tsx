import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CurrencyCircleDollar,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';
import {
  LOW_STOCK_THRESHOLD,
  formatNumberId,
  formatRupiah,
  formatWitaDateTime,
  type DashboardSummaryDto,
} from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ProductCodePill } from '@/components/shared/ProductCodePill';

export function DashboardPage() {
  const [chartView, setChartView] = React.useState<'chart' | 'table'>('chart');

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => apiFetch<DashboardSummaryDto>('/api/v1/dashboard/summary'),
  });

  const data = summaryQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
            Ringkasan operasional WITA (Asia/Makassar){data ? ` · ${data.witaDate}` : ''}
          </p>
        </div>
        <Button asChild>
          <Link to="/pos">
            <ShoppingCart size={16} weight="bold" aria-hidden="true" />
            Buka Kasir (POS)
          </Link>
        </Button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[var(--color-muted-foreground)]">
                Penjualan Hari Ini
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--color-foreground)]">
                {data ? formatRupiah(data.kpis.salesTodayAmount) : '—'}
              </p>
            </div>
            <div className="rounded-md bg-[var(--color-primary-soft)] p-2 text-[var(--color-primary-cta)]">
              <CurrencyCircleDollar size={22} weight="bold" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[var(--color-muted-foreground)]">
                Transaksi Hari Ini
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--color-foreground)]">
                {data ? formatNumberId(data.kpis.transactionsTodayCount) : '—'}
              </p>
            </div>
            <div className="rounded-md bg-[var(--color-info-soft)] p-2 text-[var(--color-info)]">
              <Receipt size={22} weight="bold" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[var(--color-muted-foreground)]">
                Penjualan Bulan Ini
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--color-foreground)]">
                {data ? formatRupiah(data.kpis.salesMonthAmount) : '—'}
              </p>
            </div>
            <div className="rounded-md bg-[var(--color-primary-soft)] p-2 text-[var(--color-primary-cta)]">
              <TrendUp size={22} weight="bold" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[var(--color-muted-foreground)]">
                Pembelian Bulan Ini
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--color-foreground)]">
                {data ? formatRupiah(data.kpis.purchasesMonthAmount) : '—'}
              </p>
            </div>
            <div className="rounded-md bg-[var(--color-warning-soft)] p-2 text-[var(--color-warning)]">
              <ShoppingBag size={22} weight="bold" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Row: 7-day sales chart + low stock alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Penjualan 7 Hari Terakhir</CardTitle>
              <CardDescription>Hanya transaksi berstatus COMPLETED (WITA)</CardDescription>
            </div>
            <div className="flex rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartView('chart')}
                className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                  chartView === 'chart'
                    ? 'bg-white text-[var(--color-foreground)] shadow-xs'
                    : 'text-[var(--color-muted-foreground)]'
                }`}
              >
                Grafik
              </button>
              <button
                type="button"
                onClick={() => setChartView('table')}
                className={`cursor-pointer rounded px-2.5 py-1 font-medium transition-colors ${
                  chartView === 'table'
                    ? 'bg-white text-[var(--color-foreground)] shadow-xs'
                    : 'text-[var(--color-muted-foreground)]'
                }`}
              >
                Tabel
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {summaryQuery.isLoading ? (
              <div className="flex h-64 items-center justify-center text-sm text-[var(--color-muted-foreground)]">
                Memuat grafik...
              </div>
            ) : chartView === 'chart' ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data?.salesLast7Days ?? []}
                    margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="kasirkuSalesFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        v >= 1_000_000
                          ? `${(v / 1_000_000).toFixed(1)}jt`
                          : v >= 1_000
                            ? `${Math.round(v / 1_000)}rb`
                            : String(v)
                      }
                    />
                    <Tooltip
                      formatter={(value: number) => [formatRupiah(value), 'Penjualan']}
                      labelFormatter={(label) => `Tanggal ${label} (WITA)`}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalAmount"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="url(#kasirkuSalesFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase text-[var(--color-muted-foreground)]">
                    <tr>
                      <th className="px-4 py-2">Tanggal (WITA)</th>
                      <th className="px-4 py-2 text-right">Transaksi</th>
                      <th className="px-4 py-2 text-right">Total Penjualan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] bg-white">
                    {(data?.salesLast7Days ?? []).map((day) => (
                      <tr key={day.date}>
                        <td className="px-4 py-2 font-mono text-xs">{day.date}</td>
                        <td className="px-4 py-2 text-right font-mono text-xs tabular-nums">
                          {day.transactionCount}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatRupiah(day.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Warning size={18} weight="bold" className="text-[var(--color-warning)]" aria-hidden="true" />
              Stok Menipis (≤ {LOW_STOCK_THRESHOLD})
            </CardTitle>
            <CardDescription>
              {data ? `${data.lowStockTotalCount} produk memerlukan restok` : 'Memeriksa stok...'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <div className="space-y-2">
              {!data?.lowStockProducts.length ? (
                <p className="rounded-md border border-dashed border-[var(--color-border)] py-8 text-center text-xs text-[var(--color-muted-foreground)]">
                  Semua stok produk aman (&gt; {LOW_STOCK_THRESHOLD}).
                </p>
              ) : (
                data.lowStockProducts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-[var(--color-border)] bg-white px-3 py-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="truncate text-sm font-medium">{item.name}</div>
                      {item.barcode ? (
                        <ProductCodePill type="barcode" value={item.barcode} />
                      ) : item.kodeHarga ? (
                        <ProductCodePill type="kode_harga" value={item.kodeHarga} />
                      ) : null}
                    </div>
                    <Badge
                      variant={item.stock === 0 ? 'destructive' : 'warning'}
                      className="shrink-0 font-mono tabular-nums"
                    >
                      {item.stock === 0 ? 'Habis' : `Sisa ${item.stock}`}
                    </Badge>
                  </div>
                ))
              )}
            </div>

            <Link
              to="/products?stockStatus=low"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
            >
              <span>Lihat semua di Produk</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Transaksi Terakhir</CardTitle>
            <CardDescription>10 transaksi terbaru (sesuai hak akses peran Anda)</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/transactions">Lihat Semua</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <tr>
                  <th className="px-4 py-2.5">No. Nota</th>
                  <th className="px-4 py-2.5">Waktu (WITA)</th>
                  <th className="px-4 py-2.5">Kasir</th>
                  <th className="px-4 py-2.5">Metode</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] bg-white">
                {!data?.recentTransactions.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                      Belum ada transaksi tercatat.
                    </td>
                  </tr>
                ) : (
                  data.recentTransactions.map((trx) => (
                    <tr key={trx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <Link
                          to={`/transactions/${trx.id}`}
                          className="font-mono text-xs font-semibold text-[var(--color-info)] hover:underline"
                        >
                          {trx.invoiceNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
                        {formatWitaDateTime(trx.createdAt)}
                      </td>
                      <td className="px-4 py-2.5">{trx.cashierName}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant="info" className="font-mono text-[11px]">
                          {trx.paymentMethod}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={trx.status === 'VOIDED' ? 'destructive' : 'success'}
                          className="font-mono text-[11px]"
                        >
                          {trx.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold tabular-nums">
                        {formatRupiah(trx.grandTotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
