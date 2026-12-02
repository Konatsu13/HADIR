# Codex Brief — HADIR Frontend First

**Pemilik pekerjaan:** Codex dengan koneksi Figma MCP.  
**Tujuan:** menghasilkan frontend HADIR yang dapat didemokan menggunakan mock data, tanpa mengerjakan backend.

## 1. Baca sebelum mulai

Baca file berikut secara penuh:

- `AGENTS.md`
- `PRD.md`
- `DESIGN.md`

Gunakan Figma MCP yang sudah terhubung untuk memeriksa desain aktual. Jangan mengarang tampilan yang sudah tersedia di Figma.

## 2. Tugas pertama: audit singkat repository

Sebelum mengubah kode, periksa:

- Struktur folder dan framework yang benar-benar digunakan.
- `composer.json`, `package.json`, lockfile, dan konfigurasi build.
- Pola layout, routing, komponen, CSS, dan JavaScript yang sudah tersedia.
- Status Git dan file yang sudah dimodifikasi.
- Halaman/frame Figma yang relevan untuk Auth, Admin Dashboard, User Management, dan Class Management.

Jangan mengganti stack atau membuat ulang project jika project Laravel sudah tersedia. Jika terdapat starter kit frontend, ikuti starter kit tersebut. Jika repository belum memiliki pola frontend, gunakan pendekatan paling sederhana yang kompatibel dengan Laravel dan dependency yang sudah ada.

## 3. Urutan implementasi

### P0 — Wajib untuk demo pertama

1. Login.
2. Registrasi/aktivasi akun sebagai UI prototype.
3. Admin dashboard.
4. Daftar pengguna: pencarian, filter role/status, dan pagination UI jika sesuai desain.
5. Form tambah pengguna.
6. Form edit pengguna.
7. Detail pengguna sederhana.
8. Daftar kelas.
9. Form tambah/edit kelas.
10. Responsive navigation untuk mobile dan desktop.

Prioritaskan kesesuaian dengan Figma dan konsistensi komponen daripada banyaknya halaman.

### P1 — Setelah P0 stabil

- Dashboard guru.
- Dashboard siswa.
- Dashboard orang tua.
- Tampilan sesi presensi dan QR demo.
- Riwayat presensi dan rekap sederhana.
- Pengajuan izin.

Jangan mulai P1 apabila P0 belum dapat dijalankan dan diverifikasi.

## 4. Strategi mock data

- Buat mock data di satu tempat yang mudah ditemukan, misalnya folder `mocks/`, `fixtures/`, atau pola setara yang sudah dipakai project.
- Buat mock service/repository terpisah dari komponen UI agar mudah diganti dengan API Laravel.
- Gunakan data demo fiktif.
- Interaksi tambah/edit/hapus boleh memperbarui state sementara selama sesi prototype.
- Tampilkan pesan yang jujur: data pada tahap ini hanya simulasi dan belum disimpan ke server.
- Jangan menggunakan `localStorage` sebagai pengganti database untuk data presensi atau data pengguna.

## 5. Batas teknis

Jangan:

- Membuat migration, schema, table, atau query database.
- Mengimplementasikan login/register backend.
- Mengubah Laravel middleware, authorization, model, atau API controller.
- Menambahkan koneksi Supabase langsung ke browser.
- Membuat endpoint palsu yang seolah-olah sudah tersedia.
- Menaruh credential atau secret di frontend.
- Mengimplementasikan Face Verification atau AI.

Jika halaman memerlukan route agar dapat dibuka, buat perubahan routing view-only sekecil mungkin dan dokumentasikan. Jangan mengubah route auth/API yang sudah ada.

## 6. Interaksi yang diharapkan

- Navigasi antarhalaman berjalan.
- Search dan filter bekerja terhadap mock data.
- Form memiliki validasi client-side dasar.
- Modal/drawer terbuka dan tertutup dengan benar.
- Tombol aksi memiliki perilaku yang jelas.
- Loading, empty, error, dan success feedback tersedia untuk alur penting.
- Pada mobile, tabel berubah menjadi layout yang tetap mudah dibaca.

## 7. Desain dan responsivitas

Ikuti `DESIGN.md` dan Figma. Mobile-first bukan berarti desktop diabaikan. Jangan mengarang token warna/font apabila token sudah tersedia di Figma. Reuse komponen dan asset dari project.

## 8. Definisi selesai

Tugas P0 dianggap selesai jika:

- Semua halaman P0 dapat dibuka dan dinavigasi.
- Tampilan cocok dengan Figma pada bagian yang tersedia.
- Layout berfungsi pada mobile dan desktop.
- Interaksi utama dapat dicoba dengan mock data.
- Build/lint yang tersedia berjalan tanpa error yang diketahui.
- Tidak ada perubahan backend/database di luar scope.
- Ringkasan pekerjaan mencantumkan file berubah, hasil verifikasi, asumsi desain, dan gap API.

## 9. Prompt siap pakai untuk Codex

> Baca `AGENTS.md`, `PRD.md`, `DESIGN.md`, dan `CODEX_FRONTEND.md` terlebih dahulu. Audit repository Laravel dan desain Figma yang terhubung sebelum coding. Implementasikan hanya frontend P0 HADIR: login, registrasi/aktivasi UI, admin dashboard, manajemen pengguna, dan manajemen kelas. Gunakan mock data serta mock service yang terisolasi agar nanti mudah diganti dengan API Laravel. Ikuti Figma sebagai sumber visual utama, pertahankan stack dan pola repository yang sudah ada, dan buat UI mobile-first yang tetap responsif di desktop. Jangan membuat migration, model, controller, auth backend, endpoint palsu, koneksi browser-ke-Supabase, atau fitur Face Verification/AI. Jika route view-only memang diperlukan, ubah seminimal mungkin dan catat. Jalankan pemeriksaan yang tersedia, tinjau diff, lalu laporkan hasil, file yang berubah, test/build yang benar-benar dijalankan, serta kebutuhan API untuk agent backend. Jangan mengarang hasil atau mengklaim mock data tersimpan permanen.
