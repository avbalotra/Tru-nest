import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Clock, Send } from 'lucide-react';
import { messagingService } from '../../services/messagingService';
import type { LifestyleRow, ProfileRow } from '../../services/profileService';
import { isSampleId } from '../../data/sampleData';
import type { Database } from '../../types/database.types';
import { playMessageReceived, playMessageSent } from '../../utils/soundEngine';
import { getOpeners } from './openers';
import { getDraft, outbox, saveDraft, useOutbox } from './outbox';
import { setActiveChat } from '../../utils/activeChat';

type MessageRow = Database['public']['Tables']['messages']['Row'];

interface ChatThreadProps {
  userId: string;
  conversationId: string;
  partnerId: string;
  partnerName: string;
  partnerProfile: ProfileRow | null;
  partnerLifestyle: LifestyleRow | null;
  /** Something was sent or received: refresh the inbox. */
  onActivity: () => void;
  /** Optional tools (agreements, squads) shown above the messages and beside the input. */
  tools?: React.ReactNode;
  composerTool?: React.ReactNode;
}

function merge(current: MessageRow[], incoming: MessageRow[]): MessageRow[] {
  const byId = new Map([...current, ...incoming].map(m => [m.id, m]));
  return [...byId.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date()) - midnight(date)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** One open conversation. Mount with key={conversationId}. */
export const ChatThread: React.FC<ChatThreadProps> = ({
  userId,
  conversationId,
  partnerId,
  partnerName,
  partnerProfile,
  partnerLifestyle,
  onActivity,
  tools,
  composerTool,
}) => {
  const firstName = partnerName.split(' ')[0];
  const isDemo = isSampleId(partnerId);

  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [earlierFailed, setEarlierFailed] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState(() => getDraft(userId, conversationId));
  const [notice, setNotice] = useState<string | null>(null);
  const [connection, setConnection] = useState<{ status: string; updatedAt: string } | null | undefined>(undefined);

  const allOutgoing = useOutbox(userId);
  const outgoing = useMemo(
    () => allOutgoing.filter(o => o.conversationId === conversationId && !messages.some(m => m.id === o.id)),
    [allOutgoing, conversationId, messages]
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const keepOffset = useRef<number | null>(null); // distance from the bottom while older messages are added
  const activityRef = useRef(onActivity);
  useEffect(() => {
    activityRef.current = onActivity;
  });

  const changeText = useCallback(
    (value: string) => {
      setText(value);
      saveDraft(userId, conversationId, value);
    },
    [conversationId, userId]
  );

  const loadNewest = useCallback(async () => {
    setStatus(prev => (prev === 'ready' ? prev : 'loading'));
    try {
      const page = await messagingService.getMessages(userId, conversationId);
      setMessages(prev => merge(prev, page.messages));
      setHasMore(page.hasMore);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [conversationId, userId]);

  const loadConnection = useCallback(() => {
    messagingService
      .getConnection(userId, partnerId)
      .then(setConnection)
      .catch(() => setConnection(undefined)); // unknown: the database still enforces the rule
  }, [partnerId, userId]);

  useEffect(() => {
    void loadNewest();
    loadConnection();
    void messagingService.markAsRead(conversationId, userId);

    const unsubscribe = messagingService.subscribe(userId, conversationId, {
      onMessage: message => {
        setMessages(prev => merge(prev, [message]));
        if (message.sender_id !== userId) {
          playMessageReceived();
          if (!document.hidden) void messagingService.markAsRead(conversationId, userId);
        }
        activityRef.current();
      },
      onTyping: setTyping,
      // After a dropped connection: merge whatever arrived meanwhile.
      onReconnect: () => {
        void loadNewest();
        loadConnection();
        if (!document.hidden) void messagingService.markAsRead(conversationId, userId);
      },
    });
    setActiveChat(conversationId);
    const onVisible = () => {
      if (!document.hidden) void messagingService.markAsRead(conversationId, userId);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unsubscribe();
      setActiveChat(null);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [conversationId, loadConnection, loadNewest, userId]);

  useEffect(
    () =>
      outbox.onEvent(event => {
        if (event.type === 'delivered') {
          if (event.message.conversation_id !== conversationId) return;
          setMessages(prev => merge(prev, [event.message]));
          playMessageSent();
          activityRef.current();
        } else if (event.conversationId === conversationId) {
          setText(getDraft(userId, conversationId));
          setNotice(event.error.message);
          loadConnection();
          void loadNewest();
        }
      }),
    [conversationId, loadConnection, loadNewest, userId]
  );

  // Stay at the newest message, or keep the reading position after "Load earlier".
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keepOffset.current !== null) {
      el.scrollTop = el.scrollHeight - keepOffset.current;
      keepOffset.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, outgoing.length, typing, status]);

  // The keyboard opening shrinks the list; keep the newest message visible.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let height = el.clientHeight;
    const observer = new ResizeObserver(() => {
      const shrunkBy = height - el.clientHeight;
      height = el.clientHeight;
      if (shrunkBy > 0) el.scrollTop += shrunkBy;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  const loadEarlier = async () => {
    const el = scrollRef.current;
    if (!messages.length || loadingEarlier) return;
    setLoadingEarlier(true);
    setEarlierFailed(false);
    try {
      const page = await messagingService.getMessages(userId, conversationId, messages[0].created_at);
      keepOffset.current = el ? el.scrollHeight - el.scrollTop : null;
      setMessages(prev => merge(prev, page.messages));
      setHasMore(page.hasMore);
    } catch {
      setEarlierFailed(true);
    } finally {
      setLoadingEarlier(false);
    }
  };

  // First-message limit. Mirrors enforce_message_rules() in the database.
  const limit = useMemo<'none' | 'one-left' | 'waiting' | 'blocked'>(() => {
    if (isDemo || connection === undefined || status !== 'ready') return 'none';
    if (connection?.status === 'blocked') return 'blocked';
    if (connection?.status === 'active') return 'none';
    const since = connection?.status === 'unmatched' ? Date.parse(connection.updatedAt) : 0;
    const recent = messages.filter(m => Date.parse(m.created_at) > since);
    if (recent.some(m => m.sender_id === partnerId)) return 'none';
    return outgoing.length > 0 || recent.some(m => m.sender_id === userId) ? 'waiting' : 'one-left';
  }, [connection, isDemo, messages, outgoing.length, partnerId, status, userId]);

  const canSend = limit === 'none' || limit === 'one-left';

  const send = () => {
    const content = text.trim();
    if (!content || !canSend) return;
    setNotice(null);
    changeText('');
    outbox.send(userId, conversationId, content);
    inputRef.current?.focus();
  };

  const rows = [
    ...messages.map(m => ({ id: m.id, content: m.content, at: m.created_at, mine: m.sender_id === userId, state: 'sent' as const })),
    ...outgoing.map(o => ({ id: o.id, content: o.content, at: o.createdAt, mine: true, state: o.status })),
  ];

  const limitText = {
    none: null,
    'one-left': `You haven't matched with ${firstName} yet. You can send 1 message now, and more once they reply.`,
    waiting: `Waiting for ${firstName}. You can send more messages once they reply.`,
    blocked: `You can't message ${firstName}.`,
  }[limit];

  return (
    <>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6" data-testid="chat-scroll">
        {tools}

        {status === 'loading' ? (
          <div className="space-y-3" aria-label="Loading messages">
            <div className="shimmer-mask h-12 w-48 rounded-2xl" />
            <div className="shimmer-mask ml-auto h-14 w-56 rounded-2xl" />
            <div className="shimmer-mask h-12 w-64 rounded-2xl" />
          </div>
        ) : status === 'error' && messages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-[#4A5550]">Couldn&rsquo;t load this chat.</p>
            <button type="button" onClick={() => void loadNewest()} className="mt-3 min-h-[44px] rounded-full bg-[#345348] px-5 text-sm font-bold text-white">
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="mx-auto max-w-sm py-6 text-center">
            <h3 className="font-serif text-2xl text-[#1C221F]">Say hello to {firstName}</h3>
            <p className="mt-1 text-sm text-[#5A6560]">Pick one to start, then edit it if you like.</p>
            {partnerProfile && canSend && (
              <div className="mt-4 space-y-2">
                {getOpeners(partnerProfile, partnerLifestyle).map(opener => (
                  <button
                    key={opener}
                    type="button"
                    data-testid="chat-opener"
                    onClick={() => {
                      changeText(opener);
                      inputRef.current?.focus();
                    }}
                    className="min-h-[44px] w-full rounded-2xl border border-[#DDE1DA] bg-white px-4 py-2.5 text-left text-sm text-[#252B28] hover:border-[#345348]"
                  >
                    {opener}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {hasMore && (
              <div className="mb-3 text-center">
                <button
                  type="button"
                  onClick={loadEarlier}
                  disabled={loadingEarlier}
                  className="min-h-[40px] rounded-full border border-[#DDE1DA] bg-white px-4 text-[13px] font-semibold text-[#345348] disabled:opacity-60"
                >
                  {loadingEarlier ? 'Loading…' : earlierFailed ? "Couldn't load. Try again" : 'Load earlier'}
                </button>
              </div>
            )}
            <ol className="space-y-2">
              {rows.map((row, i) => (
                <li key={row.id}>
                  {(i === 0 || dayLabel(rows[i - 1].at) !== dayLabel(row.at)) && (
                    <div className="my-4 text-center text-xs font-semibold text-[#6B746F]">{dayLabel(row.at)}</div>
                  )}
                  <div className={`flex flex-col ${row.mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 sm:max-w-[70%] ${
                        row.mine
                          ? `rounded-br-md bg-[#345348] text-white ${row.state === 'failed' ? 'opacity-80' : ''}`
                          : 'rounded-bl-md border border-[#E0DCD3] bg-white text-[#252B28]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{row.content}</p>
                      <div className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${row.mine ? 'text-white/75' : 'text-[#6B746F]'}`}>
                        <time dateTime={row.at}>{timeLabel(row.at)}</time>
                        {row.mine && row.state === 'sent' && <Check className="h-3 w-3" aria-label="Sent" />}
                        {row.state === 'sending' && <Clock className="h-3 w-3" aria-label="Sending" />}
                      </div>
                    </div>
                    {row.state === 'failed' && (
                      <div role="alert" className="mt-1 flex items-center gap-1 text-[13px] text-[#9B3A2E]">
                        <AlertCircle className="h-3.5 w-3.5" /> Not sent.
                        <button type="button" onClick={() => outbox.retry(userId, row.id)} className="min-h-[32px] px-1.5 font-bold underline">
                          Retry
                        </button>
                        <button type="button" onClick={() => outbox.discard(userId, row.id)} className="min-h-[32px] px-1.5 text-[#5A6560] underline">
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}

        {typing && (
          <div role="status" aria-label={`${firstName} is typing`} data-testid="typing" className="mt-2 inline-flex items-center gap-1 rounded-2xl rounded-bl-md border border-[#E0DCD3] bg-white px-4 py-3.5">
            <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-[#345348]" />
            <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-[#345348]" />
            <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-[#345348]" />
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[#E3E6E0] bg-white px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] sm:px-4">
        {(notice || limitText) && (
          <p role="status" data-testid="chat-limit" className="mb-2 rounded-xl bg-[#FBF1DF] px-3 py-2 text-[13px] leading-snug text-[#6B4216]">
            {limitText || notice}
          </p>
        )}
        <form
          onSubmit={e => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2"
        >
          {composerTool}
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            onChange={e => changeText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            aria-label={`Message ${partnerName}`}
            placeholder={`Message ${firstName}`}
            className="max-h-[120px] min-h-[44px] flex-1 resize-none rounded-[22px] border border-[#DDE1DA] bg-[#F8F7F3] px-4 py-2.5 text-base leading-snug text-[#252B28] placeholder-[#6B746F] focus:border-[#345348] focus:bg-white focus:outline-none md:text-[15px]"
          />
          <button
            type="submit"
            disabled={!text.trim() || !canSend}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#345348] text-white hover:bg-[#243B35] disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </>
  );
};

export default ChatThread;
