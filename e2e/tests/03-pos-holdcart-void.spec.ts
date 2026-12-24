import { expect, test } from '@playwright/test';
import { loginAs, logout } from '../fixtures/helpers';

test.describe('03 — POS Dual-Code, Shared Hold Cart, Discount/PPN, Quick Pay & Admin Void', () => {
  test('Kasir scans & holds cart -> Admin resumes, pays, prints 58mm preview & voids -> Kasir sees own transactions only', async ({
    page,
  }) => {
    await loginAs(page, 'kasir', 'kasir123');
    await page.goto('/pos');

    const scanInput = page.getByPlaceholder(/Scan barcode/i);

    // 1. Unique barcode auto-add
    await scanInput.fill('8998866200317');
    await scanInput.press('Enter');
    await expect(page.getByText('Indomie Goreng Original')).toBeVisible();

    // 2. Duplicate kode_harga KH-3500 -> disambiguation dialog
    await scanInput.fill('KH-3500');
    await scanInput.press('Enter');
    await expect(page.getByText('Pilih Produk (Kode Harga Duplikat)')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: /Mie Sedaap Goreng/i }).click();
    await expect(page.getByText('Mie Sedaap Goreng')).toBeVisible();

    // 3. Hold cart (shared DB)
    await page.getByRole('button', { name: 'Tahan Keranjang' }).click();
    await page.getByLabel(/Label/i).fill('Pelanggan E2E');
    await page.getByRole('button', { name: 'Simpan Hold Cart' }).click();
    await expect(page.getByRole('button', { name: /Keranjang Tertunda \(1\)/i })).toBeVisible();
    await logout(page);

    // 4. Admin resumes shared Hold Cart
    await loginAs(page, 'admin', 'admin123');
    await page.goto('/pos');
    await page.getByRole('button', { name: /Keranjang Tertunda \(1\)/i }).click();
    await expect(page.getByText('Pelanggan E2E')).toBeVisible();
    await page.getByRole('button', { name: 'Lanjutkan' }).click();
    await expect(page.getByText('Indomie Goreng Original')).toBeVisible();
    await expect(page.getByText('Mie Sedaap Goreng')).toBeVisible();

    // 5. Apply 10% discount & PPN 11%, test quick-pay buttons
    await page.getByRole('button', { name: '%', exact: true }).click();
    await page.getByLabel('Nilai diskon').fill('10');
    await page.getByLabel('PPN (%)').check();
    await page.getByLabel('Tarif PPN persen').fill('11');
    await page.getByRole('button', { name: '+10rb' }).click();
    await page.getByRole('button', { name: 'Uang Pas' }).click();

    await page.getByRole('button', { name: 'Bayar & Simpan' }).click();
    await expect(page.getByText('Transaksi Berhasil — Struk 58mm')).toBeVisible();
    await expect(page.locator('.receipt-58mm-print')).toContainText(/TRX-\d{8}-\d{4}/);
    await page.getByRole('button', { name: 'Transaksi Baru' }).click();

    // 6. Admin voids the transaction from detail page
    await page.goto('/transactions');
    await page.getByRole('link', { name: 'Detail' }).first().click();
    await expect(page.getByRole('button', { name: 'Void Transaksi' })).toBeVisible();
    await page.getByRole('button', { name: 'Void Transaksi' }).click();
    await page.getByLabel(/Alasan Void/i).fill('Uji void E2E');
    await page.getByRole('button', { name: 'Konfirmasi Void' }).click();
    await expect(page.getByText('Transaksi ini telah dibatalkan (VOIDED)')).toBeVisible();
    await logout(page);

    // 7. Kasir creates own transaction and sees ONLY own transactions
    await loginAs(page, 'kasir', 'kasir123');
    await page.goto('/pos');
    await page.getByPlaceholder(/Scan barcode/i).fill('8996001301012');
    await page.getByPlaceholder(/Scan barcode/i).press('Enter');
    await page.getByRole('button', { name: 'QRIS', exact: true }).click();
    await page.getByRole('button', { name: 'Bayar & Simpan' }).click();
    await expect(page.getByText('Transaksi Berhasil — Struk 58mm')).toBeVisible();
    await page.getByRole('button', { name: 'Transaksi Baru' }).click();

    await page.goto('/transactions');
    const trxTable = page.getByRole('table');
    await expect(trxTable.getByText('VOIDED')).toHaveCount(0);
    await expect(trxTable.getByText('QRIS')).toBeVisible();
  });
});
