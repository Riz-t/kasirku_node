import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatReceiptLines, type StoreSettingsDto } from '@kasirku/shared';
import { toast } from 'sonner';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Printer } from '@phosphor-icons/react';
import { escposManager } from '@/lib/escposPrinter';
import { Badge } from '@/components/ui/badge';
import { NumericInput } from '@/components/shared/NumericInput';
import { PrinterManagerModal } from '@/components/receipt/PrinterManagerModal';

export function SettingsPage() {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['settings', 'admin'],
    queryFn: () => apiFetch<{ settings: StoreSettingsDto }>('/api/v1/settings'),
  });

  const [storeName, setStoreName] = React.useState('');
  const [storeAddress, setStoreAddress] = React.useState('');
  const [storePhone, setStorePhone] = React.useState('');
  const [receiptFooter, setReceiptFooter] = React.useState('');
  const [defaultTaxEnabled, setDefaultTaxEnabled] = React.useState(false);
  const [defaultTaxRate, setDefaultTaxRate] = React.useState('11');
  const [printerModalOpen, setPrinterModalOpen] = React.useState(false);
  const printerState = React.useSyncExternalStore(
    escposManager.subscribe,
    escposManager.getSnapshot,
    escposManager.getSnapshot,
  );

  React.useEffect(() => {
    const s = settingsQuery.data?.settings;
    if (s) {
      setStoreName(s.storeName);
      setStoreAddress(s.storeAddress ?? '');
      setStorePhone(s.storePhone ?? '');
      setReceiptFooter(s.receiptFooter ?? '');
      setDefaultTaxEnabled(s.defaultTaxEnabled);
      setDefaultTaxRate(String(s.defaultTaxRate));
    }
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ settings: StoreSettingsDto }>('/api/v1/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          storeName: storeName.trim(),
          storeAddress: storeAddress.trim() || null,
          storePhone: storePhone.trim() || null,
          receiptFooter: receiptFooter.trim() || null,
          defaultTaxEnabled,
          defaultTaxRate: Number(defaultTaxRate || 0),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Pengaturan toko berhasil disimpan.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menyimpan pengaturan.');
    },
  });

  const previewLines = React.useMemo(
    () =>
      formatReceiptLines({
        store: {
          storeName: storeName.trim() || 'Nama Toko',
          storeAddress: storeAddress.trim() || null,
          storePhone: storePhone.trim() || null,
          receiptFooter: receiptFooter.trim() || null,
        },
        invoiceNumber: 'TRX-20261224-0001',
        createdAt: new Date(),
        cashierName: 'Kasir Demo',
        status: 'COMPLETED',
        items: [{ productName: 'Indomie Goreng Original', qty: 2, unitPrice: 3500, subtotal: 7000 }],
        subtotal: 7000,
        discountType: 'NONE',
        discountValue: 0,
        discountAmount: 0,
        taxEnabled: defaultTaxEnabled,
        taxRate: defaultTaxEnabled ? Number(defaultTaxRate || 0) : 0,
        taxAmount: defaultTaxEnabled ? Math.round((7000 * Number(defaultTaxRate || 0)) / 100) : 0,
        grandTotal:
          7000 + (defaultTaxEnabled ? Math.round((7000 * Number(defaultTaxRate || 0)) / 100) : 0),
        paymentMethod: 'TUNAI',
        paidAmount: 10000,
        changeAmount:
          10000 -
          (7000 + (defaultTaxEnabled ? Math.round((7000 * Number(defaultTaxRate || 0)) / 100) : 0)),
      }),
    [storeName, storeAddress, storePhone, receiptFooter, defaultTaxEnabled, defaultTaxRate],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) {
      toast.error('Nama toko wajib diisi.');
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pengaturan Toko</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Atur identitas header/footer struk thermal 58mm dan default Pajak/PPN di POS.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Identitas Toko & Default PPN</CardTitle>
            <CardDescription>Setiap perubahan dicatat otomatis ke Audit Log.</CardDescription>
          </CardHeader>
          <CardContent>
            {settingsQuery.isLoading ? (
              <p className="text-sm text-[var(--color-muted-foreground)]">Memuat pengaturan...</p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="store-name" className="text-sm font-medium">
                    Nama Toko
                  </label>
                  <Input
                    id="store-name"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="mis. Toko KasirKu"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="store-phone" className="text-sm font-medium">
                    Nomor Telepon / HP (Opsional)
                  </label>
                  <Input
                    id="store-phone"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    placeholder="mis. 0812-3456-7890"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="store-address" className="text-sm font-medium">
                    Alamat Toko (Opsional)
                  </label>
                  <textarea
                    id="store-address"
                    rows={2}
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    placeholder="Jl. Contoh No. 12, Makassar"
                    className="w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm text-[var(--color-foreground)] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="receipt-footer" className="text-sm font-medium">
                    Footer Struk 58mm (Opsional)
                  </label>
                  <textarea
                    id="receipt-footer"
                    rows={3}
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                    placeholder="Terima kasih telah berbelanja!"
                    className="w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm text-[var(--color-foreground)] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
                  />
                </div>

                <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={defaultTaxEnabled}
                        onChange={(e) => setDefaultTaxEnabled(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 accent-[var(--color-primary-cta)]"
                      />
                      Aktifkan PPN secara default di POS
                    </label>
                    <div className="flex items-center gap-2">
                      <label htmlFor="tax-rate" className="text-xs font-medium text-[var(--color-muted-foreground)]">
                        Tarif PPN (%)
                      </label>
                      <div className="w-24">
                        <NumericInput
                          id="tax-rate"
                          min={0}
                          max={100}
                          value={defaultTaxRate}
                          onChange={(e) => setDefaultTaxRate(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Printer size={18} weight="bold" aria-hidden="true" />
                Printer Thermal 58mm
              </CardTitle>
              <CardDescription>Pairing WebSerial/WebUSB ESC/POS atau fallback browser.</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-2">
              <Badge variant={printerState.mode === 'disconnected' ? 'default' : 'success'}>
                {printerState.mode === 'disconnected'
                  ? 'Fallback Browser'
                  : printerState.deviceLabel ?? printerState.mode.toUpperCase()}
              </Badge>
              <Button variant="outline" size="sm" onClick={() => setPrinterModalOpen(true)}>
                Kelola Printer
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Preview Struk Thermal 58mm</CardTitle>
              <CardDescription>Pratinjau langsung lebar 32 karakter/baris.</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <pre className="w-[264px] overflow-x-auto rounded border border-dashed border-slate-300 bg-white p-3 font-mono text-[11px] leading-[1.35] text-black tabular-nums shadow-sm">
                {previewLines.join('\n')}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>

      <PrinterManagerModal open={printerModalOpen} onOpenChange={setPrinterModalOpen} />
    </div>
  );
}
