# PRD — HADIR

**Status:** Draft kerja — dapat diperbarui setelah validasi dengan guru/pengguna sekolah.

## 1. Ringkasan produk

HADIR adalah aplikasi presensi sekolah berbasis web/PWA yang membantu sekolah mencatat kehadiran siswa, membantu guru memantau kelas, dan memberi orang tua akses terhadap informasi kehadiran anak.

HADIR dirancang agar proses presensi, rekap, dan pemantauan tidak lagi bergantung pada pencatatan manual yang terpisah-pisah.

## 2. Masalah yang ingin diselesaikan

- Pencatatan kehadiran manual membutuhkan waktu dan berpotensi menimbulkan kesalahan.
- Orang tua tidak selalu memperoleh informasi kehadiran anak secara cepat.
- Guru dan admin membutuhkan rekap kehadiran yang mudah dibaca dan ditinjau.
- Data kehadiran mingguan/bulanan perlu tersedia dalam satu sistem.

## 3. Tujuan produk

1. Menyediakan alur presensi digital yang sederhana untuk siswa dan guru.
2. Memudahkan guru memantau serta mengelola kehadiran kelas.
3. Menyediakan riwayat dan rekap kehadiran yang dapat diakses sesuai peran.
4. Membantu orang tua memantau kehadiran anak.
5. Menyiapkan fondasi yang dapat dikembangkan untuk QR, notifikasi, verifikasi wajah, dan fitur AI.

## 4. Pengguna dan peran

### Admin

Mengelola data dasar aplikasi, pengguna, kelas, relasi siswa-orang tua, serta melihat ringkasan presensi sekolah.

### Guru

Melihat kelas yang menjadi tanggung jawabnya, membuat/membuka sesi presensi, memantau kehadiran, dan meninjau pengajuan izin.

### Siswa

Melihat status presensi, melakukan presensi melalui metode yang diaktifkan sekolah, dan melihat riwayat kehadirannya.

### Orang tua

Melihat informasi kehadiran siswa yang terhubung dengannya, riwayat, dan notifikasi yang tersedia.

**Aturan akses:** peran pengguna ditetapkan oleh sistem/admin atau proses undangan yang tervalidasi. Pengguna tidak boleh menaikkan hak aksesnya sendiri melalui form registrasi.

## 5. Ruang lingkup dan prioritas fitur

### Tahap 1 — Frontend awal (target pengerjaan pertama)

Tahap ini berfokus pada UI yang dapat didemokan. Seluruh data boleh berupa mock data.

- Halaman login.
- Halaman registrasi/aktivasi akun sebagai UI saja; mekanisme pembuatan akun ditentukan backend.
- Dashboard admin.
- Manajemen pengguna: daftar, pencarian, filter, tambah, edit, dan detail sederhana.
- Manajemen kelas dasar: daftar, tambah, edit, dan detail sederhana.
- Navigasi, notifikasi UI, loading, empty state, error state, dan responsive layout.

### Tahap 2 — Alur presensi inti

- Dashboard guru dan siswa.
- Pembuatan sesi presensi oleh guru.
- Tampilan QR presensi yang dibuat server dan memiliki masa berlaku.
- Alur scan/validasi presensi siswa.
- Daftar kehadiran per kelas dan per sesi.
- Pencegahan presensi ganda.
- Pencatatan status hadir, izin, dan alpa; keterlambatan dicatat sebagai atribut/waktu keterlambatan.

### Tahap 3 — Orang tua dan pelaporan

- Dashboard orang tua dan pemilihan anak jika akun memiliki lebih dari satu anak.
- Riwayat kehadiran siswa.
- Pengajuan izin dan proses peninjauan guru.
- Rekap mingguan dan bulanan.
- Notifikasi kepada orang tua ketika ada perubahan/pencatatan kehadiran yang relevan.

### Tahap 4 — Pengembangan lanjutan

- Face Verification berbasis Deep Learning sebagai metode opsional sesuai kebijakan sekolah.
- AI untuk membantu guru memahami rekap atau mengajukan pertanyaan terhadap data yang telah diizinkan.
- Analitik dan fitur lanjutan lain setelah kebutuhan serta keamanan dasarnya tervalidasi.

Fitur tahap 4 **bukan syarat** agar MVP presensi dapat digunakan atau didemokan.

## 6. Alur pengguna utama

### Admin

1. Admin login.
2. Admin melihat ringkasan pada dashboard.
3. Admin membuka menu pengguna atau kelas.
4. Admin mencari/filter data.
5. Admin menambah atau mengubah data.
6. Sistem menampilkan hasil atau pesan validasi.

### Guru

1. Guru login dan memilih kelas yang diajar.
2. Guru membuka sesi presensi.
3. Sistem menyediakan QR/token presensi untuk sesi tersebut.
4. Guru memantau daftar siswa yang sudah dan belum tercatat.
5. Guru meninjau izin atau melakukan koreksi sesuai hak akses dan audit log.

### Siswa

1. Siswa login.
2. Siswa membuka presensi yang sedang aktif.
3. Siswa mengikuti metode presensi yang diaktifkan sekolah.
4. Sistem menampilkan hasil presensi dan waktu pencatatan.
5. Siswa melihat riwayatnya.

### Orang tua

1. Orang tua login.
2. Orang tua melihat anak yang terhubung ke akunnya.
3. Orang tua melihat status presensi dan riwayat.
4. Orang tua menerima notifikasi sesuai preferensi dan izin perangkat.

## 7. Aturan bisnis inti

- Satu siswa tidak boleh memiliki lebih dari satu catatan presensi untuk kombinasi sesi/tanggal yang sama, kecuali sekolah memang mendefinisikan sesi terpisah.
- Status presensi utama: `Hadir`, `Izin`, dan `Alpa`.
- Keterlambatan sebaiknya dicatat sebagai waktu check-in dan/atau `late_minutes`, bukan otomatis menjadi status baru yang berbeda dari status utama.
- QR tidak boleh berisi data pribadi siswa. QR hanya membawa token acak/identifier yang divalidasi oleh server.
- Token QR harus memiliki masa berlaku dan tidak boleh dapat digunakan berulang untuk membuat presensi ganda.
- Perubahan presensi manual harus dibatasi berdasarkan peran dan idealnya tercatat dalam audit log.
- Orang tua hanya boleh melihat siswa yang secara eksplisit terhubung ke akunnya.
- Pengguna hanya melihat data yang sesuai dengan sekolah, kelas, dan relasi aksesnya.

## 8. Non-functional requirements

- Mobile-first dan nyaman digunakan pada layar kecil.
- Navigasi dan form mudah dipahami oleh pengguna non-teknis.
- Memiliki loading, empty, success, dan error state yang jelas.
- Teks dan kontras dapat dibaca; kontrol interaktif memiliki label yang jelas.
- Tanggal/waktu ditampilkan menggunakan zona waktu Asia/Jakarta.
- Tampilan tidak boleh mengungkap data siswa ke pengguna yang tidak berwenang.
- PWA tidak boleh meminta izin notifikasi atau kamera secara otomatis saat halaman pertama dibuka.

## 9. Di luar ruang lingkup tahap pertama

- Implementasi algoritma Face Recognition/Face Verification.
- Penyimpanan atau pemrosesan template biometrik.
- AI/NL2SQL yang mengeksekusi query database.
- Pengiriman push notification produksi.
- Payment, billing, dan fitur komersial.
- Integrasi perangkat keras khusus.

## 10. Kriteria penerimaan tahap pertama

- Pengguna dapat melihat halaman login dan registrasi/aktivasi dengan layout konsisten.
- Admin dashboard memiliki struktur navigasi yang jelas dan menampilkan ringkasan berbasis mock data.
- Admin dapat mencoba alur UI daftar, pencarian, filter, tambah, edit, dan detail pengguna.
- Admin dapat mencoba alur UI pengelolaan kelas dasar.
- Semua halaman prioritas dapat digunakan pada viewport mobile dan desktop.
- Form menampilkan validasi sisi frontend yang masuk akal.
- Tidak ada secret, service-role key, atau kredensial database di frontend.
- Tidak ada klaim bahwa data berhasil disimpan ke server ketika implementasi masih menggunakan mock data.
