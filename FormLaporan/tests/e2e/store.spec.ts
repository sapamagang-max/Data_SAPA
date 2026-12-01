import { expect, test, type Page } from '@playwright/test';

async function chooseStore(page: Page, query = 'melati', store = 'T-DEMO-01') {
  await page.getByLabel('Cari kode atau nama toko').fill(query);
  await page.getByRole('button', { name: new RegExp(store) }).click();
}
async function saveCondition(page: Page) {
  await page.getByLabel('Nama pejabat (dummy)').fill('Petugas Demo');
  await page.getByRole('radio', {name: 'Baik', exact: true}).check();
  await page.getByRole('button', {name: 'Simpan kondisi', exact: true}).click();
  await expect(page.getByText('Kondisi toko tersimpan.')).toBeVisible();
  await expect(page.getByLabel('Nama pejabat (dummy)')).toBeHidden();
  await page.getByRole('button', {name: 'Ubah kondisi'}).click();
  await expect(page.getByLabel('Nama pejabat (dummy)')).toHaveValue('Petugas Demo');
  await page.getByRole('button', {name: 'Tutup form'}).click();
}

test('alur mobile: kondisi, kegagalan dan retry laporan, revisi, offline dan ganti toko', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const exceptions: string[] = [];
  page.on('pageerror', error => exceptions.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('img', {name: 'Alfamart'})).toBeVisible();
  await page.getByLabel('Cari kode atau nama toko').fill('melati');
  await expect(page.getByRole('button', { name: /T-DEMO-0[12]/ })).toHaveCount(2);
  await chooseStore(page);
  await expect(page.getByRole('button', { name: 'Laporkan', exact: true }).first()).toBeDisabled();
  await saveCondition(page);
  await page.getByText('Kontrol demo dan bantuan').click();
  await page.getByRole('button', { name: 'Simulasi gagal sekali' }).click();
  await page.getByRole('button', {name: 'Laporkan', exact: true}).first().click();
  await page.getByLabel('Posisi pesanan').selectOption('Pengajuan pembatalan');
  await page.getByLabel('Kategori kendala').selectOption('Lainnya');
  await page.getByRole('button', {name: 'Simpan laporan'}).click();
  await expect(page.getByLabel('Alasan pembatalan')).toBeFocused();
  await page.getByLabel('Alasan pembatalan').selectOption('Stok kosong');
  await page.getByLabel('Keterangan (tanpa data pelanggan)').fill('Catatan demo');
  await page.getByRole('button', {name: 'Simpan laporan'}).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Simulasi gagal');
  await expect(page.getByLabel('Keterangan (tanpa data pelanggan)')).toHaveValue('Catatan demo');
  await page.getByRole('button', {name: 'Simpan laporan'}).click();
  await expect(page.getByRole('status').filter({ hasText: '1 laporan tersimpan' })).toBeVisible();
  await page.getByRole('button', {name: 'Riwayat'}).click();
  await page.getByRole('button', {name: 'Edit laporan'}).click();
  await page.getByLabel('Alasan perubahan').fill('Koreksi demo');
  await page.getByRole('button', {name: 'Simpan laporan'}).click();
  await expect(page.getByText(/Revisi 1/)).toBeVisible();
  await page.getByLabel('Simulasi offline').check();
  await expect(page.getByText(/Koneksi terputus/)).toBeVisible();
  await expect(page.getByRole('button', {name: 'Edit laporan'})).toBeDisabled();
  await page.getByLabel('Simulasi offline').uncheck();
  await chooseStore(page, 'anggrek', 'T-DEMO-03');
  await expect(page.getByText('Tidak ada pesanan yang cocok.')).toBeVisible();
  expect(exceptions).toEqual([]);
});

test('5→7, bulk tujuh dan tugas kemarin tetap terpisah', async ({ page }) => {
  await page.goto('/');
  await chooseStore(page);
  await page.getByText('Kontrol demo dan bantuan').click();
  await page.getByLabel('Kondisi wajib').uncheck();
  await page.getByRole('button', { name: 'Simulasi 5 → 7' }).click();
  await expect(page.getByText(/Terakhir terlihat/)).toHaveCount(2);
  await page.getByRole('button', {name: 'Pilih semua yang tampil'}).click();
  await expect(page.getByRole('button', {name: 'Laporkan pilihan'})).toBeInViewport();
  await page.getByRole('button', {name: 'Laporkan pilihan'}).click();
  await page.getByLabel('Posisi pesanan').selectOption('Packing');
  await page.getByLabel('Kategori kendala').selectOption('Operasional toko');
  await page.getByLabel('Semua pesanan mengalami kendala yang sama.').check();
  await page.getByRole('button', {name: 'Simpan laporan'}).click();
  await expect(page.getByRole('status').filter({hasText:'7 laporan tersimpan'})).toBeVisible();
  await page.getByLabel('Tanggal monitoring').selectOption({label:'Kemarin'});
  await expect(page.getByRole('button', {name: 'Laporkan', exact:true})).toHaveCount(1);
});

test('viewport 320–1280 tanpa overflow dan tangkapan layar', async ({ page }) => {
  await page.goto('/');
  await chooseStore(page);
  await saveCondition(page);
  for (const width of [320, 360, 390, 412, 768, 1280]) {
    await page.setViewportSize({width, height: width < 600 ? 844 : 1440});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 390 || width === 1280) {
      await page.screenshot({path:`docs/screenshots/sapa-store-${width}.png`, fullPage: width === 390});
    }
  }
});
