import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function ProfilePage() {
  const { user, refreshAuth } = useAuth();
  const [name, setName] = React.useState(user?.name ?? '');
  const [savingName, setSavingName] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [pwError, setPwError] = React.useState<string | null>(null);
  const [savingPw, setSavingPw] = React.useState(false);

  React.useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Nama tidak boleh kosong.');
      return;
    }
    setSavingName(true);
    try {
      await apiFetch('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim() }),
      });
      await refreshAuth();
      toast.success('Profil berhasil diperbarui.');
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);

    if (!currentPassword || !newPassword) {
      setPwError('Semua kolom password wajib diisi.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi password baru tidak sama.');
      return;
    }

    setSavingPw(true);
    try {
      await apiFetch('/api/v1/profile/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password berhasil diubah.');
    } catch (err) {
      setPwError(err instanceof ApiClientError ? err.message : 'Gagal mengubah password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profil & Ubah Password</h1>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Kelola nama tampilan dan keamanan akun Anda.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informasi Akun</CardTitle>
          <CardDescription>Username dan role dikelola oleh Administrator.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveName} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
                  Username
                </span>
                <div className="flex h-10 items-center rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] px-3 font-mono text-sm">
                  {user?.username}
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
                  Role
                </span>
                <div className="flex h-10 items-center">
                  <Badge variant={user?.role === 'ADMIN' ? 'success' : 'info'} className="font-mono">
                    {user?.role}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-name" className="text-sm font-medium">
                Nama Tampilan
              </label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={savingName}
              />
            </div>

            <Button type="submit" disabled={savingName}>
              {savingName ? 'Menyimpan...' : 'Simpan Profil'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ubah Password</CardTitle>
          <CardDescription>
            Mengubah password akan mengakhiri sesi aktif di perangkat lain secara otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
            {pwError ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-[var(--color-destructive-soft)] px-3 py-2 text-sm text-[var(--color-destructive-text)]"
              >
                {pwError}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="current-password" className="text-sm font-medium">
                Password Saat Ini
              </label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="new-password" className="text-sm font-medium">
                  Password Baru
                </label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="confirm-password" className="text-sm font-medium">
                  Konfirmasi Password Baru
                </label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>

            <Button type="submit" disabled={savingPw}>
              {savingPw ? 'Mengubah...' : 'Ubah Password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
