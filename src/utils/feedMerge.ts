/**
 * Merges a refreshed discover feed into the one on screen without changing
 * the card the person is looking at.
 *
 *  - People still in the feed keep their place (with fresh data).
 *  - People gone from the feed (blocked, decided elsewhere) are dropped, except
 *    the current card, which stays until it's swiped.
 *  - New real people go after the existing real people, but never before the
 *    current card. New demo people go at the end. Real people stay ahead of
 *    demo people.
 */
export function mergeFeed<T extends { profile: { id: string } }>(
  onScreen: T[],
  fresh: T[],
  currentId: string | null,
  isDemo: (id: string) => boolean
): T[] {
  const freshById = new Map(fresh.map(item => [item.profile.id, item]));
  const onScreenIds = new Set(onScreen.map(item => item.profile.id));

  const kept = onScreen
    .filter(item => freshById.has(item.profile.id) || item.profile.id === currentId)
    .map(item => freshById.get(item.profile.id) ?? item);

  const added = fresh.filter(item => !onScreenIds.has(item.profile.id));
  const addedReal = added.filter(item => !isDemo(item.profile.id));
  const addedDemo = added.filter(item => isDemo(item.profile.id));

  let lastReal = -1;
  kept.forEach((item, i) => {
    if (!isDemo(item.profile.id)) lastReal = i;
  });
  const currentIndex = currentId ? kept.findIndex(item => item.profile.id === currentId) : -1;
  const at = Math.max(lastReal + 1, currentIndex + 1);

  return [...kept.slice(0, at), ...addedReal, ...kept.slice(at), ...addedDemo];
}
