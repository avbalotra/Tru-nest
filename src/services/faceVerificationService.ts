/**
 * Face verification: thin client over the SECURITY DEFINER RPCs in
 * supabase/migrations/20261204000000_face_verification.sql.
 *
 * The client never writes face_verification_status itself (the DB refuses it);
 * it uploads one capture and asks the server for a verdict.
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { ENABLE_SAMPLE_DATA, isDemoProfile } from '../data/sampleData';
import { readJson, writeJson } from './demoStore';
import type { FaceVerificationStatus } from '../types/database.types';
import type { LivenessAction } from '../lib/face/config';

export type FaceStatus = FaceVerificationStatus | null;

export interface FaceState {
  status: FaceStatus;
  verifiedAt: string | null;
  attemptsRemaining: number;
}

export interface FaceSession {
  sessionId: string;
  actions: LivenessAction[];
  attemptsRemaining: number;
  expiresAt: string;
}

export interface FaceVerdict {
  status: FaceVerificationStatus;
  matchDistance: number | null;
  attemptsRemaining: number;
  /** liveness | mismatch | no_face | photo_changed, or null when verified */
  reason: string | null;
}

export interface FaceReviewItem {
  userId: string;
  name: string;
  email: string | null;
  locality: string | null;
  profilePhotoUrl: string | null;
  referencePhotoUrl: string | null;
  capturePath: string | null;
  matchDistance: number | null;
  livenessPassed: boolean | null;
  attempts: number;
  submittedAt: string | null;
}

export type FaceErrorCode =
  | 'no_main_photo'
  | 'already_verified'
  | 'locked'
  | 'session_invalid'
  | 'session_expired'
  | 'capture_missing'
  | 'unavailable'
  | 'unknown';

export class FaceServiceError extends Error {
  constructor(public code: FaceErrorCode, message: string) {
    super(message);
  }
}

const BUCKET = 'face-verifications';
/** Raised by get_discover_feed for callers who aren't face verified. */
export const FACE_GATE_ERROR_CODE = 'TN020';

interface PgError {
  code?: string;
  message?: string;
}

function toFaceError(err: PgError | null | undefined): FaceServiceError {
  const code = err?.code || '';
  const message = err?.message || 'Something went wrong. Please try again.';
  const map: Record<string, FaceErrorCode> = {
    TN010: 'no_main_photo',
    TN011: 'already_verified',
    TN012: 'locked',
    TN013: 'session_invalid',
    TN014: 'session_expired',
    TN015: 'capture_missing',
    // Function or column missing: the migrations haven't been applied yet.
    PGRST202: 'unavailable',
    '42883': 'unavailable',
    '42703': 'unavailable',
  };
  return new FaceServiceError(map[code] || 'unknown', message);
}

/** The photo faces are matched against. Mirrors public.profile_main_photo() in SQL. */
export function getMainPhoto(profile: { photo_urls?: string[] | null; photos?: string[] | null; image_url?: string | null } | null | undefined): string | null {
  if (!profile) return null;
  return profile.photo_urls?.[0] || profile.photos?.[0] || profile.image_url || null;
}

/** Badge / listing check for any profile row. Demo people count as verified in demo mode. */
export function isFaceVerifiedProfile(profile: { id?: string | null; face_verification_status?: string | null } | null | undefined): boolean {
  if (!profile) return false;
  return profile.face_verification_status === 'verified' || isDemoProfile(profile.id);
}

export function isFaceGateError(err: PgError | null | undefined): boolean {
  return err?.code === FACE_GATE_ERROR_CODE;
}

// ---------------------------------------------------------------------------
// Demo mode: the simulated scan is remembered in this browser only.
// ---------------------------------------------------------------------------
const demoKey = (userId: string) => `trunest_demo_face:${userId}`;

export function readDemoFace(userId: string | null | undefined): { verifiedAt: string } | null {
  if (!ENABLE_SAMPLE_DATA || !userId) return null;
  return readJson<{ verifiedAt: string } | null>(demoKey(userId), null);
}

export function writeDemoFace(userId: string): string {
  const verifiedAt = new Date().toISOString();
  writeJson(demoKey(userId), { verifiedAt });
  return verifiedAt;
}

export function clearDemoFace(userId: string): void {
  try {
    localStorage.removeItem(demoKey(userId));
  } catch {
    // storage blocked: nothing to clear
  }
}

// ---------------------------------------------------------------------------
// Server calls
// ---------------------------------------------------------------------------
export const faceVerificationService = {
  async getMyState(): Promise<FaceState | null> {
    if (!isSupabaseConfigured) return null;
    const { data, error } = await supabase.rpc('get_my_face_verification');
    if (error) {
      console.warn('Face verification status unavailable:', error.message);
      return null;
    }
    const row = data?.[0];
    if (!row) return null;
    return { status: row.status, verifiedAt: row.verified_at, attemptsRemaining: row.attempts_remaining };
  },

  /** Fresh read of the main photo (the gallery writes it straight to the DB). */
  async getMainPhotoUrl(userId: string): Promise<string | null> {
    if (!isSupabaseConfigured) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('photo_urls, photos, image_url')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.warn('Could not read main photo:', error.message);
      return null;
    }
    return getMainPhoto(data);
  },

  async startSession(): Promise<FaceSession> {
    if (!isSupabaseConfigured) throw new FaceServiceError('unavailable', 'Verification service is not configured.');
    const { data, error } = await supabase.rpc('start_face_verification');
    if (error || !data?.[0]) throw toFaceError(error);
    const row = data[0];
    return {
      sessionId: row.session_id,
      actions: row.actions as LivenessAction[],
      attemptsRemaining: row.attempts_remaining,
      expiresAt: row.expires_at,
    };
  },

  async uploadCapture(userId: string, capture: Blob): Promise<void> {
    const { error } = await supabase.storage.from(BUCKET).upload(`${userId}/capture.jpg`, capture, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '0',
    });
    if (error) {
      throw new FaceServiceError('capture_missing', 'We could not upload your scan. Check your connection and try again.');
    }
  },

  async submit(params: {
    sessionId: string;
    captureDescriptor: number[] | null;
    referenceDescriptor: number[] | null;
    referencePhotoUrl: string;
    completedActions: LivenessAction[];
  }): Promise<FaceVerdict> {
    const { data, error } = await supabase.rpc('submit_face_verification', {
      p_session_id: params.sessionId,
      p_capture_descriptor: params.captureDescriptor,
      p_reference_descriptor: params.referenceDescriptor,
      p_reference_photo_url: params.referencePhotoUrl,
      p_completed_actions: params.completedActions,
    });
    if (error || !data?.[0]) throw toFaceError(error);
    const row = data[0];
    return {
      status: row.status,
      matchDistance: row.match_distance,
      attemptsRemaining: row.attempts_remaining,
      reason: row.reason,
    };
  },

  // ---- admin ----
  async getReviewQueue(): Promise<FaceReviewItem[]> {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase.rpc('get_face_review_queue');
    if (error) {
      console.error('Error loading face review queue:', error.message);
      return [];
    }
    return (data || []).map(r => ({
      userId: r.user_id,
      name: r.name,
      email: r.email,
      locality: r.locality,
      profilePhotoUrl: r.profile_photo_url,
      referencePhotoUrl: r.reference_photo_url,
      capturePath: r.capture_path,
      matchDistance: r.match_distance,
      livenessPassed: r.liveness_passed,
      attempts: r.attempts,
      submittedAt: r.submitted_at,
    }));
  },

  async getCaptureUrl(path: string, expiresInSeconds = 300): Promise<string | null> {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresInSeconds);
    if (error) {
      console.error('Error signing capture URL:', error.message);
      return null;
    }
    return data?.signedUrl || null;
  },

  async review(userId: string, decision: 'verified' | 'rejected', note?: string): Promise<{ success: boolean; error?: string }> {
    const { error } = await supabase.rpc('review_face_verification', {
      p_user_id: userId,
      p_decision: decision,
      p_note: note?.trim() || null,
    });
    return error ? { success: false, error: error.message } : { success: true };
  },
};
