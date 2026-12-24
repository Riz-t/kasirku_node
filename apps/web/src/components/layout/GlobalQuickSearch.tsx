import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ClockCounterClockwise,
  MagnifyingGlass,
  Package,
  Receipt,
  Truck,
} from '@phosphor-icons/react';
import {
  formatRupiah,
  type UniversalSearchResponse,
} from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ProductCodePill } from '@/components/shared/ProductCodePill';

interface FlatEntry {
  key: string;
  group: 'Produk' | 'Transaksi' | 'Pembelian' | 'Supplier';
  to: string;
  render: () => React.ReactNode;
}

export interface GlobalQuickSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalQuickSearch({ open, onOpenChange }: GlobalQuickSearchProps) {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState('');
  const debouncedQuery = useDebounce(query.trim(), 500);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const searchQuery = useQuery({
    queryKey: ['global-search', debouncedQuery],
    queryFn: () =>
      apiFetch<UniversalSearchResponse>(`/api/v1/search?q=${encodeURIComponent(debouncedQuery)}`),
    enabled: open && debouncedQuery.length > 0,
    staleTime: 10_000,
  });

  const entries = React.useMemo<FlatEntry[]>(() => {
    const data = searchQuery.data;
    if (!data) return [];
    const list: FlatEntry[] = [];

    for (const p of data.products) {
      list.push({
        key: `product-${p.id}`,
        group: 'Produk',
        to: `/products?edit=${p.id}`,
        render: () => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="truncate font-medium text-[var(--color-foreground)]">{p.name}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {p.barcode ? <ProductCodePill type="barcode" value={p.barcode} /> : null}
                {p.kodeHarga ? <ProductCodePill type="kode_harga" value={p.kodeHarga} /> : null}
              </div>
            </div>
            <div className="shrink-0 text-right font-mono text-xs tabular-nums">
              <div className="font-semibold text-[var(--color-foreground)]">
                {formatRupiah(p.hargaJual)}
              </div>
              <div className="text-[var(--color-muted-foreground)]">Stok: {p.stock}</div>
            </div>
          </div>
        ),
      });
    }

    for (const t of data.transactions) {
      list.push({
        key: `trx-${t.id}`,
        group: 'Transaksi',
        to: `/transactions/${t.id}`,
        render: () => (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold">{t.invoiceNumber}</span>
              <Badge variant={t.status === 'VOIDED' ? 'destructive' : 'success'}>
                {t.status}
              </Badge>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {formatRupiah(t.grandTotal)}
            </span>
          </div>
        ),
      });
    }

    for (const pb of data.purchases) {
      list.push({
        key: `pb-${pb.id}`,
        group: 'Pembelian',
        to: `/purchases/${pb.id}`,
        render: () => (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold">{pb.purchaseNumber}</div>
              <div className="truncate text-xs text-[var(--color-muted-foreground)]">
                Supplier: {pb.supplierName ?? 'Tanpa Supplier'}
              </div>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {formatRupiah(pb.totalAmount)}
            </span>
          </div>
        ),
      });
    }

    for (const s of data.suppliers) {
      list.push({
        key: `sup-${s.id}`,
        group: 'Supplier',
        to: `/suppliers?search=${encodeURIComponent(s.name)}`,
        render: () => <span className="font-medium">{s.name}</span>,
      });
    }

    return list;
  }, [searchQuery.data]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [entries]);

  const handleSelect = (entry: FlatEntry) => {
    onOpenChange(false);
    navigate(entry.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (entries.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % entries.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? entries.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = entries[activeIndex];
      if (target) handleSelect(target);
    }
  };

  const groupIcon = (group: FlatEntry['group']) => {
    switch (group) {
      case 'Produk':
        return <Package size={13} aria-hidden="true" />;
      case 'Transaksi':
        return <Receipt size={13} aria-hidden="true" />;
      case 'Pembelian':
        return <ClockCounterClockwise size={13} aria-hidden="true" />;
      case 'Supplier':
        return <Truck size={13} aria-hidden="true" />;
    }
  };

  const groups: FlatEntry['group'][] = ['Produk', 'Transaksi', 'Pembelian', 'Supplier'];
  let runningIdx = 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Pencarian Cepat KasirKu</DialogTitle>
        <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 pr-12">
          <MagnifyingGlass size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Cari produk, barcode, kode harga, nota TRX/PB, atau supplier..."
            className="h-12 w-full bg-transparent text-sm text-[var(--color-foreground)] placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="px-3 py-8 text-center text-xs text-[var(--color-muted-foreground)]">
              Ketik kata kunci pencarian. Gunakan panah atas/bawah dan <kbd className="rounded border px-1 font-mono">Enter</kbd> untuk membuka hasil.
            </div>
          ) : searchQuery.isFetching || query.trim() !== debouncedQuery ? (
            <div className="px-3 py-8 text-center text-xs text-[var(--color-muted-foreground)]">
              Mencari di seluruh modul...
            </div>
          ) : entries.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-[var(--color-muted-foreground)]">
              Tidak ada hasil untuk &ldquo;{debouncedQuery}&rdquo;.
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => {
                const groupItems = entries.filter((item) => item.group === group);
                if (groupItems.length === 0) return null;
                return (
                  <div key={group} className="space-y-1">
                    <div className="flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {groupIcon(group)}
                      <span>{group}</span>
                    </div>
                    {groupItems.map((entry) => {
                      const idx = runningIdx++;
                      const isActive = idx === activeIndex;
                      return (
                        <button
                          key={entry.key}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelect(entry)}
                          className={cn(
                            'w-full cursor-pointer rounded-md px-3 py-2 text-left text-sm transition-colors',
                            isActive ? 'bg-[var(--color-primary-soft)]' : 'hover:bg-slate-50',
                          )}
                        >
                          {entry.render()}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-muted)]/60 px-4 py-2 text-[11px] text-[var(--color-muted-foreground)]">
          <span className="flex items-center gap-2">
            <kbd className="rounded border border-[var(--color-border)] bg-white px-1 font-mono">↑↓</kbd> Navigasi
            <kbd className="rounded border border-[var(--color-border)] bg-white px-1 font-mono">Enter</kbd> Pilih
          </span>
          <span>
            <kbd className="rounded border border-[var(--color-border)] bg-white px-1 font-mono">Esc</kbd> Tutup
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
