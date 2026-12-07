-- ==============================================================================
-- Tru-Nest · Face verification (replaces Aadhaar / ID-document KYC)
-- Migration: 20261204000000_face_verification.sql
-- Requires:  20261129000000_lock_verification_columns.sql
--
-- What this does
--   1. profiles gets face_verification_status ('pending' | 'verified' | 'failed' |
--      'manual_review', NULL = never tried) and face_verified_at.
--   2. public.face_verification_sessions: one PRIVATE row per user holding the
--      current liveness challenge, the attempt counter, the match distance and the
--      path of the ONE capture we keep for admin review. No RLS policies, so
--      clients can't read or write it; only the functions below touch it.
--   3. Private storage bucket "face-verifications". A user may only write
--      "<uid>/capture.jpg", and only while a scan session is open, so one
--      capture per user exists at most and it can't be swapped after submitting.
--   4. RPCs (all SECURITY DEFINER):
--        start_face_verification()            -> issues 2 random liveness actions
--        submit_face_verification(...)        -> server computes the match and decides
--        get_my_face_verification()           -> status + attempts left for the modal
--        get_face_review_queue()              -> admin: manual_review users
--        review_face_verification(...)        -> admin: approve / reject
--        face_captures_due_for_purge()        -> service_role: captures to delete
--        mark_face_captures_purged(uuid[])    -> service_role: after deletion
--   5. The verification lock trigger now refuses ANY change to the face columns
--      unless it comes from one of those functions (they set a transaction-local
--      flag) or from a trusted caller (service_role / SQL editor). Admins included:
--      admins approve through review_face_verification().
--      Changing your main profile photo after verifying resets the verification,
--      because the match was made against that photo.
--
-- Match rule (see src/lib/face/config.ts for the client side of this):
--   Euclidean distance between the two 128-d face-api.js descriptors must be
--   <= 0.50 AND the issued liveness actions must have been completed.
--   face-api.js's usual "same person" cut-off is 0.60; for 1:1 verification we
--   use 0.50 to cut false accepts. A false reject costs the user a retry (and
--   after 3 tries a human review); a false accept lets an impostor in.
--
-- Trust boundary (please read): descriptors are computed in the browser. This
-- function decides the verdict, enforces the threshold, the attempt limit, the
-- issued challenge and the capture's existence, but a modified client could
-- still send made-up descriptors. Every verdict keeps the capture next to the
-- profile photo for 30 days so admins can audit.
-- ==============================================================================

DO $$
BEGIN
  IF to_regprocedure('public.guard_profile_verification_columns()') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261129000000_lock_verification_columns.sql before this migration.';
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 1. Columns on profiles
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS face_verification_status TEXT,
  ADD COLUMN IF NOT EXISTS face_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS photo_urls TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS photos TEXT[] DEFAULT '{}';

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_face_verification_status_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_face_verification_status_check
  CHECK (face_verification_status IS NULL
         OR face_verification_status IN ('pending', 'verified', 'failed', 'manual_review'));

CREATE INDEX IF NOT EXISTS idx_profiles_face_verification_status
  ON public.profiles (face_verification_status);

COMMENT ON COLUMN public.profiles.face_verification_status IS
  'NULL = never tried. pending | verified | failed | manual_review. Only face-verification functions may change it.';

-- The photo a face is matched against: slot 1 of the gallery.
CREATE OR REPLACE FUNCTION public.profile_main_photo(p public.profiles)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(NULLIF(p.photo_urls[1], ''), NULLIF(p.photos[1], ''), NULLIF(p.image_url, ''));
$$;

-- ------------------------------------------------------------------------------
-- 2. Private session table
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.face_verification_sessions (
  user_id              UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempts             INTEGER NOT NULL DEFAULT 0,
  session_id           UUID,
  challenge            TEXT[],
  session_started_at   TIMESTAMPTZ,
  session_expires_at   TIMESTAMPTZ,
  session_completed_at TIMESTAMPTZ,
  capture_path         TEXT,
  reference_photo_url  TEXT,
  match_distance       REAL,
  liveness_passed      BOOLEAN,
  decided_at           TIMESTAMPTZ,
  decided_by           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_note          TEXT,
  capture_purged_at    TIMESTAMPTZ,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.face_verification_sessions IS
  'Private. One row per user. Holds only the live challenge, attempt count, last match distance and the single capture kept for admin review (deleted 30 days after a decision).';
COMMENT ON COLUMN public.face_verification_sessions.match_distance IS
  'Euclidean distance between face descriptors. Lower = more alike. Verified when <= 0.50.';

ALTER TABLE public.face_verification_sessions ENABLE ROW LEVEL SECURITY;
-- Deliberately no policies: only SECURITY DEFINER functions read or write it.
REVOKE ALL ON public.face_verification_sessions FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. Helpers
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_face_verified()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT face_verification_status = 'verified' FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;
REVOKE ALL ON FUNCTION public.is_face_verified() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_face_verified() TO authenticated, service_role;

-- Used by the storage policies: may the caller (re)write their capture right now?
CREATE OR REPLACE FUNCTION public.has_open_face_session()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.face_verification_sessions s
    WHERE s.user_id = auth.uid()
      AND s.session_id IS NOT NULL
      AND s.session_completed_at IS NULL
      AND s.session_expires_at > now()
  );
$$;
REVOKE ALL ON FUNCTION public.has_open_face_session() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_open_face_session() TO authenticated;

-- The only way the face columns may change from an API request.
CREATE OR REPLACE FUNCTION public.face_writer_enabled()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(current_setting('trunest.face_writer', TRUE), '') = 'on';
$$;

-- ------------------------------------------------------------------------------
-- 4. Lock trigger: same rules as before + face columns
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_verification_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trusted BOOLEAN := public.is_trusted_caller();
  v_admin   BOOLEAN := v_trusted OR public.is_admin();
  v_face_ok BOOLEAN := v_trusted OR public.face_writer_enabled();
BEGIN
  IF v_trusted THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.is_admin, FALSE) THEN
      RAISE EXCEPTION 'is_admin can only be set by the platform (service_role).' USING ERRCODE = '42501';
    END IF;
    IF NOT v_face_ok AND (NEW.face_verification_status IS NOT NULL OR NEW.face_verified_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Face verification can only be set by the verification service.' USING ERRCODE = '42501';
    END IF;
    IF NOT v_admin AND (
         COALESCE(NEW.is_verified, FALSE)
      OR COALESCE(NEW.identity_verified, FALSE)
      OR NEW.verified_institution IS NOT NULL
      OR NEW.institution_verified_at IS NOT NULL
      OR COALESCE(NEW.identity_verification_status, 'unverified') NOT IN ('unverified', 'pending')
      OR COALESCE(NEW.verification_status, 'unverified') NOT IN ('unverified', 'not_verified', 'pending')
    ) THEN
      RAISE EXCEPTION 'Verification fields can only be set by Tru-Nest administrators.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE ------------------------------------------------------------------
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    RAISE EXCEPTION 'is_admin can only be changed by the platform (service_role).' USING ERRCODE = '42501';
  END IF;

  IF NOT v_face_ok THEN
    IF NEW.face_verification_status IS DISTINCT FROM OLD.face_verification_status
       OR NEW.face_verified_at IS DISTINCT FROM OLD.face_verified_at
    THEN
      RAISE EXCEPTION 'Face verification can only be changed by the verification service.' USING ERRCODE = '42501';
    END IF;

    -- A new main photo invalidates a match made against the old one.
    IF OLD.face_verification_status = 'verified'
       AND public.profile_main_photo(NEW) IS DISTINCT FROM public.profile_main_photo(OLD)
    THEN
      NEW.face_verification_status := NULL;
      NEW.face_verified_at := NULL;
      UPDATE public.face_verification_sessions
         SET attempts = 0, session_id = NULL, challenge = NULL, updated_at = now()
       WHERE user_id = NEW.id;
    END IF;
  END IF;

  IF v_admin THEN
    RETURN NEW;
  END IF;

  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.identity_verified IS DISTINCT FROM OLD.identity_verified
     OR NEW.verified_institution IS DISTINCT FROM OLD.verified_institution
     OR NEW.institution_verified_at IS DISTINCT FROM OLD.institution_verified_at
  THEN
    RAISE EXCEPTION 'Only Tru-Nest administrators can modify verification status.' USING ERRCODE = '42501';
  END IF;

  IF NEW.identity_verification_status IS DISTINCT FROM OLD.identity_verification_status
     AND NOT (NEW.identity_verification_status = 'pending'
              AND COALESCE(OLD.identity_verification_status, 'unverified') IN ('unverified', 'rejected', 'pending'))
  THEN
    RAISE EXCEPTION 'Only Tru-Nest administrators can modify identity verification status.' USING ERRCODE = '42501';
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NOT (NEW.verification_status = 'pending'
              AND COALESCE(OLD.verification_status, 'unverified') IN ('unverified', 'not_verified', 'rejected', 'pending'))
  THEN
    RAISE EXCEPTION 'Only Tru-Nest administrators can modify verification status.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;
-- (The trigger itself was created by 20261129000000 and keeps pointing here.)

-- ------------------------------------------------------------------------------
-- 5. Storage bucket (private) + policies
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('face-verifications', 'face-verifications', FALSE, 2097152, ARRAY['image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "Face capture: owner writes during a scan" ON storage.objects;
DROP POLICY IF EXISTS "Face capture: owner overwrites during a scan" ON storage.objects;
DROP POLICY IF EXISTS "Face capture: owner or admin reads" ON storage.objects;

CREATE POLICY "Face capture: owner writes during a scan"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'face-verifications'
    AND name = auth.uid()::text || '/capture.jpg'
    AND public.has_open_face_session()
  );

-- upsert needs UPDATE (and SELECT) as well.
CREATE POLICY "Face capture: owner overwrites during a scan"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'face-verifications'
    AND name = auth.uid()::text || '/capture.jpg'
    AND public.has_open_face_session()
  )
  WITH CHECK (
    bucket_id = 'face-verifications'
    AND name = auth.uid()::text || '/capture.jpg'
    AND public.has_open_face_session()
  );

CREATE POLICY "Face capture: owner or admin reads"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'face-verifications'
    AND (name = auth.uid()::text || '/capture.jpg' OR public.is_admin())
  );
-- No DELETE policy: captures are removed by the purge-face-captures Edge Function.

-- ------------------------------------------------------------------------------
-- 6. start_face_verification
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.start_face_verification();
CREATE OR REPLACE FUNCTION public.start_face_verification()
RETURNS TABLE (session_id UUID, actions TEXT[], attempts_remaining INTEGER, status TEXT, expires_at TIMESTAMPTZ)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid      UUID := auth.uid();
  v_status   TEXT;
  v_photo    TEXT;
  v_attempts INTEGER;
  v_session  UUID := gen_random_uuid();
  v_actions  TEXT[];
  v_expires  TIMESTAMPTZ := now() + interval '3 minutes';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to verify your face.' USING ERRCODE = '42501';
  END IF;

  SELECT p.face_verification_status, public.profile_main_photo(p)
    INTO v_status, v_photo
    FROM public.profiles p WHERE p.id = v_uid
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found.' USING ERRCODE = 'P0002';
  END IF;
  IF v_photo IS NULL THEN
    RAISE EXCEPTION 'Upload your main profile photo first.' USING ERRCODE = 'TN010';
  END IF;
  IF v_status = 'verified' THEN
    RAISE EXCEPTION 'You are already verified.' USING ERRCODE = 'TN011';
  END IF;
  IF v_status = 'manual_review' THEN
    RAISE EXCEPTION 'Your scan is waiting for a manual review.' USING ERRCODE = 'TN012';
  END IF;

  INSERT INTO public.face_verification_sessions (user_id) VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT s.attempts INTO v_attempts
    FROM public.face_verification_sessions s WHERE s.user_id = v_uid FOR UPDATE;
  IF v_attempts >= 3 THEN
    RAISE EXCEPTION 'No attempts left.' USING ERRCODE = 'TN012';
  END IF;

  -- Two different actions in random order.
  SELECT array_agg(a ORDER BY r) INTO v_actions
  FROM (
    SELECT a, random() AS r
    FROM unnest(ARRAY['blink', 'turn_left', 'turn_right', 'smile']) AS a
    ORDER BY r
    LIMIT 2
  ) picked;

  UPDATE public.face_verification_sessions s
     SET session_id = v_session,
         challenge = v_actions,
         session_started_at = now(),
         session_expires_at = v_expires,
         session_completed_at = NULL,
         updated_at = now()
   WHERE s.user_id = v_uid;

  PERFORM set_config('trunest.face_writer', 'on', TRUE);
  UPDATE public.profiles SET face_verification_status = 'pending' WHERE id = v_uid;
  PERFORM set_config('trunest.face_writer', '', TRUE);

  RETURN QUERY SELECT v_session, v_actions, 3 - v_attempts, 'pending'::TEXT, v_expires;
END;
$$;
REVOKE ALL ON FUNCTION public.start_face_verification() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_face_verification() TO authenticated;

-- ------------------------------------------------------------------------------
-- 7. submit_face_verification: the server decides
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.submit_face_verification(UUID, DOUBLE PRECISION[], DOUBLE PRECISION[], TEXT, TEXT[]);
CREATE OR REPLACE FUNCTION public.submit_face_verification(
  p_session_id           UUID,
  p_capture_descriptor   DOUBLE PRECISION[],
  p_reference_descriptor DOUBLE PRECISION[],
  p_reference_photo_url  TEXT,
  p_completed_actions    TEXT[]
)
RETURNS TABLE (status TEXT, match_distance REAL, attempts_remaining INTEGER, reason TEXT)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_threshold  CONSTANT DOUBLE PRECISION := 0.50;
  c_min_secs   CONSTANT DOUBLE PRECISION := 2.0;  -- two actions can't be done faster
  v_uid        UUID := auth.uid();
  v_path       TEXT;
  s            public.face_verification_sessions%ROWTYPE;
  v_main_photo TEXT;
  v_distance   DOUBLE PRECISION;
  v_liveness   BOOLEAN;
  v_match      BOOLEAN := FALSE;
  v_reason     TEXT := NULL;
  v_status     TEXT;
  v_attempts   INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to verify your face.' USING ERRCODE = '42501';
  END IF;
  v_path := v_uid::text || '/capture.jpg';

  SELECT * INTO s FROM public.face_verification_sessions WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR s.session_id IS NULL OR s.session_id IS DISTINCT FROM p_session_id THEN
    RAISE EXCEPTION 'This scan session is not valid. Start a new scan.' USING ERRCODE = 'TN013';
  END IF;
  IF s.session_completed_at IS NOT NULL THEN
    RAISE EXCEPTION 'This scan was already submitted. Start a new scan.' USING ERRCODE = 'TN013';
  END IF;
  IF s.session_expires_at <= now() THEN
    RAISE EXCEPTION 'The scan took too long. Start a new scan.' USING ERRCODE = 'TN014';
  END IF;

  -- The capture must exist and have been written during this session.
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'face-verifications'
      AND o.name = v_path
      AND COALESCE(o.updated_at, o.created_at) >= s.session_started_at
  ) THEN
    RAISE EXCEPTION 'Upload the capture before submitting.' USING ERRCODE = 'TN015';
  END IF;

  SELECT public.profile_main_photo(p) INTO v_main_photo FROM public.profiles p WHERE p.id = v_uid;

  -- Liveness: exactly the issued actions, in order, and not impossibly fast.
  v_liveness := p_completed_actions IS NOT DISTINCT FROM s.challenge
                AND EXTRACT(EPOCH FROM (now() - s.session_started_at)) >= c_min_secs;

  IF NOT v_liveness THEN
    v_reason := 'liveness';
  ELSIF p_reference_photo_url IS DISTINCT FROM v_main_photo THEN
    v_reason := 'photo_changed';
  ELSIF p_capture_descriptor IS NULL OR p_reference_descriptor IS NULL THEN
    v_reason := 'no_face';
  ELSIF cardinality(p_capture_descriptor) <> 128 OR cardinality(p_reference_descriptor) <> 128 THEN
    RAISE EXCEPTION 'Face descriptors must have 128 values.' USING ERRCODE = '22023';
  ELSIF EXISTS (SELECT 1 FROM unnest(p_capture_descriptor || p_reference_descriptor) v
                WHERE v IS NULL OR v <> v OR abs(v) > 10) THEN  -- NULL / NaN / garbage
    RAISE EXCEPTION 'Face descriptors are malformed.' USING ERRCODE = '22023';
  ELSE
    SELECT sqrt(sum((a - b) ^ 2)) INTO v_distance
      FROM unnest(p_capture_descriptor, p_reference_descriptor) AS t(a, b);
    v_match := v_distance <= c_threshold;
    IF NOT v_match THEN
      v_reason := 'mismatch';
    END IF;
  END IF;

  IF v_match THEN
    v_status := 'verified';
    v_attempts := s.attempts;
  ELSE
    v_attempts := s.attempts + 1;
    v_status := CASE WHEN v_attempts >= 3 THEN 'manual_review' ELSE 'failed' END;
  END IF;

  UPDATE public.face_verification_sessions
     SET attempts = v_attempts,
         session_completed_at = now(),
         capture_path = v_path,
         capture_purged_at = NULL,
         reference_photo_url = v_main_photo,
         match_distance = v_distance::REAL,
         liveness_passed = v_liveness,
         -- manual_review waits for a human; the 30-day clock starts at their decision.
         decided_at = CASE WHEN v_status = 'manual_review' THEN NULL ELSE now() END,
         decided_by = NULL,
         review_note = NULL,
         updated_at = now()
   WHERE user_id = v_uid;

  PERFORM set_config('trunest.face_writer', 'on', TRUE);
  UPDATE public.profiles
     SET face_verification_status = v_status,
         face_verified_at = CASE WHEN v_status = 'verified' THEN now() ELSE NULL END
   WHERE id = v_uid;
  PERFORM set_config('trunest.face_writer', '', TRUE);

  RETURN QUERY SELECT v_status, v_distance::REAL, GREATEST(3 - v_attempts, 0), v_reason;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_face_verification(UUID, DOUBLE PRECISION[], DOUBLE PRECISION[], TEXT, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_face_verification(UUID, DOUBLE PRECISION[], DOUBLE PRECISION[], TEXT, TEXT[]) TO authenticated;

-- ------------------------------------------------------------------------------
-- 8. get_my_face_verification
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_my_face_verification();
CREATE OR REPLACE FUNCTION public.get_my_face_verification()
RETURNS TABLE (status TEXT, verified_at TIMESTAMPTZ, attempts_remaining INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.face_verification_status,
         p.face_verified_at,
         GREATEST(3 - COALESCE(s.attempts, 0), 0)
  FROM public.profiles p
  LEFT JOIN public.face_verification_sessions s ON s.user_id = p.id
  WHERE p.id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.get_my_face_verification() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_face_verification() TO authenticated;

-- ------------------------------------------------------------------------------
-- 9. Admin: queue + decision
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_face_review_queue();
CREATE OR REPLACE FUNCTION public.get_face_review_queue()
RETURNS TABLE (
  user_id UUID, name TEXT, email TEXT, locality TEXT,
  profile_photo_url TEXT, reference_photo_url TEXT, capture_path TEXT,
  match_distance REAL, liveness_passed BOOLEAN, attempts INTEGER, submitted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, p.name, p.email, p.locality,
         public.profile_main_photo(p), s.reference_photo_url, s.capture_path,
         s.match_distance, s.liveness_passed, s.attempts, s.session_completed_at
  FROM public.profiles p
  JOIN public.face_verification_sessions s ON s.user_id = p.id
  WHERE p.face_verification_status = 'manual_review'
  ORDER BY s.session_completed_at ASC NULLS LAST;
END;
$$;
REVOKE ALL ON FUNCTION public.get_face_review_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_face_review_queue() TO authenticated;

DROP FUNCTION IF EXISTS public.review_face_verification(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.review_face_verification(
  p_user_id  UUID,
  p_decision TEXT,
  p_note     TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only.' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('verified', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be verified or rejected.' USING ERRCODE = '22023';
  END IF;

  SELECT face_verification_status INTO v_status FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF v_status IS DISTINCT FROM 'manual_review' THEN
    RAISE EXCEPTION 'This person is not waiting for review.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.face_verification_sessions
     SET decided_at = now(),
         decided_by = auth.uid(),
         review_note = NULLIF(trim(COALESCE(p_note, '')), ''),
         -- A rejected person gets three fresh tries (and a human again after that).
         attempts = CASE WHEN p_decision = 'rejected' THEN 0 ELSE attempts END,
         session_id = NULL,
         challenge = NULL,
         updated_at = now()
   WHERE user_id = p_user_id;

  PERFORM set_config('trunest.face_writer', 'on', TRUE);
  UPDATE public.profiles
     SET face_verification_status = CASE WHEN p_decision = 'verified' THEN 'verified' ELSE 'failed' END,
         face_verified_at = CASE WHEN p_decision = 'verified' THEN now() ELSE NULL END
   WHERE id = p_user_id;
  PERFORM set_config('trunest.face_writer', '', TRUE);

  BEGIN
    INSERT INTO public.notifications (user_id, title, body, type, link)
    VALUES (
      p_user_id,
      CASE WHEN p_decision = 'verified' THEN 'You''re face verified' ELSE 'Face verification needs another try' END,
      CASE WHEN p_decision = 'verified'
           THEN 'A reviewer confirmed your scan. Flatmates and Homes are now open.'
           ELSE COALESCE(NULLIF(trim(COALESCE(p_note, '')), ''), 'A reviewer could not match your scan to your main photo. Please scan again in good light.')
      END,
      'system',
      CASE WHEN p_decision = 'verified' THEN '/discover' ELSE '/my-profile' END
    );
  EXCEPTION WHEN undefined_table OR undefined_column OR check_violation THEN
    NULL; -- notifications are a nice-to-have
  END;

  RETURN CASE WHEN p_decision = 'verified' THEN 'verified' ELSE 'failed' END;
END;
$$;
REVOKE ALL ON FUNCTION public.review_face_verification(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_face_verification(UUID, TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 10. 30-day capture purge (called by the purge-face-captures Edge Function)
-- ------------------------------------------------------------------------------
-- Due: 30 days after a decision; captures from abandoned scans 30 days after
-- upload. Never while a human review is pending.
DROP FUNCTION IF EXISTS public.face_captures_due_for_purge(INTEGER);
CREATE OR REPLACE FUNCTION public.face_captures_due_for_purge(p_limit INTEGER DEFAULT 500)
RETURNS TABLE (user_id UUID, capture_path TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH captures AS (
    SELECT o.name,
           split_part(o.name, '/', 1) AS owner_text,
           COALESCE(o.updated_at, o.created_at) AS written_at
    FROM storage.objects o
    WHERE o.bucket_id = 'face-verifications'
      AND split_part(o.name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  )
  SELECT c.owner_text::uuid, c.name
  FROM captures c
  LEFT JOIN public.face_verification_sessions s ON s.user_id::text = c.owner_text
  LEFT JOIN public.profiles p ON p.id::text = c.owner_text
  WHERE COALESCE(p.face_verification_status, '') <> 'manual_review'
    -- The clock starts at the decision on this capture, or at the upload if no
    -- decision was made after it (abandoned scan).
    AND (CASE WHEN s.decided_at IS NOT NULL AND c.written_at <= s.decided_at
              THEN s.decided_at
              ELSE c.written_at
         END) < now() - interval '30 days'
  LIMIT GREATEST(COALESCE(p_limit, 500), 1);
$$;
REVOKE ALL ON FUNCTION public.face_captures_due_for_purge(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.face_captures_due_for_purge(INTEGER) TO service_role;

DROP FUNCTION IF EXISTS public.mark_face_captures_purged(UUID[]);
CREATE OR REPLACE FUNCTION public.mark_face_captures_purged(p_user_ids UUID[])
RETURNS INTEGER
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH done AS (
    UPDATE public.face_verification_sessions
       SET capture_path = NULL, capture_purged_at = now(), updated_at = now()
     WHERE user_id = ANY (p_user_ids)
    RETURNING 1
  )
  SELECT COUNT(*)::INTEGER FROM done;
$$;
REVOKE ALL ON FUNCTION public.mark_face_captures_purged(UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_face_captures_purged(UUID[]) TO service_role;
