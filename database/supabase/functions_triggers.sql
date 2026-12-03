-- Live public functions, triggers, and views from PostgreSQL catalogs on 2026-12-03.
-- Documentation snapshot only; do not apply as a production migration.
--
-- set_updated_at is SECURITY INVOKER (not SECURITY DEFINER) and fixes its
-- search_path to pg_catalog. It updates NEW.updated_at on each matching
-- UPDATE. The two triggers attach it to pengguna and face_profile.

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

CREATE TRIGGER trg_face_profile_updated_at BEFORE UPDATE ON face_profile FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_pengguna_updated_at BEFORE UPDATE ON pengguna FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- No public views or materialized views found.
