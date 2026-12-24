import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { useSearchParams } from 'react-router-dom';
import { Folders, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  LOW_STOCK_THRESHOLD,
  formatRupiah,
  type CategoryDto,
  type PaginatedResponse,
  type ProductDto,
} from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ProductCodePill } from '@/components/shared/ProductCodePill';
import { SearchWithDropdown } from '@/components/shared/SearchWithDropdown';
import { SortableHeader } from '@/components/shared/SortableHeader';
import { CategoryManagerModal } from '@/components/products/CategoryManagerModal';
import { ProductFormModal } from '@/components/products/ProductFormModal';

export function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = React.useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 500);

  const categoryId = searchParams.get('categoryId') ?? '';
  const stockStatus = searchParams.get('stockStatus') ?? 'all';
  const hasBarcode = searchParams.get('hasBarcode') ?? 'all';
  const sortBy = searchParams.get('sortBy') ?? 'updatedAt';
  const sortDir = (searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const editParam = searchParams.get('edit');

  // Sync external ?search= changes back into input
  React.useEffect(() => {
    const paramVal = searchParams.get('search') ?? '';
    setSearchInput((prev) => (prev !== paramVal ? paramVal : prev));
  }, [searchParams]);

  // Sync debounced search input to URL
  React.useEffect(() => {
    const current = searchParams.get('search') ?? '';
    const trimmed = debouncedSearch.trim();
    if (trimmed === current) return;
    const next = new URLSearchParams(searchParams);
    if (trimmed) next.set('search', trimmed);
    else next.delete('search');
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, searchParams, setSearchParams]);

  const updateParam = React.useCallback(
    (key: string, value: string, defaultVal = '') => {
      const next = new URLSearchParams(searchParams);
      if (value && value !== defaultVal) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.set('page', '1');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleSort = React.useCallback(
    (field: string) => {
      const next = new URLSearchParams(searchParams);
      const nextDir = sortBy === field && sortDir === 'asc' ? 'desc' : 'asc';
      next.set('sortBy', field);
      next.set('sortDir', nextDir);
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, sortBy, sortDir],
  );

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(
    searchParams.get('search') ||
      categoryId ||
      stockStatus !== 'all' ||
      hasBarcode !== 'all',
  );

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ items: CategoryDto[] }>('/api/v1/categories'),
  });

  const queryString = React.useMemo(() => {
    const p = new URLSearchParams();
    p.set('page', String(page));
    p.set('pageSize', '15');
    p.set('sortBy', sortBy);
    p.set('sortDir', sortDir);
    if (searchParams.get('search')) p.set('search', searchParams.get('search')!);
    if (categoryId) p.set('categoryId', categoryId);
    if (stockStatus !== 'all') p.set('stockStatus', stockStatus);
    if (hasBarcode !== 'all') p.set('hasBarcode', hasBarcode);
    return p.toString();
  }, [page, sortBy, sortDir, searchParams, categoryId, stockStatus, hasBarcode]);

  const productsQuery = useQuery({
    queryKey: ['products', queryString],
    queryFn: () => apiFetch<PaginatedResponse<ProductDto>>(`/api/v1/products?${queryString}`),
  });

  // Dropdown preview query
  const dropdownQuery = useQuery({
    queryKey: ['products-dropdown', debouncedSearch.trim()],
    queryFn: () =>
      apiFetch<PaginatedResponse<ProductDto>>(
        `/api/v1/products?page=1&pageSize=6&search=${encodeURIComponent(debouncedSearch.trim())}`,
      ),
    enabled: debouncedSearch.trim().length > 0,
  });

  // Modals
  const [catModalOpen, setCatModalOpen] = React.useState(false);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductDto | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProductDto | null>(null);

  // Auto-open edit modal when navigated via ?edit=<id> (e.g. Ctrl+K or HID redirect)
  const editFetchQuery = useQuery({
    queryKey: ['product-edit', editParam],
    queryFn: () => apiFetch<{ product: ProductDto }>(`/api/v1/products/${editParam}`),
    enabled: Boolean(editParam && /^\d+$/.test(editParam)),
    retry: false,
  });

  React.useEffect(() => {
    if (editParam && editFetchQuery.data?.product) {
      setEditingProduct(editFetchQuery.data.product);
      setFormOpen(true);
    } else if (editParam && editFetchQuery.isError) {
      toast.error('Produk tidak ditemukan atau sudah dihapus.');
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  }, [editParam, editFetchQuery.data, editFetchQuery.isError, searchParams, setSearchParams]);

  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open);
    if (!open && editParam) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/v1/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setDeleteTarget(null);
      toast.success('Produk berhasil dihapus (soft-delete).');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menghapus produk.');
    },
  });

  const columns = React.useMemo<ColumnDef<ProductDto>[]>(
    () => [
      {
        accessorKey: 'name',
        header: () => (
          <SortableHeader
            label="Produk"
            field="name"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="space-y-1">
              <div className="font-medium text-[var(--color-foreground)]">{item.name}</div>
              <div className="text-xs text-[var(--color-muted-foreground)]">
                {item.categoryName ?? 'Tanpa Kategori'}
              </div>
            </div>
          );
        },
      },
      {
        id: 'codes',
        header: 'Kode Produk',
        cell: ({ row }) => {
          const item = row.original;
          if (!item.barcode && !item.kodeHarga) {
            return <span className="text-xs text-slate-400">—</span>;
          }
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {item.barcode ? <ProductCodePill type="barcode" value={item.barcode} /> : null}
              {item.kodeHarga ? <ProductCodePill type="kode_harga" value={item.kodeHarga} /> : null}
            </div>
          );
        },
      },
      {
        accessorKey: 'hargaBeli',
        header: () => (
          <div className="text-right">
            <SortableHeader
              label="Harga Beli"
              field="hargaBeli"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="right"
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-sm tabular-nums text-[var(--color-muted-foreground)]">
            {formatRupiah(row.original.hargaBeli)}
          </div>
        ),
      },
      {
        accessorKey: 'hargaJual',
        header: () => (
          <div className="text-right">
            <SortableHeader
              label="Harga Jual"
              field="hargaJual"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="right"
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-sm font-semibold tabular-nums text-[var(--color-foreground)]">
            {formatRupiah(row.original.hargaJual)}
          </div>
        ),
      },
      {
        accessorKey: 'stock',
        header: () => (
          <div className="text-right">
            <SortableHeader
              label="Stok"
              field="stock"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="right"
            />
          </div>
        ),
        cell: ({ row }) => {
          const s = row.original.stock;
          return (
            <div className="text-right">
              {s === 0 ? (
                <Badge variant="destructive" className="font-mono tabular-nums">
                  Habis (0)
                </Badge>
              ) : s <= LOW_STOCK_THRESHOLD ? (
                <Badge variant="warning" className="font-mono tabular-nums">
                  {s}
                </Badge>
              ) : (
                <Badge variant="default" className="font-mono tabular-nums">
                  {s}
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Aksi</div>,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit ${item.name}`}
                title="Edit"
                onClick={() => {
                  setEditingProduct(item);
                  setFormOpen(true);
                }}
              >
                <PencilSimple size={16} aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Hapus ${item.name}`}
                title="Hapus"
                onClick={() => setDeleteTarget(item)}
                className="text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
              >
                <Trash size={16} aria-hidden="true" />
              </Button>
            </div>
          );
        },
      },
    ],
    [sortBy, sortDir, handleSort],
  );

  const table = useReactTable({
    data: productsQuery.data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  const data = productsQuery.data;
  const categories = categoriesQuery.data?.items ?? [];
  const startIdx = data && data.meta.total > 0 ? (data.meta.page - 1) * data.meta.pageSize + 1 : 0;
  const endIdx = data ? Math.min(data.meta.page * data.meta.pageSize, data.meta.total) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Produk</h1>
          <p className="text-sm text-[var(--color-muted-foreground)] tabular-nums">
            {data ? `${data.meta.total} produk aktif` : 'Kelola katalog produk dual-code.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin ? (
            <Button variant="outline" onClick={() => setCatModalOpen(true)}>
              <Folders size={16} aria-hidden="true" />
              Kelola Kategori
            </Button>
          ) : null}
          <Button
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} weight="bold" aria-hidden="true" />
            Tambah Produk
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          {/* Interactive Toolbar (500ms debounce + dropdown + filters + URL sync) */}
          <div className="flex flex-col gap-3 lg:flex-row">
            <SearchWithDropdown<ProductDto>
              value={searchInput}
              onChange={setSearchInput}
              ariaLabel="Cari produk"
              placeholder="Cari nama produk, barcode, atau kode harga..."
              items={dropdownQuery.data?.items ?? []}
              isLoading={dropdownQuery.isFetching}
              getKey={(item) => item.id}
              onSelectItem={(item) => {
                setEditingProduct(item);
                setFormOpen(true);
              }}
              renderItem={(item) => (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate font-medium">{item.name}</div>
                    <div className="flex flex-wrap gap-1">
                      {item.barcode ? <ProductCodePill type="barcode" value={item.barcode} /> : null}
                      {item.kodeHarga ? <ProductCodePill type="kode_harga" value={item.kodeHarga} /> : null}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                    <div className="font-semibold">{formatRupiah(item.hargaJual)}</div>
                    <div className="text-[var(--color-muted-foreground)]">Stok: {item.stock}</div>
                  </div>
                </div>
              )}
            />

            <select
              aria-label="Filter kategori"
              value={categoryId}
              onChange={(e) => updateParam('categoryId', e.target.value)}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status stok"
              value={stockStatus}
              onChange={(e) => updateParam('stockStatus', e.target.value, 'all')}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="all">Semua Stok</option>
              <option value="low">Menipis (≤ {LOW_STOCK_THRESHOLD})</option>
              <option value="out">Habis (0)</option>
              <option value="available">Tersedia (&gt; {LOW_STOCK_THRESHOLD})</option>
            </select>

            <select
              aria-label="Filter status barcode"
              value={hasBarcode}
              onChange={(e) => updateParam('hasBarcode', e.target.value, 'all')}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="all">Semua Kode</option>
              <option value="yes">Ada Barcode</option>
              <option value="no">Tanpa Barcode</option>
            </select>

            {hasActiveFilters ? (
              <Button variant="ghost" onClick={clearFilters}>
                <X size={15} aria-hidden="true" />
                Reset
              </Button>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-md border border-[var(--color-border)]">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="bg-[var(--color-muted)] hover:bg-[var(--color-muted)]">
                    {hg.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        aria-sort={
                          sortBy === header.id
                            ? sortDir === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : undefined
                        }
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {productsQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-[var(--color-muted-foreground)]">
                      Memuat daftar produk...
                    </TableCell>
                  </TableRow>
                ) : table.getRowModel().rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-[var(--color-muted-foreground)]">
                      Tidak ada produk yang cocok dengan filter saat ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 text-xs text-[var(--color-muted-foreground)] sm:flex-row">
            <span className="tabular-nums">
              {data ? `Menampilkan ${startIdx}–${endIdx} dari ${data.meta.total} produk` : ''}
            </span>
            {data && data.meta.totalPages > 1 ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateParam('page', String(page - 1))}
                >
                  Sebelumnya
                </Button>
                <span className="font-mono tabular-nums">
                  {data.meta.page} / {data.meta.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => updateParam('page', String(page + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {isAdmin ? (
        <CategoryManagerModal open={catModalOpen} onOpenChange={setCatModalOpen} />
      ) : null}

      <ProductFormModal
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        product={editingProduct}
        categories={categories}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Produk?"
        description={`Produk "${deleteTarget?.name}" akan di-soft-delete dan disembunyikan dari POS. Histori transaksi lama tetap utuh dan aksi ini tercatat di Audit Log.`}
        confirmLabel="Hapus Produk"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
