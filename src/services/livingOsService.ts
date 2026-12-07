import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { uniqueChannelName } from '../lib/realtime';
import type {
  DepositSnapshotInsert,
  DepositSnapshotRow,
  LivingLedgerInsert,
  LivingLedgerRow,
} from '../types/database.types';

export type {
  DepositSnapshotInsert,
  DepositSnapshotRow,
  LivingLedgerInsert,
  LivingLedgerRow,
};

export interface NetBalanceSummary {
  myTotalPaid: number;
  partnerTotalPaid: number;
  netAmount: number;
  status: 'owes_you' | 'you_owe' | 'settled';
  summaryText: string;
  unsettledCount: number;
  totalSpend: number;
}

export interface UploadSnapshotParams {
  squadId: string;
  uploaderId: string;
  roomArea: string;
  file: File | Blob;
  conditionNote?: string;
}

export interface AddLedgerEntryParams {
  squadId: string;
  paidBy: string;
  category: string;
  title: string;
  amount: number;
  splitRatio?: string;
}

export const livingOsService = {
  // -------------------------------------------------------------------------
  // 1. DAY-1 DEPOSIT SHIELD: Move-in Condition Snapshots
  // -------------------------------------------------------------------------

  /**
   * Upload room condition photo to storage bucket 'deposit-snapshots/{squadId}/{timestamp}-{roomArea}.jpg'
   * and insert metadata record in public.deposit_snapshots
   */
  async uploadDepositSnapshot(params: UploadSnapshotParams): Promise<DepositSnapshotRow | null> {
    if (!isSupabaseConfigured) return null;
    const { squadId, uploaderId, roomArea, file, conditionNote } = params;

    const timestamp = Date.now();
    const cleanArea = roomArea.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const filePath = `${squadId}/${timestamp}-${cleanArea}.jpg`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('deposit-snapshots')
        .upload(filePath, file, {
          contentType: (file as File).type || 'image/jpeg',
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) {
        console.error('Error uploading deposit snapshot image:', uploadError.message);
        return null;
      }

      const { data: publicData } = supabase.storage
        .from('deposit-snapshots')
        .getPublicUrl(filePath);

      const photoUrl = publicData.publicUrl;

      const { data, error: insertError } = await supabase
        .from('deposit_snapshots' as any)
        .insert({
          squad_id: squadId,
          uploader_id: uploaderId,
          room_area: roomArea,
          photo_url: photoUrl,
          condition_note: conditionNote || null,
        } as any)
        .select()
        .single();

      if (insertError) {
        console.error('Error inserting deposit snapshot record:', insertError.message);
        return null;
      }

      return data as unknown as DepositSnapshotRow;
    } catch (err) {
      console.error('Exception in uploadDepositSnapshot:', err);
      return null;
    }
  },

  /**
   * Fetch all timestamped deposit condition records for a squad ordered by captured_at DESC
   */
  async getDepositSnapshots(squadId: string): Promise<DepositSnapshotRow[]> {
    if (!isSupabaseConfigured || !squadId) return [];
    try {
      const { data, error } = await supabase
        .from('deposit_snapshots' as any)
        .select('*')
        .eq('squad_id', squadId)
        .order('captured_at', { ascending: false });

      if (error) {
        console.error('Error fetching deposit snapshots:', error.message);
        return [];
      }
      return (data || []) as unknown as DepositSnapshotRow[];
    } catch (err) {
      console.error('Exception in getDepositSnapshots:', err);
      return [];
    }
  },

  /**
   * Delete a condition snapshot
   */
  async deleteDepositSnapshot(id: string): Promise<boolean> {
    if (!isSupabaseConfigured || !id) return false;
    try {
      const { error } = await supabase
        .from('deposit_snapshots' as any)
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting deposit snapshot:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Exception in deleteDepositSnapshot:', err);
      return false;
    }
  },

  /**
   * Subscribe to Realtime changes on deposit snapshots for a squad
   */
  subscribeToSnapshots(squadId: string, callback: () => void) {
    if (!isSupabaseConfigured || !squadId) return () => {};

    const channel = supabase
      .channel(uniqueChannelName(`deposit_snapshots:${squadId}`))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deposit_snapshots',
          filter: `squad_id=eq.${squadId}`,
        },
        () => {
          callback();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  // -------------------------------------------------------------------------
  // 2. MONTHLY LIVING LEDGER: Shared Flat Expense Tracking & Settlement
  // -------------------------------------------------------------------------

  /**
   * Fetch all expenses for a squad ordered by created_at DESC
   */
  async getLedgerEntries(squadId: string): Promise<LivingLedgerRow[]> {
    if (!isSupabaseConfigured || !squadId) return [];
    try {
      const { data, error } = await supabase
        .from('living_ledgers' as any)
        .select('*')
        .eq('squad_id', squadId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching living ledger entries:', error.message);
        return [];
      }
      return (data || []) as unknown as LivingLedgerRow[];
    } catch (err) {
      console.error('Exception in getLedgerEntries:', err);
      return [];
    }
  },

  /**
   * Add a shared recurring living expense
   */
  async addLedgerEntry(params: AddLedgerEntryParams): Promise<LivingLedgerRow | null> {
    if (!isSupabaseConfigured) return null;
    const { squadId, paidBy, category, title, amount, splitRatio = '50/50' } = params;

    try {
      const { data, error } = await supabase
        .from('living_ledgers' as any)
        .insert({
          squad_id: squadId,
          paid_by: paidBy,
          category,
          title: title.trim(),
          amount: Math.round(Number(amount)),
          split_ratio: splitRatio,
          settled: false,
        } as any)
        .select()
        .single();

      if (error) {
        console.error('Error inserting living ledger entry:', error.message);
        return null;
      }
      return data as unknown as LivingLedgerRow;
    } catch (err) {
      console.error('Exception in addLedgerEntry:', err);
      return null;
    }
  },

  /**
   * Mark an individual expense as settled or unsettled
   */
  async toggleLedgerSettled(entryId: string, settled: boolean): Promise<boolean> {
    if (!isSupabaseConfigured || !entryId) return false;
    try {
      const { error } = await supabase
        .from('living_ledgers' as any)
        .update({ settled } as any)
        .eq('id', entryId);

      if (error) {
        console.error('Error updating settled state:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Exception in toggleLedgerSettled:', err);
      return false;
    }
  },

  /**
   * Mark all unsettled expenses for the entire squad as settled in one action
   */
  async settleAllLedgerEntries(squadId: string): Promise<boolean> {
    if (!isSupabaseConfigured || !squadId) return false;
    try {
      const { error } = await supabase
        .from('living_ledgers' as any)
        .update({ settled: true } as any)
        .eq('squad_id', squadId)
        .eq('settled', false);

      if (error) {
        console.error('Error settling all ledger entries:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Exception in settleAllLedgerEntries:', err);
      return false;
    }
  },

  /**
   * Subscribe to Realtime postgres changes on public.living_ledgers for a squad
   */
  subscribeToLedger(squadId: string, callback: () => void) {
    if (!isSupabaseConfigured || !squadId) return () => {};

    const channel = supabase
      .channel(uniqueChannelName(`living_ledgers:${squadId}`))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'living_ledgers',
          filter: `squad_id=eq.${squadId}`,
        },
        () => {
          callback();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  /**
   * Calculate live net balance between current resident and partner
   * Computes exact tabular-nums settlement summary
   */
  calculateNetBalance(
    entries: LivingLedgerRow[],
    currentUserId: string,
    partnerId: string,
    partnerName: string = 'Partner'
  ): NetBalanceSummary {
    let myTotalPaid = 0;
    let partnerTotalPaid = 0;
    let unsettledCount = 0;
    let totalSpend = 0;

    for (const item of entries) {
      const amt = Number(item.amount) || 0;
      totalSpend += amt;

      if (item.settled) continue;
      unsettledCount++;

      if (item.paid_by === currentUserId) {
        myTotalPaid += amt;
      } else if (item.paid_by === partnerId) {
        partnerTotalPaid += amt;
      }
    }

    // Net difference: (myPaid - partnerPaid) / 2
    const netDifference = Math.round((myTotalPaid - partnerTotalPaid) / 2);

    let status: 'owes_you' | 'you_owe' | 'settled' = 'settled';
    let summaryText = 'All settled up';
    const absDiff = Math.abs(netDifference);

    if (netDifference > 0) {
      status = 'owes_you';
      summaryText = `${partnerName} owes you ₹${absDiff.toLocaleString('en-IN')}`;
    } else if (netDifference < 0) {
      status = 'you_owe';
      summaryText = `You owe ${partnerName} ₹${absDiff.toLocaleString('en-IN')}`;
    }

    return {
      myTotalPaid,
      partnerTotalPaid,
      netAmount: absDiff,
      status,
      summaryText,
      unsettledCount,
      totalSpend,
    };
  },
};

// Also export alias livingLedgerService for seamless compatibility with existing imports
export { livingOsService as livingLedgerService };
export default livingOsService;
