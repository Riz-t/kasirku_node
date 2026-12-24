import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Key, MagnifyingGlass, PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  formatWitaDateTime,
  type PaginatedResponse,
  type Role,
  type UserListItem,
} from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/ui/badge';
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
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialSearch = searchParams.get('search') ?? '';
  const roleFilter = searchParams.get('role') ?? '';
  const statusFilter = searchParams.get('isActive') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = React.useState(initialSearch);
  const debouncedSearch = useDebounce(searchInput, 500);

  React.useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (debouncedSearch.trim()) {
      next.set('search', debouncedSearch.trim());
    } else {
      next.delete('search');
    }
    if (debouncedSearch.trim() !== (searchParams.get('search') ?? '')) {
      next.set('page', '1');
    }
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [debouncedSearch, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const setPage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next, { replace: true });
  };

  const queryString = React.useMemo(() => {
    const p = new URLSearchParams();
    p.set('page', String(page));
    p.set('pageSize', '15');
    if (searchParams.get('search')) p.set('search', searchParams.get('search')!);
    if (roleFilter) p.set('role', roleFilter);
    if (statusFilter) p.set('isActive', statusFilter);
    return p.toString();
  }, [page, roleFilter, statusFilter, searchParams]);

  const usersQuery = useQuery({
    queryKey: ['users', queryString],
    queryFn: () => apiFetch<PaginatedResponse<UserListItem>>(`/api/v1/users?${queryString}`),
  });

  // Create / Edit dialog state
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<UserListItem | null>(null);
  const [formUsername, setFormUsername] = React.useState('');
  const [formName, setFormName] = React.useState('');
  const [formPassword, setFormPassword] = React.useState('');
  const [formRole, setFormRole] = React.useState<Role>('KASIR');
  const [formActive, setFormActive] = React.useState(true);

  const openCreate = () => {
    setEditing(null);
    setFormUsername('');
    setFormName('');
    setFormPassword('');
    setFormRole('KASIR');
    setFormActive(true);
    setFormOpen(true);
  };

  const openEdit = (item: UserListItem) => {
    setEditing(item);
    setFormUsername(item.username);
    setFormName(item.name);
    setFormPassword('');
    setFormRole(item.role);
    setFormActive(item.isActive);
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        return apiFetch(`/api/v1/users/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: formName.trim(),
            role: formRole,
            isActive: formActive,
          }),
        });
      }
      return apiFetch('/api/v1/users', {
        method: 'POST',
        body: JSON.stringify({
          username: formUsername.trim(),
          name: formName.trim(),
          password: formPassword,
          role: formRole,
          isActive: formActive,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setFormOpen(false);
      toast.success(editing ? 'Pengguna berhasil diperbarui.' : 'Pengguna baru berhasil ditambahkan.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menyimpan pengguna.');
    },
  });

  // Reset Password dialog
  const [resetTarget, setResetTarget] = React.useState<UserListItem | null>(null);
  const [resetPw, setResetPw] = React.useState('');
  const resetMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/users/${resetTarget!.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: resetPw }),
      }),
    onSuccess: () => {
      setResetTarget(null);
      setResetPw('');
      toast.success('Password pengguna berhasil direset.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal mereset password.');
    },
  });

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = React.useState<UserListItem | null>(null);
  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/users/${deleteTarget!.id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setDeleteTarget(null);
      toast.success('Pengguna berhasil dihapus.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menghapus pengguna.');
    },
  });

  const data = usersQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pengguna</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Kelola akun Admin dan Kasir. Seluruh perubahan role/password dicatat di Audit Log.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} weight="bold" aria-hidden="true" />
          Tambah Pengguna
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Cari username atau nama..."
                className="pl-9"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter role"
              value={roleFilter}
              onChange={(e) => updateParam('role', e.target.value)}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="">Semua Role</option>
              <option value="ADMIN">ADMIN</option>
              <option value="KASIR">KASIR</option>
            </select>

            <select
              aria-label="Filter status aktif"
              value={statusFilter}
              onChange={(e) => updateParam('isActive', e.target.value)}
              className="h-10 rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="">Semua Status</option>
              <option value="true">Aktif</option>
              <option value="false">Nonaktif</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--color-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                <tr>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dibuat</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] bg-white">
                {usersQuery.isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                      Memuat daftar pengguna...
                    </td>
                  </tr>
                ) : !data?.items.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-muted-foreground)]">
                      Tidak ada pengguna yang cocok.
                    </td>
                  </tr>
                ) : (
                  data.items.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-medium">{u.username}</td>
                        <td className="px-4 py-3 font-medium">
                          {u.name} {isSelf ? <span className="text-xs text-slate-400">(Anda)</span> : null}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.role === 'ADMIN' ? 'success' : 'info'} className="font-mono">
                            {u.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.isActive ? 'success' : 'destructive'}>
                            {u.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[var(--color-muted-foreground)] tabular-nums">
                          {formatWitaDateTime(u.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${u.username}`}
                              title="Edit"
                              onClick={() => openEdit(u)}
                            >
                              <PencilSimple size={16} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Reset password ${u.username}`}
                              title="Reset Password"
                              onClick={() => {
                                setResetTarget(u);
                                setResetPw('');
                              }}
                            >
                              <Key size={16} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isSelf}
                              aria-label={`Hapus ${u.username}`}
                              title={isSelf ? 'Tidak dapat menghapus akun sendiri' : 'Hapus'}
                              onClick={() => setDeleteTarget(u)}
                              className="text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
                            >
                              <Trash size={16} aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data && data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-[var(--color-muted-foreground)]">
              <span className="tabular-nums">
                Halaman {data.meta.page} dari {data.meta.totalPages} ({data.meta.total} pengguna)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Form Tambah / Edit */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit Pengguna (${editing.username})` : 'Tambah Pengguna Baru'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Perubahan role atau status aktif langsung mencabut sesi lama pengguna tersebut.'
                : 'Tidak ada registrasi publik; akun baru dibuat langsung oleh Admin.'}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            {!editing ? (
              <div className="space-y-1.5">
                <label htmlFor="user-username" className="text-sm font-medium">
                  Username
                </label>
                <Input
                  id="user-username"
                  required
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  placeholder="mis. kasir2"
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="user-name" className="text-sm font-medium">
                Nama Lengkap
              </label>
              <Input
                id="user-name"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="mis. Siti Rahma"
              />
            </div>

            {!editing ? (
              <div className="space-y-1.5">
                <label htmlFor="user-password" className="text-sm font-medium">
                  Password Awal
                </label>
                <Input
                  id="user-password"
                  type="password"
                  required
                  minLength={6}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                />
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="user-role" className="text-sm font-medium">
                  Role
                </label>
                <select
                  id="user-role"
                  value={formRole}
                  disabled={editing?.id === currentUser?.id}
                  onChange={(e) => setFormRole(e.target.value as Role)}
                  className="flex h-10 w-full rounded-md border border-[var(--color-input-border)] bg-white px-3 text-sm disabled:opacity-60"
                >
                  <option value="KASIR">KASIR</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={formActive}
                    disabled={editing?.id === currentUser?.id}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-primary-cta)]"
                  />
                  Akun Aktif
                </label>
              </div>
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

      {/* Dialog Reset Password */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password — {resetTarget?.username}</DialogTitle>
            <DialogDescription>
              Sesi aktif pengguna ini akan langsung dicabut setelah password direset.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resetMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="reset-password-input" className="text-sm font-medium">
                Password Baru
              </label>
              <Input
                id="reset-password-input"
                type="password"
                required
                minLength={6}
                value={resetPw}
                onChange={(e) => setResetPw(e.target.value)}
                placeholder="Minimal 6 karakter"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setResetTarget(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={resetMutation.isPending}>
                {resetMutation.isPending ? 'Mereset...' : 'Reset Password'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Pengguna?"
        description={`Akun "${deleteTarget?.username}" akan di-soft-delete dan tidak bisa login lagi. Histori transaksi lama tetap utuh.`}
        confirmLabel="Hapus Pengguna"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
