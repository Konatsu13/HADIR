# HADIR — Development Changelog

> File ini adalah checkpoint pemulihan pekerjaan lintas sesi/agent. Perbarui setelah setiap milestone, bukan hanya saat rilis.

## Current Status

- **Last updated:** 2026-12-03 (WIB)
- **Current milestone:** Responsive login, NIS authentication, and initial student accounts
- **Overall status:** Login/account milestone implemented and verified; Supabase runtime alignment remains pending
- **Current owner:** Codex
- **Backend integration:** Laravel authentication uses local SQLite; Supabase MCP access is active but the Laravel app is not connected to it
- **Figma access:** MCP menolak `get_design_context` karena batas penggunaan akun Starter

## Progress Summary

| Milestone                     | Status | Catatan                                                                                                                   |
| ----------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| 0. Repository and Figma audit | DONE   | Laravel 13 + React/TypeScript + Inertia v3 + Tailwind v4 + Vite Plus; existing demo/workspace/scan and API routes audited |
| 1. Portal and auth UI         | DONE   | Responsive portal selector; NIS/email sign-in; public registration disabled; no prefilled sample credentials              |
| 2. Admin Workspace            | DONE   | Existing API-backed user/class CRUD and attendance tools; CSV import remains preview-only                                  |
| 3. Teacher Workspace          | DONE   | Existing API-backed QR attendance, monitoring, reports, and AI summary; provider keys are required                         |
| 4. Student Portal             | PARTIAL| NIS login and real student profile; attendance/schedule views need corresponding records                                  |
| 5. Parent Portal              | PARTIAL| Portal selector is present; parent accounts and child data are not provisioned                                            |
| 6. Quality pass               | DONE   | Type-check, targeted lint, build passed; responsive layouts reviewed in code; no JS exceptions in recent browser logs     |

## Latest Checkpoint

### Date/time (WIB)

2026-12-03 — WIB

### Completed features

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
