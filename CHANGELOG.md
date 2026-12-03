# HADIR — Development Changelog

> File ini adalah checkpoint pemulihan pekerjaan lintas sesi/agent. Perbarui setelah setiap milestone, bukan hanya saat rilis.

## Current Status

- **Last updated:** 2026-12-03 09:21 WIB
- **Current milestone:** MILESTONE 2 — Import Massal Siswa dan Manajemen Akun (DONE)
- **Overall status:** Sistem import massal CSV/XLSX (upload, preview, validasi duplikasi, konfirmasi transaksional, pembuatan akun `User` + `Membership` + `Student` dengan `must_change_password`, unduh template & laporan error, dan UI di Workspace Admin) selesai dan teruji. Siap lanjut ke Milestone 3.
- **Current owner:** Antigravity (Lead Full-Stack Engineer / Architect / QA)
- **Backend integration:** Laravel runtime aktif pada SQLite lokal (`Asia/Jakarta`); akses MCP Supabase dan Figma tidak tersedia pada sesi ini.

## Progress Summary

| Milestone                                   | Status  | Catatan                                                                                                                            |
| ------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| M0. Audit dan stabilisasi fondasi           | DONE    | Audit penuh selesai; bug `students.ends_at`, `WorkspaceController` return type, case-insensitive email login, dan test diperbaiki  |
| M1. Autentikasi dan otorisasi               | DONE    | Validasi portal `student`/`parent`/`teacher`, role-based redirect, `ParentHomeController`, proteksi route, 15 test baru lulus      |
| M2. Import massal siswa & manajemen akun    | DONE    | Parser CSV/XLSX native, preview & validasi, konfirmasi transaksional savepoint, template & laporan error CSV, 7 test baru lulus    |
| M3. Manajemen kelas dan jadwal              | NEXT    | Tahun ajaran, mata pelajaran, guru pengampu, jadwal terstruktur, validasi bentrok                                                  |
| M4. Penyempurnaan presensi                  | PENDING | Pemisahan `arrival`/`departure`, aturan alpa saat sesi ditutup, rotasi token, koreksi/riwayat                                      |
| M5. Portal Siswa dan Orang Tua              | PENDING | Relasi `parent_students`, Student Portal lengkap, Parent Portal + pemilih anak                                                     |
| M6. Banding dan reset password              | PENDING | Pengajuan/review banding presensi, workflow permintaan reset password siswa oleh Guru -> Admin                                     |
| M7. Rapot kehadiran                         | PENDING | Kalkulasi statistik, catatan Guru, preview, penerbitan, versi/audit, akses Siswa/Orang Tua                                        |
| M8. Push notification lengkap               | PENDING | Pengiriman notifikasi presensi/banding/rapot ke Orang Tua terkait & reset password ke Admin                                        |
| M9. AI Summary dan NL2SQL                   | PENDING | Pertahankan AI Summary; tambah NL2SQL read-only allowlist & scope; AI-assisted import mapping                                      |
| M10. Final integration dan QA               | PENDING | Pengujian end-to-end seluruh role, PWA, responsive UI, dan regresi                                                                 |

## Latest Checkpoint

### Date/time (WIB)

2026-12-03 09:21 WIB — Milestone 2 (Import Massal Siswa dan Manajemen Akun)

### Completed features & fixes

- Menambahkan migration `student_import_batches` dan `student_import_rows` (dengan RLS pada `pgsql`) serta model `StudentImportBatch` dan `StudentImportRow`.
- Menambahkan `StudentSpreadsheetService` untuk parsing CSV/XLSX native (ZipArchive + SimpleXML dengan `LIBXML_NONET`) dan pembuatan template `.csv` / `.xlsx` tanpa dependency tambahan.
- Menambahkan `StudentImportService` untuk preview validasi (header wajib `NIS`/`Nama`/`Kelas`, duplikasi dalam file & database, kelas tidak ditemukan/tidak aktif, format NIS, username/email unik), konfirmasi transaksional (`lockForUpdate` idempoten + savepoint per baris), pembuatan `User` (`must_change_password = true`, password awal NIS ter-hash), `Membership` (`SchoolRole::Student`), `Student`, penghapusan file sementara, dan ekspor laporan error CSV.
- Menambahkan `StudentImportController` & 5 route Admin-only di `routes/web.php`.
- Mengintegrasikan `StudentImportPanel` pada tab `Siswa` di `resources/js/pages/hadir/workspace.tsx`.
- Menambahkan 7 test komprehensif (mencakup seluruh 18 skenario wajib) di `tests/Feature/HadirStudentImportTest.php`.

### Changed files

- `database/migrations/2026_12_03_091600_create_student_import_batches_table.php` (baru)
- `database/migrations/2026_12_03_091601_create_student_import_rows_table.php` (baru)
- `app/Models/StudentImportBatch.php` (baru)
- `app/Models/StudentImportRow.php` (baru)
- `app/Services/Hadir/StudentSpreadsheetService.php` (baru)
- `app/Services/Hadir/StudentImportService.php` (baru)
- `app/Http/Controllers/Hadir/StudentImportController.php` (baru)
- `routes/web.php`
- `resources/js/components/hadir/student-import-panel.tsx` (baru)
- `resources/js/pages/hadir/workspace.tsx`
- `tests/Feature/HadirStudentImportTest.php` (baru)
- `CHANGELOG.md`

### Verification

- `php vendor/bin/pint --dirty --format agent`: PASSED
- `php vendor/bin/pest`: 119 tests (117 passed, 2 skipped, 0 failed, 482 assertions)
- `npm run types:check`: PASSED
- `npm run build`: PASSED
- `npx vp check --fix resources/js/components/hadir/student-import-panel.tsx resources/js/pages/hadir/workspace.tsx`: PASSED

---

### Milestone 1 Checkpoint (2026-12-03 09:11 WIB)

### Completed features & fixes

- Menambahkan `User::resolveSchoolRole()` dan `User::resolveSchoolTeam()` pada `app/Models/User.php` serta memperbaiki `RedirectsToCurrentTeam` untuk fallback ke sekolah yang diikuti.
- Menambahkan validasi konteks portal `audience` (`student`, `parent`, `teacher`, `general`) di `FortifyServiceProvider::authenticateUsing()` setelah verifikasi password agar peran selalu ditentukan backend dan mencegah login lintas portal.
- Mengarahkan `LoginResponse` dan `InitialPasswordController` berdasarkan role aktual backend: `Student` -> `hadir.student.home`, `Parent` -> `hadir.parent.home`, `Admin`/`Teacher` -> `hadir.workspace`.
- Menambahkan `ParentHomeController` (`GET /hadir/parent`), halaman `resources/js/pages/hadir/parent-home.tsx`, serta penegakan `403` pada `StudentHomeController` untuk non-siswa.
- Menambahkan hidden input `audience` pada `resources/js/pages/auth/login.tsx` tanpa menimpa perubahan desain lokal pengguna.
- Menambahkan 15 regression test di `tests/Feature/Auth/PortalAuthenticationTest.php`.

### Changed files

- `app/Models/User.php`
- `app/Http/Responses/Concerns/RedirectsToCurrentTeam.php`
- `app/Providers/FortifyServiceProvider.php`
- `app/Http/Responses/LoginResponse.php`
- `app/Http/Controllers/Auth/InitialPasswordController.php`
- `app/Http/Controllers/Hadir/StudentHomeController.php`
- `app/Http/Controllers/Hadir/ParentHomeController.php` (baru)
- `resources/js/pages/hadir/parent-home.tsx` (baru)
- `resources/js/pages/auth/login.tsx` (hanya menambah hidden input `audience`)
- `routes/web.php`
- `tests/Feature/Auth/PortalAuthenticationTest.php` (baru)
- `CHANGELOG.md`

### Verification

- `php vendor/bin/pint --dirty --format agent`: PASSED
- `php vendor/bin/pest`: 112 tests (110 passed, 2 skipped, 0 failed, 424 assertions)
- `npm run types:check`: PASSED
- `npm run build`: PASSED
- `npx vp check resources/js/pages/hadir/parent-home.tsx`: PASSED

---

### Milestone 0 Checkpoint (2026-12-03 08:55 WIB)

### Completed features & fixes

- Audit menyeluruh terhadap repository, Git status (mempertahankan perubahan uncommitted user pada `resources/js/pages/auth/login.tsx` dan `resources/js/pages/hadir/portal-experience.tsx`), migration, model, policy, controller, service, frontend, dan test.
- Memperbaiki bug query kolom non-eksis `students.ends_at` di `app/Http/Controllers/Hadir/WorkspaceController.php` menjadi `is_active = true`.
- Memperbaiki return type `WorkspaceController::__invoke()` (`Response|SymfonyResponse`) agar `Inertia::location(...)` tidak memicu `TypeError`.
- Memperbaiki `Fortify::authenticateUsing()` di `app/Providers/FortifyServiceProvider.php` agar pencarian `email` bersifat case-insensitive (`mb_strtolower`) dan menolak identifier kosong.
- Memperbaiki payload field `identifier` pada `tests/Feature/Settings/ProfileUpdateTest.php` dan menambah regression test `WorkspaceController` pada `tests/Feature/HadirAttendanceTest.php`.

### Changed files

- `app/Http/Controllers/Hadir/WorkspaceController.php`
- `app/Providers/FortifyServiceProvider.php`
- `tests/Feature/Settings/ProfileUpdateTest.php`
- `tests/Feature/HadirAttendanceTest.php`
- `CHANGELOG.md`

### Verification

- `php vendor/bin/pint --dirty --format agent`: PASSED
- `php vendor/bin/pest`: 97 tests (95 passed, 2 skipped, 0 failed, 356 assertions)
- `npm run types:check`: PASSED (`tsc --noEmit`)
- `npm run build`: PASSED (`vp build`)
- `npm run check`: 9 formatting issues pada file dokumentasi/PWA lama (tidak disentuh pada Milestone 0)
- `php vendor/bin/phpstan analyse --memory-limit=512M`: 74 pre-existing static analysis errors (terutama PHPDoc generics pada model & `AttendanceSession` casts) dicatat sebagai technical debt audit.

### Blockers & limitations

- Akses MCP Supabase dan Figma tidak tersedia pada sesi ini; kondisi schema remote Supabase belum dapat diverifikasi langsung.
- Perubahan uncommitted user pada `resources/js/pages/auth/login.tsx` dan `resources/js/pages/hadir/portal-experience.tsx` dibiarkan utuh sesuai instruksi.

---

### Previous Checkpoint (2026-12-03 — Login & initial student accounts)

- Restored a responsive two-panel HADIR login page based on `Login Page Desktop.png`; removed the prefilled sample student ID/password and replaced the Laravel starter welcome page.
- Login accepts active student NIS and existing staff email; newly provisioned students must change their temporary password on first login.
- Disabled public registration and removed visible mock records/services from the portal.
- Provisioned the 29 students from the supplied roster into the local Laravel SQLite database, with temporary passwords held in an ignored private onboarding CSV.
- Confirmed `.env.example` contains blank Gemini/Groq API key variables and model/provider settings; no API secrets were added.
- Confirmed Supabase MCP can reach the active HADIR project. The Supabase student/user tables are still empty; the Laravel runtime remains on SQLite.

### Changed files

- Frontend: `resources/js/app.tsx`, `resources/js/pages/auth/login.tsx`, `resources/js/pages/auth/register.tsx`, `resources/js/pages/auth/initial-password.tsx`, `resources/js/pages/welcome.tsx`, `resources/js/pages/hadir/demo.tsx`, `resources/js/pages/hadir/portal-experience.tsx`, `resources/js/pages/hadir/student-home.tsx`; removed `resources/js/mocks/hadir-demo.ts` and `resources/js/services/hadir-demo-service.ts`.
- Auth/data: `.env.example`, `app/Http/Responses/LoginResponse.php`, `app/Providers/FortifyServiceProvider.php`, `app/Models/User.php`, `app/Models/Student.php`, `app/Http/Controllers/Auth/InitialPasswordController.php`, `app/Http/Controllers/Hadir/StudentHomeController.php`, `app/Http/Middleware/RequireInitialPasswordChange.php`, `app/Http/Requests/UpdateInitialPasswordRequest.php`, `bootstrap/app.php`, `config/fortify.php`, `routes/web.php`, `database/seeders/DatabaseSeeder.php`, `database/seeders/InitialStudentAccountsSeeder.php`, two migrations, and student/class factories.
- Verification/docs: `tests/Feature/Auth/AuthenticationTest.php`, `tests/Feature/Auth/RegistrationTest.php`, `tests/Feature/Auth/StudentNisLoginTest.php`, and `CHANGELOG.md`. Preserved `HADIR_Frontend_First_Kit/PRD.md` and the supplied design image.

### Current progress

- Requested responsive login and local student account provisioning are complete. No student names, NIS values, or temporary passwords are recorded in this changelog.

### Verification

- Local Laravel SQLite aggregate: 29 users, 29 students, one class, one team, and 29 users requiring first-login password change; gender totals match the supplied roster.
- Auth feature tests: 18 passed, 62 assertions. Includes NIS login, forced password change, and disabled public registration.
- `vendor/bin/pint --dirty --format agent` passed.
- `npm run types:check`, targeted `npx vp check` on eight frontend files, and `npm run build` passed. Build retains the existing optional `fontaine` notice.
- Supabase project status is `ACTIVE_HEALTHY`; read-only counts for `public.siswa` and `public.pengguna` are zero. `database.default` is `sqlite`.
- `git diff --check` reports only trailing whitespace in the user's pre-existing `HADIR_Frontend_First_Kit/PRD.md` change; that file remains untouched.

### Blockers

- The Laravel app is not connected to Supabase, and its SQLite schema differs from Supabase's existing Indonesian schema. No remote data/schema was changed.
- Gemini/Groq keys remain blank in `.env.example`; set real keys only in the local `.env` before using the AI summary feature.
- Figma MCP design context remains unavailable due to the Starter plan tool-call limit. Responsive layout was verified by code checks/build, not a live viewport capture.
- Parent accounts were not included in the supplied student roster; student temporary credentials do not create parent access.

### Next actions

1. Distribute each temporary password privately, then have students change it at first sign-in.
2. Add provider keys to local `.env` if AI summaries should be used.
3. If the app should use Supabase, align the Laravel models/schema and runtime connection in a separate, explicit integration milestone.

### Resume prompt

Baca `CHANGELOG.md` dan `HADIR_Frontend_First_Kit/PRD.md`. Lanjutkan dari blocker yang masih relevan tanpa mengulang fitur selesai. Pertahankan akun dan sandi sementara secara privat; jangan salin data murid atau kredensial ke chat/log. Jangan mengubah Supabase sampai ada milestone integrasi skema yang jelas.

---

## Checkpoint History

### 2026-12-02 — Login and student-account audit

- Completed features: confirmed Supabase MCP access to the HADIR project and inspected the public schema without reading student rows; verified the existing `.env.example` already contains blank Gemini/Groq key placeholders and model variables.
- Changed files: `CHANGELOG.md` only for this audit checkpoint. Preserved the user's PRD change and `Login Page Desktop.png` asset.
- Current progress: frontend cleanup and responsive login restoration are next.
- Verification: Supabase project status is `ACTIVE_HEALTHY`; listed public tables report zero rows; all listed public tables have RLS enabled.
- Blockers: Supabase's account schema needs email/password hash, but the supplied class roster contains NIS/name/gender only. No credentials were invented and no database rows were written.
- Next actions: remove visible demo records from the portal and route staff to the existing workspace; await the account login policy before provisioning student accounts.
- Resume prompt: Read this checkpoint and continue removing frontend demo data only. Do not seed student records or change authentication until the account identifier/password policy is settled.

### 2026-12-02 — Frontend portal milestones

- Completed features: role-specific portal/login preview and navigation; Admin CRUD reuse/import CSV preview; Teacher attendance/QR/AI preview; Student and Parent portal panels; signup UI removed.
- Changed files: `resources/js/pages/hadir/demo.tsx`, `resources/js/pages/hadir/portal-experience.tsx`, `resources/js/pages/auth/login.tsx`, `resources/js/pages/auth/register.tsx`, `resources/js/pages/welcome.tsx`, `CHANGELOG.md`.
- Current progress: Milestones 0–6 complete; frontend P0 UI is implemented with mock boundaries labeled.
- Verification: type-check, targeted lint, and build passed; full check has formatting-only failures in untouched instruction/assets files; browser logs show no runtime errors.
- Blockers: Figma MCP Starter tool-call limit and unavailable viewport screenshot capture; user’s existing PRD change preserved.
- Next actions: compare against Figma when access returns; backend integration for remaining API gaps is separate work.
- Resume prompt: Read `CHANGELOG.md` and the frontend kit PRD. Continue with Figma comparison when MCP access is available; do not alter backend/auth/database or claim mock features as production-backed.

### 2026-12-02 — Repository and Figma audit

- Completed features: stack/path audit; current Admin/Guru/scan functionality inventory; PRD/DESIGN contract review.
- Changed files: `CHANGELOG.md` only. Existing user edit in `HADIR_Frontend_First_Kit/PRD.md` preserved.
- Current progress: Milestone 0 done; Milestone 1 in progress.
- Verification: no implementation checks yet.
- Blockers: Figma MCP Starter tool-call limit; rely on repo conventions and DESIGN.md.
- Next actions: implement portal flow, then role workspaces.
- Resume prompt: Read `CHANGELOG.md` and `HADIR_Frontend_First_Kit/PRD.md`; continue Milestone 1 in the existing React/Inertia demo page, keep work frontend-only, and do not touch auth/backend/database files.
