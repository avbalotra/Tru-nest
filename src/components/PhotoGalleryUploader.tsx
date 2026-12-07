import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Upload,
  Trash2,
  RefreshCw,
  Sparkles,
  User,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Shield,
  X,
} from 'lucide-react';
import { identityService } from '../services/identityService';
import { playTap, playSuccess } from '../utils/soundEngine';
import { useFaceVerification } from '../context/FaceVerificationContext';

export interface PhotoGalleryUploaderProps {
  photos: string[];
  onChange: (updatedPhotos: string[]) => void;
  userId: string;
  className?: string;
  readOnly?: boolean;
}

const SLOT_CONFIGS = [
  { slot: 1, title: 'Primary Face Portrait', subtitle: 'Clear front-facing portrait. Required.', isPrimary: true },
  { slot: 2, title: 'Natural Smile', subtitle: 'Warm, candid expression of yourself.' },
  { slot: 3, title: 'Full Length / Angle', subtitle: 'Everyday casual or full-profile angle.' },
  { slot: 4, title: 'Living Space / Vibe', subtitle: 'Your bedroom, reading nook, or plants.' },
  { slot: 5, title: 'Hobby / Weekend', subtitle: 'Cooking, coffee, cycling, or pets.' },
  { slot: 6, title: 'Workspace / Campus', subtitle: 'Desk setup, study space, or work routine.' },
];

export const PhotoGalleryUploader: React.FC<PhotoGalleryUploaderProps> = ({
  photos = [],
  onChange,
  userId,
  className = '',
  readOnly = false,
}) => {
  // Ensure array has exactly 6 elements
  const normalizedPhotos = Array.from({ length: 6 }, (_, i) => photos[i] || '');

  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localPreviews, setLocalPreviews] = useState<{ [slotIndex: number]: string }>({});
  const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const prevFilledCountRef = useRef<number>(normalizedPhotos.filter(Boolean).length);
  const { promptAfterPhotos, refresh: refreshFaceStatus, isVerified: faceVerified } = useFaceVerification();

  const filledCount = normalizedPhotos.filter(Boolean).length;

  // Sound chime when completing all 6 photos
  useEffect(() => {
    if (filledCount === 6 && prevFilledCountRef.current < 6) {
      playSuccess();
    }
    prevFilledCountRef.current = filledCount;
  }, [filledCount]);

  const handleFileSelect = async (slotIndex: number, file: File | undefined) => {
    if (!file) return;

    if (!userId) {
      setErrorMsg('Please sign in to upload photos.');
      return;
    }

    // Validate size (12MB max)
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('Image file exceeds 12MB. Please select a smaller photo.');
      return;
    }

    // Validate type
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/heic'].includes(file.type)) {
      setErrorMsg('Please upload a JPEG, PNG, or WebP photograph.');
      return;
    }

    setErrorMsg(null);
    playTap();

    // Instant local preview
    const previewUrl = URL.createObjectURL(file);
    setLocalPreviews(prev => ({ ...prev, [slotIndex]: previewUrl }));

    setUploadingSlot(slotIndex + 1);
    setUploadStatus('Compressing WebP (1080px)...');

    try {
      setUploadStatus('Uploading to profile-photos...');
      const publicUrl = await identityService.uploadProfilePhoto(userId, file, slotIndex + 1);

      if (publicUrl) {
        const nextPhotos = [...normalizedPhotos];
        nextPhotos[slotIndex] = publicUrl;
        onChange(nextPhotos);

        // A new main photo resets a previous face check on the server.
        if (slotIndex === 0 && faceVerified) refreshFaceStatus();
        // Gallery just became complete: ask for the face check straight away.
        if (nextPhotos.filter(Boolean).length === 6) promptAfterPhotos();

        // Clear preview
        setLocalPreviews(prev => {
          const next = { ...prev };
          delete next[slotIndex];
          return next;
        });
      } else {
        setErrorMsg(`Failed to upload photo for Slot ${slotIndex + 1}. Please retry.`);
        setLocalPreviews(prev => {
          const next = { ...prev };
          delete next[slotIndex];
          return next;
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error processing photograph.');
      setLocalPreviews(prev => {
        const next = { ...prev };
        delete next[slotIndex];
        return next;
      });
    } finally {
      setUploadingSlot(null);
      setUploadStatus('');
    }
  };

  const handleDelete = async (e: React.MouseEvent, slotIndex: number) => {
    e.stopPropagation();
    playTap();
    if (!userId) return;

    const next = await identityService.deleteProfilePhoto(userId, slotIndex + 1, normalizedPhotos);
    onChange(next);
    if (slotIndex === 0 && faceVerified) refreshFaceStatus();
  };

  const handleMove = async (e: React.MouseEvent, fromIdx: number, direction: 'left' | 'right') => {
    e.stopPropagation();
    const toIdx = direction === 'left' ? fromIdx - 1 : fromIdx + 1;
    if (toIdx < 0 || toIdx >= 6) return;

    playTap();
    const next = [...normalizedPhotos];
    const temp = next[fromIdx];
    next[fromIdx] = next[toIdx];
    next[toIdx] = temp;

    onChange(next);
    await identityService.updatePhotoUrls(userId, next);
    if ((fromIdx === 0 || toIdx === 0) && faceVerified) refreshFaceStatus();
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header Info Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-[#345348] text-white flex items-center justify-center shadow-sm">
            <Camera className="w-4 h-4 text-[#DCE7DC]" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-[#14221E] flex items-center gap-2">
              <span>6-Photo Resident Bento Gallery</span>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border transition-all ${
                  filledCount === 6
                    ? 'bg-[#345348] text-white border-[#345348]'
                    : 'bg-[#DCE7DC] text-[#345348] border-[#345348]/20'
                }`}
              >
                {filledCount} / 6 Ready
              </span>
            </h4>
          </div>
        </div>

        <span className="text-[11px] text-[#5A6560] font-medium hidden sm:inline">
          Slot 1 is your hero 2×2 discovery portrait
        </span>
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2 shadow-sm"
          >
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="flex-1">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-amber-700 hover:text-amber-900 text-xs font-bold"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Asymmetric Editorial Bento Grid:
          - Desktop (md:): 3 columns, 3 rows.
            Slot 1 is hero (col-span-2, row-span-2).
            Slot 2 & 3 occupy the right column (col-start-3, rows 1 & 2).
            Slots 4, 5, 6 span row 3 (cols 1, 2, 3).
          - Mobile: 2 columns with gap-2.5. Slot 1 is col-span-2.
      */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 md:gap-3">
        {SLOT_CONFIGS.map((slotConfig, idx) => {
          const photoUrl = localPreviews[idx] || normalizedPhotos[idx];
          const isSlotUploading = uploadingSlot === slotConfig.slot;
          const isFilled = Boolean(photoUrl);
          const isHero = idx === 0;

          // Compute desktop layout classes
          const layoutClass = isHero
            ? 'col-span-2 md:col-span-2 md:row-span-2 aspect-[4/3] md:aspect-square'
            : 'col-span-1 md:col-span-1 aspect-[4/5] md:aspect-square';

          return (
            <div
              key={slotConfig.slot}
              onClick={() => {
                if (!readOnly && !isSlotUploading) {
                  fileInputRefs.current[idx]?.click();
                }
              }}
              className={`group relative rounded-2xl overflow-hidden transition-all duration-200 select-none ${layoutClass} ${
                readOnly
                  ? 'cursor-default'
                  : 'cursor-pointer hover:shadow-minimal-md hover:border-[#345348]/40'
              } ${
                isFilled
                  ? 'border border-[#14221E]/10 bg-[#14221E]'
                  : 'border-2 border-dashed border-[#14221E]/15 bg-[#F8F7F3] hover:bg-white hover:border-[#345348]/35'
              }`}
            >
              <input
                ref={el => {
                  fileInputRefs.current[idx] = el;
                }}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                className="hidden"
                disabled={readOnly || isSlotUploading}
                onChange={e => handleFileSelect(idx, e.target.files?.[0])}
              />

              {/* Slot Photo Image */}
              {isFilled ? (
                <>
                  <img
                    src={photoUrl}
                    alt={slotConfig.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  {/* Scrim overlay for controls on hover */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-between" />

                  {/* Top Badges */}
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between z-10">
                    <span className="w-5 h-5 rounded-full bg-black/60 text-white text-[10px] font-bold flex items-center justify-center border border-white/20">
                      {slotConfig.slot}
                    </span>

                    {slotConfig.isPrimary && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#345348] text-white text-[9px] font-bold shadow-sm border border-white/20">
                        <User className="w-2.5 h-2.5" />
                        <span>Hero Portrait</span>
                      </span>
                    )}

                    {/* Quick remove button */}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={e => handleDelete(e, idx)}
                        className="w-6 h-6 rounded-full bg-black/60 hover:bg-red-600 text-white flex items-center justify-center transition shadow-sm border border-white/20 ml-auto"
                        title="Remove photograph"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Bottom Action Controls (Hover) */}
                  {!readOnly && (
                    <div className="absolute bottom-2 inset-x-2 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <div className="flex items-center gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={e => handleMove(e, idx, 'left')}
                            className="p-1 rounded-lg bg-black/60 text-white hover:bg-black/90 transition shadow-sm"
                            title="Move left"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {idx < 5 && (
                          <button
                            type="button"
                            onClick={e => handleMove(e, idx, 'right')}
                            className="p-1 rounded-lg bg-black/60 text-white hover:bg-black/90 transition shadow-sm"
                            title="Move right"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <span className="text-[10px] text-white/90 font-medium truncate max-w-[120px]">
                        {slotConfig.title}
                      </span>
                    </div>
                  )}
                </>
              ) : isHero ? (
                /* HERO SLOT 1 EMPTY STATE WITH FACE-CENTERING GUIDE */
                <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center relative">
                  {/* Face Centering Oval Outline */}
                  <div className="w-24 h-32 md:w-28 md:h-36 rounded-[50%] border-2 border-dashed border-[#345348]/40 bg-[#DCE7DC]/20 flex flex-col items-center justify-center p-2 mb-2 group-hover:border-[#345348] group-hover:scale-105 transition-all">
                    <User className="w-8 h-8 text-[#345348]/60 mb-1" />
                    <span className="text-[9px] font-bold text-[#345348] uppercase tracking-wider text-center leading-tight">
                      Center Face
                    </span>
                  </div>

                  <span className="text-xs font-bold text-[#14221E] mt-1 leading-tight">
                    {slotConfig.title}
                  </span>
                  <span className="text-[10px] text-[#5A6560] mt-0.5 max-w-[200px] line-clamp-2">
                    {slotConfig.subtitle}
                  </span>
                  <span className="mt-2 text-[9px] font-bold text-[#345348] bg-[#DCE7DC] px-2.5 py-0.5 rounded-full border border-[#345348]/15">
                    Primary Discovery Card *
                  </span>
                </div>
              ) : (
                /* EMPTY SLOTS 2-6 PLACEHOLDERS */
                <div className="w-full h-full p-3 flex flex-col items-center justify-center text-center">
                  <div className="w-8 h-8 rounded-xl bg-white border border-[#14221E]/10 flex items-center justify-center text-[#5A6560] shadow-minimal-xs group-hover:scale-110 group-hover:text-[#345348] group-hover:border-[#345348]/25 transition">
                    <Upload className="w-4 h-4" />
                  </div>

                  <span className="text-[11px] font-bold text-[#14221E] mt-2 leading-tight">
                    {slotConfig.title}
                  </span>
                  <span className="text-[9px] text-[#858C87] mt-0.5 line-clamp-2 px-1">
                    {slotConfig.subtitle}
                  </span>

                  <span className="mt-1.5 text-[8px] font-mono text-[#858C87] bg-white px-1.5 py-0.5 rounded border border-[#E9EBE6]">
                    Slot #{slotConfig.slot}
                  </span>
                </div>
              )}

              {/* Uploading Spinner Overlay */}
              {isSlotUploading && (
                <div className="absolute inset-0 bg-[#14221E]/90 flex flex-col items-center justify-center p-3 text-center text-white z-20">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#DCE7DC] mb-2" />
                  <span className="text-[11px] font-semibold">{uploadStatus}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 6/6 Bottom Completion Meter & Tactile Feedback */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E9EBE6] shadow-minimal-xs space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#14221E] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#345348]" />
            <span>Profile Readiness Meter</span>
          </span>
          <span
            className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-full transition-all ${
              filledCount === 6
                ? 'bg-[#345348] text-white'
                : 'bg-[#F4F5F1] text-[#345348]'
            }`}
          >
            {filledCount} / 6 Photos Ready
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[#F4F5F1] overflow-hidden border border-[#E9EBE6]">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              filledCount === 6 ? 'bg-[#345348]' : 'bg-[#345348]/70'
            }`}
            style={{ width: `${(filledCount / 6) * 100}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#5A6560] pt-0.5">
          <span className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#345348]" />
            <span>Photos WebP-compressed client side for instant swipe speed</span>
          </span>
          {filledCount === 6 ? (
            <span className="text-[#345348] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Full Visibility Unlocked</span>
            </span>
          ) : (
            <span className="text-[#858C87]">
              {6 - filledCount} more needed for discovery
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default PhotoGalleryUploader;
