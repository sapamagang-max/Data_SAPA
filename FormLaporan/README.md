# FormLaporan

Beranda FormSAPA terbuka bagi pengunjung. Petugas tanpa sesi memilih **Buka ruang kerja toko** dan meminta tautan verifikasi di `/akses`. Setelah verifikasi, petugas yang memiliki penugasan dapat mengisi kondisi toko dan melaporkan pesanan. Riwayat mengikuti tanggal kalender WIB dari server.

## Menjalankan aplikasi

Gunakan Node.js 24. Instal dengan `npm ci`. Salin `.env.example` ke `.env.local` dan isi URL proyek Supabase serta publishable key. Jalankan `npm run dev`. Pada Vercel, gunakan root directory `FormLaporan` dan tetapkan kedua variabel sebelum build.

Kedua portal memakai migrasi di repositori Dasboard_SAPA. Admin perlu mendaftarkan akun Supabase Auth, menetapkan peran `store` ke satu kode toko, dan mengizinkan origin portal sebagai redirect Auth. Tautan masuk dibuka di browser yang sama dengan permintaan login.

## Pemeriksaan

Jalankan `npm run lint`, `npm test`, `npm run build`, dan `npm run typecheck`. Setelah build, jalankan `SAPA_BROWSER_CHANNEL=chrome npm run test:e2e` untuk uji akses tanpa login pada beberapa lebar layar.
