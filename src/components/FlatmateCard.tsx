import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark,
  ArrowUpRight,
  Sparkles,
  MapPin,
  ShieldCheck,
  Check,
  Heart,
  X,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Send,
  GraduationCap,
  Zap,
} from 'lucide-react';
import TrustBadgeStrip from './TrustBadgeStrip';
import { isFaceVerifiedProfile } from '../services/faceVerificationService';
import DemoTag from './common/DemoTag';
import ProfilePhoto from './common/ProfilePhoto';
import { useAuth } from '../context/AuthContext';
import { calculateCompatibility } from '../utils/compatibility';
import { matchingService } from '../services/matchingService';
import { playNotificationChime, playBookmark, playTap } from '../utils/soundEngine';
import type { ProfileRow, LifestyleRow } from '../services/profileService';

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
  lifestyle?: Partial<LifestyleRow> | {
    sleepSchedule?: string;
    cleanliness?: string;
    cooking?: string;
    guests?: boolean;
    smoking?: boolean;
    pets?: boolean;
    food_preference?: string;
    noise_tolerance?: string;
  } | null;
}

interface FlatmateCardProps {
  profile: ResidentCardData | ProfileRow;
  index: number;
  onLike?: (id: string, name: string) => void;
  onPass?: (id: string) => void;
  onReplyPrompt?: (promptText: string) => void;
}

export const FlatmateCard: React.FC<FlatmateCardProps> = ({
  profile,
  index,
  onLike,
  onPass,
  onReplyPrompt,
}) => {
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();
  const [currentPhotoIdx, setCurrentPhotoIdx] = useState(0);
  const [saved, setSaved] = useState(false);
  const [liked, setLiked] = useState(false);
  const [isCompatExpanded, setIsCompatExpanded] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Compute deterministic compatibility
  const compat = calculateCompatibility(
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
      move_in_date: (profile as ProfileRow).move_in_date || null,
      lifestyle: (profile as ResidentCardData).lifestyle,
    }
  );

  // Photos from photo_urls, photos or image_url. None at all shows the initials fallback, never a stock face.
  const rawPhotos: (string | null | undefined)[] =
    (profile as any).photo_urls && (profile as any).photo_urls.filter(Boolean).length > 0
      ? (profile as any).photo_urls
      : profile.photos && profile.photos.filter(Boolean).length > 0
      ? profile.photos
      : [(profile as ResidentCardData).imageUrl || (profile as ProfileRow).image_url];
  const photos = rawPhotos.filter((u): u is string => Boolean(u));

  const totalPhotos = photos.length;
  const activePhoto = photos[currentPhotoIdx] || photos[0];
  const secondPhoto = photos[(currentPhotoIdx + 1) % totalPhotos] || activePhoto;
  const thirdPhoto = photos[(currentPhotoIdx + 2) % totalPhotos] || activePhoto;

  const displayTags =
    (profile as ResidentCardData).tags ||
    (profile as ProfileRow).interests ||
    [];

  // Empty when the person hasn't filled in their lifestyle: show nothing rather than guess.
  const sleepSchedule =
    ((profile as ResidentCardData).lifestyle as Partial<LifestyleRow>)?.sleep_schedule ||
    ((profile as ResidentCardData).lifestyle as { sleepSchedule?: string })?.sleepSchedule ||
    '';

  const cleanliness =
    ((profile as ResidentCardData).lifestyle as Partial<LifestyleRow>)?.cleanliness ||
    ((profile as ResidentCardData).lifestyle as { cleanliness?: string })?.cleanliness ||
    '';

  const foodPreference =
    ((profile as ResidentCardData).lifestyle as Partial<LifestyleRow>)?.food_preference || '';

  const aboutBio = ((profile as ProfileRow).about || (profile as ResidentCardData).about || '').trim();
  const place = [profile.locality, profile.city].filter(Boolean).join(', ');
  const budget = Number(profile.budget) || 0;

  const handleNextPhoto = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentPhotoIdx(prev => (prev + 1) % totalPhotos);
  };

  const handlePrevPhoto = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentPhotoIdx(prev => (prev === 0 ? totalPhotos - 1 : prev - 1));
  };

  const handleToggleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextSaved = !saved;
    setSaved(nextSaved);
    playBookmark(nextSaved);
    setToastMessage(nextSaved ? 'Saved to shortlist' : 'Removed from shortlist');
    setTimeout(() => setToastMessage(null), 2000);
  };

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      setToastMessage('Sign in to connect with residents');
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    setLiked(true);
    playNotificationChime();
    if (onLike) {
      onLike(profile.id, profile.name);
    } else {
      const res = await matchingService.likeUser(user.id, profile.id, compat.overall);
      if (res.isMutual) {
        setToastMessage(`Mutual match with ${profile.name}!`);
      } else {
        setToastMessage(`Liked ${profile.name}`);
      }
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  const handlePass = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onPass) {
      onPass(profile.id);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="group bg-white max-w-[540px] w-full mx-auto rounded-3xl overflow-hidden shadow-[0_1px_2px_rgba(36,59,53,0.03),0_8px_24px_-4px_rgba(36,59,53,0.05)] border border-[#E9EBE6]/80 hover:shadow-minimal-hover hover:border-[#DCE7DC] hover:-translate-y-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-between relative text-[#252B28]"
    >
      {/* Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-[#252B28] text-white text-[11px] font-semibold px-3 py-1.5 rounded-full shadow-minimal-md flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 text-[#DCE7DC]" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div>
        {/* ========================================================= */}
        {/* 1. INTERACTIVE 3-CARD FANNED PHOTO DECK                    */}
        {/* Smoothly cycles through user's 6 mandatory photos on tap  */}
        {/* ========================================================= */}
        <div className="p-3 sm:p-4 pb-0">
          <div
            onClick={handleNextPhoto}
            className="relative h-[290px] sm:h-[320px] w-full rounded-2xl cursor-pointer select-none"
          >
            {/* Third Back Card (fanned right +3 deg) */}
            {totalPhotos > 2 && (
              <div className="absolute inset-0 rounded-2xl overflow-hidden bg-[#F4F5F1] border border-[#E9EBE6] transform rotate-[3deg] translate-x-1 translate-y-1 opacity-75 shadow-sm transition-transform duration-300 pointer-events-none">
                <img
                  src={thirdPhoto}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Second Middle Card (fanned left -3 deg) */}
            {totalPhotos > 1 && (
              <div className="absolute inset-0 rounded-2xl overflow-hidden bg-[#F4F5F1] border border-[#E9EBE6] transform -rotate-[3deg] -translate-x-1 translate-y-0.5 opacity-85 shadow-sm transition-transform duration-300 pointer-events-none">
                <img
                  src={secondPhoto}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Front Primary Card */}
            <div className="relative z-10 w-full h-full rounded-2xl overflow-hidden bg-[#F4F5F1] shadow-minimal-sm border border-[#E9EBE6]">
              <ProfilePhoto
                src={activePhoto}
                name={profile.name}
                eager={index < 4}
                className="w-full h-full text-6xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />

              {/* Tap Zones: Left 35% for Prev, Right 65% for Next (Instagram/Hinge Style) */}
              {totalPhotos > 1 && (
                <div className="absolute inset-0 z-20 flex pointer-events-auto select-none">
                  <div
                    className="w-[35%] h-[75%] cursor-pointer"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handlePrevPhoto(e);
                    }}
                    title="Previous photo"
                  />
                  <div
                    className="w-[65%] h-[75%] cursor-pointer"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleNextPhoto(e);
                    }}
                    title="Next photo"
                  />
                </div>
              )}

              {/* Scrim Gradient */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

              {/* Story Progress Dots (Top of Card) */}
              {totalPhotos > 1 && (
                <div className="absolute top-2.5 inset-x-3 z-30 flex items-center gap-1">
                  {photos.map((_, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        playTap();
                        setCurrentPhotoIdx(pIdx);
                      }}
                      className="flex-1 py-1 group/dot focus:outline-none cursor-pointer"
                      title={`Photo ${pIdx + 1} of ${totalPhotos}`}
                    >
                      <div
                        className={`h-1 rounded-full transition-all duration-200 ${
                          pIdx === currentPhotoIdx
                            ? 'bg-[#F8F7F3] shadow-sm'
                            : 'bg-white/35 hover:bg-white/60'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Photo Counter Badge (Top Left) */}
              <div className="absolute top-6 left-3 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-black/60 shadow-minimal-xs border border-white/20">
                <span>{currentPhotoIdx + 1} / {totalPhotos}</span>
              </div>
              <DemoTag profileId={profile.id} className="absolute top-12 left-3 z-10" />

              {/* Sage Explainable Compatibility Pill (Top Right, Clickable) */}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsCompatExpanded(prev => !prev);
                }}
                className="absolute top-6 right-3 px-3 py-1 rounded-full text-xs font-black text-[#345348] bg-[#DCE7DC] hover:bg-[#cbe0cb] shadow-minimal-xs border border-[#345348]/20 flex items-center gap-1.5 transition active:scale-[0.94] z-20"
                title="Tap to see shared living habits"
              >
                <Sparkles className="w-3 h-3 text-[#345348]" />
                <span>{compat.overall}% Fit</span>
              </button>

              {/* Navigation Arrows */}
              {totalPhotos > 1 && (
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={handlePrevPhoto}
                    className="absolute left-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full bg-white/95 text-[#252B28] shadow-minimal-xs active:scale-[0.88]"
                    title="Previous photo"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleNextPhoto}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full bg-white/95 text-[#252B28] shadow-minimal-xs active:scale-[0.88]"
                    title="Next photo"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Overlay: Name, Location, Budget */}
              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-lg font-bold text-white leading-tight font-serif drop-shadow-sm">
                      {profile.name}{profile.age ? `, ${profile.age}` : ''}
                    </h3>
                    {isFaceVerifiedProfile(profile) && (
                      <span title="Face verified">
                        <ShieldCheck className="w-4 h-4 text-[#DCE7DC] shrink-0 drop-shadow-sm" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/90 font-medium drop-shadow-sm mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#DCE7DC]" />
                    <span>{place}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {((profile as any).has_urgency_pass || (profile as any).is_priority) && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#DCE7DC] bg-[#14221E] shadow-minimal-xs flex items-center gap-1 border border-[#345348]/40 shrink-0">
                        <Zap className="w-3 h-3 text-[#DCE7DC]" strokeWidth={2} />
                        <span>Priority Move-In</span>
                      </span>
                    )}
                    <TrustBadgeStrip
                      faceVerified={isFaceVerifiedProfile(profile)}
                      faceVerifiedAt={(profile as ProfileRow).face_verified_at}
                      verifiedInstitution={(profile as any).verified_institution}
                      compact
                    />
                  </div>
                </div>

                {budget > 0 && (
                  <div className="text-right">
                    <span className="text-base font-black text-white tabular-nums font-sans">
                      ₹{budget.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-white/80 uppercase font-medium block">/mo</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Compatibility Breakdown Accordion */}
        <AnimatePresence>
          {isCompatExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="px-3 sm:px-4 pt-3 overflow-hidden"
            >
              <div className="p-3.5 rounded-2xl bg-[#DCE7DC]/40 border border-[#345348]/15 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#345348]">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Shared Rhythm Breakdown
                  </span>
                  <span className="text-[11px] font-black">{compat.overall}% match</span>
                </div>
                <p className="text-[11px] text-[#345348]/80 leading-relaxed">
                  Deterministic living compatibility calculated across rent budget, sleep schedule, and daily household habits in Pune.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                    Budget: {compat.budget}% fit
                  </span>
                  {sleepSchedule && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                      Routine: {sleepSchedule}
                    </span>
                  )}
                  {cleanliness && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                      Cleanliness: {cleanliness}
                    </span>
                  )}
                  {foodPreference && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                      Diet: {foodPreference}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================= */}
        {/* 2. WARM IVORY SERIF PROMPT CARDS (Hinge-inspired)          */}
        {/* ========================================================= */}
        <div className="p-4 sm:p-5 pt-3">
          {/* Profession & Company */}
          <p className="text-xs font-semibold text-[#858C87] mb-2.5">
            {profile.profession || 'Working Professional'}{profile.company ? ` · ${profile.company}` : ''}
          </p>

          {/* Warm Ivory Prompt Block with Reply Action */}
          <div className="p-4 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6]/90 mb-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                Everyday Rhythm & Living
              </span>
              <button
                type="button"
                onClick={() => {
                  if (onReplyPrompt) {
                    onReplyPrompt(aboutBio ? `Hi ${profile.name}! I loved your everyday rhythm: "${aboutBio}"` : `Hi ${profile.name}!`);
                  } else {
                    setToastMessage(`Replying to ${profile.name}...`);
                    setTimeout(() => setToastMessage(null), 2000);
                  }
                }}
                className="text-[10px] font-bold text-[#345348] hover:text-[#243B35] flex items-center gap-1 active:scale-[0.95]"
              >
                <MessageSquare className="w-3 h-3 text-[#345348]" />
                <span>Reply to prompt</span>
              </button>
            </div>
            <p className="font-serif italic text-sm text-[#243B35] leading-relaxed">
              {aboutBio ? <>&ldquo;{aboutBio}&rdquo;</> : <span className="not-italic text-[#5A6560]">No bio yet.</span>}
            </p>
          </div>

          {/* Signature 3-Word Vibe Pills */}
          {Array.isArray((profile as any).three_words) && (profile as any).three_words.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348] mr-0.5">Vibe:</span>
              {(profile as any).three_words.slice(0, 3).map((word: string) => (
                <span
                  key={word}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#14221E] border border-[#345348]/20 shadow-minimal-xs"
                >
                  {word}
                </span>
              ))}
            </div>
          )}

          {/* Sage Explainable Compatibility Pills */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {(profile as any).verified_institution && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348] border border-[#345348]/20 flex items-center gap-1">
                <GraduationCap className="w-3 h-3" />
                <span>Verified · {(profile as any).verified_institution}</span>
              </span>
            )}
            {sleepSchedule && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                {sleepSchedule}
              </span>
            )}
            {cleanliness && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                {cleanliness} clean
              </span>
            )}
            {foodPreference && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                {foodPreference}
              </span>
            )}
            {displayTags.slice(0, 2).map(tag => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F4F5F1] text-[#252B28] border border-[#E9EBE6]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. TACTILE PASS / SAVE / CONNECT CONTROLS                 */}
      {/* ========================================================= */}
      <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[#E9EBE6] flex items-center justify-between gap-3 bg-[#F8F7F3]/70">
        <Link
          to={`/profile/${profile.id}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#345348] hover:underline transition"
        >
          <span>View story</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>

        {/* 3 Tactile Spring Controls */}
        <div className="flex items-center gap-2">
          {/* Pass */}
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={handlePass}
            className="w-11 h-11 rounded-full bg-[#EFECE6] hover:bg-rose-50 border border-[#E0DCD3] text-[#858C87] hover:text-rose-600 transition shadow-minimal-xs flex items-center justify-center"
            title="Pass"
            aria-label="Pass profile"
          >
            <X className="w-4 h-4 stroke-[2.2px]" />
          </motion.button>

          {/* Save */}
          <motion.button
            whileTap={{ scale: 0.88 }}
            animate={saved ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            onClick={handleToggleSave}
            className="w-11 h-11 rounded-full bg-[#EFECE6] hover:bg-white border border-[#E0DCD3] text-[#858C87] hover:text-[#252B28] transition shadow-minimal-xs flex items-center justify-center"
            title={saved ? 'Remove saved' : 'Save'}
            aria-label="Save profile"
          >
            <Bookmark className={`w-4 h-4 ${saved ? 'text-[#345348] fill-[#345348]' : ''}`} />
          </motion.button>

          {/* Connect / Like */}
          <motion.button
            whileTap={{ scale: 0.88 }}
            animate={liked ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            onClick={handleLike}
            className={`min-h-[44px] px-5 rounded-full text-xs font-bold transition shadow-minimal-sm flex items-center gap-2 ${
              liked
                ? 'bg-rose-50 text-rose-600 border border-rose-200'
                : 'bg-[#345348] hover:bg-[#243B35] text-white'
            }`}
            title="Connect with resident"
            aria-label="Connect"
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-600' : 'fill-white'}`} />
            <span>{liked ? 'Liked' : 'Connect'}</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
};

export const MemoizedFlatmateCard = React.memo(FlatmateCard);
export default MemoizedFlatmateCard;
