-- ==============================================================================
-- Tru-Nest · Run the face-capture purge every day
-- Migration: 20261204000300_schedule_face_capture_purge.sql
-- Requires:  20261204000000_face_verification.sql
--            Edge Function supabase/functions/purge-face-captures deployed
--
-- Schedules a daily call (03:15 UTC) to the purge-face-captures Edge Function,
-- which deletes captures 30 days after a decision.
--
-- BEFORE running this, once, in the SQL editor (replace the placeholders):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<same value as PURGE_CRON_SECRET>', 'face_purge_cron_secret');
-- and deploy the function + set its secret:
--   supabase functions deploy purge-face-captures --no-verify-jwt
--   supabase secrets set PURGE_CRON_SECRET=<same long random string>
--
-- Uses the pg_cron and pg_net extensions (Database -> Extensions in the dashboard).
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'project_url')
     OR NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'face_purge_cron_secret') THEN
    RAISE EXCEPTION 'Create the project_url and face_purge_cron_secret Vault secrets first (see header).';
  END IF;
END $$;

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
