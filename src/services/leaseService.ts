import { supabase } from '../lib/supabase';
import { uniqueChannelName } from '../lib/realtime';
import type { LeaseAgreementInsert, LeaseAgreementRow } from '../types/database.types';

export type { LeaseAgreementInsert, LeaseAgreementRow };

export const leaseService = {
  /**
   * Create or propose a structured dealbreaker & split terms agreement inside a chat
   */
  async proposeAgreement(payload: LeaseAgreementInsert): Promise<LeaseAgreementRow | null> {
    try {
      const { data, error } = await supabase
        .from('lease_agreements' as any)
        .insert({
          conversation_id: payload.conversation_id,
          proposer_id: payload.proposer_id,
          monthly_rent_share: payload.monthly_rent_share,
          deposit_share: payload.deposit_share,
          utility_split: payload.utility_split || 'Equal 50/50',
          guest_policy: payload.guest_policy || 'Chill with heads-up',
          lock_in_months: payload.lock_in_months || 6,
          move_in_date: payload.move_in_date || null,
          status: 'proposed',
        } as any)
        .select()
        .single();

      if (error) {
        console.error('Error inserting lease agreement:', error);
        return null;
      }
      return data as unknown as LeaseAgreementRow;
    } catch (err) {
      console.error('Exception proposing lease agreement:', err);
      return null;
    }
  },

  /**
   * Alias for proposeAgreement
   */
  async proposeLeaseSplit(payload: LeaseAgreementInsert): Promise<LeaseAgreementRow | null> {
    return this.proposeAgreement(payload);
  },

  /**
   * Fetch all agreements associated with a conversation
   */
  async getAgreements(conversationId: string): Promise<LeaseAgreementRow[]> {
    try {
      const { data, error } = await supabase
        .from('lease_agreements' as any)
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching lease agreements:', error);
        return [];
      }
      return (data || []) as unknown as LeaseAgreementRow[];
    } catch (err) {
      console.error('Exception fetching lease agreements:', err);
      return [];
    }
  },

  /**
   * Alias for getAgreements
   */
  async getConversationAgreements(conversationId: string): Promise<LeaseAgreementRow[]> {
    return this.getAgreements(conversationId);
  },

  /**
   * Accept or decline an agreement proposal
   */
  async updateStatus(agreementId: string, status: 'accepted' | 'declined'): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('lease_agreements' as any)
        .update({
          status,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', agreementId);

      if (error) {
        console.error('Error updating lease agreement status:', error);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Exception updating lease agreement status:', err);
      return false;
    }
  },

  /**
   * Alias for updateStatus
   */
  async respondToLeaseSplit(agreementId: string, status: 'accepted' | 'declined'): Promise<boolean> {
    return this.updateStatus(agreementId, status);
  },

  /**
   * Subscribe to real-time lease agreement updates for a specific conversation
   */
  subscribeToAgreements(
    conversationId: string,
    callback: (payload: { eventType: string; new?: LeaseAgreementRow; old?: LeaseAgreementRow }) => void
  ) {
    const channel = supabase
      .channel(uniqueChannelName(`lease_agreements:${conversationId}`))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lease_agreements',
          filter: `conversation_id=eq.${conversationId}`,
        },
        payload => {
          callback({
            eventType: payload.eventType,
            new: payload.new as LeaseAgreementRow,
            old: payload.old as LeaseAgreementRow,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  /**
   * Generate an official Maharashtra Leave & License Draft Summary
   * Conforming to The Maharashtra Rent Control Act / Model Tenancy framework
   */
  generateMaharashtraDraft(
    agreement: LeaseAgreementRow,
    residentAName: string,
    residentBName: string,
    locality: string = 'Pune'
  ): string {
    const formattedDate = agreement.move_in_date
      ? new Date(agreement.move_in_date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : 'Immediate / Upon Mutual Signing';

    return `
MAHARASHTRA LEAVE & LICENSE AGREEMENT (DRAFT HEADS OF TERMS)
Governed under Section 24 of The Maharashtra Rent Control Act, 1999
Jurisdiction: Pune Municipal Corporation (PMC), Maharashtra

1. PARTIES & CO-LICENSEES:
   - Co-Licensee 1: ${residentAName}
   - Co-Licensee 2: ${residentBName}
   - Premises Location: ${locality}, Pune, Maharashtra

2. FINANCIAL COMMITMENT & TENANCY RATIO:
   - Monthly Rent Consideration: ₹${Number(agreement.monthly_rent_share).toLocaleString('en-IN')} per licensee
   - Combined Monthly Outflow: ₹${(Number(agreement.monthly_rent_share) * 2).toLocaleString('en-IN')} / month
   - Security Deposit Share: ₹${Number(agreement.deposit_share).toLocaleString('en-IN')} (Refundable at handover)
   - Utility & Maintenance Split: ${agreement.utility_split} (Electricity, Society Dues, Wi-Fi, Maid/Cook)

3. OCCUPANCY & LIVING RHYTHMS:
   - Minimum Lock-in Period: ${agreement.lock_in_months} Months
   - Commencement / Possession Date: ${formattedDate}
   - Guest & Visiting Policy: ${agreement.guest_policy}
   - Notice Period for Exit: 30 days written notice with replacement resident alignment

4. BINDING COVENANT:
   Both co-tenants agree to maintain mutual cleanliness, respect the Pune housing society bylaws, and split shared operational expenses on the 1st of every calendar month through Tru-Nest Living OS.
`.trim();
  },
};
