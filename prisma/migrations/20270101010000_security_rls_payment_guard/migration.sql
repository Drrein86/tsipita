-- Security hardening for a Supabase-hosted database.
--
-- The app only ever connects server-side through Prisma with the table-owner /
-- service role, which bypasses RLS. The Supabase Data API roles `anon` and
-- `authenticated` must never reach these tables: RLS is enabled with NO
-- policies (deny-all for non-owner roles) and every privilege is revoked,
-- including sequences and default privileges for objects created later.
--
-- Role-guarded so the same migration also applies on a plain local/test
-- PostgreSQL where the Supabase roles do not exist.
--
-- NOTE: run as the role that owns the tables (Supabase `postgres`), otherwise
-- ALTER DEFAULT PRIVILEGES only covers objects created by the executing role.

DO $$
DECLARE
  t record;
BEGIN
  -- Enable RLS on every table currently in `public` (all 26 app tables from
  -- schema.prisma, plus _prisma_migrations when present). No policies are
  -- created on purpose: non-owner roles are denied by default.
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  -- Per role, so a database with only one of them still migrates.
  FOR t IN
    SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    -- Existing objects.
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', t.rolname);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', t.rolname);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', t.rolname);
    EXECUTE format('REVOKE ALL ON SCHEMA public FROM %I', t.rolname);

    -- Objects created by future migrations must not silently re-open access
    -- (Supabase default privileges otherwise grant anon/authenticated).
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', t.rolname);
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', t.rolname);
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', t.rolname);
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TYPES FROM %I', t.rolname);
  END LOOP;
  -- PUBLIC is a pseudo-role every login inherits; revoking only
  -- anon/authenticated would leave any other role with table access.
  EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC';
  EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC';
  EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TYPES FROM PUBLIC';
END $$;

-- At most one SUCCEEDED payment per order, enforced by the database itself.
-- A second charge is recorded by the app as a duplicate awaiting refund
-- (see applyPaymentUpdate), never as a second SUCCEEDED row.
-- Pre-check before deploying if duplicate SUCCEEDED rows might already exist:
--   SELECT "orderId", count(*) FROM "Payment"
--   WHERE status = 'SUCCEEDED' GROUP BY "orderId" HAVING count(*) > 1;
CREATE UNIQUE INDEX "Payment_one_succeeded_per_order"
  ON "Payment" ("orderId")
  WHERE status = 'SUCCEEDED';

-- Rollback (manual, only if the app itself is locked out — it connects as
-- owner/service role and bypasses RLS, so this should never be needed):
--   DROP INDEX IF EXISTS "Payment_one_succeeded_per_order";
--   DO $$ DECLARE t record; BEGIN
--     FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
--       EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t.tablename);
--     END LOOP; END $$;
-- Grants to anon/authenticated/PUBLIC are intentionally NOT restored.
