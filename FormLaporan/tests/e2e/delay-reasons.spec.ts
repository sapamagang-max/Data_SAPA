import { test, expect } from '@playwright/test';

test('toko menyelesaikan laporan dengan alasan dari dashboard', async ({page}) => {
  let submitted: Record<string,string> | undefined;
  await page.route('**/rest/v1/rpc/*', async route => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    const fixture: Record<string,unknown> = {
      sapa_open_session: {today:'2026-12-02', now:'2026-12-02T12:00:00+07:00', require_condition:false},
      sapa_open_stores: [{store:'D001',name:'Toko Uji'}],
      sapa_open_condition: null,
      sapa_open_tasks: submitted ? [] : [{id:1,store:'D001',name:'Toko Uji',shipment:'TEST-01',day:'2026-12-02',visible:true,version:null}],
      sapa_delay_reasons:{version:2,labels:['Kurir penuh']},
      sapa_open_report:1,
    };
    if (name === 'sapa_open_report') submitted = route.request().postDataJSON().p_payload;
    await route.fulfill({json: fixture[name ?? ''] ?? null});
  });
  await page.goto('/');
  await page.getByRole('searchbox').fill('D001');
  await page.getByRole('button',{name:/D001/}).click();
  await page.getByRole('button',{name:'Isi alasan keterlambatan'}).click();
  const select = page.getByRole('combobox',{name:'Alasan keterlambatan',exact:true});
  await expect(select).toHaveValue('');
  await page.getByRole('button',{name:'Simpan laporan'}).click();
  expect(submitted).toBeUndefined();
  await select.selectOption('Kurir penuh');
  await page.getByRole('button',{name:'Simpan laporan'}).click();
  await expect(page.getByRole('status')).toContainText('1 laporan tersimpan');
  expect(submitted?.category).toBe('Kurir penuh');
});
