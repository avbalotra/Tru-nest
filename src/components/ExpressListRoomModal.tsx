import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  X,
  Upload,
  Camera,
  CheckCircle2,
  AlertCircle,
  Video,
  MapPin,
  Calendar,
  Clock,
  ShieldCheck,
  Check,
  RotateCcw,
  Sparkles,
  Lock,
  ChevronRight,
  ArrowRight,
  Home,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { propertyService, type PropertyInsert } from '../services/propertyService';
import { identityService } from '../services/identityService';
import { playTap, playSuccess } from '../utils/soundEngine';
import IdentityVerificationModal from './IdentityVerificationModal';
import DatePicker, { isoDate } from './common/DatePicker';

export interface ExpressListRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const ROOM_PHOTO_SLOTS = [
  { id: 'bedroom', label: 'Primary Bedroom', required: true, hint: 'Bed, wardrobe & natural lighting' },
  { id: 'living', label: 'Living Area / Hall', required: true, hint: 'Shared seating or common space' },
  { id: 'kitchen', label: 'Kitchen & Dining', required: true, hint: 'Stove, counters & cabinets' },
  { id: 'washroom', label: 'Washroom / Toilet', required: true, hint: 'Sanitary fittings & hygiene condition' },
  { id: 'balcony', label: 'Balcony or Exterior', required: true, hint: 'Balcony view or apartment facade' },
  { id: 'amenity1', label: 'Work Desk / Setup', required: false, hint: 'WFH desk or reading area' },
  { id: 'amenity2', label: 'Parking / Entrance', required: false, hint: 'Lobby, lift or dedicated parking' },
  { id: 'amenity3', label: 'Additional Angle', required: false, hint: 'Storage or window vantage' },
];

const PUNE_CORRIDORS = [
  'Baner',
  'Viman Nagar',
  'Kharadi',
  'Hinjawadi',
  'Koregaon Park',
  'Kothrud',
  'Aundh',
  'Wakad',
  'Bavdhan',
  'Magarpatta',
];

const TIME_SLOTS = [
  'Morning (10:00 AM – 12:00 PM)',
  'Afternoon (02:00 PM – 04:00 PM)',
  'Evening (05:00 PM – 07:00 PM)',
];

export const ExpressListRoomModal: React.FC<ExpressListRoomModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user, profile, refreshProfile } = useAuth();

  // Modal Step State: 1 = KYC & Basic Details, 2 = 5-8 Room Photos, 3 = 10s Walkthrough & Inspection Scheduler, 4 = Success Tracker
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // Property Form Inputs
  const [title, setTitle] = useState('');
  const [locality, setLocality] = useState(PUNE_CORRIDORS[0]);
  const [address, setAddress] = useState('');
  const [roomType, setRoomType] = useState<'Private room' | 'Shared room' | 'Entire flat'>('Private room');
  const [rent, setRent] = useState<number>(14000);
  const [deposit, setDeposit] = useState<number>(28000);
  const [furnishing, setFurnishing] = useState<'Furnished' | 'Semi-furnished' | 'Unfurnished'>('Furnished');
  const [availableFrom, setAvailableFrom] = useState('');
  const [description, setDescription] = useState('');

  // 5 to 8 Photos State
  const [roomPhotos, setRoomPhotos] = useState<{ [slotId: string]: { file?: File; url: string; uploading?: boolean } }>({});
  const [photoError, setPhotoError] = useState<string | null>(null);

  // 10s Walkthrough Video State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [walkthroughStream, setWalkthroughStream] = useState<MediaStream | null>(null);
  const [walkthroughBlob, setWalkthroughBlob] = useState<Blob | null>(null);
  const [walkthroughPreviewUrl, setWalkthroughPreviewUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const [walkthroughError, setWalkthroughError] = useState<string | null>(null);

  // Verification & Inspection Scheduling
  const [verificationMode, setVerificationMode] = useState<'video_call' | 'in_person_visit'>('video_call');
  const [inspectionDate, setInspectionDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [inspectionSlot, setInspectionSlot] = useState(TIME_SLOTS[0]);

  // KYC Modal trigger
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Clean up streams on close
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      if (walkthroughPreviewUrl) {
        URL.revokeObjectURL(walkthroughPreviewUrl);
        setWalkthroughPreviewUrl(null);
      }
      setWalkthroughBlob(null);
      setIsRecording(false);
      setCurrentStep(1);
    }
  }, [isOpen]);

  const stopCamera = () => {
    if (walkthroughStream) {
      walkthroughStream.getTracks().forEach(t => t.stop());
      setWalkthroughStream(null);
    }
  };

  // 10-sec Walkthrough Camera Handlers
  const startWalkthroughCamera = async () => {
    setWalkthroughError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setWalkthroughStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      setWalkthroughError('Camera permission denied. Please enable camera access to record the walkthrough.');
    }
  };

  const startWalkthroughRecording = () => {
    if (!walkthroughStream) return;
    playTap();
    setIsRecording(true);
    setCountdown(10);

    const chunks: BlobPart[] = [];
    let mimeType = 'video/webm;codecs=vp8,opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : '';
    }

    const recorder = new MediaRecorder(walkthroughStream, mimeType ? { mimeType } : undefined);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      setWalkthroughBlob(blob);
      const url = URL.createObjectURL(blob);
      setWalkthroughPreviewUrl(url);
      setIsRecording(false);
      stopCamera();
      playSuccess();
    };

    recorder.start(100);

    let timeLeft = 10;
    const timer = setInterval(() => {
      timeLeft -= 1;
      setCountdown(timeLeft);
      if (timeLeft <= 0) {
        clearInterval(timer);
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }
    }, 1000);
  };

  const handleRetakeWalkthrough = () => {
    playTap();
    if (walkthroughPreviewUrl) {
      URL.revokeObjectURL(walkthroughPreviewUrl);
      setWalkthroughPreviewUrl(null);
    }
    setWalkthroughBlob(null);
    startWalkthroughCamera();
  };

  // Upload room photo to 'property-photos'
  const handleRoomPhotoUpload = async (slotId: string, file: File | undefined) => {
    if (!file || !user) return;
    playTap();

    if (file.size > 15 * 1024 * 1024) {
      setPhotoError('Image exceeds 15MB limit. Please choose a smaller photo.');
      return;
    }

    setPhotoError(null);
    setRoomPhotos(prev => ({
      ...prev,
      [slotId]: { ...prev[slotId], uploading: true },
    }));

    try {
      const publicUrl = await propertyService.uploadPropertyImage(user.id, file);
      if (publicUrl) {
        setRoomPhotos(prev => ({
          ...prev,
          [slotId]: { file, url: publicUrl, uploading: false },
        }));
        playSuccess();
      } else {
        setPhotoError(`Failed to upload photo for ${slotId}. Please retry.`);
        setRoomPhotos(prev => {
          const next = { ...prev };
          delete next[slotId];
          return next;
        });
      }
    } catch (err: any) {
      setPhotoError(err.message || 'Error uploading photo.');
    }
  };

  const removeRoomPhoto = (slotId: string) => {
    playTap();
    setRoomPhotos(prev => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  const uploadedPhotoCount = Object.values(roomPhotos).filter(p => Boolean(p.url)).length;
  const hasUploadedRequiredPhotos = ROOM_PHOTO_SLOTS.filter(s => s.required).every(s => Boolean(roomPhotos[s.id]?.url));

  // Submit Listing Flow
  const handleSubmitListing = async () => {
    if (!user) return;
    playTap();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // 1. Upload Walkthrough Video if recorded
      let walkthroughPath: string | null = null;
      if (walkthroughBlob) {
        walkthroughPath = await propertyService.uploadWalkthroughVideo(user.id, walkthroughBlob);
      }

      // 2. Extract photos
      const validPhotoUrls = Object.values(roomPhotos)
        .map(p => p.url)
        .filter(url => url && !url.includes('unsplash.com')); // Strict zero-fake guard: reject external placeholder URLs

      if (validPhotoUrls.length < 5) {
        throw new Error('Minimum 5 real property photographs from property-photos bucket are required.');
      }

      const slotSchedule = `${inspectionDate} · ${inspectionSlot}`;

      const payload: PropertyInsert = {
        owner_id: user.id,
        title: title.trim(),
        locality,
        city: 'Pune',
        room_type: roomType,
        rent: Number(rent),
        deposit: Number(deposit),
        furnishing,
        available_from: availableFrom || 'Immediate',
        description: address.trim()
          ? `${description.trim() ? description.trim() + ' · ' : ''}Address: ${address.trim()}`
          : description.trim() || `Verified authentic home in ${locality}, Pune.`,
        images: validPhotoUrls,
        home_photo_urls: validPhotoUrls,
        amenities: ['High-speed Wi-Fi', 'Power Backup', 'Covered Parking', 'Washing Machine'],
        house_rules: ['No unannounced late-night guests', 'Keep common spaces tidy'],
        is_available: true,
        space_verified: false,
        verification_mode: verificationMode,
        inspection_slot: slotSchedule,
        listing_verification_status: 'pending_inspection',
        space_verification_status: 'pending',
        walkthrough_video_path: walkthroughPath,
      };

      const created = await propertyService.createProperty(payload);
      if (!created) {
        throw new Error('Failed to create property listing in database.');
      }

      playSuccess();
      setCurrentStep(4);
      onSuccess?.();
    } catch (err: any) {
      console.error('Error creating property listing:', err);
      setSubmitError(err.message || 'Failed to submit property listing.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const has6Photos = Boolean(profile?.photos && profile.photos.filter(Boolean).length >= 6);
  const isIdentityVerified = Boolean(
    profile?.identity_verified || profile?.identity_verification_status === 'verified'
  );
  const isOwnerKycComplete = isIdentityVerified && has6Photos;

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-md animate-fade-in">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="w-full max-w-2xl bg-[#F8F7F3] rounded-3xl shadow-2xl border border-white/20 flex flex-col overflow-hidden text-[#14221E] max-h-[92vh] pb-[env(safe-area-inset-bottom)]"
        >
          {/* Header */}
          <div className="px-6 py-4 bg-white border-b border-[#E9EBE6] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#345348] text-white flex items-center justify-center shadow-sm">
                <Building2 className="w-5 h-5 text-[#DCE7DC]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#14221E] font-display">
                  List Your Property in Pune
                </h3>
                <p className="text-[11px] text-[#5A6560]">
                  Zero-Fake Marketplace: Real Photos + Live Video Inspection Gate
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#F8F7F3] hover:bg-[#E9EBE6] text-[#5A6560] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stepper Progress Bar */}
          <div className="grid grid-cols-3 border-b border-[#E9EBE6] bg-[#F8F7F3] text-xs">
            <button
              type="button"
              onClick={() => currentStep > 1 && setCurrentStep(1)}
              className={`py-2.5 px-3 font-bold flex items-center justify-center gap-1.5 transition ${
                currentStep === 1
                  ? 'bg-white text-[#345348] border-b-2 border-[#345348]'
                  : 'text-[#858C87]'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#345348]/10 text-[10px] flex items-center justify-center font-mono">1</span>
              <span>Details &amp; KYC</span>
            </button>

            <button
              type="button"
              onClick={() => currentStep > 2 && setCurrentStep(2)}
              className={`py-2.5 px-3 font-bold flex items-center justify-center gap-1.5 transition ${
                currentStep === 2
                  ? 'bg-white text-[#345348] border-b-2 border-[#345348]'
                  : 'text-[#858C87]'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#345348]/10 text-[10px] flex items-center justify-center font-mono">2</span>
              <span>Home Photos ({uploadedPhotoCount}/8)</span>
            </button>

            <button
              type="button"
              onClick={() => currentStep > 3 && setCurrentStep(3)}
              className={`py-2.5 px-3 font-bold flex items-center justify-center gap-1.5 transition ${
                currentStep >= 3
                  ? 'bg-white text-[#345348] border-b-2 border-[#345348]'
                  : 'text-[#858C87]'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#345348]/10 text-[10px] flex items-center justify-center font-mono">3</span>
              <span>Inspection Gate</span>
            </button>
          </div>

          {/* Content Body */}
          <div className="p-6 overflow-y-auto space-y-5">
            {/* ======================================================== */}
            {/* STEP 1: PROPERTY BASICS & OWNER KYC CHECK                 */}
            {/* ======================================================== */}
            {currentStep === 1 && (
              <div className="space-y-4">
                {/* Owner KYC Banner */}
                {!isOwnerKycComplete ? (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-minimal-xs">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-amber-900">
                          Mandatory Homeowner Identity Verification
                        </h4>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          {!isIdentityVerified
                            ? 'To protect tenants from unverified brokers, every host must complete a live selfie & Masked Aadhaar check before their listing goes live.'
                            : 'Host profile requires 6 verified gallery photos in your Profile before publishing listings publicly.'}
                        </p>
                      </div>
                    </div>
                    {!isIdentityVerified ? (
                      <button
                        type="button"
                        onClick={() => setIsKycModalOpen(true)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#345348] hover:bg-[#253D35] text-white text-xs font-bold shrink-0 transition"
                      >
                        Verify Identity →
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-2.5 py-1 rounded-full shrink-0">
                        Add 6 Photos in Profile
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-[#DCE7DC]/70 border border-[#345348]/25 flex items-center justify-between text-xs text-[#243B35]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#345348]" />
                      <span className="font-bold">Homeowner Identity Verified (6 Photos + Masked Aadhaar &amp; Liveness)</span>
                    </div>
                    <span className="text-[10px] bg-[#345348] text-white px-2.5 py-0.5 rounded-full font-bold">
                      Verified Host ✓
                    </span>
                  </div>
                )}

                {/* Property Basics */}
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-[#14221E] block mb-1">
                      Listing Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sunny Master Bed in 3BHK Gated Society, Balewadi High Street"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Pune Locality *
                      </label>
                      <select
                        value={locality}
                        onChange={e => setLocality(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none"
                      >
                        {PUNE_CORRIDORS.map(loc => (
                          <option key={loc} value={loc}>{loc}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Room Configuration *
                      </label>
                      <select
                        value={roomType}
                        onChange={e => setRoomType(e.target.value as any)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none"
                      >
                        <option value="Private room">Private Room in Flat</option>
                        <option value="Shared room">Shared Room (2 Sharing)</option>
                        <option value="Entire flat">Entire Flat / Apartment</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Monthly Rent (₹) *
                      </label>
                      <input
                        type="number"
                        min={3000}
                        step={500}
                        value={rent}
                        onChange={e => setRent(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Security Deposit (₹) *
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={deposit}
                        onChange={e => setDeposit(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Furnishing Level *
                      </label>
                      <select
                        value={furnishing}
                        onChange={e => setFurnishing(e.target.value as any)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none"
                      >
                        <option value="Furnished">Fully Furnished</option>
                        <option value="Semi-furnished">Semi-Furnished</option>
                        <option value="Unfurnished">Unfurnished</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#14221E] block mb-1">
                      Full Society Address *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Flat 604, Tower B, Nyati Windchimes, Undri / Baner"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#14221E] block mb-1">
                      Room Description &amp; Flatmate Rhythm
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Mention sunlight, balcony view, cooking arrangements and society amenities..."
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none resize-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (!title.trim()) {
                        alert('Please enter a listing title.');
                        return;
                      }
                      playTap();
                      setCurrentStep(2);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#345348] hover:bg-[#253D35] text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                  >
                    <span>Proceed to Home Photos</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* STEP 2: 5 TO 8 MANDATORY REAL HOME PHOTOS                 */}
            {/* ======================================================== */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#14221E]">
                      Upload Real Room Photographs (Minimum 5 Required)
                    </h4>
                    <p className="text-[11px] text-[#5A6560]">
                      Slots 1–5 are mandatory. Stock / dummy photos are rejected by the Pune field team.
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    uploadedPhotoCount >= 5 ? 'bg-[#DCE7DC] text-[#345348]' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {uploadedPhotoCount} / 8 Photos
                  </span>
                </div>

                {photoError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{photoError}</span>
                  </div>
                )}

                {/* 8-Slot Photo Bento Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ROOM_PHOTO_SLOTS.map((slot, idx) => {
                    const uploaded = roomPhotos[slot.id];
                    return (
                      <div
                        key={slot.id}
                        className={`relative rounded-2xl border aspect-[4/3] overflow-hidden flex flex-col justify-between p-2.5 transition ${
                          uploaded?.url
                            ? 'border-[#345348] bg-black text-white'
                            : slot.required
                            ? 'border-dashed border-[#345348]/40 bg-white hover:border-[#345348]'
                            : 'border-dashed border-[#14221E]/15 bg-[#F8F7F3] hover:bg-white'
                        }`}
                      >
                        {uploaded?.url ? (
                          <>
                            <img
                              src={uploaded.url}
                              alt={slot.label}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                            <div className="relative z-10 flex items-center justify-between">
                              <span className="text-[9px] font-bold bg-[#345348] text-white px-1.5 py-0.5 rounded">
                                #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeRoomPhoto(slot.id)}
                                className="w-5 h-5 rounded-full bg-black/60 hover:bg-red-600 text-white flex items-center justify-center transition"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="relative z-10">
                              <p className="text-[10px] font-bold text-white truncate">{slot.label}</p>
                              <p className="text-[8px] text-[#DCE7DC]">{slot.hint}</p>
                            </div>
                          </>
                        ) : (
                          <label className="w-full h-full flex flex-col items-center justify-center text-center cursor-pointer space-y-1">
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              disabled={uploaded?.uploading}
                              onChange={e => handleRoomPhotoUpload(slot.id, e.target.files?.[0])}
                            />
                            <div className="w-7 h-7 rounded-lg bg-[#345348]/10 text-[#345348] flex items-center justify-center">
                              {uploaded?.uploading ? (
                                <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <span className="text-[10px] font-bold text-[#14221E]">
                              {slot.label} {slot.required && <span className="text-red-500">*</span>}
                            </span>
                            <span className="text-[8px] text-[#858C87] line-clamp-1">
                              {slot.hint}
                            </span>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setCurrentStep(1);
                    }}
                    className="px-4 py-2 rounded-xl bg-white border border-[#E9EBE6] text-xs font-bold text-[#5A6560]"
                  >
                    Back to Details
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!hasUploadedRequiredPhotos) {
                        setPhotoError('Please upload all 5 required room photographs (Bedroom, Living, Kitchen, Washroom, Balcony) before proceeding.');
                        return;
                      }
                      playTap();
                      setCurrentStep(3);
                    }}
                    disabled={!hasUploadedRequiredPhotos}
                    className="px-6 py-2.5 rounded-xl bg-[#345348] hover:bg-[#253D35] text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm disabled:opacity-50"
                  >
                    <span>Proceed to Walkthrough &amp; Inspection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* STEP 3: 10-SEC WALKTHROUGH & VIDEO CALL / FIELD VISIT     */}
            {/* ======================================================== */}
            {currentStep === 3 && (
              <div className="space-y-4">
                {/* 10-Second Live Walkthrough Capture */}
                <div className="p-4 rounded-2xl bg-white border border-[#E9EBE6] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#345348]" />
                      <h4 className="text-xs font-bold text-[#14221E]">
                        10-Second Camera Walkthrough (Live Room Scan)
                      </h4>
                    </div>
                    {walkthroughBlob && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348]">
                        Walkthrough Recorded
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#5A6560] leading-relaxed">
                    Point your camera around the master bedroom and window view. Gallery uploads are disabled to guarantee zero fake stock videos.
                  </p>

                  <div className="relative rounded-2xl overflow-hidden aspect-video bg-black flex items-center justify-center border border-white/20">
                    {walkthroughPreviewUrl ? (
                      <video
                        src={walkthroughPreviewUrl}
                        controls
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <>
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                        {!walkthroughStream && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-black/60 text-white space-y-2">
                            <Camera className="w-8 h-8 text-[#DCE7DC]" />
                            <span className="text-xs font-medium">Camera preview inactive</span>
                            <button
                              type="button"
                              onClick={startWalkthroughCamera}
                              className="px-4 py-1.5 rounded-full bg-[#345348] text-white text-xs font-bold hover:bg-[#253D35]"
                            >
                              Open Live Camera
                            </button>
                          </div>
                        )}
                        {isRecording && (
                          <div className="absolute top-3 right-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full flex items-center gap-2 border border-red-500/40 shadow-lg">
                            <div className="relative w-6 h-6 flex items-center justify-center">
                              <svg className="w-6 h-6 transform -rotate-90">
                                <circle
                                  cx="12"
                                  cy="12"
                                  r="9"
                                  stroke="#450a0a"
                                  strokeWidth="2.5"
                                  fill="none"
                                />
                                <circle
                                  cx="12"
                                  cy="12"
                                  r="9"
                                  stroke="#ef4444"
                                  strokeWidth="2.5"
                                  fill="none"
                                  strokeDasharray={2 * Math.PI * 9}
                                  strokeDashoffset={2 * Math.PI * 9 * (1 - countdown / 10)}
                                  strokeLinecap="round"
                                  className="transition-all duration-300"
                                />
                              </svg>
                              <span className="absolute text-[9px] font-mono font-bold text-white">
                                {countdown}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono font-bold text-red-400 uppercase tracking-wider">
                              Recording 10s
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {walkthroughError && (
                    <div className="p-2.5 rounded-xl bg-red-50 text-red-800 text-xs">
                      {walkthroughError}
                    </div>
                  )}

                  {/* Walkthrough Action Controls */}
                  <div className="flex items-center justify-between pt-1">
                    {walkthroughPreviewUrl ? (
                      <button
                        type="button"
                        onClick={handleRetakeWalkthrough}
                        className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E9EBE6] text-xs font-bold text-[#5A6560] hover:bg-[#F8F7F3] flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retake 10s Video</span>
                      </button>
                    ) : walkthroughStream ? (
                      <button
                        type="button"
                        disabled={isRecording}
                        onClick={startWalkthroughRecording}
                        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <span className="w-2 h-2 rounded-full bg-white" />
                        <span>{isRecording ? `Recording... (${countdown}s left)` : 'Record 10-Second Live Scan'}</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Verification Mode & Inspection Scheduler */}
                <div className="p-4 rounded-2xl bg-white border border-[#E9EBE6] space-y-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#345348]" />
                    <h4 className="text-xs font-bold text-[#14221E]">
                      Select Tru-Nest Trust Inspection Mode *
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setVerificationMode('video_call');
                      }}
                      className={`p-3.5 rounded-2xl text-left border transition ${
                        verificationMode === 'video_call'
                          ? 'bg-[#345348] text-white border-[#345348]'
                          : 'bg-white border-[#E9EBE6] text-[#5A6560] hover:border-[#345348]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-xs mb-1">
                        <Video className="w-4 h-4" />
                        <span>Live 5-Min Video Call</span>
                      </div>
                      <p className={`text-[10px] leading-relaxed ${verificationMode === 'video_call' ? 'text-[#DCE7DC]' : 'text-[#858C87]'}`}>
                        Tru-Nest team joins a 5-min Google Meet / WhatsApp call to inspect room fixtures and approve your listing immediately.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setVerificationMode('in_person_visit');
                      }}
                      className={`p-3.5 rounded-2xl text-left border transition ${
                        verificationMode === 'in_person_visit'
                          ? 'bg-[#345348] text-white border-[#345348]'
                          : 'bg-white border-[#E9EBE6] text-[#5A6560] hover:border-[#345348]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-xs mb-1">
                        <MapPin className="w-4 h-4" />
                        <span>Pune Field Team Visit</span>
                      </div>
                      <p className={`text-[10px] leading-relaxed ${verificationMode === 'in_person_visit' ? 'text-[#DCE7DC]' : 'text-[#858C87]'}`}>
                        Available across Baner, Viman Nagar, Kharadi, Hinjawadi &amp; KP. Our physical agent verifies your property on-site.
                      </p>
                    </button>
                  </div>

                  {/* Slot Date & Time */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Preferred Inspection Date
                      </label>
                      <DatePicker
                        size="sm"
                        value={inspectionDate}
                        onChange={setInspectionDate}
                        placeholder="Pick a date"
                        min={isoDate()}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#14221E] block mb-1">
                        Preferred Time Window
                      </label>
                      <select
                        value={inspectionSlot}
                        onChange={e => setInspectionSlot(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#F8F7F3] border border-[#E9EBE6] text-xs font-medium focus:border-[#345348] focus:outline-none"
                      >
                        {TIME_SLOTS.map(slot => (
                          <option key={slot} value={slot}>{slot}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setCurrentStep(2);
                    }}
                    className="px-4 py-2 rounded-xl bg-white border border-[#E9EBE6] text-xs font-bold text-[#5A6560]"
                  >
                    Back to Photos
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmitListing}
                    disabled={isSubmitting || !walkthroughBlob}
                    className="px-7 py-3 rounded-full bg-[#345348] hover:bg-[#253D35] text-white text-xs font-bold flex items-center gap-2 transition shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                        <span>Submitting to Inspection Queue...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />
                        <span>Submit for Inspection &amp; Approval</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* STEP 4: SUCCESS STATUS TRACKER CARD                       */}
            {/* ======================================================== */}
            {currentStep === 4 && (
              <div className="py-6 px-4 text-center space-y-6">
                <div className="w-14 h-14 rounded-2xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-8 h-8 text-[#345348]" />
                </div>

                <div>
                  <h3 className="text-xl font-serif text-[#243B35]">
                    Listing Submitted to Tru-Nest Verification Queue!
                  </h3>
                  <p className="text-xs text-[#5A6560] mt-1 max-w-md mx-auto">
                    Your {roomType} in {locality} is locked with zero-brokerage protection. It will be published live once inspection is completed.
                  </p>
                </div>

                {/* 4-Step Status Tracker */}
                <div className="max-w-md mx-auto p-4 rounded-2xl bg-white border border-[#E9EBE6] text-left space-y-3 shadow-minimal-xs">
                  <div className="text-xs font-bold text-[#14221E] uppercase tracking-wider">
                    Listing Activation Pipeline
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2.5 text-xs text-[#345348] font-bold">
                      <div className="w-5 h-5 rounded-full bg-[#345348] text-white flex items-center justify-center text-[10px]">✓</div>
                      <span>Listing Received &amp; Room Photos Saved</span>
                    </div>

                    <div className="flex items-center gap-2.5 text-xs text-[#345348] font-bold">
                      <div className="w-5 h-5 rounded-full bg-[#345348] text-white flex items-center justify-center text-[10px]">✓</div>
                      <span>Host KYC Check (Masked Aadhaar + Liveness)</span>
                    </div>

                    <div className="flex items-center gap-2.5 text-xs text-amber-800 font-bold">
                      <div className="w-5 h-5 rounded-full bg-amber-400 text-white flex items-center justify-center text-[10px]">3</div>
                      <span>{verificationMode === 'video_call' ? 'Live 5-Min Video Call' : 'Pune Field Team Visit'} ({inspectionDate})</span>
                    </div>

                    <div className="flex items-center gap-2.5 text-xs text-[#858C87]">
                      <div className="w-5 h-5 rounded-full bg-[#E9EBE6] text-[#858C87] flex items-center justify-center text-[10px]">4</div>
                      <span>Goes Live Publicly on Discover &amp; Explore</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-8 py-3 rounded-full bg-[#345348] text-white text-xs font-bold hover:bg-[#253D35] transition shadow-md"
                >
                  Return to Marketplace
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* KYC Verification Modal */}
      {user && (
        <IdentityVerificationModal
          isOpen={isKycModalOpen}
          onClose={() => setIsKycModalOpen(false)}
          userId={user.id}
          onVerificationSubmitted={() => refreshProfile()}
        />
      )}
    </>
  );
};

export default ExpressListRoomModal;
