# Backend Handoff — HADIR

**Pemilik pekerjaan:** agent backend terpisah (misalnya Antigravity).  
**Prasyarat:** baca `AGENTS.md` dan `PRD.md`; periksa hasil frontend serta mock service yang dibuat Codex sebelum menentukan implementasi API final.

## 1. Tujuan backend

Menyediakan layanan Laravel yang aman untuk autentikasi, manajemen pengguna/kelas, presensi, izin, notifikasi, dan laporan. Database yang direncanakan adalah Supabase PostgreSQL.

Frontend tahap pertama menggunakan mock data. Agent backend harus mengganti mock service melalui kontrak API yang disepakati, bukan menulis ulang UI secara sepihak.

## 2. Arsitektur yang diharapkan

- Laravel menjadi server/lapisan aplikasi utama.
- Supabase digunakan sebagai PostgreSQL yang diakses oleh Laravel.
- Browser berkomunikasi dengan endpoint Laravel.
- Jangan membuka akses database langsung dari browser.
- Jangan mengekspos `service_role`, secret key, atau kredensial database ke bundle frontend.

### Keputusan autentikasi yang wajib diperiksa

Tetapkan **satu sumber autentikasi**. Untuk aplikasi Laravel, Laravel Auth/session dapat menjadi pilihan default yang sederhana. Namun, jika repository sudah memakai Supabase Auth secara nyata, evaluasi dan dokumentasikan sebelum mengubahnya. Jangan menjalankan dua sistem autentikasi terpisah tanpa kebutuhan dan alur token/session yang jelas.

### Authorization

Gunakan role dan policy/gate Laravel untuk setiap aksi. Jangan hanya mengandalkan role yang dikirim dari frontend. Validasi ownership/relasi data:

- Admin hanya dalam cakupan sekolah yang menjadi kewenangannya.
- Guru hanya mengakses kelas dan sesi yang ditugaskan kepadanya.
- Siswa hanya mengakses profil dan presensinya sendiri.
- Orang tua hanya mengakses siswa yang terhubung ke akun tersebut.

Tinjau RLS pada schema/tabel Supabase yang terekspos. RLS perlu mengikuti strategi koneksi yang benar-benar dipakai. Jika Laravel terkoneksi memakai role database berhak istimewa, jangan menganggap RLS otomatis membatasi query aplikasi; authorization Laravel tetap wajib.

## 3. Model data konseptual

Ini adalah daftar entitas awal untuk didiskusikan, bukan perintah membuat semua tabel tanpa audit kebutuhan.

| Entitas | Tujuan/data utama |
|---|---|
| `users` | Identitas login, nama, email/username, status, role, password hash sesuai mekanisme auth |
| `students` | Profil siswa, nomor induk, kelas/relasi akademik |
| `teachers` | Profil guru dan data penugasan |
| `parents` | Profil orang tua/wali |
| `parent_student` | Relasi orang tua dengan satu atau lebih siswa |
| `classes` | Data kelas, tingkat, tahun ajaran, wali kelas |
| `class_students` | Riwayat/keanggotaan siswa dalam kelas jika diperlukan |
| `academic_periods` | Tahun ajaran/semester aktif |
| `attendance_sessions` | Sesi presensi per kelas, tanggal, jadwal, pembuat, status sesi |
| `attendance_records` | Catatan presensi siswa untuk sesi tertentu, status, waktu hadir, keterlambatan, sumber presensi |
| `permission_requests` | Pengajuan izin, alasan, lampiran jika diperlukan, status, peninjau |
| `notifications` | Notifikasi yang dapat dilihat pengguna |
| `audit_logs` | Jejak perubahan penting, terutama koreksi presensi dan perubahan hak akses |

Pertimbangkan constraint unik untuk mencegah presensi ganda berdasarkan sesi dan siswa. Definisikan foreign key, index, soft delete/history, dan aturan penghapusan sesuai kebutuhan sekolah.

## 4. Kontrak API awal

Nama endpoint di bawah merupakan **usulan kontrak**, bukan klaim bahwa endpoint sudah ada. Sesuaikan dengan pola route Laravel yang sudah digunakan.

| Area | Method + path usulan | Tujuan |
|---|---|---|
| Auth | `POST /api/v1/auth/login` | Login |
| Auth | `POST /api/v1/auth/logout` | Logout |
| Auth | `GET /api/v1/auth/me` | Pengguna/sesi aktif |
| Auth | `POST /api/v1/auth/register` | Registrasi/aktivasi sesuai kebijakan sekolah |
| Users | `GET /api/v1/admin/users` | Daftar, pencarian, filter, pagination |
| Users | `POST /api/v1/admin/users` | Membuat pengguna |
| Users | `GET /api/v1/admin/users/{id}` | Detail pengguna |
| Users | `PUT/PATCH /api/v1/admin/users/{id}` | Mengubah pengguna |
| Users | `DELETE /api/v1/admin/users/{id}` | Menonaktifkan/menghapus sesuai kebijakan |
| Classes | `GET /api/v1/admin/classes` | Daftar kelas |
| Classes | `POST /api/v1/admin/classes` | Membuat kelas |
| Classes | `GET /api/v1/admin/classes/{id}` | Detail kelas |
| Classes | `PUT/PATCH /api/v1/admin/classes/{id}` | Mengubah kelas |
| Attendance | `POST /api/v1/attendance-sessions` | Membuat sesi presensi |
| Attendance | `GET /api/v1/attendance-sessions/{id}` | Detail sesi dan status |
| Attendance | `POST /api/v1/attendance-sessions/{id}/qr-token` | Membuat/memperbarui token QR |
| Attendance | `POST /api/v1/attendance/scan` | Validasi token dan catat presensi |
| Attendance | `GET /api/v1/attendance` | Daftar presensi dengan filter |
| Permission | `POST /api/v1/permission-requests` | Mengajukan izin |
| Permission | `PATCH /api/v1/permission-requests/{id}` | Meninjau izin |
| Reports | `GET /api/v1/reports/attendance` | Rekap presensi berdasarkan filter |

Endpoint hanya boleh dibangun sesuai fitur yang benar-benar masuk tahap pengerjaan. Jangan membuat seluruh endpoint sekaligus jika UI belum membutuhkannya.

## 5. Bentuk response yang disarankan

Gunakan bentuk response yang konsisten. Contoh konseptual:

```json
{
  "data": {},
  "message": "Data berhasil diproses",
  "meta": {}
}
```

Untuk error validasi, gunakan status HTTP yang sesuai dan struktur yang bisa dipetakan kembali ke field form. Untuk daftar, sediakan metadata pagination yang konsisten. Jangan mengembalikan password hash, token QR mentah yang masih aktif secara tidak perlu, atau data biometrik ke frontend.

## 6. Aturan presensi

- Status utama: `hadir`, `izin`, `alpa`.
- Informasi terlambat disimpan sebagai waktu check-in dan/atau jumlah menit keterlambatan.
- Pastikan satu siswa tidak dapat membuat beberapa record untuk sesi yang sama.
- Validasi status sesi, waktu aktif, kelas, identitas siswa, dan token di server.
- Token QR harus acak, memiliki expiry, dapat dirotasi, dan tidak memuat data pribadi.
- Proses scan harus aman terhadap replay/double submission.
- Koreksi manual perlu otorisasi dan audit log.

## 7. Privasi dan fitur lanjutan

- Terapkan prinsip data minimum: hanya kumpulkan data yang benar-benar dibutuhkan.
- Batasi data siswa dan orang tua berdasarkan relasi serta role.
- Jangan menjadikan Face Verification sebagai syarat sistem inti.
- Face Verification/Deep Learning harus menjadi modul terpisah yang memerlukan kajian keamanan, privasi, kebijakan sekolah, persetujuan yang sesuai, fallback non-biometrik, serta evaluasi akurasi. Jangan menyimpan data biometrik sebelum rancangan dan persetujuan jelas.
- AI/NL2SQL tidak boleh diberi akses query bebas ke database produksi. Bila kelak dibuat, gunakan akses read-only, allowlist data/operasi, validasi server, dan pembatasan berdasarkan role.

## 8. Integrasi dengan frontend Codex

Sebelum mengganti mock service:

1. Baca implementasi frontend dan identifikasi fungsi mock yang dipakai setiap halaman.
2. Buat pemetaan fungsi mock ke endpoint final.
3. Sepakati bentuk request/response, status error, pagination, dan auth/session.
4. Ganti satu alur pada satu waktu.
5. Pertahankan nama field atau perbarui adapter frontend secara terkoordinasi.
6. Tambahkan loading/error/empty state berdasarkan response nyata.

Agent backend harus memberi Codex dokumentasi endpoint final dan contoh payload yang sudah diverifikasi.

## 9. Pengujian minimum backend

- Login/logout dan akses tanpa autentikasi.
- Pengujian authorization per role.
- Pengujian isolasi data antar kelas/sekolah sesuai model yang dipakai.
- Orang tua tidak dapat membaca siswa yang tidak terhubung.
- Guru tidak dapat mengubah presensi di luar kewenangannya.
- Presensi ganda ditolak di backend/database.
- Token QR kedaluwarsa atau token tidak valid ditolak.
- Validasi form dan error response konsisten.
- Audit log tercatat untuk perubahan penting.

## 10. Hal yang belum boleh diasumsikan

- Apakah akun dibuat admin, melalui undangan, atau registrasi terbuka.
- Apakah autentikasi menggunakan Laravel Auth atau Supabase Auth.
- Apakah sekolah tunggal atau multi-sekolah/tenant.
- Struktur tahun ajaran, semester, jadwal, dan sesi presensi yang digunakan sekolah.
- Kanal notifikasi produksi (in-app, email, push, atau lainnya).
- Kebijakan dan kelayakan penggunaan Face Verification.

Periksa project dan kebutuhan sekolah sebelum memutuskan hal-hal tersebut. Catat keputusan arsitektur sebelum membuat migration besar.
