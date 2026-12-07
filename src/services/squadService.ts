import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Database } from '../types/database.types';
import { getCachedOrFetch, invalidateCache } from '../utils/queryCache';

export type SquadRow = Database['public']['Tables']['squads']['Row'];

export interface SquadPartnerSummary {
  id: string;
  name: string;
  photos?: string[];
  image_url: string | null;
  locality: string;
  profession?: string | null;
  is_verified?: boolean;
  verified_institution?: string | null;
  budget: number;
}

export interface SquadWithPartner extends SquadRow {
  partner: SquadPartnerSummary;
  creator: SquadPartnerSummary;
  isCreator: boolean;
}

export const squadService = {
  /**
   * Fetch active or pending squad for the current user
   */
  async getMySquad(currentUserId: string): Promise<SquadWithPartner | null> {
    if (!isSupabaseConfigured || !currentUserId) return null;

    const cacheKey = `squads:my:${currentUserId}`;
    return getCachedOrFetch(cacheKey, async () => {
      try {
        const { data: squad, error } = await supabase
          .from('squads')
          .select('*')
          .in('status', ['pending', 'active'])
          .or(`creator_id.eq.${currentUserId},partner_id.eq.${currentUserId}`)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error || !squad) {
          return null;
        }

        const isCreator = squad.creator_id === currentUserId;
        const partnerId = isCreator ? squad.partner_id : squad.creator_id;

        // Concurrently fetch both user profiles
        const [myProfRes, partnerProfRes] = await Promise.all([
          supabase
            .from('profiles')
            .select('id, name, photos, image_url, locality, profession, is_verified, verified_institution, budget')
            .eq('id', currentUserId)
            .single(),
          supabase
            .from('public_profiles')
            .select('id, name, photos, image_url, locality, profession, is_verified, verified_institution, budget')
            .eq('id', partnerId)
            .single(),
        ]);

        if (!partnerProfRes.data || !myProfRes.data) {
          return null;
        }

        const myProf = myProfRes.data as unknown as SquadPartnerSummary;
        const partnerProf = partnerProfRes.data as unknown as SquadPartnerSummary;

        return {
          ...squad,
          creator: isCreator ? myProf : partnerProf,
          partner: isCreator ? partnerProf : myProf,
          isCreator,
        };
      } catch (err) {
        console.error('Error in getMySquad:', err);
        return null;
      }
    }, 15000);
  },

  /**
   * Fetch squad between two specific residents if one exists
   */
  async getSquadBetween(currentUserId: string, targetUserId: string): Promise<SquadRow | null> {
    if (!isSupabaseConfigured || !currentUserId || !targetUserId) return null;

    const cacheKey = `squads:between:${currentUserId}:${targetUserId}`;
    return getCachedOrFetch(cacheKey, async () => {
      try {
        const { data, error } = await supabase
          .from('squads')
          .select('*')
          .in('status', ['pending', 'active'])
          .or(
            `and(creator_id.eq.${currentUserId},partner_id.eq.${targetUserId}),and(creator_id.eq.${targetUserId},partner_id.eq.${currentUserId})`
          )
          .maybeSingle();

        if (error || !data) return null;
        return data;
      } catch (err) {
        console.error('Error fetching squad between pair:', err);
        return null;
      }
    }, 15000);
  },

  /**
   * Invite a mutually connected flatmate to form a Co-Applicant Squad
   */
  async inviteToSquad(
    currentUserId: string,
    partnerId: string,
    targetLocality?: string
  ): Promise<{ success: boolean; squad?: SquadRow; error?: string }> {
    if (!isSupabaseConfigured) {
      return { success: false, error: 'Database is not configured.' };
    }
    if (!currentUserId || !partnerId) {
      return { success: false, error: 'Both resident IDs are required.' };
    }

    try {
      // 1. Try RPC get_or_create_squad first
      const { data: rpcRows, error: rpcErr } = await supabase.rpc('get_or_create_squad', {
        p_partner_id: partnerId,
        p_target_locality: targetLocality || null,
      });

      if (!rpcErr && rpcRows && rpcRows.length > 0) {
        invalidateCache('squads:');
        return { success: true, squad: rpcRows[0] };
      }

      // 2. Direct fallback
      const [uA, uB] = currentUserId < partnerId
        ? [currentUserId, partnerId]
        : [partnerId, currentUserId];

      const { data: conn } = await supabase
        .from('connections')
        .select('id, status')
        .eq('user_a_id', uA)
        .eq('user_b_id', uB)
        .eq('status', 'active')
        .maybeSingle();

      if (!conn) {
        return {
          success: false,
          error: 'An active mutual match is required to form a Co-Applicant Squad.',
        };
      }

      // Fetch budgets
      const [creatorRes, partnerRes] = await Promise.all([
        supabase.from('profiles').select('budget, locality, name').eq('id', currentUserId).single(),
        supabase.from('public_profiles').select('budget, locality').eq('id', partnerId).single(),
      ]);

      const cBudget = creatorRes.data?.budget || 20000;
      const pBudget = partnerRes.data?.budget || 20000;
      const combined = cBudget + pBudget;
      const locality = targetLocality || creatorRes.data?.locality || 'Baner';

      const { data: newSquad, error: insertErr } = await supabase
        .from('squads')
        .insert({
          creator_id: currentUserId,
          partner_id: partnerId,
          status: 'pending',
          target_locality: locality,
          combined_budget: combined,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (insertErr) {
        return { success: false, error: insertErr.message };
      }

      // Send notification
      await supabase.from('notifications').insert({
        user_id: partnerId,
        type: 'match',
        title: 'New Co-Applicant Squad Invite!',
        body: `${creatorRes.data?.name || 'Your mutual match'} invited you to squad up and merge budgets (₹${combined.toLocaleString('en-IN')}/mo) in ${locality}.`,
        link: `/messages/${currentUserId}`,
        is_read: false,
      });

      invalidateCache('squads:');
      return { success: true, squad: newSquad };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to form squad.';
      return { success: false, error: message };
    }
  },

  /**
   * Accept or decline a pending Squad invitation
   */
  async respondToSquad(squadId: string, accept: boolean): Promise<boolean> {
    if (!isSupabaseConfigured || !squadId) return false;

    try {
      const newStatus = accept ? 'active' : 'dissolved';
      const { error } = await supabase
        .from('squads')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', squadId);

      if (error) {
        console.error('Error responding to squad:', error.message);
        return false;
      }

      invalidateCache('squads:');
      return true;
    } catch (err) {
      console.error('Error in respondToSquad:', err);
      return false;
    }
  },

  /**
   * Dissolve an active squad
   */
  async dissolveSquad(squadId: string): Promise<boolean> {
    if (!isSupabaseConfigured || !squadId) return false;

    try {
      const { error } = await supabase
        .from('squads')
        .update({
          status: 'dissolved',
          updated_at: new Date().toISOString(),
        })
        .eq('id', squadId);

      if (error) {
        console.error('Error dissolving squad:', error.message);
        return false;
      }

      invalidateCache('squads:');
      return true;
    } catch (err) {
      console.error('Error in dissolveSquad:', err);
      return false;
    }
  },

  /**
   * Ensures an active Squad exists between two co-applicants once terms are accepted
   */
  async ensureActiveSquad(
    currentUserId: string,
    partnerId: string,
    targetLocality?: string,
    agreedRent?: number
  ): Promise<SquadRow | null> {
    if (!isSupabaseConfigured || !currentUserId || !partnerId) return null;

    try {
      // 1. Check if squad already exists between this pair
      let squad = await this.getSquadBetween(currentUserId, partnerId);
      if (!squad) {
        // Invite / create squad via RPC or fallback
        const res = await this.inviteToSquad(currentUserId, partnerId, targetLocality);
        if (res.squad) squad = res.squad;
      }

      if (squad && squad.status !== 'active') {
        const { data: updated, error } = await supabase
          .from('squads')
          .update({
            status: 'active',
            combined_budget: agreedRent ? agreedRent * 2 : squad.combined_budget,
            updated_at: new Date().toISOString(),
          })
          .eq('id', squad.id)
          .select()
          .single();

        if (!error && updated) {
          squad = updated;
        }
      }

      invalidateCache('squads:');
      return squad;
    } catch (err) {
      console.error('Error ensuring active squad:', err);
      return null;
    }
  },

  /**
   * Query live count of Pune properties that fit within a combined budget.
   * Calls RPC count_listings_within_budget with resilient direct table query fallback.
   */
  async countListingsWithinBudget(maxRent: number): Promise<number> {
    if (!isSupabaseConfigured) return 0;

    const cacheKey = `squads:count_budget:${maxRent}`;
    return getCachedOrFetch(cacheKey, async () => {
      try {
        // 1. Try RPC count_listings_within_budget
        const { data: rpcCount, error: rpcErr } = await supabase.rpc(
          'count_listings_within_budget',
          { p_max_rent: maxRent }
        );

        if (!rpcErr && typeof rpcCount === 'number') {
          return rpcCount;
        }

        // 2. Fallback query directly on property_listings
        const { count, error } = await supabase
          .from('property_listings')
          .select('id', { count: 'exact', head: true })
          .eq('is_available', true)
          .lte('rent', maxRent);

        if (error) {
          console.warn('Error querying listings within budget:', error.message);
          return 0;
        }
        return count || 0;
      } catch (err) {
        console.error('Error in countListingsWithinBudget:', err);
        return 0;
      }
    }, 20000);
  },

  /**
   * Query live count of Pune properties that fit within a combined budget (alias)
   */
  async getUnlockedListingsCount(combinedBudget: number, locality?: string): Promise<number> {
    return this.countListingsWithinBudget(combinedBudget);
  },

  /**
   * Fetch aggregate live telemetry stats for the landing page without exposing private PII.
   * Calls RPC get_landing_telemetry with fallback to direct queries.
   */
  async getLandingTelemetry(): Promise<{
    verifiedResidentsCount: number;
    activeListingsCount: number;
    activeSquadsCount: number;
  }> {
    if (!isSupabaseConfigured) {
      return {
        verifiedResidentsCount: 0,
        activeListingsCount: 0,
        activeSquadsCount: 0,
      };
    }

    const cacheKey = 'telemetry:landing';
    return getCachedOrFetch(cacheKey, async () => {
      try {
        // 1. Try RPC get_landing_telemetry
        const { data: rpcData, error: rpcErr } = await supabase.rpc('get_landing_telemetry');

        if (!rpcErr && rpcData && typeof rpcData === 'object') {
          const t = rpcData as {
            verified_residents_count?: number;
            active_listings_count?: number;
            active_squads_count?: number;
          };
          return {
            verifiedResidentsCount: t.verified_residents_count ?? 0,
            activeListingsCount: t.active_listings_count ?? 0,
            activeSquadsCount: t.active_squads_count ?? 0,
          };
        }

        // 2. Direct count fallback
        const [verifiedRes, listingsRes, squadsRes] = await Promise.all([
          supabase
            .from('public_profiles')
            .select('id', { count: 'exact', head: true })
            .eq('is_verified', true),
          supabase
            .from('property_listings')
            .select('id', { count: 'exact', head: true })
            .eq('is_available', true),
          supabase
            .from('squads')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'active'),
        ]);

        return {
          verifiedResidentsCount: verifiedRes.count ?? 0,
          activeListingsCount: listingsRes.count ?? 0,
          activeSquadsCount: squadsRes.count ?? 0,
        };
      } catch (err) {
        console.error('Error fetching landing telemetry:', err);
        return {
          verifiedResidentsCount: 0,
          activeListingsCount: 0,
          activeSquadsCount: 0,
        };
      }
    }, 30000);
  },
};

export default squadService;
