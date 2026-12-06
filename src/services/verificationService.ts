import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Database } from '../types/database.types';

export type VerificationStatus =
  | 'not_verified'
  | 'pending'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'resubmission_required';

export type VerificationSubmissionRow = Database['public']['Tables']['verification_submissions']['Row'];
export type VerificationSubmissionInsert = Database['public']['Tables']['verification_submissions']['Insert'];
export type VerificationAuditLogRow = Database['public']['Tables']['verification_audit_logs']['Row'];

export interface VerificationApplicantProfile {
  id: string;
  name: string;
  email?: string | null;
  photos?: string[];
  image_url?: string | null;
  locality?: string;
  profession?: string | null;
  is_verified?: boolean;
}

export type VerificationSubmissionWithUser = VerificationSubmissionRow & {
  user?: VerificationApplicantProfile | null;
};

export interface UserVerificationState {
  status: VerificationStatus;
  isVerified: boolean;
  latestSubmission: VerificationSubmissionRow | null;
}

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15MB strict limit

/**
 * Generates an ephemeral challenge phrase for liveness and human authenticity verification.
 * Adheres strictly to Indian privacy laws (DPDP Act) by never soliciting government IDs.
 * Format: TrueNest Pune · [DD Mon YYYY] · [4-digit random pin]
 */
export function generateChallengePhrase(): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const day = now.getDate();
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  const randomCode = Math.floor(1000 + Math.random() * 9000);

  return `TrueNest Pune · ${day} ${month} ${year} · ${randomCode}`;
}

export const verificationService = {
  /**
   * Generates a fresh challenge phrase for video selfie recording
   */
  generateChallengePhrase,

  /**
   * Fetches the current verification status and the most recent submission for a user.
   */
  async getMyVerificationStatus(userId: string): Promise<UserVerificationState> {
    if (!isSupabaseConfigured || !userId) {
      return {
        status: 'not_verified',
        isVerified: false,
        latestSubmission: null,
      };
    }

    try {
      // 1. Get profile status
      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('is_verified, verification_status, verification_submitted')
        .eq('id', userId)
        .single();

      if (profileErr) {
        console.warn('Could not fetch verification profile status:', profileErr.message);
      }

      // 2. Get latest submission
      const { data: submissions, error: subErr } = await supabase
        .from('verification_submissions')
        .select('*')
        .eq('user_id', userId)
        .order('submitted_at', { ascending: false })
        .limit(1);

      if (subErr) {
        console.warn('Could not fetch latest verification submission:', subErr.message);
      }

      const latestSubmission = submissions && submissions.length > 0 ? submissions[0] : null;

      // Determine consolidated status
      let status: VerificationStatus = (profile?.verification_status as VerificationStatus) || 'not_verified';
      if (!profile?.verification_status && profile?.is_verified) {
        status = 'verified';
      } else if (!profile?.verification_status && profile?.verification_submitted) {
        status = 'pending';
      }

      return {
        status,
        isVerified: Boolean(profile?.is_verified),
        latestSubmission,
      };
    } catch (err) {
      console.error('Error in getMyVerificationStatus:', err);
      return {
        status: 'not_verified',
        isVerified: false,
        latestSubmission: null,
      };
    }
  },

  /**
   * Submits a challenge-phrase video selfie to the private 'verification-evidence' bucket
   * and creates an official verification request.
   *
   * SECURITY & PRIVACY GUARANTEE:
   * - ZERO government identification numbers or ID documents.
   * - File is uploaded to private storage bucket with strict access controls.
   * - Public URLs are NEVER generated.
   */
  async submitVideoVerification(
    userId: string,
    file: File | Blob,
    challengePhrase: string
  ): Promise<{ success: boolean; submissionId?: string; error?: string }> {
    if (!isSupabaseConfigured) {
      return { success: false, error: 'Supabase is not configured' };
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        success: false,
        error: `Video size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the 15MB limit. Please record a shorter 5–10 second clip.`,
      };
    }

    try {
      // Determine extension
      let ext = 'webm';
      if (file.type.includes('mp4')) ext = 'mp4';
      else if (file.type.includes('quicktime')) ext = 'mov';

      const filename = `${Date.now()}_selfie.${ext}`;
      const storagePath = `${userId}/${filename}`;

      // 1. Upload to private bucket 'verification-evidence'
      const { error: uploadErr } = await supabase.storage
        .from('verification-evidence')
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || 'video/webm',
        });

      if (uploadErr) {
        console.error('Upload error in verification-evidence bucket:', uploadErr);
        return { success: false, error: uploadErr.message };
      }

      // 2. Try RPC submit_verification_request first
      const { data: rpcSubId, error: rpcErr } = await supabase.rpc('submit_verification_request', {
        p_storage_path: storagePath,
        p_challenge_phrase: challengePhrase,
      });

      if (!rpcErr && rpcSubId) {
        return { success: true, submissionId: rpcSubId };
      }

      // 3. Fallback direct table insert if RPC is pending in database migration
      const { data: inserted, error: insertErr } = await supabase
        .from('verification_submissions')
        .insert({
          user_id: userId,
          evidence_storage_path: storagePath,
          challenge_phrase: challengePhrase,
          status: 'pending',
        })
        .select('id')
        .single();

      if (insertErr) {
        console.error('Error inserting verification submission:', insertErr);
        return { success: false, error: insertErr.message };
      }

      // Update profile status
      await supabase
        .from('profiles')
        .update({
          verification_status: 'pending',
          verification_submitted: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      return { success: true, submissionId: inserted?.id };
    } catch (err: any) {
      console.error('Error submitting video verification:', err);
      return { success: false, error: err.message || 'An unexpected error occurred while submitting verification.' };
    }
  },

  /**
   * Generates a short-lived (default: 300s / 5min) signed URL for reviewers or the owner
   * to securely preview the video evidence.
   *
   * SECURITY: Strictly private, NEVER generates public URLs.
   */
  async getEvidenceSignedUrl(storagePath: string, expiresInSeconds: number = 300): Promise<string | null> {
    if (!isSupabaseConfigured || !storagePath) return null;

    try {
      const { data, error } = await supabase.storage
        .from('verification-evidence')
        .createSignedUrl(storagePath, expiresInSeconds);

      if (error) {
        console.error('Error generating signed URL for verification evidence:', error);
        return null;
      }

      return data?.signedUrl || null;
    } catch (err) {
      console.error('Exception generating signed URL:', err);
      return null;
    }
  },

  /**
   * Trust & Safety Admin Review Queue:
   * Retrieves pending or under_review verification submissions with applicant details.
   */
  async getPendingSubmissions(): Promise<VerificationSubmissionWithUser[]> {
    if (!isSupabaseConfigured) return [];

    try {
      const { data, error } = await supabase
        .from('verification_submissions')
        .select(`
          *,
          user:profiles!user_id (
            id,
            name,
            email,
            photos,
            image_url,
            locality,
            profession,
            is_verified
          )
        `)
        .in('status', ['pending', 'under_review'])
        .order('submitted_at', { ascending: true });

      if (error) {
        console.error('Error fetching pending verification submissions:', error);
        return [];
      }

      return (data as VerificationSubmissionWithUser[]) || [];
    } catch (err) {
      console.error('Exception fetching verification submissions:', err);
      return [];
    }
  },

  /**
   * Trust & Safety Admin Action:
   * Approves, rejects, or requests resubmission for an identity verification request.
   */
  async reviewSubmission(
    submissionId: string,
    newStatus: 'verified' | 'rejected' | 'resubmission_required',
    notes?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured) {
      return { success: false, error: 'Supabase is not configured' };
    }

    try {
      // 1. Try RPC review_verification_submission first
      const { error: rpcErr } = await supabase.rpc('review_verification_submission', {
        p_submission_id: submissionId,
        p_new_status: newStatus,
        p_notes: notes || null,
      });

      if (!rpcErr) {
        return { success: true };
      }

      // 2. Direct fallback update
      console.warn('RPC failed or not found, performing direct review update:', rpcErr?.message);

      const { data: sub, error: subFetchErr } = await supabase
        .from('verification_submissions')
        .select('user_id')
        .eq('id', submissionId)
        .single();

      if (subFetchErr || !sub) {
        return { success: false, error: subFetchErr?.message || 'Submission not found' };
      }

      const { error: updateSubErr } = await supabase
        .from('verification_submissions')
        .update({
          status: newStatus,
          reviewer_notes: notes || null,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', submissionId);

      if (updateSubErr) {
        return { success: false, error: updateSubErr.message };
      }

      // Update target user profile
      const isApproved = newStatus === 'verified';
      await supabase
        .from('profiles')
        .update({
          is_verified: isApproved,
          verification_status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', sub.user_id);

      // Create notification
      await supabase.from('notifications').insert({
        user_id: sub.user_id,
        title: isApproved ? 'Identity Verified!' : 'Verification Update',
        body: isApproved
          ? 'Your TrueNest resident verification has been approved. Your profile now features the Verified Resident badge.'
          : notes || 'Your verification status has been updated. Check your profile for details.',
        type: 'system',
        link: '/profile',
      });

      return { success: true };
    } catch (err: any) {
      console.error('Error reviewing verification submission:', err);
      return { success: false, error: err.message || 'Error updating review' };
    }
  },
};
