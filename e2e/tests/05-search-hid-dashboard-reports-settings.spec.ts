import { expect, test } from '@playwright/test';
import { loginAs, logout, simulateHidScan } from '../fixtures/helpers';

test.describe('05 — Ctrl+K Search, HID Scanner Global, Dashboard, Reports Exports & Settings', () => {
  test('Ctrl+K RBAC, HID routing across contexts, Dashboard chart toggle, XLSX/PDF exports, Settings & mobile check', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'admin', 'admin123');

    // 1. Dashboard 4 KPIs + Chart/Table toggle
    await expect(page.getByText('Penjualan Hari Ini')).toBeVisible();
    await expect(page.getByText('Transaksi Hari Ini')).toBeVisible();
    await expect(page.getByText('Penjualan Bulan Ini')).toBeVisible();
    await expect(page.getByText('Pembelian Bulan Ini')).toBeVisible();
    await page.getByRole('button', { name: 'Tabel' }).click();
    await expect(page.getByRole('columnheader', { name: 'Tanggal (WITA)' })).toBeVisible();

    // 2. Universal Quick Search (Ctrl+K) as Admin
    await page.keyboard.press('Control+k');
    const searchInput = page.getByPlaceholder(/Cari produk, barcode/i);
    await searchInput.fill('Maju');
    await expect(page.getByRole('dialog').getByText('Supplier', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    // 3. Global HID Scanner simulations
    // (a) Single match from Dashboard -> redirect to /products?edit=<id>
    await page.goto('/');
    await expect(page.getByText('Penjualan Hari Ini')).toBeVisible();
    await simulateHidScan(page, '8998866200317');
    await expect(page).toHaveURL(/\/products\?edit=\d+/);
    await expect(page.getByRole('dialog').getByText('Edit Produk')).toBeVisible();
    await page.keyboard.press('Escape');

    // (b) Multiple matches (KH-3500) -> redirect to /products?search=KH-3500
    await page.goto('/');
    await expect(page.getByText('Penjualan Hari Ini')).toBeVisible();
    await simulateHidScan(page, 'KH-3500');
    await expect(page).toHaveURL(/\/products\?search=KH-3500/);

    // (c) No match -> toast warning
    await page.goto('/');
    await expect(page.getByText('Penjualan Hari Ini')).toBeVisible();
    await simulateHidScan(page, 'NOTFOUND999');
    await expect(page.getByText(/NOTFOUND999.*tidak ditemukan/i)).toBeVisible();

    // (d) Inside Add Product modal -> fills barcode WITHOUT submitting modal
    await page.goto('/products');
    await page.getByRole('button', { name: 'Tambah Produk' }).click();
    await expect(page.getByRole('dialog').getByText('Tambah Produk Baru')).toBeVisible();
    await simulateHidScan(page, '7778889990001');
    await expect(page.getByRole('dialog').getByRole('textbox', { name: 'Barcode' })).toHaveValue('7778889990001');
    await expect(page.getByRole('dialog').getByText('Tambah Produk Baru')).toBeVisible();
    await page.keyboard.press('Escape');

    // (e) On /pos -> adds directly to cart
    await page.goto('/pos');
    await expect(page.getByPlaceholder(/Scan barcode/i)).toBeVisible();
    await simulateHidScan(page, '8998866200317');
    await expect(page.getByText('Indomie Goreng Original')).toBeVisible();

    // 4. Reports & authenticated XLSX/PDF downloads
    await page.goto('/reports');
    await expect(page.getByText('Total Penjualan Bersih')).toBeVisible();
    const salesXlsxHref = await page
      .getByRole('link', { name: /Export Excel/i })
      .getAttribute('href');
    const salesPdfHref = await page
      .getByRole('link', { name: /Unduh PDF/i })
      .getAttribute('href');
    expect(salesXlsxHref).toBeTruthy();
    expect(salesPdfHref).toBeTruthy();

    const xlsxRes = await page.request.get(salesXlsxHref!);
    expect(xlsxRes.status()).toBe(200);
    expect(Buffer.from(await xlsxRes.body()).subarray(0, 2).toString('ascii')).toBe('PK');

    const pdfRes = await page.request.get(salesPdfHref!);
    expect(pdfRes.status()).toBe(200);
    expect(Buffer.from(await pdfRes.body()).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // 5. Settings update & persistence
    await page.goto('/settings');
    await page.getByLabel('Nama Toko').fill('Toko KasirKu E2E');
    await page.getByRole('button', { name: 'Simpan Pengaturan' }).click();
    await expect(page.getByText('Pengaturan toko berhasil disimpan.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Nama Toko')).toHaveValue('Toko KasirKu E2E');

    // 6. Kasir Ctrl+K must NOT show Supplier group
    await logout(page);
    await loginAs(page, 'kasir', 'kasir123');
    await page.keyboard.press('Control+k');
    await page.getByPlaceholder(/Cari produk, barcode/i).fill('Maju');
    await page.waitForTimeout(700);
    await expect(page.getByRole('dialog').getByText('Supplier', { exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // 7. Mobile viewport responsiveness check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByText('Penjualan Hari Ini')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
