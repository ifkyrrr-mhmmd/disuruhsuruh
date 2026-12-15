# Rujukan untuk keputusan UI dan UX

Gunakan hanya bagian yang sesuai dengan perubahan. Nama skill di bawah dapat dipakai untuk menemukan referensi yang terpasang di Codex. Skill proyek tetap dapat dipakai ketika koleksi sumber belum terpasang.

| Keputusan | Referensi | Adaptasi di disuruhsuruh |
| --- | --- | --- |
| Komposisi beranda dan materi visual | [Taste Skill](https://github.com/Leonxlnx/taste-skill/blob/main/skills/taste-skill/SKILL.md) | Ambil cara menyusun penawaran, memilih visual yang merepresentasikan jasa, dan memeriksa hasil di browser. Gunakan palet, tipografi dan aset proyek. Tentukan tinggi bagian dan gerakan berdasarkan konten serta tugas. |
| Hierarki, reflow, dan copy | [Anti-Slop](https://github.com/miqdadbadjuber/anti-slop/tree/v4.1.0/skills) | Pakai `antislop-ui`, `antislop-layoutmobile`, dan `antislop-copywriting` untuk menghapus ornamen yang mengganggu, menjaga tampilan mobile, dan memperjelas label. Gunakan pemeriksaan singkat untuk perubahan terbatas. |
| Perilaku kontrol dan aksesibilitas | [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) | Pakai fokus yang jelas, semantik asli atau Radix, pengumuman status, label dan pemulihan error. Perbaiki sumber overflow dan pertahankan zoom serta autofill yang sesuai. |
| Implementasi dengan platform web | [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) | Pilih panduan untuk form, dialog, tab, reflow, safe area, viewport atau fokus. Periksa dukungan browser dan pertahankan perilaku Radix saat berfungsi dengan baik. |
| Pengujian HP dan data ekstrem | AI for UI melalui [Mobile Native](https://aiforui.dev/skills/mobile-native) dan [Break UI](https://aiforui.dev/skills/break-ui) | Uji viewport pendek, keyboard, safe area, hover pada layar sentuh, serta data panjang dan keadaan gagal melalui fixture. Buat toggle data demo hanya jika tugas memang membutuhkannya. |
| Gerakan dan stabilitas layar | AI for UI melalui [Remove Animations](https://aiforui.dev/skills/remove-animations) dan [Fix Layout Shift](https://aiforui.dev/skills/fix-layout-shift) | Kurangi animasi yang memperlambat operasi berulang. Uji perpindahan isi dengan cache dingin, jaringan lambat, hasil estimasi, dan pembaruan status. |

Untuk ambang aksesibilitas, lihat [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Untuk regresi browser, gunakan [Panduan Playwright](https://playwright.dev/docs/best-practices).
