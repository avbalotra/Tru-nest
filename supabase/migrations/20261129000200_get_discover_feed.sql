-- ==============================================================================
-- NESTR · Paginated discover feed in one round trip
-- Migration: 20261129000200_get_discover_feed.sql
--
-- Replaces: fetch ALL profiles -> paginate in memory -> getLifestyle() per profile
-- (N+1). Returns one page of PII-free profiles (public_profiles) with their
-- lifestyle row, excluding the caller, anyone the caller already liked/passed,
-- and anyone in a blocked connection with the caller.
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_onboarded_created
  ON public.profiles (created_at DESC) WHERE onboarding_completed = TRUE;
CREATE INDEX IF NOT EXISTS idx_matches_user_target
  ON public.matches (user_id, target_user_id);

DROP FUNCTION IF EXISTS public.get_discover_feed(INTEGER, INTEGER, TEXT);
CREATE OR REPLACE FUNCTION public.get_discover_feed(
  p_limit  INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0,
  p_city   TEXT    DEFAULT NULL
)
RETURNS TABLE (profile JSONB, lifestyle JSONB, total_count BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER  -- public_profiles is readable; matches/connections RLS scope to the caller
SET search_path = public
AS $$
  WITH me AS (SELECT auth.uid() AS id),
  candidates AS (
    SELECT pp.*
    FROM public.public_profiles pp, me
    WHERE me.id IS NOT NULL
      AND pp.onboarding_completed = TRUE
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
    to_jsonb(c.*)              AS profile,
    to_jsonb(lp.*)             AS lifestyle,
    COUNT(*) OVER ()           AS total_count
  FROM candidates c
  LEFT JOIN public.lifestyle_preferences lp ON lp.profile_id = c.id
  ORDER BY c.created_at DESC, c.id
  LIMIT  LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

REVOKE ALL ON FUNCTION public.get_discover_feed(INTEGER, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_discover_feed(INTEGER, INTEGER, TEXT) TO authenticated;
