import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Barcode, Camera, MagnifyingGlass, Minus, Plus, Trash } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  formatRupiah,
  type PaginatedResponse,
  type ProductDto,
  type ProductLookupResponse,
  type PurchaseDetailDto,
  type SupplierOptionDto,
} from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { useDebounce } from '@/hooks/useDebounce';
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
import { NumericInput } from '@/components/shared/NumericInput';
import { ProductCodePill } from '@/components/shared/ProductCodePill';
import { Receipt58mmModal } from '@/components/receipt/Receipt58mmModal';
import { CameraScannerModal } from '@/components/scanner/CameraScannerModal';
import { useHidScannerHandler } from '@/components/scanner/HidScannerContext';

interface PurchaseLine {
  product: ProductDto;
  unitCost: number;
  qty: number;
}

/**
 * Halaman Pembelian Baru (Stok Masuk):
 * Sesuai ADR-005: TANPA Hold Cart dan TANPA toolbar filter daftar.
 * Boleh memilih produk dengan stok 0, supplier & catatan opsional.
 */
export function PurchasesNewPage() {
  const queryClient = useQueryClient();
  const scanInputRef = React.useRef<HTMLInputElement>(null);

  const [scanInput, setScanInput] = React.useState('');
  const debouncedScan = useDebounce(scanInput.trim(), 500);
  const [searchFocused, setSearchFocused] = React.useState(false);

  const [disambiguateItems, setDisambiguateItems] = React.useState<ProductDto[]>([]);
  const [disambiguateOpen, setDisambiguateOpen] = React.useState(false);

  const [supplierId, setSupplierId] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [lines, setLines] = React.useState<PurchaseLine[]>([]);

  const [savedPurchase, setSavedPurchase] = React.useState<PurchaseDetailDto | null>(null);
  const [noteOpen, setNoteOpen] = React.useState(false);
  const [cameraOpen, setCameraOpen] = React.useState(false);

  const suppliersQuery = useQuery({
    queryKey: ['suppliers', 'options'],
    queryFn: () => apiFetch<{ items: SupplierOptionDto[] }>('/api/v1/suppliers/options'),
  });

  const dropdownQuery = useQuery({
    queryKey: ['purchase-product-search', debouncedScan],
    queryFn: () =>
      apiFetch<PaginatedResponse<ProductDto>>(
        `/api/v1/products?page=1&pageSize=8&search=${encodeURIComponent(debouncedScan)}`,
      ),
    enabled: debouncedScan.length > 0,
  });

  const addProduct = React.useCallback((product: ProductDto) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        const current = next[idx]!;
        next[idx] = { ...current, qty: current.qty + 1 };
        return next;
      }
      return [...prev, { product, unitCost: product.hargaBeli, qty: 1 }];
    });
    setScanInput('');
    setSearchFocused(false);
    scanInputRef.current?.focus();
  }, []);

  const handleLookup = React.useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      try {
        const res = await apiFetch<ProductLookupResponse>(
          `/api/v1/products/lookup?code=${encodeURIComponent(code)}&includeZeroStock=true`,
        );
        if (res.matchType === 'BARCODE' || res.matchType === 'KODE_HARGA_SINGLE') {
          const item = res.items[0];
          if (item) addProduct(item);
        } else if (res.matchType === 'KODE_HARGA_MULTIPLE') {
          setDisambiguateItems(res.items);
          setDisambiguateOpen(true);
        } else {
          toast.warning(`Produk dengan kode "${code}" tidak ditemukan.`);
        }
      } catch (err) {
        toast.error(err instanceof ApiClientError ? err.message : 'Gagal mencari kode produk.');
      }
    },
    [addProduct],
  );

  // Daftarkan handler scanner fisik HID khusus halaman Pembelian Baru (prioritas 20)
  useHidScannerHandler(
    (code) => {
      void handleLookup(code);
    },
    20,
    !cameraOpen,
  );

  const updateLine = (productId: number, patch: Partial<Pick<PurchaseLine, 'unitCost' | 'qty'>>) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.product.id !== productId) return l;
        return {
          ...l,
          unitCost:
            patch.unitCost !== undefined
              ? Math.max(0, Math.round(Number.isFinite(patch.unitCost) ? patch.unitCost : 0))
              : l.unitCost,
          qty:
            patch.qty !== undefined
              ? Math.max(1, Math.round(Number.isFinite(patch.qty) ? patch.qty : 1))
              : l.qty,
        };
      }),
    );
  };

  const removeLine = (productId: number) => {
    setLines((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const totalAmount = React.useMemo(
    () => lines.reduce((sum, l) => sum + l.unitCost * l.qty, 0),
    [lines],
  );

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ purchase: PurchaseDetailDto }>('/api/v1/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: supplierId ? Number(supplierId) : null,
          notes: notes.trim() || null,
          items: lines.map((l) => ({
            productId: l.product.id,
            qty: l.qty,
            unitCost: l.unitCost,
          })),
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      setSavedPurchase(res.purchase);
      setNoteOpen(true);
      setLines([]);
      setSupplierId('');
      setNotes('');
      toast.success(`Pembelian ${res.purchase.purchaseNumber} tersimpan & stok ditambahkan!`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menyimpan pembelian.');
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pembelian Baru (Stok Masuk)</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Scan atau cari produk (termasuk stok 0). Harga beli pada master produk akan diperbarui otomatis.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardContent className="pt-4">
              <div className="relative">
                <MagnifyingGlass
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={scanInputRef}
                  data-hid-target="true"
                  autoFocus
                  value={scanInput}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLookup(scanInput);
                    }
                  }}
                  placeholder="Scan barcode / ketik kode harga atau nama produk (termasuk stok 0)..."
                  className="flex h-12 w-full rounded-md border border-[var(--color-input-border)] bg-white pl-10 pr-32 text-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
                />
                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                  <span className="pointer-events-none hidden items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-muted)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-muted-foreground)] sm:flex">
                    <Barcode size={13} aria-hidden="true" />
                    Enter
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9"
                    aria-label="Scan barcode dengan kamera"
                    title="Scan Kamera (Auto-tutup)"
                    onClick={() => setCameraOpen(true)}
                  >
                    <Camera size={17} weight="bold" aria-hidden="true" />
                  </Button>
                </div>

                {searchFocused && scanInput.trim().length > 0 ? (
                  <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-72 overflow-y-auto rounded-md border border-[var(--color-border)] bg-white p-1 shadow-lg">
                    {dropdownQuery.isFetching || scanInput.trim() !== debouncedScan ? (
                      <div className="px-3 py-2.5 text-xs text-[var(--color-muted-foreground)]">
                        Mencari produk...
                      </div>
                    ) : !dropdownQuery.data?.items.length ? (
                      <div className="px-3 py-2.5 text-xs text-[var(--color-muted-foreground)]">
                        Tidak ada produk cocok.
                      </div>
                    ) : (
                      dropdownQuery.data.items.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            addProduct(p);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--color-primary-soft)]"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="truncate font-medium">{p.name}</div>
                            <div className="flex flex-wrap gap-1.5">
                              {p.barcode ? <ProductCodePill type="barcode" value={p.barcode} /> : null}
                              {p.kodeHarga ? <ProductCodePill type="kode_harga" value={p.kodeHarga} /> : null}
                            </div>
                          </div>
                          <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                            <div>Beli: {formatRupiah(p.hargaBeli)}</div>
                            <Badge variant={p.stock === 0 ? 'destructive' : p.stock <= 10 ? 'warning' : 'default'}>
                              Stok: {p.stock}
                            </Badge>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-base">
                <span>Daftar Barang Masuk</span>
                <span className="font-mono text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
                  {lines.reduce((s, l) => s + l.qty, 0)} unit
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {lines.length === 0 ? (
                <div className="rounded-md border border-dashed border-[var(--color-border)] py-14 text-center text-sm text-[var(--color-muted-foreground)]">
                  Belum ada barang ditambahkan. Scan atau cari produk di atas.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <tr>
                        <th className="px-3 py-2.5">Produk</th>
                        <th className="px-3 py-2.5 text-right">Harga Beli</th>
                        <th className="px-3 py-2.5 text-center">Qty</th>
                        <th className="px-3 py-2.5 text-right">Subtotal</th>
                        <th className="px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] bg-white">
                      {lines.map((line) => (
                        <tr key={line.product.id}>
                          <td className="px-3 py-3">
                            <div className="font-medium">{line.product.name}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {line.product.barcode ? (
                                <ProductCodePill type="barcode" value={line.product.barcode} />
                              ) : null}
                              {line.product.kodeHarga ? (
                                <ProductCodePill type="kode_harga" value={line.product.kodeHarga} />
                              ) : null}
                              <span className="font-mono text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                                Stok saat ini: {line.product.stock}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="ml-auto w-32">
                              <NumericInput
                                aria-label={`Harga beli ${line.product.name}`}
                                prefix="Rp"
                                min={0}
                                className="h-9"
                                value={line.unitCost}
                                onChange={(e) =>
                                  updateLine(line.product.id, { unitCost: Number(e.target.value) })
                                }
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                aria-label={`Kurangi qty ${line.product.name}`}
                                onClick={() => updateLine(line.product.id, { qty: line.qty - 1 })}
                              >
                                <Minus size={14} weight="bold" aria-hidden="true" />
                              </Button>
                              <div className="w-16">
                                <NumericInput
                                  aria-label={`Qty ${line.product.name}`}
                                  min={1}
                                  className="h-9 px-2 text-center"
                                  value={line.qty}
                                  onChange={(e) =>
                                    updateLine(line.product.id, { qty: Number(e.target.value) })
                                  }
                                />
                              </div>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                aria-label={`Tambah qty ${line.product.name}`}
                                onClick={() => updateLine(line.product.id, { qty: line.qty + 1 })}
                              >
                                <Plus size={14} weight="bold" aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-sm font-semibold tabular-nums">
                            {formatRupiah(line.unitCost * line.qty)}
                          </td>
                          <td className="px-2 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
                              aria-label={`Hapus ${line.product.name}`}
                              onClick={() => removeLine(line.product.id)}
                            >
                              <Trash size={15} aria-hidden="true" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Informasi Nota</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pb-supplier" className="text-sm font-medium">
                  Supplier (Opsional)
                </label>
                <select
                  id="pb-supplier"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
                >
                  <option value="">Tanpa Supplier</option>
                  {(suppliersQuery.data?.items ?? []).map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pb-notes" className="text-sm font-medium">
                  Catatan (Opsional)
                </label>
                <textarea
                  id="pb-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="mis. Restok mingguan"
                  className="w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
                />
              </div>

              <div className="flex items-baseline justify-between border-t border-[var(--color-border)] pt-4">
                <span className="text-sm font-semibold">Total Pembelian</span>
                <span className="font-mono text-2xl font-bold tabular-nums text-[var(--color-primary-cta)]">
                  {formatRupiah(totalAmount)}
                </span>
              </div>

              <Button
                size="lg"
                className="w-full"
                disabled={lines.length === 0 || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Pembelian'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal disambiguasi kode_harga duplikat */}
      <Dialog open={disambiguateOpen} onOpenChange={setDisambiguateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Pilih Produk (Kode Harga Duplikat)</DialogTitle>
            <DialogDescription>
              Ditemukan {disambiguateItems.length} produk dengan kode harga yang sama.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {disambiguateItems.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  addProduct(p);
                  setDisambiguateOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-white p-3 text-left hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
              >
                <div className="space-y-1">
                  <div className="font-medium">{p.name}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.kodeHarga ? <ProductCodePill type="kode_harga" value={p.kodeHarga} /> : null}
                    {p.barcode ? <ProductCodePill type="barcode" value={p.barcode} /> : null}
                  </div>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <div className="font-bold">Beli: {formatRupiah(p.hargaBeli)}</div>
                  <div className="text-[var(--color-muted-foreground)]">Stok: {p.stock}</div>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Receipt58mmModal
        open={noteOpen}
        onOpenChange={(o) => {
          setNoteOpen(o);
          if (!o) scanInputRef.current?.focus();
        }}
        title="Pembelian Tersimpan — Nota 58mm"
        closeLabel="Pembelian Baru"
        purchaseNote={
          savedPurchase
            ? {
                store: savedPurchase.store,
                purchaseNumber: savedPurchase.purchaseNumber,
                createdAt: savedPurchase.createdAt,
                createdByName: savedPurchase.createdByName,
                supplierName: savedPurchase.supplierName,
                notes: savedPurchase.notes,
                items: savedPurchase.items,
                totalAmount: savedPurchase.totalAmount,
              }
            : null
        }
      />
      <CameraScannerModal
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        mode="single"
        title="Scan Produk (Pembelian)"
        onScan={(code) => {
          void handleLookup(code);
        }}
      />
    </div>
  );
}
