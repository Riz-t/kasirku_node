import { expect, test } from '@playwright/test';
import { loginAs } from '../fixtures/helpers';

test.describe('04 — Pembelian Baru (Stok Masuk) & Riwayat', () => {
  test('Kasir buys zero-stock product without supplier, updates harga_beli, NO hold cart & NO filter toolbar', async ({
    page,
  }) => {
    await loginAs(page, 'kasir', 'kasir123');
    await page.goto('/purchases/new');

    // Explicit ADR-005 negative assertions
    await expect(page.getByRole('button', { name: /Tahan Keranjang|Hold Cart/i })).toHaveCount(0);
    await expect(page.getByLabel('Filter supplier')).toHaveCount(0);

    // Add zero-stock product (Gula Pasir 1kg)
    const scanInput = page.getByPlaceholder(/Scan barcode/i);
    await scanInput.fill('8992761111014');
    await scanInput.press('Enter');
    await expect(page.getByText('Gula Pasir 1kg')).toBeVisible();

    await page.getByLabel('Harga beli Gula Pasir 1kg').fill('16200');
    await page.getByRole('spinbutton', { name: 'Qty Gula Pasir 1kg' }).fill('10');
    await page.getByLabel(/Catatan/i).fill('Pembelian pasar E2E');
    await page.getByRole('button', { name: 'Simpan Pembelian' }).click();

    await expect(page.getByText('Pembelian Tersimpan — Nota 58mm')).toBeVisible();
    await expect(page.locator('.receipt-58mm-print')).toContainText(/PB-\d{8}-\d{4}/);
    await page.getByRole('button', { name: 'Pembelian Baru' }).click();

    // Verify stock & harga_beli updated on /products
    await page.goto('/products?search=Gula');
    const gulaRow = page.getByRole('row', { name: /Gula Pasir 1kg/i });
    await expect(gulaRow).toContainText('Rp16.200');
    await expect(gulaRow).toContainText('10');

    // Verify appears in /purchases history
    await page.goto('/purchases');
    await expect(page.getByText(/PB-\d{8}-\d{4}/).first()).toBeVisible();
  });
});
