/**
 * Supabase returns the EXISTING channel when `supabase.channel(name)` is called
 * with a name that's already open. If that channel was already subscribed,
 * adding `.on('postgres_changes', ...)` to it throws:
 *   "cannot add postgres_changes callbacks ... after subscribe()"
 * This happens when two components subscribe to the same topic (e.g. the
 * notification toast and bell) or when React StrictMode mounts an effect twice.
 * Giving every subscription its own name avoids the collision.
 */
let channelCounter = 0;

export function uniqueChannelName(topic: string): string {
  channelCounter += 1;
  return `${topic}:${channelCounter}:${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Status callback for `channel.subscribe(...)` that calls `onReconnect` every
 * time the channel joins again after the first time. supabase-js rejoins on
 * its own after a dropped socket, but events sent while it was away are lost,
 * so callers use this to fetch what they missed.
 */
export function onRejoin(onReconnect: () => void): (status: string) => void {
  let joined = false;
  let lost = false;
  return status => {
    if (status === 'SUBSCRIBED') {
      if (joined && lost) onReconnect();
      joined = true;
      lost = false;
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      lost = true;
    }
  };
}

/**
 * Calls `cb` when the browser comes back online or the tab becomes visible
 * again (sockets are often throttled or dropped in background tabs).
 * Returns a cleanup function.
 */
export function onResume(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onVisible = () => {
    if (document.visibilityState === 'visible') cb();
  };
  window.addEventListener('online', cb);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.removeEventListener('online', cb);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
