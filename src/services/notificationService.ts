import { supabase } from '../lib/supabase';
import { onRejoin, onResume, uniqueChannelName } from '../lib/realtime';
import type { Database } from '../types/database.types';
import { getCachedOrFetch, invalidateCache } from '../utils/queryCache';

export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type NotificationType = NotificationRow['type'];

export const notificationService = {
  /**
   * Fetch recent notifications for a user (stale-while-revalidate cached).
   * Slim explicit column selection to reduce network bandwidth.
   */
  async getNotifications(userId: string, limit = 25): Promise<NotificationRow[]> {
    if (!userId) return [];

    return getCachedOrFetch(`notifications:${userId}:${limit}`, async () => {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('id, user_id, type, title, body, link, is_read, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(limit);

        if (error) {
          console.error('Error fetching notifications:', error);
          return [];
        }

        return (data as NotificationRow[]) || [];
      } catch (err) {
        console.error('Error in getNotifications:', err);
        return [];
      }
    }, 15000);
  },

  /**
   * Get unread notification count
   */
  async getUnreadCount(userId: string): Promise<number> {
    if (!userId) return 0;

    return getCachedOrFetch(`notifications:unread:${userId}`, async () => {
      try {
        const { count, error } = await supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('is_read', false);

        if (error) {
          console.error('Error getting unread notification count:', error);
          return 0;
        }

        return count || 0;
      } catch (err) {
        console.error('Error in getUnreadCount:', err);
        return 0;
      }
    }, 10000);
  },

  /**
   * Mark a single notification as read
   */
  async markAsRead(notificationId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (error) {
        console.error('Error marking notification as read:', error);
        return false;
      }

      invalidateCache('notifications:');
      return true;
    } catch (err) {
      console.error('Error in markAsRead:', err);
      return false;
    }
  },

  /**
   * Mark all notifications for a user as read
   */
  async markAllAsRead(userId: string): Promise<boolean> {
    if (!userId) return false;

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);

      if (error) {
        console.error('Error marking all notifications as read:', error);
        return false;
      }

      invalidateCache('notifications:');
      return true;
    } catch (err) {
      console.error('Error in markAllAsRead:', err);
      return false;
    }
  },

  /**
   * Subscribe to live Realtime notifications for the authenticated user
   */
  subscribeToNotifications(
    userId: string,
    onNewNotification: (notification: NotificationRow) => void,
    /** Called after a dropped connection or when the tab wakes up, to refetch. */
    onReconnect?: () => void
  ): () => void {
    if (!userId) return () => {};

    const channelName = uniqueChannelName(`user-notifications:${userId}`);
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        payload => {
          if (payload.new) {
            onNewNotification(payload.new as NotificationRow);
          }
        }
      )
      .subscribe(onRejoin(() => onReconnect?.()));
    const stopResume = onReconnect ? onResume(onReconnect) : () => {};

    return () => {
      stopResume();
      supabase.removeChannel(channel);
    };
  },
};
