import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { uniqueChannelName } from '../lib/realtime';
import { useAuth } from './AuthContext';
import { UNREAD_REFRESH_EVENT } from '../utils/unreadEvents';
import { demoChatService } from '../services/demoChatService';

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
        const senderId = (payload.new as { sender_id?: string } | null)?.sender_id;
        if (senderId !== userId) refreshUnread();
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversation_members', filter: `profile_id=eq.${userId}` },
        () => refreshUnread()
      )
      .subscribe();

    const onManualRefresh = () => refreshUnread();
    window.addEventListener(UNREAD_REFRESH_EVENT, onManualRefresh);

    return () => {
      window.removeEventListener(UNREAD_REFRESH_EVENT, onManualRefresh);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      void supabase.removeChannel(channel);
    };
  }, [userId, fetchUnread, refreshUnread]);

  const value = useMemo(() => ({ unreadTotal, refreshUnread }), [unreadTotal, refreshUnread]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
};

export const useUnreadTotal = () => useContext(UnreadContext);
