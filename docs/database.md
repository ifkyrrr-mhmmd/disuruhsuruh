# PostgreSQL Disuruhsuruh Samarinda

Gunakan [migrasi SQL](../server/src/db/migrations) sebagai acuan skema PostgreSQL di Neon. Cadangkan database sebelum perubahan. Dari folder `server`, periksa `npm run migrate:status`, jalankan `npm run migrate`, lalu periksa kembali statusnya. Tabel `schema_migrations` mencatat migrasi yang telah diterapkan.

- **Arsitektur:** 14 tabel dasar relasional Klasik 3NF (*Class Table Inheritance* / Supertype-Subtype Pattern)
- **Strategi Revisi Lapangan:** Kolom `phase` (`'initial'` | `'actual'`) dengan constraint `UNIQUE (order_id, phase)` pada tiap tabel detail layanan untuk membandingkan **Prediksi #1 (Customer)** vs **Prediksi #2 (Revisi Mitra)** tanpa duplikasi kolom.
- **Alur Pembayaran:** Bayar di akhir (`AWAITING_PAYMENT` setelah pengerjaan), metode bayar `COD`/`QRIS_DIGITAL` dapat diganti Customer di tahap akhir, dan uang talangan `titip_beli` dipisah dari ongkos jasa AI.

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ authentications : "memiliki_refresh_token"
    users ||--o{ orders : "ditugaskan_sebagai_mitra"
    users ||--o{ orders : "disetujui_oleh_admin"
    users ||--o{ refunds : "diproses_oleh_admin"
    services ||--o{ orders : "mengkategorikan"
    orders ||--o{ order_deliveries : "detail_initial_actual"
    orders ||--o{ order_shoppings : "detail_initial_actual"
    orders ||--o{ order_house_cleanings : "detail_initial_actual"
    orders ||--o{ order_tank_cleanings : "detail_initial_actual"
    orders ||--o{ payments : "memiliki_tagihan"
    orders ||--o| refunds : "memiliki_klaim"
    orders ||--o{ ai_inference_logs : "mencatat_prediksi"
    chat_sessions ||--o{ chat_messages : "berisi_pesan"

    users {
        uuid id PK
        varchar name
        varchar username UK
        varchar phone UK
        text password_hash
        user_role role
        boolean is_active
        boolean is_available
        timestamptz created_at
        timestamptz updated_at
    }

    authentications {
        uuid id PK
        uuid user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz created_at
    }

    services {
        serial id PK
        service_category code UK
        varchar title
        numeric base_fare
        numeric per_km_rate
        numeric hourly_rate
        boolean is_active
    }

    orders {
        uuid id PK
        varchar nano_id UK
        int service_id FK
        uuid mitra_id FK
        uuid approved_by FK
        varchar customer_name
        varchar customer_phone
        text pickup_address
        text dropoff_address
        samarinda_district pickup_district
        samarinda_district dropoff_district
        double pickup_lat
        double pickup_lng
        double dropoff_lat
        double dropoff_lng
        numeric distance_km
        numeric initial_estimated_price
        numeric mitra_predicted_price
        numeric final_price
        numeric items_reimbursement_amount
        text mitra_adjustment_notes
        text price_override_reason
        text custom_service_notes
        order_status status
        int predicted_duration_minutes
        text proof_image_url
        timestamptz created_at
        timestamptz updated_at
    }

    order_deliveries {
        uuid id PK
        uuid order_id FK
        order_detail_phase phase
        varchar vehicle_type
        int additional_stops
        text stop_notes
        varchar urgency_level
        varchar item_condition
        boolean is_night_order
        text item_notes
    }

    order_shoppings {
        uuid id PK
        uuid order_id FK
        order_detail_phase phase
        varchar shopping_location
        int item_count
        int store_count
        varchar difficulty_item
        varchar difficulty_level
        text shopping_list
        numeric estimated_items_cost
    }

    order_house_cleanings {
        uuid id PK
        uuid order_id FK
        order_detail_phase phase
        varchar dirt_level
        int worker_count
        numeric duration_hours
        varchar property_type
        varchar cleaner_gender_preference
        text cleaning_notes
    }

    order_tank_cleanings {
        uuid id PK
        uuid order_id FK
        order_detail_phase phase
        int tank_count
        varchar tank_capacity_label
        varchar tank_position
        varchar dirt_level
        text cleaning_notes
    }

    payments {
        uuid id PK
        uuid order_id FK
        payment_method_type method
        payment_status_type status
        numeric amount
        text qris_qr_url
        varchar midtrans_transaction_id
        timestamptz expires_at
        timestamptz paid_at
        timestamptz created_at
    }

    refunds {
        uuid id PK
        uuid order_id FK
        uuid processed_by FK
        varchar bank_name
        text account_number_enc
        text account_holder_name_enc
        numeric refund_amount
        text reason
        boolean is_completed
        text transfer_receipt_url
        timestamptz created_at
        timestamptz completed_at
    }

    ai_inference_logs {
        serial id PK
        uuid order_id FK
        varchar stage
        varchar model_name
        jsonb input_payload
        numeric recommended_price
        jsonb breakdown
        boolean is_fallback
        int latency_ms
        timestamptz created_at
    }

    chat_sessions {
        uuid id PK
        varchar session_token UK
        varchar ip_hash
        timestamptz created_at
        timestamptz last_active_at
    }

    chat_messages {
        serial id PK
        uuid session_id FK
        varchar role
        text content
        varchar model_name
        boolean is_fallback
        int latency_ms
        timestamptz created_at
    }

    blacklist_contacts {
        serial id PK
        varchar phone_number UK
        varchar ip_address
        text reason
        timestamptz created_at
    }
```

---

## 2. Daftar Enum Referensi (PostgreSQL Types)

1. **`user_role`**: `'ADMIN'`, `'MITRA'`
2. **`service_category`**:
   - `'antar_barang'` (Antar Barang: Motor / Mobil)
   - `'titip_beli'` (Titip Beli / Jastip)
   - `'cleaning_rumah'` (Cleaning Rumah & Kos)
   - `'cleaning_tandon'` (Cleaning Tandon / Toren)
   - `'layanan_lainnya'` (Layanan Khusus Input Manual Admin)
3. **`order_detail_phase`**: `'initial'` (input awal Customer / Admin), `'actual'` (revisi lapangan Mitra)
4. **`order_status`** (11 Status Bersih):
   - Alur Aktif: `'PENDING_REVIEW'`, `'CONFIRMED'`, `'MITRA_ASSIGNED'`, `'IN_PROGRESS'`, `'AWAITING_FINAL_PRICE'`, `'AWAITING_PAYMENT'`, `'COMPLETED'`
   - Terminal / Khusus: `'CANCELLED_BY_USER'`, `'CANCELLED_BY_ADMIN'`, `'REFUND_REQUESTED'`, `'REFUNDED'`
5. **`payment_method_type`**: `'COD'`, `'QRIS_DIGITAL'`
6. **`payment_status_type`**: `'UNPAID'`, `'PAID'`, `'EXPIRED'`, `'REFUNDED'`
7. **`samarinda_district`** (10 Kecamatan Kota Samarinda, sesuai model AE):
   - `'Loa Janan Ilir'`, `'Palaran'`, `'Samarinda Ilir'`, `'Samarinda Kota'`, `'Samarinda Seberang'`, `'Samarinda Ulu'`, `'Samarinda Utara'`, `'Sambutan'`, `'Sungai Kunjang'`, `'Sungai Pinang'`
8. **Referensi 9 Lokasi Belanja Samarinda** (validasi enum pada `order_shoppings.shopping_location`):
   - `'Alfamidi'`, `'Apotek'`, `'Indomaret'`, `'Mall Lembuswana'`, `'Pasar Pagi'`, `'Pasar Segiri'`, `'Supermarket Hypermart'`, `'Toko Bangunan Samarinda'`, `'Toko Perlengkapan Rumah'`

---

## 3. Rincian 14 Tabel Dasar (5 Kelompok Domain)

### Kelompok 1: Akun & Autentikasi (Sesuai Materi Doc 4 Asah)

#### 1. `users`
Menyimpan akun Admin dan Mitra (tidak ada registrasi publik; dibuat lewat seed awal atau Dashboard Admin).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identitas unik pengguna |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama lengkap Admin / Mitra |
| `username` | `VARCHAR(50)` | `NOT NULL UNIQUE` | Username login |
| `phone` | `VARCHAR(20)` | `NOT NULL UNIQUE` | Nomor WA aktif (format 08 / +628) |
| `password_hash` | `TEXT` | `NOT NULL` | Hash `bcrypt` (cost >= 10), bukan plaintext |
| `role` | `user_role` | `NOT NULL` | `'ADMIN'` atau `'MITRA'` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Soft-disable akun tanpa merusak histori order |
| `is_available` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Toggle Siap Kerja / Libur khusus Mitra |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

#### 2. `authentications`
Menyimpan Refresh Token JWT dalam bentuk hash SHA-256 untuk mendukung token rotation dan revoke instan saat logout, reset password, atau akun dinonaktifkan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID sesi token |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Pemilik token |
| `token_hash` | `TEXT` | `NOT NULL UNIQUE` | SHA-256 hash dari refresh token |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Batas kedaluwarsa (7 hari) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diterbitkan |

---

### Kelompok 2: Katalog & Kepala Transaksi

#### 3. `services`
Master data 5 layanan disuruhsuruh (tarif fallback ketika layanan AE timeout > 3 detik).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID katalog layanan |
| `code` | `service_category` | `NOT NULL UNIQUE` | Kode layanan resmi |
| `title` | `VARCHAR(100)` | `NOT NULL` | Nama tampil di UI |
| `base_fare` | `NUMERIC(10, 2)` | `NOT NULL DEFAULT 0` | Tarif dasar fallback (IDR) |
| `per_km_rate` | `NUMERIC(10, 2)` | `NOT NULL DEFAULT 0` | Tarif per km fallback (IDR) |
| `hourly_rate` | `NUMERIC(10, 2)` | `NOT NULL DEFAULT 0` | Tarif per jam fallback (IDR) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status layanan tersedia |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

#### 4. `orders`
Tabel induk transaksi (ramping, tanpa kolom QRIS dan tanpa kolom spesifik layanan).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID internal transaksi |
| `nano_id` | `VARCHAR(16)` | `NOT NULL UNIQUE` | Resi publik 12 karakter (`ds_xxxxxxxxxxxx`) |
| `service_id` | `INT` | `NOT NULL REFERENCES services(id)` | Relasi FK ke katalog layanan |
| `mitra_id` | `UUID` | `REFERENCES users(id) ON DELETE SET NULL` | Mitra yang ditugaskan (role MITRA) |
| `approved_by` | `UUID` | `REFERENCES users(id) ON DELETE SET NULL` | Admin yang memfinalisasi harga/order |
| `customer_name` | `VARCHAR(100)` | `NOT NULL` | Nama pelanggan |
| `customer_phone` | `VARCHAR(20)` | `NOT NULL` | Nomor WA pelanggan (di-mask di endpoint publik) |
| `pickup_address` | `TEXT` | `NULL` | Alamat jemput / toko / basecamp |
| `dropoff_address` | `TEXT` | `NOT NULL` | Alamat tujuan / lokasi pengerjaan |
| `pickup_district` | `samarinda_district` | `NULL` | Kecamatan asal (auto-deteksi Polygon GeoJSON) |
| `dropoff_district` | `samarinda_district` | `NOT NULL` | Kecamatan tujuan / pelanggan (untuk input AE & analitik DS) |
| `pickup_lat` | `DOUBLE PRECISION` | `NULL` | Latitude titik jemput |
| `pickup_lng` | `DOUBLE PRECISION` | `NULL` | Longitude titik jemput |
| `dropoff_lat` | `DOUBLE PRECISION` | `NOT NULL` | Latitude titik tujuan |
| `dropoff_lng` | `DOUBLE PRECISION` | `NOT NULL` | Longitude titik tujuan |
| `distance_km` | `NUMERIC(6, 2)` | `NOT NULL DEFAULT 0.00` | Jarak rute jalan raya OSRM (boleh > 25 km selama dalam Samarinda) |
| `initial_estimated_price` | `NUMERIC(12, 2)` | `NOT NULL` | Ongkos jasa Prediksi #1 (Customer / awal) |
| `mitra_predicted_price` | `NUMERIC(12, 2)` | `NULL` | Ongkos jasa Prediksi #2 (revisi lapangan Mitra) |
| `final_price` | `NUMERIC(12, 2)` | `NOT NULL` | Ongkos jasa final yang disetujui |
| `items_reimbursement_amount` | `NUMERIC(12, 2)` | `NOT NULL DEFAULT 0.00` | Uang talangan struk aktual `titip_beli` (dipisah dari ongkos jasa) |
| `mitra_adjustment_notes` | `TEXT` | `NULL` | Alasan perubahan variabel di lapangan dari Mitra |
| `price_override_reason` | `TEXT` | `NULL` | Alasan koreksi harga manual dari Admin |
| `custom_service_notes` | `TEXT` | `NULL` | Instruksi tugas khusus `layanan_lainnya` |
| `status` | `order_status` | `NOT NULL DEFAULT 'PENDING_REVIEW'` | Status siklus hidup order |
| `predicted_duration_minutes` | `INT` | `DEFAULT 20` | Estimasi durasi perjalanan/kerja (menit) |
| `proof_image_url` | `TEXT` | `NULL` | URL foto bukti pengerjaan (validasi skema `https://`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu order dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu order terakhir diperbarui |

*Rumus Total Tagihan Customer di `payments.amount`: `orders.final_price + orders.items_reimbursement_amount`.*

---

### Kelompok 3: Detail Spesifik per Layanan (Class Table Inheritance)

Semua tabel pada kelompok ini memiliki constraint **`UNIQUE (order_id, phase)`** agar tiap order maksimal menyimpan 1 baris `initial` dan 1 baris `actual`.

#### 5. `order_deliveries` (Model AE: `POST /predict/antar_barang`)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID detail |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Induk order |
| `phase` | `order_detail_phase` | `NOT NULL DEFAULT 'initial'` | `'initial'` atau `'actual'` |
| `vehicle_type` | `VARCHAR(16)` | `NOT NULL CHECK (vehicle_type IN ('motor', 'mobil'))` | Routing model motor vs mobil |
| `additional_stops` | `INT` | `NOT NULL DEFAULT 0 CHECK (additional_stops BETWEEN 0 AND 3)` | 0-2 (motor), 0-3 (mobil) |
| `stop_notes` | `TEXT` | `NULL` | Daftar alamat titik singgah tambahan (muncul jika `additional_stops > 0`) |
| `urgency_level` | `VARCHAR(16)` | `NOT NULL DEFAULT 'normal' CHECK (urgency_level IN ('normal', 'urgent'))` | Prioritas pengiriman |
| `item_condition` | `VARCHAR(24)` | `NOT NULL DEFAULT 'standard'` | `'standard'` atau `'heavy'` (selaraskan string eksak dengan AE) |
| `is_night_order` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Otomatis `true` jika > 21.00 WITA |
| `item_notes` | `TEXT` | `NULL` | Catatan operasional kurir (tidak dikirim ke AE) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu disimpan |

#### 6. `order_shoppings` (Model AE: `POST /predict/titip_beli`)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID detail |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Induk order |
| `phase` | `order_detail_phase` | `NOT NULL DEFAULT 'initial'` | `'initial'` atau `'actual'` |
| `shopping_location` | `VARCHAR(64)` | Nullable | Pilihan lokasi belanja Samarinda jika diketahui |
| `shopping_lat`, `shopping_lng` | `DOUBLE PRECISION` | Nullable | Koordinat toko aktual yang dipilih mitra |
| `shopping_address` | `VARCHAR(300)` | Nullable | Alamat hasil pencarian toko aktual |
| `route_distance_km` | `NUMERIC(6, 2)` | Nullable | Jarak toko aktual ke pelanggan yang dipakai untuk prediksi ulang |
| `route_is_estimate` | `BOOLEAN` | Nullable | Bernilai `true` jika rute jalan tidak tersedia dan jarak memakai perkiraan |
| `item_count` | `INT` | `NOT NULL CHECK (item_count >= 1)` | Jumlah item belanjaan |
| `store_count` | `INT` | `NOT NULL DEFAULT 1 CHECK (store_count >= 1)` | Jumlah toko dikunjungi |
| `difficulty_item` | `VARCHAR(32)` | `NOT NULL DEFAULT 'sederhana'` | `'sederhana'`, `'sedang/banyak'`, `'sulit/khusus'` |
| `difficulty_level` | `VARCHAR(24)` | `NOT NULL DEFAULT 'sederhana'` | `'sederhana'` atau `'kompleks'` (auto jika `store_count > 1` atau `sulit/khusus`) |
| `shopping_list` | `TEXT` | `NOT NULL` | Daftar rincian belanjaan (operasional Mitra) |
| `estimated_items_cost` | `NUMERIC(12, 2)` | `NOT NULL DEFAULT 0.00` | Estimasi awal uang talangan Customer |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu disimpan |

#### 7. `order_house_cleanings` (Model AE: `POST /predict/cleaning`)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID detail |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Induk order |
| `phase` | `order_detail_phase` | `NOT NULL DEFAULT 'initial'` | `'initial'` atau `'actual'` |
| `dirt_level` | `VARCHAR(32)` | `NOT NULL CHECK (dirt_level IN ('light cleaning', 'general cleaning', 'heavy cleaning'))` | 60rb / 75rb / 90rb per orang per jam |
| `worker_count` | `INT` | `NOT NULL DEFAULT 1 CHECK (worker_count BETWEEN 1 AND 3)` | Jumlah petugas (1-3) |
| `duration_hours` | `NUMERIC(4, 1)` | `NOT NULL CHECK (duration_hours >= 2.0)` | Minimal 2.0 jam, kelipatan 0.5 jam |
| `property_type` | `VARCHAR(24)` | `NOT NULL DEFAULT 'kos'` | `'kos'`, `'rumah'`, `'kantor'` (operasional Mitra) |
| `cleaner_gender_preference` | `VARCHAR(16)` | `NOT NULL DEFAULT 'bebas'` | `'bebas'`, `'wanita'`, `'pria'` (operasional Mitra) |
| `cleaning_notes` | `TEXT` | `NULL` | Catatan fokus area bersih |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu disimpan |

#### 8. `order_tank_cleanings` (Model AE: `POST /predict/cleaning_tandon` - Draft Sementara)

> **Catatan Status:** Kolom di bawah adalah kerangka awal (*placeholder*) sambil menunggu daftar field dan enum resmi dari tim AE pasca-pertemuan advisor hari Minggu/Senin. Perubahan kolom tandon akan ditangani lewat file migrasi tersendiri tanpa mengganggu 13 tabel lainnya.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID detail |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Induk order |
| `phase` | `order_detail_phase` | `NOT NULL DEFAULT 'initial'` | `'initial'` atau `'actual'` |
| `tank_count` | `INT` | `NOT NULL DEFAULT 1 CHECK (tank_count >= 1)` | Jumlah tandon/toren |
| `tank_capacity_label` | `VARCHAR(32)` | `NOT NULL DEFAULT '1000L'` | Kapasitas tandon (menunggu enum resmi AE) |
| `tank_position` | `VARCHAR(24)` | `NOT NULL DEFAULT 'bawah'` | Lokasi tandon atas/menara/bawah (menunggu enum AE) |
| `dirt_level` | `VARCHAR(32)` | `NOT NULL DEFAULT 'sedang'` | Tingkat lumut/endapan (menunggu enum AE) |
| `cleaning_notes` | `TEXT` | `NULL` | Catatan operasional Mitra |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu disimpan |

---

### Kelompok 4: Keuangan (Pembayaran & Refund)

#### 9. `payments`
Memisahkan riwayat pembayaran dari `orders`. Mendukung pergantian metode bayar (`COD <-> QRIS`) di tahap `AWAITING_PAYMENT` dan penerbitan ulang QRIS bila kedaluwarsa 15 menit.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID transaksi bayar |
| `order_id` | `UUID` | `NOT NULL REFERENCES orders(id) ON DELETE CASCADE` | Induk order |
| `method` | `payment_method_type` | `NOT NULL DEFAULT 'COD'` | `'COD'` atau `'QRIS_DIGITAL'` |
| `status` | `payment_status_type` | `NOT NULL DEFAULT 'UNPAID'` | `'UNPAID'`, `'PAID'`, `'EXPIRED'`, `'REFUNDED'` |
| `amount` | `NUMERIC(12, 2)` | `NOT NULL` | Nominal tagihan (`final_price + items_reimbursement_amount`) |
| `qris_qr_url` | `TEXT` | `NULL` | URL QRIS Midtrans (khusus QRIS) |
| `midtrans_transaction_id` | `VARCHAR(100)` | `NULL UNIQUE` | ID transaksi Midtrans untuk rekonsiliasi webhook |
| `expires_at` | `TIMESTAMPTZ` | `NULL` | Batas waktu bayar QRIS (15 menit) |
| `paid_at` | `TIMESTAMPTZ` | `NULL` | Waktu pelunasan terkonfirmasi |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu tagihan dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu status berubah |

#### 10. `refunds`
Tabel historis dari migrasi 004. Aplikasi tidak menyediakan pengajuan atau penyelesaian refund. Pertahankan data lama dan simpan kunci enkripsi historis secara terpisah jika masih diperlukan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID klaim refund |
| `order_id` | `UUID` | `NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE` | 1 order maksimal 1 refund |
| `processed_by` | `UUID` | `REFERENCES users(id) ON DELETE SET NULL` | Admin yang menyelesaikan transfer |
| `bank_name` | `VARCHAR(50)` | `NOT NULL` | Nama bank / e-wallet tujuan |
| `account_number_enc` | `TEXT` | `NOT NULL` | Nomor rekening terenkripsi AES-256-GCM |
| `account_holder_name_enc` | `TEXT` | `NOT NULL` | Nama pemilik rekening terenkripsi AES-256-GCM |
| `refund_amount` | `NUMERIC(12, 2)` | `NOT NULL` | Nominal pengembalian |
| `reason` | `TEXT` | `NOT NULL` | Alasan pengajuan refund |
| `is_completed` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Status selesai transfer |
| `transfer_receipt_url` | `TEXT` | `NULL` | Bukti transfer Admin (`https://`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pengajuan |
| `completed_at` | `TIMESTAMPTZ` | `NULL` | Waktu transfer selesai |

---

### Kelompok 5: AI, Chatbot Gen AI & Keamanan

#### 11. `ai_inference_logs`
Mencatat seluruh panggilan model prediksi harga tim AE (Prediksi #1 awal & Prediksi #2 lapangan) termasuk fallback ketika timeout > 3 detik.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID log inferensi |
| `order_id` | `UUID` | `REFERENCES orders(id) ON DELETE SET NULL` | Order terkait (nullable saat cek estimasi sebelum submit) |
| `stage` | `VARCHAR(24)` | `NOT NULL CHECK (stage IN ('estimate_preview', 'initial', 'reprediction'))` | Tahap panggilan model |
| `model_name` | `VARCHAR(80)` | `NOT NULL` | Nama model dari response AE atau label fallback |
| `input_payload` | `JSONB` | `NOT NULL` | Payload JSON persis yang dikirim ke endpoint AE |
| `recommended_price` | `NUMERIC(12, 2)` | `NOT NULL` | Harga rekomendasi hasil model / fallback |
| `breakdown` | `JSONB` | `NOT NULL DEFAULT '{}'::jsonb` | Rincian komponen tarif dari response AE |
| `is_fallback` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | `true` jika Express memakai rumus fallback |
| `latency_ms` | `INT` | `NOT NULL` | Waktu respon API AE (milidetik) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu inferensi |

#### 12. `chat_sessions`
Menyimpan sesi percakapan Floating Chatbot Customer (Gen AI read-only, tanpa login).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID sesi chat |
| `session_token` | `VARCHAR(64)` | `NOT NULL UNIQUE` | Token acak sesi yang disimpan di browser Customer |
| `ip_hash` | `VARCHAR(64)` | `NULL` | Hash SHA-256 IP untuk rate-limit & analitik anti-spam |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu sesi dimulai |
| `last_active_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu interaksi terakhir |

#### 13. `chat_messages`
Menyimpan riwayat isi pesan bolak-balik Customer <-> Chatbot Gen AI (`POST /companion/chat`), memenuhi syarat Side Quest penyimpanan riwayat inferensi Gen AI.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID pesan |
| `session_id` | `UUID` | `NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE` | Induk sesi percakapan |
| `role` | `VARCHAR(16)` | `NOT NULL CHECK (role IN ('user', 'assistant'))` | Pengirim pesan |
| `content` | `TEXT` | `NOT NULL` | Isi pesan teks murni (sanitasi / escape di client) |
| `model_name` | `VARCHAR(80)` | `NULL` | Nama model LLM AE (khusus role `'assistant'`) |
| `is_fallback` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | `true` jika API Chatbot AE timeout/error |
| `latency_ms` | `INT` | `NULL` | Waktu respon Chatbot AE (khusus role `'assistant'`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pesan |

#### 14. `blacklist_contacts`
Daftar hitam nomor WA / IP pemesan fiktif untuk proteksi order COD.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID entri blokir |
| `phone_number` | `VARCHAR(20)` | `UNIQUE` | Nomor HP yang diblokir |
| `ip_address` | `VARCHAR(45)` | `NULL` | IP address (IPv4/IPv6) |
| `reason` | `TEXT` | `NOT NULL` | Alasan pemblokiran |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diblokir |

---

### Perubahan skema setelah migrasi 005

- **006** menjadikan lokasi belanja opsional untuk Titip Beli.
- **007 dan 008** menambahkan `users.rating` dan `order_reviews`. Setiap pesanan memiliki maksimal satu penilaian dengan rating, ulasan opsional hingga 500 karakter, dan hasil analisis dalam JSONB.
- **009** mencatat anggota tim di `order_members` dan mempertahankan penanggung jawab di `orders.mitra_id`. View `order_team` menyatukan tim. View `busy_mitra` menandai mitra yang ditugaskan, sedang bekerja, menunggu harga akhir, atau menunggu pembayaran COD.
- **010** menyimpan berkas asli dan baris hasil impor di `analytics_datasets` untuk Analisis Bisnis. Nama berkas aktif harus unik tanpa membedakan huruf besar dan kecil. Analitik Website tetap menggunakan data pesanan aplikasi.

## 4. Index Wajib (Performa Query)

- `idx_orders_nano_id` pada `orders(nano_id)` (pelacakan publik)
- `idx_orders_status` pada `orders(status)` (filter tab Dashboard Admin)
- `idx_orders_mitra_status` pada `orders(mitra_id, status)` (tab Tugas Aktif & Riwayat Dashboard Mitra)
- `idx_orders_created_at` pada `orders(created_at DESC)` (urutan daftar terbaru)
- `idx_orders_dropoff_district` pada `orders(dropoff_district)` (analitik kecamatan untuk DS & Dashboard Admin)
- `idx_auth_user_id` pada `authentications(user_id)` (revoke massal refresh token saat logout/disable akun)
- `idx_payments_order_id` pada `payments(order_id, created_at DESC)` (ambil tagihan aktif terbaru)
- `idx_ai_logs_order_id` pada `ai_inference_logs(order_id)` (audit prediksi per order)
- `idx_chat_messages_session` pada `chat_messages(session_id, created_at ASC)` (muat riwayat percakapan)

---

## 5. Aturan Integritas & Keamanan Database

1. **Integritas Fase (`UNIQUE (order_id, phase)`)**: Mencegah data awal Customer tertimpa saat Mitra mengajukan revisi lapangan.
2. **Transaksi Atomik**: Operasi lintas tabel (`orders` + detail layanan, finalisasi harga + `payments`, konfirmasi COD + update `payments`) wajib berjalan dalam satu transaksi SQL.
3. **Isolasi Akses Mitra**: Seluruh query mutasi Mitra wajib mengikat `WHERE id = $1 AND mitra_id = $2`.
4. **Kerahasiaan Data**: Password memakai `bcrypt`, refresh token disimpan sebagai `token_hash`.
5. **Kebijakan Seed & Uji Coba**: Seluruh data uji coba dan seed wajib menggunakan data dummy (dilarang memasukkan data pribadi nyata pelanggan tanpa izin).
