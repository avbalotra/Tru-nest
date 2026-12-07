import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import ProfilePhoto from '../common/ProfilePhoto';
import DemoTag from '../common/DemoTag';
import { mainPhoto } from './deckTypes';
import type { ProfileRow } from '../../services/profileService';

interface MatchOverlayProps {
  me: ProfileRow | null;
  partner: ProfileRow;
  onMessage: () => void;
  onClose: () => void;
}

export const MatchOverlay: React.FC<MatchOverlayProps> = ({ me, partner, onMessage, onClose }) => {
  const messageRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    messageRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const firstName = partner.name.split(' ')[0];

  // In <body>, because the page's <main> is stacked below the navigation bars.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#14221E]/80 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-sm rounded-[28px] bg-[#F8F7F3] p-7 text-center"
      >
        <div className="flex justify-center -space-x-5">
          <ProfilePhoto src={me ? mainPhoto(me) : null} name={me?.name || 'You'} eager className="h-24 w-24 rounded-full border-4 border-[#F8F7F3] text-3xl" />
          <ProfilePhoto src={mainPhoto(partner)} name={partner.name} eager className="h-24 w-24 rounded-full border-4 border-[#F8F7F3] text-3xl" />
        </div>
        <h2 id="match-title" className="mt-5 font-serif text-3xl text-[#1C221F]">
          It&rsquo;s a match
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#4A5550]">
          You and {firstName} are both interested in living together. <DemoTag profileId={partner.id} />
        </p>
        <button
          ref={messageRef}
          type="button"
          onClick={onMessage}
          className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#345348] text-sm font-bold text-white hover:bg-[#243B35]"
        >
          <MessageCircle className="h-4 w-4" /> Send a message
        </button>
        <button
          type="button"
          onClick={onClose}
          className="mt-2 min-h-[44px] w-full rounded-2xl text-sm font-semibold text-[#4A5550] hover:text-[#1C221F]"
        >
          Keep swiping
        </button>
      </motion.div>
    </div>,
    document.body
  );
};

export default MatchOverlay;
