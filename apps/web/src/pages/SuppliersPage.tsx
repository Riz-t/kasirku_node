import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { useSearchParams } from 'react-router-dom';
import { PencilSimple, Plus, Trash, X } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  formatWitaDateTime,
  type PaginatedResponse,
  type SupplierDto,
} from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { useDebounce } from '@/hooks/useDebounce';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { SearchWithDropdown } from '@/components/shared/SearchWithDropdown';
import { SortableHeader } from '@/components/shared/SortableHeader';

export function SuppliersPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = React.useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 500);

  const sortBy = searchParams.get('sortBy') ?? 'name';
  const sortDir = (searchParams.get('sortDir') === 'desc' ? 'desc' : 'asc') as 'asc' | 'desc';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  React.useEffect(() => {
    const paramVal = searchParams.get('search') ?? '';
    setSearchInput((prev) => (prev !== paramVal ? paramVal : prev));
  }, [searchParams]);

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

  const queryString = React.useMemo(() => {
    const p = new URLSearchParams();
    p.set('page', String(page));
    p.set('pageSize', '15');
    p.set('sortBy', sortBy);
    p.set('sortDir', sortDir);
    if (searchParams.get('search')) p.set('search', searchParams.get('search')!);
    return p.toString();
  }, [page, sortBy, sortDir, searchParams]);

  const suppliersQuery = useQuery({
    queryKey: ['suppliers', queryString],
    queryFn: () => apiFetch<PaginatedResponse<SupplierDto>>(`/api/v1/suppliers?${queryString}`),
  });

  const dropdownQuery = useQuery({
    queryKey: ['suppliers-dropdown', debouncedSearch.trim()],
    queryFn: () =>
      apiFetch<PaginatedResponse<SupplierDto>>(
        `/api/v1/suppliers?page=1&pageSize=5&search=${encodeURIComponent(debouncedSearch.trim())}`,
      ),
    enabled: debouncedSearch.trim().length > 0,
  });

  // Form modal
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SupplierDto | null>(null);
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [deleteTarget, setDeleteTarget] = React.useState<SupplierDto | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (item: SupplierDto) => {
    setEditing(item);
    setName(item.name);
    setPhone(item.phone ?? '');
    setAddress(item.address ?? '');
    setNotes(item.notes ?? '');
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      };
      if (editing) {
        return apiFetch(`/api/v1/suppliers/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/api/v1/suppliers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setFormOpen(false);
      toast.success(editing ? 'Supplier berhasil diperbarui.' : 'Supplier baru berhasil ditambahkan.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menyimpan supplier.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/v1/suppliers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setDeleteTarget(null);
      toast.success('Supplier berhasil dihapus (soft-delete).');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menghapus supplier.');
    },
  });

  const columns = React.useMemo<ColumnDef<SupplierDto>[]>(
    () => [
      {
        accessorKey: 'name',
        header: () => (
          <SortableHeader
            label="Nama Supplier"
            field="name"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <div className="font-medium">{row.original.name}</div>
            {row.original.notes ? (
              <div className="max-w-xs truncate text-xs text-[var(--color-muted-foreground)]">
                {row.original.notes}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'phone',
        header: () => (
          <SortableHeader
            label="Telepon"
            field="phone"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-[var(--color-muted-foreground)]">
            {row.original.phone ?? '—'}
          </span>
        ),
      },
      {
        accessorKey: 'address',
        header: 'Alamat',
        cell: ({ row }) => (
          <span className="block max-w-sm truncate text-sm text-[var(--color-muted-foreground)]">
            {row.original.address ?? '—'}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: () => (
          <SortableHeader
            label="Dibuat"
            field="createdAt"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-mono text-xs tabular-nums text-[var(--color-muted-foreground)]">
            {formatWitaDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Aksi</div>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${row.original.name}`}
              onClick={() => openEdit(row.original)}
            >
              <PencilSimple size={16} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Hapus ${row.original.name}`}
              onClick={() => setDeleteTarget(row.original)}
              className="text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
            >
              <Trash size={16} aria-hidden="true" />
            </Button>
          </div>
        ),
      },
    ],
    [sortBy, sortDir, handleSort],
  );

  const table = useReactTable({
    data: suppliersQuery.data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  const data = suppliersQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Supplier</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Daftar pemasok barang (opsional saat mencatat Pembelian Baru).
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} weight="bold" aria-hidden="true" />
          Tambah Supplier
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex gap-3">
            <SearchWithDropdown<SupplierDto>
              value={searchInput}
              onChange={setSearchInput}
              ariaLabel="Cari supplier"
              placeholder="Cari nama, telepon, atau alamat supplier..."
              items={dropdownQuery.data?.items ?? []}
              isLoading={dropdownQuery.isFetching}
              getKey={(item) => item.id}
              onSelectItem={(item) => openEdit(item)}
              renderItem={(item) => (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{item.name}</span>
                  <span className="font-mono text-xs text-[var(--color-muted-foreground)]">
                    {item.phone ?? ''}
                  </span>
                </div>
              )}
            />
            {searchParams.get('search') ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setSearchInput('');
                  setSearchParams({}, { replace: true });
                }}
              >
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
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {suppliersQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-[var(--color-muted-foreground)]">
                      Memuat daftar supplier...
                    </TableCell>
                  </TableRow>
                ) : table.getRowModel().rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-[var(--color-muted-foreground)]">
                      Tidak ada supplier yang cocok.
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

          {data && data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-[var(--color-muted-foreground)]">
              <span className="tabular-nums">
                Halaman {data.meta.page} dari {data.meta.totalPages} ({data.meta.total} supplier)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.set('page', String(page - 1));
                    setSearchParams(next, { replace: true });
                  }}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.set('page', String(page + 1));
                    setSearchParams(next, { replace: true });
                  }}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Supplier' : 'Tambah Supplier Baru'}</DialogTitle>
            <DialogDescription>Lengkapi data kontak supplier untuk memudahkan pencatatan pembelian.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) {
                toast.error('Nama supplier wajib diisi.');
                return;
              }
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="sup-name" className="text-sm font-medium">
                Nama Supplier <span className="text-[var(--color-destructive)]">*</span>
              </label>
              <Input
                id="sup-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="mis. PT Sumber Makmur"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sup-phone" className="text-sm font-medium">
                Nomor Telepon (Opsional)
              </label>
              <Input
                id="sup-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="mis. 0812-3456-7890"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sup-address" className="text-sm font-medium">
                Alamat (Opsional)
              </label>
              <textarea
                id="sup-address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sup-notes" className="text-sm font-medium">
                Catatan (Opsional)
              </label>
              <textarea
                id="sup-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Supplier?"
        description={`Supplier "${deleteTarget?.name}" akan di-soft-delete. Histori nota pembelian lama tetap utuh dan aksi ini tercatat di Audit Log.`}
        confirmLabel="Hapus Supplier"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
