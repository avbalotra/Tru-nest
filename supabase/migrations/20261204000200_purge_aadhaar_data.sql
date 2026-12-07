-- ==============================================================================
-- Tru-Nest · Purge stored Aadhaar data (REVIEW BEFORE RUNNING)
-- Migration: 20261204000200_purge_aadhaar_data.sql
--
-- The app no longer reads or writes any aadhaar_* field (face verification
-- replaced ID documents). This migration removes the data we already hold.
-- It does NOT drop any column; that can come later once nothing references them.
--
-- What it does, in one transaction:
--   1. Copies every Aadhaar / ID-document storage path into
--      public.aadhaar_purge_manifest (private: RLS on, no policies), so the list
--      survives the next step.
--   2. Sets profiles.aadhaar_last4 and profiles.aadhaar_doc_path to NULL.
--   3. Prints the paths to delete.
--
-- What it does NOT do: delete the files. Supabase blocks deleting storage
-- objects from SQL (and doing so would leave the files behind anyway). After it
-- runs, delete the listed objects from the "kyc-verifications" bucket with the
-- dashboard (Storage -> kyc-verifications -> select -> Delete) or the API:
--     supabase.storage.from('kyc-verifications').remove(paths)
-- then:  DELETE FROM public.aadhaar_purge_manifest;  (or DROP TABLE it)
--
-- id_proof_path held the SAME uploaded file as aadhaar_doc_path for Aadhaar
-- uploads (and a student / work ID otherwise). The ID flow is gone, so those
-- files are listed too. Nulling id_proof_path / selfie_path is left commented
-- out below for you to decide.
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.aadhaar_purge_manifest (
  id           BIGSERIAL PRIMARY KEY,
  user_id      UUID NOT NULL,
  bucket_id    TEXT NOT NULL DEFAULT 'kyc-verifications',
  storage_path TEXT NOT NULL,
  source       TEXT NOT NULL,  -- which profiles column held the path
  listed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bucket_id, storage_path)
);
ALTER TABLE public.aadhaar_purge_manifest ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aadhaar_purge_manifest FROM PUBLIC, anon, authenticated;

-- 1. Paths recorded on profiles
INSERT INTO public.aadhaar_purge_manifest (user_id, storage_path, source)
SELECT id, aadhaar_doc_path, 'profiles.aadhaar_doc_path'
FROM public.profiles WHERE NULLIF(aadhaar_doc_path, '') IS NOT NULL
ON CONFLICT (bucket_id, storage_path) DO NOTHING;

INSERT INTO public.aadhaar_purge_manifest (user_id, storage_path, source)
SELECT id, id_proof_path, 'profiles.id_proof_path'
FROM public.profiles WHERE NULLIF(id_proof_path, '') IS NOT NULL
ON CONFLICT (bucket_id, storage_path) DO NOTHING;

-- 2. Files the old client uploaded under fixed names, even if a profile row no
--    longer points at them ("<uid>/masked_aadhaar.webp|pdf").
INSERT INTO public.aadhaar_purge_manifest (user_id, storage_path, source)
SELECT (split_part(o.name, '/', 1))::uuid, o.name, 'storage.objects'
FROM storage.objects o
WHERE o.bucket_id = 'kyc-verifications'
  AND o.name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/masked_aadhaar\.(webp|pdf|jpe?g|png)$'
ON CONFLICT (bucket_id, storage_path) DO NOTHING;

-- 3. Null the Aadhaar columns (the columns themselves stay).
UPDATE public.profiles
   SET aadhaar_last4 = NULL,
       aadhaar_doc_path = NULL
 WHERE aadhaar_last4 IS NOT NULL
    OR aadhaar_doc_path IS NOT NULL;

-- Optional, decide before running:
-- UPDATE public.profiles SET id_proof_path = NULL WHERE id_proof_path IS NOT NULL;
-- UPDATE public.profiles SET selfie_path   = NULL WHERE selfie_path   IS NOT NULL;

COMMIT;

-- 4. The list of files to delete from storage
SELECT bucket_id, storage_path, source, user_id
FROM public.aadhaar_purge_manifest
ORDER BY user_id, storage_path;
