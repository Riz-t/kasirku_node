import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Barcode,
  Camera,
  MagnifyingGlass,
  Minus,
  PauseCircle,
  Plus,
  Queue,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  PAYMENT_METHODS,
  QUICK_PAY_INCREMENTS,
  calculateTransactionTotals,
  formatRupiah,
  formatWitaDateTime,
  type DiscountType,
  type HeldCartResumeResponse,
  type HeldCartSummaryDto,
  type PaginatedResponse,
  type PaymentMethod,
  type ProductDto,
  type ProductLookupResponse,
  type StoreSettingsDto,
  type TransactionDetailDto,
} from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { cn } from '@/lib/cn';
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
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/shared/NumericInput';
import { ProductCodePill } from '@/components/shared/ProductCodePill';
import { Receipt58mmModal } from '@/components/receipt/Receipt58mmModal';
import { CameraScannerModal } from '@/components/scanner/CameraScannerModal';
import { useHidScannerHandler } from '@/components/scanner/HidScannerContext';

interface CartLine {
  product: ProductDto;
  qty: number;
}

export function PosPage() {
  const queryClient = useQueryClient();
  const scanInputRef = React.useRef<HTMLInputElement>(null);

  const [scanInput, setScanInput] = React.useState('');
  const debouncedScan = useDebounce(scanInput.trim(), 500);
  const [searchFocused, setSearchFocused] = React.useState(false);

  // Disambiguasi saat kode_harga cocok >1 produk
  const [disambiguateItems, setDisambiguateItems] = React.useState<ProductDto[]>([]);
  const [disambiguateOpen, setDisambiguateOpen] = React.useState(false);

  // Keranjang & pricing state
  const [cart, setCart] = React.useState<CartLine[]>([]);
  const [discountType, setDiscountType] = React.useState<DiscountType>('NONE');
  const [discountValue, setDiscountValue] = React.useState('0');
  const [taxEnabled, setTaxEnabled] = React.useState(false);
  const [taxRate, setTaxRate] = React.useState('0');
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('TUNAI');
  const [paymentRef, setPaymentRef] = React.useState('');
  const [paidAmount, setPaidAmount] = React.useState('0');

  // Hold Cart modals
  const [holdModalOpen, setHoldModalOpen] = React.useState(false);
  const [holdLabel, setHoldLabel] = React.useState('');
  const [heldListOpen, setHeldListOpen] = React.useState(false);

  // Receipt & Camera modals
  const [completedTrx, setCompletedTrx] = React.useState<TransactionDetailDto | null>(null);
  const [receiptOpen, setReceiptOpen] = React.useState(false);
  const [cameraOpen, setCameraOpen] = React.useState(false);

  // Default PPN dari Pengaturan Toko
  const settingsQuery = useQuery({
    queryKey: ['settings', 'public'],
    queryFn: () => apiFetch<{ settings: StoreSettingsDto }>('/api/v1/settings/public'),
  });

  React.useEffect(() => {
    const s = settingsQuery.data?.settings;
    if (s && cart.length === 0) {
      setTaxEnabled(s.defaultTaxEnabled);
      setTaxRate(String(s.defaultTaxRate));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsQuery.data]);

  const heldCartsQuery = useQuery({
    queryKey: ['held-carts'],
    queryFn: () => apiFetch<{ items: HeldCartSummaryDto[] }>('/api/v1/held-carts'),
  });

  const dropdownQuery = useQuery({
    queryKey: ['pos-product-search', debouncedScan],
    queryFn: () =>
      apiFetch<PaginatedResponse<ProductDto>>(
        `/api/v1/products?page=1&pageSize=8&search=${encodeURIComponent(debouncedScan)}`,
      ),
    enabled: debouncedScan.length > 0,
  });

  const addProductToCart = React.useCallback((product: ProductDto) => {
    if (product.stock <= 0) {
      toast.warning(`Stok "${product.name}" habis (0).`);
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((line) => line.product.id === product.id);
      if (idx >= 0) {
        const current = prev[idx]!;
        if (current.qty + 1 > product.stock) {
          toast.warning(`Maksimal stok "${product.name}" hanya ${product.stock}.`);
          return prev;
        }
        const next = [...prev];
        next[idx] = { product, qty: current.qty + 1 };
        return next;
      }
      return [...prev, { product, qty: 1 }];
    });
    setScanInput('');
    setSearchFocused(false);
    scanInputRef.current?.focus();
  }, []);

  const handleDualCodeLookup = React.useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      try {
        const res = await apiFetch<ProductLookupResponse>(
          `/api/v1/products/lookup?code=${encodeURIComponent(code)}&includeZeroStock=true`,
        );
        if (res.matchType === 'BARCODE' || res.matchType === 'KODE_HARGA_SINGLE') {
          const item = res.items[0];
          if (item) addProductToCart(item);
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
    [addProductToCart],
  );

  // Daftarkan handler scanner fisik HID khusus halaman POS (prioritas 20)
  useHidScannerHandler(
    (code) => {
      void handleDualCodeLookup(code);
    },
    20,
    !cameraOpen,
  );

  const updateQty = (productId: number, nextQty: number) => {
    setCart((prev) =>
      prev.map((line) => {
        if (line.product.id !== productId) return line;
        const clamped = Math.max(1, Math.round(Number.isFinite(nextQty) ? nextQty : 1));
        return { ...line, qty: clamped };
      }),
    );
  };

  const removeLine = (productId: number) => {
    setCart((prev) => prev.filter((line) => line.product.id !== productId));
  };

  const resetCartToDefaults = React.useCallback(() => {
    const s = settingsQuery.data?.settings;
    setCart([]);
    setDiscountType('NONE');
    setDiscountValue('0');
    setTaxEnabled(s?.defaultTaxEnabled ?? false);
    setTaxRate(String(s?.defaultTaxRate ?? 0));
    setPaymentMethod('TUNAI');
    setPaymentRef('');
    setPaidAmount('0');
  }, [settingsQuery.data]);

  const subtotal = React.useMemo(
    () => cart.reduce((sum, line) => sum + line.product.hargaJual * line.qty, 0),
    [cart],
  );

  const pricing = React.useMemo(
    () =>
      calculateTransactionTotals({
        subtotal,
        discountType,
        discountValue: Number(discountValue || 0),
        taxEnabled,
        taxRate: Number(taxRate || 0),
      }),
    [subtotal, discountType, discountValue, taxEnabled, taxRate],
  );

  const hasStockViolation = cart.some((line) => line.qty > line.product.stock || line.product.stock <= 0);
  const numericPaid = Number(paidAmount || 0);
  const changeAmount = paymentMethod === 'TUNAI' ? numericPaid - pricing.grandTotal : 0;
  const canPay =
    cart.length > 0 &&
    !hasStockViolation &&
    (paymentMethod !== 'TUNAI' || numericPaid >= pricing.grandTotal);

  const checkoutMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ transaction: TransactionDetailDto }>('/api/v1/transactions', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((l) => ({ productId: l.product.id, qty: l.qty })),
          discountType,
          discountValue: Number(discountValue || 0),
          taxEnabled,
          taxRate: Number(taxRate || 0),
          paymentMethod,
          paymentRef: paymentMethod === 'TUNAI' ? null : paymentRef.trim() || null,
          paidAmount: paymentMethod === 'TUNAI' ? numericPaid : pricing.grandTotal,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      setCompletedTrx(res.transaction);
      setReceiptOpen(true);
      resetCartToDefaults();
      toast.success(`Transaksi ${res.transaction.invoiceNumber} berhasil disimpan!`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal memproses transaksi.');
    },
  });

  const holdMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/held-carts', {
        method: 'POST',
        body: JSON.stringify({
          label: holdLabel.trim() || null,
          discountType,
          discountValue: Number(discountValue || 0),
          taxEnabled,
          taxRate: Number(taxRate || 0),
          items: cart.map((l) => ({ productId: l.product.id, qty: l.qty })),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['held-carts'] });
      setHoldModalOpen(false);
      setHoldLabel('');
      resetCartToDefaults();
      toast.success('Keranjang berhasil ditahan (shared).');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menahan keranjang.');
    },
  });

  const resumeMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<HeldCartResumeResponse>(`/api/v1/held-carts/${id}/resume`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['held-carts'] });
      setCart(res.items.map((i) => ({ product: i.product, qty: i.qty })));
      setDiscountType(res.discountType);
      setDiscountValue(String(res.discountValue));
      setTaxEnabled(res.taxEnabled);
      setTaxRate(String(res.taxRate));
      setHeldListOpen(false);
      if (res.warnings.length > 0) {
        for (const w of res.warnings) toast.warning(w, { duration: 6000 });
      } else {
        toast.success(`Keranjang${res.label ? ` "${res.label}"` : ''} dilanjutkan.`);
      }
      scanInputRef.current?.focus();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal melanjutkan keranjang.');
    },
  });

  const deleteHeldMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/v1/held-carts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['held-carts'] });
      toast.success('Slot keranjang tertunda dihapus.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menghapus slot.');
    },
  });

  const heldCount = heldCartsQuery.data?.items.length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Kasir (POS)</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Scan barcode atau kode harga, atur diskon/PPN, dan selesaikan pembayaran cepat.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setHeldListOpen(true)}>
            <Queue size={16} aria-hidden="true" />
            Keranjang Tertunda ({heldCount})
          </Button>
          <Button
            variant="secondary"
            disabled={cart.length === 0}
            onClick={() => {
              setHoldLabel('');
              setHoldModalOpen(true);
            }}
          >
            <PauseCircle size={16} aria-hidden="true" />
            Tahan Keranjang
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Kolom Kiri: Search/Scan & Keranjang */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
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
                      handleDualCodeLookup(scanInput);
                    }
                  }}
                  placeholder="Scan barcode / ketik kode harga atau nama produk..."
                  className="flex h-12 w-full rounded-md border border-[var(--color-input-border)] bg-white pl-10 pr-32 text-sm text-[var(--color-foreground)] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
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
                    aria-label="Scan barcode dengan kamera (mode berkelanjutan)"
                    title="Scan Kamera (Tetap Terbuka)"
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
                        Tidak ada hasil. Tekan Enter untuk resolusi kode exact.
                      </div>
                    ) : (
                      dropdownQuery.data.items.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          disabled={p.stock <= 0}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            addProductToCart(p);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--color-primary-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="truncate font-medium">{p.name}</div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {p.barcode ? <ProductCodePill type="barcode" value={p.barcode} /> : null}
                              {p.kodeHarga ? <ProductCodePill type="kode_harga" value={p.kodeHarga} /> : null}
                            </div>
                          </div>
                          <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                            <div className="font-semibold">{formatRupiah(p.hargaJual)}</div>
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
                <span>Keranjang Belanja</span>
                <span className="font-mono text-xs font-medium text-[var(--color-muted-foreground)] tabular-nums">
                  {cart.reduce((s, l) => s + l.qty, 0)} item
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {cart.length === 0 ? (
                <div className="rounded-md border border-dashed border-[var(--color-border)] py-16 text-center text-sm text-[var(--color-muted-foreground)]">
                  Keranjang masih kosong. Scan barcode atau ketik nama/kode produk di atas.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      <tr>
                        <th className="px-3 py-2.5">Produk</th>
                        <th className="px-3 py-2.5 text-center">Qty</th>
                        <th className="px-3 py-2.5 text-right">Subtotal</th>
                        <th className="px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] bg-white">
                      {cart.map((line) => {
                        const overStock = line.qty > line.product.stock;
                        return (
                          <tr
                            key={line.product.id}
                            className={cn(overStock ? 'bg-[var(--color-destructive-soft)]' : '')}
                          >
                            <td className="px-3 py-3">
                              <div className="font-medium text-[var(--color-foreground)]">
                                {line.product.name}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                {line.product.barcode ? (
                                  <ProductCodePill type="barcode" value={line.product.barcode} />
                                ) : null}
                                {line.product.kodeHarga ? (
                                  <ProductCodePill type="kode_harga" value={line.product.kodeHarga} />
                                ) : null}
                                <span className="font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
                                  @ {formatRupiah(line.product.hargaJual)}
                                </span>
                              </div>
                              {overStock ? (
                                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[var(--color-destructive-text)]">
                                  <WarningCircle size={13} weight="bold" aria-hidden="true" />
                                  Melebihi stok (tersisa {line.product.stock})
                                </p>
                              ) : null}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-9 w-9"
                                  aria-label={`Kurangi qty ${line.product.name}`}
                                  onClick={() => updateQty(line.product.id, line.qty - 1)}
                                >
                                  <Minus size={14} weight="bold" aria-hidden="true" />
                                </Button>
                                <div className="w-16">
                                  <NumericInput
                                    aria-label={`Qty ${line.product.name}`}
                                    className="h-9 px-2 text-center"
                                    min={1}
                                    value={line.qty}
                                    onChange={(e) => updateQty(line.product.id, Number(e.target.value))}
                                  />
                                </div>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-9 w-9"
                                  aria-label={`Tambah qty ${line.product.name}`}
                                  onClick={() => updateQty(line.product.id, line.qty + 1)}
                                >
                                  <Plus size={14} weight="bold" aria-hidden="true" />
                                </Button>
                              </div>
                              <div className="mt-0.5 text-center font-mono text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                                Stok: {line.product.stock}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right font-mono text-sm font-semibold tabular-nums">
                              {formatRupiah(line.product.hargaJual * line.qty)}
                            </td>
                            <td className="px-2 py-3 text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
                                aria-label={`Hapus ${line.product.name} dari keranjang`}
                                onClick={() => removeLine(line.product.id)}
                              >
                                <Trash size={15} aria-hidden="true" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Kolom Kanan: Ringkasan Harga & Pembayaran */}
        <div className="lg:col-span-5 xl:col-span-4">
          <Card className="sticky top-20">
            <CardHeader className="pb-3">
              <CardTitle>Pembayaran</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Breakdown */}
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted-foreground)]">Subtotal</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatRupiah(pricing.subtotal)}
                  </span>
                </div>

                {/* Diskon per transaksi */}
                <div className="space-y-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
                      Diskon
                    </span>
                    <div className="flex rounded-md border border-[var(--color-input-border)] bg-white p-0.5 text-xs">
                      {(['NONE', 'NOMINAL', 'PERCENT'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setDiscountType(t);
                            if (t === 'NONE') setDiscountValue('0');
                          }}
                          className={cn(
                            'cursor-pointer rounded px-2 py-0.5 font-medium transition-colors',
                            discountType === t
                              ? 'bg-[var(--color-primary-cta)] text-white'
                              : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]',
                          )}
                        >
                          {t === 'NONE' ? 'Tidak' : t === 'NOMINAL' ? 'Rp' : '%'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {discountType !== 'NONE' ? (
                    <div className="flex items-center gap-2">
                      <NumericInput
                        aria-label="Nilai diskon"
                        prefix={discountType === 'NOMINAL' ? 'Rp' : undefined}
                        min={0}
                        max={discountType === 'PERCENT' ? 100 : undefined}
                        className="h-9"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                      />
                      <span className="shrink-0 font-mono text-xs text-[var(--color-destructive-text)] tabular-nums">
                        -{formatRupiah(pricing.discountAmount)}
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* PPN Opsional */}
                <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-2.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={taxEnabled}
                      onChange={(e) => setTaxEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[var(--color-primary-cta)]"
                    />
                    PPN (%)
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="w-16">
                      <NumericInput
                        aria-label="Tarif PPN persen"
                        min={0}
                        max={100}
                        disabled={!taxEnabled}
                        className="h-8 px-2 text-center text-xs"
                        value={taxRate}
                        onChange={(e) => setTaxRate(e.target.value)}
                      />
                    </div>
                    <span className="w-20 text-right font-mono text-xs tabular-nums">
                      {formatRupiah(pricing.taxAmount)}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between border-t border-[var(--color-border)] pt-3">
                  <span className="text-sm font-semibold">Grand Total</span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-[var(--color-primary-cta)]">
                    {formatRupiah(pricing.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Metode Pembayaran */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
                  Metode Pembayaran
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] p-1">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={cn(
                        'cursor-pointer rounded py-1.5 text-xs font-semibold transition-colors',
                        paymentMethod === m
                          ? 'bg-white text-[var(--color-primary-cta)] shadow-xs'
                          : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]',
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'TUNAI' ? (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="pos-paid" className="text-xs font-medium text-[var(--color-muted-foreground)]">
                        Uang Diterima
                      </label>
                      <button
                        type="button"
                        onClick={() => setPaidAmount('0')}
                        className="cursor-pointer text-xs font-medium text-[var(--color-muted-foreground)] hover:underline"
                      >
                        Reset
                      </button>
                    </div>
                    <NumericInput
                      id="pos-paid"
                      prefix="Rp"
                      min={0}
                      className="h-12 text-xl font-bold"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                    />
                  </div>

                  {/* Quick pay buttons: Uang Pas + additive increments */}
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaidAmount(String(pricing.grandTotal))}
                    >
                      Uang Pas
                    </Button>
                    {QUICK_PAY_INCREMENTS.map((inc) => (
                      <Button
                        key={inc}
                        variant="secondary"
                        size="sm"
                        className="font-mono tabular-nums"
                        onClick={() => setPaidAmount(String(numericPaid + inc))}
                      >
                        +{inc / 1000}rb
                      </Button>
                    ))}
                  </div>

                  <div
                    className={cn(
                      'flex items-center justify-between rounded-md border px-3 py-2.5',
                      changeAmount >= 0
                        ? 'border-emerald-200 bg-[var(--color-primary-soft)] text-emerald-900'
                        : 'border-red-200 bg-[var(--color-destructive-soft)] text-[var(--color-destructive-text)]',
                    )}
                  >
                    <span className="text-xs font-semibold uppercase">
                      {changeAmount >= 0 ? 'Kembalian' : 'Kurang'}
                    </span>
                    <span className="font-mono text-lg font-bold tabular-nums">
                      {formatRupiah(Math.abs(changeAmount))}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label htmlFor="pos-ref" className="text-xs font-medium text-[var(--color-muted-foreground)]">
                    Referensi / Catatan Pembayaran (Opsional)
                  </label>
                  <Input
                    id="pos-ref"
                    placeholder="mis. No. ref QRIS / EDC / transfer"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                  />
                </div>
              )}

              <Button
                size="lg"
                className="w-full"
                disabled={!canPay || checkoutMutation.isPending}
                onClick={() => checkoutMutation.mutate()}
              >
                {checkoutMutation.isPending ? 'Memproses...' : 'Bayar & Simpan'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal Disambiguasi kode_harga duplikat */}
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
                disabled={p.stock <= 0}
                onClick={() => {
                  addProductToCart(p);
                  setDisambiguateOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-white p-3 text-left transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="space-y-1">
                  <div className="font-medium">{p.name}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.kodeHarga ? <ProductCodePill type="kode_harga" value={p.kodeHarga} /> : null}
                    {p.barcode ? <ProductCodePill type="barcode" value={p.barcode} /> : null}
                  </div>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <div className="text-sm font-bold">{formatRupiah(p.hargaJual)}</div>
                  <div className="text-[var(--color-muted-foreground)]">Stok: {p.stock}</div>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Tahan Keranjang */}
      <Dialog open={holdModalOpen} onOpenChange={setHoldModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tahan Keranjang</DialogTitle>
            <DialogDescription>
              Disimpan bersama di database (semua kasir dapat melanjutkan). Stok tidak dikunci.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              holdMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="hold-label" className="text-sm font-medium">
                Label / Nama Pelanggan (Opsional)
              </label>
              <Input
                id="hold-label"
                autoFocus
                placeholder="mis. Ibu Baju Biru"
                value={holdLabel}
                onChange={(e) => setHoldLabel(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setHoldModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={holdMutation.isPending}>
                {holdMutation.isPending ? 'Menyimpan...' : 'Simpan Hold Cart'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Daftar Hold Cart Shared */}
      <Dialog open={heldListOpen} onOpenChange={setHeldListOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Keranjang Tertunda (Shared)</DialogTitle>
            <DialogDescription>
              Seluruh slot tersimpan di server dan bisa dilanjutkan oleh kasir mana pun.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {heldCartsQuery.isLoading ? (
              <p className="py-8 text-center text-sm text-[var(--color-muted-foreground)]">
                Memuat slot...
              </p>
            ) : !heldCartsQuery.data?.items.length ? (
              <p className="py-8 text-center text-sm text-[var(--color-muted-foreground)]">
                Tidak ada keranjang tertunda.
              </p>
            ) : (
              heldCartsQuery.data.items.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-col justify-between gap-3 rounded-md border border-[var(--color-border)] bg-white p-3 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[var(--color-foreground)]">
                      {slot.label ?? `Slot #${slot.id}`}
                    </div>
                    <div className="text-xs text-[var(--color-muted-foreground)]">
                      Oleh {slot.createdByName} · {formatWitaDateTime(slot.createdAt)}
                    </div>
                    <div className="font-mono text-xs tabular-nums">
                      {slot.itemCount} produk ({slot.totalQty} qty) · Est.{' '}
                      <strong>{formatRupiah(slot.estimatedSubtotal)}</strong>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      size="sm"
                      disabled={resumeMutation.isPending}
                      onClick={() => resumeMutation.mutate(slot.id)}
                    >
                      Lanjutkan
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
                      aria-label={`Hapus slot ${slot.label ?? slot.id}`}
                      onClick={() => deleteHeldMutation.mutate(slot.id)}
                    >
                      <Trash size={15} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Preview & Cetak Struk 58mm */}
      <Receipt58mmModal
        open={receiptOpen}
        onOpenChange={(o) => {
          setReceiptOpen(o);
          if (!o) scanInputRef.current?.focus();
        }}
        title="Transaksi Berhasil — Struk 58mm"
        closeLabel="Transaksi Baru"
        receipt={
          completedTrx
            ? {
                store: completedTrx.store,
                invoiceNumber: completedTrx.invoiceNumber,
                createdAt: completedTrx.createdAt,
                cashierName: completedTrx.cashierName,
                status: completedTrx.status,
                voidReason: completedTrx.voidReason,
                items: completedTrx.items,
                subtotal: completedTrx.subtotal,
                discountType: completedTrx.discountType,
                discountValue: completedTrx.discountValue,
                discountAmount: completedTrx.discountAmount,
                taxEnabled: completedTrx.taxEnabled,
                taxRate: completedTrx.taxRate,
                taxAmount: completedTrx.taxAmount,
                grandTotal: completedTrx.grandTotal,
                paymentMethod: completedTrx.paymentMethod,
                paymentRef: completedTrx.paymentRef,
                paidAmount: completedTrx.paidAmount,
                changeAmount: completedTrx.changeAmount,
              }
            : null
        }
      />
      <CameraScannerModal
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        mode="continuous"
        title="Scanner Kamera Kasir (POS)"
        onScan={(code) => {
          void handleDualCodeLookup(code);
        }}
      />
    </div>
  );
}
