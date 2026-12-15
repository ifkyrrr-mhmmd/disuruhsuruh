# Deployment DISURUHSURUH untuk demo ASAH

Frontend memakai Vercel, backend memakai Render dan PostgreSQL memakai Neon. Gunakan Node.js 22 atau 24 LTS. Untuk demo, aplikasi berjalan dalam mode produksi dengan Midtrans Sandbox. Pisahkan database demo dari transaksi riil.

## 1. Persiapan

- Siapkan backup database dan catat deployment frontend serta backend yang akan dipakai jika perlu rollback. Jangan memasukkan kredensial, file .env, dump, atau data pelanggan ke Git.
- Bandingkan `server/.env.example` dengan konfigurasi Render. Buat nilai rahasia baru secara terpisah melalui pengelola rahasia, misalnya `openssl rand -hex 32` untuk setiap kunci baru. Pertahankan kunci enkripsi refund jika data lama masih dipakai.
- Jalankan `npm ci` dan `npm test` dari `server`. Dari `client` jalankan `npm ci` dan `npm run build`. Gunakan checkout lengkap karena tes sesi juga membaca fungsi Vercel.
- Pastikan ada akun admin aktif sebelum berpindah dari versi PIN. Untuk instalasi baru saja, jalankan `npm run seed` setelah migrasi dengan `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_PHONE` dan `SEED_ADMIN_NAME`. Hapus variabel seed dari layanan setelah inisialisasi. Jangan jalankan seed demo pada data riil.

## 2. Neon dan Render

Gunakan root `server`, build `npm ci` dan start `npm start`. Isi variabel berikut di Render. Validasi startup produksi menghentikan proses jika konfigurasi wajib tidak sesuai.

| Variabel | Pengaturan |
| --- | --- |
| `NODE_ENV` | `production`, termasuk untuk demo publik |
| `DATABASE_URL` | URL PostgreSQL Neon. Gunakan peran runtime dengan izin minimum. Aktifkan TLS, pertahankan verifikasi sertifikat dan nama host |
| `JWT_ACCESS_SECRET` dan `JWT_REFRESH_SECRET` | Dua nilai acak berbeda, masing-masing minimal 32 karakter |
| `REFUND_ENCRYPTION_KEY` | 64 digit heksadesimal acak untuk AES-256-GCM. Simpan cadangan di pengelola rahasia |
| `FRONTEND_URL` | Origin HTTPS Vercel yang tepat, tanpa path atau slash akhir. Pisahkan dengan koma bila perlu. Hindari wildcard |
| `TRUST_PROXY_HOPS` | Default `0`. Pakai `1` hanya setelah memastikan ada tepat satu proxy tepercaya yang mengatur alamat klien dan backend tidak bisa dicapai lewat jalur lebih pendek |
| `PAYMENT_MOCK_ENABLED` | `false` |
| `MIDTRANS_IS_PRODUCTION` | `false` untuk demo |
| `MIDTRANS_SERVER_KEY` | Server Key Sandbox di backend |
| `MIDTRANS_SIGNATURE_SECRET_KEY` | Signature Secret Key Sandbox dari akun yang sama, terpisah dari Server Key |
| `RAG_API_URL`, `RAG_API_TOKEN`, `AE_PREDICT_BASE_URL`, `SENTIMENT_API_URL` | Sesuaikan URL HTTPS tim AE dan token Aidis. Pastikan penyedia menyetujui pemrosesan data demo |

Gunakan koneksi langsung dan peran migrasi terpisah untuk `npm run migrate:status` lalu `npm run migrate` jika ada migrasi tertunda. Perubahan sesi ini menggunakan tabel `authentications` yang sudah ada. Periksa `/healthz` dan login uji setelah startup. Pemeriksaan health saja tidak menguji koneksi database.

Pembatasan permintaan berlaku per proses. Login melalui fungsi Vercel dapat berbagi IP keluar, sehingga ada batas tambahan per akun. Periksa hitungan proxy dan log dengan dua klien uji. Untuk beberapa instance, gunakan penyimpanan penghitung bersama. Batasi siapa yang dapat membaca log platform dan masa simpannya.

## 3. Vercel

- Root `client`, framework Vite, build `npm run build`, output `dist`. Pastikan fungsi Node `api/session.js` ikut terpasang. Mengunggah folder dist saja tidak cukup.
- Isi `VITE_API_URL` dengan URL HTTPS Render berakhiran `/api/v1` untuk build dan runtime fungsi. Jangan menaruh kunci apa pun di variabel VITE. Set `VITE_ENABLE_PAYMENT_MOCK=false`. Jika host API berubah dari onrender.com, sesuaikan `connect-src` pada `vercel.json`.
- Login, pembaruan dan logout memakai fungsi same-origin `/api/session`. Fungsi memeriksa origin, metode dan header portal. Cookie refresh per portal bersifat Secure, HttpOnly, SameSite=Strict dengan masa 7 hari yang diperbarui saat rotasi. Access token 15 menit hanya ada di memori tab.
- Rilis frontend dan backend bersama pada lingkungan demo. Tab versi lama perlu dimuat ulang dan pengguna lama perlu login sekali. Jika harus rollback, pulihkan kedua versi secara berpasangan.

## 4. Verifikasi sebelum dibagikan

1. Uji login, refresh halaman, dua tab, logout per portal, penonaktifan akun uji dan reset sandi. Cek API tidak menyimpan respons di cache. Periksa peta, lokasi, tracking dan ekspor CSV.
2. Atur Payment notification URL Midtrans Sandbox ke origin Render diikuti `/api/v1/payments/notification`. Lepas tunnel sementara setelah berpindah. Untuk demo gunakan simulator Sandbox, jangan gunakan uang asli.
3. Uji satu tagihan Sandbox baru dari website. Cocokkan ID, nominal, notifikasi, status lunas, ulasan dan analitik. Backend memeriksa status tagihan melalui API Midtrans sebelum menandai lunas. Periksa juga COD dan pembatalan.
4. Gunakan data sintetis. Tautan tracking masih memberikan akses berdasarkan resi. Pembatasan kolom dan penyamaran kontak tidak menjamin anonimitas alamat atau catatan bebas. Lindungi tautan seperti informasi pribadi.
5. Rotasi kredensial yang pernah dibagikan melalui chat atau screenshot sebelum peluncuran. Untuk kunci enkripsi data tersimpan, lakukan migrasi terencana agar data tetap bisa dibaca.
