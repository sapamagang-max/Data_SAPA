# FormLaporan

Portal produksi terbuka tanpa akun. Pengunjung memilih toko di FormSAPA. DasboardSAPA menampilkan monitoring dan menerima CSV melalui fungsi publik Supabase. Rute lama /akses mengarah ke beranda.

## Menjalankan aplikasi

Gunakan Node.js 24. Instal dengan `npm ci`. Salin `.env.example` ke `.env.local` dan isi URL proyek Supabase serta publishable key. Jalankan `npm run dev`. Pada Vercel, gunakan root directory `FormLaporan` dan tetapkan kedua variabel sebelum build.

Kedua portal memakai migrasi di repositori Dasboard_SAPA. Pilih toko dari hasil pencarian untuk mengisi kondisi dan laporan.

## Pemeriksaan

Jalankan `npm run lint`, `npm test`, `npm run build`, dan `npm run typecheck`. Setelah build, jalankan `SAPA_BROWSER_CHANNEL=chrome npm run test:e2e` untuk uji akses tanpa login pada beberapa lebar layar.
