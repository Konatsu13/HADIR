# Dokumentasi Database HADIR

> **Terakhir diverifikasi:** 3 Desember 2026, langsung ke Supabase PostgreSQL 17.12. Pemeriksaan hanya membaca katalog skema; tidak ada baris siswa, guru, orang tua, presensi, atau kredensial yang dibaca.

## Gambaran singkat

Database `public` Supabase memiliki 14 tabel, 98 kolom, 60 constraint tervalidasi, dan 43 index. Skema menggunakan UUID dan nama tabel berbahasa Indonesia. Riwayat Supabase berisi `20261129103412_hadir_initial_schema` dan `20261129103421_hadir_security_indexes`.

Aplikasi Laravel menggunakan Fortify dan session web, bukan Supabase Auth. Laravel kini tersambung langsung melalui driver PostgreSQL (`pgsql`), tetapi model/migrations Laravel memakai skema lain berbahasa Inggris (`users`, `students`, `attendance_sessions`, dan lainnya). Tabel `users` maupun tabel Laravel lain tidak ada di `public` Supabase. Jangan menjalankan `php artisan migrate` ke database ini sebelum skema tujuan dan migrasi disepakati.

## Tujuan tabel dan kolom utama

| Tabel | Tujuan dan kolom utama |
|---|---|
| `pengguna` | Akun bersama: `id` UUID, `nama`, `email` unik, `password_hash`, `role`, `avatar_url`, `is_active`, `created_at`, `updated_at`. Role dibatasi ke `admin`, `guru`, `orang_tua`, `siswa`. |
| `guru` | Profil guru dengan `id` yang sekaligus FK ke `pengguna.id`; `nip` opsional dan unik, telepon, jenis kelamin, waktu dibuat. |
| `siswa` | Profil siswa dengan `id` yang sekaligus FK ke `pengguna.id`; `nis` wajib dan unik, `nisn` opsional dan unik bila diisi, tanggal lahir, jenis kelamin, alamat. |
| `orang_tua` | Profil orang tua/wali dengan `id` yang sekaligus FK ke `pengguna.id`; telepon dan pekerjaan opsional. |
| `orang_tua_siswa` | Tabel penghubung orang tua dan siswa: `orang_tua_id`, `siswa_id`, hubungan (`ayah`, `ibu`, `wali`), dan penanda wali utama. Pasangan orang tua-siswa tidak boleh duplikat. |
| `kelas` | Kelas: nama, tingkat, wali kelas opsional, status aktif, waktu dibuat. Jika guru wali dihapus, referensi wali dikosongkan. |
| `siswa_kelas` | Penempatan siswa pada kelas dan tahun ajaran. Satu siswa hanya punya satu penempatan untuk satu tahun ajaran. |
| `tahun_ajaran` | Nama dan rentang tanggal tahun ajaran serta penanda aktif. Tanggal akhir harus sama atau sesudah tanggal mulai; nama unik. |
| `sesi_absensi` | Sesi presensi oleh guru untuk kelas/tahun ajaran pada tanggal tertentu. Menyimpan waktu mulai, waktu selesai opsional, status, dan metode. |
| `qr_token` | Token QR terkait sesi. Menyimpan `token_hash` unik, waktu berlaku, waktu dibuat, dan `revoked_at` opsional. Tidak menyimpan token mentah pada kolom ini. |
| `absensi` | Catatan siswa per sesi: status, metode, waktu, info perangkat, catatan, waktu dibuat. Kombinasi sesi-siswa unik. |
| `izin` | Permohonan izin/sakit: siswa, tanggal mulai/selesai, jenis, alasan, URL bukti opsional, status, pemberi persetujuan opsional. |
| `notifikasi` | Notifikasi orang tua terkait siswa dan, bila ada, catatan absensi; memuat jenis, judul, pesan, status pengiriman, waktu kirim/baca. |
| `face_profile` | Satu profil enrollment wajah per siswa: status enrollment, versi model, path penyimpanan, waktu enrollment dan update. Data wajah/biometrik sensitif dan perlu pembatasan ketat. |

Definisi lengkap tipe, default, nullable, constraint, index, RLS, dan grant terdapat pada [schema.sql](./schema.sql). Index lengkap ada di [indexes.sql](./indexes.sql).

## Relasi

- `guru.id`, `siswa.id`, dan `orang_tua.id` merupakan FK ke `pengguna.id`.
- `kelas.wali_kelas_id` menunjuk guru.
- `siswa_kelas` menghubungkan siswa, kelas, dan tahun ajaran.
- `sesi_absensi` menghubungkan guru, kelas, dan tahun ajaran.
- `qr_token` dan `absensi` menunjuk ke sesi presensi.
- `absensi` juga menunjuk siswa.
- `orang_tua_siswa` menghubungkan profil orang tua dengan profil siswa.
- `izin` menunjuk siswa dan, bila ada, pengguna yang menyetujui.
- `notifikasi` menunjuk orang tua, siswa, dan opsional catatan absensi.
- `face_profile` menunjuk siswa.

Seluruh 21 FK live tervalidasi. Aksi penghapusan tiap relasi tercatat di [relationships.sql](./relationships.sql); misalnya, riwayat presensi mencegah penghapusan siswa langsung (`RESTRICT`), sementara token QR ikut terhapus saat sesinya dihapus (`CASCADE`).

## Role dan status

Role akun adalah `admin`, `guru`, `orang_tua`, dan `siswa`. Nilai ini divalidasi constraint database.

- Status presensi: `hadir`, `terlambat`, `izin`, `sakit`, `alpa`.
- Metode presensi: `qr`, `face`, `manual`.
- Status sesi: `draft`, `aktif`, `selesai`, `dibatalkan`.
- Jenis permohonan izin: `izin`, `sakit`; statusnya `pending`, `disetujui`, `ditolak`.
- Status enrollment wajah: `belum_enrollment`, `pending`, `aktif`, `perlu_enrollment_ulang`, `dinonaktifkan`.
- Status pengiriman notifikasi: `pending`, `terkirim`, `gagal`.
- Jenis kelamin guru/siswa: `laki_laki`, `perempuan`; hubungan orang tua-siswa: `ayah`, `ibu`, `wali`.

Literal role Laravel berbeda: `admin`, `teacher`, `parent`, `student` pada `team_members.school_role`. Tidak ada mapping otomatis antara kedua skema.

## Alur kerja

### Presensi dan QR

Guru membuat sesi untuk kelas dan tahun ajaran. Sesi menyimpan tanggal, waktu mulai, waktu selesai yang boleh kosong, status, dan metode. Siswa mendapatkan maksimal satu catatan untuk setiap sesi. Token QR disimpan dalam bentuk hash, punya masa berlaku, dan dapat dicabut melalui `revoked_at`.

Constraint database menolak waktu selesai sesi yang lebih awal dari waktu mulai. Constraint ini mengizinkan `waktu_selesai` bernilai NULL, misalnya saat sesi belum ditutup. Database menjamin keunikan catatan presensi per siswa-sesi, sedangkan aplikasi tetap perlu memastikan pemanggilan berulang tidak membuat hasil yang membingungkan.

### Permohonan izin

Izin berisi siswa, rentang tanggal, jenis (`izin`/`sakit`), alasan, dan status. `tanggal_selesai` tidak boleh sebelum `tanggal_mulai`. Pengguna yang menyetujui disimpan sebagai FK opsional; jika akun penyetuju dihapus, permohonan tetap ada dan FK dikosongkan.

### Notifikasi orang tua

Notifikasi dihubungkan dengan penerima orang tua, siswa, dan opsional presensi. Hapus catatan presensi tidak menghapus notifikasi; `absensi_id` dikosongkan. Aplikasi harus memastikan orang tua hanya mengakses siswa yang benar-benar terhubung di `orang_tua_siswa`.

### Profil wajah

Satu siswa memiliki paling banyak satu baris `face_profile`. Status enrollment memiliki nilai yang dibatasi. `storage_path` hanya menunjukkan lokasi/path, bukan bukti bahwa penyimpanan objek sudah diberi akses privat; pastikan file biometrik tidak dapat diakses publik dan tidak dikirim ke klien yang tidak berwenang.

## Constraint dan index penting

- Email akun, NIS, NISN bila diisi, NIP bila diisi, token hash QR, dan nama tahun ajaran unik.
- Satu presensi per pasangan sesi-siswa; satu penempatan per pasangan siswa-tahun ajaran.
- Satu profil wajah per siswa dan satu relasi per pasangan orang tua-siswa.
- Check constraint membatasi role, status, metode, jenis izin, status enrollment, status notifikasi, jenis kelamin, dan jenis hubungan ke nilai yang tercantum di atas.
- Rentang tanggal tahun ajaran dan izin divalidasi; waktu selesai sesi tidak boleh mendahului waktu mulai.
- 21 FK mempertahankan integritas referensial; seluruh 60 constraint saat audit berstatus tervalidasi.
- Index khusus mendukung pencarian presensi per sesi/siswa, sesi per kelas/tanggal atau guru/tahun, penempatan roster, rentang izin, penerima notifikasi, dan token per sesi.

Supabase advisor menandai sejumlah index sebagai belum digunakan. Statistik tersebut bergantung pada workload serta periode sejak statistik direset; jangan menghapus index hanya dari satu hasil advisor.

## Keamanan dan RLS

RLS aktif pada seluruh 14 tabel `public`, tetapi tidak ada policy dan tidak ada tabel yang memakai `FORCE ROW LEVEL SECURITY`. Supabase advisor juga melaporkan 14 temuan INFO `RLS Enabled No Policy`.

Koneksi Laravel saat ini memakai role `postgres`, pemilik seluruh tabel, dengan `BYPASSRLS=true`; role tersebut memiliki hak penuh pada 14 tabel. Artinya RLS **tidak** menjadi pembatas baris untuk query Laravel. Aplikasi wajib melakukan autentikasi dan otorisasi server-side dengan benar. Hindari kredensial role pemilik untuk request rutin dan ganti dengan role aplikasi berhak minimum setelah rencana akses disetujui.

`anon` dan `authenticated` saat ini tidak memiliki privilege tabel. `service_role` tidak memiliki SELECT/INSERT/UPDATE/DELETE pada tabel yang ada, tetapi memiliki TRUNCATE, REFERENCES, TRIGGER, dan MAINTAIN; role itu juga `BYPASSRLS` dan tidak dapat login langsung. Default ACL untuk objek baru yang dibuat `supabase_admin` memberi hak lebih luas kepada role API. Rinciannya dan rekomendasi ada di [rls_policies.sql](./rls_policies.sql).

Karena login aplikasi memakai Fortify/session, bukan Supabase Auth, `auth.uid()` tidak otomatis mewakili pengguna Laravel. Tidak ada policy yang ditambahkan. Jangan memberi policy terbuka atau menonaktifkan RLS.

## Cara Laravel mengakses database

Laravel terhubung langsung ke PostgreSQL Supabase memakai PDO `pgsql` dari sisi server. Nilai koneksi disimpan di `.env`, tidak di bundle browser. Kode repository menggunakan Eloquent/Query Builder dan Fortify; tidak ditemukan Supabase Auth atau client database Supabase di frontend.

Namun model dan migrations Laravel mengharapkan tabel seperti `users`, `students`, `school_classes`, `attendance_sessions`, dan `schedules` dengan skema berbeda. Semua itu tidak ada di schema `public` live. Tabel `public.migrations` Laravel juga belum ada, sedangkan migration history Supabase berisi dua migration HADIR. Karena itu aplikasi belum terbukti kompatibel untuk fitur database; jangan menjalankan migrasi Laravel ke database ini sebelum keputusan arsitektur dibuat.

## Fixture development

Tidak ada data contoh dalam [seed_development.sql](./seed_development.sql). Jangan masukkan data siswa/guru/orang tua atau presensi palsu ke production. Seeder Laravel yang ada menargetkan skema lain dan tidak boleh dijalankan terhadap database Supabase ini.
