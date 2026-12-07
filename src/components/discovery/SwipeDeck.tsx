import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Heart, MessageCircle, RotateCcw, X } from 'lucide-react';
import type { LifestyleRow, ProfileRow } from '../../services/profileService';
import SwipeCard from './SwipeCard';
import { getMatchReasons, mainPhoto, type DeckItem, type SwipeDirection } from './deckTypes';

interface SwipeDeckProps {
  /** People still to review, next one first. */
  items: DeckItem[];
  me: ProfileRow | null;
  myLifestyle: LifestyleRow | null;
  /** Saves the decision. Called exactly once per swipe, as the card starts to leave. */
  onDecide: (item: DeckItem, direction: SwipeDirection) => void;
  /** The exit animation finished: remove the card from `items`. */
  onExited: (item: DeckItem, direction: SwipeDirection) => void;
  onMessage: (item: DeckItem) => void;
  onUndo: () => void;
  canUndo: boolean;
  /** True while a modal is open. */
  disabled?: boolean;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export const SwipeDeck: React.FC<SwipeDeckProps> = ({
  items,
  me,
  myLifestyle,
  onDecide,
  onExited,
  onMessage,
  onUndo,
  canUndo,
  disabled = false,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const deckRef = useRef<HTMLDivElement>(null);
  const [exiting, setExiting] = useState<{ item: DeckItem; direction: SwipeDirection } | null>(null);
  // Bumped when a card leaves, so a restored card mounts fresh in the centre.
  const [exitCount, setExitCount] = useState(0);
  const exitCounts = useRef<Record<string, number>>({});
  // A ref, not state: a second swipe in the same frame must already see the lock.
  const locked = useRef(false);

  const top = items[0];

  const commit = useCallback(
    (direction: SwipeDirection) => {
      if (locked.current || disabled || !top) return;
      locked.current = true;
      setExiting({ item: top, direction });
      onDecide(top, direction);
    },
    [disabled, onDecide, top]
  );

  const handleExited = useCallback(() => {
    if (!exiting) return;
    const { item, direction } = exiting;
    exitCounts.current[item.profile.id] = (exitCounts.current[item.profile.id] || 0) + 1;
    onExited(item, direction);
    setExiting(null);
    setExitCount(n => n + 1);
  }, [exiting, onExited]);

  // Unlock only after React has rendered the deck without the old card.
  useEffect(() => {
    locked.current = false;
  }, [exitCount]);

  const undo = useCallback(() => {
    if (locked.current || disabled || !canUndo) return;
    onUndo();
  }, [canUndo, disabled, onUndo]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (disabled || e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || isTyping(e.target)) return;
      // Ignore the keys when any dialog covers the visible part of the deck.
      const box = deckRef.current?.getBoundingClientRect();
      if (!box) return;
      const y = (Math.max(box.top, 80) + Math.min(box.bottom, window.innerHeight)) / 2;
      const covering = document.elementFromPoint(box.left + box.width / 2, y);
      if (!covering || !deckRef.current?.contains(covering)) return;
      e.preventDefault();
      commit(e.key === 'ArrowRight' ? 'right' : 'left');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commit, disabled]);

  // The top 3 cards load their own photos; warm the two after that.
  const upcoming = items.slice(3, 5).map(i => mainPhoto(i.profile)).filter(Boolean).join('\n');
  useEffect(() => {
    upcoming.split('\n').filter(Boolean).forEach(src => {
      new Image().src = src;
    });
  }, [upcoming]);

  const busy = Boolean(exiting) || disabled || !top;
  const roundButton =
    'flex items-center justify-center rounded-full border shadow-minimal-sm transition-transform active:scale-95 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#345348]';

  return (
    <section aria-label="Flatmate deck" className="mx-auto w-full max-w-[440px]">
      <div ref={deckRef} className="relative h-[calc(100dvh-290px)] min-h-[400px] max-h-[700px] md:h-[calc(100dvh-270px)]">
        {items
          .slice(0, 3)
          .map((item, depth) => (
            <SwipeCard
              key={`${item.profile.id}:${exitCounts.current[item.profile.id] || 0}`}
              item={item}
              reasons={getMatchReasons(me, myLifestyle, item)}
              depth={depth}
              exitDirection={exiting?.item.profile.id === item.profile.id ? exiting.direction : null}
              reducedMotion={reducedMotion}
              onCommit={commit}
              onExited={handleExited}
            />
          ))}
      </div>

      <div className="relative z-10 mt-8 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={undo}
          disabled={busy || !canUndo}
          aria-label="Undo last pass"
          title="Undo last pass"
          className={`${roundButton} h-11 w-11 border-[#E0E3DC] bg-white text-[#5A6560]`}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => commit('left')}
          disabled={busy}
          aria-label="Not interested"
          title="Not interested (left arrow)"
          className={`${roundButton} h-14 w-14 border-[#E6C9C4] bg-white text-[#B4483B]`}
        >
          <X className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={() => top && onMessage(top)}
          disabled={busy}
          className={`${roundButton} h-12 gap-1.5 border-[#345348]/25 bg-[#DCE7DC] px-4 text-sm font-bold text-[#243B35]`}
        >
          <MessageCircle className="h-4 w-4" /> Message
        </button>
        <button
          type="button"
          onClick={() => commit('right')}
          disabled={busy}
          aria-label="Interested"
          title="Interested (right arrow)"
          className={`${roundButton} h-14 w-14 border-[#345348] bg-[#345348] text-white`}
        >
          <Heart className="h-6 w-6" />
        </button>
      </div>
    </section>
  );
};

export default SwipeDeck;
