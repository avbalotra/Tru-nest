/**
 * Chats with demo people. Same shape as the real chat, but kept in localStorage with
 * scripted replies: no Supabase, no AI. A demo chat's ID is the demo person's profile ID.
 */
import type { Database } from '../types/database.types';
import { getDemoPrompts, getDemoRecord, type LifestyleRow, type ProfileRow } from '../data/sampleData';
import { requestUnreadRefresh } from '../utils/unreadEvents';
import { demoLikesBack, getDemoDecisions, readJson, writeJson } from './demoStore';
import type { ChatListener, ConversationSummary } from './messagingService';

type MessageRow = Database['public']['Tables']['messages']['Row'];
type MessageInsert = Database['public']['Tables']['messages']['Insert'];

interface DemoThread {
  messages: MessageRow[];
  lastReadAt: string;
}

const TYPING_DELAY_MS = 1200;
const REPLY_DELAY_MS = 1600;

const chatsKey = (userId: string) => `nestr_demo_chats:${userId}`;
const loadThreads = (userId: string) => readJson<Record<string, DemoThread>>(chatsKey(userId), {});
const saveThreads = (userId: string, threads: Record<string, DemoThread>) => writeJson(chatsKey(userId), threads);

const listeners = new Map<string, Set<ChatListener>>();
const timers = new Map<string, ReturnType<typeof setTimeout>[]>();
const roomKey = (userId: string, demoId: string) => `${userId}:${demoId}`;
const emit = (key: string, fn: (l: ChatListener) => void) => listeners.get(key)?.forEach(fn);

const unreadIn = (t: DemoThread, userId: string) =>
  t.messages.filter(m => m.sender_id !== userId && m.created_at > t.lastReadAt).length;

// ---------------------------------------------------------------------------
// Scripted replies
// ---------------------------------------------------------------------------
type Topic = [pattern: RegExp, answer: (p: ProfileRow, l: LifestyleRow) => string];

const TOPICS: Topic[] = [
  [
    /\b(visit|see the (room|flat|place)|tour|come over|drop by|meet|meeting|call)\b/i,
    p =>
      p.has_room
        ? `You're welcome to see the place in ${p.locality}. Saturday after 11 or any weekday after 7 works for me.`
        : `Happy to meet first. A cafe in ${p.locality} this weekend? We could look at flats together after that.`,
  ],
  [
    /\b(budget|rent|deposit|price|cost|afford|expensive|cheap|bills?|split|how much)\b/i,
    p =>
      p.has_room
        ? `The room is ₹${p.budget.toLocaleString('en-IN')} a month, and we split electricity and Wi-Fi equally.`
        : `I'm trying to stay around ₹${p.budget.toLocaleString('en-IN')} a month. I could stretch a little if the place is really good.`,
  ],
  [
    /\b(food|cook|cooking|kitchen|veg|vegetarian|vegan|non-?veg|meat|eggs?|eat|dinner|breakfast)\b/i,
    (_p, l) => {
      const diet: Record<string, string> = {
        Vegetarian: "I'm vegetarian, so I'd prefer a mostly veg kitchen.",
        Vegan: "I'm vegan, but I don't police anyone else's plate.",
        'Non-veg': 'I eat non-veg. I keep the pans separate if that helps.',
        Any: "I eat pretty much everything, so I'm easy about the kitchen.",
      };
      const cooking = { Regular: 'I cook most days.', Occasional: 'I cook a few times a week.', Rarely: 'I hardly cook, so the stove is yours.' };
      return `${diet[l.food_preference || 'Any']} ${cooking[l.cooking as keyof typeof cooking] || ''}`.trim();
    },
  ],
  [
    /\b(clean|cleaning|cleanliness|tidy|mess|messy|chores?|dishes|maid|neat)\b/i,
    (_p, l) =>
      ({
        Neat: "I like things properly clean, especially the kitchen. A simple weekly rota works well for me.",
        Moderate: "I'm average about it: dishes the same day, a proper clean on weekends.",
        Relaxed: "Honestly, I'm relaxed about mess in my own room, but I keep the shared bits decent.",
      })[l.cleanliness as 'Neat' | 'Moderate' | 'Relaxed'],
  ],
  [
    /\b(pets?|dogs?|cats?|animals?)\b/i,
    (_p, l) => (l.pets ? "I'm very happy with pets. Do you have one?" : "I'd rather not live with a pet, though I like meeting them."),
  ],
  [
    /\b(move|moving|move-in|when|available|date|start|shift|january|february|march|december)\b/i,
    p => {
      const date = p.move_in_date
        ? new Date(p.move_in_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })
        : 'next month';
      return p.has_room ? `The room is free from ${date}. What about you?` : `I'd like to move around ${date}, give or take a week. And you?`;
    },
  ],
  [
    /\b(sleep|wake|morning|night|late|early|schedule|routine|timings?|hours|noise|noisy|loud|quiet)\b/i,
    (_p, l) =>
      ({
        'Early bird': "I'm up early and asleep by about 10:30, so quiet nights matter to me.",
        Regular: 'Pretty normal hours: up by 7:30, asleep around midnight.',
        'Night owl': "I'm up late most nights, but I use headphones.",
      })[l.sleep_schedule as 'Early bird' | 'Regular' | 'Night owl'],
  ],
  [
    /\b(smoke|smoking|smoker|cigarettes?|drink|drinking|alcohol|beer|part(y|ies))\b/i,
    (_p, l) =>
      `${l.smoking ? 'I smoke, only on the balcony.' : "I don't smoke and prefer a smoke-free flat."} ${
        l.drinking ? 'I have a drink now and then.' : "I don't drink."
      }`,
  ],
  [
    /\b(guests?|friends|family|parents|partner|boyfriend|girlfriend|overnight)\b/i,
    (_p, l) => (l.guests ? 'Guests are fine by me, just a heads-up in the group chat.' : "I'm happier with few guests, and not overnight on weekdays."),
  ],
  [/\b(room|flat|locality|area|location|where|office|commute)\b/i, p =>
    p.has_room ? `The flat is in ${p.locality}. It's a good base, and the room has a window and a cupboard.` : `I'm looking around ${p.locality}, but I'm open to nearby areas.`],
];

const GREETING = /\b(hi|hello|hey|namaste|hola|good (morning|evening|afternoon))\b/i;

export function scriptedReply(p: ProfileRow, l: LifestyleRow, text: string, earlierReplies: number): string {
  const answers = TOPICS.filter(([pattern]) => pattern.test(text))
    .slice(0, 2)
    .map(([, answer]) => answer(p, l));
  const hello = earlierReplies === 0 && GREETING.test(text) ? 'Hi! Good to hear from you. ' : '';
  if (answers.length) return hello + answers.join(' ');

  const prompt = getDemoPrompts(p.id)[earlierReplies % 3];
  const followUps = [
    "What's your usual weekday like?",
    'What matters most to you in a flatmate?',
    'Which part of Pune are you hoping for?',
  ];
  const followUp = followUps[earlierReplies % followUps.length];
  if (hello) return `${hello}${followUp}`;
  return earlierReplies < 3 && prompt
    ? `Ha, fair. One thing about me. ${prompt.question}: ${prompt.answer} ${followUp}`
    : `That works for me. ${followUp}`;
}

function scheduleReply(userId: string, demoId: string): void {
  const key = roomKey(userId, demoId);
  timers.get(key)?.forEach(clearTimeout);
  const typing = setTimeout(() => emit(key, l => l.onTyping?.(true)), TYPING_DELAY_MS);
  const reply = setTimeout(() => {
    timers.delete(key);
    emit(key, l => l.onTyping?.(false));
    const record = getDemoRecord(demoId);
    const threads = loadThreads(userId);
    const thread = threads[demoId];
    if (!record || !thread || getDemoDecisions(userId)[demoId] === 'blocked') return;

    const lastReply = thread.messages.map(m => m.sender_id).lastIndexOf(demoId);
    const unanswered = thread.messages.slice(lastReply + 1);
    if (!unanswered.length) return;
    const message = buildMessage({
      conversation_id: demoId,
      sender_id: demoId,
      content: scriptedReply(
        record.profile,
        record.lifestyle,
        unanswered.map(m => m.content).join('\n'),
        thread.messages.filter(m => m.sender_id === demoId).length
      ),
    });
    thread.messages.push(message);
    saveThreads(userId, threads);
    emit(key, l => l.onMessage(message));
    requestUnreadRefresh();
  }, TYPING_DELAY_MS + REPLY_DELAY_MS);
  timers.set(key, [typing, reply]);
}

function buildMessage(m: MessageInsert): MessageRow {
  return {
    id: m.id || crypto.randomUUID(),
    conversation_id: m.conversation_id,
    sender_id: m.sender_id,
    content: m.content,
    type: 'text',
    attachment_url: null,
    voice_duration: null,
    metadata: {},
    is_read: false,
    created_at: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
export const demoChatService = {
  getConversations(userId: string): ConversationSummary[] {
    const threads = loadThreads(userId);
    const decisions = getDemoDecisions(userId);
    const matched = (id: string) => decisions[id] === 'liked' && demoLikesBack(id);
    // Only people with a saved chat or a match: never walk the endless list of demo people.
    const ids = new Set([...Object.keys(threads), ...Object.keys(decisions).filter(matched)]);
    return [...ids]
      .filter(id => decisions[id] !== 'blocked')
      .map(id => getDemoRecord(id)?.profile)
      .filter((p): p is ProfileRow => Boolean(p))
      .map(p => {
        const thread = threads[p.id];
        const last = thread?.messages[thread.messages.length - 1];
        return {
          id: p.id,
          partnerProfile: {
            id: p.id,
            name: p.name,
            imageUrl: p.image_url,
            photos: p.photos,
            city: p.city,
            locality: p.locality,
            profession: p.profession,
          },
          lastMessageText: last?.content ?? null,
          lastMessageAt: last?.created_at ?? null,
          unreadCount: thread ? unreadIn(thread, userId) : 0,
          isMatch: matched(p.id),
        };
      });
  },

  getUnreadTotal(userId: string): number {
    const decisions = getDemoDecisions(userId);
    return Object.entries(loadThreads(userId)).reduce(
      (sum, [id, thread]) => sum + (decisions[id] === 'blocked' || !getDemoRecord(id) ? 0 : unreadIn(thread, userId)),
      0
    );
  },

  /** Returns the conversation ID, or null if this person can't be messaged. */
  start(userId: string, demoId: string): string | null {
    if (!getDemoRecord(demoId) || getDemoDecisions(userId)[demoId] === 'blocked') return null;
    const threads = loadThreads(userId);
    if (!threads[demoId]) {
      threads[demoId] = { messages: [], lastReadAt: new Date().toISOString() };
      saveThreads(userId, threads);
    }
    return demoId;
  },

  getMessages(userId: string, demoId: string): MessageRow[] {
    return loadThreads(userId)[demoId]?.messages || [];
  },

  /** Returns null when the browser refuses to store the message. */
  send(message: MessageInsert): MessageRow | null {
    const { sender_id: userId, conversation_id: demoId } = message;
    if (!this.start(userId, demoId)) return null;
    const threads = loadThreads(userId);
    const thread = threads[demoId];
    if (!thread) return null;
    const existing = thread.messages.find(m => m.id === message.id);
    if (existing) return existing;
    const saved = buildMessage(message);
    thread.messages.push(saved);
    if (!saveThreads(userId, threads)) return null;
    scheduleReply(userId, demoId);
    return saved;
  },

  markAsRead(userId: string, demoId: string): void {
    const threads = loadThreads(userId);
    if (!threads[demoId]) return;
    threads[demoId].lastReadAt = new Date().toISOString();
    saveThreads(userId, threads);
  },

  subscribe(userId: string, demoId: string, listener: ChatListener): () => void {
    const key = roomKey(userId, demoId);
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key)?.add(listener);
    // The page was reloaded before the reply arrived: answer now.
    const messages = this.getMessages(userId, demoId);
    if (messages.length && messages[messages.length - 1].sender_id === userId && !timers.has(key)) {
      scheduleReply(userId, demoId);
    }
    return () => {
      listeners.get(key)?.delete(listener);
    };
  },
};
