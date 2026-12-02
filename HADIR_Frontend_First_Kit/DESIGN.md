# DESIGN — HADIR

Dokumen ini menjadi pedoman implementasi UI. **File/frame Figma yang terhubung adalah sumber kebenaran visual utama.** Dokumen ini tidak menggantikan keputusan desain yang sudah dibuat di Figma.

## 1. Arah desain

- Produk: sistem presensi sekolah yang terasa profesional, jelas, tepercaya, dan mudah dipahami.
- Pendekatan: mobile-first, sederhana, konsisten, dan tidak terlalu padat.
- Bahasa antarmuka: Bahasa Indonesia.
- Target pengguna: admin sekolah, guru, siswa, dan orang tua dengan tingkat kenyamanan teknologi yang beragam.

## 2. Aturan membaca Figma

Sebelum membuat komponen atau halaman:

1. Buka file Figma yang telah dihubungkan melalui MCP.
2. Cari frame dan flow yang sesuai dengan halaman yang sedang dibuat.
3. Periksa ukuran frame, layout, spacing, warna, typography, komponen, variant, icon, dan asset.
4. Gunakan komponen/asset yang sudah tersedia jika sesuai.
5. Jika desain belum tersedia, buat implementasi sementara yang konsisten dengan sistem visual yang ada dan tandai asumsi tersebut dalam ringkasan kerja.

Jangan mengarang nilai warna, font, logo, ilustrasi, atau komponen yang sebenarnya sudah tersedia di Figma. Jangan mengubah arah visual hanya karena preferensi pribadi agent.

## 3. Layout dan responsivitas

- Dahulukan pengalaman mobile.
- Pada mobile, navigasi harus ringkas dan mudah dijangkau; jangan memaksakan sidebar desktop.
- Pada desktop, gunakan ruang tambahan untuk tabel, sidebar, dan panel ringkasan tanpa membuat konten terlalu melebar.
- Tabel desktop perlu memiliki alternatif mobile yang tetap mudah dibaca, misalnya daftar/card per item.
- Hindari horizontal overflow pada halaman dan form.
- Gunakan breakpoint yang sudah tersedia pada konfigurasi proyek; jangan menambahkan sistem breakpoint baru tanpa alasan.

## 4. Komponen dasar

Bangun dan gunakan komponen bersama jika pola berulang:

- Button: primary, secondary, outline, destructive, disabled, loading.
- Form field: label, input, helper text, validation/error.
- Select/dropdown dan search field.
- Badge status presensi.
- Card ringkasan dashboard.
- Table/list pengguna dan kelas.
- Modal/drawer untuk tambah/edit jika sesuai dengan Figma.
- Toast/inline feedback.
- Empty state, skeleton/loading state, dan error state.
- Navigation: desktop sidebar/topbar dan mobile navigation sesuai Figma.

Jangan membuat variasi komponen yang berbeda hanya untuk satu halaman jika dapat menggunakan komponen yang sama dengan props/variant.

## 5. Status presensi

Gunakan label yang konsisten:

- `Hadir`
- `Izin`
- `Alpa`

Keterlambatan ditampilkan sebagai penanda tambahan, misalnya badge `Terlambat` atau informasi menit, tanpa mengubah istilah status utama kecuali spesifikasi produk diubah.

Warna status harus mengikuti token Figma. Jangan memilih warna baru secara acak.

## 6. Form dan interaksi

- Setiap input harus memiliki label yang jelas.
- Tampilkan validasi dekat dengan field terkait.
- Berikan feedback untuk aksi berhasil/gagal.
- Aksi berisiko seperti menghapus pengguna perlu konfirmasi.
- Tombol harus benar-benar melakukan interaksi UI yang dijanjikan; hindari tombol dekoratif tanpa fungsi.
- Jangan meminta izin kamera/notifikasi saat halaman dimuat. Minta hanya setelah pengguna memulai fitur yang membutuhkannya.

## 7. Data dan state UI

Setiap halaman penting setidaknya mempertimbangkan:

- Default/normal.
- Loading atau skeleton.
- Empty state.
- Error state.
- Success/feedback state.
- Disabled state ketika aksi belum dapat dilakukan.

Mock data harus terlihat realistis tetapi jelas merupakan data demo. Hindari nama, nomor induk, atau informasi pribadi nyata.

## 8. Aksesibilitas dan kualitas

- Pastikan kontras teks dan latar cukup.
- Gunakan ukuran teks yang nyaman dibaca.
- Jangan mengandalkan warna saja untuk membedakan status; sertakan label.
- Semua kontrol harus bisa dikenali dengan label yang sesuai.
- Berikan focus state yang terlihat untuk interaksi keyboard.
- Gunakan icon yang konsisten dan jangan mengganti icon dengan emoji kecuali memang bagian dari desain.

## 9. Batas implementasi tahap frontend

- Implementasikan tampilan dan interaksi frontend menggunakan mock data.
- Jangan menaruh kredensial atau secret di browser.
- Jangan membuat koneksi langsung browser-ke-Supabase.
- Jangan mengimplementasikan logika autentikasi atau otorisasi palsu.
- Jangan membuat QR/token seolah valid di server. Untuk prototype, tampilkan state demo yang diberi label.
- Jangan membuat simulasi Face Verification yang mengklaim mengenali identitas seseorang.
