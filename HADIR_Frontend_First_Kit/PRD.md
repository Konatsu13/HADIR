# Product Requirements Document (PRD) — HADIR

**Versi:** 2.0  
**Status:** Draft kerja — menjadi acuan produk terbaru untuk pengembangan berikutnya  
**Produk:** HADIR — School Attendance & Monitoring Platform  
**Platform:** Web application / Progressive Web App (PWA), mobile-first  
**Bahasa antarmuka:** Bahasa Indonesia  
**Zona waktu:** Asia/Jakarta (`WIB`)  
**Framework yang sudah digunakan:** Laravel 13, React, TypeScript, Inertia.js  
**Database yang direncanakan/digunakan:** PostgreSQL pada Supabase, diakses melalui backend Laravel

> Dokumen ini menggantikan asumsi fitur pada PRD HADIR versi sebelumnya. Jika ada konflik, persyaratan pada dokumen ini yang menjadi acuan produk. Implementasi backend dan struktur database tetap harus diaudit terhadap repository dan database aktual sebelum diubah.

---

## 1. Ringkasan produk

HADIR adalah platform presensi dan pemantauan kehadiran sekolah yang menghubungkan Admin, Guru, Siswa, dan Orang Tua/Wali dalam satu sistem.

HADIR membantu sekolah mengelola presensi kedatangan dan kepulangan, mencatat kehadiran melalui QR maupun input manual, memantau jadwal pelajaran, mengelola data akun siswa, menyelesaikan pengajuan banding presensi, serta menerbitkan rapot kehadiran. Orang tua/wali memperoleh informasi kehadiran anak melalui dashboard dan push notification.

HADIR juga menyiapkan fitur AI untuk membantu Admin dan Guru menganalisis data presensi melalui pertanyaan bahasa alami (NL2SQL), serta membantu Admin membaca dan memetakan file impor siswa. AI tidak boleh mengambil alih keputusan administratif atau mengubah data tanpa konfirmasi pengguna berwenang.

## 2. Masalah yang ingin diselesaikan

1. Pencatatan presensi manual memerlukan waktu dan berisiko menimbulkan kesalahan.
2. Pencatatan kedatangan dan kepulangan perlu dipantau secara terpisah.
3. Orang tua/wali tidak selalu memperoleh informasi presensi anak secara cepat.
4. Guru memerlukan cara praktis untuk membuat sesi presensi, memantau siswa, dan memperbaiki catatan yang keliru.
5. Admin membutuhkan pengelolaan data siswa dan akun secara massal, bukan membuat akun satu per satu.
6. Siswa/orang tua memerlukan jalur resmi untuk mengajukan banding ketika presensi tidak tercatat.
7. Sekolah memerlukan rekap dan rapot kehadiran yang mudah dipahami.
8. Admin dan Guru membutuhkan analisis data presensi tanpa harus menyusun query database secara manual.

## 3. Tujuan produk

- Menyediakan presensi digital untuk kedatangan dan kepulangan.
- Memungkinkan Admin dan Guru membuat QR presensi serta melakukan pencatatan manual sesuai kewenangannya.
- Memungkinkan Siswa melakukan pemindaian QR dengan alur otomatis setelah kamera diaktifkan.
- Menyediakan dashboard berbeda untuk setiap role.
- Mengelola akun secara terpusat melalui Admin dan mendukung impor data siswa.
- Memberikan informasi presensi kepada orang tua/wali secara tepat waktu.
- Menyediakan jadwal pelajaran, riwayat, banding, dan rapot kehadiran.
- Menyediakan AI/NL2SQL yang dibatasi pada data dan cakupan akses pengguna.
- Mempertahankan audit trail untuk perubahan presensi dan tindakan administratif.

## 4. Prinsip produk dan aturan umum

1. **No public registration.** Tidak ada pembuatan akun mandiri melalui halaman Register/Sign Up.
2. **Admin-provisioned accounts.** Akun dibuat Admin secara individual atau melalui impor massal.
3. **Server-authoritative roles.** Role ditentukan dan diverifikasi backend; pilihan portal di UI bukan sumber otorisasi.
4. **Least privilege.** Pengguna hanya dapat mengakses sekolah, kelas, siswa, dan laporan sesuai relasi serta role-nya.
5. **Human confirmation for AI actions.** AI dapat membantu membaca, memetakan, atau menganalisis, tetapi tindakan yang mengubah data harus melalui preview dan konfirmasi pengguna berwenang.
6. **Auditable attendance.** Perubahan manual harus memiliki alasan, pelaku, waktu, nilai sebelum/sesudah, dan jejak yang tidak dapat diedit pengguna biasa.
7. **No false success.** UI tidak boleh menyatakan data tersimpan di server jika masih menggunakan mock data atau request gagal.
8. **Privacy by design.** Hindari menampilkan NIS, detail akun, data keluarga, atau informasi sensitif dalam notifikasi publik maupun halaman yang tidak berwenang.

## 5. Pengguna, role, dan batas kewenangan

HADIR memiliki empat role utama.

### 5.1 Admin

Admin adalah pengelola sekolah dan memiliki cakupan akses tingkat sekolah.

**Hak dan fitur:**
- Melihat dashboard dan ringkasan presensi seluruh sekolah.
- Mengelola data siswa: nama, NIS, kelas, username, status akun, dan proses reset password.
- Membuat, memperbarui, menonaktifkan, atau mengarsipkan akun siswa dan akun terkait sesuai kebijakan sekolah.
- Mengelola akun Guru dan Orang Tua/Wali serta relasi Orang Tua/Wali dengan Siswa.
- Mengelola kelas, penugasan Guru, mata pelajaran, dan jadwal.
- Membuat sesi QR kedatangan dan kepulangan.
- Melakukan presensi manual dan mengoreksi catatan presensi dengan alasan.
- Melihat, memproses, dan menyelesaikan pengajuan banding.
- Membuat, meninjau, dan menerbitkan rapot kehadiran.
- Menggunakan AI/NL2SQL untuk analisis data di lingkup sekolah.
- Mengimpor data siswa dari CSV/XLSX dengan bantuan AI untuk pemetaan kolom dan validasi.
- Meninjau permintaan perubahan password siswa yang diajukan Guru.

### 5.2 Guru

Guru hanya memperoleh akses pada kelas yang ditugaskan kepadanya.

**Hak dan fitur:**
- Melihat dashboard kelas yang diajar.
- Melihat daftar siswa pada kelas yang ditugaskan.
- Membuat sesi dan QR kedatangan maupun kepulangan.
- Memantau status presensi siswa per sesi.
- Melakukan presensi manual dan koreksi catatan presensi pada kelas yang menjadi tanggung jawabnya.
- Mengajukan/meninjau banding sesuai penugasan dan kebijakan sekolah.
- Melihat jadwal mengajar.
- Membuat dan menerbitkan rapot kehadiran untuk siswa pada kelas yang diajar.
- Menggunakan AI/NL2SQL hanya untuk data kelas yang menjadi kewenangannya.
- Mengajukan permintaan reset/perubahan password untuk siswa tertentu kepada Admin.

**Batas kewenangan:** Guru tidak dapat mengubah NIS, nama akun, kelas, role, atau password siswa secara langsung. Guru tidak dapat melihat atau menganalisis kelas yang tidak ditugaskan kepadanya.

### 5.3 Siswa/Murid

**Hak dan fitur:**
- Melakukan scan QR kedatangan dan kepulangan.
- Melihat status presensi hari ini.
- Melihat jadwal pelajaran.
- Melihat riwayat kehadiran pribadi.
- Melihat rapot kehadiran yang telah diterbitkan Guru.
- Mengajukan banding jika presensi tidak tercatat atau terdapat ketidaksesuaian.
- Melihat status tindak lanjut banding.
- Mengelola pengaturan akun dasar dan mengganti password sendiri sesuai aturan keamanan.

Siswa tidak dapat mengubah catatan presensi secara langsung, mengakses data siswa lain, atau menggunakan fitur analisis AI internal sekolah.

### 5.4 Orang Tua/Wali

**Hak dan fitur:**
- Melihat satu atau beberapa anak yang secara resmi terhubung dengan akunnya.
- Melihat status kedatangan dan kepulangan anak.
- Melihat jadwal pelajaran anak.
- Melihat riwayat presensi anak.
- Melihat rapot kehadiran yang telah diterbitkan Guru.
- Mengajukan banding atas nama anak dan melihat statusnya.
- Mengaktifkan atau menonaktifkan push notification pada perangkat.
- Menerima notifikasi presensi kedatangan/kepulangan dan pembaruan penting lainnya.

Orang Tua/Wali tidak melakukan scan QR atas nama anak, tidak mengubah data presensi langsung, dan tidak memperoleh akses ke data anak lain yang tidak terhubung dengannya.

---

## 6. Alur autentikasi dan portal login

### 6.1 Welcome page

Halaman awal menampilkan dua pilihan utama:

- **Login sebagai Siswa**
- **Login sebagai Guru**

Tombol “Login sebagai Guru” merupakan portal untuk Guru dan Admin. Setelah autentikasi, backend membaca role akun dan mengarahkan pengguna ke dashboard yang sesuai.

### 6.2 Portal Siswa

Setelah memilih “Login sebagai Siswa”, pengguna memilih melalui radio button:

- Masuk sebagai **Murid**
- Masuk sebagai **Orang Tua/Wali**

Pilihan tersebut hanya menentukan konteks/portal yang diminta. Backend tetap wajib memeriksa role akun:
- Portal Murid hanya menerima akun dengan role `student`.
- Portal Orang Tua/Wali hanya menerima akun dengan role `parent`.
- Ketidaksesuaian role harus menghasilkan pesan yang jelas, bukan memberikan akses.

### 6.3 Portal Guru/Admin

Tidak ada radio button role. Pengguna mengisi username dan password. Backend memverifikasi role aktual:
- `admin` diarahkan ke Admin Dashboard.
- `teacher` diarahkan ke Teacher Workspace.
- Role selain keduanya ditolak pada portal ini.

### 6.4 Aturan akun

- Tidak ada halaman Register atau endpoint registrasi publik yang dapat digunakan untuk membuat akun sekolah.
- Admin membuat akun secara individual atau dari hasil impor.
- Username harus unik sesuai kebijakan sekolah.
- Password awal siswa pada alur impor menggunakan NIS sebagai nilai awal sesuai kebutuhan produk, tetapi hanya sebagai kredensial sementara.
- Password disimpan dalam bentuk hash menggunakan mekanisme Laravel; plaintext tidak boleh dicatat di database, log, changelog, atau analytics.
- Akun hasil impor harus ditandai wajib mengganti password saat login pertama (`must_change_password` atau mekanisme setara).
- NIS tidak boleh dipakai sebagai password permanen. UI harus menyampaikan kewajiban mengganti password.
- Admin memiliki mekanisme reset password. Guru hanya mengirim permintaan reset untuk siswa tertentu.
- Hindari menampilkan password awal secara berulang setelah proses akun selesai. Jika diperlukan, tampilkan hanya sekali dalam hasil impor yang dilindungi dan jangan menyimpannya ke changelog.

---

## 7. Modul dan kebutuhan fungsional

### 7.1 Dashboard Admin

- Ringkasan jumlah siswa, guru, orang tua/wali, kelas, dan presensi.
- Ringkasan kedatangan dan kepulangan hari ini.
- Ringkasan hadir, izin, alpa, dan terlambat.
- Aktivitas terbaru dan pengajuan banding yang menunggu.
- Akses cepat ke manajemen pengguna, import, kelas/jadwal, presensi, laporan, dan AI/NL2SQL.
- Filter periode dan kelas bila relevan.

### 7.2 Dashboard Guru

- Ringkasan kelas yang diajar.
- Status presensi kedatangan/kepulangan per kelas.
- Sesi yang sedang aktif dan tombol buat sesi.
- Daftar siswa yang belum tercatat.
- Pengajuan banding yang perlu ditinjau.
- Jadwal mengajar hari ini.
- Akses ke rapot dan AI/NL2SQL dengan cakupan kelas yang diizinkan.

### 7.3 Dashboard Siswa

- Status kedatangan dan kepulangan hari ini.
- Tombol scan QR yang jelas.
- Jadwal pelajaran hari ini.
- Ringkasan riwayat presensi.
- Status banding yang sedang berjalan.
- Rapot kehadiran terbaru.

### 7.4 Dashboard Orang Tua/Wali

- Pemilih anak jika satu akun terhubung dengan lebih dari satu anak.
- Status kedatangan/kepulangan hari ini.
- Ringkasan kehadiran periode berjalan.
- Jadwal anak.
- Riwayat dan rapot kehadiran.
- Pengajuan banding atas nama anak.
- Pusat notifikasi dan pengaturan push notification.

### 7.5 Manajemen akun dan data siswa (Admin)

- CRUD data siswa: nama, NIS, kelas, username, status aktif/nonaktif.
- CRUD akun Guru dan Orang Tua/Wali sesuai kebijakan sekolah.
- Menghubungkan akun Siswa dengan profil siswa.
- Menghubungkan satu akun Orang Tua/Wali ke satu atau beberapa Siswa.
- Validasi NIS unik pada lingkup sekolah.
- Validasi username unik.
- Pencarian, filter, pagination, detail, dan arsip data.
- Operasi berisiko (nonaktifkan, hapus/arsip, reset password) memerlukan konfirmasi.

### 7.6 Import akun siswa berbantuan AI

**Format sumber:** CSV atau XLSX. Kolom inti yang diharapkan:
- `NIS`
- `Nama`
- `Kelas`
- `Username` (dapat disingkat `usn` pada file sumber)

**Alur:**
1. Admin mengunggah file.
2. Sistem memeriksa tipe file, ukuran, struktur, dan keamanan file.
3. Parser deterministik membaca format yang sudah dikenal; AI boleh membantu memetakan nama/header kolom yang tidak standar.
4. Sistem menampilkan preview hasil pemetaan dan calon akun.
5. Sistem memvalidasi NIS/username duplikat, kelas yang tidak ditemukan, data kosong, dan baris tidak valid.
6. Admin dapat memperbaiki pemetaan atau mengunduh daftar error.
7. Admin mengonfirmasi proses impor.
8. Backend membuat profil siswa dan akun secara transaksional sesuai aturan.
9. Password awal ditetapkan dari NIS, di-hash, dan akun ditandai wajib mengganti password pada login pertama.
10. Sistem menampilkan ringkasan berhasil/gagal tanpa membocorkan password.

**Aturan keselamatan:** AI tidak boleh membuat atau mengaktifkan akun sebelum konfirmasi Admin. Jangan mengirim file yang berisi kredensial ke penyedia AI jika tidak diperlukan. AI hanya membantu parsing/pemetaan, bukan menjadi sumber kebenaran data.

### 7.7 Manajemen kelas, mata pelajaran, dan jadwal

- Admin membuat dan mengubah kelas.
- Admin menetapkan Guru pada kelas.
- Admin mengelola jadwal pelajaran terstruktur.
- Jadwal minimal memiliki kelas, mata pelajaran, hari/tanggal, jam mulai, jam selesai, Guru, dan ruang (opsional).
- Siswa dan Orang Tua/Wali hanya dapat melihat jadwal yang relevan dengan siswa terhubung.
- Guru hanya dapat melihat jadwal/kelas yang ditugaskan.
- Cegah jadwal kelas yang tumpang tindih jika aturan sekolah mengharuskannya.

### 7.8 Presensi QR kedatangan dan kepulangan

Admin dan Guru dapat membuat sesi presensi untuk dua jenis aktivitas:
- `arrival` / kedatangan / masuk.
- `departure` / kepulangan / pulang.

**Alur Guru/Admin:**
1. Memilih kelas.
2. Memilih jenis sesi (kedatangan atau kepulangan).
3. Menentukan waktu mulai dan akhir atau menggunakan jadwal default.
4. Membuat sesi.
5. Sistem menghasilkan QR dengan token acak yang dibuat server.
6. QR ditampilkan pada layar Guru/Admin dengan waktu kedaluwarsa.
7. QR dapat diperbarui; token lama langsung tidak berlaku.
8. Guru/Admin memantau status scan dan dapat menutup sesi.

**Alur Siswa:**
1. Siswa membuka menu Scan.
2. Siswa menekan tombol mulai scan.
3. Browser meminta izin kamera pada saat itu, bukan otomatis saat halaman pertama dibuka.
4. Kamera belakang dipilih sebagai preferensi pada perangkat mobile.
5. Sistem mendeteksi QR secara otomatis ketika QR terlihat (tanpa tombol shutter).
6. Token dikirim ke backend untuk divalidasi.
7. Siswa melihat hasil, jenis presensi, dan waktu pencatatan.

**Aturan QR:**
- QR tidak memuat NIS, nama, password, atau data pribadi.
- QR membawa token acak/opaque yang divalidasi server.
- Token disimpan dalam bentuk hash di database.
- Token memiliki masa berlaku dan dapat dirotasi.
- Token hanya berlaku untuk sesi yang aktif, kelas, jenis sesi, dan rentang waktu terkait.
- Satu siswa tidak dapat mencatat dua kali pada sesi yang sama.
- UI menyediakan state kamera ditolak, kamera tidak tersedia, QR tidak terbaca, token kedaluwarsa, sesi belum aktif, presensi sudah tercatat, dan sukses.
- Jika browser tidak mendukung deteksi QR native, tampilkan fallback yang jelas; jangan mengklaim auto-scan tersedia pada semua browser.

### 7.9 Presensi manual dan koreksi

- Admin dapat membuat/memperbaiki catatan presensi pada seluruh kelas di sekolah.
- Guru dapat membuat/memperbaiki catatan hanya pada kelas yang ditugaskan.
- Catatan dapat berstatus `hadir`, `izin`, atau `alpa`.
- Keterlambatan dicatat sebagai waktu check-in dan/atau `late_minutes`, bukan status utama baru.
- Perubahan status atau waktu membutuhkan alasan.
- Setiap perubahan membuat audit log: nilai sebelumnya, nilai setelahnya, alasan, pelaku, dan waktu.
- Siswa/Orang Tua tidak dapat mengubah catatan secara langsung.
- Siswa yang belum melakukan scan tidak boleh otomatis dianggap alpa sebelum sesi berakhir atau ditutup menurut aturan sekolah.

### 7.10 Riwayat dan rapot kehadiran

- Siswa melihat riwayat presensinya sendiri.
- Orang Tua/Wali melihat riwayat anak yang terhubung.
- Guru melihat riwayat siswa pada kelas yang ditugaskan.
- Admin melihat riwayat tingkat sekolah.
- Filter minimal: periode, kelas, siswa (sesuai hak akses), jenis sesi, dan status.
- Rapot kehadiran disusun Guru untuk periode tertentu dan dapat diterbitkan.
- Rapot sekurang-kurangnya memuat ringkasan jumlah/persentase hadir, izin, alpa, terlambat, periode laporan, dan catatan Guru.
- Siswa/Orang Tua hanya dapat membaca rapot yang telah diterbitkan.
- Perubahan rapot yang sudah diterbitkan harus meninggalkan riwayat versi/audit.

### 7.11 Pengajuan banding presensi

Siswa atau Orang Tua/Wali dapat mengajukan banding ketika catatan presensi tidak muncul atau tidak sesuai.

**Data pengajuan:**
- Siswa terkait.
- Sesi/tanggal dan jenis presensi.
- Status yang dipermasalahkan.
- Alasan pengajuan.
- Bukti pendukung opsional jika kebijakan sekolah mengizinkan.
- Waktu pengajuan dan status proses.

**Status alur:** `pending`, `under_review`, `approved`, `rejected`, `needs_information`.

**Aturan:**
- Siswa hanya dapat mengajukan untuk dirinya sendiri.
- Orang Tua/Wali hanya dapat mengajukan untuk anak yang terhubung.
- Guru dapat meninjau pengajuan pada kelas yang ditugaskan.
- Admin dapat meninjau seluruh pengajuan.
- Persetujuan banding tidak otomatis mengubah catatan tanpa proses koreksi yang tercatat.
- Pemohon dapat melihat status dan respons pengajuan.

### 7.12 Permintaan reset password siswa

- Guru memilih siswa dan mengirim permintaan kepada Admin.
- Permintaan mencatat pemohon, siswa terkait, alasan, waktu, dan status.
- Admin menyetujui/menolak permintaan.
- Jika disetujui, sistem menjalankan mekanisme reset yang aman dan mewajibkan siswa menetapkan password baru.
- Guru tidak pernah melihat password baru atau password sementara.

### 7.13 Push notification untuk Orang Tua/Wali

Push notification bersifat opt-in dan memerlukan izin eksplisit perangkat.

**Notifikasi utama:**
- Siswa berhasil mencatat kedatangan.
- Siswa berhasil mencatat kepulangan.
- Catatan presensi dikoreksi oleh pihak sekolah (bila relevan).
- Pengajuan banding diterima, ditolak, atau memerlukan informasi tambahan.
- Rapot kehadiran baru diterbitkan.

Notifikasi presensi minimal menampilkan peristiwa dan jam, misalnya: “Presensi kedatangan tercatat pukul 06.58 WIB.” Nama lengkap/NIS tidak perlu ditampilkan pada lock screen secara default. Notifikasi hanya dikirim kepada akun Orang Tua/Wali yang terhubung dengan siswa tersebut.

UI tidak boleh meminta izin push notification secara otomatis pada kunjungan pertama. Sediakan penjelasan dan tombol aktivasi.

### 7.14 AI/NL2SQL untuk Admin dan Guru

Fitur ini membantu pengguna mengajukan pertanyaan dalam bahasa alami untuk menghasilkan analisis sementara, misalnya:
- “Berapa persentase keterlambatan kelas 8A minggu ini?”
- “Kelas mana yang memiliki tingkat kehadiran terendah bulan ini?”
- “Bandingkan kehadiran minggu ini dengan minggu sebelumnya.”
- “Tampilkan tren kehadiran selama satu bulan terakhir.”

**Batas akses:**
- Admin: data agregat/detail sekolah sesuai kewenangannya.
- Guru: hanya kelas yang ditugaskan.
- Siswa dan Orang Tua/Wali: tidak memiliki akses NL2SQL.

**Batas teknis dan keamanan:**
- AI tidak boleh menjalankan SQL bebas yang dapat mengubah database.
- Hanya query baca (`SELECT`) terhadap view/tabel yang diizinkan.
- Tolak multi-statement, DDL, DML, akses schema sistem, dan fungsi berbahaya.
- Batasi jumlah baris, waktu eksekusi, periode data, dan ukuran hasil.
- Terapkan tenant filter serta pembatasan kelas di backend, bukan mengandalkan prompt AI.
- Gunakan database role read-only atau lapisan query terkontrol.
- Validasi/parse SQL sebelum eksekusi; parameter harus di-bind.
- Catat pertanyaan, pengguna, waktu, cakupan, dan status eksekusi tanpa mencatat rahasia.
- Hasil diberi label “Analisis AI — sementara”, bukan keputusan resmi sekolah.
- AI tidak boleh menulis atau mengoreksi presensi.

### 7.15 Face Verification berbasis Deep Learning (pengembangan opsional)

Face Verification/CompreFace merupakan fitur lanjutan dan bukan syarat alur presensi dasar.

Jika dikembangkan, fitur harus bersifat opsional berdasarkan kebijakan sekolah, melalui persetujuan yang sesuai, pengamanan data biometrik, pengujian bias/akurasi, dan alternatif presensi non-biometrik. Pengenalan wajah tidak boleh menjadi satu-satunya cara siswa dapat melakukan presensi.

---

## 8. Notifikasi dan peristiwa sistem

| Peristiwa | Penerima | Isi minimum |
|---|---|---|
| Kedatangan tercatat | Orang Tua/Wali terkait | Kedatangan + waktu WIB |
| Kepulangan tercatat | Orang Tua/Wali terkait | Kepulangan + waktu WIB |
| Presensi dikoreksi | Siswa dan/atau Orang Tua sesuai kebijakan | Ada pembaruan catatan |
| Banding diperbarui | Pengaju | Status dan ringkasan respons |
| Rapot diterbitkan | Siswa dan Orang Tua/Wali | Rapot baru tersedia |
| Permintaan reset password | Admin | Guru mengajukan reset siswa |
| Sesi ditutup | Guru/Admin terkait | Rekap sesi tersedia |

Pengiriman notifikasi harus menghormati preferensi pengguna dan subscription perangkat yang aktif. Kegagalan push tidak boleh membatalkan pencatatan presensi.

## 9. Struktur data konseptual

Bagian ini merupakan kebutuhan domain, bukan instruksi untuk langsung membuat migration tanpa audit database aktual.

Entitas inti yang dibutuhkan:

- `users`: identitas login; username; password hash; status; flag wajib ganti password.
- `teams` / `schools`: organisasi sekolah dan tenant.
- `team_members`: relasi user dengan sekolah serta role `admin`, `teacher`, `student`, `parent`.
- `students`: profil siswa, NIS, kelas, dan relasi ke akun siswa.
- `parent_students`: relasi satu/lebih Orang Tua/Wali dengan satu/lebih siswa sesuai kebijakan.
- `school_classes`: data kelas.
- `class_teachers`: penugasan Guru ke kelas.
- `subjects`: mata pelajaran.
- `class_schedules`: jadwal terstruktur.
- `attendance_sessions`: kelas, jenis sesi (`arrival`/`departure`), rentang waktu, pembuat, status, hash token, waktu kedaluwarsa.
- `attendance_records`: siswa, sesi, status, waktu scan, menit terlambat, sumber manual/QR, pencatat.
- `attendance_record_edits`: audit perubahan presensi.
- `attendance_appeals`: banding presensi, alasan, bukti opsional, status, peninjau, dan respons.
- `attendance_reports`: rapot kehadiran, periode, penerbit, status publikasi, dan versi.
- `password_change_requests`: permintaan Guru untuk reset password siswa.
- `student_import_batches` dan `student_import_rows`: metadata batch impor, hasil validasi, dan error tanpa menyimpan password plaintext.
- `push_subscriptions`: subscription perangkat per pengguna.
- `ai_query_logs`: metadata penggunaan NL2SQL, cakupan, hasil/status, dan audit.

Relasi orang tua-anak harus eksplisit dan tervalidasi. Jangan menggunakan pencocokan nama sebagai otorisasi.

## 10. Kebutuhan non-fungsional

### 10.1 UX dan aksesibilitas
- Mobile-first dan responsif pada mobile, tablet, dan desktop.
- Antarmuka Bahasa Indonesia dan format waktu WIB.
- Navigasi konsisten dan dapat dipahami pengguna non-teknis.
- Loading, skeleton, empty, success, validation, dan error state tersedia.
- Kontras, ukuran teks, label input, fokus keyboard, dan status kontrol harus jelas.
- Konfirmasi untuk tindakan destruktif atau tindakan yang mengubah catatan resmi.

### 10.2 Keamanan dan privasi
- Backend menjadi sumber otorisasi utama.
- Semua endpoint memeriksa tenant, role, kelas, kepemilikan, dan relasi orang tua-anak.
- Password di-hash; secret dan service-role key tidak pernah dikirim ke frontend.
- File impor divalidasi tipe/ukuran, dibatasi aksesnya, dan tidak diekspos publik.
- Token QR acak, disimpan hash, kedaluwarsa, dan tidak memuat PII.
- Audit log untuk perubahan presensi dan aksi administratif.
- RLS dan/atau kontrol akses database harus ditinjau secara menyeluruh. Mengaktifkan RLS tanpa policy yang benar dapat membuat akses gagal; policy yang terlalu longgar dapat membocorkan data.
- Data anak dan biometrik diperlakukan sebagai data pribadi yang memerlukan perlindungan khusus serta persetujuan sesuai ketentuan yang berlaku.

### 10.3 Keandalan
- Presensi tidak boleh tercatat ganda.
- Proses impor harus transaksional atau memiliki mekanisme pemulihan batch.
- Notifikasi gagal tidak boleh menghapus/membatalkan presensi.
- Waktu ditampilkan konsisten dalam Asia/Jakarta; penyimpanan internal mengikuti standar backend yang konsisten.
- Aksi AI memiliki timeout, batas penggunaan, dan pesan error yang dapat dipahami.

### 10.4 PWA dan perangkat
- Prompt kamera hanya muncul setelah aksi pengguna.
- Prompt notifikasi hanya muncul setelah pengguna memilih aktivasi.
- Auto-scan berjalan setelah kamera aktif dan browser mendukung deteksi QR.
- Sediakan fallback untuk browser/perangkat tanpa dukungan kamera atau BarcodeDetector.

---

## 11. Prioritas pengembangan

### P0 — Frontend foundation (tugas Codex saat ini)

Fokus pada UI yang dapat didemokan dengan mock data. Jangan mengerjakan backend/migration pada tugas ini.

1. Welcome page dengan dua portal login.
2. Login Siswa dengan pilihan Murid/Orang Tua-Wali.
3. Login Guru/Admin tanpa pilihan role.
4. Admin Dashboard.
5. Teacher Workspace.
6. Student Portal.
7. Parent Portal.
8. UI manajemen akun dan siswa.
9. UI import CSV/XLSX dengan preview dan validasi mock.
10. UI kelas, mata pelajaran, dan jadwal.
11. UI QR kedatangan/kepulangan dan auto-scan state.
12. UI presensi manual, monitoring, riwayat, dan rekap.
13. UI pengajuan banding dan review.
14. UI rapot kehadiran.
15. UI permintaan reset password.
16. UI NL2SQL dan hasil analisis sementara.
17. UI pusat notifikasi dan aktivasi push.

Semua aksi yang belum terhubung backend menggunakan mock service dan harus diberi label/demo state secara jujur.

### P1 — Core backend dan database

- Menonaktifkan registrasi publik.
- Username-based login dan role-aware redirect.
- Model relasi parent-student.
- Pemisahan sesi kedatangan/kepulangan.
- API presensi QR dan manual.
- Audit log dan anti-duplikasi.
- Jadwal terstruktur.
- Banding dan rapot.
- Import akun.
- Push notification ke Orang Tua/Wali.
- Reset password dengan approval.
- RLS/policy dan pengujian otorisasi.

### P2 — AI dan pengembangan lanjutan

- NL2SQL read-only dengan scope dan allowlist.
- AI-assisted import mapping.
- Analitik tambahan.
- Face Verification DL sebagai metode opsional setelah validasi privasi dan teknis.

---

## 12. Kriteria penerimaan frontend P0

Frontend P0 dianggap memenuhi target apabila:

1. Welcome page menampilkan dua portal sesuai rancangan.
2. Portal Siswa menampilkan radio Murid/Orang Tua-Wali.
3. Portal Guru tidak menampilkan radio role.
4. Tidak ada tautan atau halaman Register pada alur UI HADIR.
5. Admin, Guru, Siswa, dan Orang Tua/Wali memiliki dashboard dan navigasi yang berbeda.
6. Admin UI mencakup pengelolaan pengguna/siswa, import, kelas, jadwal, QR, presensi manual, banding, laporan, dan NL2SQL.
7. Guru UI hanya menampilkan fitur yang sesuai dengan kewenangannya.
8. Siswa dapat mencoba alur UI scan QR, melihat jadwal, riwayat, banding, dan rapot menggunakan mock data.
9. Orang Tua/Wali dapat memilih anak (jika lebih dari satu), melihat presensi, jadwal, riwayat, rapot, banding, dan pengaturan notifikasi.
10. QR kedatangan dan kepulangan terlihat sebagai jenis sesi yang berbeda.
11. Semua halaman prioritas responsif pada mobile dan desktop.
12. Ada loading, empty, error, success, dan validation state yang relevan.
13. Mock data tidak diklaim sebagai data produksi.
14. Frontend tidak menyimpan secret, service-role key, atau password plaintext.
15. Build, type-check, dan lint yang relevan dijalankan serta hasilnya dicatat.
16. `CHANGELOG.md` diperbarui setelah setiap milestone agar pekerjaan dapat dilanjutkan jika sesi berhenti.

---

## 13. Catatan audit repository saat PRD ini dibuat

Berdasarkan pemeriksaan read-only terhadap repository `Konatsu13/HADIR`, struktur saat ini menggunakan Laravel 13, React, TypeScript, Inertia.js, dan Vite Plus.

**Fondasi yang sudah ditemukan:**
- `app/Enums/SchoolRole.php` sudah memiliki `admin`, `teacher`, `student`, dan `parent`.
- Sudah ada model siswa, kelas, sesi presensi, record presensi, dan audit edit presensi.
- Sudah ada controller untuk sesi QR, scan QR, rekap, manajemen siswa/kelas/pengguna, dan subscription push.
- Sudah ada layanan AI Summary berbasis Gemini/Groq, tetapi ini belum sama dengan NL2SQL.
- Sudah ada layanan Web Push.
- `resources/js/pages/hadir/workspace.tsx` sudah memiliki workspace Admin/Guru dan alur kelas/sesi/QR/rekap.
- `resources/js/pages/hadir/scan.tsx` sudah memiliki fondasi pemindaian QR otomatis melalui `BarcodeDetector`.
- `resources/js/pages/hadir/demo.tsx` masih berupa UI demo dan masih mengenal screen `register`.

**Ketidaksesuaian yang perlu ditangani pada tahap backend terpisah:**
- Fortify masih mengaktifkan `Features::registration()` dan login masih memakai email.
- Portal parent belum dibangun; `WorkspaceController` saat ini menolak role parent.
- Siswa saat ini diarahkan langsung ke halaman scan, belum ke Student Portal.
- QR session belum membedakan kedatangan dan kepulangan.
- Push setelah scan saat ini dikirim ke akun siswa sendiri, belum ke akun Orang Tua/Wali terkait.
- Fitur AI yang ada adalah ringkasan agregat, bukan NL2SQL.
- Relasi parent-student, banding, rapot, import batch, dan reset request belum ditemukan pada file yang diperiksa.
- Jadwal kelas yang ada masih berupa field teks pada kelas; jadwal pelajaran terstruktur belum ditemukan.
- `WorkspaceController` memiliki query terhadap `students.ends_at`, sementara migration `students` yang diperiksa tidak menunjukkan kolom `ends_at`. Ini perlu diperiksa dan diperbaiki oleh agent backend.
- Migration yang diperiksa mengaktifkan RLS, tetapi policy yang sesuai belum terlihat pada migration terkait. Audit policy tetap diperlukan.

**Catatan Supabase:** akses baca project Supabase HADIR belum berhasil melalui konektor yang tersedia pada sesi audit. Migration di repository tidak otomatis membuktikan bahwa migration tersebut sudah diterapkan pada database remote. Agent backend wajib memeriksa schema dan migration status aktual sebelum mengubah database.

---

## 14. Batas tugas Codex frontend

Untuk tugas implementasi frontend berdasarkan PRD ini:

- Jangan menjalankan migration atau mengubah schema database.
- Jangan mengubah controller, model, policy, middleware, route backend, atau konfigurasi Fortify kecuali pengguna secara eksplisit mengubah penugasan.
- Jangan mengimplementasikan NL2SQL yang benar-benar mengeksekusi query.
- Jangan mengintegrasikan CompreFace/Face Verification pada tahap frontend P0.
- Jangan membuat API palsu yang mengklaim data tersimpan.
- Gunakan mock service yang terisolasi agar dapat diganti dengan API backend kemudian.
- Pertahankan komponen dan pola proyek yang sudah ada; jangan membuat ulang aplikasi dari nol.
- Catat asumsi, blocker Figma MCP, keputusan, file yang berubah, pengujian, dan langkah selanjutnya pada `CHANGELOG.md`.
