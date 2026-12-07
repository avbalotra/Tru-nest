import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  Home,
  Check,
  ShieldCheck,
  Calendar,
  Clock,
  Users,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  PlusCircle,
  MapPin,
  Building,
  Upload,
  Video,
  Play,
  Square,
  RefreshCw,
  Camera,
} from 'lucide-react';
import {
  propertyService,
  type PropertyWithHost,
  type PropertyFilterParams,
  type ViewingRequestWithDetails,
  type PropertyInsert,
} from '../services/propertyService';
import ExpressListRoomModal from '../components/ExpressListRoomModal';
import PropertyCard from '../components/property/PropertyCard';
import IdentityVerificationModal from '../components/IdentityVerificationModal';
import TrustBadgeStrip from '../components/TrustBadgeStrip';
import { triggerInAppPillToast } from '../components/NotificationCenter';
import { useAuth } from '../context/AuthContext';
import { playNotificationChime, playBookmark, playSuccess, playTap } from '../utils/soundEngine';
import { supabase } from '../lib/supabase';
import { invalidateCache } from '../utils/queryCache';
import { MICRO_CORRIDORS } from '../data/corridors';
import DatePicker, { isoDate } from '../components/common/DatePicker';

const CATEGORIES = [
  'All Homes',
  'Private Room',
  'Entire Flat',
  'Shared Room',
  'Verified Host',
  'Furnished',
];

export { MICRO_CORRIDORS, type MicroCorridor } from '../data/corridors';

const PUNE_LOCALITIES = [
  'All Localities',
  'Baner',
  'Koregaon Park',
  'Viman Nagar',
  'Kharadi',
  'Kothrud',
  'Wakad',
  'Hinjawadi',
  'Aundh',
  'Kalyani Nagar',
];

export const ExplorePage: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Homes');
  const [selectedLocality, setSelectedLocality] = useState('All Localities');
  const [selectedCorridor, setSelectedCorridor] = useState<string>('all');
  const [onlyVerifiedSpaces, setOnlyVerifiedSpaces] = useState<boolean>(false);
  const [maxRent, setMaxRent] = useState<number>(50000);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Data State
  const [properties, setProperties] = useState<PropertyWithHost[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Live real-time property listing counts per Pune micro-corridor
  const corridorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    MICRO_CORRIDORS.forEach(corridor => {
      if (corridor.id === 'all') {
        counts[corridor.id] = properties.length;
      } else {
        counts[corridor.id] = properties.filter(prop =>
          corridor.localities.some(loc =>
            prop.locality?.toLowerCase().includes(loc.toLowerCase())
          )
        ).length;
      }
    });
    return counts;
  }, [properties]);

  // Detailed Modal State (Listing Inspector)
  const [inspectingProperty, setInspectingProperty] = useState<PropertyWithHost | null>(null);
  const [inspectPhotoIdx, setInspectPhotoIdx] = useState(0);
  const [inspectorWalkthroughUrl, setInspectorWalkthroughUrl] = useState<string | null>(null);
  const [loadingInspectorWalkthrough, setLoadingInspectorWalkthrough] = useState(false);

  // Viewing Schedule State inside Inspector
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [viewingDate, setViewingDate] = useState('2026-12-01');
  const [viewingTimeSlot, setViewingTimeSlot] = useState('Evening (6:00 PM – 8:00 PM)');

  // Host Action Modals: Create Listing & My Viewings
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [viewingsModalOpen, setViewingsModalOpen] = useState(false);
  const [viewingsData, setViewingsData] = useState<{
    incoming: ViewingRequestWithDetails[];
    outgoing: ViewingRequestWithDetails[];
  }>({ incoming: [], outgoing: [] });
  const [loadingViewings, setLoadingViewings] = useState(false);

  // Create Listing Form State
  const [newTitle, setNewTitle] = useState('');
  const [newLocality, setNewLocality] = useState('Baner');
  const [newRoomType, setNewRoomType] = useState<'Private room' | 'Shared room' | 'Entire flat'>('Private room');
  const [newRent, setNewRent] = useState(20000);
  const [newDeposit, setNewDeposit] = useState(40000);
  const [newFurnishing, setNewFurnishing] = useState<'Furnished' | 'Semi-furnished' | 'Unfurnished'>('Furnished');
  const [newAvailableFrom, setNewAvailableFrom] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [selectedPhotoFiles, setSelectedPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [submittingProperty, setSubmittingProperty] = useState(false);

  // 10-Second Live Walkthrough Capture State (MediaRecorder, strictly no file upload)
  const [walkthroughBlob, setWalkthroughBlob] = useState<Blob | null>(null);
  const [walkthroughPreviewUrl, setWalkthroughPreviewUrl] = useState<string | null>(null);
  const [isRecordingWalkthrough, setIsRecordingWalkthrough] = useState(false);
  const [walkthroughCountdown, setWalkthroughCountdown] = useState(10);
  const [walkthroughCameraError, setWalkthroughCameraError] = useState<string | null>(null);
  const liveWalkthroughVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files).slice(0, 5);
    setSelectedPhotoFiles(files);
    const previews = files.map(f => URL.createObjectURL(f));
    setPhotoPreviews(previews);
  };

  // Load properties from live Supabase database
  const loadProperties = useCallback(async () => {
    setLoading(true);
    try {
      const isAllLoc = selectedLocality === 'All Localities' || selectedLocality === 'All Pune Areas';
      const params: PropertyFilterParams = {
        city: 'Pune',
        maxRent: maxRent < 50000 ? maxRent : undefined,
        locality: isAllLoc ? undefined : selectedLocality,
        pageSize: 40,
      };

      const data = await propertyService.getProperties(params);
      setProperties(data);
    } catch (err) {
      console.error('Error fetching properties:', err);
      setProperties([]);
    } finally {
      setLoading(false);
    }
  }, [selectedLocality, maxRent]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  // Load saved property IDs for user
  useEffect(() => {
    if (user?.id) {
      propertyService.getSavedPropertyIds(user.id).then(ids => setSavedIds(ids));
    }
  }, [user?.id]);

  // Handle URL deep-link to inspect property (?property=:id) or action=create-listing / list-room
  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'create-listing' || action === 'list-room') {
      if (!user) {
        navigate('/login?redirect=' + encodeURIComponent('/explore?action=list-room'), { replace: true });
      } else {
        setCreateModalOpen(true);
      }
    }

    const corridorParam = searchParams.get('corridor');
    if (corridorParam) {
      const match = MICRO_CORRIDORS.find(c => c.id === corridorParam || c.label === corridorParam);
      if (match) setSelectedCorridor(match.id);
    }

    const propId = searchParams.get('property');
    if (propId && properties.length > 0) {
      const target = properties.find(p => p.id === propId);
      if (target) {
        setInspectingProperty(target);
        setInspectPhotoIdx(0);
      }
    }
  }, [searchParams, properties, user, navigate]);

  // Clean up media recorder stream and timer on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, []);

  // Fetch signed URL for walkthrough video whenever inspecting property changes
  useEffect(() => {
    if (!inspectingProperty?.walkthrough_video_path) {
      setInspectorWalkthroughUrl(null);
      return;
    }

    let isMounted = true;
    setLoadingInspectorWalkthrough(true);
    propertyService
      .getWalkthroughSignedUrl(inspectingProperty.walkthrough_video_path, 300)
      .then(url => {
        if (isMounted) {
          setInspectorWalkthroughUrl(url);
          setLoadingInspectorWalkthrough(false);
        }
      })
      .catch(err => {
        console.error('Error fetching walkthrough signed url:', err);
        if (isMounted) setLoadingInspectorWalkthrough(false);
      });

    return () => {
      isMounted = false;
    };
  }, [inspectingProperty]);

  // Live in-browser 10-second walkthrough recorder functions (strictly no file upload)
  const startWalkthroughRecording = async () => {
    setWalkthroughCameraError(null);
    setWalkthroughCountdown(10);

    try {
      // Prefer environment (back) camera if on mobile, fallback gracefully
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: true,
      });

      streamRef.current = stream;
      if (liveWalkthroughVideoRef.current) {
        liveWalkthroughVideoRef.current.srcObject = stream;
        liveWalkthroughVideoRef.current.play().catch(console.error);
      }

      // Check supported mime types
      let mimeType = 'video/webm;codecs=vp9,opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm;codecs=vp8,opus';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'video/webm';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = '';
          }
        }
      }

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const fullBlob = new Blob(chunks, { type: mimeType || 'video/webm' });
        setWalkthroughBlob(fullBlob);
        const previewUrl = URL.createObjectURL(fullBlob);
        setWalkthroughPreviewUrl(previewUrl);
        setIsRecordingWalkthrough(false);

        // Turn off camera tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t: MediaStreamTrack) => t.stop());
          streamRef.current = null;
        }
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingWalkthrough(true);

      // 10-Second Auto-stop Countdown
      let remaining = 10;
      countdownIntervalRef.current = setInterval(() => {
        remaining -= 1;
        setWalkthroughCountdown(remaining);
        if (remaining <= 0) {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
          if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
        }
      }, 1000);
    } catch (err: any) {
      console.error('Camera access error:', err);
      setWalkthroughCameraError(
        err.message || 'Camera permission denied or camera not available. Please allow camera access.'
      );
      setIsRecordingWalkthrough(false);
    }
  };

  const stopWalkthroughRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const retakeWalkthrough = () => {
    if (walkthroughPreviewUrl) {
      URL.revokeObjectURL(walkthroughPreviewUrl);
    }
    setWalkthroughBlob(null);
    setWalkthroughPreviewUrl(null);
    setWalkthroughCountdown(10);
    setWalkthroughCameraError(null);
  };

  // Filter properties based on search capsule, micro-corridors, verified toggle, and category pill bar
  const filteredProperties = properties.filter(prop => {
    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        prop.title.toLowerCase().includes(q) ||
        prop.locality.toLowerCase().includes(q) ||
        prop.room_type.toLowerCase().includes(q) ||
        (prop.profiles?.name && prop.profiles.name.toLowerCase().includes(q));
      if (!match) return false;
    }

    // 2. Micro-Corridor Filter
    if (selectedCorridor !== 'all') {
      const corridor = MICRO_CORRIDORS.find(c => c.id === selectedCorridor);
      if (corridor && corridor.localities.length > 0) {
        const matchesCorridor = corridor.localities.some(loc =>
          prop.locality.toLowerCase().includes(loc.toLowerCase())
        );
        if (!matchesCorridor) return false;
      }
    }

    // 3. Zero-Fake Marketplace Gate: Unverified listings visible only to owner with Pending badge
    const isVerifiedListing = prop.space_verified === true || prop.listing_verification_status === 'verified_live' || prop.space_verification_status === 'verified';
    const isOwner = user?.id && prop.owner_id === user.id;
    if (!isVerifiedListing && !isOwner) {
      return false;
    }

    // 4. Verified Space Only Filter (Sage Badge)
    if (onlyVerifiedSpaces) {
      if (!isVerifiedListing) return false;
    }

    // 4. Category Filter
    if (selectedCategory === 'Private Room' && prop.room_type !== 'Private room') {
      return false;
    }
    if (selectedCategory === 'Entire Flat' && prop.room_type !== 'Entire flat') {
      return false;
    }
    if (selectedCategory === 'Shared Room' && prop.room_type !== 'Shared room') {
      return false;
    }
    if (selectedCategory === 'Verified Host') {
      const isVerified = prop.is_verified || prop.profiles?.is_verified;
      if (!isVerified) return false;
    }
    if (selectedCategory === 'Furnished') {
      if (!prop.furnishing?.toLowerCase().includes('furnished')) return false;
    }

    return true;
  });

  const toggleSave = async (id: string, title: string) => {
    const isSaved = savedIds.includes(id);
    playBookmark(!isSaved);
    setSavedIds(prev => (isSaved ? prev.filter(item => item !== id) : [...prev, id]));
    setToastMessage(isSaved ? `Removed from shortlist` : `Saved ${title} to shortlist`);
    setTimeout(() => setToastMessage(null), 2000);

    if (user?.id) {
      try {
        await propertyService.toggleSavedProperty(user.id, id);
      } catch (err) {
        console.error('Error toggling saved property:', err);
      }
    }
  };

  const handleOpenInspect = (prop: PropertyWithHost) => {
    setInspectingProperty(prop);
    setInspectPhotoIdx(0);
    setIsScheduleOpen(false);
  };

  const handleConfirmViewing = async () => {
    if (!inspectingProperty) return;

    if (!user) {
      setToastMessage('Please sign in to schedule a resident host viewing.');
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    try {
      const timeMap: Record<string, string> = {
        'Morning (10:00 AM – 12:00 PM)': '10:00:00',
        'Afternoon (2:00 PM – 4:00 PM)': '14:00:00',
        'Evening (6:00 PM – 8:00 PM)': '18:00:00',
      };
      const proposedTime = timeMap[viewingTimeSlot] || '18:00:00';

      const res = await propertyService.submitViewingRequest({
        property_id: inspectingProperty.id,
        requester_id: user.id,
        host_id: inspectingProperty.owner_id,
        proposed_date: viewingDate,
        proposed_time: proposedTime,
        note: null,
        status: 'pending',
      });

      if (!res.success) {
        setToastMessage(res.error || 'Could not submit viewing request.');
        setTimeout(() => setToastMessage(null), 3500);
        return;
      }

      playSuccess();
      setIsScheduleOpen(false);
      setToastMessage(`Viewing scheduled for ${inspectingProperty.title}! The resident host will confirm shortly.`);
      triggerInAppPillToast({
        id: `viewing-${inspectingProperty.id}-${Date.now()}`,
        user_id: user.id,
        type: 'viewing',
        title: 'Viewing Scheduled',
        body: `Requested viewing for ${inspectingProperty.title} on ${viewingDate}.`,
        link: '/explore',
        is_read: false,
        created_at: new Date().toISOString(),
      });
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err: any) {
      console.error('Error submitting viewing request:', err);
      setToastMessage(err.message || 'Could not submit viewing request. Please try again.');
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const handleOpenViewings = async () => {
    if (!user) {
      setToastMessage('Please sign in to view your scheduled visits.');
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    setViewingsModalOpen(true);
    setLoadingViewings(true);
    try {
      const data = await propertyService.getViewingRequests(user.id);
      setViewingsData(data);
    } catch (err) {
      console.error('Error fetching viewings:', err);
    } finally {
      setLoadingViewings(false);
    }
  };

  const handleUpdateViewingStatus = async (
    requestId: string,
    status: 'confirmed' | 'declined' | 'cancelled'
  ) => {
    try {
      const ok = await propertyService.updateViewingRequestStatus(requestId, status);
      if (ok) {
        setToastMessage(`Viewing request marked as ${status}.`);
        if (user) {
          const fresh = await propertyService.getViewingRequests(user.id);
          setViewingsData(fresh);
        }
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setToastMessage('Please sign in to list a space.');
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    if (!newTitle.trim()) {
      setToastMessage('Please enter a listing title.');
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    setSubmittingProperty(true);
    try {
      let uploadedUrls: string[] = [];
      if (selectedPhotoFiles.length > 0) {
        setUploadingPhotos(true);
        for (const file of selectedPhotoFiles) {
          try {
            const url = await propertyService.uploadPropertyImage(user.id, file);
            if (url) uploadedUrls.push(url);
          } catch (uploadErr) {
            console.error('Error uploading listing photo:', uploadErr);
          }
        }
        setUploadingPhotos(false);
      }

      // Upload live 10-sec walkthrough video if captured
      let walkthroughPath: string | null = null;
      if (walkthroughBlob) {
        try {
          walkthroughPath = await propertyService.uploadWalkthroughVideo(user.id, walkthroughBlob);
        } catch (walkErr) {
          console.error('Error uploading walkthrough video:', walkErr);
        }
      }

      const defaultCover =
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80';
      const images = uploadedUrls.length > 0 ? uploadedUrls : [defaultCover];

      const insertPayload: PropertyInsert = {
        owner_id: user.id,
        title: newTitle.trim(),
        locality: newLocality,
        city: 'Pune',
        room_type: newRoomType,
        rent: Number(newRent),
        deposit: Number(newDeposit),
        furnishing: newFurnishing,
        available_from: newAvailableFrom || 'Immediate',
        description: newDescription.trim() || 'Well-maintained home in prime Pune locality with peaceful surroundings.',
        images,
        amenities: ['High-speed Wi-Fi', 'Power Backup', 'Covered Parking', 'Washing Machine'],
        house_rules: ['No loud music after 11 PM', 'Keep shared kitchen clean'],
        is_available: true,
        walkthrough_video_path: walkthroughPath,
        space_verified: false,
        space_verification_status: walkthroughPath ? 'pending' : 'unverified',
      };

      const created = await propertyService.createProperty(insertPayload);
      if (created) {
        // Dual-sided activation: Automatically sync flatmate profile so the host appears in both /explore and /discover
        try {
          await supabase
            .from('profiles')
            .update({
              has_room: true,
              locality: newLocality,
              budget: Number(newRent),
            })
            .eq('id', user.id);
          invalidateCache('profile');
          invalidateCache('discover');
        } catch (syncErr) {
          console.warn('Non-blocking flatmate profile sync:', syncErr);
        }

        playSuccess();
        setToastMessage(`Listing "${created.title}" published!`);
        setCreateModalOpen(false);
        setNewTitle('');
        setNewDescription('');
        setSelectedPhotoFiles([]);
        setPhotoPreviews([]);
        retakeWalkthrough();
        loadProperties();
      } else {
        setToastMessage('Failed to create listing. Please try again.');
      }
    } catch (err: any) {
      console.error('Error creating property:', err);
      setToastMessage(err.message || 'Error publishing listing.');
    } finally {
      setSubmittingProperty(false);
      setUploadingPhotos(false);
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All Homes');
    setSelectedLocality('All Localities');
    setSelectedCorridor('all');
    setOnlyVerifiedSpaces(false);
    setMaxRent(50000);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#1C221F] relative selection:bg-[#DCE7DC] selection:text-[#243B35] overflow-x-hidden">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#1C221F] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-minimal-lg flex items-center gap-2 border border-white/10"
          >
            <Check className="w-4 h-4 text-[#DCE7DC]" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* 1. CENTERED EDITORIAL HEADER & SLENDER SEARCH CAPSULE                     */}
      {/* ========================================================================= */}
      <div className="pt-28 pb-8 max-w-3xl mx-auto text-center px-4">
        {/* Editorial Headline */}
        <h1 className="font-sans font-semibold tracking-[-0.03em] text-[#1C221F] text-3xl sm:text-5xl leading-[1.04] text-balance">
          Ready to Find Your <span className="font-serif italic font-normal text-[#345348]">Next Home?</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#5A6560] mt-2.5 max-w-lg mx-auto font-sans leading-relaxed">
          Curated flats and rooms across Pune with verified lease terms, direct resident hosts, and zero brokerage fees.
        </p>

        {/* Pending Verification Pill (Amber-sand progress indicator) */}
        {user && (!profile?.identity_verified || !profile?.is_verified) && (
          <div className="mt-3 flex justify-center">
            <TrustBadgeStrip
              isOwnerPending={true}
              kycProgressText={`Complete KYC to Unlock Live Feed · ${(profile?.photos && profile.photos.filter(Boolean).length >= 6) ? '2/3' : '1/3'} Done`}
              onOpenVerification={() => setIsKycModalOpen(true)}
            />
          </div>
        )}

        {/* Top Host Actions: Express Dual-Sided List Room CTA & My Viewings */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
          <button
            type="button"
            onClick={() => {
              playTap();
              if (!user) {
                navigate('/login?redirect=' + encodeURIComponent('/explore?action=list-room'));
                return;
              }
              setCreateModalOpen(true);
            }}
            className="px-4 py-2 rounded-full bg-[#DCE7DC] hover:bg-[#cde0cd] border border-[#345348]/20 text-xs font-bold text-[#345348] transition-all duration-200 ease-apple shadow-minimal-xs flex items-center gap-1.5 active:scale-[0.97]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#345348]" />
            <span>Have a Spare Room? List in 60s →</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTap();
              if (!user) {
                navigate('/login?redirect=' + encodeURIComponent('/explore?action=list-room'));
                return;
              }
              setCreateModalOpen(true);
            }}
            className="px-4 py-2 rounded-full bg-white border border-[#1C221F]/10 text-xs font-semibold text-[#1C221F] hover:border-[#345348] hover:text-[#345348] transition-all duration-200 ease-apple shadow-minimal-xs flex items-center gap-1.5 active:scale-[0.97]"
          >
            <PlusCircle className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
            <span>List a Room / Flat</span>
          </button>

          <button
            type="button"
            onClick={handleOpenViewings}
            className="px-4 py-2 rounded-full bg-white border border-[#1C221F]/10 text-xs font-semibold text-[#5A6560] hover:border-[#345348] hover:text-[#1C221F] transition-all duration-200 ease-apple shadow-minimal-xs flex items-center gap-1.5 active:scale-[0.97]"
          >
            <Calendar className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
            <span>My Viewings</span>
          </button>
        </div>

        {/* Slender Search Capsule */}
        <div className="max-w-md mx-auto mt-5 bg-white border border-[#1C221F]/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_2px_rgba(20,34,30,0.03),0_12px_32px_-12px_rgba(20,34,30,0.06)] rounded-full px-5 py-3 flex items-center gap-3 transition-all focus-within:border-[#345348]/50 focus-within:shadow-minimal-md">
          <Search className="w-4 h-4 text-[#345348] shrink-0" strokeWidth={1.65} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search Kalyani Nagar, Viman Nagar, Wakad..."
            className="w-full bg-transparent text-xs sm:text-sm text-[#1C221F] placeholder-[#5A6560]/70 focus:outline-none font-sans"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="p-1 rounded-full hover:bg-[#F8F7F3] text-[#5A6560]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.65} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setFilterDrawerOpen(prev => !prev)}
            className={`p-1.5 rounded-full border transition active:scale-95 shrink-0 ${
              selectedLocality !== 'All Localities' || maxRent < 50000
                ? 'bg-[#345348] text-white border-[#345348]'
                : 'bg-[#F8F7F3] text-[#5A6560] border-[#252B28]/10 hover:border-[#345348]/40'
            }`}
            title="Filter by budget & locality"
            aria-label="Filter"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Micro-Corridors Filter Strip (Pune Prime Corridors with Live Listing Counts) */}
        <div className="mt-4 flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {MICRO_CORRIDORS.map(corridor => {
            const isActive = selectedCorridor === corridor.id;
            const count = corridorCounts[corridor.id] ?? 0;
            return (
              <button
                key={corridor.id}
                type="button"
                onClick={() => {
                  playTap();
                  setSelectedCorridor(corridor.id);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#345348] text-white shadow-minimal-xs border border-[#345348]'
                    : 'bg-white border border-[#252B28]/10 text-[#5A6560] hover:border-[#345348]/40 hover:text-[#1C221F]'
                }`}
              >
                <MapPin className={`w-3 h-3 ${isActive ? 'text-[#DCE7DC]' : 'text-[#345348]'}`} />
                <span>{corridor.label}</span>
                <span
                  className={`text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-white/20 text-[#DCE7DC]' : 'bg-[#252B28]/5 text-[#5A6560]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tactile Category Pill Bar & Verified Space Filter */}
        <div className="mt-3 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar flex-nowrap pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {/* Verified Space Only Toggle Pill */}
          <button
            type="button"
            onClick={() => {
              playTap();
              setOnlyVerifiedSpaces(prev => !prev);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] flex items-center gap-1.5 border ${
              onlyVerifiedSpaces
                ? 'bg-[#DCE7DC] text-[#243B35] border-[#345348]/30 font-bold shadow-minimal-xs'
                : 'bg-white border-[#252B28]/10 text-[#5A6560] hover:border-[#345348]/40'
            }`}
            title="Show only listings with live 10-second camera walkthrough verification"
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${onlyVerifiedSpaces ? 'text-[#345348]' : 'text-[#5A6560]'}`} />
            <span>Verified Space Only</span>
          </button>

          <span className="w-px h-4 bg-[#252B28]/10 shrink-0" />

          {CATEGORIES.map(cat => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] ${
                  isActive
                    ? 'bg-[#1C221F] text-[#F8F7F3] shadow-minimal-xs'
                    : 'bg-white border border-[#252B28]/10 text-[#5A6560] hover:border-[#345348]/40 hover:text-[#1C221F]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Expandable Filter Box */}
        <AnimatePresence>
          {filterDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 p-5 bg-white rounded-3xl border border-[#252B28]/10 shadow-minimal-md text-left max-w-lg mx-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#345348]">
                  Filter Homes & Spaces
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs text-[#5A6560] hover:text-[#1C221F] flex items-center gap-1 font-medium"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>

              {/* Locality Selector */}
              <div className="mb-4">
                <label className="block text-[11px] font-bold text-[#1C221F] uppercase mb-1.5">
                  Pune Locality
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PUNE_LOCALITIES.slice(0, 8).map(loc => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setSelectedLocality(loc)}
                      className={`px-3 py-1 rounded-xl text-xs font-semibold border transition ${
                        selectedLocality === loc
                          ? 'bg-[#345348] text-white border-[#345348]'
                          : 'bg-[#F8F7F3] text-[#5A6560] border-[#252B28]/10 hover:border-[#345348]/30'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              {/* Max Rent Slider */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-[#1C221F] uppercase text-[11px]">Max Rent</span>
                  <span className="font-bold text-[#345348] tabular-nums">
                    {maxRent >= 50000 ? 'Any Budget' : `₹${maxRent.toLocaleString('en-IN')}/mo`}
                  </span>
                </div>
                <input
                  type="range"
                  min={10000}
                  max={50000}
                  step={2000}
                  value={maxRent}
                  onChange={e => setMaxRent(Number(e.target.value))}
                  className="w-full accent-[#345348] cursor-pointer"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ========================================================================= */}
      {/* 2. FULL-BLEED PORTRAIT PROPERTY CARDS (aspect-[3/4] RESPONSIVE GRID)      */}
      {/* ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        {loading ? (
          /* Apple-Grade Warm Stone Shimmer Skeletons (aspect-[3/4]) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] rounded-[28px] shimmer-mask border border-[#252B28]/[0.08]"
              />
            ))}
          </div>
        ) : filteredProperties.length === 0 ? (
          /* Respectful Empty State (Zero Fake Data) */
          <div className="text-center py-16 px-8 bg-white rounded-3xl border border-[#252B28]/10 max-w-xl mx-auto shadow-minimal-md">
            <div className="w-14 h-14 rounded-2xl bg-[#DCE7DC] flex items-center justify-center mx-auto mb-4 text-[#345348]">
              <Home className="w-7 h-7 text-[#345348]" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8F7F3] text-[#345348] text-xs font-semibold mb-3 border border-[#252B28]/10">
              <ShieldCheck className="w-3.5 h-3.5 text-[#345348]" />
              <span>Real Listings Only · Zero Scraped Ads</span>
            </div>
            <h3 className="text-2xl font-serif text-[#1C221F]">
              No verified homes match this filter
            </h3>
            <p className="text-xs sm:text-sm text-[#5A6560] mt-2 mb-6 leading-relaxed max-w-md mx-auto">
              Tru-Nest displays physically inspected residences direct from authentic hosts. Adjust your filters or be the first to list a verified room in this area.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition shadow-minimal-xs flex items-center gap-2 active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset all filters
              </button>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-5 py-2.5 rounded-full bg-[#DCE7DC] hover:bg-[#CFDEC7] text-[#14221E] text-xs font-bold transition flex items-center gap-2 active:scale-95 shadow-minimal-xs"
              >
                <PlusCircle className="w-3.5 h-3.5 text-[#345348]" />
                <span>Have a Spare Room? List in 60s →</span>
              </button>
            </div>
          </div>
        ) : (
          /* Signature Full-Bleed 3:4 Cards Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredProperties.map((prop, i) => (
              <PropertyCard
                key={prop.id}
                property={prop}
                index={i}
                isSaved={savedIds.includes(prop.id)}
                onToggleSave={(id, title) => toggleSave(id, title)}
                onClick={() => handleOpenInspect(prop)}
              />
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. AIRBNB-GRADE PROPERTY DETAIL INSPECTION MODAL                          */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {inspectingProperty && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-hidden">
            {/* Backdrop Scrim */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInspectingProperty(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            {/* Modal Card / Responsive Bottom Sheet */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 20 }}
              className="relative w-full max-w-4xl bg-white rounded-t-[28px] sm:rounded-3xl shadow-minimal-lg border border-[#252B28]/10 overflow-hidden z-10 max-h-[90dvh] flex flex-col text-[#1C221F]"
            >
              {/* Modal Top Nav (Sticky Close Header) */}
              <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#252B28]/10 flex items-center justify-between shrink-0 bg-white sticky top-0 z-20">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#DCE7DC] text-[#345348] text-xs font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified Living Space
                  </span>
                  <span className="text-xs text-[#5A6560] truncate max-w-[140px] sm:max-w-none">
                    {inspectingProperty.locality}, Pune
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectingProperty(null)}
                  className="min-h-[44px] min-w-[44px] p-2 rounded-full hover:bg-[#F8F7F3] text-[#5A6560] hover:text-[#1C221F] transition flex items-center justify-center active:scale-95"
                  title="Close inspector"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Content Scroll Area */}
              <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
                {/* 1. Large Photo Carousel with Steppers */}
                <div className="relative aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden bg-[#EFECE6]">
                  <img
                    src={
                      inspectingProperty.images && inspectingProperty.images.length > 0
                        ? inspectingProperty.images[inspectPhotoIdx]
                        : 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
                    }
                    alt={inspectingProperty.title}
                    className="w-full h-full object-cover"
                  />

                  {inspectingProperty.images && inspectingProperty.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setInspectPhotoIdx(idx =>
                            idx === 0 ? inspectingProperty.images.length - 1 : idx - 1
                          )
                        }
                        className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white text-[#1C221F] shadow-minimal-md transition"
                        title="Previous photo"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setInspectPhotoIdx(idx =>
                            idx === inspectingProperty.images.length - 1 ? 0 : idx + 1
                          )
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white text-[#1C221F] shadow-minimal-md transition"
                        title="Next photo"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      {/* Dots */}
                      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/55 px-3 py-1.5 rounded-full">
                        {inspectingProperty.images.map((_, dotIdx) => (
                          <button
                            key={dotIdx}
                            type="button"
                            onClick={() => setInspectPhotoIdx(dotIdx)}
                            className={`h-2 rounded-full transition-all ${
                              dotIdx === inspectPhotoIdx ? 'w-5 bg-white' : 'w-2 bg-white/50'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* 2. Headline & Pricing */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-[#252B28]/10">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-serif text-[#1C221F]">
                      {inspectingProperty.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5A6560] mt-1.5 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#345348] shrink-0" />
                      <span>{inspectingProperty.locality}, Pune · Gated Society</span>
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0 bg-[#F8F7F3] p-4 rounded-2xl border border-[#252B28]/10">
                    <span className="text-2xl font-bold text-[#1C221F] block tabular-nums">
                      ₹{Number(inspectingProperty.rent).toLocaleString('en-IN')}
                      <span className="text-xs text-[#5A6560] font-normal"> /mo</span>
                    </span>
                    <span className="text-xs text-[#345348] font-bold block mt-0.5">
                      Zero Brokerage · Direct Host
                    </span>
                  </div>
                </div>

                {/* 3. Transparent Financial Ledger */}
                <div className="p-5 rounded-2xl bg-[#F8F7F3] border border-[#252B28]/10">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#345348] block mb-3">
                    Transparent Financial Breakdown
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-[#5A6560] block text-[11px]">Monthly Rent</span>
                      <span className="text-sm font-bold text-[#1C221F] mt-0.5 block tabular-nums">
                        ₹{Number(inspectingProperty.rent).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5A6560] block text-[11px]">Security Deposit</span>
                      <span className="text-sm font-bold text-[#1C221F] mt-0.5 block tabular-nums">
                        ₹{Number(inspectingProperty.deposit).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5A6560] block text-[11px]">Society Maintenance</span>
                      <span className="text-sm font-bold text-[#345348] mt-0.5 block">
                        Included
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5A6560] block text-[11px]">Brokerage Fee</span>
                      <span className="text-sm font-bold text-[#345348] mt-0.5 block">
                        ₹0 (Zero)
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Specifications Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-4 bg-white rounded-2xl border border-[#252B28]/10">
                    <span className="text-[#5A6560] block text-[10px] uppercase font-bold">Room Format</span>
                    <span className="text-sm font-bold text-[#1C221F] mt-1 block">{inspectingProperty.room_type}</span>
                  </div>
                  <div className="p-4 bg-white rounded-2xl border border-[#252B28]/10">
                    <span className="text-[#5A6560] block text-[10px] uppercase font-bold">Furnishing</span>
                    <span className="text-sm font-bold text-[#1C221F] mt-1 block">{inspectingProperty.furnishing}</span>
                  </div>
                  <div className="p-4 bg-white rounded-2xl border border-[#252B28]/10">
                    <span className="text-[#5A6560] block text-[10px] uppercase font-bold">Available From</span>
                    <span className="text-sm font-bold text-[#345348] mt-1 block">
                      {inspectingProperty.available_from || 'Immediate'}
                    </span>
                  </div>
                  <div className="p-4 bg-white rounded-2xl border border-[#252B28]/10">
                    <span className="text-[#5A6560] block text-[10px] uppercase font-bold">Host</span>
                    <span className="text-sm font-bold text-[#1C221F] mt-1 block truncate">
                      {inspectingProperty.profiles?.name || 'Resident Host'}
                    </span>
                  </div>
                </div>

                {/* 4b. 10-Second Live Walkthrough Verification Player */}
                {inspectingProperty.walkthrough_video_path && (
                  <div className="p-5 rounded-2xl bg-[#DCE7DC]/40 border border-[#345348]/20">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#345348] text-white flex items-center justify-center shrink-0">
                          <Video className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-[#1C221F] block">
                            10-Second Physical Space Walkthrough
                          </span>
                          <span className="text-[10px] text-[#345348] font-semibold">
                            {inspectingProperty.space_verified ? 'Verified Space · Inspected by Tru-Nest Safety' : 'Continuous Live Camera Capture'}
                          </span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white text-[#345348] border border-[#345348]/20 flex items-center gap-1 shadow-minimal-xs">
                        <ShieldCheck className="w-3 h-3 text-[#345348]" />
                        <span>Anti-Broker Shield</span>
                      </span>
                    </div>

                    {loadingInspectorWalkthrough ? (
                      <div className="aspect-video rounded-xl bg-black/5 flex items-center justify-center text-xs text-[#5A6560]">
                        <Loader2 className="w-5 h-5 animate-spin mr-2 text-[#345348]" />
                        Loading authenticated video walkthrough...
                      </div>
                    ) : inspectorWalkthroughUrl ? (
                      <div className="rounded-xl overflow-hidden bg-black aspect-video max-h-[380px] flex items-center justify-center">
                        <video
                          controls
                          playsInline
                          src={inspectorWalkthroughUrl}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-[#5A6560] italic">
                        Walkthrough video preview currently unavailable.
                      </p>
                    )}
                  </div>
                )}

                {/* 5. Description */}
                <div>
                  <h3 className="text-base font-serif font-bold text-[#1C221F] mb-2">
                    About This Living Space
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6560] leading-relaxed whitespace-pre-wrap">
                    {inspectingProperty.description ||
                      'Sunlit flatshare situated in a safe, prime society in Pune with modern kitchen facilities, clean bathroom fixtures, power backup, and high-speed Wi-Fi.'}
                  </p>
                </div>

                {/* 6. Schedule Private Viewing */}
                <div className="p-6 rounded-3xl bg-[#F8F7F3] border border-[#252B28]/10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-base font-serif font-bold text-[#1C221F]">
                        Schedule a Visit with the Resident Host
                      </h4>
                      <p className="text-xs text-[#5A6560] mt-0.5">
                        Inspect this room in person before making any commitments.
                      </p>
                    </div>

                    {!isScheduleOpen ? (
                      <button
                        type="button"
                        onClick={() => setIsScheduleOpen(true)}
                        className="px-6 py-3 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition shadow-minimal-xs shrink-0 active:scale-95"
                      >
                        Schedule Viewing
                      </button>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
                        <DatePicker
                          size="sm"
                          value={viewingDate}
                          onChange={setViewingDate}
                          placeholder="Viewing date"
                          min={isoDate()}
                          className="w-full sm:w-44"
                        />
                        <select
                          value={viewingTimeSlot}
                          onChange={e => setViewingTimeSlot(e.target.value)}
                          className="bg-white border border-[#252B28]/10 rounded-xl px-3 py-2 text-xs font-bold text-[#1C221F]"
                        >
                          <option value="Morning (10:00 AM – 12:00 PM)">Morning (10 AM – 12 PM)</option>
                          <option value="Afternoon (2:00 PM – 4:00 PM)">Afternoon (2 PM – 4 PM)</option>
                          <option value="Evening (6:00 PM – 8:00 PM)">Evening (6 PM – 8 PM)</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleConfirmViewing}
                          className="px-5 py-2 bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold rounded-xl transition shadow-minimal-xs shrink-0 active:scale-95"
                        >
                          Confirm
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* 4. "LIST A ROOM / FLAT" MODAL                                             */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {createModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCreateModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-minimal-lg border border-[#252B28]/10 overflow-hidden z-10 p-6 sm:p-8 text-[#1C221F]"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#252B28]/10">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                    <Building className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#1C221F]">List a Space in 60s</h3>
                    <span className="text-[10px] text-[#5A6560]">Dual-sided host sync · Instantly live in /explore & /discover</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#F8F7F3] text-[#5A6560]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateListing} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Listing Title</label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    placeholder="e.g. Master Bedroom in 3BHK with Balcony"
                    className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F] focus:outline-none focus:border-[#345348]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Pune Micro-Corridor</label>
                    <select
                      value={
                        MICRO_CORRIDORS.find(c => c.localities.includes(newLocality))?.id ||
                        'baner-balewadi'
                      }
                      onChange={e => {
                        const corr = MICRO_CORRIDORS.find(c => c.id === e.target.value);
                        if (corr && corr.localities.length > 0) {
                          setNewLocality(corr.localities[0]);
                        }
                      }}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    >
                      {MICRO_CORRIDORS.filter(c => c.id !== 'all').map(c => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Specific Locality</label>
                    <select
                      value={newLocality}
                      onChange={e => setNewLocality(e.target.value)}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    >
                      {PUNE_LOCALITIES.filter(l => l !== 'All Localities').map(l => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Room Format</label>
                  <select
                    value={newRoomType}
                    onChange={e => setNewRoomType(e.target.value as any)}
                    className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                  >
                    <option value="Private room">Private room</option>
                    <option value="Shared room">Shared room</option>
                    <option value="Entire flat">Entire flat</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Monthly Rent (₹)</label>
                    <input
                      type="number"
                      required
                      min={1000}
                      step={500}
                      value={newRent}
                      onChange={e => setNewRent(Number(e.target.value))}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Deposit (₹)</label>
                    <input
                      type="number"
                      required
                      min={0}
                      step={1000}
                      value={newDeposit}
                      onChange={e => setNewDeposit(Number(e.target.value))}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Furnishing</label>
                    <select
                      value={newFurnishing}
                      onChange={e => setNewFurnishing(e.target.value as any)}
                      className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F]"
                    >
                      <option value="Furnished">Furnished</option>
                      <option value="Semi-furnished">Semi-furnished</option>
                      <option value="Unfurnished">Unfurnished</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#1C221F] mb-1">Available Date</label>
                    <DatePicker
                      size="sm"
                      value={newAvailableFrom}
                      onChange={setNewAvailableFrom}
                      placeholder="Available from"
                      min={isoDate()}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Property Photos</label>
                  <div className="flex items-center gap-2 mb-2">
                    <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#F8F7F3] border border-dashed border-[#252B28]/20 hover:border-[#345348] text-[#345348] text-xs font-semibold flex items-center gap-1.5 transition active:scale-95">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Photos (up to 5)</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="hidden"
                        onChange={handlePhotoSelect}
                      />
                    </label>
                    <span className="text-[10px] text-[#5A6560]">
                      {selectedPhotoFiles.length > 0 ? `${selectedPhotoFiles.length} photo(s) selected` : 'WebP auto-compressed to storage'}
                    </span>
                  </div>
                  {photoPreviews.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto py-1">
                      {photoPreviews.map((src, i) => (
                        <img
                          key={i}
                          src={src}
                          alt={`Preview ${i + 1}`}
                          className="w-14 h-14 rounded-lg object-cover border border-[#252B28]/10 shadow-minimal-xs shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* 10-Second Live Walkthrough Capture (MediaRecorder - Strictly No File Upload) */}
                <div className="p-4 rounded-2xl bg-[#DCE7DC]/40 border border-[#345348]/20 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#345348]" />
                      <span className="font-bold text-[#1C221F]">10-Second Live Room Walkthrough</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#345348] text-white">
                      Unlocks Verified Space Badge
                    </span>
                  </div>
                  <p className="text-[11px] text-[#345348] font-medium leading-relaxed italic">
                    "Pan slowly from the living area into the bedroom to earn the Verified Space shield."
                  </p>
                  <p className="text-[10px] text-[#5A6560] leading-relaxed">
                    Anti-broker integrity: Continuous live camera capture only (no file uploads) to block broker bait-and-switch. Take prospective flatmates on an authentic tour of the space.
                  </p>

                  {walkthroughCameraError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                      {walkthroughCameraError}
                    </div>
                  )}

                  {!isRecordingWalkthrough && !walkthroughPreviewUrl && (
                    <button
                      type="button"
                      onClick={startWalkthroughRecording}
                      className="w-full py-2.5 rounded-xl bg-white hover:bg-[#F4F5F1] border border-[#345348]/30 text-[#345348] font-bold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] shadow-minimal-xs"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Start 10s Live Camera Recording</span>
                    </button>
                  )}

                  {isRecordingWalkthrough && (
                    <div className="space-y-2">
                      <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                        <video
                          ref={liveWalkthroughVideoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3 bg-rose-600 text-white font-mono font-bold text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 animate-pulse shadow-md">
                          <span className="w-2 h-2 rounded-full bg-white" />
                          <span>00:{walkthroughCountdown < 10 ? `0${walkthroughCountdown}` : walkthroughCountdown}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={stopWalkthroughRecording}
                        className="w-full py-2 rounded-xl bg-rose-600 text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-95"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Finish & Save Walkthrough</span>
                      </button>
                    </div>
                  )}

                  {walkthroughPreviewUrl && !isRecordingWalkthrough && (
                    <div className="space-y-2">
                      <div className="rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                        <video
                          controls
                          playsInline
                          src={walkthroughPreviewUrl}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#345348] font-semibold px-1">
                        <span className="flex items-center gap-1">
                          <Check className="w-3.5 h-3.5 text-[#345348]" />
                          Walkthrough recorded (ready for verification)
                        </span>
                        <button
                          type="button"
                          onClick={retakeWalkthrough}
                          className="text-[#5A6560] hover:text-rose-600 flex items-center gap-1 font-normal underline"
                        >
                          <RefreshCw className="w-3 h-3" /> Retake
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-[#1C221F] mb-1">Description & House Vibe</label>
                  <textarea
                    rows={3}
                    value={newDescription}
                    onChange={e => setNewDescription(e.target.value)}
                    placeholder="Tell prospective flatmates about the room, natural light, kitchen setup, and living rhythm..."
                    className="w-full p-2.5 bg-[#F8F7F3] border border-[#252B28]/10 rounded-xl text-[#1C221F] resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#252B28]/10">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-[#5A6560] font-semibold hover:text-[#1C221F]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingProperty || uploadingPhotos}
                    className="px-5 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white font-bold shadow-minimal-xs transition disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {submittingProperty || uploadingPhotos ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{uploadingPhotos ? 'Uploading photos...' : 'Publishing...'}</span>
                      </>
                    ) : (
                      <span>Publish Listing</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* 5. "MY VIEWINGS" MODAL                                                    */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {viewingsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewingsModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-minimal-lg border border-[#252B28]/10 overflow-hidden z-10 p-6 text-[#1C221F] max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#252B28]/10 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#1C221F]">Scheduled Home Viewings</h3>
                    <span className="text-[10px] text-[#5A6560]">Incoming requests and visits</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingsModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#F8F7F3] text-[#5A6560]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-6">
                {loadingViewings ? (
                  <div className="py-12 flex flex-col items-center justify-center text-[#5A6560]">
                    <Loader2 className="w-6 h-6 animate-spin text-[#345348] mb-2" />
                    <span className="text-xs">Loading viewing requests...</span>
                  </div>
                ) : (
                  <>
                    {/* Incoming Viewings (for Host) */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#345348] mb-2.5">
                        Incoming Requests ({viewingsData.incoming.length})
                      </h4>
                      {viewingsData.incoming.length === 0 ? (
                        <p className="text-xs text-[#5A6560] italic p-3 bg-[#F8F7F3] rounded-2xl border border-[#252B28]/10">
                          No pending visit requests for your listings.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {viewingsData.incoming.map(req => (
                            <div
                              key={req.id}
                              className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#252B28]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                              <div>
                                <span className="font-bold text-[#1C221F] block">
                                  {req.requester?.name || 'Prospective Flatmate'}
                                </span>
                                <span className="text-[11px] text-[#5A6560]">
                                  {req.property?.title} · {req.proposed_date} ({req.proposed_time.slice(0, 5)})
                                </span>
                                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  req.status === 'confirmed' ? 'bg-[#DCE7DC] text-[#345348]' : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {req.status}
                                </span>
                              </div>
                              {req.status === 'pending' && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateViewingStatus(req.id, 'confirmed')}
                                    className="px-3 py-1 bg-[#345348] text-white rounded-lg font-bold"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateViewingStatus(req.id, 'declined')}
                                    className="px-3 py-1 bg-white border border-[#252B28]/10 text-[#5A6560] rounded-lg font-semibold"
                                  >
                                    Decline
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Outgoing Viewings (for Seeker) */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#345348] mb-2.5">
                        Your Requested Visits ({viewingsData.outgoing.length})
                      </h4>
                      {viewingsData.outgoing.length === 0 ? (
                        <p className="text-xs text-[#5A6560] italic p-3 bg-[#F8F7F3] rounded-2xl border border-[#252B28]/10">
                          You have not scheduled any visits yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {viewingsData.outgoing.map(req => (
                            <div
                              key={req.id}
                              className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#252B28]/10 flex items-center justify-between gap-3 text-xs"
                            >
                              <div>
                                <span className="font-bold text-[#1C221F] block">
                                  {req.property?.title || 'Pune Home'}
                                </span>
                                <span className="text-[11px] text-[#5A6560]">
                                  Host: {req.host?.name || 'Resident'} · {req.proposed_date}
                                </span>
                                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  req.status === 'confirmed' ? 'bg-[#DCE7DC] text-[#345348]' : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {req.status}
                                </span>
                              </div>
                              {req.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateViewingStatus(req.id, 'cancelled')}
                                  className="text-xs text-rose-600 font-semibold hover:underline"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* KYC Biometric Verification Modal */}
      {user && (
        <IdentityVerificationModal
          isOpen={isKycModalOpen}
          onClose={() => setIsKycModalOpen(false)}
          userId={user.id}
          onVerificationSubmitted={() => refreshProfile?.()}
        />
      )}
    </div>
  );
};

export default ExplorePage;
