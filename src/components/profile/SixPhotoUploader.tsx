import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  Upload,
  Trash2,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Shield,
  Sparkles,
  User,
  Image as ImageIcon,
  Check,
} from 'lucide-react';
import { profileService, validatePhotoFile } from '../../services/profileService';

export interface PhotoSlotConfig {
  slot: number;
  type: 'face' | 'lifestyle';
  title: string;
  subtitle: string;
  isPrimary?: boolean;
}

export const PHOTO_SLOTS: PhotoSlotConfig[] = [
  {
    slot: 1,
    type: 'face',
    title: 'Main Face Portrait',
    subtitle: 'Clear, front-facing portrait. No sunglasses or hats.',
    isPrimary: true,
  },
  {
    slot: 2,
    type: 'face',
    title: 'Alternate Angle',
    subtitle: 'Side profile or candid natural angle of your face.',
  },
  {
    slot: 3,
    type: 'face',
    title: 'Natural Expression',
    subtitle: 'Genuine facial expression. Single person, no group shots.',
  },
  {
    slot: 4,
    type: 'lifestyle',
    title: 'Hobbies & Passions',
    subtitle: 'Cooking, reading, fitness, music, or creative projects.',
  },
  {
    slot: 5,
    type: 'lifestyle',
    title: 'Travel & Outdoors',
    subtitle: 'Places you love, hiking trails, café visits, or weekend trips.',
  },
  {
    slot: 6,
    type: 'lifestyle',
    title: 'Work / Campus / Daily',
    subtitle: 'Your desk setup, workspace, campus life, or living routine.',
  },
];

interface SixPhotoUploaderProps {
  photos: string[];
  onChange: (updatedPhotos: string[]) => void;
  userId: string;
  className?: string;
  readOnly?: boolean;
}

export const SixPhotoUploader: React.FC<SixPhotoUploaderProps> = ({
  photos = [],
  onChange,
  userId,
  className = '',
  readOnly = false,
}) => {
  // Ensure we always work with an array of length 6
  const normalizedPhotos = Array.from({ length: 6 }, (_, i) => photos[i] || '');

  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [uploadStatusText, setUploadStatusText] = useState<string>('');
  const [localPreviews, setLocalPreviews] = useState<{ [slotIndex: number]: string }>({});
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const filledCount = normalizedPhotos.filter(Boolean).length;
  const isComplete = filledCount === 6;

  // Handle uploading for a specific slot
  const handleFileSelect = async (slotIndex: number, file: File | undefined) => {
    if (!file) return;

    if (!userId) {
      setErrorMsg('User identity not authenticated. Please log in again.');
      return;
    }

    setErrorMsg(null);
    const validation = validatePhotoFile(file);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Invalid file format. Please upload JPEG, PNG, or WebP images under 10MB.');
      return;
    }

    // Instant local preview while upload processes
    const previewUrl = URL.createObjectURL(file);
    setLocalPreviews(prev => ({ ...prev, [slotIndex]: previewUrl }));

    setUploadingSlot(slotIndex + 1);
    setUploadStatusText('Compressing WebP...');

    try {
      setUploadStatusText('Uploading to profile-photos...');
      const publicUrl = await profileService.uploadPhotoSlot(userId, file, slotIndex + 1);

      if (publicUrl) {
        const nextPhotos = [...normalizedPhotos];
        nextPhotos[slotIndex] = publicUrl;
        onChange(nextPhotos);
        // Clean up preview blob
        setLocalPreviews(prev => {
          const next = { ...prev };
          delete next[slotIndex];
          return next;
        });
      } else {
        setErrorMsg(`Failed to upload photo for Slot ${slotIndex + 1}. Please retry.`);
        // Revert local preview on failure
        setLocalPreviews(prev => {
          const next = { ...prev };
          delete next[slotIndex];
          return next;
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to process and compress photograph.');
      setLocalPreviews(prev => {
        const next = { ...prev };
        delete next[slotIndex];
        return next;
      });
    } finally {
      setUploadingSlot(null);
      setUploadStatusText('');
    }
  };

  // Delete a specific photo
  const handleDelete = async (index: number) => {
    const photoToDelete = normalizedPhotos[index];
    const nextPhotos = [...normalizedPhotos];
    nextPhotos[index] = '';
    onChange(nextPhotos);

    // Clean up local preview if present
    setLocalPreviews(prev => {
      const next = { ...prev };
      delete next[index];
      return next;
    });

    // Delete from Supabase Storage in the background
    if (photoToDelete && userId) {
      profileService.deletePhotoSlot(userId, photoToDelete).catch(() => {
        // silent fail - non-blocking
      });
    }
  };

  // Reordering helpers (Move earlier / Move later)
  const handleMove = (index: number, direction: 'left' | 'right') => {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= 6) return;

    const nextPhotos = [...normalizedPhotos];
    const temp = nextPhotos[index];
    nextPhotos[index] = nextPhotos[targetIndex];
    nextPhotos[targetIndex] = temp;
    onChange(nextPhotos);
  };

  // Drag and drop reordering
  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    const nextPhotos = [...normalizedPhotos];
    const draggedItem = nextPhotos[draggedIndex];
    nextPhotos[draggedIndex] = nextPhotos[targetIndex];
    nextPhotos[targetIndex] = draggedItem;
    onChange(nextPhotos);
    setDraggedIndex(null);
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Photo System Header & Progress Meter */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E9EBE6] shadow-minimal-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#345348] font-display">
                Mandatory Six-Photo System
              </span>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4F5F1] text-[#252B28] border border-[#E9EBE6]">
                {filledCount} of 6 Uploaded
              </span>
            </div>
            <p className="text-xs text-[#858C87] mt-0.5">
              Slots 1–3: Face portraits · Slots 4–6: Lifestyle photos. Exactly 6 photos required.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {isComplete ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#345348] bg-[#DCE7DC] border border-[#345348]/20 px-3 py-1 rounded-full shadow-minimal-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#345348]" />
                <span>All 6 Slots Uploaded</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                {6 - filledCount} slot{6 - filledCount === 1 ? '' : 's'} remaining
              </span>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[#F4F5F1] overflow-hidden p-0.5 border border-[#E9EBE6]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isComplete ? 'bg-[#345348]' : 'bg-[#345348]/80'
            }`}
            style={{ width: `${(filledCount / 6) * 100}%` }}
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Guidelines Pill Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-white border border-[#E9EBE6] flex items-center justify-center text-[#345348] shrink-0 text-xs font-bold shadow-minimal-xs">
            1–3
          </div>
          <div>
            <span className="text-xs font-bold text-[#252B28] block flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#345348]" /> Face Portraits (Slots 1–3)
            </span>
            <p className="text-[11px] text-[#858C87] mt-0.5 leading-relaxed">
              Clear, unobstructed face portraits. Different natural angles encouraged. No sunglasses or group photos.
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-white border border-[#E9EBE6] flex items-center justify-center text-[#345348] shrink-0 text-xs font-bold shadow-minimal-xs">
            4–6
          </div>
          <div>
            <span className="text-xs font-bold text-[#252B28] block flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#345348]" /> Lifestyle Photos (Slots 4–6)
            </span>
            <p className="text-[11px] text-[#858C87] mt-0.5 leading-relaxed">
              Showcase your passions, weekend activities, travel, study, or living habits in Pune.
            </p>
          </div>
        </div>
      </div>

      {/* Row 1: Face Photos (Slots 1–3) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#345348]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#252B28]">
              Row 1: Face Portraits (Slots 1–3)
            </h4>
          </div>
          <span className="text-[11px] text-[#858C87]">Clear unobstructed face · Slot 1 is Primary Cover</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {PHOTO_SLOTS.slice(0, 3).map((config, sliceIndex) => {
            const index = sliceIndex;
            const photoUrl = localPreviews[index] || normalizedPhotos[index];
            const isSlotUploading = uploadingSlot === config.slot;
            const isFaceSlot = true;

            return (
              <motion.div
                key={config.slot}
                layout
                draggable={!readOnly && Boolean(photoUrl) && !isSlotUploading}
                onDragStart={() => handleDragStart(index)}
                onDragOver={handleDragOver}
                onDrop={() => handleDrop(index)}
                className={`relative rounded-2xl overflow-hidden border transition-all flex flex-col justify-between ${
                  photoUrl
                    ? 'bg-white border-[#E9EBE6] shadow-minimal-xs hover:border-[#345348]/40'
                    : 'bg-[#F8F7F3] border-dashed border-[#E9EBE6] hover:border-[#345348]/40'
                } ${draggedIndex === index ? 'opacity-40 scale-95' : 'opacity-100'}`}
              >
                {/* Slot Header Labels */}
                <div className="p-3 flex items-center justify-between z-10 bg-gradient-to-b from-black/40 via-black/10 to-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-white/95 text-[#252B28] font-mono text-[10px] font-black flex items-center justify-center border border-[#E9EBE6]">
                      0{config.slot}
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-[#DCE7DC] text-[#345348] border-[#345348]/20">
                      Face Portrait
                    </span>
                  </div>

                  {config.isPrimary ? (
                    <span className="text-[9px] font-black uppercase tracking-wider text-white bg-[#345348] px-2 py-0.5 rounded-md shadow-minimal-xs">
                      PRIMARY COVER
                    </span>
                  ) : photoUrl ? (
                    <span className="text-[9px] font-medium text-white/90 bg-black/55 px-1.5 py-0.5 rounded">
                      Slot {config.slot}
                    </span>
                  ) : null}
                </div>

                {/* Main Photo Area / Upload Trigger */}
                <div className="relative aspect-[4/5] w-full flex items-center justify-center bg-[#F4F5F1] overflow-hidden">
                  {photoUrl ? (
                    <>
                      <img
                        src={photoUrl}
                        alt={`Profile slot ${config.slot}`}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        {...{ fetchpriority: index === 0 ? 'high' : 'auto' }}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60 pointer-events-none" />
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-3 text-center">
                      {isSlotUploading ? (
                        <div className="flex flex-col items-center gap-2">
                          <RefreshCw className="w-6 h-6 text-[#345348] animate-spin" />
                          <span className="text-xs font-bold text-[#252B28]">{uploadStatusText || 'Processing...'}</span>
                        </div>
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-2xl bg-white border border-[#E9EBE6] flex items-center justify-center text-[#345348] mb-1.5 shadow-minimal-xs transition">
                            <Camera className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-bold text-[#252B28] line-clamp-1">{config.title}</span>
                          <span className="text-[10px] text-[#858C87] mt-0.5 line-clamp-2 leading-tight">
                            {config.subtitle}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Uploading overlay if in progress */}
                  {isSlotUploading && (
                    <div className="absolute inset-0 bg-white/95 border border-[#E9EBE6] flex flex-col items-center justify-center gap-2 text-[#252B28] z-20">
                      <RefreshCw className="w-6 h-6 text-[#345348] animate-spin" />
                      <span className="text-xs font-bold">{uploadStatusText || 'Uploading to profile-photos...'}</span>
                    </div>
                  )}
                </div>

                {/* Slot Action Controls */}
                {!readOnly && (
                  <div className="p-2 bg-white border-t border-[#E9EBE6] flex items-center justify-between gap-1">
                    <input
                      type="file"
                      ref={el => {
                        fileInputRefs.current[index] = el;
                      }}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={e => handleFileSelect(index, e.target.files?.[0])}
                      className="hidden"
                    />

                    {photoUrl ? (
                      <div className="flex items-center justify-between w-full gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMove(index, 'left')}
                            disabled={index === 0 || isSlotUploading}
                            title="Move earlier"
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-[#F8F7F3] hover:bg-[#E9EBE6] disabled:opacity-30 text-[#252B28] transition border border-[#E9EBE6] flex items-center justify-center active:scale-[0.98]"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(index, 'right')}
                            disabled={index === 5 || isSlotUploading}
                            title="Move later"
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-[#F8F7F3] hover:bg-[#E9EBE6] disabled:opacity-30 text-[#252B28] transition border border-[#E9EBE6] flex items-center justify-center active:scale-[0.98]"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => fileInputRefs.current[index]?.click()}
                            disabled={isSlotUploading}
                            title="Replace photo"
                            className="h-9 sm:h-8 px-2.5 rounded-lg bg-[#F8F7F3] hover:bg-[#E9EBE6] text-xs font-bold text-[#252B28] transition border border-[#E9EBE6] flex items-center gap-1 active:scale-[0.98]"
                          >
                            <RefreshCw className="w-3 h-3 text-[#345348]" />
                            <span className="hidden sm:inline">Replace</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(index)}
                            disabled={isSlotUploading}
                            title="Remove photo"
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition border border-rose-200 flex items-center justify-center active:scale-[0.98]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[index]?.click()}
                        disabled={isSlotUploading}
                        className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-white hover:bg-[#F8F7F3] text-xs font-bold text-[#252B28] hover:text-[#345348] transition border border-[#E9EBE6] flex items-center justify-center gap-1.5 shadow-minimal-xs active:scale-[0.98]"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#345348]" />
                        <span>Upload 0{config.slot}</span>
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Row 2: Lifestyle Photos (Slots 4–6) */}
      <div className="space-y-3 pt-3 border-t border-[#E9EBE6]">
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#BD8062]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#252B28]">
              Row 2: Lifestyle Photos (Slots 4–6)
            </h4>
          </div>
          <span className="text-[11px] text-[#858C87]">Your workspace, hobby, travel, or living habits in Pune</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {PHOTO_SLOTS.slice(3, 6).map((config, sliceIndex) => {
            const index = sliceIndex + 3;
            const photoUrl = localPreviews[index] || normalizedPhotos[index];
            const isSlotUploading = uploadingSlot === config.slot;

            return (
              <motion.div
                key={config.slot}
                layout
                draggable={!readOnly && Boolean(photoUrl) && !isSlotUploading}
                onDragStart={() => handleDragStart(index)}
                onDragOver={handleDragOver}
                onDrop={() => handleDrop(index)}
                className={`relative rounded-2xl overflow-hidden border transition-all flex flex-col justify-between ${
                  photoUrl
                    ? 'bg-white border-[#E9EBE6] shadow-minimal-xs hover:border-[#345348]/40'
                    : 'bg-[#F8F7F3] border-dashed border-[#E9EBE6] hover:border-[#345348]/40'
                } ${draggedIndex === index ? 'opacity-40 scale-95' : 'opacity-100'}`}
              >
                {/* Slot Header Labels */}
                <div className="p-3 flex items-center justify-between z-10 bg-gradient-to-b from-black/40 via-black/10 to-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-white/95 text-[#252B28] font-mono text-[10px] font-black flex items-center justify-center border border-[#E9EBE6]">
                      0{config.slot}
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-white/90 text-[#252B28] border-[#E9EBE6]">
                      Lifestyle
                    </span>
                  </div>

                  {photoUrl ? (
                    <span className="text-[9px] font-medium text-white/90 bg-black/55 px-1.5 py-0.5 rounded">
                      Slot {config.slot}
                    </span>
                  ) : null}
                </div>

                {/* Main Photo Area / Upload Trigger */}
                <div className="relative aspect-[4/5] w-full flex items-center justify-center bg-[#F4F5F1] overflow-hidden">
                  {photoUrl ? (
                    <>
                      <img
                        src={photoUrl}
                        alt={`Profile slot ${config.slot}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60 pointer-events-none" />
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-3 text-center">
                      {isSlotUploading ? (
                        <div className="flex flex-col items-center gap-2">
                          <RefreshCw className="w-6 h-6 text-[#345348] animate-spin" />
                          <span className="text-xs font-bold text-[#252B28]">{uploadStatusText || 'Processing...'}</span>
                        </div>
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-2xl bg-white border border-[#E9EBE6] flex items-center justify-center text-[#345348] mb-1.5 shadow-minimal-xs transition">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-bold text-[#252B28] line-clamp-1">{config.title}</span>
                          <span className="text-[10px] text-[#858C87] mt-0.5 line-clamp-2 leading-tight">
                            {config.subtitle}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Uploading overlay if in progress */}
                  {isSlotUploading && (
                    <div className="absolute inset-0 bg-white/95 border border-[#E9EBE6] flex flex-col items-center justify-center gap-2 text-[#252B28] z-20">
                      <RefreshCw className="w-6 h-6 text-[#345348] animate-spin" />
                      <span className="text-xs font-bold">{uploadStatusText || 'Uploading to profile-photos...'}</span>
                    </div>
                  )}
                </div>

                {/* Slot Action Controls */}
                {!readOnly && (
                  <div className="p-2 bg-white border-t border-[#E9EBE6] flex items-center justify-between gap-1">
                    <input
                      type="file"
                      ref={el => {
                        fileInputRefs.current[index] = el;
                      }}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={e => handleFileSelect(index, e.target.files?.[0])}
                      className="hidden"
                    />

                    {photoUrl ? (
                      <div className="flex items-center justify-between w-full gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMove(index, 'left')}
                            disabled={index === 0 || isSlotUploading}
                            title="Move earlier"
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-[#F8F7F3] hover:bg-[#E9EBE6] disabled:opacity-30 text-[#252B28] transition border border-[#E9EBE6] flex items-center justify-center active:scale-[0.98]"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(index, 'right')}
                            disabled={index === 5 || isSlotUploading}
                            title="Move later"
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-[#F8F7F3] hover:bg-[#E9EBE6] disabled:opacity-30 text-[#252B28] transition border border-[#E9EBE6] flex items-center justify-center active:scale-[0.98]"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => fileInputRefs.current[index]?.click()}
                            disabled={isSlotUploading}
                            title="Replace photo"
                            className="h-9 sm:h-8 px-2.5 rounded-lg bg-[#F8F7F3] hover:bg-[#E9EBE6] text-xs font-bold text-[#252B28] transition border border-[#E9EBE6] flex items-center gap-1 active:scale-[0.98]"
                          >
                            <RefreshCw className="w-3 h-3 text-[#345348]" />
                            <span className="hidden sm:inline">Replace</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(index)}
                            disabled={isSlotUploading}
                            title="Remove photo"
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition border border-rose-200 flex items-center justify-center active:scale-[0.98]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[index]?.click()}
                        disabled={isSlotUploading}
                        className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-white hover:bg-[#F8F7F3] text-xs font-bold text-[#252B28] hover:text-[#345348] transition border border-[#E9EBE6] flex items-center justify-center gap-1.5 shadow-minimal-xs active:scale-[0.98]"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#345348]" />
                        <span>Upload 0{config.slot}</span>
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Verification Safety & Data Privacy Note */}
      <div className="p-4 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs text-[#858C87] flex items-start gap-3">
        <Shield className="w-4 h-4 text-[#345348] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="leading-relaxed">
            <strong className="text-[#252B28]">Mandatory Discovery System:</strong> Uploading all 6 photos (3 face portraits + 3 lifestyle photos) is required before onboarding can be completed. Photo 1 serves as your primary profile picture.
          </p>
          <p className="leading-relaxed text-[11px] text-[#858C87]">
            <strong>Privacy Minimization Note:</strong> Do not upload government IDs or documents into this photo gallery. In compliance with the DPDP Act, Tru-Nest never collects government identity numbers; identity verification is conducted strictly via private challenge-phrase video selfie liveness checks.
          </p>
        </div>
      </div>
    </div>
  );
};

export default SixPhotoUploader;
