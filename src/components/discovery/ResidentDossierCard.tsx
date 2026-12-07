import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageSquare,
  ShieldCheck,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  ArrowUpRight,
  GraduationCap,
  Zap,
  Lock,
  Clock,
} from 'lucide-react';
import DemoTag from '../common/DemoTag';
import TrustBadgeStrip from '../TrustBadgeStrip';
import { isFaceVerifiedProfile } from '../../services/faceVerificationService';
import type { ProfileRow, LifestyleRow } from '../../services/profileService';
import type { CompatibilityReport } from '../../services/matchingService';
import { calculateCompatibility } from '../../utils/compatibility';
import { useAuth } from '../../context/AuthContext';
import { playNotificationChime, playTap } from '../../utils/soundEngine';

export interface ResidentCardData {
  id: string;
  name: string;
  age?: number | null;
  city: string;
  locality: string;
  budget: number;
  profession?: string | null;
  company?: string | null;
  photos?: string[];
  imageUrl?: string | null;
  image_url?: string | null;
  about?: string | null;
  interests?: string[];
  tags?: string[];
  is_verified?: boolean;
  move_in_date?: string | null;
  lifestyle?: Partial<LifestyleRow> | null;
}

export interface ResidentDossierCardProps {
  profile: ProfileRow | ResidentCardData;
  lifestyle?: LifestyleRow | null;
  compatibility?: CompatibilityReport;
  onLike?: (id: string, name: string) => void;
  onPass?: (id: string) => void;
  onOpenMessage?: (promptText?: string) => void;
  className?: string;
  showPassButton?: boolean;
}

export const ResidentDossierCard: React.FC<ResidentDossierCardProps> = ({
  profile,
  lifestyle,
  compatibility,
  onLike,
  onPass,
  onOpenMessage,
  className = '',
  showPassButton = true,
}) => {
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [liked, setLiked] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Extract effective lifestyle
  const effectiveLifestyle: Partial<LifestyleRow> | null =
    lifestyle || (profile as ResidentCardData).lifestyle || null;

  // Compute deterministic compatibility if not provided
  const compat =
    compatibility ||
    calculateCompatibility(
      myProfile
        ? {
            budget: myProfile.budget,
            city: myProfile.city,
            locality: myProfile.locality,
            move_in_date: myProfile.move_in_date,
            lifestyle: myLifestyle,
          }
        : null,
      {
        budget: profile.budget,
        city: profile.city,
        locality: profile.locality,
        move_in_date: (profile as ProfileRow).move_in_date || (profile as ResidentCardData).move_in_date || null,
        lifestyle: (effectiveLifestyle as LifestyleRow) || undefined,
      }
    );

  const overallScore = typeof compat.overall === 'number' ? compat.overall : 88;

  // Resolve 6 photos (real resident uploads with fallback)
  const rawPhotos: string[] =
    (profile as any).photo_urls && (profile as any).photo_urls.filter(Boolean).length > 0
      ? (profile as any).photo_urls.filter(Boolean)
      : profile.photos && profile.photos.filter(Boolean).length > 0
      ? profile.photos.filter(Boolean)
      : [
          (profile as ResidentCardData).imageUrl ||
            profile.image_url ||
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
        ];
  const photos = rawPhotos.filter(Boolean);

  const totalPhotos = photos.length;
  const currentPhoto = photos[activePhotoIndex] || photos[0];

  const aboutBio =
    profile.about?.trim() ||
    `Looking for a clean, respectful living arrangement with aligned work and rest rhythms in ${profile.locality || 'Pune'}.`;

  const handleNextPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    playTap();
    setActivePhotoIndex(prev => (prev + 1) % totalPhotos);
  };

  const handlePrevPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    playTap();
    setActivePhotoIndex(prev => (prev === 0 ? totalPhotos - 1 : prev - 1));
  };

  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      setToastMessage('Sign in to connect');
      setTimeout(() => setToastMessage(null), 2000);
      return;
    }
    setLiked(true);
    playNotificationChime();
    setToastMessage(`Connected with ${profile.name}!`);
    setTimeout(() => setToastMessage(null), 2500);
    onLike?.(profile.id, profile.name);
  };

  const handleMessageClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenMessage?.(aboutBio);
  };

  const handlePassClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    playTap();
    onPass?.(profile.id);
  };

  // Extract living rhythm tags from real lifestyle data
  const livingTags: string[] = [];
  if (effectiveLifestyle?.sleep_schedule) {
    if (effectiveLifestyle.sleep_schedule.toLowerCase().includes('early')) {
      livingTags.push('Early Riser');
    } else if (effectiveLifestyle.sleep_schedule.toLowerCase().includes('night')) {
      livingTags.push('Night Owl');
    } else {
      livingTags.push(effectiveLifestyle.sleep_schedule);
    }
  }

  if (effectiveLifestyle?.cleanliness) {
    livingTags.push(`${effectiveLifestyle.cleanliness} Clean`);
  }

  if (effectiveLifestyle?.food_preference) {
    if (effectiveLifestyle.food_preference.toLowerCase().includes('veg')) {
      livingTags.push('Veg Kitchen');
    } else if (effectiveLifestyle.food_preference !== 'Any') {
      livingTags.push(effectiveLifestyle.food_preference);
    }
  }

  if (effectiveLifestyle && !effectiveLifestyle.smoking) {
    livingTags.push('Non-Smoker');
  }

  if (profile.profession && (profile.profession.toLowerCase().includes('engineer') || profile.profession.toLowerCase().includes('lead') || profile.company)) {
    livingTags.push('WFH Setup');
  }

  if (effectiveLifestyle && effectiveLifestyle.pets) {
    livingTags.push('Pet Friendly');
  } else if (effectiveLifestyle && !effectiveLifestyle.pets) {
    livingTags.push('No Pets');
  }

  if (profile.interests && profile.interests.length > 0) {
    livingTags.push(...profile.interests.slice(0, 2));
  }

  // Deduplicate and take top 4
  const displayTags = Array.from(new Set(livingTags)).slice(0, 4);

  const isVerified = (profile as ProfileRow).is_verified ?? (profile as ResidentCardData).is_verified ?? false;
  const moveInDate = (profile as ProfileRow).move_in_date || (profile as ResidentCardData).move_in_date;

  return (
    <div
      className={`group max-w-[440px] w-full mx-auto rounded-[28px] overflow-hidden relative shadow-[0_2px_8px_rgba(27,45,40,0.03),0_16px_40px_-12px_rgba(27,45,40,0.07)] border border-[#252B28]/[0.08] bg-[#14221E] min-h-[660px] sm:min-h-[700px] flex flex-col justify-between select-none text-[#F8F7F3] transition-all duration-300 gpu-card-contain ${className}`}
    >
      {/* Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-[#F8F7F3] text-[#14221E] text-xs font-bold px-4 py-2 rounded-full shadow-minimal-lg flex items-center gap-2 border border-[#345348]/20"
          >
            <Check className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* FULL-BLEED PORTRAIT BACKDROP WITH SMOOTH CROSSFADE        */}
      {/* ========================================================= */}
      <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.img
            key={currentPhoto}
            src={currentPhoto}
            alt={profile.name}
            loading="lazy"
            decoding="async"
            initial={{ opacity: 0.7, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.7 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="w-full h-full object-cover object-center aspect-[3/4]"
          />
        </AnimatePresence>

        {/* Top Scrim Gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent h-32" />

        {/* Rich Dark-Forest Bottom Scrim Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14221E]/95 via-[#14221E]/75 to-transparent" />
      </div>

      {/* Tap Zones: Left 35% for Prev, Right 65% for Next (Instagram/Hinge Style) */}
      {totalPhotos > 1 && (
        <div className="absolute inset-x-0 top-14 bottom-44 z-15 flex pointer-events-auto select-none">
          <div
            className="w-[35%] h-full cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              playTap();
              setActivePhotoIndex(prev => (prev > 0 ? prev - 1 : totalPhotos - 1));
            }}
            title="Previous photo (Tap left)"
          />
          <div
            className="w-[65%] h-full cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              playTap();
              setActivePhotoIndex(prev => (prev + 1) % totalPhotos);
            }}
            title="Next photo (Tap right)"
          />
        </div>
      )}

      {/* Story Progress Dots (Top of Card) */}
      {totalPhotos > 1 && (
        <div className="relative z-20 px-5 pt-3.5 pb-0 flex items-center gap-1">
          {photos.map((_, pIdx) => (
            <button
              key={pIdx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playTap();
                setActivePhotoIndex(pIdx);
              }}
              className="flex-1 py-1 group/dot focus:outline-none cursor-pointer"
              title={`Photo ${pIdx + 1} of ${totalPhotos}`}
            >
              <div
                className={`h-1 rounded-full transition-all duration-200 ${
                  pIdx === activePhotoIndex
                    ? 'bg-[#F8F7F3] shadow-sm'
                    : 'bg-white/35 hover:bg-white/60'
                }`}
              />
            </button>
          ))}
        </div>
      )}

      {/* ========================================================= */}
      {/* TOP HEADER CONTROLS (Counter + Verified Status Pill)      */}
      {/* ========================================================= */}
      <div className="relative z-10 p-5 pt-2 flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-1.5 max-w-[80%]">
          {((profile as any).has_urgency_pass || (profile as any).is_priority) && (
            <div className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#DCE7DC] bg-[#14221E] shadow-minimal-xs flex items-center gap-1 border border-[#345348]/40 shrink-0">
              <Zap className="w-3 h-3 text-[#DCE7DC]" strokeWidth={2} />
              <span>Priority Move-In</span>
            </div>
          )}
          <DemoTag profileId={profile.id} />
          <TrustBadgeStrip
            faceVerified={isFaceVerifiedProfile(profile)}
            faceVerifiedAt={(profile as ProfileRow).face_verified_at}
            verifiedInstitution={(profile as any).verified_institution}
            isOwnerPending={Boolean(user?.id && profile.id === user.id && !isFaceVerifiedProfile(profile))}
            compact
          />
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium text-white/90 bg-black/55 border border-white/15 tabular-nums shrink-0">
            {activePhotoIndex + 1} / {totalPhotos}
          </span>
        </div>

        <Link
          to={`/profile/${profile.id}`}
          className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/50 border border-white/20 text-white flex items-center justify-center transition-all duration-150 active:scale-[0.97] shadow-minimal-xs"
          title="View full resident dossier"
          aria-label="View full profile"
        >
          <ArrowUpRight className="w-4 h-4" strokeWidth={1.65} />
        </Link>
      </div>

      {/* ========================================================= */}
      {/* FLOATING FROSTED-GLASS OVERLAY PANEL                      */}
      {/* ========================================================= */}
      <div className="relative z-10 p-5 sm:p-6 pt-0 flex flex-col justify-end">
        {/* HEADER ROW: Stacked Instrument Serif Name + Subtitle (Age · Profession · Locality) + Two Action Buttons */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-4xl text-[#F8F7F3] leading-[1.04] tracking-[-0.03em] text-balance drop-shadow-sm truncate">
              {profile.name}
            </h2>
            <p className="text-xs sm:text-sm text-[#F8F7F3]/85 font-medium mt-1.5 flex items-center gap-1.5 drop-shadow-sm truncate">
              {profile.age ? <span className="tabular-nums">{profile.age} yrs</span> : null}
              {profile.age ? <span>·</span> : null}
              <span>{profile.profession || 'Professional'}</span>
              <span>·</span>
              <span className="flex items-center gap-1 text-[#DCE7DC]">
                <MapPin className="w-3 h-3 text-[#DCE7DC] shrink-0" strokeWidth={1.65} />
                {profile.locality}
              </span>
            </p>
          </div>

          {/* Two Circular Tactile Action Buttons */}
          <div className="flex items-center gap-2 shrink-0 pt-1">
            {/* Message / Icebreaker Button */}
            <button
              type="button"
              onClick={handleMessageClick}
              className="w-11 h-11 rounded-full bg-white/30 hover:bg-white/40 border border-white/25 text-[#F8F7F3] flex items-center justify-center transition-all duration-150 active:scale-[0.97] shadow-minimal-xs"
              title={`Message ${profile.name}`}
              aria-label="Send message"
            >
              <MessageSquare className="w-4 h-4" strokeWidth={1.65} />
            </button>

            {/* Like / Connect Button with tactile audio feedback */}
            <button
              type="button"
              onClick={handleLikeClick}
              className={`w-11 h-11 rounded-full transition-all duration-150 shadow-minimal-md flex items-center justify-center active:scale-[0.97] ${
                liked
                  ? 'bg-rose-500 text-white'
                  : 'bg-[#DCE7DC] hover:bg-[#cbe0cb] text-[#14221E]'
              }`}
              title={`Connect with ${profile.name}`}
              aria-label="Connect"
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-white' : 'fill-[#14221E]'}`} strokeWidth={1.65} />
            </button>
          </div>
        </div>

        {/* BIO / VIBE SUMMARY (2-Line Limit, Plus Jakarta Sans) */}
        <p className="font-sans text-sm text-[#F8F7F3]/85 leading-relaxed line-clamp-2 my-2.5">
          {aboutBio}
        </p>

        {/* 3-COLUMN REAL FLATMATES STATS GRID (tabular-nums) */}
        <div className="bg-white/20 rounded-2xl p-3 border border-white/15 my-2.5 grid grid-cols-3 gap-2 text-center">
          <div className="border-r border-white/10 pr-1">
            <span className="text-base sm:text-lg font-black text-[#DCE7DC] font-sans tabular-nums block leading-tight">
              {overallScore}%
            </span>
            <span className="text-[10px] uppercase font-bold text-[#F8F7F3]/70 block mt-0.5 tracking-wider">
              Match Fit
            </span>
          </div>

          <div className="border-r border-white/10 px-1">
            <span className="text-base sm:text-lg font-black text-white font-sans tabular-nums block leading-tight">
              ₹{profile.budget.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] uppercase font-bold text-[#F8F7F3]/70 block mt-0.5 tracking-wider">
              Monthly Budget
            </span>
          </div>

          <div className="pl-1">
            <span className="text-xs sm:text-sm font-bold text-white block leading-tight truncate">
              {moveInDate ? moveInDate.slice(0, 7) : 'Immediate'}
            </span>
            <span className="text-[10px] uppercase font-bold text-[#F8F7F3]/70 block mt-0.5 tracking-wider">
              Move-in
            </span>
          </div>
        </div>

        {/* SIGNATURE 3-WORD VIBE PILLS */}
        {Array.isArray((profile as any).three_words) && (profile as any).three_words.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 my-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#DCE7DC]/70 mr-0.5">Vibe:</span>
            {(profile as any).three_words.slice(0, 3).map((w: string) => (
              <span
                key={w}
                className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#DCE7DC] text-[#14221E] shadow-minimal-xs border border-white/20"
              >
                {w}
              </span>
            ))}
          </div>
        )}

        {/* PILL TAGS ROW (Frosted Dark-Sage Pills) */}
        {displayTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 my-2">
            {displayTags.map((tag, idx) => (
              <span
                key={idx}
                className="bg-white/20 border border-white/15 rounded-full px-3 py-1 text-xs text-[#F8F7F3] shadow-minimal-xs"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* ========================================================= */}
        {/* INTERACTIVE PHOTO THUMBNAIL STRIP                         */}
        {/* ========================================================= */}
        <div className="pt-2.5 border-t border-white/15 mt-1 flex flex-col gap-2">
          {/* Thumbnails Strip with #DCE7DC Active Ring */}
          <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
            {photos.map((pUrl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`w-11 h-13 rounded-xl overflow-hidden border transition-all shrink-0 active:scale-[0.95] ${
                  idx === activePhotoIndex
                    ? 'border-[#DCE7DC] ring-2 ring-[#DCE7DC] scale-105 opacity-100 shadow-minimal-xs'
                    : 'border-white/20 opacity-60 hover:opacity-100'
                }`}
                aria-label={`Photo ${idx + 1}`}
              >
                <img src={pUrl} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          {/* Stepper Controls Directly Below Thumbnails + Discrete Pass Button */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {totalPhotos > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevPhoto}
                    className="w-9 h-9 min-w-[36px] min-h-[36px] sm:w-8 sm:h-8 rounded-full bg-white/30 hover:bg-white/40 border border-white/20 text-white flex items-center justify-center transition-all duration-150 active:scale-[0.95]"
                    title="Previous photo"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPhoto}
                    className="w-9 h-9 min-w-[36px] min-h-[36px] sm:w-8 sm:h-8 rounded-full bg-white/30 hover:bg-white/40 border border-white/20 text-white flex items-center justify-center transition-all duration-150 active:scale-[0.95]"
                    title="Next photo"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </>
              )}
            </div>

            {showPassButton && onPass && (
              <button
                type="button"
                onClick={handlePassClick}
                className="px-4 py-2 min-h-[44px] rounded-full bg-white/12 hover:bg-rose-500/25 border border-white/20 text-white/90 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
                title="Pass / Next Resident"
                aria-label="Pass to next resident"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.65} />
                <span>Next Resident</span>
              </button>
            )}
          </div>
        </div>

        {/* BOTTOM EDITORIAL QUOTE / RESIDENT NOTE BLOCK */}
        <div className="bg-black/40 rounded-2xl p-3 border border-white/10 mt-3">
          <p className="font-serif italic text-xs sm:text-sm text-[#F8F7F3]/90 leading-relaxed">
            &ldquo;{aboutBio}&rdquo;
          </p>
          <span className="text-[10px] text-[#DCE7DC] font-semibold mt-1 block">
            — {profile.name}, {profile.locality}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ResidentDossierCard;
