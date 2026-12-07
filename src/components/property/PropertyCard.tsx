import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, ShieldCheck, MapPin, GraduationCap, Clock, Lock, Video, Play, Compass } from 'lucide-react';
import type { PropertyWithHost } from '../../services/propertyService';
import { playBookmark, playTap } from '../../utils/soundEngine';
import TrustBadgeStrip from '../TrustBadgeStrip';
import { isFaceVerifiedProfile } from '../../services/faceVerificationService';

export interface PropertyCardProps {
  property: PropertyWithHost;
  isSaved?: boolean;
  onToggleSave?: (id: string, title: string) => void;
  onClick?: () => void;
  index?: number;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  isSaved = false,
  onToggleSave,
  onClick,
  index = 0,
}) => {
  const photos = (property.home_photo_urls && property.home_photo_urls.length > 0)
    ? property.home_photo_urls
    : (property.images && property.images.length > 0 ? property.images : []);

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const totalPhotos = photos.length;
  const currentPhoto = photos[activePhotoIdx] || photos[0];

  const ROOM_LABELS = ['Bedroom', 'Living Room', 'Kitchen', 'Washroom', 'Balcony', 'Amenities', 'Exterior'];
  const currentRoomLabel = ROOM_LABELS[activePhotoIdx] || `Photo ${activePhotoIdx + 1}`;

  const isPendingInspection = !property.space_verified && property.listing_verification_status === 'pending_inspection';

  const hostProfile = property.profiles;
  const hostPhoto =
    hostProfile?.photos?.[0] ||
    hostProfile?.image_url ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80';

  const hostName = hostProfile?.name ? hostProfile.name.split(' ')[0] : 'Resident';

  // Format availability date e.g. "1 Dec" or "Immediate"
  const formatAvailableFrom = (dateStr: string | null | undefined): string => {
    if (!dateStr || dateStr.toLowerCase() === 'immediate') return 'Immediate';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    } catch {
      return dateStr || 'Immediate';
    }
  };

  const availableDateFormatted = formatAvailableFrom(property.available_from);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{
        duration: 0.36,
        ease: [0.22, 1, 0.36, 1],
      }}
      onClick={onClick}
      className="aspect-[3/4] rounded-[28px] overflow-hidden relative group cursor-pointer border border-[#252B28]/[0.08] shadow-[0_2px_8px_rgba(27,45,40,0.03),0_16px_40px_-12px_rgba(27,45,40,0.07)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_4px_16px_rgba(27,45,40,0.05),0_24px_48px_-12px_rgba(27,45,40,0.10)] active:scale-[0.97] bg-[#182722] select-none gpu-card-contain"
    >
      {/* ========================================================= */}
      {/* 1. FULL-BLEED ARCHITECTURAL REAL PHOTO OR BLUEPRINT       */}
      {/* ========================================================= */}
      {currentPhoto ? (
        <img
          src={currentPhoto}
          alt={`${property.title} - ${currentRoomLabel}`}
          loading={index < 4 ? 'eager' : 'lazy'}
          decoding="async"
          className="object-cover w-full h-full aspect-[3/4] transition-transform duration-500 ease-apple group-hover:scale-[1.03] bg-[#EFECE6]"
        />
      ) : (
        /* Zero-Fake Architectural Blueprint Placeholder for Pending Inspection */
        <div className="w-full h-full aspect-[3/4] bg-[#13221E] flex flex-col items-center justify-center p-6 text-center border-2 border-dashed border-[#345348]/40 text-[#DCE7DC]">
          <Compass className="w-10 h-10 text-[#DCE7DC]/60 animate-spin-slow mb-3" />
          <h4 className="font-serif text-lg font-bold text-[#F8F7F3]">Verification Scheduled</h4>
          <p className="text-xs text-[#DCE7DC]/80 mt-1 max-w-[200px]">
            Field Team / Video Call inspection pending. Visible only to listing host.
          </p>
        </div>
      )}

      {/* Top subtle scrim */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 via-black/25 to-transparent pointer-events-none" />

      {/* Story Progress Bars along top edge */}
      {totalPhotos > 1 && (
        <div className="absolute top-2 inset-x-3 z-30 flex items-center gap-1 pointer-events-none">
          {photos.map((_, pIdx) => (
            <div
              key={pIdx}
              className={`h-1 flex-1 rounded-full transition-all duration-200 ${
                pIdx === activePhotoIdx ? 'bg-[#F8F7F3] shadow-sm' : 'bg-white/30'
              }`}
            />
          ))}
        </div>
      )}

      {/* Left 35% / Right 65% Interactive Tap Zones */}
      {totalPhotos > 1 && (
        <div className="absolute inset-x-0 top-12 bottom-36 z-20 flex pointer-events-auto select-none">
          <div
            className="w-[35%] h-full cursor-pointer"
            onClick={e => {
              e.stopPropagation();
              playTap();
              setActivePhotoIdx(prev => (prev > 0 ? prev - 1 : totalPhotos - 1));
            }}
            title="Previous room photo"
          />
          <div
            className="w-[65%] h-full cursor-pointer"
            onClick={e => {
              e.stopPropagation();
              playTap();
              setActivePhotoIdx(prev => (prev + 1) % totalPhotos);
            }}
            title="Next room photo"
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. TOP BAR OVERLAY: HOST PILL + TRUST BADGES + BOOKMARK   */}
      {/* ========================================================= */}
      <div className="absolute top-4 inset-x-3.5 flex items-center justify-between z-30 pointer-events-auto">
        {/* Top-Left: Host Pill & Room Label Chip */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="bg-black/55 hover:bg-black/50 border border-white/20 rounded-full pl-1.5 pr-2.5 py-0.5 flex items-center gap-1.5 shadow-minimal-xs transition">
            <div className="relative w-4 h-4 rounded-full overflow-hidden bg-white/20 shrink-0">
              <img src={hostPhoto} alt={hostName} className="w-full h-full object-cover" />
            </div>
            <span className="text-[10px] font-semibold text-white truncate max-w-[70px]">
              {hostName}
            </span>
          </div>

          {/* Room Label Chip */}
          {totalPhotos > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#14221E]/92 text-[#DCE7DC] border border-[#345348]/40 shadow-minimal-xs">
              {currentRoomLabel}
            </span>
          )}

          {/* Trust Shield Badge */}
          <TrustBadgeStrip
            spaceVerified={Boolean(property.space_verified)}
            faceVerified={isFaceVerifiedProfile(hostProfile)}
            faceVerifiedAt={hostProfile?.face_verified_at}
            verifiedInstitution={hostProfile?.verified_institution}
            isOwnerPending={isPendingInspection}
            compact
          />
        </div>

        {/* Top-Right: Circular Frosted Heart Bookmark Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          animate={isSaved ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          onClick={e => {
            e.stopPropagation();
            playBookmark(!isSaved);
            onToggleSave?.(property.id, property.title);
          }}
          className="w-8 h-8 rounded-full bg-black/55 hover:bg-black/60 border border-white/25 flex items-center justify-center transition-colors shadow-minimal-xs"
          title={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
          aria-label="Save property"
        >
          <Heart
            className={`w-3.5 h-3.5 transition ${
              isSaved ? 'text-rose-500 fill-rose-500' : 'text-white'
            }`}
            strokeWidth={1.65}
          />
        </motion.button>
      </div>

      {/* Floating "▶ 10s Live Walkthrough" pill button if video exists */}
      {property.walkthrough_video_path && (
        <div className="absolute right-3.5 top-14 z-30 pointer-events-auto">
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#14221E]/90 hover:bg-[#14221E] text-[#DCE7DC] border border-[#345348]/50 shadow-minimal-md flex items-center gap-1 transition active:scale-95"
            title="Verified 10-Second Continuous Camera Walkthrough"
          >
            <Play className="w-2.5 h-2.5 fill-[#DCE7DC]" />
            <span>10s Walkthrough</span>
          </span>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. BOTTOM HIGH-OPACITY FROSTED METADATA DOCK              */}
      {/* ========================================================= */}
      <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#13201C]/96 via-[#182722]/88 to-[#182722]/65 border-t border-white/15 text-[#F8F7F3] pointer-events-auto z-30">
        {/* Locality & Room Eyebrow */}
        <div className="text-[11px] uppercase tracking-wider text-[#DCE7DC]/90 font-medium flex items-center gap-1.5 truncate">
          <MapPin className="w-3 h-3 text-[#DCE7DC] shrink-0" strokeWidth={1.65} />
          <span>{property.locality}</span>
          <span className="text-white/40">·</span>
          <span>{property.room_type}</span>
        </div>

        {/* Property Title */}
        <h3 className="font-sans font-semibold text-base text-white truncate mt-0.5 leading-snug group-hover:text-[#DCE7DC] transition-colors">
          {property.title}
        </h3>

        {/* 2-Column Bottom Ledger Bar (Available date + Monthly Rent) */}
        <div className="mt-2.5 pt-2 border-t border-white/15 grid grid-cols-2 gap-2 tabular-nums items-end">
          {/* Left Column: Availability */}
          <div>
            <span className="text-[10px] text-white/60 block uppercase font-medium tracking-wide">
              Available
            </span>
            <span className="text-xs font-semibold text-white block mt-0.5 truncate">
              {availableDateFormatted}
            </span>
          </div>

          {/* Right Column: Monthly Rent */}
          <div className="text-right">
            <span className="text-[10px] text-white/60 block uppercase font-medium tracking-wide">
              Monthly Rent
            </span>
            <span className="text-sm font-bold text-[#DCE7DC] block mt-0.5 truncate">
              ₹{Number(property.rent).toLocaleString('en-IN')}
              <span className="text-[11px] font-normal text-white/70">/mo</span>
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default PropertyCard;
