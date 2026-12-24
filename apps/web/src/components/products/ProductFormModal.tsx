import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Check, Plus, X } from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { CategoryDto, ProductDto } from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FormErrorSummary, type FieldErrorEntry } from '@/components/shared/FormErrorSummary';
import { NumericInput } from '@/components/shared/NumericInput';
import { CameraScannerModal } from '@/components/scanner/CameraScannerModal';
import { useHidScannerHandler } from '@/components/scanner/HidScannerContext';

export interface ProductFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductDto | null;
  categories: CategoryDto[];
}

export function ProductFormModal({
  open,
  onOpenChange,
  product,
  categories,
}: ProductFormModalProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const errorSummaryRef = React.useRef<HTMLDivElement>(null);

  const [name, setName] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [kodeHarga, setKodeHarga] = React.useState('');
  const [barcode, setBarcode] = React.useState('');
  const [hargaBeli, setHargaBeli] = React.useState('0');
  const [hargaJual, setHargaJual] = React.useState('');
  const [stock, setStock] = React.useState('0');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  // Quick "+" create category inline (Admin only) & camera scanner
  const [quickCatOpen, setQuickCatOpen] = React.useState(false);
  const [quickCatName, setQuickCatName] = React.useState('');
  const [cameraOpen, setCameraOpen] = React.useState(false);

  // Prioritas 30: saat modal Form Produk terbuka, scan HID mengisi barcode TANPA auto-submit
  useHidScannerHandler(
    (code) => {
      setBarcode(code);
      toast.info(`Barcode diisi: ${code}`);
    },
    30,
    open && !cameraOpen,
  );

  React.useEffect(() => {
    if (open) {
      setFieldErrors({});
      setQuickCatOpen(false);
      setQuickCatName('');
      if (product) {
        setName(product.name);
        setCategoryId(product.categoryId ? String(product.categoryId) : '');
        setKodeHarga(product.kodeHarga ?? '');
        setBarcode(product.barcode ?? '');
        setHargaBeli(String(product.hargaBeli));
        setHargaJual(String(product.hargaJual));
        setStock(String(product.stock));
      } else {
        setName('');
        setCategoryId('');
        setKodeHarga('');
        setBarcode('');
        setHargaBeli('0');
        setHargaJual('');
        setStock('0');
      }
    }
  }, [open, product]);

  const quickCatMutation = useMutation({
    mutationFn: (catName: string) =>
      apiFetch<{ category: CategoryDto }>('/api/v1/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setCategoryId(String(res.category.id));
      setQuickCatName('');
      setQuickCatOpen(false);
      toast.success(`Kategori "${res.category.name}" ditambahkan & dipilih.`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menambah kategori.');
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        categoryId: categoryId ? Number(categoryId) : null,
        kodeHarga: kodeHarga.trim() || null,
        barcode: barcode.trim() || null,
        hargaBeli: Number(hargaBeli || 0),
        hargaJual: Number(hargaJual),
        stock: Number(stock || 0),
      };
      if (product) {
        return apiFetch<{ product: ProductDto }>(`/api/v1/products/${product.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch<{ product: ProductDto }>('/api/v1/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      onOpenChange(false);
      toast.success(product ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.');
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        if (err.code === 'BARCODE_EXISTS') {
          setFieldErrors({ barcode: err.message });
          window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
          return;
        }
        toast.error(err.message);
      } else {
        toast.error('Gagal menyimpan produk.');
      }
    },
  });

  const summaryErrors: FieldErrorEntry[] = Object.entries(fieldErrors).map(([key, message]) => {
    const labelMap: Record<string, { fieldId: string; label: string }> = {
      name: { fieldId: 'prod-name', label: 'Nama Produk' },
      barcode: { fieldId: 'prod-barcode', label: 'Barcode' },
      hargaBeli: { fieldId: 'prod-harga-beli', label: 'Harga Beli' },
      hargaJual: { fieldId: 'prod-harga-jual', label: 'Harga Jual' },
      stock: { fieldId: 'prod-stock', label: 'Stok' },
    };
    const meta = labelMap[key] ?? { fieldId: `prod-${key}`, label: key };
    return { ...meta, message };
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Nama produk wajib diisi.';
    if (hargaJual === '' || Number(hargaJual) < 0 || !Number.isFinite(Number(hargaJual))) {
      errs.hargaJual = 'Harga jual wajib diisi dan tidak boleh negatif.';
    }
    if (Number(hargaBeli || 0) < 0) errs.hargaBeli = 'Harga beli tidak boleh negatif.';
    if (Number(stock || 0) < 0) errs.stock = 'Stok tidak boleh negatif.';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }

    setFieldErrors({});
    saveMutation.mutate();
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{product ? 'Edit Produk' : 'Tambah Produk Baru'}</DialogTitle>
          <DialogDescription>
            Mendukung dual-code: barcode unik (opsional) dan kode harga (opsional, boleh duplikat).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormErrorSummary ref={errorSummaryRef} errors={summaryErrors} />

          <div className="space-y-1.5">
            <label htmlFor="prod-name" className="text-sm font-medium">
              Nama Produk <span className="text-[var(--color-destructive)]">*</span>
            </label>
            <Input
              id="prod-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'prod-name-err' : undefined}
              placeholder="mis. Indomie Goreng Original"
            />
            {fieldErrors.name ? (
              <p id="prod-name-err" className="text-xs text-[var(--color-destructive-text)]">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prod-category" className="text-sm font-medium">
              Kategori
            </label>
            <div className="flex gap-2">
              <select
                id="prod-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="flex h-10 flex-1 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
              >
                <option value="">Tanpa Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {isAdmin ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Tambah kategori cepat"
                  title="Tambah kategori cepat"
                  onClick={() => setQuickCatOpen((prev) => !prev)}
                >
                  {quickCatOpen ? <X size={16} aria-hidden="true" /> : <Plus size={16} weight="bold" aria-hidden="true" />}
                </Button>
              ) : null}
            </div>

            {isAdmin && quickCatOpen ? (
              <div className="mt-2 flex gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-2">
                <Input
                  autoFocus
                  className="h-8 text-xs"
                  placeholder="Nama kategori baru..."
                  value={quickCatName}
                  onChange={(e) => setQuickCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (quickCatName.trim()) quickCatMutation.mutate(quickCatName.trim());
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={quickCatMutation.isPending || !quickCatName.trim()}
                  onClick={() => quickCatMutation.mutate(quickCatName.trim())}
                >
                  <Check size={14} weight="bold" aria-hidden="true" />
                  Simpan
                </Button>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="prod-kode-harga" className="text-sm font-medium">
                Kode Harga
              </label>
              <Input
                id="prod-kode-harga"
                className="font-mono"
                value={kodeHarga}
                onChange={(e) => setKodeHarga(e.target.value)}
                placeholder="mis. KH-3500"
              />
              <p className="text-[11px] text-[var(--color-muted-foreground)]">
                Opsional, boleh sama antar produk.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-barcode" className="text-sm font-medium">
                Barcode
              </label>
              <div className="flex gap-2">
                <Input
                  id="prod-barcode"
                  data-hid-target="true"
                  className="font-mono"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    // Cegah auto-submit form saat scanner fisik HID menekan Enter
                    if (e.key === 'Enter') e.preventDefault();
                  }}
                  aria-invalid={Boolean(fieldErrors.barcode)}
                  aria-describedby={fieldErrors.barcode ? 'prod-barcode-err' : undefined}
                  placeholder="mis. 8998866200317"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Scan barcode produk dengan kamera"
                  title="Scan Barcode (Auto-tutup)"
                  onClick={() => setCameraOpen(true)}
                >
                  <Camera size={16} weight="bold" aria-hidden="true" />
                </Button>
              </div>
              {fieldErrors.barcode ? (
                <p id="prod-barcode-err" className="text-xs text-[var(--color-destructive-text)]">
                  {fieldErrors.barcode}
                </p>
              ) : (
                <p className="text-[11px] text-[var(--color-muted-foreground)]">
                  Opsional, unik di antara produk aktif.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="prod-harga-beli" className="text-sm font-medium">
                Harga Beli
              </label>
              <NumericInput
                id="prod-harga-beli"
                prefix="Rp"
                min={0}
                value={hargaBeli}
                onChange={(e) => setHargaBeli(e.target.value)}
                aria-invalid={Boolean(fieldErrors.hargaBeli)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-harga-jual" className="text-sm font-medium">
                Harga Jual <span className="text-[var(--color-destructive)]">*</span>
              </label>
              <NumericInput
                id="prod-harga-jual"
                prefix="Rp"
                min={0}
                value={hargaJual}
                onChange={(e) => setHargaJual(e.target.value)}
                aria-invalid={Boolean(fieldErrors.hargaJual)}
                aria-describedby={fieldErrors.hargaJual ? 'prod-harga-jual-err' : undefined}
              />
              {fieldErrors.hargaJual ? (
                <p id="prod-harga-jual-err" className="text-xs text-[var(--color-destructive-text)]">
                  {fieldErrors.hargaJual}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-stock" className="text-sm font-medium">
                Stok
              </label>
              <NumericInput
                id="prod-stock"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                aria-invalid={Boolean(fieldErrors.stock)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : product ? 'Simpan Perubahan' : 'Simpan Produk'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <CameraScannerModal
      open={cameraOpen}
      onOpenChange={setCameraOpen}
      mode="single"
      title="Scan Barcode Produk"
      onScan={(code) => {
        setBarcode(code);
        toast.success(`Barcode terbaca: ${code}`);
      }}
    />
    </>
  );
}
