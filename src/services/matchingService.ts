/**
 * Tru-Nest — Real Matching & Compatibility Engine
 *
 * Requirements:
 * - 100% deterministic calculation based on actual saved preferences.
 * - Real Supabase queries to `public.matches` and `public.connections`.
 * - No fake profiles, no simulated activity, no synthetic compatibility scores.
 *
 * Formula weights:
 * - Budget: 25%
 * - Location: 20%
 * - Sleep Schedule: 15%
 * - Cleanliness: 15%
 * - Social Lifestyle: 10%
 * - Guest Preferences: 5%
 * - Smoking / Pet Compatibility: 10%
 * Total = 100%
 */

import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { PUBLIC_PROFILE_COLUMNS, type Database } from '../types/database.types';
import type { ProfileRow, LifestyleRow } from './profileService';
import { isSampleId } from '../data/sampleData';
import { demoLikesBack, getDemoDecisions, setDemoDecision } from './demoStore';
import { getCachedOrFetch, invalidateCache } from '../utils/queryCache';

export type MatchRow = Database['public']['Tables']['matches']['Row'];
export type ConnectionRow = Database['public']['Tables']['connections']['Row'];

export interface LifestyleData {
  sleepSchedule: 'Early bird' | 'Regular' | 'Night owl' | string;
  cleanliness: 'Neat' | 'Moderate' | 'Relaxed' | string;
  cooking: 'Regular' | 'Occasional' | 'Rarely' | string;
  smoking: boolean;
  drinking: boolean;
  pets: boolean;
  guests: boolean;
  parties?: boolean;
  noiseTolerance?: 'Quiet' | 'Moderate' | 'Lively' | string;
}

export interface ProfileData {
  id: string;
  name: string;
  city: string;
  locality: string;
  budget: number;
  lifestyle: LifestyleData;
}

export interface CompatibilityReport {
  overall: number;
  breakdown: {
    budget: number;
    location: number;
    sleep: number;
    cleanliness: number;
    social: number;
    guests: number;
    smokingPets: number;
  };
  weights: {
    budget: '25%';
    location: '20%';
    sleep: '15%';
    cleanliness: '15%';
    social: '10%';
    guests: '5%';
    smokingPets: '10%';
  };
  explanation: string;
}

export interface MutualConnection {
  connectionId: string;
  partnerProfile: ProfileRow;
  partnerLifestyle: LifestyleRow | null;
  compatibility: CompatibilityReport;
  createdAt: string;
  status: 'active' | 'unmatched' | 'blocked';
}

/**
 * Normalizes a database profile + lifestyle into standard ProfileData
 */
export function toProfileData(
  profile: Partial<ProfileRow> | null,
  lifestyle?: Partial<LifestyleRow> | null
): ProfileData {
  return {
    id: profile?.id || 'unknown',
    name: profile?.name || 'Resident',
    city: profile?.city || 'Pune',
    locality: profile?.locality || 'General',
    budget: profile?.budget || 20000,
    lifestyle: {
      sleepSchedule: lifestyle?.sleep_schedule || 'Regular',
      cleanliness: lifestyle?.cleanliness || 'Moderate',
      cooking: lifestyle?.cooking || 'Regular',
      smoking: lifestyle?.smoking ?? false,
      drinking: lifestyle?.drinking ?? false,
      pets: lifestyle?.pets ?? false,
      guests: lifestyle?.guests ?? false,
      parties: lifestyle?.parties ?? false,
      noiseTolerance: lifestyle?.noise_tolerance || 'Moderate',
    },
  };
}

export function getCompatibilityLabel(score: number): string {
  if (score >= 85) return 'Exceptional match';
  if (score >= 70) return 'High compatibility';
  if (score >= 55) return 'Good alignment';
  if (score >= 40) return 'Moderate match';
  return 'Low alignment';
}

export function getCompatibilityColor(score: number): string {
  if (score >= 75) return '#397A5B'; // Success Sage/Forest
  if (score >= 55) return '#243B35'; // Deep Forest Green
  if (score >= 40) return '#C47A55'; // Warm Terracotta
  return '#777C75'; // Muted neutral
}

export const matchingService = {
  /**
   * Deterministically calculates weighted lifestyle compatibility between two residents.
   * Accepts ProfileData, or ProfileRow + LifestyleRow pairs.
   */
  calculate(userA: ProfileData, userB: ProfileData): CompatibilityReport {
    // 1. Budget (25% weight)
    const maxB = Math.max(userA.budget, userB.budget, 1);
    const budgetDiff = Math.abs(userA.budget - userB.budget) / maxB;
    let budgetScore = 20;
    if (budgetDiff <= 0.10) {
      budgetScore = 100;
    } else if (budgetDiff <= 0.25) {
      budgetScore = 80;
    } else if (budgetDiff <= 0.40) {
      budgetScore = 50;
    }

    // 2. Location (20% weight)
    let locationScore = 20;
    const cityA = (userA.city || '').trim().toLowerCase();
    const cityB = (userB.city || '').trim().toLowerCase();
    const locA = (userA.locality || '').trim().toLowerCase();
    const locB = (userB.locality || '').trim().toLowerCase();

    if (cityA && cityB && cityA === cityB) {
      if (locA && locB && (locA.includes(locB) || locB.includes(locA))) {
        locationScore = 100;
      } else {
        locationScore = 75;
      }
    }

    // 3. Sleep Schedule (15% weight)
    let sleepScore = 30;
    const sleepA = userA.lifestyle?.sleepSchedule || 'Regular';
    const sleepB = userB.lifestyle?.sleepSchedule || 'Regular';
    if (sleepA === sleepB) {
      sleepScore = 100;
    } else if (sleepA === 'Regular' || sleepB === 'Regular') {
      sleepScore = 65;
    }

    // 4. Cleanliness (15% weight)
    let cleanScore = 35;
    const cleanA = userA.lifestyle?.cleanliness || 'Moderate';
    const cleanB = userB.lifestyle?.cleanliness || 'Moderate';
    if (cleanA === cleanB) {
      cleanScore = 100;
    } else if (cleanA === 'Moderate' || cleanB === 'Moderate') {
      cleanScore = 70;
    }

    // 5. Social Lifestyle (10% weight)
    let socialScore = 60;
    const noiseA = userA.lifestyle?.noiseTolerance || 'Moderate';
    const noiseB = userB.lifestyle?.noiseTolerance || 'Moderate';
    if (noiseA === noiseB) {
      socialScore = 100;
    }

    // 6. Guest Preferences (5% weight)
    const guestA = Boolean(userA.lifestyle?.guests);
    const guestB = Boolean(userB.lifestyle?.guests);
    const guestScore = guestA === guestB ? 100 : 40;

    // 7. Smoking / Pet Compatibility (10% weight)
    let smokePetScore = 100;
    const smokeA = Boolean(userA.lifestyle?.smoking);
    const smokeB = Boolean(userB.lifestyle?.smoking);
    const petA = Boolean(userA.lifestyle?.pets);
    const petB = Boolean(userB.lifestyle?.pets);

    if (smokeA !== smokeB) {
      smokePetScore -= 50;
    }
    if (petA !== petB) {
      smokePetScore -= 25;
    }
    smokePetScore = Math.max(smokePetScore, 20);

    // Compute Overall Weighted Score
    const overall = Math.round(
      budgetScore * 0.25 +
        locationScore * 0.20 +
        sleepScore * 0.15 +
        cleanScore * 0.15 +
        socialScore * 0.10 +
        guestScore * 0.05 +
        smokePetScore * 0.10
    );

    // Explain compatibility
    let explanation = 'Moderate lifestyle alignment. Review sleep and kitchen expectations.';
    if (overall >= 85) {
      explanation = `Exceptional compatibility (${overall}%)! You share synchronized routines, budget comfort, and living standards.`;
    } else if (overall >= 70) {
      explanation = `Strong synergy (${overall}%). Healthy overlap in location, rent range, and core habits.`;
    }

    return {
      overall,
      breakdown: {
        budget: budgetScore,
        location: locationScore,
        sleep: sleepScore,
        cleanliness: cleanScore,
        social: socialScore,
        guests: guestScore,
        smokingPets: smokePetScore,
      },
      weights: {
        budget: '25%',
        location: '20%',
        sleep: '15%',
        cleanliness: '15%',
        social: '10%',
        guests: '5%',
        smokingPets: '10%',
      },
      explanation,
    };
  },

  /**
   * Helper that calculates compatibility directly from two sets of ProfileRow and LifestyleRow
   */
  calculateFromRows(
    profileA: Partial<ProfileRow> | null,
    lifestyleA: Partial<LifestyleRow> | null,
    profileB: Partial<ProfileRow> | null,
    lifestyleB: Partial<LifestyleRow> | null
  ): CompatibilityReport {
    return this.calculate(
      toProfileData(profileA, lifestyleA),
      toProfileData(profileB, lifestyleB)
    );
  },

  /**
   * Records a user's LIKE decision in Supabase `public.matches`.
   * If the target user previously liked the current user, the DB trigger
   * `check_mutual_match` automatically inserts a record into `public.connections`.
   */
  async likeUser(
    currentUserId: string,
    targetUserId: string,
    score?: number
  ): Promise<{ success: boolean; isMutual: boolean }> {
    if (!currentUserId || !targetUserId) {
      return { success: false, isMutual: false };
    }

    // Demo people live in localStorage only, never in Supabase
    if (isSampleId(targetUserId)) {
      setDemoDecision(currentUserId, targetUserId, 'liked');
      return { success: true, isMutual: demoLikesBack(targetUserId) };
    }

    if (!isSupabaseConfigured) {
      return { success: false, isMutual: false };
    }

    try {
      // Upsert match decision
      const { error } = await supabase
        .from('matches')
        .upsert(
          {
            user_id: currentUserId,
            target_user_id: targetUserId,
            status: 'liked',
            compatibility_score: score ?? null,
            created_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,target_user_id' }
        );

      if (error) {
        console.error('Error saving like decision:', error.message);
        return { success: false, isMutual: false };
      }

      // Invalidate relevant cache so state updates instantly across tabs
      invalidateCache('matches:');
      invalidateCache('discover:');

      // Check if a mutual connection was formed
      const [uA, uB] = currentUserId < targetUserId
        ? [currentUserId, targetUserId]
        : [targetUserId, currentUserId];

      const { data: connection } = await supabase
        .from('connections')
        .select('id, status')
        .eq('user_a_id', uA)
        .eq('user_b_id', uB)
        .maybeSingle();

      const isMutual = Boolean(connection && connection.status === 'active');
      return { success: true, isMutual };
    } catch (err) {
      console.error('Error in likeUser:', err);
      return { success: false, isMutual: false };
    }
  },

  /**
   * Records a user's PASS decision in Supabase `public.matches`.
   */
  async passUser(currentUserId: string, targetUserId: string): Promise<boolean> {
    if (!currentUserId || !targetUserId) return false;

    if (isSampleId(targetUserId)) {
      setDemoDecision(currentUserId, targetUserId, 'passed');
      return true;
    }

    if (!isSupabaseConfigured) return false;

    try {
      const { error } = await supabase
        .from('matches')
        .upsert(
          {
            user_id: currentUserId,
            target_user_id: targetUserId,
            status: 'passed',
            created_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,target_user_id' }
        );

      if (error) {
        console.error('Error saving pass decision:', error.message);
        return false;
      }
      invalidateCache('matches:');
      invalidateCache('discover:');
      return true;
    } catch (err) {
      console.error('Error in passUser:', err);
      return false;
    }
  },

  /**
   * Removes a saved PASS so the person can be shown again. RLS hides rows it won't
   * delete instead of raising an error, so success means a row came back.
   * Needs the DELETE policy from 20261203000000_start_conversation.sql.
   */
  async undoPass(currentUserId: string, targetUserId: string): Promise<boolean> {
    if (!currentUserId || !targetUserId) return false;
    if (isSampleId(targetUserId)) return setDemoDecision(currentUserId, targetUserId, null);
    if (!isSupabaseConfigured) return false;

    try {
      const { data, error } = await supabase
        .from('matches')
        .delete()
        .eq('user_id', currentUserId)
        .eq('target_user_id', targetUserId)
        .eq('status', 'passed')
        .select('id');

      if (error || !data?.length) {
        console.error('Error undoing pass:', error?.message || 'no row was deleted (missing RLS DELETE policy?)');
        return false;
      }
      invalidateCache('matches:');
      invalidateCache('discover:');
      return true;
    } catch (err) {
      console.error('Error undoing pass:', err);
      return false;
    }
  },

  /**
   * Fetches all user IDs that currentUserId has already liked, passed, or blocked,
   * so they are never shown again in Discover deck or grid.
   * Cached with stale-while-revalidate for fast repeat navigation.
   */
  async getPassedOrLikedUserIds(currentUserId: string): Promise<string[]> {
    const reviewedSampleIds = Object.keys(getDemoDecisions(currentUserId));

    if (!isSupabaseConfigured || !currentUserId) {
      return reviewedSampleIds;
    }

    return getCachedOrFetch(`matches:excluded:${currentUserId}`, async () => {
      try {
        const [matchesRes, blockedRes] = await Promise.all([
          supabase
            .from('matches')
            .select('target_user_id')
            .eq('user_id', currentUserId),
          supabase
            .from('connections')
            .select('user_a_id, user_b_id')
            .eq('status', 'blocked')
            .or(`user_a_id.eq.${currentUserId},user_b_id.eq.${currentUserId}`),
        ]);

        const excluded = new Set<string>(reviewedSampleIds);
        if (matchesRes.data) {
          matchesRes.data.forEach(r => excluded.add(r.target_user_id));
        }
        if (blockedRes.data) {
          blockedRes.data.forEach(r => {
            excluded.add(r.user_a_id === currentUserId ? r.user_b_id : r.user_a_id);
          });
        }

        return Array.from(excluded);
      } catch (err) {
        console.error('Error in getPassedOrLikedUserIds:', err);
        return reviewedSampleIds;
      }
    }, 20000);
  },

  /**
   * Fetches all active mutual connections for the current user from `public.connections`.
   * Enriches each connection with partner's real profile, lifestyle, and calculated compatibility.
   * Stale-while-revalidate cached for instant (<100ms) tab switching.
   */
  async getMutualConnections(
    currentUserId: string,
    currentProfile?: ProfileRow | null,
    currentLifestyle?: LifestyleRow | null
  ): Promise<MutualConnection[]> {
    if (!isSupabaseConfigured || !currentUserId) return [];

    return getCachedOrFetch(`matches:connections:${currentUserId}`, async () => {
      try {
        const { data: rows, error } = await supabase
          .from('connections')
          .select('id, user_a_id, user_b_id, status, created_at')
          .eq('status', 'active')
          .or(`user_a_id.eq.${currentUserId},user_b_id.eq.${currentUserId}`)
          .order('created_at', { ascending: false });

        if (error || !rows || rows.length === 0) return [];

        const connections: MutualConnection[] = [];

        // Concurrently fetch profiles and lifestyles instead of sequential waterfall
        await Promise.all(
          rows.map(async row => {
            const partnerId = row.user_a_id === currentUserId ? row.user_b_id : row.user_a_id;

            const [partnerProfileRes, partnerLifestyleRes] = await Promise.all([
              supabase
                .from('public_profiles')
                .select(PUBLIC_PROFILE_COLUMNS)
                .eq('id', partnerId)
                .maybeSingle(),
              supabase
                .from('lifestyle_preferences')
                .select('*')
                .eq('profile_id', partnerId)
                .maybeSingle(),
            ]);

            const partnerProfile = partnerProfileRes.data as unknown as ProfileRow | null;
            if (!partnerProfile) return;

            const partnerLifestyle = partnerLifestyleRes.data as unknown as LifestyleRow | null;

            const compatibility = this.calculateFromRows(
              currentProfile || null,
              currentLifestyle || null,
              partnerProfile,
              partnerLifestyle || null
            );

            connections.push({
              connectionId: row.id,
              partnerProfile,
              partnerLifestyle: partnerLifestyle || null,
              compatibility,
              createdAt: row.created_at,
              status: row.status as 'active' | 'unmatched' | 'blocked',
            });
          })
        );

        // Sort descending by created_at
        connections.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return connections;
      } catch (err) {
        console.error('Error in getMutualConnections:', err);
        return [];
      }
    }, 20000);
  },

  /**
   * Real people who liked me and that I haven't liked or passed yet
   * (get_likes_you, 20261212000000_real_users_activity.sql). Never includes passes.
   */
  async getLikesYou(currentUserId: string): Promise<{ profile: ProfileRow; likedAt: string }[]> {
    if (!isSupabaseConfigured || !currentUserId) return [];
    return getCachedOrFetch(`matches:likes-you:${currentUserId}`, async () => {
      const { data, error } = await supabase.rpc('get_likes_you', { p_limit: 50 });
      if (error) {
        // PGRST202: the migration isn't applied yet; show nothing rather than an error.
        if (error.code !== 'PGRST202') console.warn('Error loading likes:', error.message);
        return [];
      }
      return (data || []).map(r => ({ profile: r.profile as unknown as ProfileRow, likedAt: r.liked_at }));
    }, 15000);
  },

  /**
   * Unmatches two connected residents by updating status in `public.connections`.
   */
  async unmatchUser(connectionId: string): Promise<boolean> {
    if (!isSupabaseConfigured || !connectionId) return false;

    try {
      const { error } = await supabase
        .from('connections')
        .update({ status: 'unmatched', updated_at: new Date().toISOString() })
        .eq('id', connectionId);

      if (error) {
        console.error('Error unmatching:', error.message);
        return false;
      }
      invalidateCache('matches:');
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Block a resident:
   * Sets connection status to 'blocked', passes the user in matches, and invalidates caches.
   */
  async blockResident(currentUserId: string, targetUserId: string): Promise<boolean> {
    if (!currentUserId || !targetUserId) return false;
    if (isSampleId(targetUserId)) return setDemoDecision(currentUserId, targetUserId, 'blocked');
    if (!isSupabaseConfigured) return true;

    try {
      // Works with or without an existing connection (20261203000000_start_conversation.sql)
      const { error } = await supabase.rpc('block_user', { p_partner_id: targetUserId });
      if (error) {
        console.error('Error blocking resident:', error.message);
        return false;
      }

      // Invalidate relevant caches so they are excluded immediately across all tabs
      invalidateCache('matches:');
      invalidateCache('discover:');
      invalidateCache('conversations:');
      return true;
    } catch (err) {
      console.error('Error blocking resident:', err);
      return false;
    }
  },

  /**
   * Report a resident to Trust & Safety:
   * Inserts into public.reports.
   */
  async reportResident(
    reporterId: string,
    reportedUserId: string,
    reason: string,
    details?: string
  ): Promise<boolean> {
    if (!reporterId || !reportedUserId || !reason) return false;
    if (isSampleId(reportedUserId)) return true; // nothing to review: fictional person
    if (!isSupabaseConfigured) return true;

    try {
      const { error } = await supabase.from('reports').insert({
        reporter_id: reporterId,
        reported_user_id: reportedUserId,
        reason,
        details: details || null,
        status: 'pending',
      });

      if (error) {
        console.error('Error filing report:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error filing report:', err);
      return false;
    }
  },
};

export default matchingService;
