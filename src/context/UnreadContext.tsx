import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { onRejoin, onResume, uniqueChannelName } from '../lib/realtime';
import { useAuth } from './AuthContext';
import { UNREAD_REFRESH_EVENT, requestUnreadRefresh } from '../utils/unreadEvents';
import { demoChatService } from '../services/demoChatService';
import { profileService } from '../services/profileService';
import { triggerInAppPillToast } from '../components/NotificationCenter';
import { isChatOnScreen } from '../utils/activeChat';

interface IncomingMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

/** In-app alert for a message in a chat that isn't open on screen. */
async function alertNewMessage(userId: string, message: IncomingMessage) {
  if (isChatOnScreen(message.conversation_id)) return;
  const sender = await profileService.getProfile(message.sender_id).catch(() => null);
  if (isChatOnScreen(message.conversation_id)) return; // opened it meanwhile
  const firstName = (sender?.name || '').trim().split(/\s+/)[0] || 'someone';
  const body = message.content.length > 90 ? `${message.content.slice(0, 87)}…` : message.content;
  triggerInAppPillToast({
    id: `local:${message.id}`,
    user_id: userId,
    type: 'message',
    title: `New message from ${firstName}`,
    body,
    link: `/messages/${message.conversation_id}`,
    is_read: true, // local only: nothing to mark in the database
    created_at: message.created_at,
  });
}

interface UnreadContextType {
  unreadTotal: number;
  refreshUnread: () => void;
}

const UnreadContext = createContext<UnreadContextType>({
  unreadTotal: 0,
  refreshUnread: () => {},
});

/**
 * Single source of truth for the unread-message badge (AppNavbar + MobileBottomNav).
 * One `get_unread_total()` RPC on login, then refreshed by realtime events on
 * `messages` (new message) and the user's `conversation_members` rows (read
 * receipts) instead of on every route change.
 */
export const UnreadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [realUnread, setRealUnread] = useState(0);
  const [demoUnread, setDemoUnread] = useState(0);
  const unreadTotal = realUnread + demoUnread;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeq = useRef(0);

  const fetchUnread = useCallback(async () => {
    setDemoUnread(userId ? demoChatService.getUnreadTotal(userId) : 0);
    if (!isSupabaseConfigured || !userId) {
      setRealUnread(0);
      return;
    }
    const seq = ++requestSeq.current;
    const { data, error } = await supabase.rpc('get_unread_total');
    if (seq !== requestSeq.current) return; // a newer request superseded this one
    if (error) {
      console.warn('Error fetching unread total:', error.message);
      return;
    }
    setRealUnread(typeof data === 'number' ? data : Number(data) || 0);
  }, [userId]);

  // Coalesce bursts of realtime events into one RPC.
  const refreshUnread = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      void fetchUnread();
    }, 300);
  }, [fetchUnread]);

  useEffect(() => {
    void fetchUnread();
    if (!isSupabaseConfigured || !userId) return;

    const channel = supabase
      .channel(uniqueChannelName(`unread:${userId}`))
      // RLS scopes realtime rows to conversations the user can read.
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        const message = payload.new as IncomingMessage | null;
        if (!message || message.sender_id === userId) return;
        // Badge (refreshUnread via the listener below) and the inbox list both refresh.
        requestUnreadRefresh();
        void alertNewMessage(userId, message);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversation_members', filter: `profile_id=eq.${userId}` },
        () => refreshUnread()
      )
      // Missed events while disconnected: recount (the inbox reloads when the total changes).
      .subscribe(onRejoin(() => refreshUnread()));

    const onManualRefresh = () => refreshUnread();
    window.addEventListener(UNREAD_REFRESH_EVENT, onManualRefresh);
    const stopResume = onResume(() => refreshUnread());

    return () => {
      stopResume();
      window.removeEventListener(UNREAD_REFRESH_EVENT, onManualRefresh);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      void supabase.removeChannel(channel);
    };
  }, [userId, fetchUnread, refreshUnread]);

  const value = useMemo(() => ({ unreadTotal, refreshUnread }), [unreadTotal, refreshUnread]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
};

export const useUnreadTotal = () => useContext(UnreadContext);
