import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, X } from '@phosphor-icons/react';
import {
  PAYMENT_METHODS,
  formatRupiah,
  formatWitaDateTime,
  getWitaIsoDate,
  type PaginatedResponse,
  type TransactionListItem,
} from '@kasirku/shared';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SearchWithDropdown } from '@/components/shared/SearchWithDropdown';
import { SortableHeader } from '@/components/shared/SortableHeader';

export function TransactionsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = React.useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 500);

  const status = searchParams.get('status') ?? 'all';
  const paymentMethod = searchParams.get('paymentMethod') ?? 'all';
  const startDate = searchParams.get('startDate') ?? '';
  const endDate = searchParams.get('endDate') ?? '';
  const sortBy = searchParams.get('sortBy') ?? 'createdAt';
  const sortDir = (searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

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

  const updateParam = (key: string, value: string, def = '') => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== def) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const applyPreset = (preset: 'today' | 'yesterday' | '7d' | 'month' | 'all') => {
    const next = new URLSearchParams(searchParams);
    const now = Date.now();
    const today = getWitaIsoDate(new Date(now));
    if (preset === 'all') {
      next.delete('startDate');
      next.delete('endDate');
    } else if (preset === 'today') {
      next.set('startDate', today);
      next.set('endDate', today);
    } else if (preset === 'yesterday') {
      const y = getWitaIsoDate(new Date(now - 24 * 60 * 60 * 1000));
      next.set('startDate', y);
      next.set('endDate', y);
    } else if (preset === '7d') {
      next.set('startDate', getWitaIsoDate(new Date(now - 6 * 24 * 60 * 60 * 1000)));
      next.set('endDate', today);
    } else {
      next.set('startDate', `${today.slice(0, 7)}-01`);
      next.set('endDate', today);
    }
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const handleSort = React.useCallback(
    (field: string) => {
      const next = new URLSearchParams(searchParams);
      next.set('sortBy', field);
      next.set('sortDir', sortBy === field && sortDir === 'asc' ? 'desc' : 'asc');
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
    if (status !== 'all') p.set('status', status);
    if (paymentMethod !== 'all') p.set('paymentMethod', paymentMethod);
    if (startDate) p.set('startDate', startDate);
    if (endDate) p.set('endDate', endDate);
    return p.toString();
  }, [page, sortBy, sortDir, searchParams, status, paymentMethod, startDate, endDate]);

  const trxQuery = useQuery({
    queryKey: ['transactions', queryString],
    queryFn: () =>
      apiFetch<PaginatedResponse<TransactionListItem>>(`/api/v1/transactions?${queryString}`),
  });

  const dropdownQuery = useQuery({
    queryKey: ['transactions-dropdown', debouncedSearch.trim()],
    queryFn: () =>
      apiFetch<PaginatedResponse<TransactionListItem>>(
        `/api/v1/transactions?page=1&pageSize=6&search=${encodeURIComponent(debouncedSearch.trim())}`,
      ),
    enabled: debouncedSearch.trim().length > 0,
  });

  const columns = React.useMemo<ColumnDef<TransactionListItem>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: () => (
          <SortableHeader
            label="No. Nota"
            field="invoiceNumber"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => (
          <Link
            to={`/transactions/${row.original.id}`}
            className="font-mono text-xs font-semibold text-[var(--color-info)] hover:underline"
          >
            {row.original.invoiceNumber}
          </Link>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: () => (
          <SortableHeader
            label="Waktu (WITA)"
            field="createdAt"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
            {formatWitaDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        accessorKey: 'cashierName',
        header: 'Kasir',
        cell: ({ row }) => <span className="font-medium">{row.original.cashierName}</span>,
      },
      {
        accessorKey: 'paymentMethod',
        header: 'Bayar',
        cell: ({ row }) => (
          <Badge variant="info" className="font-mono text-[11px]">
            {row.original.paymentMethod}
          </Badge>
        ),
      },
      {
        accessorKey: 'status',
        header: () => (
          <SortableHeader
            label="Status"
            field="status"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
        ),
        cell: ({ row }) => (
          <Badge
            variant={row.original.status === 'VOIDED' ? 'destructive' : 'success'}
            className="font-mono text-[11px]"
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        accessorKey: 'grandTotal',
        header: () => (
          <div className="text-right">
            <SortableHeader
              label="Total"
              field="grandTotal"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="right"
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-sm font-semibold tabular-nums">
            {formatRupiah(row.original.grandTotal)}
          </div>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Aksi</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button asChild variant="ghost" size="sm">
              <Link to={`/transactions/${row.original.id}`}>
                <Eye size={15} aria-hidden="true" />
                Detail
              </Link>
            </Button>
          </div>
        ),
      },
    ],
    [sortBy, sortDir, handleSort],
  );

  const table = useReactTable({
    data: trxQuery.data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  const data = trxQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Riwayat Transaksi</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            {isAdmin
              ? 'Seluruh transaksi penjualan dari semua kasir.'
              : 'Menampilkan transaksi penjualan milik Anda sendiri.'}
          </p>
        </div>
        <Button asChild>
          <Link to="/pos">Buka Kasir (POS)</Link>
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-3 lg:flex-row">
            <SearchWithDropdown<TransactionListItem>
              value={searchInput}
              onChange={setSearchInput}
              ariaLabel="Cari transaksi"
              placeholder={isAdmin ? 'Cari no. nota, kasir, atau ref...' : 'Cari no. nota atau ref...'}
              items={dropdownQuery.data?.items ?? []}
              isLoading={dropdownQuery.isFetching}
              getKey={(item) => item.id}
              onSelectItem={(item) => navigate(`/transactions/${item.id}`)}
              renderItem={(item) => (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold">{item.invoiceNumber}</span>
                  <span className="font-mono text-xs tabular-nums">
                    {formatRupiah(item.grandTotal)}
                  </span>
                </div>
              )}
            />

            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => updateParam('status', e.target.value, 'all')}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="all">Semua Status</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="VOIDED">VOIDED</option>
            </select>

            <select
              aria-label="Filter metode bayar"
              value={paymentMethod}
              onChange={(e) => updateParam('paymentMethod', e.target.value, 'all')}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="all">Semua Metode</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <Input
              type="date"
              aria-label="Tanggal mulai"
              className="w-full lg:w-38"
              value={startDate}
              onChange={(e) => updateParam('startDate', e.target.value)}
            />
            <Input
              type="date"
              aria-label="Tanggal akhir"
              className="w-full lg:w-38"
              value={endDate}
              onChange={(e) => updateParam('endDate', e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => applyPreset('today')}>
              Hari Ini
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('yesterday')}>
              Kemarin
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('7d')}>
              7 Hari Terakhir
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('month')}>
              Bulan Ini
            </Button>
            <Button variant="ghost" size="sm" onClick={() => applyPreset('all')}>
              Semua Tanggal
            </Button>
            {searchParams.toString() ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput('');
                  setSearchParams({}, { replace: true });
                }}
              >
                <X size={14} aria-hidden="true" />
                Reset Filter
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
                {trxQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-[var(--color-muted-foreground)]">
                      Memuat transaksi...
                    </TableCell>
                  </TableRow>
                ) : table.getRowModel().rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-[var(--color-muted-foreground)]">
                      Belum ada transaksi yang cocok.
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
                Halaman {data.meta.page} dari {data.meta.totalPages} ({data.meta.total} transaksi)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateParam('page', String(page - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => updateParam('page', String(page + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
