import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from '@phosphor-icons/react';
import { formatRupiah, formatWitaDateTime, type PurchaseDetailDto } from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProductCodePill } from '@/components/shared/ProductCodePill';
import { Receipt58mmModal } from '@/components/receipt/Receipt58mmModal';

export function PurchaseDetailPage() {
  const { id } = useParams();
  const [noteOpen, setNoteOpen] = React.useState(false);

  const detailQuery = useQuery({
    queryKey: ['purchase', id],
    queryFn: () => apiFetch<{ purchase: PurchaseDetailDto }>(`/api/v1/purchases/${id}`),
    enabled: Boolean(id),
  });

  if (detailQuery.isLoading) {
    return <p className="text-sm text-[var(--color-muted-foreground)]">Memuat detail pembelian...</p>;
  }

  if (detailQuery.isError || !detailQuery.data?.purchase) {
    const msg =
      detailQuery.error instanceof ApiClientError
        ? detailQuery.error.message
        : 'Nota pembelian tidak ditemukan.';
    return (
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-destructive-text)]">{msg}</p>
        <Button asChild variant="outline">
          <Link to="/purchases">Kembali ke Riwayat Pembelian</Link>
        </Button>
      </div>
    );
  }

  const pb = detailQuery.data.purchase;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/purchases"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Kembali ke Riwayat Pembelian
          </Link>
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{pb.purchaseNumber}</h1>
          <p className="font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {formatWitaDateTime(pb.createdAt)} · Oleh: {pb.createdByName} · Supplier:{' '}
            {pb.supplierName ?? 'Tanpa Supplier'}
          </p>
        </div>

        <Button variant="outline" onClick={() => setNoteOpen(true)}>
          <Printer size={16} aria-hidden="true" />
          Preview / Cetak Nota 58mm
        </Button>
      </div>

      {pb.notes ? (
        <div className="rounded-md border border-[var(--color-border)] bg-white px-4 py-3 text-sm">
          <span className="font-medium text-[var(--color-muted-foreground)]">Catatan: </span>
          {pb.notes}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Daftar Barang Masuk</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <tr>
                  <th className="px-4 py-2.5">Produk</th>
                  <th className="px-4 py-2.5 text-right">Harga Beli</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] bg-white">
                {pb.items.map((item) => (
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
                      {formatRupiah(item.unitCost)}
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

          <div className="ml-auto mt-5 max-w-xs border-t border-[var(--color-border)] pt-3">
            <div className="flex justify-between text-base font-bold">
              <span>Total Pembelian</span>
              <span className="font-mono tabular-nums">{formatRupiah(pb.totalAmount)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Receipt58mmModal
        open={noteOpen}
        onOpenChange={setNoteOpen}
        title={`Nota ${pb.purchaseNumber}`}
        purchaseNote={{
          store: pb.store,
          purchaseNumber: pb.purchaseNumber,
          createdAt: pb.createdAt,
          createdByName: pb.createdByName,
          supplierName: pb.supplierName,
          notes: pb.notes,
          items: pb.items,
          totalAmount: pb.totalAmount,
        }}
      />
    </div>
  );
}
