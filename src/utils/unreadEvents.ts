/** Window event that forces the unread badge (UnreadProvider) to refetch. */
export const UNREAD_REFRESH_EVENT = 'nestr:unread-refresh';

export function requestUnreadRefresh(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(UNREAD_REFRESH_EVENT));
}
