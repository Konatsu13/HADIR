# HADIR Database Audit

**Audit date:** 3 December 2026  
**Live target:** Supabase PostgreSQL 17.12, project `qllgfsddweygaycuddkh`  
**Method:** read-only PostgreSQL catalog queries through Laravel's configured PDO connection, plus Supabase CLI advisors. No application rows were queried, and no production DDL was run.

## Executive summary

The `.env` now configures Laravel's supported `pgsql` driver and the connection is live. The active database is PostgreSQL 17.12. Its `public` schema matches the handoff's 14 Indonesian-named tables, with 98 columns, 60 validated constraints, and 43 distinct indexes. Supabase migration history contains the two HADIR migrations named in the handoff.

The repository is **not schema-compatible** with this database: its 27 Laravel migrations and Eloquent models target a separate English-named schema (`users`, `students`, `attendance_sessions`, `schedules`, etc.) using integer IDs and different role values. The live `public` schema has no `users` table or Laravel `migrations` table. Do not run `php artisan migrate` against this database until the application/database architecture is intentionally reconciled.

RLS is enabled on all 14 live public tables, but no policies exist. The current Laravel connection uses the `postgres` role, which owns all 14 tables and has `BYPASSRLS=true`; thus RLS does **not** constrain Laravel. No policy was added because Laravel uses Fortify/session authentication rather than Supabase Auth, and there is no verified identity bridge for `auth.uid()`.

## Evidence and scope

Inspected the Laravel migration/model/controller/service/routes/auth/database configuration and existing Supabase SQL documentation. Queried only PostgreSQL catalog and information-schema metadata for:

- Database/server identity, public relations, column definitions and defaults.
- Primary, foreign, unique, and check constraints; their validation state.
- Index definitions, RLS flags/policies, ownership and ACLs.
- Functions, triggers, views, extensions, default ACLs, roles and migration ledger.

No student, teacher, parent, account, attendance, leave, notification, QR, or face-profile rows were read. No migrations, seeders, grants, RLS changes, or other production writes were run.

The generated [schema.sql](./database/supabase/schema.sql) is a schema-only snapshot assembled from live catalog metadata through the application PDO connection; it is not a `pg_dump` backup or a migration. The installed Supabase CLI dry-run command was inspected but not used to create the schema file.

## Live schema inventory

Tables in `public`:

`pengguna`, `guru`, `siswa`, `orang_tua`, `orang_tua_siswa`, `kelas`, `siswa_kelas`, `tahun_ajaran`, `sesi_absensi`, `qr_token`, `absensi`, `izin`, `notifikasi`, `face_profile`.

Counts: **14 tables, 98 columns, 14 primary keys, 21 foreign keys, 10 unique constraints, 15 check constraints, 43 indexes**. All 60 constraints are validated. Public enums, sequences, views, and materialized views were not found. The only public function is `set_updated_at()`; two user-defined triggers call it.

Supabase migration ledger contains:

- `20261129103412_hadir_initial_schema`
- `20261129103421_hadir_security_indexes`

The Laravel migration table `public.migrations` does not exist in this database.

## Supabase live schema vs Laravel repository

| Area | Live Supabase `public` | Laravel migrations/models | Result |
|---|---|---|---|
| Account | `pengguna` with UUID and `password_hash` | `users` and Fortify's `App\Models\User` | No table/column mapping; Laravel auth queries will not match this live table. |
| Role profiles | `guru`, `siswa`, `orang_tua`; profile `id` references `pengguna.id` | `team_members`, `students`, `parent_students` | Different tables and relationships. |
| Roles | `admin`, `guru`, `orang_tua`, `siswa` | `admin`, `teacher`, `parent`, `student` | Different literal values; no mapping exists. |
| IDs | UUID primary/foreign keys | Laravel migrations commonly use `id()`/`foreignId()` integer keys | Incompatible without a deliberate migration/model redesign. |
| Classes/placements | `kelas`, `siswa_kelas`, `tahun_ajaran` | `school_classes`, `students.school_class_id`, `academic_years` | Different shape; Supabase placement history is per student/year. |
| Attendance | `sesi_absensi`, `absensi` | `attendance_sessions`, `attendance_records`, `attendance_record_edits` | Different tables, names, and expected columns. |
| QR | Separate `qr_token` table with hash, expiry and revoke timestamp | QR hash/expiry are stored on Laravel attendance session | Different model. |
| Leave | `izin` | No matching Laravel leave-request model/table found (`attendance_appeals` is not equivalent) | Domain mismatch. |
| Notifications | `notifikasi` | `hadir_notifications` and local push-subscription tables | No verified mapping. |
| Face | `face_profile` | No equivalent Laravel model/controller found | Not integrated in Laravel schema. |
| Schedule/subjects | No schedule/subject table among the 14 live tables | Laravel has `schedules` and `subjects` | Supabase cannot currently persist this domain using the supplied schema. |
| Migration history | Two Supabase migrations in `supabase_migrations.schema_migrations` | No `public.migrations` table | Laravel migrations have not been applied to this database. |

This is not a harmless naming discrepancy. Adding Laravel migrations unchanged would create a second, parallel schema and would not make Laravel's existing models use the Indonesian tables.

## Data integrity requirements

| Requirement | Live result |
|---|---|
| One attendance per student per session | Verified unique `(sesi_id, siswa_id)` constraint. |
| Unique NIS | Verified unique `siswa.nis`. |
| Unique NISN when supplied | Verified nullable `siswa.nisn` plus UNIQUE constraint. PostgreSQL permits multiple NULLs by default. |
| Unique NIP when supplied | Verified nullable `guru.nip` plus UNIQUE constraint. |
| One placement per student and academic year | Verified unique `(siswa_id, tahun_ajaran_id)` constraint. |
| Unique QR token and expiry/revocation support | Verified unique `qr_token.token_hash`, required `berlaku_sampai`, nullable `revoked_at`. |
| Session end not before start | Verified CHECK: `waktu_selesai IS NULL OR waktu_selesai >= waktu_mulai`. |
| Leave end not before start | Verified CHECK: `tanggal_selesai >= tanggal_mulai`. |
| Valid role values | Verified CHECK on `pengguna.role`: `admin`, `guru`, `orang_tua`, `siswa`. |
| Valid attendance status/method | Verified CHECKs on `absensi`: status `hadir`, `terlambat`, `izin`, `sakit`, `alpa`; method `qr`, `face`, `manual`. |
| Valid session status/method | Verified CHECKs on `sesi_absensi`: status `draft`, `aktif`, `selesai`, `dibatalkan`; method `qr`, `face`, `manual`. |
| Referential integrity | 21 verified and validated foreign keys, including delete actions documented in [relationships.sql](./database/supabase/relationships.sql). |

Additional verified checks constrain leave type/status, face enrollment status, notification delivery status, teacher/student gender, parent relationship type, and academic-year date order. See [schema.sql](./database/supabase/schema.sql) for exact expressions.

## Index findings

The live database has **43 distinct indexes**, including primary/unique-constraint indexes. The complete definitions are in [indexes.sql](./database/supabase/indexes.sql). Important access paths cover attendance by session/student, session by teacher/class/date/year, roster placement by class/year, leave by student/date/status, notification recipient/unread status, QR tokens by session, and parent/student links.

Supabase's live advisor returned **18 INFO unused-index findings**. These are workload/statistics observations, not proof that an index is unnecessary. Do not drop indexes without reviewing query patterns and the statistics reset window.

## RLS, grants, and security findings

### Verified current state

- RLS is enabled on all 14 public tables; `FORCE ROW LEVEL SECURITY` is off on all 14.
- There are zero policies on those tables. Supabase advisor returned 14 INFO findings named `RLS Enabled No Policy`.
- Laravel's actual database role is `postgres`, owns all 14 tables, has all table privileges, and has `BYPASSRLS=true` (it is not marked PostgreSQL superuser). Laravel queries therefore bypass the enabled RLS policies.
- `anon` and `authenticated` have no table privileges on the current 14 tables. They do have `USAGE` on schema `public`.
- `service_role` has `BYPASSRLS=true` but cannot log in directly. On current tables it has `MAINTAIN`, `REFERENCES`, `TRIGGER`, and `TRUNCATE`, but not `SELECT`, `INSERT`, `UPDATE`, or `DELETE`. Review whether those powerful non-DML rights are needed.
- `public.set_updated_at()` is not `SECURITY DEFINER`; `PUBLIC` has `EXECUTE`.
- Default ACL metadata is broader for future tables created by `supabase_admin`: it grants SELECT/INSERT/UPDATE/DELETE and other privileges to `anon`, `authenticated`, and `service_role`. RLS is not enabled automatically by PostgreSQL table creation. Review those defaults and ensure RLS is enabled before any new table is exposed.
- The `postgres` connection is a trusted server-side connection, but its owner/BYPASSRLS rights mean database RLS is not an isolation boundary for Laravel. Application-level authorization must scope every query correctly.

### Architecture decision

Laravel authentication uses Fortify and the Laravel web/session guard. There is no Supabase Auth integration or browser Supabase database client in the repository. Laravel session identity does not populate Supabase `auth.uid()`. Therefore no guessed `auth.uid()` policies were created, and no broad `USING (true)` policies or grants were added.

Recommended, not applied:

1. Stop using the table-owner `postgres` credential for routine web requests. Design a dedicated Laravel database role with minimum required SQL privileges and document whether it intentionally bypasses RLS. If it does, Laravel authorization is the row-level boundary.
2. Keep `anon` and `authenticated` without table DML while the browser is not a database client.
3. Review/restrict default ACLs for `supabase_admin` and assess `service_role` TRUNCATE/TRIGGER/MAINTAIN privileges before changing anything.
4. If direct Supabase clients are introduced, establish a trusted identity bridge first; then define and test per-role row policies for students, parent-child links, teachers/classes, and admins.

The complete current findings and proposal are recorded in [rls_policies.sql](./database/supabase/rls_policies.sql). No production security setting was changed.

## Functions, triggers, grants, and migrations

- `public.set_updated_at()` sets `NEW.updated_at = NOW()`, is `SECURITY INVOKER`, and fixes `search_path` to `pg_catalog`.
- `trg_pengguna_updated_at` runs before updates on `pengguna`; `trg_face_profile_updated_at` runs before updates on `face_profile`.
- No public views, materialized views, or sequences were found.
- Schema/table/function grants and default ACL metadata are included in [schema.sql](./database/supabase/schema.sql).
- The two live Supabase migration versions match the supplied handoff exactly.

## Proposed changes and migration safety

**No database migration is proposed or applied in this audit.** The main blocker is an architecture decision, not a missing isolated column:

1. Choose whether Laravel should be adapted to the existing Indonesian UUID schema, or whether the existing English Laravel schema should be intentionally added as a separate schema. The latter creates parallel data models and should not be done accidentally.
2. Map authentication (`users` vs `pengguna`), role values, UUID relationships, attendance, leave, schedules, and notifications before writing migrations.
3. Separately approve a least-privilege Laravel database role and review default ACL/service-role grants. Do not change production grants/RLS without an access design, staging check, and explicit approval.

No destructive SQL, migrations, production seeders, or data updates were executed.

## Generated SQL package

- [schema.sql](./database/supabase/schema.sql) — live public tables, columns/defaults, constraints, indexes, RLS state, policies, functions, triggers, and grants.
- [relationships.sql](./database/supabase/relationships.sql) — verified FK map and purposes.
- [indexes.sql](./database/supabase/indexes.sql) — all 43 live index definitions and important use cases.
- [rls_policies.sql](./database/supabase/rls_policies.sql) — verified RLS/grant state and safe policy decision; no policies applied.
- [functions_triggers.sql](./database/supabase/functions_triggers.sql) — live function and trigger definitions; no public views.
- [seed_development.sql](./database/supabase/seed_development.sql) — intentionally contains no fixture inserts.
- [database_documentation.md](./database/supabase/database_documentation.md) — beginner-friendly Indonesian database guide.

`schema.sql`, `indexes.sql`, and `functions_triggers.sql` are snapshots/inventories, not migrations. Do not execute them blindly.

## Verification results

- [x] Laravel's active default driver is `pgsql`; read-only connection to PostgreSQL 17.12 succeeded.
- [x] Confirmed exactly 14 public tables and RLS enabled on all.
- [x] Retrieved all 98 columns, 60 validated constraints, and 43 distinct indexes from catalogs.
- [x] Confirmed 21 FK relationships, policy count zero, function/trigger/view inventory, role flags, grants, and default ACL metadata.
- [x] Confirmed both Supabase migration versions and absence of `public.migrations`.
- [x] Ran Supabase remote security/performance advisors: 14 RLS-without-policy INFO results and 18 unused-index INFO results.
- [x] No production writes or user-data queries were performed.
- [x] Earlier application validation: 130 tests, 128 passed, 2 skipped, 610 assertions; auth tests 16 passed; TypeScript check and frontend build passed. Tests used isolated SQLite, not the live Supabase schema.
- [ ] Laravel migrations against Supabase were not run; they are incompatible by table names and ID types and must not be applied as-is.

### Operational note

An installed Supabase CLI dry-run unexpectedly printed a generated temporary connection credential in its diagnostic output. The value was not copied into repository files or repeated. A read-only check found no corresponding temporary CLI login role remaining. Avoid sharing that diagnostic output; the Laravel `.env` secret itself was not printed.
