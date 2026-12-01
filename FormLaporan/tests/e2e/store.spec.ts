import { expect, test } from '@playwright/test';

test('portal anonim tidak memuat data toko atau form laporan', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pelaporan toko' })).toBeVisible();
  await expect(page.getByLabel('Email akun terdaftar')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Kondisi toko hari ini' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Alfamart' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Laporkan' })).toHaveCount(0);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.getByRole('link', { name: 'Buka ruang kerja toko' }).click();
  await expect(page).toHaveURL(/\/akses$/);
  await expect(page.getByRole('heading', { name: 'Akses ruang kerja toko' })).toBeVisible();
  await page.getByRole('link', { name: 'Kembali ke beranda' }).click();
  await expect(page.getByRole('heading', { name: 'Pelaporan toko' })).toBeVisible();
});
