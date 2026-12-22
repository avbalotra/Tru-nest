import React, { useEffect, useRef } from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Briefcase, CalendarDays, Check, Home, MapPin, Search, Wallet } from 'lucide-react';
import ProfilePhoto from '../common/ProfilePhoto';
import DemoTag from '../common/DemoTag';
import ActiveStatus from '../common/ActiveStatus';
import TrustBadgeStrip from '../TrustBadgeStrip';
import { isFaceVerifiedProfile } from '../../services/faceVerificationService';
import { getDemoPrompts } from '../../data/sampleData';
import { mainPhoto, type DeckItem, type SwipeDirection } from './deckTypes';

// React 18 only writes `inert` to the DOM as a string; the installed types expect React 19's boolean.
const INERT = { inert: '' } as object;

const COMMIT_DISTANCE = 110;
const FLICK_VELOCITY = 600;

interface SwipeCardProps {
  item: DeckItem;
  reasons: string[];
  /** 0 = top card */
  depth: number;
  exitDirection: SwipeDirection | null;
  reducedMotion: boolean;
  onCommit: (direction: SwipeDirection) => void;
  onExited: () => void;
}

function formatMoveIn(date: string | null): string {
  if (!date) return 'Flexible move-in';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Flexible move-in';
  if (parsed.getTime() <= Date.now()) return 'Can move now';
  return `From ${parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export const SwipeCard: React.FC<SwipeCardProps> = ({
  item,
  reasons,
  depth,
  exitDirection,
  reducedMotion,
  onCommit,
  onExited,
}) => {
  const { profile: p, lifestyle: l } = item;
  const isTop = depth === 0;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], reducedMotion ? [0, 0] : [-9, 9]);
  const likeOpacity = useTransform(x, [25, COMMIT_DISTANCE], [0, 1]);
  const passOpacity = useTransform(x, [-COMMIT_DISTANCE, -25], [1, 0]);

  const onExitedRef = useRef(onExited);
  useEffect(() => {
    onExitedRef.current = onExited;
  });

  useEffect(() => {
    if (!exitDirection) return;
    const sign = exitDirection === 'right' ? 1 : -1;
    let cancelled = false;
    const controls = animate(x, sign * (window.innerWidth / 2 + 400), {
      duration: reducedMotion ? 0.01 : 0.28,
      ease: [0.32, 0, 0.67, 0],
      onComplete: () => {
        if (!cancelled) onExitedRef.current();
      },
    });
    return () => {
      cancelled = true;
      controls.stop();
    };
  }, [exitDirection, reducedMotion, x]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const dx = info.offset.x;
    const vx = info.velocity.x;
    const flicked = Math.abs(vx) > FLICK_VELOCITY && Math.abs(dx) > 20 && Math.sign(vx) === Math.sign(dx);
    if (Math.abs(dx) > COMMIT_DISTANCE || flicked) {
      onCommit(dx > 0 ? 'right' : 'left');
    } else {
      animate(x, 0, reducedMotion ? { duration: 0.01 } : { type: 'spring', stiffness: 500, damping: 34 });
    }
  };

  const hasRoom = p.has_room ?? p.role_mode === 'host';
  const prompts = getDemoPrompts(p.id);
  const extraPhotos = [...new Set([...(p.photo_urls || []), ...(p.photos || [])].filter(Boolean))].filter(u => u !== mainPhoto(p)).slice(0, 5);
  const chips = l
    ? [
        l.sleep_schedule,
        l.cleanliness ? `${l.cleanliness} about cleaning` : '',
        l.food_preference === 'Any' ? 'Eats anything' : l.food_preference,
        l.smoking ? 'Smokes' : "Doesn't smoke",
        l.pets ? 'Pets welcome' : 'No pets',
        l.guests ? 'Guests are fine' : 'Few guests',
      ].filter(Boolean)
    : [];
  const facts = [
    { icon: Briefcase, text: [p.profession, p.company].filter(Boolean).join(' · ') || 'Work not added' },
    { icon: MapPin, text: [p.locality, p.city].filter(Boolean).join(', ') || 'Area not added' },
    { icon: Wallet, text: Number(p.budget) > 0 ? `₹${Number(p.budget).toLocaleString('en-IN')}/month` : 'Budget not added' },
    { icon: CalendarDays, text: formatMoveIn(p.move_in_date) },
  ];

  return (
    <motion.article
      aria-label={isTop ? `${p.name}${p.age ? `, ${p.age}` : ''}` : undefined}
      aria-hidden={!isTop}
      {...(isTop ? {} : INERT)}
      data-testid={isTop ? 'swipe-card-top' : undefined}
      data-profile-id={p.id}
      drag={isTop && !exitDirection ? 'x' : false}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      onDragStart={() => window.getSelection()?.removeAllRanges()}
      style={{ x, rotate, zIndex: 3 - depth, touchAction: 'pan-y' }}
      initial={{ scale: 0.92, y: 24, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.04, y: depth * 12, opacity: 1 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
      className={`absolute inset-0 select-none overflow-hidden rounded-[28px] border border-[#E9EBE6] bg-white shadow-minimal-lg ${
        isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
    >
      <motion.div
        aria-hidden
        style={{ opacity: likeOpacity }}
        className="pointer-events-none absolute left-5 top-6 z-20 -rotate-12 rounded-xl border-4 border-[#2E7D55] bg-white/90 px-3 py-1 text-xl font-extrabold tracking-wide text-[#2E7D55]"
      >
        INTERESTED
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: passOpacity }}
        className="pointer-events-none absolute right-5 top-6 z-20 rotate-12 rounded-xl border-4 border-[#B4483B] bg-white/90 px-3 py-1 text-xl font-extrabold tracking-wide text-[#B4483B]"
      >
        NOT INTERESTED
      </motion.div>

      <div
        data-testid={isTop ? 'swipe-card-scroll' : undefined}
        className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ touchAction: 'pan-y' }}
      >
        <ProfilePhoto src={mainPhoto(p)} name={p.name} eager className="h-[46%] min-h-[190px] w-full object-top text-6xl" />

        <div className="space-y-4 p-4 pb-8 sm:p-5">
          <header>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-[28px] leading-tight text-[#1C221F]">
                {p.name}
                {p.age ? `, ${p.age}` : ''}
              </h2>
              <DemoTag profileId={p.id} />
              <span
                className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                  hasRoom ? 'bg-[#345348] text-white' : 'bg-[#DCE7DC] text-[#243B35]'
                }`}
              >
                {hasRoom ? <Home className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
                {hasRoom ? 'Has a room' : 'Needs a room'}
              </span>
            </div>
            <ActiveStatus lastActiveAt={p.last_active_at} className="mt-1" />
            <ul className="mt-2 grid grid-cols-1 gap-x-3 gap-y-1.5 text-sm text-[#3F4A45] min-[360px]:grid-cols-2">
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="flex min-w-0 items-start gap-1.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#345348]" />
                  <span className="min-w-0 break-words">{text}</span>
                </li>
              ))}
            </ul>
            <TrustBadgeStrip
              faceVerified={isFaceVerifiedProfile(p)}
              faceVerifiedAt={p.face_verified_at}
              verifiedInstitution={p.verified_institution}
              compact
              className="mt-2 empty:hidden"
            />
          </header>

          {reasons.length > 0 && (
            <section className="rounded-2xl bg-[#EEF3EC] p-3.5">
              <h3 className="font-sans text-sm font-bold text-[#243B35]">Why you match · {item.compatibility.overall}%</h3>
              <ul className="mt-1.5 space-y-1 text-sm text-[#2B3B35]">
                {reasons.map(reason => (
                  <li key={reason} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#345348]" />
                    {reason}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {chips.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Lifestyle">
              {chips.map(chip => (
                <li key={chip} className="rounded-full border border-[#DDE1DA] bg-[#F8F7F3] px-3 py-1 text-[13px] font-medium text-[#252B28]">
                  {chip}
                </li>
              ))}
            </ul>
          )}

          {prompts.map(prompt => (
            <section key={prompt.question} className="rounded-2xl border border-[#E9EBE6] p-4">
              <h3 className="font-sans text-[13px] font-semibold text-[#5A6560]">{prompt.question}</h3>
              <p className="mt-1 font-serif text-xl leading-snug text-[#1C221F]">{prompt.answer}</p>
            </section>
          ))}

          <section>
            <h3 className="font-sans text-sm font-bold text-[#243B35]">About {p.name.split(' ')[0]}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-[#3F4A45]">{p.about || 'No bio yet.'}</p>
          </section>

          {extraPhotos.map(url => (
            <ProfilePhoto key={url} src={url} name={p.name} className="aspect-[4/5] w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </motion.article>
  );
};

export default SwipeCard;
