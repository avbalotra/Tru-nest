-- ==============================================================================
-- Tru-Nest · Require face verification for Flatmates and Homes (API side)
-- Migration: 20261204000100_require_face_verification.sql
-- Requires:  20261204000000_face_verification.sql
--            20261129000100_public_profiles_view.sql
--            20261129000200_get_discover_feed.sql
--
-- The app's route guard hides /discover and /explore from unverified people.
-- This migration makes the API refuse the same data, so the guard can't be
-- skipped by calling Supabase directly:
--   1. get_discover_feed raises TN020 for callers who aren't face verified, and
--      only returns people who are face verified themselves.
--   2. property_listings: other people's listings are only readable by face
--      verified callers. Owners always see their own.
--   3. public_profiles: exposes face_verification_status / face_verified_at for
--      badges, and unverified callers only see themselves and people they
--      already have a like, connection, conversation or viewing request with
--      (so existing chats keep working, but nobody can browse everyone without
--      verifying).
-- ==============================================================================

DO $$
BEGIN
  IF to_regprocedure('public.is_face_verified()') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261204000000_face_verification.sql before this migration.';
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- Helper: does the caller already know this person?
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_relationship_with(p_other UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.matches m
            WHERE (m.user_id = auth.uid() AND m.target_user_id = p_other)
               OR (m.user_id = p_other AND m.target_user_id = auth.uid()))
    OR EXISTS (SELECT 1 FROM public.connections c
               WHERE (c.user_a_id = auth.uid() AND c.user_b_id = p_other)
                  OR (c.user_b_id = auth.uid() AND c.user_a_id = p_other))
    OR EXISTS (SELECT 1 FROM public.conversation_members me
               JOIN public.conversation_members them ON them.conversation_id = me.conversation_id
               WHERE me.profile_id = auth.uid() AND them.profile_id = p_other)
    OR EXISTS (SELECT 1 FROM public.conversation_participants me
               JOIN public.conversation_participants them ON them.conversation_id = me.conversation_id
               WHERE me.user_id = auth.uid() AND them.user_id = p_other)
    OR EXISTS (SELECT 1 FROM public.viewing_requests v
               WHERE (v.requester_id = auth.uid() AND v.host_id = p_other)
                  OR (v.host_id = auth.uid() AND v.requester_id = p_other))
  );
$$;
REVOKE ALL ON FUNCTION public.has_relationship_with(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_relationship_with(UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 1. public_profiles: add face columns, hide strangers from unverified callers
-- ------------------------------------------------------------------------------
-- get_discover_feed depends on the view, so drop it first and recreate below.
DROP FUNCTION IF EXISTS public.get_discover_feed(INTEGER, INTEGER, TEXT);
DROP VIEW IF EXISTS public.public_profiles;
CREATE VIEW public.public_profiles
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
  p.updated_at
FROM public.profiles p
WHERE p.id = auth.uid()
   OR public.is_face_verified()
   OR public.is_admin()
   OR public.has_relationship_with(p.id);

COMMENT ON VIEW public.public_profiles IS
  'PII-free projection of profiles for other residents. Unverified callers only see themselves and people they already know. Never add email, phone, date_of_birth, KYC paths, is_admin, face match data or capture paths here.';

REVOKE ALL ON public.public_profiles FROM PUBLIC, anon;
GRANT SELECT ON public.public_profiles TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. get_discover_feed: verified callers only, verified people only
-- ------------------------------------------------------------------------------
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
-- 3. property_listings: other people's listings need a verified caller
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone authenticated can view available property listings" ON public.property_listings;
DROP POLICY IF EXISTS "Verified residents can view available property listings" ON public.property_listings;
CREATE POLICY "Verified residents can view available property listings"
  ON public.property_listings FOR SELECT
  TO authenticated
  USING (
    auth.uid() = owner_id
    OR (is_available = TRUE AND public.is_face_verified())
  );
