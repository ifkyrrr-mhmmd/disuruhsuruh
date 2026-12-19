# disuruhsuruh

Aplikasi web pemesanan jasa di Samarinda untuk pelanggan, admin, dan mitra. Proyek Full-Stack tim A26-CS031, Asah 2026.

[Website demo](https://disuruhsuruh.vercel.app/) · [Kontrak API](docs/api-contract.md) · [Database](docs/database.md) · [Deployment](docs/deployment-guide.md)

## Alur penggunaan

1. Pelanggan memilih Antar Barang, Titip Beli, Bersih Rumah atau Bersih Tandon di `/order`. Isi lokasi dan rincian layanan, periksa estimasi, lalu kirim pesanan. Simpan resi untuk pelacakan tanpa login.
2. Admin masuk di `/admin`, memeriksa pesanan, lalu menugaskan koordinator dan anggota tim bila diperlukan. Admin juga dapat membuat pesanan manual dan mengelola akun.
3. Mitra masuk di `/mitra`. Koordinator memulai pekerjaan dan melaporkan hasil. Admin memfinalisasi harga untuk pesanan yang memerlukan peninjauan.
4. Pelanggan memeriksa tagihan melalui resi. Setelah pembayaran tunai atau QRIS terkonfirmasi dan pesanan selesai, pelanggan dapat memberikan satu penilaian per pesanan.
5. Admin memeriksa ulasan, mengekspor pesanan ke CSV, dan membuka Analitik. Analitik Website memakai pesanan aplikasi. Analisis Bisnis memakai dataset CSV atau XLSX yang diunggah terpisah.

Gunakan data simulasi untuk demo. QRIS demo memakai Midtrans Sandbox. Minta akses portal kepada tim melalui kanal privat. Lindungi resi dan ekspor CSV karena dapat memuat informasi pelanggan.

## Arsitektur

| Direktori | Peran |
| --- | --- |
| [client](client) | React, Vite, Tailwind CSS, Radix UI, Axios dan Recharts |
| [client/api](client/api) | Fungsi sesi portal untuk Vercel dan server lokal Vite |
| [server/src](server/src) | REST API Express dengan awalan `/api/v1`, validasi Joi dan integrasi eksternal |
| [server/src/db/migrations](server/src/db/migrations) | Migrasi PostgreSQL untuk Neon |
| [server/test](server/test) | Pengujian layanan, API, sesi dan alur transaksi |

## Menjalankan secara lokal

Siapkan Node.js 22.13+ atau 24 LTS, npm dan database PostgreSQL Neon terpisah untuk pengembangan. Jalankan perintah dari root repository. Contoh berikut memakai PowerShell. Di macOS atau Linux, ganti `Copy-Item` dengan `cp`. Lewati penyalinan jika file lokal sudah ada.

~~~powershell
npm ci --prefix server
npm ci --prefix client
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
~~~

### Konfigurasi

- Pada `server/.env`, isi `DATABASE_URL` dengan koneksi Neon dan gunakan `NODE_ENV=development`. URL contoh hanya mengaktifkan mode memori untuk sebagian fungsi. Data sementara hilang saat proses berhenti.
- Buat dua nilai acak berbeda untuk `JWT_ACCESS_SECRET` dan `JWT_REFRESH_SECRET`. Jalankan perintah berikut dua kali dan simpan hasilnya hanya di backend.

~~~sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

- Gunakan `PORT=5000`, `FRONTEND_URL=http://localhost:5173`, dan `TRUST_PROXY_HOPS=0` untuk akses langsung lokal. Pada `client/.env`, tetapkan `VITE_API_URL=http://localhost:5000/api/v1`.
- Untuk database baru, isi `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD` (minimal 8 karakter), `SEED_ADMIN_NAME` dan `SEED_ADMIN_PHONE`. Gunakan nama berisi huruf dan spasi. Hapus sandi seed dari environment setelah akun dibuat. Akun mitra dapat dibuat melalui Kelola Akun.
- Untuk pengujian lokal tanpa transaksi nyata, aktifkan `PAYMENT_MOCK_ENABLED=true` pada server dan `VITE_ENABLE_PAYMENT_MOCK=true` pada client. Untuk Midtrans Sandbox, matikan kedua opsi, gunakan `MIDTRANS_IS_PRODUCTION=false`, lalu ikuti [konfigurasi kunci dan notifikasi](docs/deployment-guide.md). Gunakan COD jika belum mengatur QRIS.
- Jangan commit file .env atau menaruh kredensial privat dalam variabel VITE.

### Database dan server

Jalankan migrasi pada database pengembangan. Jalankan seed hanya saat menyiapkan database baru karena seed memperbarui katalog layanan.

~~~sh
cd server
npm run migrate
npm run migrate:status
npm run seed
npm run dev
~~~

Periksa [kesehatan server](http://localhost:5000/healthz). Untuk instalasi yang sudah memiliki data, lewati seed dan cadangkan database sebelum migrasi.

Buka terminal kedua dari root repository.

~~~sh
cd client
npm run dev
~~~

Buka [localhost:5173](http://localhost:5173). Jika port berubah, sesuaikan FRONTEND_URL dan mulai ulang backend. Jalankan frontend melalui Vite agar fungsi sesi tersedia.

## Model dan integrasi

Backend mengakses model melalui HTTP. Instalasi Python hanya diperlukan untuk menjalankan layanan model sendiri.

- **Estimasi harga.** [Kode pelatihan dan petunjuk API](https://github.com/dzakyay/Model-Prediksi-Harga-Layanan-Disuruhsuruh) dan [unduhan artefak model](https://github.com/dzakyay/Model-Prediksi-Harga-Layanan-Disuruhsuruh/tree/master/models). Gunakan `layer2_antar_barang_motor.joblib`, `layer2_antar_barang_mobil.joblib` dan `layer2_titip_beli.joblib` beserta metadata dari tim AI. Pertahankan folder `models/` di repo model. Setelah memasang dependensi repo tersebut, jalankan perintah di bawah dari root repo model. FastAPI memuat model. Cek `/api/v1/health` dan atur `AE_PREDICT_BASE_URL=http://127.0.0.1:8000/api/v1` pada backend lokal. Gunakan `python -m src.train --service all` bila perlu melatih ulang.
- **Kebersihan.** Estimasi menggunakan aturan tarif dan transportasi. Harga tertentu memerlukan survei atau konfirmasi admin.
- **Aidis.** Atur `RAG_API_URL` dan `RAG_API_TOKEN` sesuai [layanan RAG](https://github.com/A-Faris14/disuruhsuruh-rag). Widget publik menggunakan mode privat. Saat layanan gagal, pelanggan dapat menghubungi admin.
- **Sentimen.** Arahkan `SENTIMENT_API_URL` ke layanan analisis ulasan tim. Rating tetap tersimpan jika analisis belum tersedia.

~~~sh
uvicorn app:app --host 127.0.0.1 --port 8000
~~~

## Verifikasi dan deployment

~~~sh
npm test --prefix server
npm run build --prefix client
~~~

Tes server memakai penyimpanan sementara dan simulasi layanan. Simpan struktur kedua direktori karena tes sesi mengakses fungsi di client. Untuk Vercel, Render, dan Neon, ikuti [panduan deployment dan verifikasi](docs/deployment-guide.md).
