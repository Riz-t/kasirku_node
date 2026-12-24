import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, Prohibit, WarningCircle } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  formatRupiah,
  formatWitaDateTime,
  type TransactionDetailDto,
} from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ProductCodePill } from '@/components/shared/ProductCodePill';
import { Receipt58mmModal } from '@/components/receipt/Receipt58mmModal';

export function TransactionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [receiptOpen, setReceiptOpen] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [voidReason, setVoidReason] = React.useState('');

  const detailQuery = useQuery({
    queryKey: ['transaction', id],
    queryFn: () => apiFetch<{ transaction: TransactionDetailDto }>(`/api/v1/transactions/${id}`),
    enabled: Boolean(id),
  });

  const voidMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ transaction: TransactionDetailDto }>(`/api/v1/transactions/${id}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason: voidReason.trim() }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transaction', id] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setVoidOpen(false);
      setVoidReason('');
      toast.success('Transaksi berhasil di-void dan stok telah dikembalikan.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal mem-void transaksi.');
    },
  });

  if (detailQuery.isLoading) {
    return <p className="text-sm text-[var(--color-muted-foreground)]">Memuat detail transaksi...</p>;
  }

  if (detailQuery.isError || !detailQuery.data?.transaction) {
    const msg =
      detailQuery.error instanceof ApiClientError
        ? detailQuery.error.message
        : 'Transaksi tidak ditemukan.';
    return (
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-destructive-text)]">{msg}</p>
        <Button asChild variant="outline">
          <Link to="/transactions">Kembali ke Riwayat Transaksi</Link>
        </Button>
      </div>
    );
  }

  const trx = detailQuery.data.transaction;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Kembali ke Riwayat Transaksi
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-semibold tracking-tight">{trx.invoiceNumber}</h1>
            <Badge variant={trx.status === 'VOIDED' ? 'destructive' : 'success'} className="font-mono">
              {trx.status}
            </Badge>
          </div>
          <p className="font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {formatWitaDateTime(trx.createdAt)} · Kasir: {trx.cashierName}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setReceiptOpen(true)}>
            <Printer size={16} aria-hidden="true" />
            Preview / Cetak 58mm
          </Button>
          {isAdmin && trx.status === 'COMPLETED' ? (
            <Button
              variant="destructive"
              onClick={() => {
                setVoidReason('');
                setVoidOpen(true);
              }}
            >
              <Prohibit size={16} weight="bold" aria-hidden="true" />
              Void Transaksi
            </Button>
          ) : null}
        </div>
      </div>

      {trx.status === 'VOIDED' ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-red-200 bg-[var(--color-destructive-soft)] p-4 text-sm text-[var(--color-destructive-text)]"
        >
          <WarningCircle size={20} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">Transaksi ini telah dibatalkan (VOIDED)</p>
            <p className="text-xs">
              Alasan: {trx.voidReason ?? '-'} · Oleh: {trx.voidedByName ?? '-'} (
              {trx.voidedAt ? formatWitaDateTime(trx.voidedAt) : '-'})
            </p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Daftar Item</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <tr>
                  <th className="px-4 py-2.5">Produk</th>
                  <th className="px-4 py-2.5 text-right">Harga Satuan</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] bg-white">
                {trx.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{item.productName}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {item.productBarcode ? (
                          <ProductCodePill type="barcode" value={item.productBarcode} />
                        ) : null}
                        {item.productKodeHarga ? (
                          <ProductCodePill type="kode_harga" value={item.productKodeHarga} />
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatRupiah(item.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{item.qty}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ml-auto mt-5 max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--color-muted-foreground)]">Subtotal</span>
              <span className="font-mono tabular-nums">{formatRupiah(trx.subtotal)}</span>
            </div>
            {trx.discountAmount > 0 ? (
              <div className="flex justify-between text-[var(--color-destructive-text)]">
                <span>
                  Diskon {trx.discountType === 'PERCENT' ? `(${trx.discountValue}%)` : ''}
                </span>
                <span className="font-mono tabular-nums">-{formatRupiah(trx.discountAmount)}</span>
              </div>
            ) : null}
            {trx.taxEnabled && trx.taxAmount > 0 ? (
              <div className="flex justify-between">
                <span className="text-[var(--color-muted-foreground)]">PPN ({trx.taxRate}%)</span>
                <span className="font-mono tabular-nums">{formatRupiah(trx.taxAmount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-base font-bold">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatRupiah(trx.grandTotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-[var(--color-muted-foreground)]">
              <span>Pembayaran ({trx.paymentMethod})</span>
              <span className="font-mono tabular-nums">{formatRupiah(trx.paidAmount)}</span>
            </div>
            {trx.paymentMethod === 'TUNAI' ? (
              <div className="flex justify-between text-xs text-[var(--color-muted-foreground)]">
                <span>Kembalian</span>
                <span className="font-mono tabular-nums">{formatRupiah(trx.changeAmount)}</span>
              </div>
            ) : trx.paymentRef ? (
              <div className="flex justify-between text-xs text-[var(--color-muted-foreground)]">
                <span>Referensi</span>
                <span className="font-mono">{trx.paymentRef}</span>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Receipt58mmModal
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        title={`Struk ${trx.invoiceNumber}`}
        receipt={{
          store: trx.store,
          invoiceNumber: trx.invoiceNumber,
          createdAt: trx.createdAt,
          cashierName: trx.cashierName,
          status: trx.status,
          voidReason: trx.voidReason,
          items: trx.items,
          subtotal: trx.subtotal,
          discountType: trx.discountType,
          discountValue: trx.discountValue,
          discountAmount: trx.discountAmount,
          taxEnabled: trx.taxEnabled,
          taxRate: trx.taxRate,
          taxAmount: trx.taxAmount,
          grandTotal: trx.grandTotal,
          paymentMethod: trx.paymentMethod,
          paymentRef: trx.paymentRef,
          paidAmount: trx.paidAmount,
          changeAmount: trx.changeAmount,
        }}
      />

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Void Transaksi {trx.invoiceNumber}</DialogTitle>
            <DialogDescription>
              Stok seluruh item akan dikembalikan secara atomik dan transaksi dikecualikan dari KPI
              &amp; Laporan penjualan aktif.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (voidReason.trim().length < 3) {
                toast.error('Alasan void minimal 3 karakter.');
                return;
              }
              voidMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="void-reason" className="text-sm font-medium">
                Alasan Void <span className="text-[var(--color-destructive)]">*</span>
              </label>
              <textarea
                id="void-reason"
                rows={3}
                required
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="mis. Salah input kuantitas oleh kasir"
                className="w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-destructive)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setVoidOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="destructive" disabled={voidMutation.isPending}>
                {voidMutation.isPending ? 'Memproses...' : 'Konfirmasi Void'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
