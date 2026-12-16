# API Contract Final v2: disuruhsuruh Samarinda

Kontrak resmi antarmuka RESTful API versi 2 untuk proyek **disuruhsuruh** (Real Case Capstone Asah 2026). Mencakup dua batas komunikasi:
1. **Frontend React <-> Backend Express (Internal Tim FS)** di bawah prefix `/api/v1`.
2. **Backend Express (FS) <-> Layanan Model Prediksi & Chatbot (Tim AE)**.

- **Acuan Database:** `docs/database-v2.md` (14 Tabel Relasional 3NF)
- **Standar Engineering & Security:** `.agents/skills/disuruhsuruh-dev/SKILL.md`

---

## 1. Konvensi Umum (FE <-> BE)

- **Base URL Lokal:** `http://localhost:5000/api/v1`
- **Base URL Produksi:** `https://disuruhsuruh-api.onrender.com/api/v1`
- **Format Data:** `application/json` (UTF-8), timestamp ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`).
- **Header Autentikasi (Route Terproteksi):** `Authorization: Bearer <access_token>`
- **Format Response Sukses (200 / 201):**
  ```json
  {
    "status": "success",
    "message": "Deskripsi singkat",
    "data": {}
  }
  ```
- **Format Response Gagal Client (400 / 401 / 403 / 404 / 409 / 429):**
  ```json
  {
    "status": "fail",
    "error_code": "INVARIANT_ERROR",
    "message": "Pesan jelas yang dapat ditampilkan ke pengguna"
  }
  ```
- **Format Response Error Server (500 / 503):**
  ```json
  {
    "status": "error",
    "error_code": "INTERNAL_SERVER_ERROR",
    "message": "Terjadi kendala pada server. Silakan coba lagi."
  }
  ```

### Aturan Keamanan Wajib di Semua Endpoint
1. **Action-Confirmation Binding**: Endpoint mutasi status/keuangan kritis wajib menerima `expected_status` (dan `expected_amount` / `expected_mitra_price` jika menyangkut nominal) untuk mencegah *race condition*, klik ganda, dan persetujuan pada nominal basi.
2. **Server-Side Pricing**: Customer dan Mitra tidak pernah mengirimkan angka tarif final mentah; semua angka dihitung server / layanan AE. Hanya Admin yang memiliki hak override nominal final disertai alasan.
3. **Rate Limiting Berjenjang**: Login (maks 8 req / 15 menit), Create Order (maks 10 req / 15 menit), Switch Payment & Refund (maks 10 req / 15 menit), Chat & Re-Predict AE (maks 20 req / 15 menit).

---

## 2. Modul Autentikasi (`ADMIN` & `MITRA`)

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Publik (Rate-limited) | Login portal Admin atau Mitra via tabel `users` |
| `PUT` | `/auth/refresh` | Publik (Token Hash) | Rotasi Refresh Token -> terbitkan Access & Refresh Token baru |
| `DELETE` | `/auth/logout` | Publik / Auth | Hapus Refresh Token dari tabel `authentications` |
| `GET` | `/auth/me` | Auth (`ADMIN` / `MITRA`) | Ambil profil & status akun user yang sedang login |

**Sesi browser**. Frontend menghubungi `/api/session` di origin yang sama dengan header `X-DSS-Portal` bernilai `admin` atau `mitra`. Gunakan POST dengan username dan password, PUT untuk rotasi otomatis, DELETE untuk keluar. Fungsi sesi hanya mengembalikan access token dan profil saat login atau pembaruan. Cookie refresh bersifat HttpOnly dan dipisahkan per portal. Respons memuat `Cache-Control: private, no-store`.

Kontrak login, refresh dan logout di bawah ini berlaku untuk komunikasi antarpeladen. Browser mengakses `/auth/me` dan API bisnis melalui Bearer token. Login PIN lama telah dihapus. Keluar mencabut sesi perangkat tersebut. Menonaktifkan akun atau mereset sandi mencabut semua sesi akun.

### `POST /api/v1/auth/login`
- **Request Body:**
  ```json
  {
    "portal": "mitra",
    "username": "budi_kurir",
    "password": "PasswordKuat123!"
  }
  ```
  *Validasi server:* `portal` (`"admin"` | `"mitra"`) wajib cocok dengan `users.role`, `users.is_active === true`, dan `bcrypt.compare` cocok.
- **Response 200 OK:**
  ```json
  {
    "status": "success",
    "message": "Login berhasil",
    "data": {
      "access_token": "<jwt-hs256-15m>",
      "refresh_token": "<jwt-hs256-7d>",
      "user": {
        "id": "uuid",
        "name": "Budi Santoso",
        "username": "budi_kurir",
        "phone": "085200001111",
        "role": "MITRA",
        "is_available": true
      }
    }
  }
  ```

### `PUT /api/v1/auth/refresh`
- **Request Body:** `{ "refresh_token": "<jwt-refresh>" }`
- **Perilaku:** Verifikasi signature `JWT_REFRESH_SECRET`, cek `token_hash` ada di tabel `authentications`, cek `users.is_active === true`. Hapus baris token lama dan simpan hash token baru (token rotation). Jika tidak valid/nonaktif -> `401 AUTHENTICATION_ERROR`.

---

## 3. Modul Publik Customer (Tanpa Login)

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/health` | Cek kesehatan API (plus `GET /healthz` di root server Render) |
| `GET` | `/services` | Ambil 5 layanan aktif, daftar 10 Kecamatan & 9 Lokasi Belanja |
| `GET` | `/pricing/route` | Hitung jarak OSRM + validasi Polygon GeoJSON Samarinda + auto-deteksi Kecamatan |
| `POST` | `/pricing/estimate` | Prediksi Harga #1 via proxy AE (+ fallback 3 detik + log `ai_inference_logs`) |
| `POST` | `/orders` | Ajukan pesanan baru (belum bayar, status `PENDING_REVIEW`, resi `nano_id` 12 char) |
| `GET` | `/orders/:nanoId` | Pelacakan publik (PII masked), perbandingan awal vs aktual, info bayar/QRIS |
| `POST` | `/orders/:nanoId/review` | Satu penilaian untuk pesanan berstatus `COMPLETED` |
| `PATCH` | `/orders/:nanoId/cancel` | Batalkan pesanan oleh Customer (hanya saat `PENDING_REVIEW`) |
| `PATCH` | `/orders/:nanoId/payment-method` | Ganti metode bayar `COD <-> QRIS_DIGITAL` (hanya saat `AWAITING_PAYMENT` & `UNPAID`) |
| `POST` | `/orders/:nanoId/refund-request` | Ajukan klaim refund pasca-bayar (enkripsi rekening AES-256-GCM) |
| `POST` | `/chat` | Kirim pesan ke Floating Chatbot Gen AI (proxy ke AE `POST /companion/chat`) |
| `GET` | `/chat/:sessionToken` | Muat riwayat percakapan sesi chatbot Customer |

### `GET /api/v1/pricing/route`
- **Query Params:** `pickup_lat`, `pickup_lng`, `dropoff_lat`, `dropoff_lng`, `service_type`
- **Response 200 OK:**
  ```json
  {
    "status": "success",
    "data": {
      "distance_km": 8.4,
      "duration_minutes": 21,
      "pickup_district": "Samarinda Ulu",
      "dropoff_district": "Samarinda Seberang",
      "geometry": { "type": "LineString", "coordinates": [] }
    }
  }
  ```
- **Error 400 (`OUT_OF_COVERAGE`):** Jika salah satu pin berada di luar Polygon administratif Kota Samarinda.

### `POST /api/v1/pricing/estimate`
- **Request Body (Contoh Antar Barang):**
  ```json
  {
    "service_type": "antar_barang",
    "distance_km": 8.4,
    "pickup_district": "Samarinda Ulu",
    "dropoff_district": "Samarinda Seberang",
    "service_details": {
      "vehicle_type": "motor",
      "additional_stops": 1,
      "urgency_level": "normal",
      "item_condition": "standard"
    }
  }
  ```
  *Catatan:* `is_night_order` untuk `antar_barang` dan `difficulty_level` untuk `titip_beli` dihitung otomatis di Backend agar konsisten.
- **Response 200 OK:**
  ```json
  {
    "status": "success",
    "data": {
      "recommended_price": 24000,
      "currency": "IDR",
      "breakdown": {
        "base_tariff": 10000,
        "distance_fee": 11000,
        "additional_stops_fee": 3000,
        "urgency_fee": 0,
        "night_fee": 0
      },
      "model_name": "antar_barang_motor_v1",
      "is_fallback": false,
      "disclaimer": "Tarif ini adalah estimasi awal dan dapat berubah sewaktu-waktu menyesuaikan kondisi aktual di lapangan atas persetujuan Admin."
    }
  }
  ```

### `POST /api/v1/orders`
- **Request Body:**
  ```json
  {
    "service_type": "titip_beli",
    "customer_name": "Rina Uji",
    "customer_phone": "085200009999",
    "pickup_address": "Pasar Segiri Samarinda",
    "dropoff_address": "Jl. Pramuka 5 No. 12",
    "pickup_lat": -0.4902,
    "pickup_lng": 117.1422,
    "dropoff_lat": -0.4721,
    "dropoff_lng": 117.1611,
    "preferred_payment_method": "COD",
    "service_details": {
      "shopping_location": "Pasar Segiri",
      "item_count": 5,
      "store_count": 2,
      "difficulty_item": "sedang/banyak",
      "shopping_list": "Bawang merah 1/2 kg, ayam potong 1 ekor",
      "estimated_items_cost": 65000
    }
  }
  ```
- **Perilaku Transaksi SQL:** Validasi Polygon Kota Samarinda -> hitung jarak & Prediksi AI #1 di server -> insert `orders` (`status: 'PENDING_REVIEW'`) + insert tabel subtype (`phase: 'initial'`) + insert `payments` rencana awal (`status: 'UNPAID'`) + log `ai_inference_logs` (`stage: 'initial'`).
- **Response 201 Created:** Mengembalikan `nano_id` (12 char, misal `ds_a9x2k8m4p1q7`), `status`, `initial_estimated_price`, dan `tracking_url`.

### `GET /api/v1/orders/:nanoId`
- **Response 200 OK (Ringkas):**
  ```json
  {
    "status": "success",
    "data": {
      "nano_id": "ds_a9x2k8m4p1q7",
      "service_type": "cleaning_rumah",
      "status": "AWAITING_PAYMENT",
      "customer_name_masked": "Ri** U**",
      "customer_phone_masked": "0852****9999",
      "pickup_address": "Basecamp Citra Griya, Karang Asam Ilir",
      "dropoff_address": "Jl. Pramuka 5 No. 12",
      "pickup_district": "Sungai Kunjang",
      "dropoff_district": "Samarinda Ulu",
      "distance_km": 6.5,
      "mitra_name": "Budi Santoso",
      "pricing": {
        "initial_estimated_price": 150000,
        "mitra_predicted_price": 225000,
        "final_price": 225000,
        "items_reimbursement_amount": 0,
        "total_payable": 225000,
        "has_price_change": true,
        "mitra_adjustment_notes": "Penambahan durasi dari 2.0 jam menjadi 3.0 jam untuk kamar mandi",
        "price_override_reason": "Disetujui sesuai kondisi lapangan"
      },
      "details": {
        "initial": { "dirt_level": "general cleaning", "worker_count": 1, "duration_hours": 2.0 },
        "actual": { "dirt_level": "general cleaning", "worker_count": 1, "duration_hours": 3.0 }
      },
      "payment": {
        "method": "QRIS_DIGITAL",
        "status": "UNPAID",
        "amount": 225000,
        "qris_qr_url": "https://...",
        "expires_at": "2026-12-07T06:45:00.000Z"
      }
    }
  }
  ```

### `POST /api/v1/orders/:nanoId/review`

Pemegang tautan pelacakan dapat mengirim satu penilaian tanpa login atau konfirmasi nomor WhatsApp. Gunakan bilangan bulat 1–5 untuk `rating`. Kolom `text` opsional dan panjangnya maksimal 500 karakter.

```json
{ "rating": 5, "text": "Barang sampai dengan cepat dan aman." }
```

Status `201` menandakan penilaian sudah tersimpan. Backend memproses teks secara terpisah. Penilaian tanpa teks hanya masuk ke perhitungan bintang. Pesanan yang belum selesai atau sudah dinilai menghasilkan `409`. Pelacakan publik hanya menampilkan nilai bintang dari penilaian.

### `PATCH /api/v1/orders/:nanoId/payment-method`
- **Request Body:**
  ```json
  {
    "payment_method": "QRIS_DIGITAL",
    "expected_status": "AWAITING_PAYMENT"
  }
  ```
- **Aturan:** Hanya dapat dijalankan jika `orders.status === 'AWAITING_PAYMENT'` dan belum ada payment berstatus `'PAID'`. Jika diubah ke `'QRIS_DIGITAL'`, server langsung membuat QRIS Midtrans aktif berumur 15 menit.

### `POST /api/v1/chat`
- **Request Body:**
  ```json
  {
    "session_token": "sess_optional_existing_token",
    "message": "Halo, layanan bersih-bersih minimal berapa jam?"
  }
  ```
- **Perilaku:** Validasi panjang `message` (1-500 char) -> buat/ambil `chat_sessions` -> simpan pesan `user` ke `chat_messages` -> panggil AE `POST /companion/chat` lewat server -> simpan jawaban `assistant` ke `chat_messages` -> kembalikan jawaban plain text (+ fallback sopan + link WA Admin bila AE timeout).

---

## 4. Modul Portal Mitra (`role === 'MITRA'`)

Seluruh endpoint di bawah prefix `/api/v1/mitra/*` wajib melewati `authenticate` + `authorizeRole('MITRA')`. Seluruh query order mengikat `WHERE id = $1 AND mitra_id = $2` (anti-IDOR `403`).

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `PATCH` | `/mitra/availability` | Toggle status `is_available` (`true`: Siap Kerja, `false`: Libur) |
| `GET` | `/mitra/orders` | Daftar tugas Mitra (`?scope=active` atau `?scope=history`) |
| `GET` | `/mitra/orders/:id` | Detail penuh 1 tugas milik Mitra (termasuk alamat & WA Customer) |
| `PATCH` | `/mitra/orders/:id/start` | Mulai kerjakan tugas (`MITRA_ASSIGNED -> IN_PROGRESS`) |
| `POST` | `/mitra/orders/:id/repredict` | Preview Prediksi AI #2 dari variabel aktual lapangan |
| `POST` | `/mitra/orders/:id/complete-match` | **Jalur Cepat:** Sesuai pesanan awal -> langsung `AWAITING_PAYMENT` |
| `POST` | `/mitra/orders/:id/submit-adjustment` | **Jalur Penyesuaian:** Simpan `phase='actual'` + kirim ke Admin (`AWAITING_FINAL_PRICE`) |
| `POST` | `/mitra/orders/:id/confirm-cod` | Konfirmasi terima tunai COD -> `COMPLETED` & `PAID` |

### `POST /api/v1/mitra/orders/:id/repredict`
- **Request Body:**
  ```json
  {
    "actual_details": {
      "dirt_level": "general cleaning",
      "worker_count": 1,
      "duration_hours": 3.0
    }
  }
  ```
- **Response 200 OK:** Mengembalikan `recommended_price`, `breakdown`, `model_name`, `is_fallback` (belum mengubah status order, hanya preview Prediksi #2).

### `POST /api/v1/mitra/orders/:id/complete-match` (Jalur Cepat - Bypass Admin)
- **Request Body:**
  ```json
  {
    "expected_status": "IN_PROGRESS",
    "expected_price": 22000,
    "items_reimbursement_amount": 68500
  }
  ```
- **Perilaku:** Khusus untuk `titip_beli`, Mitra mengisi nominal struk aktual pada `items_reimbursement_amount` (0 untuk layanan lain). Server memindahkan status langsung ke `AWAITING_PAYMENT`, membuat/memperbarui baris `payments` (`amount = final_price + items_reimbursement_amount`), dan langsung generate QRIS jika metode bayar Customer adalah `QRIS_DIGITAL`.

### `POST /api/v1/mitra/orders/:id/submit-adjustment` (Jalur Penyesuaian -> Admin)
- **Request Body:**
  ```json
  {
    "expected_status": "IN_PROGRESS",
    "actual_details": {
      "dirt_level": "general cleaning",
      "worker_count": 1,
      "duration_hours": 3.0
    },
    "items_reimbursement_amount": 0,
    "mitra_adjustment_notes": "Customer minta tambah 1 jam untuk bersihkan kamar mandi & balkon"
  }
  ```
- **Perilaku:** Server menghitung ulang Prediksi AI #2 (server-side, tidak percaya angka dari client), menyimpan baris `phase = 'actual'` di tabel subtype terkait, menyimpan `mitra_predicted_price` & `mitra_adjustment_notes`, log ke `ai_inference_logs` (`stage = 'reprediction'`), dan mengubah status order menjadi `AWAITING_FINAL_PRICE`.

### `POST /api/v1/mitra/orders/:id/confirm-cod`
- **Request Body:**
  ```json
  {
    "expected_status": "AWAITING_PAYMENT",
    "expected_amount": 225000
  }
  ```
- **Perilaku:** Cek metode aktif di `payments` adalah `'COD'` dan `amount === expected_amount`. Dalam satu transaksi SQL: update `payments.status = 'PAID'`, `paid_at = NOW()`, dan `orders.status = 'COMPLETED'`.

---

## 5. Modul Portal Admin (`role === 'ADMIN'`)

Seluruh endpoint di bawah prefix `/api/v1/admin/*` wajib melewati `authenticate` + `authorizeRole('ADMIN')`.

### A. Kelola Akun (`users`)
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/admin/users` | Daftar akun (`?role=MITRA|ADMIN&available=true&active=true`) |
| `POST` | `/admin/users` | Buat akun `MITRA` / `ADMIN` baru (hash `bcrypt`, tanpa `password_hash` di response) |
| `PATCH` | `/admin/users/:id/status` | Ubah `is_active`; jika `false` -> hapus seluruh token user di `authentications` |
| `PATCH` | `/admin/users/:id/reset-password` | Set password baru -> hapus seluruh token lama di `authentications` |

### B. Operasional Order, Finalisasi Harga & Analitik DS
| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/admin/stats` | Ringkasan metrik dashboard (termasuk jumlah `awaiting_final_price`) |
| `GET` | `/admin/reviews` | Daftar penilaian, jumlah, rata-rata dan distribusi rating. Filter `from`, `to`, `service`, `mitra`, `rating`, `q`, `kind` (positive, negative, stars), `sort` (newest, oldest), `page` mulai 1. Sepuluh ulasan per halaman. |
| `GET` | `/admin/analytics` | Filter from, to, service, method. Tren per jam, omzet jasa lunas, sebaran pesanan, selisih harga, rata-rata bintang dan statistik sentimen dalam `data.reviews` |
| `GET` | `/admin/orders` | Pencarian nama atau resi lewat parameter q. Daftar order (`?status=...&district=...&service=...&limit=50&offset=0`) |
| `POST` | `/upload` | Validasi dan simpan satu file transaksi bulanan untuk Analisis bisnis |
| `GET` | `/datasets` | Daftar file aktif, periode, jumlah baris, ukuran, dan waktu unggah |
| `GET` | `/admin/analytics/business` | KPI, grafik, temuan bisnis, pilihan filter, dan pratinjau transaksi dari file aktif |
| `GET` | `/admin/orders/:id` | Detail pesanan, data awal dan aktual, pembayaran, log AI, info Mitra, ulasan, dan hasil sentimen di `data.review.analysis` |
| `POST` | `/admin/orders/:id/review/analyze` | Endpoint cadangan untuk mengulang analisis yang belum memiliki hasil. Kirim `{}`. Admin bisa memilih Coba analisis lagi pada rincian ulasan tertulis tanpa hasil |
| `POST` | `/admin/orders/manual` | Input Pesanan Manual (4 layanan + `layanan_lainnya`), opsional langsung pilih `mitra_id` |
| `PATCH` | `/admin/orders/:id/assign` | Tugaskan Mitra (`PENDING_REVIEW`/`CONFIRMED -> MITRA_ASSIGNED`) atau Re-assign saat `MITRA_ASSIGNED` |
| `PATCH` | `/admin/orders/:id/finalize-price` | Finalisasi harga dari `AWAITING_FINAL_PRICE -> AWAITING_PAYMENT` |
| `PATCH` | `/admin/orders/:id/cancel` | Tolak order baru atau batalkan order darurat (`CANCELLED_BY_ADMIN`) + alasan wajib |
| `GET` | `/admin/export` | Ekspor rekap CSV aman (anti formula injection, tanpa data rahasia) |
| `GET` | `/admin/refunds` | Daftar klaim refund (dekripsi rekening khusus Admin) |
| `PATCH` | `/admin/refunds/:id/complete` | Selesaikan transfer refund + simpan `transfer_receipt_url` & `processed_by` |

### `PATCH /api/v1/admin/orders/:id/assign`
- **Request Body:**
  ```json
  {
    "mitra_id": "uuid-mitra-aktif",
    "expected_status": "PENDING_REVIEW"
  }
  ```
  *Catatan:* Untuk Re-assign sebelum Mitra jalan, kirim `expected_status: "MITRA_ASSIGNED"`. Backend memastikan `users.role === 'MITRA'`, `is_active === true`, dan `is_available === true`.

### `PATCH /api/v1/admin/orders/:id/finalize-price`
- **Request Body:**
  ```json
  {
    "expected_status": "AWAITING_FINAL_PRICE",
    "expected_mitra_price": 225000,
    "decision": "override",
    "final_price": 215000,
    "price_override_reason": "Diskon Rp10.000 untuk pelanggan tetap"
  }
  ```
  *Aturan:* `decision` bernilai `"approve_mitra"` (pakai `mitra_predicted_price`) atau `"override"` (wajib isi `final_price` dan `price_override_reason`). Server mencatat `approved_by = req.user.id`, mengubah status menjadi `AWAITING_PAYMENT`, menghitung `payments.amount = final_price + items_reimbursement_amount`, dan otomatis menerbitkan QRIS Midtrans jika metode aktif Customer adalah `'QRIS_DIGITAL'`.

---

### Analitik → Analisis bisnis

Ketiga rute baru memakai awalan `/api/v1` dan sesi admin. Pasang dependensi server lalu jalankan migrasi `010_analytics_datasets` sebelum memakai PostgreSQL. Tabel ini menyimpan file asli, baris hasil validasi dan waktu pengarsipan. Mode uji tanpa database hanya menyimpan data aktif selama proses berjalan. Unggahan tidak membuat pesanan aplikasi atau mengubah statistik sentimen.

Kirim `POST /api/v1/upload` sebagai `multipart/form-data` dengan satu kolom `file` (CSV atau XLSX, maksimal 5 MB dan 10.000 baris). Gunakan baris pertama untuk judul kolom. Untuk XLSX, aplikasi membaca lembar pertama. Contoh format dapat diunduh dari dashboard.

- Kolom wajib meliputi Tanggal, ID Order, Petugas, Cash, Potongan Admin, Uang Freelence dan Jenis Jasa. Header Keterangan juga diterima untuk Jenis Jasa. ID pelanggan dapat memakai Cust atau ID Cust.
- Secara bawaan file baru digabungkan dengan file aktif. Nama file yang sama menggantikan versi lama. Parameter `?replace_existing=true` mengarsipkan semua file aktif. File yang gagal validasi tidak mengubah data aktif.
- Satu baris mewakili satu penugasan. Baris identik hanya dihitung sekali. Nomor pesanan dibedakan per bulan. Cancel masuk ke tingkat pembatalan dan jumlah seluruh pelanggan. Angka keuangan berasal dari penugasan selesai.
- Tanggal kosong mengikuti bulan mayoritas file dan tidak masuk tren harian atau rentang tanggal. Tanggal yang terisi mengikuti tahun pada file.

`GET /api/v1/admin/analytics/business` menerima parameter opsional `month` (YYYY-MM atau nama bulan dan tahun), `start_date`, `end_date` (YYYY-MM-DD, inklusif), `service_type`, `staff_name`, dan `area` (pengambilan, singgahan, atau pengantaran).

Hasil berada di `data`. Nilai `kpi`, `charts`, dan `business_insights` dihitung dari semua baris yang lolos filter. Parameter `page` (mulai 1) dan `page_size` (1-100, bawaan 100) hanya memengaruhi `records`. Respons menyertakan `page`, `page_size`, dan `total_pages`. Saat `data.status` bernilai `empty`, pilihan pada `filter_options` tetap tersedia untuk mengganti filter.

---

## 6. Webhook Pembayaran Midtrans

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/midtrans/webhook` | Midtrans Server (SHA-512 Signature) | Terima notifikasi `settlement`/`capture` -> update atomik `payments.status = 'PAID'` & `orders.status = 'COMPLETED'` |

---

## 7. Kontrak Integrasi Backend Express (FS) <-> Layanan AI Engineer (AE)

Diselaraskan 100% dengan OpenAPI 3.1.0 **Smart Pricing Predictor API V2 (2-Layer)** dan **DISURUHSURUH RAG API Handover**.

### 7.1 Smart Pricing Predictor V2 (2-Layer Aditif Terbatas)
- **Base URL:** `https://dzakyay.pythonanywhere.com/api/v1` (env: `AE_PREDICT_BASE_URL`)
- **Timeout Express:** `5000 ms` (`AE_PREDICT_TIMEOUT_MS`), jika timeout/error -> otomatis fallback ke rumus Layer 1 SOP resmi di Express dan catat `is_fallback = true` ke `ai_inference_logs`.
- **Zona Waktu `is_night_order`:** Wajib dikirim eksplisit oleh Express (`1` jika jam lokal 22.00-06.00 WITA, `0` di luar jam tersebut) karena server PythonAnywhere menggunakan UTC.
- **Mapping `urgency_level`:** Endpoint motor menggunakan `'reguler' | 'urgent'`, endpoint mobil menggunakan `'normal' | 'urgent'` (otomatis dipetakan oleh Express).
- **Endpoint Aktif:**
  - `GET /api/v1/health` (cek status model `.joblib`)
  - `POST /api/v1/predict/antar_barang_motor`
  - `POST /api/v1/predict/antar_barang_mobil`
  - `POST /api/v1/predict/titip_beli`
- **Response 200 OK (FLAT JSON, tanpa pembungkus `data`):**
  ```json
  {
    "status": "success",
    "service": "antar_barang_motor",
    "architecture": "2-Layer Additive Bounded (SOP Base + ML Delta)",
    "layer1_base_price": 28000,
    "layer1_breakdown": {
      "base_tariff": 15000,
      "distance_fee": 8000,
      "additional_stops_fee": 5000
    },
    "layer2_raw_delta_rp": 23800.5,
    "layer2_delta_rp": 24000,
    "layer2_alpha": 1.0,
    "layer2_guardrail_rp": [0, 40000],
    "layer2_share_pct": 46.15,
    "raw_total_price": 52000,
    "recommended_price": 52000,
    "round_unit": 500,
    "warnings": []
  }
  ```

### 7.2 Layanan Cleaning (Deterministik SOP Master Bab 3 & Bab 4 - Tanpa ML)
API AE mengecualikan `cleaning` (`400 SERVICE_EXCLUDED_OR_INVALID`). Express menghitung langsung secara deterministik berdasarkan Master Operasional Internal disuruhsuruh:
- **Cleaning Rumah & Kos (Bab 3, min 2 jam, alat & chemical include):**
  - `light cleaning`: `Rp60.000/orang/jam`
  - `general cleaning`: `Rp75.000/orang/jam`
  - `heavy cleaning`: mulai `Rp90.000/orang/jam`
  - Total jasa: tarif per orang per jam × petugas × durasi. Alat atau akses khusus dicatat tanpa biaya tambahan.
  - Transport rumah dan tandon dari basecamp per petugas Rp15.000 untuk 0–3 km, lalu Rp2.000 per km tambahan dibulatkan ke atas, termasuk di atas 20 km. Tandon memakai 2 petugas.
  - Estimasi rumah selama 2 jam dengan 1/2/3 petugas untuk Light/General/Heavy. Admin dapat mengirim cleaning_plan berisi worker_count dan duration_hours saat menugaskan mitra.
- **Cleaning Tandon / Toren (Bab 4, belum termasuk transport basecamp):**
  - Kapasitas: `250-500 L` Rp150.000, `600-1000 L` Rp200.000, `1100-1500 L` Rp250.000, `1600-2000 L` Rp300.000, `2100-3000 L` Rp400.000, `>3000 L` Survey/custom.
  - Kondisi: `normal` (+Rp0), `kotor_berat` (+Rp50.000 s/d Rp100.000/unit, estimasi awal +Rp50.000 + disclaimer), `ekstrem` (Survey/custom).
  - Transport memakai tabel yang sama dengan Bab 3 dan dihitung untuk dua petugas per kunjungan, termasuk jika ada beberapa tandon.
  - Untuk kondisi kotor berat, `recommended_price` adalah estimasi bawah dan `maximum_price` adalah estimasi atas. Kasus survei mengembalikan `requires_survey: true` dan `recommended_price: null`. Mitra mengajukan hasil survei dan admin mengisi harga sebelum tagihan terbit.

### 7.3 DISURUHSURUH RAG Chatbot API
- **Base URL:** `https://disuruhsuruh-rag-api.onrender.com` (env: `RAG_API_URL`)
- **Auth Header (khusus di server Express, dilarang di frontend):** `Authorization: Bearer <RAG_API_TOKEN>`
- **Endpoint:** `POST /chat` (plus `GET /health`, `GET /ready`)
- **Timeout Express:** `60000 ms` (`RAG_TIMEOUT_MS`) karena cold start Render Free.
- **Request (Express -> RAG API):**
  ```json
  {
    "query": "Apa saja layanan yang tersedia di DISURUHSURUH?"
  }
  ```
- **Response 200 OK (RAG API -> Express):**
  ```json
  {
    "query": "Apa saja layanan yang tersedia di DISURUHSURUH?",
    "answer": "Berikut layanan utama yang disediakan oleh Disuruhsuruh: Antar Barang, Titip Beli, dan Bersih-Bersih.",
    "status": "answered",
    "sources": [
      { "category": "umum", "rank": 1, "similarity": 0.8119 }
    ]
  }
  ```
- **Penanganan Status:**
  - `answered`: tampilkan jawaban di widget + disclaimer FAQ eksperimental.
  - `insufficient_context` atau timeout/5xx: tampilkan jawaban sopan + tombol langsung WhatsApp Admin.

### 7.4 Analisis sentimen ulasan

Backend mengirim `POST /predict` ke [API sentimen](https://disuruhsuruh-sentiment-api.onrender.com/docs) setiap kali pelanggan menyertakan teks ulasan. Backend mengambil kategori layanan dan ID dari pesanan. Nomor telepon, nama pemesan, dan bintang tidak disertakan sebagai kolom permintaan.

```json
{
  "text": "Barang sampai dengan cepat dan aman.",
  "service_category": "antar_barang_motor",
  "order_id": "22b20f05-9c77-44e8-980b-e94ace2a6978"
}
```

Backend menyimpan `sentiment`, `label`, `confidence`, `probabilities`, `needs_manual_review`, serta `model_version` dan `latency_ms` jika tersedia, di `order_reviews.analysis`. Label positif atau negatif mengikuti prediksi model atas teks. Penilaian tanpa teks masuk ke kategori **Hanya bintang**.

Jika koneksi terputus, waktu permintaan habis, atau layanan merespons dengan HTTP 408, 429, atau 5xx, backend mencoba ulang secara otomatis dengan jeda 2 detik, 15 detik, 1 menit, lalu 5 menit. Saat server mulai, backend juga memproses kembali ulasan tertulis yang belum memiliki hasil. Rating tetap tersimpan selama menunggu.

Daftar pesanan diperbarui setiap 7 detik. Analitik dan Penilaian Pelanggan diperbarui setiap 30 detik selama tab terkait terbuka. Rentang tanggal mengikuti waktu pembuatan pesanan (WITA) dan mencakup kedua tanggal. Omzet jasa lunas tidak termasuk uang belanja dan pesanan batal atau yang sudah dikembalikan dananya. Persentase perubahan harga memakai pesanan selesai dengan estimasi awal positif.

Tabel operasional menampilkan rating. Penilaian Pelanggan menampilkan komentar dan sentimen. Komentar kosong atau tanpa huruf maupun angka dihitung sebagai penilaian bintang saja dan tidak dikirim ke layanan sentimen. Ulasan tertulis tanpa hasil tetap muncul di Semua tanpa label sentimen.

Pengaturan opsional di `server/.env` adalah `SENTIMENT_API_URL` untuk alamat dasar tanpa `/predict` dan `SENTIMENT_TIMEOUT_MS` untuk batas waktu, dengan nilai bawaan 60000 ms. Gunakan ulasan fiktif tanpa informasi pribadi saat menguji aplikasi.
