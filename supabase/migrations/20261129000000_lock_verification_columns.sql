-- ==============================================================================
-- NESTR · Lock trust / verification columns against self-escalation
-- Migration: 20261129000000_lock_verification_columns.sql
--
-- Problem: "Users can update their own profile" lets a user UPDATE any column of
-- their own row, and prevent_self_verification() only guarded is_verified. A user
-- could therefore grant themselves is_admin, identity_verified, verified_institution,
-- etc. The same applied to property_listings verification columns.
--
-- Rules enforced here (BEFORE INSERT OR UPDATE triggers):
--   * Trusted callers (service_role JWT, or a direct DB session such as the SQL
--     editor / migrations, i.e. not coming through PostgREST) may change anything.
--   * is_admin may ONLY be changed by trusted callers (admins cannot mint admins).
--   * Other verification columns may be changed by public.is_admin() users.
--   * Regular owners may only move a status column INTO a "pending" state
--     (submitting KYC / a listing for review). Everything else raises.
--   * On INSERT by a regular user, the locked columns must hold their defaults
--     (or a pending state).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0a. Make sure every column the triggers reference exists (several earlier
--     migrations may not have been applied in every environment).
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS identity_verification_status TEXT NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS verified_institution TEXT,
  ADD COLUMN IF NOT EXISTS institution_verified_at TIMESTAMPTZ;

ALTER TABLE public.property_listings
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS space_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS space_verification_status TEXT NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS listing_verification_status TEXT NOT NULL DEFAULT 'pending_kyc',
  ADD COLUMN IF NOT EXISTS inspection_meeting_link TEXT;

-- ------------------------------------------------------------------------------
-- 0b. Helper: is the current caller trusted (service_role or direct DB session)?
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_trusted_caller()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT
    COALESCE(auth.jwt() ->> 'role', '') = 'service_role'
    -- PostgREST connects as "authenticator" then SET ROLEs; SQL editor / psql /
    -- migrations connect directly as postgres / supabase_admin.
    OR session_user NOT IN ('authenticator', 'anon', 'authenticated');
$$;

REVOKE ALL ON FUNCTION public.is_trusted_caller() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_trusted_caller() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 1. profiles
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
BEGIN
  IF v_trusted THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.is_admin, FALSE) THEN
      RAISE EXCEPTION 'is_admin can only be set by the platform (service_role).' USING ERRCODE = '42501';
    END IF;
    IF NOT v_admin AND (
         COALESCE(NEW.is_verified, FALSE)
      OR COALESCE(NEW.identity_verified, FALSE)
      OR NEW.verified_institution IS NOT NULL
      OR NEW.institution_verified_at IS NOT NULL
      OR COALESCE(NEW.identity_verification_status, 'unverified') NOT IN ('unverified', 'pending')
      OR COALESCE(NEW.verification_status, 'unverified') NOT IN ('unverified', 'not_verified', 'pending')
    ) THEN
      RAISE EXCEPTION 'Verification fields can only be set by NESTR administrators.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE ------------------------------------------------------------------
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    RAISE EXCEPTION 'is_admin can only be changed by the platform (service_role).' USING ERRCODE = '42501';
  END IF;

  IF v_admin THEN
    RETURN NEW;
  END IF;

  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.identity_verified IS DISTINCT FROM OLD.identity_verified
     OR NEW.verified_institution IS DISTINCT FROM OLD.verified_institution
     OR NEW.institution_verified_at IS DISTINCT FROM OLD.institution_verified_at
  THEN
    RAISE EXCEPTION 'Only NESTR administrators can modify verification status.' USING ERRCODE = '42501';
  END IF;

  -- Owners may submit for review (-> pending) from a non-verified state only.
  IF NEW.identity_verification_status IS DISTINCT FROM OLD.identity_verification_status
     AND NOT (NEW.identity_verification_status = 'pending'
              AND COALESCE(OLD.identity_verification_status, 'unverified') IN ('unverified', 'rejected', 'pending'))
  THEN
    RAISE EXCEPTION 'Only NESTR administrators can modify identity verification status.' USING ERRCODE = '42501';
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NOT (NEW.verification_status = 'pending'
              AND COALESCE(OLD.verification_status, 'unverified') IN ('unverified', 'not_verified', 'rejected', 'pending'))
  THEN
    RAISE EXCEPTION 'Only NESTR administrators can modify verification status.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_profile_verification_security ON public.profiles;
DROP TRIGGER IF EXISTS guard_profile_verification_columns ON public.profiles;
CREATE TRIGGER guard_profile_verification_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_verification_columns();

-- Admins need an UPDATE policy to approve/reject other users' KYC from the
-- client (previously no policy allowed it, so approvals updated 0 rows).
DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Owners' own-row policy gets an explicit WITH CHECK so the id cannot be moved.
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- 2. property_listings
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_property_verification_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_trusted_caller() OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.is_verified, FALSE)
       OR COALESCE(NEW.space_verified, FALSE)
       OR COALESCE(NEW.space_verification_status, 'unverified') NOT IN ('unverified', 'pending')
       OR COALESCE(NEW.listing_verification_status, 'pending_kyc') NOT IN ('pending_kyc', 'pending_inspection')
       OR NEW.inspection_meeting_link IS NOT NULL
    THEN
      RAISE EXCEPTION 'Listing verification fields can only be set by NESTR administrators.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE ------------------------------------------------------------------
  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.space_verified IS DISTINCT FROM OLD.space_verified
     OR NEW.inspection_meeting_link IS DISTINCT FROM OLD.inspection_meeting_link
  THEN
    RAISE EXCEPTION 'Only NESTR administrators can modify listing verification.' USING ERRCODE = '42501';
  END IF;

  -- Hosts may (re)submit for review; they may not mark anything verified/rejected.
  IF NEW.space_verification_status IS DISTINCT FROM OLD.space_verification_status
     AND NOT (NEW.space_verification_status = 'pending'
              AND COALESCE(OLD.space_verification_status, 'unverified') IN ('unverified', 'rejected', 'pending'))
  THEN
    RAISE EXCEPTION 'Only NESTR administrators can modify space verification status.' USING ERRCODE = '42501';
  END IF;

  IF NEW.listing_verification_status IS DISTINCT FROM OLD.listing_verification_status
     AND NOT (NEW.listing_verification_status IN ('pending_kyc', 'pending_inspection')
              AND COALESCE(OLD.listing_verification_status, 'pending_kyc') IN ('pending_kyc', 'pending_inspection', 'rejected'))
  THEN
    RAISE EXCEPTION 'Only NESTR administrators can modify listing verification status.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_property_verification_security ON public.property_listings;
DROP TRIGGER IF EXISTS guard_property_verification_columns ON public.property_listings;
CREATE TRIGGER guard_property_verification_columns
  BEFORE INSERT OR UPDATE ON public.property_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_property_verification_columns();

DROP POLICY IF EXISTS "Admins can update any property listing" ON public.property_listings;
CREATE POLICY "Admins can update any property listing"
  ON public.property_listings FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Legacy function no longer referenced by any trigger.
DROP FUNCTION IF EXISTS public.prevent_self_verification();
