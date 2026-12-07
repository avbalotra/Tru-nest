-- ==============================================================================
-- NESTR · Stop leaking PII through profiles
-- Migration: 20261129000100_public_profiles_view.sql
--
-- Problem: "Public profiles are viewable by authenticated users" USING (TRUE) plus
-- client select('*') exposed email, phone, date_of_birth, aadhaar_last4,
-- selfie_path, aadhaar_doc_path, id_proof_path, verification_video_url, is_admin...
-- to every signed-in user.
--
-- Fix:
--   * public.public_profiles — a view with ONLY the columns other residents need.
--     It runs with the view owner's rights (security_invoker = false), so it is
--     readable even though the base table is now owner/admin-only. Embedding via
--     PostgREST works because the view exposes profiles.id (FKs are inferred).
--   * Base table SELECT is restricted to the owner or an admin.
-- ==============================================================================

-- Columns the view references (some come from migrations that may not have run).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS photos TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS photo_urls TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS interests TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS three_words TEXT[],
  ADD COLUMN IF NOT EXISTS match_preferences JSONB,
  ADD COLUMN IF NOT EXISTS has_room BOOLEAN,
  ADD COLUMN IF NOT EXISTS role_mode TEXT,
  ADD COLUMN IF NOT EXISTS preferred_gender TEXT,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verified_institution TEXT;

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
  p.created_at,
  p.updated_at
FROM public.profiles p;

COMMENT ON VIEW public.public_profiles IS
  'PII-free projection of profiles for other residents. Never add email, phone, date_of_birth, KYC paths, aadhaar_*, is_admin or verification_video_url here.';

REVOKE ALL ON public.public_profiles FROM PUBLIC, anon;
GRANT SELECT ON public.public_profiles TO authenticated, service_role;

-- Base table: owner or admin only.
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile or admins all" ON public.profiles;
CREATE POLICY "Users can view own profile or admins all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_admin());
