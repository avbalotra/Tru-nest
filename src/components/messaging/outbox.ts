/**
 * Messages on their way out, plus unsent drafts. Kept outside React and mirrored to
 * localStorage, so typed text survives a failed send, a thread switch or a reload.
 */
import { useSyncExternalStore } from 'react';
import { ChatError, messagingService } from '../../services/messagingService';
import { readJson, writeJson } from '../../services/demoStore';
import type { Database } from '../../types/database.types';

type MessageRow = Database['public']['Tables']['messages']['Row'];

export interface Outgoing {
  id: string;
  conversationId: string;
  content: string;
  createdAt: string;
  status: 'sending' | 'failed';
}

export type OutboxEvent =
  | { type: 'delivered'; message: MessageRow }
  | { type: 'rejected'; conversationId: string; error: ChatError };

const outboxKey = (userId: string) => `nestr_outbox:${userId}`;
const draftsKey = (userId: string) => `nestr_drafts:${userId}`;

const state = new Map<string, Outgoing[]>();
const renderers = new Set<() => void>();
const eventListeners = new Set<(event: OutboxEvent) => void>();
let queue: Promise<void> = Promise.resolve();

function list(userId: string): Outgoing[] {
  let items = state.get(userId);
  if (!items) {
    // Whatever was mid-send when the page closed: offer a retry (safe, IDs are reused).
    items = readJson<Outgoing[]>(outboxKey(userId), []).map(m => ({ ...m, status: 'failed' }));
    state.set(userId, items);
  }
  return items;
}

function update(userId: string, change: (items: Outgoing[]) => Outgoing[]) {
  const next = change(list(userId));
  state.set(userId, next);
  writeJson(outboxKey(userId), next);
  renderers.forEach(fn => fn());
}

export const getDraft = (userId: string, conversationId: string): string =>
  readJson<Record<string, string>>(draftsKey(userId), {})[conversationId] || '';

export function saveDraft(userId: string, conversationId: string, text: string) {
  const drafts = readJson<Record<string, string>>(draftsKey(userId), {});
  if (text) drafts[conversationId] = text;
  else delete drafts[conversationId];
  writeJson(draftsKey(userId), drafts);
}

async function deliver(userId: string, item: Outgoing) {
  try {
    const message = await messagingService.sendMessage({
      id: item.id,
      conversation_id: item.conversationId,
      sender_id: userId,
      content: item.content,
      type: 'text',
    });
    eventListeners.forEach(fn => fn({ type: 'delivered', message }));
    update(userId, items => items.filter(m => m.id !== item.id));
  } catch (err) {
    const error = err instanceof ChatError ? err : new ChatError('failed', 'Something went wrong. Try again.');
    if (error.code === 'failed') {
      update(userId, items => items.map(m => (m.id === item.id ? { ...m, status: 'failed' } : m)));
      return;
    }
    // Retrying can't help (blocked, or waiting for a reply): give the text back as a draft.
    const draft = getDraft(userId, item.conversationId);
    saveDraft(userId, item.conversationId, draft ? `${item.content}\n${draft}` : item.content);
    update(userId, items => items.filter(m => m.id !== item.id));
    eventListeners.forEach(fn => fn({ type: 'rejected', conversationId: item.conversationId, error }));
  }
}

// One at a time, so messages arrive in the order they were typed.
const enqueue = (userId: string, item: Outgoing) => {
  queue = queue.then(() => deliver(userId, item));
};

export const outbox = {
  send(userId: string, conversationId: string, content: string) {
    const item: Outgoing = {
      id: crypto.randomUUID(),
      conversationId,
      content,
      createdAt: new Date().toISOString(),
      status: 'sending',
    };
    update(userId, items => [...items, item]);
    enqueue(userId, item);
  },
  retry(userId: string, id: string) {
    const item = list(userId).find(m => m.id === id);
    if (!item || item.status === 'sending') return;
    update(userId, items => items.map(m => (m.id === id ? { ...m, status: 'sending' } : m)));
    enqueue(userId, item);
  },
  discard(userId: string, id: string) {
    update(userId, items => items.filter(m => m.id !== id));
  },
  onEvent(fn: (event: OutboxEvent) => void) {
    eventListeners.add(fn);
    return () => {
      eventListeners.delete(fn);
    };
  },
};

const subscribe = (fn: () => void) => {
  renderers.add(fn);
  return () => {
    renderers.delete(fn);
  };
};

export function useOutbox(userId: string): Outgoing[] {
  return useSyncExternalStore(subscribe, () => list(userId));
}
