-- Live PostgreSQL schema snapshot generated from catalog metadata on 2026-12-03.
-- Scope: public schema only; no application rows or credentials were read.
-- Database: postgres; PostgreSQL 17.12.
-- Read-only extraction through Laravel PDO. This is a snapshot, NOT a migration.
-- Do not execute blindly against an existing database.
-- Active Laravel connection role: postgres; BYPASSRLS=true.

SET search_path = public, pg_catalog;

-- Tables and columns
CREATE TABLE "public"."absensi" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "sesi_id" uuid NOT NULL,
    "siswa_id" uuid NOT NULL,
    "status" character varying(20) NOT NULL,
    "metode" character varying(20) NOT NULL,
    "waktu_presensi" timestamp with time zone,
    "device_info" text,
    "catatan" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."absensi" OWNER TO "postgres";

CREATE TABLE "public"."face_profile" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "siswa_id" uuid NOT NULL,
    "status_enrollment" character varying(30) DEFAULT 'belum_enrollment'::character varying NOT NULL,
    "model_version" character varying(100),
    "storage_path" text,
    "enrolled_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."face_profile" OWNER TO "postgres";

CREATE TABLE "public"."guru" (
    "id" uuid NOT NULL,
    "nip" character varying(50),
    "nomor_telepon" character varying(30),
    "jenis_kelamin" character varying(20),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."guru" OWNER TO "postgres";

CREATE TABLE "public"."izin" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "siswa_id" uuid NOT NULL,
    "tanggal_mulai" date NOT NULL,
    "tanggal_selesai" date NOT NULL,
    "jenis" character varying(20) NOT NULL,
    "alasan" text NOT NULL,
    "bukti_url" text,
    "status" character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    "disetujui_oleh" uuid,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."izin" OWNER TO "postgres";

CREATE TABLE "public"."kelas" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "nama_kelas" character varying(100) NOT NULL,
    "tingkat" character varying(20),
    "wali_kelas_id" uuid,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."kelas" OWNER TO "postgres";

CREATE TABLE "public"."notifikasi" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "orang_tua_id" uuid NOT NULL,
    "siswa_id" uuid NOT NULL,
    "absensi_id" uuid,
    "jenis" character varying(50) NOT NULL,
    "judul" character varying(200) NOT NULL,
    "pesan" text NOT NULL,
    "status_pengiriman" character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    "waktu_kirim" timestamp with time zone,
    "dibaca_pada" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."notifikasi" OWNER TO "postgres";

CREATE TABLE "public"."orang_tua" (
    "id" uuid NOT NULL,
    "nomor_telepon" character varying(30),
    "pekerjaan" character varying(100)
);
ALTER TABLE "public"."orang_tua" OWNER TO "postgres";

CREATE TABLE "public"."orang_tua_siswa" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "orang_tua_id" uuid NOT NULL,
    "siswa_id" uuid NOT NULL,
    "hubungan" character varying(20) NOT NULL,
    "is_wali_utama" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."orang_tua_siswa" OWNER TO "postgres";

CREATE TABLE "public"."pengguna" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "nama" character varying(150) NOT NULL,
    "email" character varying(255) NOT NULL,
    "password_hash" character varying(255) NOT NULL,
    "role" character varying(30) NOT NULL,
    "avatar_url" text,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."pengguna" OWNER TO "postgres";

CREATE TABLE "public"."qr_token" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "sesi_id" uuid NOT NULL,
    "token_hash" text NOT NULL,
    "berlaku_sampai" timestamp with time zone NOT NULL,
    "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
    "revoked_at" timestamp with time zone
);
ALTER TABLE "public"."qr_token" OWNER TO "postgres";

CREATE TABLE "public"."sesi_absensi" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "guru_id" uuid NOT NULL,
    "kelas_id" uuid NOT NULL,
    "tahun_ajaran_id" uuid NOT NULL,
    "tanggal" date NOT NULL,
    "waktu_mulai" timestamp with time zone NOT NULL,
    "waktu_selesai" timestamp with time zone,
    "status" character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    "metode" character varying(20) DEFAULT 'qr'::character varying NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."sesi_absensi" OWNER TO "postgres";

CREATE TABLE "public"."siswa" (
    "id" uuid NOT NULL,
    "nis" character varying(50) NOT NULL,
    "nisn" character varying(50),
    "tanggal_lahir" date,
    "jenis_kelamin" character varying(20),
    "alamat" text
);
ALTER TABLE "public"."siswa" OWNER TO "postgres";

CREATE TABLE "public"."siswa_kelas" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "siswa_id" uuid NOT NULL,
    "kelas_id" uuid NOT NULL,
    "tahun_ajaran_id" uuid NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "public"."siswa_kelas" OWNER TO "postgres";

CREATE TABLE "public"."tahun_ajaran" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "nama" character varying(20) NOT NULL,
    "tanggal_mulai" date NOT NULL,
    "tanggal_selesai" date NOT NULL,
    "is_active" boolean DEFAULT false NOT NULL
);
ALTER TABLE "public"."tahun_ajaran" OWNER TO "postgres";

-- Primary keys, unique constraints, checks, and foreign keys (validated state included).
ALTER TABLE "public"."absensi" ADD CONSTRAINT "absensi_metode_check" CHECK (metode::text = ANY (ARRAY['qr'::character varying, 'face'::character varying, 'manual'::character varying]::text[]));
ALTER TABLE "public"."absensi" ADD CONSTRAINT "absensi_status_check" CHECK (status::text = ANY (ARRAY['hadir'::character varying, 'terlambat'::character varying, 'izin'::character varying, 'sakit'::character varying, 'alpa'::character varying]::text[]));
ALTER TABLE "public"."absensi" ADD CONSTRAINT "absensi_sesi_id_fkey" FOREIGN KEY (sesi_id) REFERENCES sesi_absensi(id) ON DELETE CASCADE;
ALTER TABLE "public"."absensi" ADD CONSTRAINT "absensi_siswa_id_fkey" FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE RESTRICT;
ALTER TABLE "public"."absensi" ADD CONSTRAINT "absensi_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."absensi" ADD CONSTRAINT "absensi_sesi_id_siswa_id_key" UNIQUE (sesi_id, siswa_id);
ALTER TABLE "public"."face_profile" ADD CONSTRAINT "face_profile_status_enrollment_check" CHECK (status_enrollment::text = ANY (ARRAY['belum_enrollment'::character varying, 'pending'::character varying, 'aktif'::character varying, 'perlu_enrollment_ulang'::character varying, 'dinonaktifkan'::character varying]::text[]));
ALTER TABLE "public"."face_profile" ADD CONSTRAINT "face_profile_siswa_id_fkey" FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE;
ALTER TABLE "public"."face_profile" ADD CONSTRAINT "face_profile_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."face_profile" ADD CONSTRAINT "face_profile_siswa_id_key" UNIQUE (siswa_id);
ALTER TABLE "public"."guru" ADD CONSTRAINT "guru_jenis_kelamin_check" CHECK (jenis_kelamin::text = ANY (ARRAY['laki_laki'::character varying, 'perempuan'::character varying]::text[]));
ALTER TABLE "public"."guru" ADD CONSTRAINT "guru_id_fkey" FOREIGN KEY (id) REFERENCES pengguna(id) ON DELETE CASCADE;
ALTER TABLE "public"."guru" ADD CONSTRAINT "guru_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."guru" ADD CONSTRAINT "guru_nip_key" UNIQUE (nip);
ALTER TABLE "public"."izin" ADD CONSTRAINT "izin_check" CHECK (tanggal_selesai >= tanggal_mulai);
ALTER TABLE "public"."izin" ADD CONSTRAINT "izin_jenis_check" CHECK (jenis::text = ANY (ARRAY['izin'::character varying, 'sakit'::character varying]::text[]));
ALTER TABLE "public"."izin" ADD CONSTRAINT "izin_status_check" CHECK (status::text = ANY (ARRAY['pending'::character varying, 'disetujui'::character varying, 'ditolak'::character varying]::text[]));
ALTER TABLE "public"."izin" ADD CONSTRAINT "izin_disetujui_oleh_fkey" FOREIGN KEY (disetujui_oleh) REFERENCES pengguna(id) ON DELETE SET NULL;
ALTER TABLE "public"."izin" ADD CONSTRAINT "izin_siswa_id_fkey" FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE;
ALTER TABLE "public"."izin" ADD CONSTRAINT "izin_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."kelas" ADD CONSTRAINT "kelas_wali_kelas_id_fkey" FOREIGN KEY (wali_kelas_id) REFERENCES guru(id) ON DELETE SET NULL;
ALTER TABLE "public"."kelas" ADD CONSTRAINT "kelas_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."notifikasi" ADD CONSTRAINT "notifikasi_status_pengiriman_check" CHECK (status_pengiriman::text = ANY (ARRAY['pending'::character varying, 'terkirim'::character varying, 'gagal'::character varying]::text[]));
ALTER TABLE "public"."notifikasi" ADD CONSTRAINT "notifikasi_absensi_id_fkey" FOREIGN KEY (absensi_id) REFERENCES absensi(id) ON DELETE SET NULL;
ALTER TABLE "public"."notifikasi" ADD CONSTRAINT "notifikasi_orang_tua_id_fkey" FOREIGN KEY (orang_tua_id) REFERENCES orang_tua(id) ON DELETE CASCADE;
ALTER TABLE "public"."notifikasi" ADD CONSTRAINT "notifikasi_siswa_id_fkey" FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE;
ALTER TABLE "public"."notifikasi" ADD CONSTRAINT "notifikasi_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."orang_tua" ADD CONSTRAINT "orang_tua_id_fkey" FOREIGN KEY (id) REFERENCES pengguna(id) ON DELETE CASCADE;
ALTER TABLE "public"."orang_tua" ADD CONSTRAINT "orang_tua_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."orang_tua_siswa" ADD CONSTRAINT "orang_tua_siswa_hubungan_check" CHECK (hubungan::text = ANY (ARRAY['ayah'::character varying, 'ibu'::character varying, 'wali'::character varying]::text[]));
ALTER TABLE "public"."orang_tua_siswa" ADD CONSTRAINT "orang_tua_siswa_orang_tua_id_fkey" FOREIGN KEY (orang_tua_id) REFERENCES orang_tua(id) ON DELETE CASCADE;
ALTER TABLE "public"."orang_tua_siswa" ADD CONSTRAINT "orang_tua_siswa_siswa_id_fkey" FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE;
ALTER TABLE "public"."orang_tua_siswa" ADD CONSTRAINT "orang_tua_siswa_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."orang_tua_siswa" ADD CONSTRAINT "orang_tua_siswa_orang_tua_id_siswa_id_key" UNIQUE (orang_tua_id, siswa_id);
ALTER TABLE "public"."pengguna" ADD CONSTRAINT "pengguna_role_check" CHECK (role::text = ANY (ARRAY['admin'::character varying, 'guru'::character varying, 'orang_tua'::character varying, 'siswa'::character varying]::text[]));
ALTER TABLE "public"."pengguna" ADD CONSTRAINT "pengguna_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."pengguna" ADD CONSTRAINT "pengguna_email_key" UNIQUE (email);
ALTER TABLE "public"."qr_token" ADD CONSTRAINT "qr_token_sesi_id_fkey" FOREIGN KEY (sesi_id) REFERENCES sesi_absensi(id) ON DELETE CASCADE;
ALTER TABLE "public"."qr_token" ADD CONSTRAINT "qr_token_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."qr_token" ADD CONSTRAINT "qr_token_token_hash_key" UNIQUE (token_hash);
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_check" CHECK (waktu_selesai IS NULL OR waktu_selesai >= waktu_mulai);
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_metode_check" CHECK (metode::text = ANY (ARRAY['qr'::character varying, 'face'::character varying, 'manual'::character varying]::text[]));
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_status_check" CHECK (status::text = ANY (ARRAY['draft'::character varying, 'aktif'::character varying, 'selesai'::character varying, 'dibatalkan'::character varying]::text[]));
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_guru_id_fkey" FOREIGN KEY (guru_id) REFERENCES guru(id) ON DELETE RESTRICT;
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_kelas_id_fkey" FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT;
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_tahun_ajaran_id_fkey" FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id) ON DELETE RESTRICT;
ALTER TABLE "public"."sesi_absensi" ADD CONSTRAINT "sesi_absensi_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."siswa" ADD CONSTRAINT "siswa_jenis_kelamin_check" CHECK (jenis_kelamin::text = ANY (ARRAY['laki_laki'::character varying, 'perempuan'::character varying]::text[]));
ALTER TABLE "public"."siswa" ADD CONSTRAINT "siswa_id_fkey" FOREIGN KEY (id) REFERENCES pengguna(id) ON DELETE CASCADE;
ALTER TABLE "public"."siswa" ADD CONSTRAINT "siswa_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."siswa" ADD CONSTRAINT "siswa_nis_key" UNIQUE (nis);
ALTER TABLE "public"."siswa" ADD CONSTRAINT "siswa_nisn_key" UNIQUE (nisn);
ALTER TABLE "public"."siswa_kelas" ADD CONSTRAINT "siswa_kelas_kelas_id_fkey" FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT;
ALTER TABLE "public"."siswa_kelas" ADD CONSTRAINT "siswa_kelas_siswa_id_fkey" FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE;
ALTER TABLE "public"."siswa_kelas" ADD CONSTRAINT "siswa_kelas_tahun_ajaran_id_fkey" FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id) ON DELETE RESTRICT;
ALTER TABLE "public"."siswa_kelas" ADD CONSTRAINT "siswa_kelas_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."siswa_kelas" ADD CONSTRAINT "siswa_kelas_siswa_id_tahun_ajaran_id_key" UNIQUE (siswa_id, tahun_ajaran_id);
ALTER TABLE "public"."tahun_ajaran" ADD CONSTRAINT "tahun_ajaran_check" CHECK (tanggal_selesai >= tanggal_mulai);
ALTER TABLE "public"."tahun_ajaran" ADD CONSTRAINT "tahun_ajaran_pkey" PRIMARY KEY (id);
ALTER TABLE "public"."tahun_ajaran" ADD CONSTRAINT "tahun_ajaran_nama_key" UNIQUE (nama);

-- Non-constraint indexes; constraint-backed indexes are created above.
CREATE INDEX idx_absensi_sesi ON public.absensi USING btree (sesi_id);
CREATE INDEX idx_absensi_siswa ON public.absensi USING btree (siswa_id);
CREATE INDEX idx_absensi_status ON public.absensi USING btree (status);
CREATE INDEX idx_izin_disetujui_oleh ON public.izin USING btree (disetujui_oleh);
CREATE INDEX idx_izin_siswa ON public.izin USING btree (siswa_id, tanggal_mulai, tanggal_selesai);
CREATE INDEX idx_izin_status ON public.izin USING btree (status);
CREATE INDEX idx_kelas_wali_kelas ON public.kelas USING btree (wali_kelas_id);
CREATE INDEX idx_notifikasi_absensi ON public.notifikasi USING btree (absensi_id);
CREATE INDEX idx_notifikasi_belum_dibaca ON public.notifikasi USING btree (orang_tua_id) WHERE (dibaca_pada IS NULL);
CREATE INDEX idx_notifikasi_orang_tua ON public.notifikasi USING btree (orang_tua_id, created_at DESC);
CREATE INDEX idx_notifikasi_siswa ON public.notifikasi USING btree (siswa_id);
CREATE INDEX idx_orang_tua_siswa_siswa ON public.orang_tua_siswa USING btree (siswa_id);
CREATE INDEX idx_qr_token_sesi ON public.qr_token USING btree (sesi_id);
CREATE INDEX idx_sesi_guru ON public.sesi_absensi USING btree (guru_id);
CREATE INDEX idx_sesi_kelas_tanggal ON public.sesi_absensi USING btree (kelas_id, tanggal);
CREATE INDEX idx_sesi_tahun_ajaran ON public.sesi_absensi USING btree (tahun_ajaran_id);
CREATE INDEX idx_siswa_kelas_kelas ON public.siswa_kelas USING btree (kelas_id);
CREATE INDEX idx_siswa_kelas_tahun ON public.siswa_kelas USING btree (tahun_ajaran_id);
CREATE UNIQUE INDEX uq_tahun_ajaran_aktif ON public.tahun_ajaran USING btree (is_active) WHERE (is_active = true);

-- Row Level Security state; every public application table has RLS enabled, none FORCE RLS.
ALTER TABLE "public"."absensi" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."face_profile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."guru" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."izin" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."kelas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."notifikasi" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."orang_tua" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."orang_tua_siswa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."pengguna" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."qr_token" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."sesi_absensi" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."siswa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."siswa_kelas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."tahun_ajaran" ENABLE ROW LEVEL SECURITY;
-- No policies exist on public tables.

-- Functions
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
BEGIN
 NEW.updated_at = NOW();
 RETURN NEW;
END;
$function$;
ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";

-- Triggers
CREATE TRIGGER trg_face_profile_updated_at BEFORE UPDATE ON face_profile FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_pengguna_updated_at BEFORE UPDATE ON pengguna FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Views
-- No public views or materialized views found.

-- Non-owner schema/table/function grants
GRANT USAGE ON SCHEMA "public" TO PUBLIC;
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."absensi" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."face_profile" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."guru" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."izin" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."kelas" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."notifikasi" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."orang_tua" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."orang_tua_siswa" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."pengguna" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."qr_token" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."sesi_absensi" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."siswa" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."siswa_kelas" TO "service_role";
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."tahun_ajaran" TO "service_role";
GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO PUBLIC;

-- Per-schema default ACL metadata (comments for audit only; review before applying).
-- role=postgres object_type=S acl={postgres=rwU/postgres}
-- role=postgres object_type=f acl={postgres=X/postgres}
-- role=postgres object_type=r acl={postgres=arwdDxtm/postgres,anon=Dxtm/postgres,authenticated=Dxtm/postgres,service_role=Dxtm/postgres}
-- role=supabase_admin object_type=S acl={postgres=rwU/supabase_admin,anon=rwU/supabase_admin,authenticated=rwU/supabase_admin,service_role=rwU/supabase_admin}
-- role=supabase_admin object_type=f acl={postgres=X/supabase_admin,anon=X/supabase_admin,authenticated=X/supabase_admin,service_role=X/supabase_admin}
-- role=supabase_admin object_type=r acl={postgres=arwdDxtm/supabase_admin,anon=arwdDxtm/supabase_admin,authenticated=arwdDxtm/supabase_admin,service_role=arwdDxtm/supabase_admin}
-- Supabase-managed extensions and internal schemas are intentionally not recreated here.
-- No public sequences were found.
