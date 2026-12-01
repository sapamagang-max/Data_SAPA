# SAPA Store — demo Phase 1

Prototipe lokal, data sintetis saja. Node.js 24 direkomendasikan. Jalankan perintah berikut dari folder `FormLaporan`.

```sh
npm ci
npm run dev
# buka http://localhost:3000
npm run lint
npm test
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
```

Cari MELATI lalu pilih T-DEMO-01 (DS) atau T-DEMO-02 (REG). ANGGREK tanpa shipment. Isi kondisi dengan nama dummy. Kontrol demo menyediakan snapshot 5 → 7, offline, kegagalan sekali, cutoff dan reset. Filter tanggal untuk melengkapi kewajiban kemarin; laporan hari ini terpisah. Semua perubahan di memori browser, reload menghapusnya.

Untuk memakai Chrome yang sudah terpasang, jalankan `SAPA_BROWSER_CHANNEL=chrome npm run test:e2e` setelah build. Tes menghasilkan screenshot sintetis mobile dan desktop di `docs/screenshots/`.

Aturan pelaporan ada di `src/domain/reporting.ts`, adapter demo ada di `src/repositories/mock.ts`, dan UI ada di `src/app/page.tsx` serta `src/features/store-portal/`. Tidak ada API tulis/server database, autentikasi, Supabase atau data perusahaan. Validasi adapter adalah simulasi, bukan kontrol keamanan produksi.

Status pengujian dan review tersedia di catatan Phase 1 dalam workspace TimSAPA. Jangan lanjut Phase 2 sebelum review form.

Untuk hosting Vercel, pilih preset Next.js dan atur **Root Directory** ke `FormLaporan`. Aplikasi demo tidak memerlukan variabel lingkungan.
