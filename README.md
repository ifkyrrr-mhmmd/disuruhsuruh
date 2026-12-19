# Disuruhsuruh | Full-Stack

Aplikasi web pemesanan jasa di Samarinda untuk pelanggan, admin, dan mitra. Proyek Full-Stack tim A26-CS031, Asah 2026.

[Website demo](https://disuruhsuruh.vercel.app/) · [Kontrak API](docs/api-contract.md) · [Database](docs/database.md) · [Deployment](docs/deployment-guide.md)

## Mulai dari sini

- **Mencoba aplikasi** - buka [formulir pesanan](https://disuruhsuruh.vercel.app/order) atau pilih **Tanya Aidis** di beranda. Pelanggan tidak perlu membuat akun.
- **Menjalankan kode** - ikuti [instalasi lokal](#menjalankan-secara-lokal). Untuk mencoba alur pertama, gunakan pembayaran tunai.
- **Menghubungkan layanan tim** - lihat [chatbot Aidis](#chatbot-aidis), [estimasi harga](#estimasi-harga), dan [sentimen ulasan](#sentimen-ulasan).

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

Siapkan Node.js 22.13+ atau 24 LTS, npm dan database PostgreSQL Neon terpisah untuk pengembangan. Jalankan perintah dari root repository. Contoh berikut memakai PowerShell. Di macOS atau Linux, gunakan `cp -n server/.env.example server/.env` dan `cp -n client/.env.example client/.env` untuk menggantikan dua baris `if`. Lewati penyalinan jika file lokal sudah ada.

### 1. Siapkan kode dan dependensi

Jika sudah mengekstrak ZIP, buka folder yang memuat `client` dan `server`, lalu langsung jalankan blok kedua.

~~~sh
git clone https://github.com/ifkyrrr-mhmmd/disuruhsuruh.git
cd disuruhsuruh
~~~

~~~powershell
npm ci --prefix server
npm ci --prefix client
if (!(Test-Path 'server/.env')) { Copy-Item server/.env.example server/.env }
if (!(Test-Path 'client/.env')) { Copy-Item client/.env.example client/.env }
~~~

### 2. Isi konfigurasi lokal

- Pada `server/.env`, isi `DATABASE_URL` dengan koneksi Neon dan gunakan `NODE_ENV=development`. URL contoh hanya mengaktifkan mode memori untuk sebagian fungsi. Data sementara hilang saat proses berhenti.
- Buat dua nilai acak berbeda untuk `JWT_ACCESS_SECRET` dan `JWT_REFRESH_SECRET`. Jalankan perintah berikut dua kali dan simpan hasilnya hanya di backend.

~~~sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

- Gunakan `PORT=5000`, `FRONTEND_URL=http://localhost:5173`, dan `TRUST_PROXY_HOPS=0` untuk akses langsung lokal. Pada `client/.env`, tetapkan `VITE_API_URL=http://localhost:5000/api/v1`.
- Untuk database baru, isi `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD` (minimal 8 karakter), `SEED_ADMIN_NAME` dan `SEED_ADMIN_PHONE`. Gunakan nama berisi huruf dan spasi. Hapus sandi seed dari environment setelah akun dibuat. Akun mitra dapat dibuat melalui Kelola Akun.
- Untuk pengujian lokal tanpa transaksi nyata, aktifkan `PAYMENT_MOCK_ENABLED=true` pada server dan `VITE_ENABLE_PAYMENT_MOCK=true` pada client. Untuk Midtrans Sandbox, matikan kedua opsi, gunakan `MIDTRANS_IS_PRODUCTION=false`, lalu ikuti [konfigurasi kunci dan notifikasi](docs/deployment-guide.md). Gunakan COD jika belum mengatur QRIS.
- Jangan commit file .env atau menaruh kredensial privat dalam variabel VITE.

### 3. Siapkan database dan jalankan Express

Jalankan migrasi pada database pengembangan. Jalankan seed hanya saat menyiapkan database baru karena seed memperbarui katalog layanan.

~~~sh
cd server
npm run migrate
npm run migrate:status
npm run seed
npm run dev
~~~

Periksa [kesehatan server](http://localhost:5000/healthz). Untuk instalasi yang sudah memiliki data, lewati seed dan cadangkan database sebelum migrasi.

### 4. Jalankan frontend

Buka terminal kedua dari root repository.

~~~sh
cd client
npm run dev
~~~

Buka [localhost:5173](http://localhost:5173). Jika port berubah, sesuaikan FRONTEND_URL dan mulai ulang backend. Jalankan frontend melalui Vite agar fungsi sesi tersedia.

### 5. Periksa instalasi

| Yang diperiksa | Hasil yang diharapkan |
| --- | --- |
| [Status API](http://localhost:5000/api/v1/health) | JSON dengan `status` bernilai `ok`. Langkah ini hanya memeriksa proses Express. |
| [Katalog](http://localhost:5000/api/v1/services) | Daftar layanan tersedia setelah migrasi dan seed. |
| [Portal admin](http://localhost:5173/admin) | Masuk dengan akun seed, lalu buat akun mitra melalui **Kelola Akun**. |
| [Portal mitra](http://localhost:5173/mitra) | Masuk dengan akun mitra yang baru dibuat. Tugas muncul setelah admin melakukan penugasan. |

## Model dan integrasi

Browser mengirim permintaan ke Express. Backend memilih layanan tujuan dan menangani responsnya. Untuk memakai layanan yang sudah dihosting tim, cukup atur `server/.env` dan mulai ulang Express. Python hanya diperlukan jika menjalankan layanan model sendiri.

### Chatbot Aidis

[Akses kode layanan RAG](https://github.com/A-Faris14/disuruhsuruh-rag) · [Integrasi Express](server/src/services/ragChat.service.js) · [Widget pelanggan](client/src/features/chat/FloatingChatWidget.jsx)

Aidis menggunakan *Retrieval-Augmented Generation* (RAG) untuk menjawab pertanyaan berdasarkan informasi layanan Disuruhsuruh. Kode layanan RAG dikelola di repositori terpisah. Jika GitHub menampilkan 404, konfirmasikan alamat dan akses dengan pemilik repositori. Aplikasi Full-Stack dapat memakai API yang sudah dihosting tanpa mengunduh repo tersebut.

**Konfigurasi backend**

~~~dotenv
RAG_API_URL=https://disuruhsuruh-rag-api.onrender.com
RAG_API_TOKEN=
RAG_TIMEOUT_MS=60000
~~~

Isi `RAG_API_TOKEN` dengan token dari pengelola RAG tanpa awalan `Bearer`. Express menambahkan awalan tersebut dan path `/chat` secara otomatis. Jangan isi URL dengan alamat GitHub. Untuk menjalankan demo tanpa token, kosongkan nilai contoh di `server/.env`. Aidis akan menampilkan pesan bantuan.

**Alur satu pertanyaan**

1. Widget mengirim `POST /api/v1/chat` dengan `message` sepanjang 1–500 karakter dan `persist_history: false`. Dalam mode ini backend Full-Stack tidak menyimpan sesi atau pesan ke database. Jika parameter dihilangkan, API memakai nilai bawaan `true`.
2. Express menyamarkan informasi kontak yang terdeteksi, lalu mengirim `{ "query": "..." }` ke `POST /chat` pada layanan RAG dengan token server.
3. Express membersihkan teks `answer` dan mengembalikan `data.reply` ke widget. Jika jawaban tidak tersedia, pelanggan mendapat arahan untuk menghubungi admin.

**Uji dari PowerShell** setelah Express berjalan. Uji ini menggunakan pertanyaan umum tanpa menyimpan riwayat di aplikasi.

~~~powershell
$body = @{
  message = 'Apa saja layanan Disuruhsuruh di Samarinda?'
  persist_history = $false
} | ConvertTo-Json

$result = Invoke-RestMethod -Method Post -Uri 'http://localhost:5000/api/v1/chat' -ContentType 'application/json' -Body $body
$result.data | Format-List reply, rag_status, is_fallback, suggest_whatsapp
~~~

| Hasil | Cara membacanya |
| --- | --- |
| `is_fallback = false` | Backend menerima teks dari RAG. Baca `reply` dan periksa `rag_status`. |
| `rag_status = insufficient_context` | Informasi yang ditemukan belum cukup. Widget menawarkan bantuan admin. |
| `is_fallback = true` | Express mengirim pesan cadangan. Periksa token, URL, dan akses ke `GET /health` pada layanan RAG. HTTP 200 dari Express saja belum membuktikan RAG berhasil. |
| HTTP 429 | Tunggu sebelum mencoba lagi. Hindari mengirim permintaan berulang. |

### Estimasi harga

[Kode pelatihan dan petunjuk API](https://github.com/dzakyay/Model-Prediksi-Harga-Layanan-Disuruhsuruh) dan [unduhan artefak model](https://github.com/dzakyay/Model-Prediksi-Harga-Layanan-Disuruhsuruh/tree/master/models). Gunakan `layer2_antar_barang_motor.joblib`, `layer2_antar_barang_mobil.joblib` dan `layer2_titip_beli.joblib` beserta metadata dari tim AI. Pertahankan folder `models/` di repo model. Setelah memasang dependensi repo tersebut, jalankan perintah di bawah dari root repo model. FastAPI memuat model. Cek `/api/v1/health` dan atur `AE_PREDICT_BASE_URL=http://127.0.0.1:8000/api/v1` pada backend lokal. Gunakan `python -m src.train --service all` bila perlu melatih ulang.

~~~sh
uvicorn app:app --host 127.0.0.1 --port 8000
~~~

Untuk Antar Barang dan Titip Beli, backend dapat memakai tarif SOP saat prediksi gagal. Bersih Rumah dan Bersih Tandon menggunakan aturan tarif dan transportasi. Harga tertentu memerlukan survei atau konfirmasi admin. Lihat [implementasi estimasi](server/src/services/aePricing.service.js).

### Sentimen ulasan

Atur `SENTIMENT_API_URL` ke alamat dasar layanan sentimen. [Adapter backend](server/src/adapters/sentiment.adapter.js) menambahkan `/predict` dan mengirim teks ulasan yang sudah disamarkan kontaknya, kategori layanan, serta ID pesanan. Rating tetap tersimpan jika analisis belum tersedia.

## Verifikasi dan deployment

~~~sh
npm test --prefix server
npm run build --prefix client
~~~

Tes server memakai penyimpanan sementara dan simulasi layanan. Simpan struktur kedua direktori karena tes sesi mengakses fungsi di client. Untuk Vercel, Render, dan Neon, ikuti [panduan deployment dan verifikasi](docs/deployment-guide.md).
