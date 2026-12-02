import { expect, test } from '@playwright/test';

test('portal anonim tidak memuat data toko atau form laporan', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Pelaporan toko' }),
  ).toBeVisible();
  await expect(page.getByLabel('Email akun terdaftar')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Kondisi toko hari ini' }),
  ).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Alfamart' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Laporkan' })).toHaveCount(0);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.goto('/akses');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('searchbox')).toBeVisible();
});
