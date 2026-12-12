/**
 * Pure helpers for the 6-photo gallery: where new photos go, which storage
 * files a photo URL points at, and the messages shown after a batch.
 */

export const PHOTO_SLOTS = 6;
export const PHOTO_BUCKET = 'profile-photos';

/** Always exactly 6 entries, '' for an empty slot. */
export function normalizePhotos(photos: readonly (string | null | undefined)[] | null | undefined): string[] {
  return Array.from({ length: PHOTO_SLOTS }, (_, i) => (photos?.[i] || '').trim());
}

export interface SlotPlan {
  /** Slot index (0-5) for each accepted file, in file order. */
  targets: number[];
  /** Files that didn't fit. */
  leftOut: number;
}

/**
 * Where a batch of `fileCount` new photos goes. Only empty slots are used,
 * so an existing photo is never replaced by a batch.
 *
 * @param photos   current gallery (6 entries, '' = empty)
 * @param reserved slots taken by photos still uploading or failed
 * @param startSlot slot the person clicked: the first photo goes there (if
 *                  it's free), the rest into the following empty slots, then
 *                  any empty slots before it.
 */
export function planSlots(photos: readonly string[], fileCount: number, reserved: readonly number[] = [], startSlot?: number): SlotPlan {
  const taken = new Set(reserved);
  const free = normalizePhotos(photos)
    .map((url, i) => (url || taken.has(i) ? -1 : i))
    .filter(i => i >= 0);
  const start = startSlot ?? 0;
  const ordered = [...free.filter(i => i >= start), ...free.filter(i => i < start)];
  const targets = ordered.slice(0, Math.max(0, fileCount));
  return { targets, leftOut: Math.max(0, fileCount - targets.length) };
}

/**
 * Storage path ("<userId>/<file>") of a profile-photos public URL, or null if
 * the URL isn't a file in this person's own folder (never delete those).
 * Works for the old photo_<n>.webp files and the new unique names.
 */
export function pathFromPhotoUrl(url: string | null | undefined, userId: string): string | null {
  if (!url || !userId) return null;
  const marker = `/object/public/${PHOTO_BUCKET}/`;
  const at = url.indexOf(marker);
  if (at < 0) return null;
  let path = url.slice(at + marker.length).split(/[?#]/)[0];
  try {
    path = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (!path.startsWith(`${userId}/`) || path.includes('..') || path.length <= userId.length + 1) return null;
  return path;
}

/**
 * Files that can be deleted once `removedUrls` are gone from the gallery:
 * only paths no remaining slot still shows (old uploads were moved by
 * swapping URLs, so slot 2 can be showing photo_1.webp).
 */
export function unusedPaths(removedUrls: readonly string[], remaining: readonly string[], userId: string): string[] {
  const inUse = new Set(remaining.map(u => pathFromPhotoUrl(u, userId)).filter(Boolean) as string[]);
  const out = new Set<string>();
  for (const url of removedUrls) {
    const path = pathFromPhotoUrl(url, userId);
    if (path && !inUse.has(path)) out.add(path);
  }
  return [...out];
}

const photosWord = (n: number) => (n === 1 ? 'photo' : 'photos');

/** "Added 4 photos. 2 were left out because you can have 6." */
export function batchSummary(added: number, leftOut: number, failed = 0): string {
  const parts: string[] = [];
  if (added > 0) parts.push(`Added ${added} ${photosWord(added)}.`);
  if (failed > 0) parts.push(`${failed} ${photosWord(failed)} couldn’t be uploaded.`);
  if (leftOut > 0) parts.push(`${leftOut} ${leftOut === 1 ? 'was' : 'were'} left out because you can have ${PHOTO_SLOTS}.`);
  return parts.join(' ');
}

/** "Uploading 3 of 6…" */
export function progressText(finished: number, total: number): string {
  return `Uploading ${Math.min(finished + 1, total)} of ${total}…`;
}
