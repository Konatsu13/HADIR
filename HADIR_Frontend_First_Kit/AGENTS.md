# AGENTS.md — Instruksi untuk AI Coding Agent

Dokumen ini berlaku untuk semua agent yang bekerja di repository HADIR. Baca sebelum mengubah file.

## 1. Konteks proyek

- Produk: HADIR, aplikasi presensi sekolah berbasis web/PWA.
- Framework utama yang diwajibkan: Laravel.
- Database yang direncanakan: Supabase PostgreSQL.
- Desain: Figma yang terhubung adalah sumber acuan visual.
- Prioritas perangkat: mobile-first, mendukung desktop.
- Bahasa UI: Bahasa Indonesia.
- Zona waktu aplikasi: Asia/Jakarta.

Baca `README.md`, `PRD.md`, dan `DESIGN.md` sebelum implementasi.

## 2. Aturan sebelum coding

1. Periksa struktur repository, branch, status Git, dan perubahan yang belum di-commit.
2. Periksa `composer.json`, `package.json`, lockfile, konfigurasi build, dan pola folder yang sudah ada.
3. Jangan mengasumsikan stack frontend. Ikuti stack yang benar-benar sudah terpasang.
4. Periksa Figma melalui koneksi MCP yang tersedia sebelum membuat UI.
5. Jangan menghapus, menimpa, atau merapikan perubahan pengguna yang belum diminta.
6. Jika ada konflik antara dokumen dan implementasi aktual, laporkan konflik dan pilih perubahan paling kecil yang aman. Jangan melakukan migrasi besar secara diam-diam.

## 3. Batas kerja per agent

### Codex — frontend tahap awal

Boleh:
- Mengimplementasikan halaman, layout, komponen, styling, dan interaksi UI.
- Membuat mock data dan mock service/repository yang terisolasi.
- Membuat validasi sisi frontend.
- Menambah route/view yang benar-benar diperlukan untuk menampilkan halaman prototype, dengan perubahan minimal dan terdokumentasi.
- Menulis catatan integrasi dan daftar kebutuhan API.

Tidak boleh pada tahap frontend awal:
- Mengubah schema database atau membuat migration.
- Mengubah model, policy, middleware, controller, atau auth flow backend tanpa instruksi khusus.
- Menghubungkan browser langsung ke Supabase.
- Menggunakan service-role key/secret di client-side code.
- Mengklaim mock data sudah tersimpan secara permanen.

### Agent backend

Boleh:
- Mengimplementasikan autentikasi, otorisasi, model, migration, policy, service, controller, API, dan koneksi database.
- Menentukan kontrak API final setelah memeriksa frontend dan struktur repository.
- Menambahkan test backend dan aturan keamanan.

Wajib:
- Membaca `BACKEND_HANDOFF.md`.
- Mempertahankan kontrak UI yang telah disepakati atau mengoordinasikan perubahan kontrak.
- Menetapkan satu sumber autentikasi; jangan mencampur Laravel Auth dan Supabase Auth tanpa rancangan eksplisit.

## 4. Prinsip arsitektur

- Laravel adalah lapisan aplikasi/server.
- Supabase menyediakan PostgreSQL sesuai konfigurasi proyek.
- Browser berkomunikasi dengan Laravel, bukan membuka koneksi database langsung.
- Semua akses data sensitif wajib divalidasi berdasarkan peran dan relasi pengguna.
- Jangan menganggap `authenticated` berarti pengguna otomatis boleh mengakses semua baris data.
- Jangan menyimpan API key, service-role key, password, atau secret di source code.
- RLS pada tabel/schema yang terekspos perlu dirancang sesuai pola akses. RLS bukan pengganti authorization Laravel jika koneksi server memakai role database yang memiliki hak istimewa.

## 5. Prinsip keamanan produk

- Hak akses role tidak boleh ditentukan hanya dari input form atau metadata yang dapat diedit pengguna.
- Orang tua hanya dapat melihat siswa yang terhubung dengan akunnya.
- Guru hanya dapat mengelola kelas/sesi yang menjadi kewenangannya.
- QR harus memakai token acak yang divalidasi server dan tidak memuat data pribadi.
- Cegah presensi ganda pada tingkat backend/database, bukan hanya dengan menyembunyikan tombol.
- Perubahan manual pada presensi perlu pembatasan akses dan audit log.
- Face Verification/biometrik bukan bagian frontend MVP. Jangan menyimpan foto/template biometrik atau mengklaim verifikasi berhasil tanpa backend yang aman dan kebijakan sekolah yang jelas.

## 6. Kualitas implementasi

- Gunakan pola, library, dan naming convention yang sudah ada.
- Hindari dependency baru kecuali memang diperlukan; jelaskan alasan dan dampaknya.
- Hindari duplikasi komponen, data, dan logic.
- Tangani loading, empty, validation, error, dan success state.
- Jangan tinggalkan tombol yang tampak aktif tetapi tidak mempunyai aksi.
- Jangan menyembunyikan error yang penting.
- Jangan membuat fitur di luar scope hanya untuk menambah kompleksitas.

## 7. Verifikasi wajib

Sebelum menyelesaikan tugas:

1. Jalankan pemeriksaan/lint/build/test yang tersedia dan relevan.
2. Periksa halaman pada viewport mobile dan desktop.
3. Pastikan tidak ada error console/build yang diketahui.
4. Tinjau diff agar tidak ada file backend/database yang berubah di luar scope.
5. Laporkan file yang diubah, fitur yang selesai, perintah verifikasi yang dijalankan, hasilnya, dan pekerjaan yang belum selesai.

Jangan pernah mengklaim test/build berhasil jika tidak benar-benar dijalankan.
