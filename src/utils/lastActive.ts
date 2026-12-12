/** "Active now" / "Active 2h ago" from public_profiles.last_active_at. */

/** The heartbeat runs every 2 minutes, so anything this recent is "now". */
export const ACTIVE_NOW_MS = 5 * 60 * 1000;
const HIDE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

export function formatLastActive(lastActiveAt: string | null | undefined, now = Date.now()): string | null {
  if (!lastActiveAt) return null;
  const at = Date.parse(lastActiveAt);
  if (Number.isNaN(at)) return null;
  const ago = Math.max(0, now - at);
  if (ago < ACTIVE_NOW_MS) return 'Active now';
  if (ago > HIDE_AFTER_MS) return null; // too old to be useful
  const minutes = Math.floor(ago / 60000);
  if (minutes < 60) return `Active ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Active ${days}d ago`;
}

export const isActiveNow = (lastActiveAt: string | null | undefined, now = Date.now()) =>
  formatLastActive(lastActiveAt, now) === 'Active now';
