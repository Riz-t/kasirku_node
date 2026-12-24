import { expect, type Page } from '@playwright/test';

export async function loginAs(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login/);
}

/**
 * Mengirim burst keystroke cepat (<50ms antar karakter) diikuti Enter
 * pada window untuk mensimulasikan scanner fisik HID.
 */
export async function simulateHidScan(page: Page, code: string) {
  await page.evaluate(async (rawCode) => {
    for (const ch of rawCode) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 8));
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }, code);
}
