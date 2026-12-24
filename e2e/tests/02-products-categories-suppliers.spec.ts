import { expect, test } from '@playwright/test';
import { loginAs, logout } from '../fixtures/helpers';

test.describe('02 — Produk, Kategori Modal (+), Barcode Reuse & Suppliers', () => {
  test('Admin manages categories via modal & quick +, reuses barcode after soft-delete, Kasir soft-deletes logged, Suppliers URL sync', async ({
    page,
  }) => {
    await loginAs(page, 'admin', 'admin123');

    // No Kategori tab in sidebar
    const nav = page.getByRole('navigation', { name: 'Menu utama' });
    await expect(nav.getByRole('link', { name: 'Kategori' })).toHaveCount(0);

    // Kelola Kategori modal
    await page.goto('/products');
    await page.getByRole('button', { name: 'Kelola Kategori' }).click();
    await page.getByLabel('Nama kategori baru').fill('Snack E2E');
    await page.getByRole('button', { name: 'Tambah', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('Snack E2E')).toBeVisible();

    // Attempt delete category in-use ("Makanan") -> error toast
    await page.getByRole('button', { name: 'Hapus kategori Makanan' }).click();
    await page.getByRole('button', { name: 'Hapus Kategori' }).click();
    await expect(page.getByText(/tidak dapat dihapus karena masih digunakan/i)).toBeVisible();

    // Delete empty category "Snack E2E"
    await page.getByRole('button', { name: 'Hapus kategori Snack E2E' }).click();
    await page.getByRole('button', { name: 'Hapus Kategori' }).click();
    await expect(page.getByText('Kategori berhasil dihapus.')).toBeVisible();
    await page.keyboard.press('Escape');

    // Add product with quick "+" category inside form
    await page.getByRole('button', { name: 'Tambah Produk' }).click();
    await page.getByLabel(/Nama Produk/i).fill('Keripik E2E');
    await page.getByRole('button', { name: 'Tambah kategori cepat' }).click();
    await page.getByPlaceholder('Nama kategori baru...').fill('Cemilan Cepat');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(page.getByText(/Cemilan Cepat.*ditambahkan/i)).toBeVisible();

    const prodDialog = page.getByRole('dialog');
    await prodDialog.getByLabel('Kode Harga').fill('KH-9900');
    await prodDialog.getByRole('textbox', { name: 'Barcode' }).fill('9990001112223');
    await prodDialog.getByLabel('Harga Beli').fill('5000');
    await prodDialog.getByLabel(/Harga Jual/i).fill('8000');
    await prodDialog.getByLabel('Stok').fill('15');
    await prodDialog.getByRole('button', { name: 'Simpan Produk' }).click();
    await expect(page.getByText('Keripik E2E')).toBeVisible();

    // Soft-delete "Keripik E2E" as Kasir & reuse barcode as Admin
    await logout(page);
    await loginAs(page, 'kasir', 'kasir123');
    await page.goto('/products');
    await expect(page.getByRole('button', { name: 'Kelola Kategori' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Hapus Keripik E2E' }).click();
    await page.getByRole('button', { name: 'Hapus Produk' }).click();
    await expect(page.getByText(/berhasil dihapus/i)).toBeVisible();
    await logout(page);

    await loginAs(page, 'admin', 'admin123');
    await page.goto('/products');
    await page.getByRole('button', { name: 'Tambah Produk' }).click();
    const reuseDialog = page.getByRole('dialog');
    await reuseDialog.getByLabel(/Nama Produk/i).fill('Keripik Reused Barcode');
    await reuseDialog.getByRole('textbox', { name: 'Barcode' }).fill('9990001112223');
    await reuseDialog.getByLabel(/Harga Jual/i).fill('9000');
    await reuseDialog.getByLabel('Stok').fill('12');
    await reuseDialog.getByRole('button', { name: 'Simpan Produk' }).click();
    await expect(page.getByText('Keripik Reused Barcode')).toBeVisible();

    // Suppliers CRUD + URL sync persistence across reload
    await page.goto('/suppliers');
    await page.getByRole('button', { name: 'Tambah Supplier' }).click();
    const supDialog = page.getByRole('dialog');
    await supDialog.getByLabel(/Nama Supplier/i).fill('PT Supplier E2E');
    await supDialog.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText('PT Supplier E2E')).toBeVisible();

    await page.getByLabel('Cari supplier').fill('Supplier E2E');
    await expect(page).toHaveURL(/search=Supplier\+E2E|search=Supplier%20E2E/);
    await page.reload();
    await expect(page.getByText('PT Supplier E2E')).toBeVisible();

    // Verify Audit Log captured Kasir product soft-delete
    await page.goto('/audit-logs');
    await expect(page.getByRole('table').getByText('PRODUCT_SOFT_DELETE').first()).toBeVisible();
  });
});
