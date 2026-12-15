---
name: disuruhsuruh-ui-ux
description: Audit, design, or improve disuruhsuruh Samarinda UI and UX in React/Vite. Use for mobile responsiveness, landing pages, order and map flows, tracking and payments, Customer, Admin, and Mitra interfaces, accessibility, Indonesian UI copy, and visual polish.
---

# UI dan UX disuruhsuruh

Pakai skill ini saat diminta merapikan, mengaudit, atau membangun UI/UX disuruhsuruh. Ikuti [standar engineering](../disuruhsuruh-dev/SKILL.md) untuk implementasi dan [design.md](../../../design.md) untuk identitas visual. Mulai dari [audit UI/UX mobile](../../../anti-slop/audit-ui-ux-2026-12-08.md) ketika mengerjakan layar lama. Verifikasi ulang temuan yang relevan di preview karena kondisi aplikasi bisa berubah.

## Mulai dari tugas pengguna

1. Tentukan siapa yang sedang memakai layar, tujuan saat itu, informasi yang harus terlihat, dan tindakan berikutnya. Lihat keadaan normal serta keadaan lambat, kosong, gagal, dan berhasil yang relevan.
2. Susun dulu di lebar 320 dan 390 CSS px, lalu periksa landscape, tablet, dan desktop. Pindahkan informasi sekunder sesuai kebutuhan. Pada dashboard, tampilkan status, informasi penting, dan aksi pesanan di dalam layar HP. Pertahankan tabel pada lebar yang mendukung kerja operasional.
3. Pertahankan tema hangat disuruhsuruh. Gunakan token bersama untuk permukaan, teks, garis, dan status. Pilih satu tindakan utama per konteks. Gunakan hierarki tipografi dan jarak sebelum menambah kartu, badge, ikon, bayangan, atau efek.
4. Tulis antarmuka dalam bahasa Indonesia yang jelas. Pakai label tindakan seperti **Pilih lokasi**, **Ajukan penyesuaian**, dan **Coba lagi**. Tulis biaya, status, dan langkah berikutnya secara eksplisit. Harga, jangkauan, dan klaim layanan harus sesuai dengan sumber proyek.

## Sesuaikan dengan permukaan

- **Beranda**. Jelaskan jenis jasa dan area Samarinda sejak bagian awal. Bedakan **Pesan layanan** dan **Lacak pesanan**. Gunakan foto pekerjaan atau aset lokal yang relevan saat mendukung isi. Biarkan konten menentukan tinggi bagian dan hindari efek yang menghalangi tindakan.
- **Pesan dan peta**. Tampilkan progres secukupnya. Pastikan pengguna paham apakah mereka memilih titik jemput, tujuan, atau lokasi layanan. Sediakan jalur pencarian alamat yang bisa dioperasikan dengan keyboard dan jalur pemulihan saat hasil kosong atau gagal. Jaga peta, chat, dan bilah tetap agar tidak menutupi satu sama lain.
- **Tracking dan pembayaran**. Prioritaskan status terkini, tindakan berikutnya, dan nominal yang tepat. Bedakan resi tidak ditemukan dari gangguan jaringan. Jika refresh gagal, pertahankan informasi terakhir yang valid dan tunjukkan bahwa pembaruan belum berhasil. Tampilkan aksi QRIS yang sesuai dengan keadaan dan data pembayaran yang tersedia.
- **Admin dan Mitra**. Utamakan tindakan aktif sesuai status. Gunakan Radix yang sudah ada untuk dialog, tab, dan select. Pertahankan konfirmasi untuk tindakan penting. Tampilkan nominal jasa, penggantian biaya belanja, dan jumlah tagihan secara terpisah saat relevan.

## Implementasi dan pemeriksaan

- Pastikan tidak ada scroll horizontal pada halaman atau kontrol terpotong di 320 CSS px. Bila peta atau tabel perlu ruang dua dimensi, batasi scroll ke wilayah komponennya dan pastikan aksi penting tetap mudah dicapai.
- Targetkan 44×44 CSS px untuk tombol sentuh utama dan 16 px atau lebih untuk teks input mobile. Pertahankan zoom, fokus yang terlihat, nama tombol ikon, label yang terhubung ke kontrol, autofill yang tepat, dan pesan kesalahan yang bisa dibaca teknologi bantu. Cocokkan kontras teks biasa dengan batas WCAG AA 4,5:1.
- Cek overlay dan bilah tetap saat keyboard terbuka dan saat layar pendek. Pastikan dialog punya fokus awal yang tepat, dapat ditutup sesuai pola interaksinya, serta mengembalikan fokus. Hormati `prefers-reduced-motion`. Gunakan gerakan singkat ketika membantu memahami perubahan atau memberi umpan balik.
- Buktikan dengan browser pada ukuran yang relevan. Gunakan Playwright dan axe bila tersedia, lalu cek manual sentuhan, keyboard, fokus dan tumpang tindih. Pakai fixture untuk nama dan alamat panjang, daftar kosong, data ekstrem, serta respons lambat atau gagal. Verifikasi Safari, safe area dan keyboard virtual pada perangkat nyata bila tersedia. Catat bagian yang hanya diuji lewat emulasi. Gunakan data dummy dan mode uji untuk aksi yang membuat pesanan atau pembayaran.
- Jika permintaan hanya audit, laporkan lokasi, cara melihat masalah, dampak, dan kriteria perbaikan. Jika diminta memperbaiki, gunakan lingkup tersebut, periksa hasil lewat entry point normal, dan jalankan verifikasi kode dari standar proyek.

Baca [referensi sumber](references/sources.md) bila perlu mendalami pola visual, teknis web, atau metode pengujian. Skill sumber membantu memilih pendekatan. Terapkan aturan proyek dan ambil bagian yang menjawab masalah yang sedang dikerjakan.
