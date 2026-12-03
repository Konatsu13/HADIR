-- Live index inventory from PostgreSQL catalogs on 2026-12-03.
-- 43 distinct indexes, including those backing primary-key/unique constraints.
-- Inventory only: do not execute after schema.sql; constraint indexes are created by constraints.
-- Advisor unused-index findings depend on workload and statistics reset window; review before changing anything.

CREATE UNIQUE INDEX absensi_pkey ON public.absensi USING btree (id);
CREATE UNIQUE INDEX absensi_sesi_id_siswa_id_key ON public.absensi USING btree (sesi_id, siswa_id);
CREATE INDEX idx_absensi_sesi ON public.absensi USING btree (sesi_id);
CREATE INDEX idx_absensi_siswa ON public.absensi USING btree (siswa_id);
CREATE INDEX idx_absensi_status ON public.absensi USING btree (status);
CREATE UNIQUE INDEX face_profile_pkey ON public.face_profile USING btree (id);
CREATE UNIQUE INDEX face_profile_siswa_id_key ON public.face_profile USING btree (siswa_id);
CREATE UNIQUE INDEX guru_nip_key ON public.guru USING btree (nip);
CREATE UNIQUE INDEX guru_pkey ON public.guru USING btree (id);
CREATE INDEX idx_izin_disetujui_oleh ON public.izin USING btree (disetujui_oleh);
CREATE INDEX idx_izin_siswa ON public.izin USING btree (siswa_id, tanggal_mulai, tanggal_selesai);
CREATE INDEX idx_izin_status ON public.izin USING btree (status);
CREATE UNIQUE INDEX izin_pkey ON public.izin USING btree (id);
CREATE INDEX idx_kelas_wali_kelas ON public.kelas USING btree (wali_kelas_id);
CREATE UNIQUE INDEX kelas_pkey ON public.kelas USING btree (id);
CREATE INDEX idx_notifikasi_absensi ON public.notifikasi USING btree (absensi_id);
CREATE INDEX idx_notifikasi_belum_dibaca ON public.notifikasi USING btree (orang_tua_id) WHERE (dibaca_pada IS NULL);
CREATE INDEX idx_notifikasi_orang_tua ON public.notifikasi USING btree (orang_tua_id, created_at DESC);
CREATE INDEX idx_notifikasi_siswa ON public.notifikasi USING btree (siswa_id);
CREATE UNIQUE INDEX notifikasi_pkey ON public.notifikasi USING btree (id);
CREATE UNIQUE INDEX orang_tua_pkey ON public.orang_tua USING btree (id);
CREATE INDEX idx_orang_tua_siswa_siswa ON public.orang_tua_siswa USING btree (siswa_id);
CREATE UNIQUE INDEX orang_tua_siswa_orang_tua_id_siswa_id_key ON public.orang_tua_siswa USING btree (orang_tua_id, siswa_id);
CREATE UNIQUE INDEX orang_tua_siswa_pkey ON public.orang_tua_siswa USING btree (id);
CREATE UNIQUE INDEX pengguna_email_key ON public.pengguna USING btree (email);
CREATE UNIQUE INDEX pengguna_pkey ON public.pengguna USING btree (id);
CREATE INDEX idx_qr_token_sesi ON public.qr_token USING btree (sesi_id);
CREATE UNIQUE INDEX qr_token_pkey ON public.qr_token USING btree (id);
CREATE UNIQUE INDEX qr_token_token_hash_key ON public.qr_token USING btree (token_hash);
CREATE INDEX idx_sesi_guru ON public.sesi_absensi USING btree (guru_id);
CREATE INDEX idx_sesi_kelas_tanggal ON public.sesi_absensi USING btree (kelas_id, tanggal);
CREATE INDEX idx_sesi_tahun_ajaran ON public.sesi_absensi USING btree (tahun_ajaran_id);
CREATE UNIQUE INDEX sesi_absensi_pkey ON public.sesi_absensi USING btree (id);
CREATE UNIQUE INDEX siswa_nis_key ON public.siswa USING btree (nis);
CREATE UNIQUE INDEX siswa_nisn_key ON public.siswa USING btree (nisn);
CREATE UNIQUE INDEX siswa_pkey ON public.siswa USING btree (id);
CREATE INDEX idx_siswa_kelas_kelas ON public.siswa_kelas USING btree (kelas_id);
CREATE INDEX idx_siswa_kelas_tahun ON public.siswa_kelas USING btree (tahun_ajaran_id);
CREATE UNIQUE INDEX siswa_kelas_pkey ON public.siswa_kelas USING btree (id);
CREATE UNIQUE INDEX siswa_kelas_siswa_id_tahun_ajaran_id_key ON public.siswa_kelas USING btree (siswa_id, tahun_ajaran_id);
CREATE UNIQUE INDEX tahun_ajaran_nama_key ON public.tahun_ajaran USING btree (nama);
CREATE UNIQUE INDEX tahun_ajaran_pkey ON public.tahun_ajaran USING btree (id);
CREATE UNIQUE INDEX uq_tahun_ajaran_aktif ON public.tahun_ajaran USING btree (is_active) WHERE (is_active = true);

-- Important index groups:
-- * absensi unique (sesi_id, siswa_id) prevents duplicate attendance per
--   session; idx_absensi_sesi, idx_absensi_siswa, and idx_absensi_status
--   support session, student-history, and status lookups.
-- * sesi_absensi indexes support teacher, class/date, and academic-year
--   filtering.
-- * siswa_kelas unique (siswa_id, tahun_ajaran_id) prevents duplicate
--   placement by year; its class/year indexes support roster lookups.
-- * izin indexes support student date-range, status, and approver queries.
-- * notifikasi indexes support recipient/student/attendance lookups; the
--   partial unread index covers rows where dibaca_pada IS NULL.
-- * qr_token_sesi and orang_tua_siswa_siswa support their reverse lookups.
-- * uq_tahun_ajaran_aktif permits only one active academic year.
