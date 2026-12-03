# HADIR — Panduan Screen Recording Demo MVP

Dokumen ini adalah panduan langkah demi langkah untuk merekam video demonstrasi MVP **HADIR** yang terhubung langsung ke backend Laravel dan database **Supabase PostgreSQL**.

> **Catatan Penting Sebelum Rekam Demo:**
> 1. Pastikan file `.env` sudah mengarah ke Supabase PostgreSQL (`DB_CONNECTION=pgsql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `DB_SSLMODE=require`) dan `php artisan migrate` sudah dijalankan tanpa error.
> 2. Pastikan `GROQ_API_KEY` dan `GEMINI_API_KEY` sudah diisi pada `.env` (jangan pernah menampilkan isi `.env` saat merekam layar!).
> 3. Jalankan aplikasi lokal: `composer run dev` atau `php artisan serve` + `npm run dev`.
> 4. Siapkan dua tab browser berdampingan:
>    - **Tab 1:** Aplikasi HADIR (`http://localhost:8000`)
>    - **Tab 2:** Supabase Dashboard → **Table Editor** (schema `public`)

---

## Demo 1 — Dashboard Admin

**Tujuan:** Memperlihatkan navigasi utama, ringkasan data aktual dari database, dan seluruh modul manajemen data.

1. Buka `http://localhost:8000/login` (atau pilih portal **Guru / Staff** di halaman depan `/hadir`).
2. Login menggunakan akun **Admin** sekolah.
3. Sistem mengarahkan ke `/{school_slug}/hadir` (tab **Ringkasan**).
4. Tunjukkan pada layar:
   - Header sekolah & peran aktif (`Admin`).
   - Bar navigasi modul: **Ringkasan**, **Kelas**, **Siswa**, **Akademik**, **Orang Tua**, **Pengguna**, **Banding**, **Rapor & Laporan**, **AI Assistant**.
   - 4 kartu metrik aktual dari database: **Siswa aktif**, **Guru aktif**, **Kelas aktif**, **Kehadiran (7 hari)**.
   - Panel **Sesi presensi (Datang & Pulang)** dan **Rekap 7 hari terakhir**.

---

## Demo 2 — Menambahkan Data (Create) & Verifikasi Langsung di Supabase

**Entitas aman untuk demonstrasi:** **Mata Pelajaran** (tabel `subjects`).

1. Di Workspace Admin, klik tab **Akademik**.
2. Pastikan sub-tab **Mata Pelajaran** aktif (default).
3. Klik tombol **+ Tambah Mata Pelajaran**.
4. Isi form dengan data khusus demo yang aman (tidak mengganggu data kelas/jadwal lain):
   - **Kode Mata Pelajaran:** `DEMO-901`
   - **Nama Mata Pelajaran:** `Robotika Demo`
   - **Deskripsi:** `Mata pelajaran uji coba demo MVP`
   - **Status:** `Aktif`
5. Klik **Simpan**.
6. Tunjukkan notifikasi sukses (`Mata pelajaran berhasil ditambahkan.`) dan baris baru `DEMO-901 | Robotika Demo | Aktif` langsung muncul di tabel UI.
7. Pindah ke **Tab 2 (Supabase Dashboard → Table Editor)**.
8. Buka tabel **`subjects`** dan klik **Refresh**.
9. Tunjukkan record baru dengan kolom:
   - `id` (auto-increment baru)
   - `team_id` (ID sekolah aktif)
   - `code` = `DEMO-901`
   - `name` = `Robotika Demo`
   - `is_active` = `true`
   - `created_at` (terisi timestamp terbaru)
   - `deleted_at` = `NULL`

---

## Demo 3 — Mengedit Data (Update) & Verifikasi Langsung di Supabase

1. Kembali ke **Tab 1 (HADIR Dashboard)** pada sub-tab **Mata Pelajaran**.
2. Pada baris `DEMO-901` (`Robotika Demo`), klik tombol **Edit**.
3. Ubah **Nama Mata Pelajaran** menjadi `Robotika Terapan Demo` (nilai yang mudah terlihat perubahannya).
4. Klik **Simpan**.
5. Tunjukkan nama di tabel UI langsung berubah menjadi `Robotika Terapan Demo`, lalu refresh halaman browser (`F5`) dan buka kembali tab **Akademik** untuk membuktikan data tersimpan permanen di database.
6. Pindah ke **Tab 2 (Supabase Table Editor → tabel `subjects`)** dan klik **Refresh**.
7. Tunjukkan kolom yang berubah pada baris `code = DEMO-901`:
   - `name` = `Robotika Terapan Demo`
   - `updated_at` (berubah ke timestamp terbaru)

---

## Demo 4 — Menghapus Data (Soft Delete) & Verifikasi Langsung di Supabase

> **Catatan Kejujuran Teknis:** Modul `subjects` menggunakan **soft delete** (`SoftDeletes`) agar histori jadwal atau sesi presensi yang pernah merujuk ke mata pelajaran tidak rusak. Di Supabase, record tetap ada dengan kolom `deleted_at` terisi timestamp penghapusan.

1. Kembali ke **Tab 1 (HADIR Dashboard)** pada sub-tab **Mata Pelajaran**.
2. Pada baris `DEMO-901` (`Robotika Terapan Demo`), klik tombol **Hapus**.
3. Pada dialog konfirmasi browser, klik **OK**.
4. Tunjukkan pesan sukses (`Mata pelajaran diarsipkan.`) dan baris `DEMO-901` langsung hilang dari tabel UI (tetap hilang setelah refresh `F5`).
5. Pindah ke **Tab 2 (Supabase Table Editor → tabel `subjects`)** dan klik **Refresh**.
6. Tunjukkan baris `DEMO-901` kini memiliki kolom:
   - `deleted_at` = **terisi timestamp penghapusan** (bukan `NULL` lagi), membuktikan operasi delete tersimpan nyata di PostgreSQL.

---

## Demo 5 — Fitur AI Assistant (NL2SQL Groq & Gemini)

1. Kembali ke **Tab 1 (HADIR Dashboard)** dan klik tab **AI Assistant**.
2. Tunjukkan dua pilihan provider di kanan atas: **GROQ** dan **GEMINI** (keduanya menampilkan status `Siap · <nama_model>`).
3. **Uji dengan Groq:**
   - Pilih provider **GROQ**.
   - Klik salah satu chip pertanyaan cepat atau ketik: `"Berapa jumlah siswa aktif di sekolah ini?"` (atau `"Tampilkan rekap absensi berdasarkan kelas"`).
   - Klik **Tanya GROQ**.
   - Tunjukkan jawaban AI, tabel hasil baris aktual dari database, dan buka panel **SQL & Query Plan** untuk menunjukkan query `SELECT ... WHERE team_id = ...` yang aman (read-only via Laravel Query Builder).
4. **Uji dengan Gemini:**
   - Klik pilihan provider **GEMINI**.
   - Ajukan pertanyaan lain, misalnya: `"Siapa saja siswa yang memiliki absensi Alpa?"` atau `"Berapa siswa yang hadir hari ini?"`.
   - Klik **Tanya GEMINI**.
   - Tunjukkan bahwa provider Gemini menghasilkan query plan baru, mengeksekusi query read-only ke database aktual, dan menampilkan hasil nyata (atau menyatakan jujur jika 0 baris cocok tanpa mengarang data).
5. *(Opsional)* Buka tabel **`ai_query_logs`** di Supabase Table Editor untuk memperlihatkan log audit query Groq dan Gemini tersimpan tanpa menyimpan API key.

---

## Demo 6 — Sesi Absensi QR (Datang / Pulang) & Portal Siswa/Orang Tua

1. **Guru/Admin membuat sesi:**
   - Buka tab **Kelas** (atau **Akademik → Jadwal Pelajaran**).
   - Klik **Sesi Datang** pada kelas target (misal `7A`).
   - Dialog QR muncul lengkap dengan gambar QR dan waktu kedaluwarsa token.
   - *(Tip demo desktop)* Salin URL/token QR atau buka halaman `/hadir/scan` dari jendela Incognito saat login sebagai Siswa kelas tersebut.
2. **Siswa melakukan presensi:**
   - Login sebagai Siswa di jendela Incognito → klik **Scan QR Absensi**.
   - Pindai QR (atau tempel token/URL QR pada input fallback di halaman `/hadir/scan` dan klik **Kirim**).
   - Tunjukkan status sukses (`Presensi berhasil tercatat. (Kedatangan · ...)`).
3. **Verifikasi database & dashboard:**
   - Di Supabase Table Editor, buka tabel **`attendance_sessions`**, **`attendance_records`** (kolom `status = 'hadir'`, `source = 'qr'`, `checked_in_at`), dan **`hadir_notifications`** (notifikasi tercatat untuk Siswa & Orang Tua terhubung).
   - Di Workspace Guru/Admin tab **Ringkasan**, klik **Daftar Siswa & Koreksi** pada sesi tersebut untuk melihat status siswa berubah menjadi `hadir`, lalu klik **Tutup sesi** dan tunjukkan siswa yang belum scan otomatis ditandai `alpa`.
   - *(Opsional)* Login sebagai **Orang Tua/Wali** di `/hadir/parent` untuk memperlihatkan riwayat kehadiran anak, jadwal, notifikasi, dan form **Banding** absensi.

---

## Pembersihan Data Demo Setelah Rekaman Selesai

1. Data `DEMO-901` sudah berstatus soft-deleted (`deleted_at` terisi) dan tidak muncul di UI aplikasi.
2. Jika ingin menghapus permanen baris uji coba `DEMO-901` agar tabel `subjects` benar-benar bersih setelah video selesai, jalankan penghapusan satu baris tersebut langsung di **Supabase Table Editor → tabel `subjects`** (centang baris `code = DEMO-901` → **Delete 1 row**).
3. Jika membuat sesi absensi demo (`Demo 6`), jangan hapus riwayat absensi produksi; cukup gunakan kelas uji coba atau biarkan sesi demo tertutup jika menggunakan lingkungan staging.
