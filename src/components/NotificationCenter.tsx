import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Sparkles,
  MessageCircle,
  Calendar,
  ShieldCheck,
  X,
  Check,
  CheckCheck,
  ArrowUpRight,
  Heart,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationService, type NotificationRow, type NotificationType } from '../services/notificationService';
import { invalidateCache } from '../utils/queryCache';
import { playNotificationChime } from '../utils/soundEffects';

// Global event bus for triggering in-app floating pill toasts
const TOAST_EVENT = 'nestr:show-pill-toast';

export function triggerInAppPillToast(notification: NotificationRow) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: notification }));
  }
}

/**
 * Format relative time (e.g., "Just now", "5m ago", "2h ago", "1d ago")
 */
function formatRelativeTime(dateString: string): string {
  try {
    const diff = (Date.now() - new Date(dateString).getTime()) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  } catch {
    return 'Recent';
  }
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'match':
      return {
        icon: Sparkles,
        bg: 'bg-[#DCE7DC]',
        color: 'text-[#345348]',
        badgeText: 'Match',
      };
    case 'like':
      return {
        icon: Heart,
        bg: 'bg-[#FBE9E4]',
        color: 'text-[#B5523B]',
        badgeText: 'Like',
      };
    case 'message':
      return {
        icon: MessageCircle,
        bg: 'bg-[#345348]',
        color: 'text-white',
        badgeText: 'Message',
      };
    case 'viewing':
      return {
        icon: Calendar,
        bg: 'bg-[#EFECE6]',
        color: 'text-[#345348]',
        badgeText: 'Viewing',
      };
    default:
      return {
        icon: ShieldCheck,
        bg: 'bg-[#DCE7DC]',
        color: 'text-[#345348]',
        badgeText: 'Trust',
      };
  }
}

/**
 * =========================================================================
 * 1. DYNAMIC ISLAND FLOATING PILL TOAST (Top-Center)
 * =========================================================================
 */
export const NotificationPillToast: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeToast, setActiveToast] = useState<NotificationRow | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const dismissTimerRef = useRef<NodeJS.Timeout | null>(null);

  const clearTimer = () => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  };

  const scheduleDismiss = useCallback(() => {
    clearTimer();
    dismissTimerRef.current = setTimeout(() => {
      setActiveToast(null);
    }, 4500);
  }, []);

  const handleShowToast = useCallback(
    (notif: NotificationRow) => {
      setActiveToast(notif);
      playNotificationChime();
      scheduleDismiss();
    },
    [scheduleDismiss]
  );

  // Listen to in-app programmatic toast events
  useEffect(() => {
    const handleEvent = (e: Event) => {
      const customEvent = e as CustomEvent<NotificationRow>;
      if (customEvent.detail) {
        handleShowToast(customEvent.detail);
      }
    };

    window.addEventListener(TOAST_EVENT, handleEvent);

    return () => {
      window.removeEventListener(TOAST_EVENT, handleEvent);
      clearTimer();
    };
  }, [handleShowToast]);

  // Subscribe to real-time database notifications
  useEffect(() => {
    if (!user) return;

    const unsubscribe = notificationService.subscribeToNotifications(user.id, notif => {
      handleShowToast(notif);
    });

    return () => {
      unsubscribe();
    };
  }, [user, handleShowToast]);

  // Handle hover pausing
  useEffect(() => {
    if (isHovered) {
      clearTimer();
    } else if (activeToast) {
      scheduleDismiss();
    }
  }, [isHovered, activeToast, scheduleDismiss]);

  const handleClickToast = () => {
    if (!activeToast) return;

    if (!activeToast.is_read) {
      notificationService.markAsRead(activeToast.id).catch(() => {});
    }

    const targetRoute =
      activeToast.link ||
      (activeToast.type === 'match' || activeToast.type === 'like'
        ? '/matches'
        : activeToast.type === 'message'
        ? '/messages'
        : activeToast.type === 'viewing'
        ? '/explore'
        : '/my-profile');

    setActiveToast(null);
    navigate(targetRoute);
  };

  return (
    <AnimatePresence>
      {activeToast && (
        <motion.div
          initial={{ opacity: 0, y: -24, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onClick={handleClickToast}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] max-w-md w-[92vw] sm:w-auto cursor-pointer"
        >
          <div className="nestr-glass rounded-full px-4 py-2.5 shadow-[0_12px_36px_rgba(36,59,53,0.12)] border border-white/80 bg-[#F8F7F3]/95 flex items-center gap-3 active:scale-[0.98] transition-transform">
            {/* Category Icon */}
            {(() => {
              const meta = getNotificationIcon(activeToast.type);
              const Icon = meta.icon;
              return (
                <div
                  className={`w-8 h-8 rounded-full ${meta.bg} ${meta.color} flex items-center justify-center shrink-0 shadow-minimal-xs`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              );
            })()}

            {/* Notification Text */}
            <div className="min-w-0 pr-1">
              <div className="flex items-center gap-1.5">
                <span className="font-serif font-bold text-xs text-[#243B35] leading-tight truncate">
                  {activeToast.title}
                </span>
                <span className="text-[9px] font-mono text-[#858C87] shrink-0">
                  {formatRelativeTime(activeToast.created_at)}
                </span>
              </div>
              <p className="text-[11px] text-[#858C87] truncate max-w-[200px] sm:max-w-[260px]">
                {activeToast.body}
              </p>
            </div>

            {/* Action arrow + Dismiss */}
            <div className="flex items-center gap-1 ml-auto shrink-0 pl-1">
              <span className="text-[10px] font-bold text-[#345348] hidden sm:inline">View</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#345348]" />
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setActiveToast(null);
                }}
                className="w-5 h-5 rounded-full hover:bg-[#EFECE6] text-[#858C87] hover:text-[#252B28] flex items-center justify-center ml-1 transition"
                aria-label="Dismiss notification"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * =========================================================================
 * 2. HEADER NOTIFICATION BELL & POPOVER DRAWER
 * =========================================================================
 */
export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      setLoading(true);
      const [list, count] = await Promise.all([
        notificationService.getNotifications(user.id, 20),
        notificationService.getUnreadCount(user.id),
      ]);
      setNotifications(list);
      setUnreadCount(count);
    } catch (err) {
      console.error('Error loading notification bell data:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Subscribe to live Realtime changes for bell counter
  useEffect(() => {
    if (!user) return;

    const unsubscribe = notificationService.subscribeToNotifications(
      user.id,
      newNotif => {
        invalidateCache('notifications:');
        setNotifications(prev => [newNotif, ...prev.filter(n => n.id !== newNotif.id)]);
        setUnreadCount(c => c + 1);
      },
      () => {
        invalidateCache('notifications:');
        void loadNotifications();
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user, loadNotifications]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleMarkAllRead = async () => {
    if (!user) return;
    setUnreadCount(0);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    await notificationService.markAllAsRead(user.id);
  };

  const handleItemClick = async (notif: NotificationRow) => {
    if (!notif.is_read) {
      setNotifications(prev =>
        prev.map(n => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount(c => Math.max(0, c - 1));
      await notificationService.markAsRead(notif.id);
    }

    setIsOpen(false);

    const targetRoute =
      notif.link ||
      (notif.type === 'match'
        ? '/matches'
        : notif.type === 'message'
        ? '/messages'
        : notif.type === 'viewing'
        ? '/explore'
        : '/my-profile');

    navigate(targetRoute);
  };

  if (!user) return null;

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex items-center justify-center w-10 h-10 rounded-2xl bg-white hover:bg-[#F4F5F1] border border-[#E9EBE6] text-[#252B28] shadow-minimal-xs transition active:scale-[0.96] focus:outline-none"
        title="Notifications"
        aria-label="View notifications"
      >
        <Bell className="w-4 h-4 text-[#345348]" />

        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-black text-white bg-[#345348] rounded-full shadow-minimal-xs border-2 border-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Frosted Glass Popover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 mt-2 w-80 sm:w-96 rounded-3xl bg-white/95 border border-[#E9EBE6] shadow-minimal-lg p-3 z-50 overflow-hidden text-[#252B28]"
          >
            {/* Popover Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#E9EBE6] mb-1">
              <div className="flex items-center gap-2">
                <h3 className="font-serif font-bold text-base text-[#243B35]">Notifications</h3>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DCE7DC] text-[#345348]">
                    {unreadCount} new
                  </span>
                )}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-bold text-[#345348] hover:underline flex items-center gap-1 transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* Notification List */}
            <div className="max-h-[380px] overflow-y-auto divide-y divide-[#F4F5F1]">
              {loading && notifications.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#858C87]">
                  Loading notifications...
                </div>
              ) : notifications.length === 0 ? (
                /* Editorial Zero-State */
                <div className="py-10 px-4 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] flex items-center justify-center mx-auto mb-3 text-[#345348]">
                    <ShieldCheck className="w-6 h-6 text-[#345348]" />
                  </div>
                  <h4 className="font-serif font-bold text-sm text-[#243B35]">
                    All caught up
                  </h4>
                  <p className="text-xs text-[#858C87] mt-1 leading-relaxed max-w-xs mx-auto">
                    You will be notified here when Pune flatmates connect with you, send messages, or confirm home viewings.
                  </p>
                </div>
              ) : (
                notifications.map(item => {
                  const meta = getNotificationIcon(item.type);
                  const Icon = meta.icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`w-full text-left p-3 rounded-2xl transition flex items-start gap-3 hover:bg-[#F8F7F3] ${
                        !item.is_read ? 'bg-[#F4F5F1]/80' : ''
                      }`}
                    >
                      {/* Icon */}
                      <div
                        className={`w-8 h-8 rounded-full ${meta.bg} ${meta.color} flex items-center justify-center shrink-0 mt-0.5 shadow-minimal-xs`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between mb-0.5">
                          <h5 className="font-serif font-bold text-xs text-[#243B35] truncate pr-1">
                            {item.title}
                          </h5>
                          <span className="text-[10px] text-[#858C87] shrink-0 font-mono">
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#858C87] leading-snug line-clamp-2">
                          {item.body}
                        </p>
                      </div>

                      {/* Unread indicator dot */}
                      {!item.is_read && (
                        <div className="w-2 h-2 rounded-full bg-[#345348] shrink-0 mt-2" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
