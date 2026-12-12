import { requestUnreadRefresh } from '../utils/unreadEvents';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { onRejoin, onResume, uniqueChannelName } from '../lib/realtime';
import type { Database } from '../types/database.types';
import { getCachedOrFetch, invalidateCache } from '../utils/queryCache';
import { isSampleId } from '../data/sampleData';
import { demoChatService } from './demoChatService';

type MessageRow = Database['public']['Tables']['messages']['Row'];
type MessageInsert = Database['public']['Tables']['messages']['Insert'];

export interface ConversationSummary {
  id: string;
  partnerProfile: {
    id: string;
    name: string;
    imageUrl: string | null;
    photos?: string[];
    city: string;
    locality: string;
    profession?: string | null;
    verified_institution?: string | null;
  };
  lastMessageText: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  /** A demo match that should show in the inbox before any message. */
  isMatch?: boolean;
}

export interface ChatListener {
  onMessage: (message: MessageRow) => void;
  onTyping?: (typing: boolean) => void;
  /** The live connection came back (or the tab woke up): fetch anything missed. */
  onReconnect?: () => void;
}

/** 'waiting': first message sent, no reply yet. 'failed': anything worth retrying. */
export class ChatError extends Error {
  constructor(
    public readonly code: 'blocked' | 'waiting' | 'failed',
    message: string
  ) {
    super(message);
  }
}

/** SQLSTATEs raised in 20261203000000_start_conversation.sql. */
function toChatError(error: { code?: string; message: string }): ChatError {
  if (error.code === 'TN001') return new ChatError('blocked', "You can't message this person.");
  if (error.code === 'TN002') return new ChatError('waiting', 'You can send more once they reply.');
  console.error('Chat error:', error.code, error.message);
  if (error.code === 'P0002') return new ChatError('failed', 'This person is no longer on Tru-Nest.');
  return new ChatError('failed', 'Something went wrong. Check your connection and try again.');
}

export const messagingService = {
  /** Inbox: real conversations plus demo chats, newest first. */
  async getConversations(currentUserId: string): Promise<ConversationSummary[]> {
    if (!currentUserId) return [];
    const real = await this.getRealConversations(currentUserId);
    const time = (c: ConversationSummary) => (c.lastMessageAt ? Date.parse(c.lastMessageAt) : 0);
    return [...real, ...demoChatService.getConversations(currentUserId)].sort((a, b) => time(b) - time(a));
  },

  /**
   * Fetch active conversations for current user from Supabase.
   * Real database queries only — zero fake threads.
   * Cached with stale-while-revalidate for instant (<100ms) inbox switching.
   * Concurrent partner fetching for zero waterfall delay.
   */
  async getRealConversations(currentUserId: string): Promise<ConversationSummary[]> {
    if (!isSupabaseConfigured || !currentUserId) return [];

    return getCachedOrFetch(`conversations:${currentUserId}`, async () => {
      try {
        // 1. Fetch conversation memberships for current user
        const blocked = await supabase
          .from('connections')
          .select('user_a_id, user_b_id')
          .eq('status', 'blocked')
          .or(`user_a_id.eq.${currentUserId},user_b_id.eq.${currentUserId}`);
        const blockedIds = new Set(
          (blocked.data || []).map(c => (c.user_a_id === currentUserId ? c.user_b_id : c.user_a_id))
        );

        const { data: memberRows, error } = await supabase
          .from('conversation_members')
          .select(`
            conversation_id,
            last_read_at,
            conversations (
              id,
              last_message_text,
              last_message_at
            )
          `)
          .eq('profile_id', currentUserId);

        if (error || !memberRows) return [];

        const summaries: ConversationSummary[] = [];

        // Concurrently fetch partner profiles & unread counts
        await Promise.all(
          memberRows.map(async row => {
            const conv = row.conversations as unknown as {
              id: string;
              last_message_text: string | null;
              last_message_at: string | null;
            } | null;
            if (!conv) return;

            // Fetch partner member's profile
            const { data: partnerMember } = await supabase
              .from('conversation_members')
              .select('profile_id, profiles:public_profiles(id, name, image_url, photos, city, locality, profession, verified_institution)')
              .eq('conversation_id', row.conversation_id)
              .neq('profile_id', currentUserId)
              .maybeSingle();

            if (partnerMember && partnerMember.profiles && !blockedIds.has(partnerMember.profile_id)) {
              const profile = partnerMember.profiles as unknown as {
                id: string;
                name: string;
                image_url: string | null;
                photos?: string[];
                city: string;
                locality: string;
                profession?: string | null;
                verified_institution?: string | null;
              };

              // Count unread messages with slim 'id' selection
              let unreadCount = 0;
              if (row.last_read_at) {
                const { count } = await supabase
                  .from('messages')
                  .select('id', { count: 'exact', head: true })
                  .eq('conversation_id', row.conversation_id)
                  .gt('created_at', row.last_read_at)
                  .neq('sender_id', currentUserId);
                unreadCount = count || 0;
              }

              const primaryImage =
                (profile.photos && profile.photos.length > 0 && profile.photos[0]) ||
                profile.image_url;

              summaries.push({
                id: row.conversation_id,
                partnerProfile: {
                  id: profile.id,
                  name: profile.name,
                  imageUrl: primaryImage,
                  photos: profile.photos,
                  city: profile.city,
                  locality: profile.locality,
                  profession: profile.profession,
                  verified_institution: profile.verified_institution,
                },
                lastMessageText: conv.last_message_text,
                lastMessageAt: conv.last_message_at,
                unreadCount,
              });
            }
          })
        );

        // Sort by latest message descending
        summaries.sort((a, b) => {
          const tA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
          const tB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
          return tB - tA;
        });

        return summaries;
      } catch (err) {
        console.error('Error fetching conversations:', err);
        return [];
      }
    }, 15000);
  },

  /**
   * Returns the conversation with this person, creating it if needed.
   * Throws ChatError when that isn't possible.
   */
  async getOrCreateConversation(currentUserId: string, partnerId: string): Promise<string> {
    if (isSampleId(partnerId)) {
      const id = demoChatService.start(currentUserId, partnerId);
      if (!id) throw new ChatError('blocked', "You can't message this person.");
      return id;
    }
    if (!isSupabaseConfigured) throw new ChatError('failed', 'Chat is not available right now.');

    const { data, error } = await supabase.rpc('start_conversation', { p_partner_id: partnerId });
    if (error) throw toChatError(error);
    invalidateCache('conversations:');
    return data;
  },

  /**
   * Newest messages first from the database, returned oldest to newest.
   * Pass `before` (created_at of the oldest loaded message) for the previous page.
   */
  async getMessages(
    userId: string,
    conversationId: string,
    before?: string,
    limit = 50
  ): Promise<{ messages: MessageRow[]; hasMore: boolean }> {
    if (isSampleId(conversationId)) {
      const all = demoChatService.getMessages(userId, conversationId).filter(m => !before || m.created_at < before);
      return { messages: all.slice(-limit), hasMore: all.length > limit };
    }
    if (!isSupabaseConfigured) return { messages: [], hasMore: false };

    let query = supabase.from('messages').select('*').eq('conversation_id', conversationId);
    if (before) query = query.lt('created_at', before);
    const { data, error } = await query.order('created_at', { ascending: false }).limit(limit + 1);
    if (error) throw toChatError(error);
    return { messages: data.slice(0, limit).reverse(), hasMore: data.length > limit };
  },

  /**
   * Sends a message. `id` is made by the client, so retrying a message that did
   * arrive returns the stored one instead of sending it twice.
   * Throws ChatError. The conversation's last-message fields are set by a DB trigger.
   */
  async sendMessage(message: MessageInsert): Promise<MessageRow> {
    if (isSampleId(message.conversation_id)) {
      const saved = demoChatService.send(message);
      if (!saved) throw new ChatError('failed', "Your browser couldn't save this message.");
      return saved;
    }
    if (!isSupabaseConfigured) throw new ChatError('failed', 'Chat is not available right now.');

    const { data, error } = await supabase.from('messages').insert(message).select().single();
    if (error?.code === '23505' && message.id) {
      const existing = await supabase.from('messages').select('*').eq('id', message.id).single();
      if (existing.data) return existing.data;
    }
    if (error) throw toChatError(error);
    invalidateCache('conversations:');
    return data;
  },

  /** The match between two people, if any. Decides whether the first-message limit applies. */
  async getConnection(userId: string, partnerId: string): Promise<{ status: string; updatedAt: string } | null> {
    if (isSampleId(partnerId) || !isSupabaseConfigured) return null;
    const [a, b] = userId < partnerId ? [userId, partnerId] : [partnerId, userId];
    const { data, error } = await supabase
      .from('connections')
      .select('status, updated_at')
      .eq('user_a_id', a)
      .eq('user_b_id', b)
      .maybeSingle();
    if (error) throw toChatError(error);
    return data ? { status: data.status, updatedAt: data.updated_at } : null;
  },

  /**
   * Mark conversation messages as read
   */
  async markAsRead(conversationId: string, profileId: string): Promise<void> {
    if (!conversationId || !profileId) return;
    if (isSampleId(conversationId)) {
      demoChatService.markAsRead(profileId, conversationId);
      requestUnreadRefresh();
      return;
    }
    if (!isSupabaseConfigured) return;

    await supabase
      .from('conversation_members')
      .update({ last_read_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .eq('profile_id', profileId);

    invalidateCache('conversations:');
    // Badge also updates via realtime on conversation_members; this covers realtime being off.
    requestUnreadRefresh();
  },

  /** Live incoming messages (Supabase Realtime, or the demo script). Returns an unsubscribe function. */
  subscribe(userId: string, conversationId: string, listener: ChatListener): () => void {
    if (isSampleId(conversationId)) return demoChatService.subscribe(userId, conversationId, listener);
    if (!isSupabaseConfigured) return () => {};

    const channel = supabase
      .channel(uniqueChannelName(`chat:${conversationId}`))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        payload => listener.onMessage(payload.new as MessageRow)
      )
      .subscribe(onRejoin(() => listener.onReconnect?.()));
    const stopResume = onResume(() => listener.onReconnect?.());
    return () => {
      stopResume();
      void supabase.removeChannel(channel);
    };
  },
};

export default messagingService;
