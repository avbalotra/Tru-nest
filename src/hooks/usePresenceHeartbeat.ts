import { useEffect } from 'react';
import { profileService } from '../services/profileService';

export const HEARTBEAT_MS = 2 * 60 * 1000;

/**
 * Updates the signed-in person's last_active_at at most every 2 minutes, and
 * only while the tab is visible. The server also rate limits (once a minute).
 */
export function usePresenceHeartbeat(userId: string | null | undefined): void {
  useEffect(() => {
    if (!userId) return;
    let last = 0;
    const beat = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - last < HEARTBEAT_MS) return;
      last = now;
      void profileService.touchLastActive();
    };
    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', beat);
    };
  }, [userId]);
}
