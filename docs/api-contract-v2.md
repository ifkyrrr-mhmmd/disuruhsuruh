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
| `GET` | `/admin/analytics` | Data Insight DS untuk UMKM: distribusi per 10 Kecamatan, per layanan, jam sibuk, akurasi estimasi vs final |
| `GET` | `/admin/orders` | Daftar order (`?status=...&district=...&service=...&limit=50&offset=0`) |
| `GET` | `/admin/orders/:id` | Detail lengkap order (`initial` vs `actual`, `payments`, `ai_inference_logs`, info Mitra) |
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

## 6. Webhook Pembayaran Midtrans

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/midtrans/webhook` | Midtrans Server (SHA-512 Signature) | Terima notifikasi `settlement`/`capture` -> update atomik `payments.status = 'PAID'` & `orders.status = 'COMPLETED'` |

---

## 7. Kontrak Integrasi Backend Express (FS) <-> Layanan AI Engineer (AE)

Diselaraskan dari Google Doc **Disuruhsuruh API Contract** tim AE + pembaruan fitur terbaru (dengan wrapper `{ status, data }` dan header opsional `Authorization: Bearer <AE_API_KEY>`).

- **Environment Server Express:**
  - `AE_PREDICT_BASE_URL`: contoh `https://ai.disuruhsuruh.id/api/v1` (lokal `http://localhost:8000/api/v1`)
  - `AE_CHATBOT_BASE_URL`: dapat sama dengan `AE_PREDICT_BASE_URL` atau URL terpisah jika AE men-deploy Chatbot di server berbeda
  - `AE_API_KEY`: opsional Bearer token internal
  - **Timeout keras Express:** `3000 ms` (jika timeout / 5xx / JSON invalid -> aktifkan rumus fallback Express dan catat `is_fallback = true` ke `ai_inference_logs`).

### 7.1 `POST /predict/antar_barang`
- **Request (Express -> AE):**
  ```json
  {
    "vehicle_type": "motor",
    "distance_km": 8.4,
    "pickup_location": "Samarinda Ulu",
    "delivery_location": "Samarinda Seberang",
    "additional_stops": 1,
    "urgency_level": "normal",
    "item_condition": "standard",
    "is_night_order": false
  }
  ```
  *(Catatan sinkronisasi ke AE: pastikan konfirmasi eksak `item_condition: "heavy"` vs `"heavy_cargo"` dan `is_night_order: boolean` vs `0/1`; `distance_km` mendukung nilai `> 25.0` selama dalam batas Kota Samarinda).*

### 7.2 `POST /predict/titip_beli`
- **Request (Express -> AE):**
  ```json
  {
    "item_count": 5,
    "difficulty_item": "sedang/banyak",
    "shopping_location": "Pasar Segiri",
    "store_count": 2,
    "difficulty_level": "kompleks",
    "distance_km": 4.2
  }
  ```
  *(Catatan sinkronisasi ke AE: pastikan ejaan `difficulty_item` tanpa typo `difficulnty_item` dan nilai string enum eksak; `recommended_price` khusus ongkos jasa di luar uang talangan barang).*

### 7.3 `POST /predict/cleaning` (Cleaning Rumah & Kos)
- **Request (Express -> AE):**
  ```json
  {
    "distance_km": 6.5,
    "customer_location": "Sungai Pinang",
    "dirt_level": "general cleaning",
    "worker_count": 2,
    "duration_hours": 2.5
  }
  ```
  *(Basecamp awal hitung jarak: Perumahan Citra Griya, Jl. Adam Malik, Karang Asam Ilir, Kec. Sungai Kunjang, Samarinda).*

### 7.4 `POST /predict/cleaning_tandon` (Menyusul Minggu/Senin)
- Menunggu daftar field resmi dan nilai enum dari tim AE pasca-pertemuan advisor.

### 7.5 Format Response Standar 200 OK Semua Endpoint `/predict/*`
```json
{
  "status": "success",
  "data": {
    "model_name": "antar_barang_motor_v1",
    "recommended_price": 24000,
    "currency": "IDR",
    "breakdown": {
      "base_tariff": 10000,
      "distance_fee": 11000,
      "additional_stops_fee": 3000
    }
  }
}
```
*Catatan:* Jika `data.model_name` belum dikirim AE, Express otomatis mengisi fallback `ae-predict-<service_type>`. Express memvalidasi ulang `Number.isFinite(recommended_price) && recommended_price >= 0` sebelum menyimpan.

### 7.6 `POST /companion/chat` (Chatbot Gen AI - Menunggu Detail Final AE)
- **Target Request (Express -> AE):**
  ```json
  {
    "session_id": "sess_a1b2c3d4",
    "message": "Berapa tarif bersih-bersih kosan 2 jam?",
    "history": [
      { "role": "user", "content": "Halo" },
      { "role": "assistant", "content": "Halo, ada yang bisa dibantu?" }
    ]
  }
  ```
- **Target Response 200 OK (AE -> Express):**
  ```json
  {
    "status": "success",
    "data": {
      "model_name": "disuruhsuruh-companion-v1",
      "reply": "Tarif cleaning rumah mulai Rp60.000/petugas/jam dengan minimal 2 jam.",
      "suggested_action": "open_order_form"
    }
  }
  ```
  *(Catatan: menunggu konfirmasi AE apakah response berbentuk JSON biasa atau Streaming SSE, serta nama field persis di endpoint yang sudah di-deploy AE).*
