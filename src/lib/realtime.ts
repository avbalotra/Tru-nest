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
