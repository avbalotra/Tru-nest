import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Upload,
  RefreshCw,
  Sparkles,
  User,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Shield,
  X,
  Clock,
  ImagePlus,
  Star,
} from 'lucide-react';
import { identityService } from '../services/identityService';
import { playTap, playSuccess } from '../utils/soundEngine';
import { useFaceVerification } from '../context/FaceVerificationContext';
import { PhotoUploadQueue, type QueueItem, type SavedInfo } from '../lib/photos/uploadQueue';
import { PHOTO_ACCEPT } from '../lib/photos/preparePhoto';
import { batchSummary, normalizePhotos, progressText, unusedPaths, PHOTO_SLOTS } from '../lib/photos/slots';

export interface PhotoGalleryUploaderProps {
  photos: string[];
  onChange: (updatedPhotos: string[]) => void;
  userId: string;
  className?: string;
  readOnly?: boolean;
  /** True while photos are uploading or unsaved: the page should hold Continue / Save. */
  onBusyChange?: (busy: boolean) => void;
}

const SLOT_CONFIGS = [
  { slot: 1, title: 'Primary Face Portrait', subtitle: 'Clear front-facing portrait. Required.', isPrimary: true },
  { slot: 2, title: 'Natural Smile', subtitle: 'Warm, candid expression of yourself.' },
  { slot: 3, title: 'Full Length / Angle', subtitle: 'Everyday casual or full-profile angle.' },
  { slot: 4, title: 'Living Space / Vibe', subtitle: 'Your bedroom, reading nook, or plants.' },
  { slot: 5, title: 'Hobby / Weekend', subtitle: 'Cooking, coffee, cycling, or pets.' },
  { slot: 6, title: 'Workspace / Campus', subtitle: 'Desk setup, study space, or work routine.' },
];

const MAIN_PHOTO_NOTE = 'Your first photo is your main photo. It must clearly show your face.';
const RESCAN_WARNING = 'You’ll need to do the face scan again.';

/** Phones get 2 uploads at a time (memory), desktops 3. */
const concurrency = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 2 : 3;

/** Controls stay visible on touch screens; on devices with hover they appear on hover/focus. */
const CONTROLS_VISIBLE =
  'opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 group-focus-within:opacity-100';

const ctrlBtn =
  'min-h-[32px] min-w-[32px] px-1.5 rounded-lg bg-black/65 text-white hover:bg-black/90 transition shadow-sm flex items-center justify-center gap-1 text-[10px] font-bold disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

export const PhotoGalleryUploader: React.FC<PhotoGalleryUploaderProps> = ({
  photos = [],
  onChange,
  userId,
  className = '',
  readOnly = false,
  onBusyChange,
}) => {
  const normalizedPhotos = normalizePhotos(photos);
  const { promptAfterPhotos, refresh: refreshFaceStatus, isVerified: faceVerified } = useFaceVerification();

  // Latest values for the queue's callbacks (it outlives renders).
  const latest = useRef({ photos: normalizedPhotos, onChange, promptAfterPhotos, refreshFaceStatus });
  latest.current = { photos: normalizedPhotos, onChange, promptAfterPhotos, refreshFaceStatus };

  const [summary, setSummary] = useState<string | null>(null);
  const [showMainNote, setShowMainNote] = useState(false);
  const [errorMsg, setErrorMsg] = useState<{ text: string; retry?: () => void } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ text: string; action: () => void } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const leftOutRef = useRef(0);

  const queue = useMemo(
    () =>
      new PhotoUploadQueue({
        service: identityService.photoService(userId),
        userId,
        concurrency: concurrency(),
        getPhotos: () => latest.current.photos,
        onPhotos: next => latest.current.onChange(next),
        onSaved: (saved: string[], info: SavedInfo) => {
          latest.current.onChange(saved);
          // The database resets a face check when the main photo changes; re-read it.
          if (info.mainChanged) void latest.current.refreshFaceStatus();
          if (info.mainAdded) setShowMainNote(true);
          const failed = queue.getState().items.filter(i => i.status === 'failed').length;
          setSummary(batchSummary(info.added, leftOutRef.current, failed));
          leftOutRef.current = 0;
          // Once, after the whole batch is saved and the gallery is complete.
          if (info.allFilled) latest.current.promptAfterPhotos();
        },
      }),
    // A new person (e.g. sign-in during onboarding) gets a fresh queue.
    [userId]
  );
  useEffect(() => () => queue.dispose(), [queue]); // revokes previews on unmount

  const state = useSyncExternalStore(queue.subscribe, queue.getState);
  const running = state.items.some(i => i.status === 'waiting' || i.status === 'uploading');
  const batchBusy = running || state.saving || state.saveError !== null;
  const locked = readOnly || batchBusy || actionBusy;
  const failedItems = state.items.filter(i => i.status === 'failed');

  useEffect(() => {
    onBusyChange?.(batchBusy || actionBusy);
  }, [batchBusy, actionBusy, onBusyChange]);

  const filledCount = normalizedPhotos.filter(Boolean).length;

  // Chime when the gallery becomes complete
  const prevFilled = useRef(filledCount);
  useEffect(() => {
    if (filledCount === PHOTO_SLOTS && prevFilled.current < PHOTO_SLOTS) playSuccess();
    prevFilled.current = filledCount;
  }, [filledCount]);

  // ---- file pickers -------------------------------------------------------
  const batchInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const startSlotRef = useRef<number | undefined>(undefined);
  const replaceSlotRef = useRef<number | null>(null);

  const openBatchPicker = (startSlot?: number) => {
    if (locked) return;
    startSlotRef.current = startSlot;
    batchInputRef.current?.click();
  };

  const addFiles = (files: File[], startSlot?: number) => {
    if (!files.length || locked) return;
    if (!userId) {
      setErrorMsg({ text: 'Please sign in to upload photos.' });
      return;
    }
    playTap();
    setErrorMsg(null);
    setSummary(null);
    setShowMainNote(false);
    const plan = queue.addFiles(files, startSlot);
    if (!plan.targets.length) {
      setSummary(`All ${PHOTO_SLOTS} slots are full. Tap a photo to replace it.`);
      return;
    }
    leftOutRef.current = plan.leftOut;
  };

  const onBatchInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = ''; // so the same file can be chosen again after removing it
    addFiles(files, startSlotRef.current);
  };

  const onReplaceInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const slot = replaceSlotRef.current;
    replaceSlotRef.current = null;
    if (!file || slot === null || locked) return;
    playTap();
    setErrorMsg(null);
    setSummary(null);
    setShowMainNote(false);
    queue.replace(slot, file);
  };

  /** Ask first if this changes the main photo of someone already face verified. */
  const guardMain = (touchesMain: boolean, action: () => void) => {
    if (touchesMain && faceVerified) setConfirm({ text: RESCAN_WARNING, action });
    else action();
  };

  const startReplace = (idx: number) =>
    guardMain(idx === 0, () => {
      replaceSlotRef.current = idx;
      replaceInputRef.current?.click();
    });

  // ---- delete / move: one write, with a visible error and retry ------------
  const saveGallery = async (next: string[], removedUrls: string[], touchesMain: boolean) => {
    setActionBusy(true);
    setErrorMsg(null);
    const ok = await identityService.updatePhotoUrls(userId, next);
    setActionBusy(false);
    if (!ok) {
      setErrorMsg({
        text: 'We couldn’t save that change. Check your connection and try again.',
        retry: () => void saveGallery(next, removedUrls, touchesMain),
      });
      return;
    }
    onChange(next);
    if (touchesMain) void refreshFaceStatus();
    const paths = unusedPaths(removedUrls, next, userId);
    if (paths.length) void identityService.removePhotoFiles(userId, paths);
  };

  const handleDelete = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    if (locked || !userId) return;
    guardMain(idx === 0, () => {
      playTap();
      const next = [...normalizedPhotos];
      const removed = next[idx];
      next[idx] = '';
      void saveGallery(next, [removed], idx === 0);
    });
  };

  const swap = (from: number, to: number) => {
    if (locked || to < 0 || to >= PHOTO_SLOTS || !userId) return;
    guardMain(from === 0 || to === 0, () => {
      playTap();
      const next = [...normalizedPhotos];
      [next[from], next[to]] = [next[to], next[from]];
      if (to === 0 && next[0]) setShowMainNote(true);
      void saveGallery(next, [], from === 0 || to === 0);
    });
  };

  // ---- drag and drop (desktop) -------------------------------------------
  const onDragOver = (e: React.DragEvent) => {
    if (locked || !Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  };
  const onDrop = (e: React.DragEvent) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    setDragOver(false);
    addFiles(Array.from(e.dataTransfer.files || []));
  };

  // ---- status line (announced) -------------------------------------------
  const statusText = running
    ? progressText(state.finished, state.total)
    : state.saving
    ? 'Saving your photos…'
    : summary;

  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirm) confirmBtnRef.current?.focus();
  }, [confirm]);

  return (
    <div
      className={`space-y-4 ${className}`}
      onDragOver={onDragOver}
      onDragLeave={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={onDrop}
    >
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
          Slot 1 is your main photo and hero portrait
        </span>
      </div>

      {/* Main add button (or the hint once all 6 are taken) */}
      {!readOnly &&
        (filledCount < PHOTO_SLOTS ? (
          <button
            type="button"
            onClick={() => openBatchPicker()}
            disabled={locked}
            className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl bg-[#345348] hover:bg-[#253D35] active:scale-[0.99] text-white flex items-center justify-center gap-3 shadow-minimal-xs transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <ImagePlus className="w-5 h-5 text-[#DCE7DC] shrink-0" aria-hidden="true" />
            <span className="text-left leading-tight">
              <span className="block text-sm font-bold">Add photos</span>
              <span className="block text-[11px] text-white/80">Choose up to 6 at once</span>
            </span>
          </button>
        ) : (
          <p className="text-xs font-semibold text-[#345348] bg-[#DCE7DC]/60 border border-[#345348]/15 rounded-2xl px-4 py-3 text-center">
            Tap a photo to replace it
          </p>
        ))}

      <input
        ref={batchInputRef}
        type="file"
        multiple
        accept={PHOTO_ACCEPT}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onBatchInput}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onReplaceInput}
      />

      {/* Progress and results, announced to screen readers */}
      <div aria-live="polite" className="space-y-2 empty:hidden">
        {statusText && (
          <p className="text-xs font-semibold text-[#14221E] flex items-center gap-2">
            {running || state.saving ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#345348]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#345348]" aria-hidden="true" />
            )}
            <span>{statusText}</span>
          </p>
        )}
        {showMainNote && !running && (
          <p className="text-xs text-[#14221E] bg-[#DCE7DC]/60 border border-[#345348]/15 rounded-2xl px-3 py-2 flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-[#345348] shrink-0" aria-hidden="true" />
            <span>{MAIN_PHOTO_NOTE}</span>
          </p>
        )}
        {failedItems.length > 0 && !running && (
          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2 space-y-1">
            <p className="font-semibold">
              {failedItems.length === 1 ? '1 photo wasn’t added.' : `${failedItems.length} photos weren’t added.`} Retry or remove {failedItems.length === 1 ? 'it' : 'them'} in the gallery.
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {failedItems.map(i => (
                <li key={i.id}>
                  Slot {i.slot + 1}: {i.error}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Ask before changing the main photo of a verified person */}
      {confirm && (
        <div role="alertdialog" aria-labelledby="main-photo-confirm" className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
          <p id="main-photo-confirm" className="font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span>This changes your main photo. {RESCAN_WARNING}</span>
          </p>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setConfirm(null)} className="min-h-[36px] px-3 rounded-xl bg-white border border-amber-200 font-bold">
              Cancel
            </button>
            <button
              ref={confirmBtnRef}
              type="button"
              onClick={() => {
                const action = confirm.action;
                setConfirm(null);
                action();
              }}
              className="min-h-[36px] px-3 rounded-xl bg-amber-700 text-white font-bold"
            >
              Change main photo
            </button>
          </div>
        </div>
      )}

      {/* Errors: failed batch save, or a failed move / delete */}
      <AnimatePresence>
        {(state.saveError || errorMsg) && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center gap-2 shadow-sm"
          >
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-[160px]">{state.saveError || errorMsg?.text}</span>
            {state.saveError ? (
              <>
                <button type="button" onClick={() => queue.retrySave()} disabled={state.saving} className="min-h-[32px] px-2 font-bold underline">
                  Retry
                </button>
                <button type="button" onClick={() => queue.discardUnsaved()} disabled={state.saving} className="min-h-[32px] px-2 text-amber-700 underline">
                  Discard these photos
                </button>
              </>
            ) : errorMsg?.retry ? (
              <button type="button" onClick={errorMsg.retry} disabled={actionBusy} className="min-h-[32px] px-2 font-bold underline">
                Retry
              </button>
            ) : (
              <button type="button" onClick={() => setErrorMsg(null)} className="min-h-[32px] px-2 font-bold">
                Dismiss
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Asymmetric Editorial Bento Grid:
          - Desktop (md:): 3 columns, 3 rows. Slot 1 is hero (col-span-2, row-span-2).
          - Mobile: 2 columns with gap-2.5. Slot 1 is col-span-2.
      */}
      <div
        className={`grid grid-cols-2 md:grid-cols-3 gap-2.5 md:gap-3 rounded-2xl transition ${
          dragOver ? 'ring-2 ring-[#345348] ring-offset-4 ring-offset-[#F8F7F3]' : ''
        }`}
      >
        {SLOT_CONFIGS.map((slotConfig, idx) => {
          const item = state.items.find(i => i.slot === idx);
          const saved = normalizedPhotos[idx];
          const photoUrl = item?.previewUrl || saved;
          const isFilled = Boolean(photoUrl);
          const isHero = idx === 0;
          const interactive = !readOnly && !item;

          const layoutClass = isHero
            ? 'col-span-2 md:col-span-2 md:row-span-2 aspect-[4/3] md:aspect-square'
            : 'col-span-1 md:col-span-1 aspect-[4/5] md:aspect-square';

          const activate = () => {
            if (!interactive || locked) return;
            if (saved) startReplace(idx);
            else openBatchPicker(idx);
          };

          return (
            <div
              key={slotConfig.slot}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-disabled={interactive && locked ? true : undefined}
              aria-label={
                interactive
                  ? saved
                    ? `Photo ${slotConfig.slot}${isHero ? ', main photo' : ''}. Replace this photo`
                    : `Add photos starting at slot ${slotConfig.slot}`
                  : undefined
              }
              onClick={activate}
              onKeyDown={e => {
                if (e.target !== e.currentTarget) return; // keys on inner buttons
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  activate();
                }
              }}
              className={`group relative rounded-2xl overflow-hidden transition-all duration-200 select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#345348] ${layoutClass} ${
                !interactive || locked
                  ? 'cursor-default'
                  : 'cursor-pointer hover:shadow-minimal-md hover:border-[#345348]/40'
              } ${
                isFilled
                  ? 'border border-[#14221E]/10 bg-[#14221E]'
                  : 'border-2 border-dashed border-[#14221E]/15 bg-[#F8F7F3] hover:bg-white hover:border-[#345348]/35'
              }`}
            >
              {isFilled ? (
                <>
                  <img
                    src={photoUrl}
                    // A preview the browser can't show (e.g. HEIC) shouldn't show a broken image.
                    onError={e => {
                      if (item) e.currentTarget.style.visibility = 'hidden';
                    }}
                    alt={`${slotConfig.title}${isHero ? ' (main photo)' : ''}`}
                    className={`w-full h-full object-cover transition-transform duration-300 ${item ? '' : 'group-hover:scale-105'}`}
                  />

                  {!item && (
                    <>
                      {/* Scrim behind the controls */}
                      <div className={`absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35 transition-opacity pointer-events-none ${CONTROLS_VISIBLE}`} />

                      {/* Top: slot number, main badge, remove */}
                      <div className="absolute top-2 inset-x-2 flex items-center gap-1.5 z-10">
                        <span className="w-5 h-5 rounded-full bg-black/60 text-white text-[10px] font-bold flex items-center justify-center border border-white/20">
                          {slotConfig.slot}
                        </span>
                        {isHero && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#345348] text-white text-[9px] font-bold shadow-sm border border-white/20">
                            <User className="w-2.5 h-2.5" />
                            <span>Main photo</span>
                          </span>
                        )}
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={e => handleDelete(e, idx)}
                            disabled={locked}
                            className={`${ctrlBtn} ml-auto rounded-full hover:bg-red-600`}
                            aria-label={`Remove photo ${slotConfig.slot}`}
                            title="Remove photo"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Bottom: move and make main. Always visible on touch screens. */}
                      {!readOnly && (
                        <div className={`absolute bottom-2 inset-x-2 flex items-center gap-1 transition-opacity z-10 ${CONTROLS_VISIBLE}`}>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                swap(idx, idx - 1);
                              }}
                              disabled={locked}
                              className={ctrlBtn}
                              aria-label={`Move photo ${slotConfig.slot} earlier`}
                              title="Move earlier"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {idx < 5 && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                swap(idx, idx + 1);
                              }}
                              disabled={locked}
                              className={ctrlBtn}
                              aria-label={`Move photo ${slotConfig.slot} later`}
                              title="Move later"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                swap(idx, 0);
                              }}
                              disabled={locked}
                              className={`${ctrlBtn} ml-auto`}
                              aria-label={`Make photo ${slotConfig.slot} the main photo`}
                            >
                              <Star className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">Make main</span>
                            </button>
                          )}
                          {isHero && (
                            <span className="ml-auto text-[10px] text-white/90 font-medium truncate max-w-[140px]">{slotConfig.title}</span>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {item && <ItemOverlay item={item} saving={state.saving} onRetry={() => queue.retry(item.id)} onRemove={() => queue.remove(item.id)} />}
                </>
              ) : isHero ? (
                /* HERO SLOT 1 EMPTY STATE WITH FACE-CENTERING GUIDE */
                <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center relative">
                  <div className="w-24 h-32 md:w-28 md:h-36 rounded-[50%] border-2 border-dashed border-[#345348]/40 bg-[#DCE7DC]/20 flex flex-col items-center justify-center p-2 mb-2 group-hover:border-[#345348] group-hover:scale-105 transition-all">
                    <User className="w-8 h-8 text-[#345348]/60 mb-1" />
                    <span className="text-[9px] font-bold text-[#345348] uppercase tracking-wider text-center leading-tight">
                      Center Face
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#14221E] mt-1 leading-tight">{slotConfig.title}</span>
                  <span className="text-[10px] text-[#5A6560] mt-0.5 max-w-[200px] line-clamp-2">{slotConfig.subtitle}</span>
                  <span className="mt-2 text-[9px] font-bold text-[#345348] bg-[#DCE7DC] px-2.5 py-0.5 rounded-full border border-[#345348]/15">
                    Main photo · used for your face check *
                  </span>
                </div>
              ) : (
                /* EMPTY SLOTS 2-6 PLACEHOLDERS */
                <div className="w-full h-full p-3 flex flex-col items-center justify-center text-center">
                  <div className="w-8 h-8 rounded-xl bg-white border border-[#14221E]/10 flex items-center justify-center text-[#5A6560] shadow-minimal-xs group-hover:scale-110 group-hover:text-[#345348] group-hover:border-[#345348]/25 transition">
                    <Upload className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-[#14221E] mt-2 leading-tight">{slotConfig.title}</span>
                  <span className="text-[9px] text-[#858C87] mt-0.5 line-clamp-2 px-1">{slotConfig.subtitle}</span>
                  <span className="mt-1.5 text-[8px] font-mono text-[#858C87] bg-white px-1.5 py-0.5 rounded border border-[#E9EBE6]">
                    Slot #{slotConfig.slot}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 6/6 Bottom Completion Meter */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E9EBE6] shadow-minimal-xs space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#14221E] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#345348]" />
            <span>Profile Readiness Meter</span>
          </span>
          <span
            className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-full transition-all ${
              filledCount === 6 ? 'bg-[#345348] text-white' : 'bg-[#F4F5F1] text-[#345348]'
            }`}
          >
            {filledCount} / 6 Photos Ready
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#F4F5F1] overflow-hidden border border-[#E9EBE6]">
          <div
            className={`h-full transition-all duration-500 rounded-full ${filledCount === 6 ? 'bg-[#345348]' : 'bg-[#345348]/70'}`}
            style={{ width: `${(filledCount / 6) * 100}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#5A6560] pt-0.5">
          <span className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#345348]" />
            <span>Photos are compressed on your device before upload</span>
          </span>
          {filledCount === 6 ? (
            <span className="text-[#345348] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Full Visibility Unlocked</span>
            </span>
          ) : (
            <span className="text-[#858C87]">{6 - filledCount} more needed for discovery</span>
          )}
        </div>
      </div>
    </div>
  );
};

/** Status of one photo in the batch: waiting, uploading, done (saving) or failed. */
const ItemOverlay: React.FC<{ item: QueueItem; saving: boolean; onRetry: () => void; onRemove: () => void }> = ({
  item,
  saving,
  onRetry,
  onRemove,
}) => {
  if (item.status === 'failed') {
    return (
      <div className="absolute inset-0 bg-[#3A1410]/85 flex flex-col items-center justify-center gap-2 p-2.5 text-center text-white z-20">
        <AlertCircle className="w-5 h-5 text-amber-300" aria-hidden="true" />
        <span className="text-[10px] sm:text-[11px] font-semibold leading-snug line-clamp-4">{item.error}</span>
        <div className="flex gap-1.5">
          {item.retryable !== false && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onRetry();
              }}
              className="min-h-[32px] px-2.5 rounded-lg bg-white text-[#14221E] text-[11px] font-bold"
              aria-label={`Retry photo ${item.slot + 1}`}
            >
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onRemove();
            }}
            className="min-h-[32px] px-2.5 rounded-lg bg-white/15 border border-white/40 text-white text-[11px] font-bold"
            aria-label={`Remove failed photo ${item.slot + 1}`}
          >
            Remove
          </button>
        </div>
      </div>
    );
  }
  const view =
    item.status === 'waiting'
      ? { icon: <Clock className="w-5 h-5 text-white/80" />, text: 'Waiting' }
      : item.status === 'uploading'
      ? { icon: <RefreshCw className="w-5 h-5 animate-spin text-[#DCE7DC]" />, text: 'Uploading…' }
      : { icon: <CheckCircle2 className="w-5 h-5 text-[#7BD88F]" />, text: saving ? 'Saving…' : 'Uploaded' };
  return (
    <div
      className={`absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-white z-20 ${
        item.status === 'done' ? 'bg-[#14221E]/35' : 'bg-[#14221E]/65'
      }`}
    >
      {view.icon}
      <span className="text-[11px] font-semibold">{view.text}</span>
    </div>
  );
};

export default PhotoGalleryUploader;
