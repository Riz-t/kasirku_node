import { expect, test } from '@playwright/test';
import { loginAs, logout } from '../fixtures/helpers';

test.describe('01 — Auth, RBAC & Audit Log', () => {
  test('guest redirected to /login, failed login logged, Kasir RBAC enforced, Admin User CRUD + Audit Log', async ({
    page,
  }) => {
    // 1. Unauthenticated redirect
    await page.goto('/products');
    await expect(page).toHaveURL(/\/login/);

    // 2. Failed login shows alert
    await page.getByLabel('Username').fill('admin');
    await page.getByLabel('Password', { exact: true }).fill('salah123');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('alert')).toContainText('Username atau password salah');

    // 3. Kasir login & RBAC checks
    await loginAs(page, 'kasir', 'kasir123');
    const nav = page.getByRole('navigation', { name: 'Menu utama' });
    await expect(nav.getByRole('link', { name: 'Kategori' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Supplier' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Pengguna' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Pengaturan Toko' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Audit Log' })).toHaveCount(0);

    for (const forbidden of ['/users', '/suppliers', '/settings', '/audit-logs']) {
      await page.goto(forbidden);
      await expect(page.getByText('Akses Ditolak (403)')).toBeVisible();
    }

    // 4. Profile update & restore password check
    await page.goto('/profile');
    await page.getByLabel('Nama Tampilan').fill('Kasir E2E');
    await page.getByRole('button', { name: 'Simpan Profil' }).click();
    await expect(page.getByText('Profil berhasil diperbarui.')).toBeVisible();
    await logout(page);

    // 5. Admin User CRUD + Audit Log
    await loginAs(page, 'admin', 'admin123');
    await page.goto('/users');
    await page.getByRole('button', { name: 'Tambah Pengguna' }).click();
    await page.getByLabel('Username').fill('e2euser');
    await page.getByLabel('Nama Lengkap').fill('User E2E');
    await page.getByLabel('Password Awal').fill('rahasia123');
    await page.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText('e2euser')).toBeVisible();

    await page.getByRole('button', { name: 'Hapus e2euser' }).click();
    await page.getByRole('button', { name: 'Hapus Pengguna' }).click();
    await expect(page.getByText('Pengguna berhasil dihapus.')).toBeVisible();

    // Check Audit Log captures sensitive actions
    await page.goto('/audit-logs');
    const auditTable = page.getByRole('table');
    await expect(auditTable.getByText('AUTH_LOGIN_FAILED').first()).toBeVisible();
    await expect(auditTable.getByText('USER_CREATE').first()).toBeVisible();
    await expect(auditTable.getByText('USER_SOFT_DELETE').first()).toBeVisible();
  });
});
