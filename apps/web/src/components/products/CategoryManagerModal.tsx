import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { CategoryDto } from '@kasirku/shared';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

export interface CategoryManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CategoryManagerModal({ open, onOpenChange }: CategoryManagerModalProps) {
  const queryClient = useQueryClient();
  const [newName, setNewName] = React.useState('');
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [editingName, setEditingName] = React.useState('');
  const [deleteTarget, setDeleteTarget] = React.useState<CategoryDto | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ items: CategoryDto[] }>('/api/v1/categories'),
    enabled: open,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['categories'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const createMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch<{ category: CategoryDto }>('/api/v1/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      setNewName('');
      invalidate();
      toast.success('Kategori berhasil ditambahkan.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menambah kategori.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      apiFetch<{ category: CategoryDto }>(`/api/v1/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      setEditingId(null);
      setEditingName('');
      invalidate();
      toast.success('Kategori berhasil diperbarui.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal memperbarui kategori.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/api/v1/categories/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setDeleteTarget(null);
      invalidate();
      toast.success('Kategori berhasil dihapus.');
    },
    onError: (err) => {
      setDeleteTarget(null);
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal menghapus kategori.');
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    createMutation.mutate(trimmed);
  };

  const items = categoriesQuery.data?.items ?? [];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Kelola Kategori Produk</DialogTitle>
            <DialogDescription>
              Kategori yang masih dipakai produk aktif tidak dapat dihapus.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="mb-4 flex gap-2">
            <Input
              aria-label="Nama kategori baru"
              placeholder="Nama kategori baru..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={createMutation.isPending}
            />
            <Button type="submit" disabled={createMutation.isPending || !newName.trim()}>
              <Plus size={16} weight="bold" aria-hidden="true" />
              Tambah
            </Button>
          </form>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {categoriesQuery.isLoading ? (
              <p className="py-6 text-center text-sm text-[var(--color-muted-foreground)]">
                Memuat kategori...
              </p>
            ) : items.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--color-muted-foreground)]">
                Belum ada kategori.
              </p>
            ) : (
              items.map((cat) => {
                const isEditing = editingId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-[var(--color-border)] bg-white px-3 py-2"
                  >
                    {isEditing ? (
                      <form
                        className="flex flex-1 items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!editingName.trim()) return;
                          updateMutation.mutate({ id: cat.id, name: editingName.trim() });
                        }}
                      >
                        <Input
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="h-8 text-sm"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          disabled={updateMutation.isPending}
                          aria-label="Simpan nama kategori"
                        >
                          <Check size={14} weight="bold" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(null)}
                          aria-label="Batal edit kategori"
                        >
                          <X size={14} aria-hidden="true" />
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium">{cat.name}</span>
                          <Badge variant="default" className="font-mono text-[11px] tabular-nums">
                            {cat.productCount} produk
                          </Badge>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Edit kategori ${cat.name}`}
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditingName(cat.name);
                            }}
                          >
                            <PencilSimple size={15} aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-[var(--color-destructive)] hover:bg-[var(--color-destructive-soft)]"
                            aria-label={`Hapus kategori ${cat.name}`}
                            onClick={() => setDeleteTarget(cat)}
                          >
                            <Trash size={15} aria-hidden="true" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus Kategori?"
        description={`Kategori "${deleteTarget?.name}" akan dihapus permanen. Aksi ini tercatat di Audit Log.`}
        confirmLabel="Hapus Kategori"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </>
  );
}
