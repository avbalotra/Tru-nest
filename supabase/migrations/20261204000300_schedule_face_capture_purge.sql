-- ==============================================================================
-- Tru-Nest · Run the face-capture purge every day
-- Migration: 20261204000300_schedule_face_capture_purge.sql
-- Requires:  20261204000000_face_verification.sql
--            Edge Function supabase/functions/purge-face-captures deployed
--            with JWT verification OFF (it checks its own secret, below).
--
-- Schedules a daily call (03:15 UTC) to the purge-face-captures Edge Function,
-- which deletes captures 30 days after a decision.
--
-- The shared secret is generated here, inside the database, and kept in Vault.
-- Nobody has to copy it anywhere: the cron job reads it from Vault and the Edge
-- Function checks it with verify_face_purge_secret() (service_role only).
-- Uses the pg_cron and pg_net extensions.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Vault secrets: the project URL and a random cron secret, created once.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'project_url') THEN
    PERFORM vault.create_secret('https://ozirycizyciaecfkozrs.supabase.co', 'project_url');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'face_purge_cron_secret') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'face_purge_cron_secret');
  END IF;
END $$;

-- The Edge Function asks the database whether the header it received is right.
CREATE OR REPLACE FUNCTION public.verify_face_purge_secret(p_secret TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(length(p_secret) >= 32, FALSE) AND EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'face_purge_cron_secret' AND decrypted_secret = p_secret
  );
$$;
REVOKE ALL ON FUNCTION public.verify_face_purge_secret(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_face_purge_secret(TEXT) TO service_role;

-- Re-running replaces the job instead of adding a second one.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'purge-face-captures';

SELECT cron.schedule(
  'purge-face-captures',
  '15 3 * * *',
  $job$
  SELECT net.http_post(
    url     := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/purge-face-captures',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'face_purge_cron_secret')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $job$
);
