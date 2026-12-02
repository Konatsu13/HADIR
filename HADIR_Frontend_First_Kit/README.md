# HADIR — Project Documentation Kit

> **HADIR** adalah sistem presensi digital sekolah yang menghubungkan aktivitas kehadiran siswa dengan guru dan orang tua melalui aplikasi web/PWA.

Dokumen ini menjadi acuan bersama untuk pengerjaan frontend oleh **Codex** dan backend oleh **agent terpisah** (misalnya Antigravity). Untuk tahap pertama, frontend dikerjakan dengan mock data. Integrasi database dan API dilakukan setelah kontrak frontend–backend disepakati.

## Keputusan proyek saat ini

| Area | Keputusan |
|---|---|
| Nama produk | HADIR |
| Bentuk aplikasi | Web app dengan pendekatan PWA |
| Prioritas perangkat | Mobile-first, tetap nyaman di desktop |
| Framework utama | Laravel (ketentuan proyek/sekolah) |
| Database | Supabase PostgreSQL |
| Desain | Figma menjadi sumber acuan visual |
| Urutan pengerjaan | Frontend terlebih dahulu, backend menyusul |
| Data frontend tahap awal | Mock data lokal; belum terhubung ke database/API |
| Bahasa UI | Bahasa Indonesia |
| Zona waktu | Asia/Jakarta |

**Catatan arsitektur:** Laravel menjadi lapisan aplikasi/server. Supabase digunakan sebagai layanan PostgreSQL. Browser tidak boleh mengakses database secara langsung atau menyimpan secret/service-role key. Detail autentikasi harus diperiksa dari kondisi proyek yang sudah ada dan ditetapkan hanya dengan satu sumber autentikasi.

## Peta dokumen

- [`PRD.md`](PRD.md) — tujuan produk, pengguna, fitur, alur, aturan bisnis, dan batas MVP.
- [`DESIGN.md`](DESIGN.md) — aturan menerjemahkan desain Figma ke antarmuka yang konsisten.
- [`AGENTS.md`](AGENTS.md) — aturan kerja untuk semua AI coding agent di repository.
- [`CODEX_FRONTEND.md`](CODEX_FRONTEND.md) — brief dan prompt kerja Codex untuk tahap frontend.
- [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md) — spesifikasi awal dan kontrak integrasi untuk agent backend.

## Alur kerja yang disarankan

1. Letakkan seluruh dokumen ini di root repository HADIR.
2. Minta Codex membaca `AGENTS.md`, `PRD.md`, `DESIGN.md`, dan `CODEX_FRONTEND.md`.
3. Pastikan Codex memeriksa struktur repository dan file Figma yang sudah terhubung sebelum mengubah kode.
4. Selesaikan UI prioritas menggunakan mock data. Jangan membuat integrasi backend palsu.
5. Setelah UI stabil, serahkan `BACKEND_HANDOFF.md` dan hasil implementasi frontend kepada agent backend.
6. Integrasikan API berdasarkan kontrak yang benar-benar disepakati, bukan berdasarkan asumsi agent.

## Prinsip utama

**Buat alur utama yang jelas dan bisa didemokan terlebih dahulu.** Jangan memasukkan Face Recognition, AI, atau fitur lanjutan ke jalur MVP hanya agar aplikasi terlihat lebih kompleks.
