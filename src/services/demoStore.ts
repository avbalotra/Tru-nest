/**
 * Browser-only storage for what a user decided about demo people.
 * Demo IDs never reach Supabase.
 */
export type DemoDecision = 'liked' | 'passed' | 'blocked';

const decisionsKey = (userId: string) => `nestr_demo_decisions:${userId}`;

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when storage is blocked or full. */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getDemoDecisions(userId: string): Record<string, DemoDecision> {
  return readJson(decisionsKey(userId), {});
}

export function setDemoDecision(userId: string, demoId: string, decision: DemoDecision | null): boolean {
  const all = getDemoDecisions(userId);
  if (decision) all[demoId] = decision;
  else delete all[demoId];
  return writeJson(decisionsKey(userId), all);
}

/** "Start over": forget likes and passes, keep blocks. */
export function resetDemoDecisions(userId: string): void {
  const blocked = Object.entries(getDemoDecisions(userId)).filter(([, d]) => d === 'blocked');
  writeJson(decisionsKey(userId), Object.fromEntries(blocked));
}

/** Fixed per ID: every third demo person likes you back. */
export function demoLikesBack(demoId: string): boolean {
  return Number(demoId.slice(-4)) % 3 === 1;
}

export function isDemoMatch(userId: string, demoId: string): boolean {
  return getDemoDecisions(userId)[demoId] === 'liked' && demoLikesBack(demoId);
}
