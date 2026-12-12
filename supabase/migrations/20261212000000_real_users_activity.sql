-- ==============================================================================
-- Tru-Nest · Real users see each other: feed rules, likes, activity, realtime
-- Migration: 20261212000000_real_users_activity.sql
-- Requires:  20261204000100_require_face_verification.sql
--            20261203000000_start_conversation.sql
--
-- Safe to run more than once.
--
--   1. Online status: private user_activity table + touch_last_active() RPC.
--      profiles.show_activity_status lets people hide it; the view enforces it.
--   2. public_profiles gains last_active_at (NULL when hidden). Same columns
--      otherwise; still no email, phone, date of birth or face-scan data.
--   3. get_discover_feed: real people only, face verified, onboarded, with all
--      6 photos, in the caller's city (same TN020 gate as before).
--   4. "X likes you" notification: once per pair, never for blocked pairs, never
--      when the like makes a mutual match (check_mutual_match notifies then),
--      never for passes.
--   5. get_likes_you(): people who liked me that I haven't decided on.
--   6. notifications joins the supabase_realtime publication (no earlier
--      migration added it, so live notifications never arrived).
-- ==============================================================================

DO $$
BEGIN
  IF to_regprocedure('public.is_face_verified()') IS NULL
     OR to_regprocedure('public.has_relationship_with(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261204000100_require_face_verification.sql before this migration.';
  END IF;
  IF to_regprocedure('public.start_conversation(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261203000000_start_conversation.sql before this migration.';
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 1. Online status
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS show_activity_status BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN public.profiles.show_activity_status IS
  'When FALSE, public_profiles.last_active_at is NULL for everyone else.';

-- Kept out of profiles so the heartbeat doesn't bump profiles.updated_at.
CREATE TABLE IF NOT EXISTS public.user_activity (
  profile_id     UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_activity ENABLE ROW LEVEL SECURITY;
-- No policies: only touch_last_active() writes it and only the view reads it.
REVOKE ALL ON public.user_activity FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.user_activity IS
  'Private. Last time each person had the app open. Read through public_profiles (respects show_activity_status).';

CREATE OR REPLACE FUNCTION public.touch_last_active()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me UUID := auth.uid();
BEGIN
  IF v_me IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_me) THEN
    RETURN;
  END IF;
  INSERT INTO public.user_activity (profile_id, last_active_at)
  VALUES (v_me, now())
  ON CONFLICT (profile_id) DO UPDATE
    SET last_active_at = EXCLUDED.last_active_at
    -- Server-side rate limit: at most one write a minute per person.
    WHERE public.user_activity.last_active_at < now() - interval '60 seconds';
END;
$$;

REVOKE ALL ON FUNCTION public.touch_last_active() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.touch_last_active() TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. public_profiles + last_active_at
--    Same columns, order, filter and options as 20261204000100; one column added
--    at the end, so CREATE OR REPLACE keeps get_discover_feed and grants intact.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_profiles
WITH (security_barrier = true, security_invoker = false)
AS
SELECT
  p.id,
  p.name,
  p.age,
  p.gender,
  p.profession,
  p.company,
  p.city,
  p.locality,
  p.budget,
  p.move_in_date,
  p.about,
  p.image_url,
  p.photos,
  p.photo_urls,
  p.interests,
  p.three_words,
  p.match_preferences,
  p.has_room,
  p.role_mode,
  p.preferred_gender,
  p.onboarding_completed,
  p.is_demo,
  p.is_verified,
  p.identity_verified,
  p.verified_institution,
  p.face_verification_status,
  p.face_verified_at,
  p.created_at,
  p.updated_at,
  CASE WHEN p.show_activity_status OR p.id = auth.uid() THEN ua.last_active_at END AS last_active_at
FROM public.profiles p
LEFT JOIN public.user_activity ua ON ua.profile_id = p.id
WHERE p.id = auth.uid()
   OR public.is_face_verified()
   OR public.is_admin()
   OR public.has_relationship_with(p.id);

COMMENT ON VIEW public.public_profiles IS
  'PII-free projection of profiles for other residents. Unverified callers only see themselves and people they already know. last_active_at is NULL when the person hides their activity. Never add email, phone, date_of_birth, KYC paths, is_admin, face match data or capture paths here.';

REVOKE ALL ON public.public_profiles FROM PUBLIC, anon;
GRANT SELECT ON public.public_profiles TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. get_discover_feed: who real people can see
-- ------------------------------------------------------------------------------
-- Photos that count: photo_urls if set, else photos (same rule as the app).
CREATE OR REPLACE FUNCTION public.profile_photo_count(p_photo_urls TEXT[], p_photos TEXT[])
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT count(*)::INTEGER
  FROM unnest(CASE WHEN COALESCE(array_length(p_photo_urls, 1), 0) > 0 THEN p_photo_urls ELSE p_photos END) AS u(url)
  WHERE NULLIF(btrim(u.url), '') IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.get_discover_feed(
  p_limit  INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0,
  p_city   TEXT    DEFAULT NULL
)
RETURNS TABLE (profile JSONB, lifestyle JSONB, total_count BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER  -- public_profiles is readable; matches/connections RLS scope to the caller
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to see flatmates.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_face_verified() THEN
    RAISE EXCEPTION 'Verify your face to see flatmates.' USING ERRCODE = 'TN020';
  END IF;

  RETURN QUERY
  WITH me AS (SELECT auth.uid() AS id),
  candidates AS (
    SELECT pp.*
    FROM public.public_profiles pp, me
    WHERE pp.onboarding_completed = TRUE
      AND pp.face_verification_status = 'verified'
      AND COALESCE(pp.is_demo, FALSE) = FALSE
      AND public.profile_photo_count(pp.photo_urls, pp.photos) >= 6
      AND pp.id <> me.id
      AND (p_city IS NULL OR p_city IN ('', 'All', 'All Cities') OR pp.city ILIKE p_city)
      AND NOT EXISTS (
        SELECT 1 FROM public.matches m
        WHERE m.user_id = me.id AND m.target_user_id = pp.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.connections c
        WHERE c.status = 'blocked'
          AND ((c.user_a_id = me.id AND c.user_b_id = pp.id)
            OR (c.user_b_id = me.id AND c.user_a_id = pp.id))
      )
  )
  SELECT
    to_jsonb(c.*),
    to_jsonb(lp.*),
    COUNT(*) OVER ()
  FROM candidates c
  LEFT JOIN public.lifestyle_preferences lp ON lp.profile_id = c.id
  ORDER BY c.created_at DESC, c.id
  LIMIT  LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$$;

REVOKE ALL ON FUNCTION public.get_discover_feed(INTEGER, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_discover_feed(INTEGER, INTEGER, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. "X likes you" notifications
-- ------------------------------------------------------------------------------
-- Allow the 'like' type (keeps the four existing ones).
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.notifications'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%type%'
  LOOP
    EXECUTE format('ALTER TABLE public.notifications DROP CONSTRAINT %I', r.conname);
  END LOOP;
  ALTER TABLE public.notifications
    ADD CONSTRAINT notifications_type_check
    CHECK (type IN ('match', 'message', 'viewing', 'system', 'like'));
END $$;

-- One notification per (liker, target) pair, ever.
CREATE TABLE IF NOT EXISTS public.like_notifications (
  liker_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (liker_id, target_id)
);
ALTER TABLE public.like_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.like_notifications FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_like()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
BEGIN
  -- Only likes. A pass never produces anything the other person can see.
  IF NEW.status NOT IN ('liked', 'superliked') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('liked', 'superliked') THEN
    RETURN NEW;
  END IF;

  -- The target already decided on the liker: a like back is a mutual match
  -- (check_mutual_match notifies both), and a pass must stay invisible.
  IF EXISTS (
    SELECT 1 FROM public.matches r
    WHERE r.user_id = NEW.target_user_id AND r.target_user_id = NEW.user_id
  ) THEN
    RETURN NEW;
  END IF;

  -- Never between blocked people.
  IF EXISTS (
    SELECT 1 FROM public.connections c
    WHERE c.status = 'blocked'
      AND c.user_a_id = LEAST(NEW.user_id, NEW.target_user_id)
      AND c.user_b_id = GREATEST(NEW.user_id, NEW.target_user_id)
  ) THEN
    RETURN NEW;
  END IF;

  -- Real, verified, onboarded likers only (stops API-only spam from unverified accounts).
  SELECT p.name INTO v_name
  FROM public.profiles p
  WHERE p.id = NEW.user_id
    AND p.face_verification_status = 'verified'
    AND p.onboarding_completed = TRUE
    AND COALESCE(p.is_demo, FALSE) = FALSE;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles t WHERE t.id = NEW.target_user_id AND COALESCE(t.is_demo, FALSE) = FALSE) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.like_notifications (liker_id, target_id)
  VALUES (NEW.user_id, NEW.target_user_id)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN NEW; -- already told once
  END IF;

  INSERT INTO public.notifications (user_id, title, body, type, link)
  VALUES (
    NEW.target_user_id,
    COALESCE(NULLIF(split_part(btrim(v_name), ' ', 1), ''), 'Someone') || ' likes you',
    'Open their profile to like them back or pass.',
    'like',
    '/profile/' || NEW.user_id::TEXT || '?from=likes'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_like() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_match_notify_like ON public.matches;
CREATE TRIGGER on_match_notify_like
  AFTER INSERT OR UPDATE OF status ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.notify_like();

-- The base schema's mutual-match trigger is SECURITY DEFINER without a pinned
-- search_path; pin it (behaviour unchanged).
DO $$
BEGIN
  IF to_regprocedure('public.check_mutual_match()') IS NOT NULL THEN
    ALTER FUNCTION public.check_mutual_match() SET search_path = public;
    REVOKE ALL ON FUNCTION public.check_mutual_match() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. Likes you: real people who liked me and that I haven't liked or passed
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_likes_you(p_limit INTEGER DEFAULT 50)
RETURNS TABLE (profile JSONB, liked_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER  -- matches RLS only shows my own decisions; this reads likes aimed at me
SET search_path = public
AS $$
  SELECT to_jsonb(pp.*), m.created_at
  FROM public.matches m
  -- public_profiles applies its own visibility rules and hides PII
  JOIN public.public_profiles pp ON pp.id = m.user_id
  WHERE auth.uid() IS NOT NULL
    AND m.target_user_id = auth.uid()
    AND m.status IN ('liked', 'superliked')
    AND pp.onboarding_completed = TRUE
    AND pp.face_verification_status = 'verified'
    AND COALESCE(pp.is_demo, FALSE) = FALSE
    AND NOT EXISTS (
      SELECT 1 FROM public.matches mine
      WHERE mine.user_id = auth.uid() AND mine.target_user_id = m.user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.connections c
      WHERE c.status = 'blocked'
        AND c.user_a_id = LEAST(auth.uid(), m.user_id)
        AND c.user_b_id = GREATEST(auth.uid(), m.user_id)
    )
  ORDER BY m.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
$$;

REVOKE ALL ON FUNCTION public.get_likes_you(INTEGER) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_likes_you(INTEGER) TO authenticated;

CREATE INDEX IF NOT EXISTS idx_matches_target_status
  ON public.matches (target_user_id, status);

-- ------------------------------------------------------------------------------
-- 6. Live notifications
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
    -- Already added by 20261129000300; repeated so this file stands on its own.
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
  END IF;
END $$;
