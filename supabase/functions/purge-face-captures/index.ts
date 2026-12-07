// Tru-Nest · purge-face-captures
//
// Deletes face-verification captures 30 days after a decision (or 30 days after
// an abandoned upload). Captures waiting for a manual review are kept.
// Which files are due is decided in SQL: public.face_captures_due_for_purge().
//
// Deploy:   supabase functions deploy purge-face-captures --no-verify-jwt
// Secret:   none to set. The cron job sends the Vault secret
//           'face_purge_cron_secret' in x-cron-secret, and this function checks
//           it with public.verify_face_purge_secret() (service_role only).
// Schedule: supabase/migrations/20261204000300_schedule_face_capture_purge.sql
//
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const BUCKET = 'face-verifications';

Deno.serve(async req => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: allowed } = await admin.rpc('verify_face_purge_secret', {
    p_secret: req.headers.get('x-cron-secret') ?? '',
  });
  if (allowed !== true) {
    return new Response('Forbidden', { status: 403 });
  }

  let purged = 0;
  // Batches of 500 until nothing is due (bounded so one run can't loop forever).
  for (let round = 0; round < 20; round++) {
    const { data: due, error } = await admin.rpc('face_captures_due_for_purge', { p_limit: 500 });
    if (error) return Response.json({ purged, error: error.message }, { status: 500 });
    const rows = (due ?? []) as { user_id: string; capture_path: string }[];
    if (rows.length === 0) break;

    const { error: removeError } = await admin.storage.from(BUCKET).remove(rows.map(r => r.capture_path));
    if (removeError) return Response.json({ purged, error: removeError.message }, { status: 500 });

    const { error: markError } = await admin.rpc('mark_face_captures_purged', {
      p_user_ids: rows.map(r => r.user_id),
    });
    if (markError) return Response.json({ purged, error: markError.message }, { status: 500 });

    purged += rows.length;
    if (rows.length < 500) break;
  }

  return Response.json({ purged });
});
