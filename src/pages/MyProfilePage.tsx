import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  MapPin,
  Calendar,
  Edit3,
  Save,
  Building,
  User,
  Sparkles,
  Clock,
  Coffee,
  Ban,
  Wine,
  Volume2,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Camera,
  Building2,
  Video,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { profileService, calculateCompletionPercentage } from '../services/profileService';
import { propertyService, type PropertyRow } from '../services/propertyService';
import PhotoGalleryUploader from '../components/PhotoGalleryUploader';
import IdentityVerificationModal from '../components/IdentityVerificationModal';
import { TrustVerificationCard } from '../components/profile/TrustVerificationCard';
import { InstitutionalVerificationCard } from '../components/profile/InstitutionalVerificationCard';
import { AdminReviewQueueModal } from '../components/profile/AdminReviewQueueModal';
import { squadService, type SquadWithPartner } from '../services/squadService';
import LivingOsWorkspace from '../components/LivingOsWorkspace';
import { monetizationService } from '../services/monetizationService';
import { UrgencyPassBanner } from '../components/monetization/UrgencyPassBanner';
import { TrustBadgeStrip } from '../components/TrustBadgeStrip';
import type { UserPassRow } from '../types/database.types';
import DatePicker, { isoDate } from '../components/common/DatePicker';

const puneLocalities = [
  'Baner',
  'Viman Nagar',
  'Kothrud',
  'Wakad',
  'Hinjawadi',
  'Kharadi',
  'Koregaon Park',
  'Aundh',
  'Bavdhan',
  'Magarpatta',
];

const availableInterests = [
  'Reading',
  'Fitness',
  'Cooking',
  'Tech',
  'Music',
  'Travel',
  'Hiking',
  'Photography',
  'Art',
  'Yoga',
  'Coffee',
  'Gaming',
  'Design',
  'Cinematography',
  'Pets',
  'Board Games',
];

const MyProfilePage: React.FC = () => {
  const { user, profile, lifestyle, updateProfile, updateLifestyle, refreshProfile } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [isAdminQueueOpen, setIsAdminQueueOpen] = useState(false);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [mySquad, setMySquad] = useState<SquadWithPartner | null>(null);
  const [activeUserPass, setActiveUserPass] = useState<UserPassRow | null>(null);
  const [myProperties, setMyProperties] = useState<PropertyRow[]>([]);

  // Fetch host properties for 4-stage verification status stepper
  useEffect(() => {
    if (user?.id) {
      propertyService.getMyProperties(user.id).then(props => {
        setMyProperties(props);
      }).catch(err => {
        console.error('Failed to load host properties in profile:', err);
      });
    }
  }, [user?.id]);

  // Fetch active urgency pass for profile dashboard
  useEffect(() => {
    if (user?.id) {
      monetizationService.getActiveUrgencyPass(user.id).then(pass => {
        setActiveUserPass(pass);
      });
    }
  }, [user?.id]);

  // Fetch squad status for Living OS integration
  useEffect(() => {
    let isMounted = true;
    if (user?.id) {
      squadService.getMySquad(user.id).then(squad => {
        if (isMounted) setMySquad(squad);
      }).catch(err => {
        console.error('Failed to load user squad in profile:', err);
      });
    }
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Editable Form State
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    dateOfBirth: '',
    gender: 'prefer_not_to_say',
    phone: '',
    profession: '',
    company: '',
    city: 'Pune',
    locality: 'Baner',
    budget: '20000',
    moveInDate: '',
    about: '',
    interests: [] as string[],
    photos: ['', '', '', '', '', ''] as string[],
    // Lifestyle preferences
    sleepSchedule: 'Regular' as 'Early bird' | 'Regular' | 'Night owl',
    cleanliness: 'Neat' as 'Neat' | 'Moderate' | 'Relaxed',
    cooking: 'Regular' as 'Regular' | 'Occasional' | 'Rarely',
    smoking: false,
    drinking: false,
    pets: false,
    guests: true,
    noiseTolerance: 'Moderate' as 'Quiet' | 'Moderate' | 'Lively',
    foodPreference: 'Any' as 'Vegetarian' | 'Non-veg' | 'Vegan' | 'Any',
  });

  // Populate from auth state
  useEffect(() => {
    if (profile) {
      const existingPhotos = profile.photos && profile.photos.length > 0
        ? Array.from({ length: 6 }, (_, i) => profile.photos![i] || '')
        : ['', '', '', '', '', ''];

      setFormData(prev => ({
        ...prev,
        name: profile.name || '',
        age: profile.age ? String(profile.age) : '',
        dateOfBirth: profile.date_of_birth || '',
        gender: profile.gender || 'prefer_not_to_say',
        phone: profile.phone || '',
        profession: profile.profession || '',
        company: profile.company || '',
        city: profile.city || 'Pune',
        locality: profile.locality || 'Baner',
        budget: profile.budget ? String(profile.budget) : '20000',
        moveInDate: profile.move_in_date || '',
        about: profile.about || '',
        interests: profile.interests || [],
        photos: existingPhotos,
      }));
    }

    if (lifestyle) {
      setFormData(prev => ({
        ...prev,
        sleepSchedule: lifestyle.sleep_schedule || 'Regular',
        cleanliness: lifestyle.cleanliness || 'Neat',
        cooking: lifestyle.cooking || 'Regular',
        smoking: Boolean(lifestyle.smoking),
        drinking: Boolean(lifestyle.drinking),
        pets: Boolean(lifestyle.pets),
        guests: Boolean(lifestyle.guests),
        noiseTolerance: lifestyle.noise_tolerance || 'Moderate',
        foodPreference: lifestyle.food_preference || 'Any',
      }));
    }
  }, [profile, lifestyle]);

  const handlePhotosChange = (updatedPhotos: string[]) => {
    setFormData(prev => ({
      ...prev,
      photos: updatedPhotos,
    }));
  };

  const toggleInterest = (interest: string) => {
    setFormData(prev => {
      const exists = prev.interests.includes(interest);
      if (exists) {
        return { ...prev, interests: prev.interests.filter(i => i !== interest) };
      }
      return { ...prev, interests: [...prev.interests, interest] };
    });
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    setErrorMessage(null);

    try {
      // 1. Calculate age from date of birth if supplied
      let calculatedAge: number | undefined;
      if (formData.dateOfBirth) {
        const birthDate = new Date(formData.dateOfBirth);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        calculatedAge = age;
      } else if (formData.age) {
        calculatedAge = Number(formData.age);
      }

      // Slot 1 acts as primary portrait
      const primaryPhoto = formData.photos[0] || null;

      // 2. Persist Profile
      const profileSuccess = await updateProfile({
        name: formData.name.trim(),
        age: calculatedAge,
        date_of_birth: formData.dateOfBirth || null,
        gender: formData.gender as 'male' | 'female' | 'non-binary' | 'prefer_not_to_say',
        phone: formData.phone.trim() || null,
        profession: formData.profession.trim(),
        company: formData.company.trim() || null,
        city: formData.city,
        locality: formData.locality,
        budget: Number(formData.budget),
        move_in_date: formData.moveInDate || null,
        about: formData.about.trim(),
        image_url: primaryPhoto,
        photos: formData.photos,
        interests: formData.interests,
      });

      // 3. Persist Lifestyle
      const lifestyleSuccess = await updateLifestyle({
        sleep_schedule: formData.sleepSchedule,
        cleanliness: formData.cleanliness,
        cooking: formData.cooking,
        smoking: formData.smoking,
        drinking: formData.drinking,
        pets: formData.pets,
        guests: formData.guests,
        noise_tolerance: formData.noiseTolerance,
        food_preference: formData.foodPreference,
        tags: formData.interests.slice(0, 5),
      });

      if (profileSuccess && lifestyleSuccess) {
        setIsEditing(false);
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2500);
      } else {
        setErrorMessage('Failed to save profile changes. Please try again.');
      }
    } catch {
      setErrorMessage('An unexpected error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  const completionPercent = calculateCompletionPercentage(profile, lifestyle);

  // Active photo for gallery preview
  const displayPhotos = formData.photos.filter(Boolean);
  const currentPhoto = displayPhotos[selectedPhotoIndex] || displayPhotos[0] || profile?.image_url;

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-12 relative overflow-hidden font-sans bg-[#F8F7F3] text-[#252B28]">
      {/* Ambient background warmth */}
      <div className="absolute top-10 left-1/4 w-[480px] h-[480px] bg-[#DCE7DC]/40 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-20 right-1/4 w-[420px] h-[420px] bg-[#D9CBB8]/30 rounded-full blur-[130px] pointer-events-none" />

      {/* Floating Save Toast */}
      <AnimatePresence>
        {savedSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-white/95 border border-[#345348]/20 text-[#252B28] text-xs font-semibold shadow-minimal-md flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#345348]" />
            <span>Profile and all 6 photographs updated in Supabase!</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-[1360px] mx-auto relative z-10">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/15 text-[#345348] text-xs font-semibold uppercase tracking-wider mb-2 shadow-minimal-xs">
              <User className="w-3 h-3 text-[#345348]" strokeWidth={1.65} />
              <span>Resident Identity</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-serif text-[#243B35] tracking-[-0.03em] leading-[1.04] text-balance">
              My Profile
            </h1>
            <p className="text-xs sm:text-sm text-[#858C87] mt-1 max-w-xl font-sans tracking-apple-body">
              Manage your personal lifestyle profile, 6 verified photographs, and discovery visibility in Pune.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {profile?.is_admin && (
              <button
                type="button"
                onClick={() => setIsAdminQueueOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-full bg-[#DCE7DC] hover:bg-[#c8d8c8] active:scale-[0.97] text-[#243B35] text-xs font-semibold transition-all duration-150 border border-[#345348]/20 shadow-minimal-xs"
              >
                <ShieldCheck className="w-4 h-4 text-[#345348]" strokeWidth={1.65} />
                <span>Trust Review Queue</span>
              </button>
            )}
            {isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2.5 min-h-[42px] rounded-full bg-white hover:bg-[#F4F5F1] active:scale-[0.97] text-[#252B28] text-xs font-semibold transition-all duration-150 border border-[#252B28]/[0.08] shadow-minimal-xs"
              >
                Cancel
              </button>
            )}
            <button
              onClick={() => (isEditing ? handleSave() : setIsEditing(true))}
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[42px] rounded-full bg-[#345348] hover:bg-[#243B35] active:scale-[0.97] disabled:opacity-60 text-white text-xs font-semibold transition-all duration-150 shadow-minimal-sm border border-transparent shrink-0"
            >
              {isEditing ? (
                <>
                  <Save className="w-4 h-4 text-[#DCE7DC]" strokeWidth={1.65} />
                  <span>{saving ? 'Saving...' : 'Save Profile & Photos'}</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-4 h-4 text-[#DCE7DC]" strokeWidth={1.65} />
                  <span>Edit Profile</span>
                </>
              )}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* ==================================================================== */}
        {/* EDIT MODE: SIX-PHOTO UPLOADER DISPLAY                                */}
        {/* ==================================================================== */}
        {isEditing && (
          <div className="mb-8 p-6 sm:p-8 rounded-3xl bg-white border border-[#E9EBE6] shadow-minimal-md">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-serif text-[#243B35] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#345348]" /> Mandatory Six-Photo Management
                </h2>
                <p className="text-xs text-[#858C87] mt-0.5">
                  Drag and drop to reorder. Slot 1 serves as your primary portrait. Slots 1–3 are face photos; slots 4–6 are lifestyle.
                </p>
              </div>
            </div>

            <PhotoGalleryUploader
              photos={formData.photos}
              onChange={handlePhotosChange}
              userId={user?.id || ''}
            />
          </div>
        )}

        {/* Active Squad Living OS: Day-1 Deposit Shield & Monthly Split Ledger */}
        {mySquad && mySquad.status === 'active' && user && (
          <div className="mb-10">
            <LivingOsWorkspace
              squad={mySquad}
              currentUserId={user.id}
              currentUserName={formData.name || profile?.name || 'You'}
              onRefreshSquad={() => {
                if (user?.id) {
                  squadService.getMySquad(user.id).then(setMySquad);
                }
              }}
            />
          </div>
        )}

        {/* 21-Day Urgency Pass Monetization Banner */}
        {user && (
          <div className="mb-8">
            <UrgencyPassBanner
              userId={user.id}
              activePass={activeUserPass}
              onPassActivated={pass => setActiveUserPass(pass)}
              locality={formData.locality || profile?.locality || 'Pune'}
            />
          </div>
        )}

        {/* Homeowner Property Listing 4-Stage Verification Status Stepper */}
        {myProperties.length > 0 && (
          <div className="mb-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-serif text-[#243B35] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#345348]" /> My Listed Properties &amp; Verification Tracker
              </h2>
              <span className="text-xs text-[#5A6560] font-medium">
                {myProperties.length} {myProperties.length === 1 ? 'Listing' : 'Listings'} in Pune
              </span>
            </div>

            {myProperties.map(property => {
              const photoCount = property.home_photo_urls?.length || property.images?.length || 0;
              const isHostKycDone = Boolean((profile as any)?.identity_verified);
              const isSpaceVerified = Boolean(property.space_verified);
              const isLive = isSpaceVerified && property.is_available;

              return (
                <div
                  key={property.id}
                  className="p-5 sm:p-6 rounded-3xl bg-white border border-[#E9EBE6] shadow-minimal-xs space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E9EBE6]">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-[#14221E]">
                          {property.title}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isLive
                              ? 'bg-[#DCE7DC] text-[#345348] border-[#345348]/25'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isLive ? 'Live on Tru-Nest' : 'Inspection In Progress'}
                        </span>
                      </div>
                      <p className="text-xs text-[#5A6560] mt-0.5">
                        {property.room_type} · {property.locality}, Pune · ₹{property.rent?.toLocaleString('en-IN')}/mo
                      </p>
                    </div>

                    {property.inspection_meeting_link && !isSpaceVerified && (
                      <a
                        href={property.inspection_meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#345348] hover:bg-[#253D35] text-white text-xs font-bold transition shadow-sm self-start sm:self-auto"
                      >
                        <Video className="w-3.5 h-3.5 text-[#DCE7DC]" />
                        <span>Join Video Call</span>
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    )}
                  </div>

                  {/* 4-Stage Stepper Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    {/* Stage 1: Submitted */}
                    <div className="p-3.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#345348]">
                        <div className="w-5 h-5 rounded-full bg-[#345348] text-white flex items-center justify-center text-[10px]">
                          ✓
                        </div>
                        <span>1. Submitted</span>
                      </div>
                      <p className="text-[10px] text-[#5A6560] pl-7">
                        {photoCount} Real Room Photos uploaded
                      </p>
                    </div>

                    {/* Stage 2: Aadhaar & Face Checked */}
                    <div className={`p-3.5 rounded-2xl border space-y-1 ${
                      isHostKycDone
                        ? 'bg-[#F8F7F3] border-[#E9EBE6]'
                        : 'bg-amber-50/60 border-amber-200'
                    }`}>
                      <div className={`flex items-center gap-2 text-xs font-bold ${
                        isHostKycDone ? 'text-[#345348]' : 'text-amber-800'
                      }`}>
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                          isHostKycDone ? 'bg-[#345348] text-white' : 'bg-amber-400 text-white'
                        }`}>
                          {isHostKycDone ? '✓' : '2'}
                        </div>
                        <span>2. Host KYC</span>
                      </div>
                      <p className="text-[10px] text-[#5A6560] pl-7">
                        {isHostKycDone ? 'Aadhaar & Face Checked' : 'KYC verification pending'}
                      </p>
                    </div>

                    {/* Stage 3: Video Call / Field Visit */}
                    <div className={`p-3.5 rounded-2xl border space-y-1 ${
                      isSpaceVerified
                        ? 'bg-[#F8F7F3] border-[#E9EBE6]'
                        : 'bg-[#DCE7DC]/40 border-[#345348]/20'
                    }`}>
                      <div className={`flex items-center gap-2 text-xs font-bold ${
                        isSpaceVerified ? 'text-[#345348]' : 'text-[#243B35]'
                      }`}>
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                          isSpaceVerified ? 'bg-[#345348] text-white' : 'bg-[#345348] text-white'
                        }`}>
                          {isSpaceVerified ? '✓' : '3'}
                        </div>
                        <span>3. {property.verification_mode === 'in_person_visit' ? 'Field Visit' : 'Video Call'}</span>
                      </div>
                      <p className="text-[10px] text-[#5A6560] pl-7">
                        {property.inspection_slot || 'Slot reserved'}
                      </p>
                    </div>

                    {/* Stage 4: Live on Tru-Nest */}
                    <div className={`p-3.5 rounded-2xl border space-y-1 ${
                      isLive
                        ? 'bg-[#DCE7DC]/50 border-[#345348]/25'
                        : 'bg-[#F8F7F3] border-[#E9EBE6]'
                    }`}>
                      <div className={`flex items-center gap-2 text-xs font-bold ${
                        isLive ? 'text-[#345348]' : 'text-[#858C87]'
                      }`}>
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                          isLive ? 'bg-[#345348] text-white' : 'bg-[#E9EBE6] text-[#858C87]'
                        }`}>
                          {isLive ? '✓' : '4'}
                        </div>
                        <span>4. Live on Tru-Nest</span>
                      </div>
                      <p className="text-[10px] text-[#5A6560] pl-7">
                        {isLive ? 'Discover & Explore Active' : 'Awaiting trust inspection'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Live Card Preview, Photo Gallery & Completion Meter */}
          <div className="lg:col-span-5 space-y-6">
            {/* Resident Card Preview with Six-Photo Viewer */}
            <div className="bg-white rounded-3xl overflow-hidden border border-[#E9EBE6] shadow-minimal-md">
              <div className="relative h-[340px] w-full overflow-hidden bg-[#F4F5F1]">
                {currentPhoto ? (
                  <img
                    src={currentPhoto}
                    alt={formData.name || 'Resident portrait'}
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#DCE7DC] text-[#345348] text-5xl font-black font-display">
                    {formData.name ? formData.name.slice(0, 1) : 'N'}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

                {/* Photo Gallery Navigation Controls */}
                {displayPhotos.length > 1 && (
                  <div className="absolute inset-y-0 inset-x-2 flex items-center justify-between pointer-events-none">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPhotoIndex(prev => (prev === 0 ? displayPhotos.length - 1 : prev - 1))
                      }
                      className="p-1.5 rounded-xl bg-white/90 hover:bg-white text-[#252B28] border border-[#E9EBE6] shadow-minimal-xs transition pointer-events-auto"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPhotoIndex(prev => (prev === displayPhotos.length - 1 ? 0 : prev + 1))
                      }
                      className="p-1.5 rounded-xl bg-white/90 hover:bg-white text-[#252B28] border border-[#E9EBE6] shadow-minimal-xs transition pointer-events-auto"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Trust Badge Strip */}
                <div className="absolute top-4 left-4 z-10">
                  <TrustBadgeStrip
                    identityVerified={Boolean((profile as any)?.identity_verified ?? profile?.is_verified)}
                    verifiedInstitution={profile?.verified_institution}
                    compact
                  />
                </div>

                {/* Photo slot index pill */}
                {displayPhotos.length > 0 && (
                  <div className="absolute top-4 right-4 px-2.5 py-1 rounded-xl text-[10px] font-mono font-bold text-white bg-black/60">
                    Photo {selectedPhotoIndex + 1} of {displayPhotos.length}
                  </div>
                )}

                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <h2 className="text-2xl font-black font-display">
                    {formData.name || profile?.name || 'Resident'}
                    {formData.age ? `, ${formData.age}` : ''}
                  </h2>
                  <p className="text-xs text-white/90 mt-0.5 flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-[#DCE7DC]" />
                    <span>
                      {formData.profession || 'Profession not set'}
                      {formData.company ? ` · ${formData.company}` : ''}
                    </span>
                  </p>
                  <p className="text-xs text-white/80 mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#DCE7DC]" />
                    <span>{formData.locality}, {formData.city}</span>
                  </p>
                </div>
              </div>

              {/* Six-Photo Thumbnail Selector Strip */}
              <div className="p-3 bg-white border-b border-[#E9EBE6]">
                <div className="grid grid-cols-6 gap-2">
                  {Array.from({ length: 6 }).map((_, i) => {
                    const pUrl = formData.photos[i];
                    const isSelected = selectedPhotoIndex === i;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => pUrl && setSelectedPhotoIndex(i)}
                        className={`relative aspect-square rounded-xl overflow-hidden border transition-all ${
                          isSelected
                            ? 'ring-2 ring-[#345348] border-transparent scale-105'
                            : 'border-[#E9EBE6] hover:border-[#345348]/40 opacity-75 hover:opacity-100'
                        } ${!pUrl ? 'bg-[#F8F7F3] cursor-default' : 'cursor-pointer'}`}
                      >
                        {pUrl ? (
                          <img src={pUrl} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-[#858C87] font-mono">
                            0{i + 1}
                          </div>
                        )}
                        <span className="absolute bottom-0.5 right-0.5 text-[8px] font-mono px-1 rounded bg-white/90 text-[#252B28] border border-[#E9EBE6]">
                          {i + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-6 bg-white">
                <div className="flex items-center justify-between pb-4 border-b border-[#E9EBE6]">
                  <span className="text-xs text-[#858C87] font-bold uppercase tracking-wider">Target Budget</span>
                  <span className="text-base font-black text-[#252B28] font-display">
                    ₹{Number(formData.budget).toLocaleString('en-IN')}<span className="text-xs font-normal text-[#858C87]">/mo</span>
                  </span>
                </div>

                <div className="mt-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#345348] block mb-2">
                    Lifestyle Tags
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.interests.length > 0 ? (
                      formData.interests.map(t => (
                        <span
                          key={t}
                          className="text-[11px] font-medium bg-[#F4F5F1] text-[#252B28] px-2.5 py-1 rounded-lg border border-[#E9EBE6]"
                        >
                          #{t}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#858C87] italic">No tags selected</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Profile Completion Card */}
            <div className="p-5 rounded-3xl bg-white border border-[#E9EBE6] shadow-minimal-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#252B28] font-display flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#345348]" /> Profile Completion
                </span>
                <span className="text-xs font-black text-[#345348]">{completionPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F4F5F1] overflow-hidden border border-[#E9EBE6]">
                <div
                  className="h-full bg-[#345348] transition-all duration-500 rounded-full"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-[#858C87] mt-2">
                {formData.photos.filter(Boolean).length === 6
                  ? 'All 6 photographs uploaded! Optimal compatibility matching active.'
                  : `Uploaded ${formData.photos.filter(Boolean).length} of 6 photographs. Complete all 6 slots to unlock 100% visibility.`}
              </p>
            </div>

            {/* Tru-Nest Trust & Identity Verification Card */}
            <TrustVerificationCard
              userId={user?.id || ''}
              initialStatus={profile?.verification_status}
              isVerified={profile?.is_verified}
              onStatusUpdated={() => refreshProfile()}
            />

            {/* Live Selfie & ID Proof Verification (DPDP-Compliant) */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9EBE6] shadow-minimal-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#345348] text-white flex items-center justify-center shadow-sm">
                    <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#14221E]">
                      Live Selfie &amp; ID Proof
                    </h4>
                    <span className="text-[10px] text-[#5A6560]">
                      Authentic resident verification
                    </span>
                  </div>
                </div>

                {(profile as any)?.identity_verified ? (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#345348] border border-[#345348]/20 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#345348]" />
                    <span>Verified</span>
                  </span>
                ) : (profile as any)?.identity_verification_status === 'pending' ? (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>Pending Review</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#F8F7F3] text-[#858C87] border border-[#E9EBE6]">
                    Unverified
                  </span>
                )}
              </div>

              <p className="text-[11px] text-[#5A6560] leading-relaxed">
                Take a live front-camera selfie and upload your student or company ID. Encrypted in private storage and auto-purged upon approval.
              </p>

              {!(profile as any)?.identity_verified && (profile as any)?.identity_verification_status !== 'pending' && (
                <button
                  type="button"
                  onClick={() => setIsIdentityModalOpen(true)}
                  className="w-full py-2.5 rounded-2xl bg-[#345348] hover:bg-[#253D35] text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-minimal-xs active:scale-[0.98]"
                >
                  <Camera className="w-3.5 h-3.5 text-[#DCE7DC]" />
                  <span>Verify Identity (Selfie + ID) →</span>
                </button>
              )}
            </div>

            {/* Campus & Corporate Institutional Trust Card */}
            <InstitutionalVerificationCard
              userId={user?.id || ''}
              verifiedInstitution={profile?.verified_institution}
              onVerified={() => refreshProfile()}
            />
          </div>

          {/* Right Column: Editable Details */}
          <div className="lg:col-span-7 space-y-6">
            {/* Identity & Contact Details */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
              <h3 className="text-lg font-bold text-[#252B28] mb-5 font-display flex items-center gap-2">
                <User className="w-4 h-4 text-[#345348]" /> Basic Identity
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Full Name</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.name || 'Not provided'}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Phone Number</label>
                  {isEditing ? (
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.phone || 'Private / Not set'}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Profession</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.profession}
                      onChange={e => setFormData({ ...formData, profession: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.profession || 'Not set'}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Company / Institution</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.company}
                      onChange={e => setFormData({ ...formData, company: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.company || 'Not set'}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">About You (Bio)</label>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      value={formData.about}
                      onChange={e => setFormData({ ...formData, about: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm text-[#858C87] leading-relaxed px-1 py-1 italic">
                      {formData.about ? `"${formData.about}"` : 'No bio provided yet.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Housing & Location Preferences */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
              <h3 className="text-lg font-bold text-[#252B28] mb-5 font-display flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#345348]" /> Housing & Location
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Target City</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.city}
                      onChange={e => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.city}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Locality</label>
                  {isEditing ? (
                    <div>
                      <input
                        type="text"
                        value={formData.locality}
                        onChange={e => setFormData({ ...formData, locality: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs mb-2"
                      />
                      <div className="flex flex-wrap gap-1">
                        {puneLocalities.slice(0, 6).map(l => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => setFormData({ ...formData, locality: l })}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F4F5F1] hover:bg-[#E9EBE6] text-[#252B28] border border-[#E9EBE6]"
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.locality}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Target Monthly Budget (INR)</label>
                  {isEditing ? (
                    <input
                      type="number"
                      step="500"
                      value={formData.budget}
                      onChange={e => setFormData({ ...formData, budget: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#252B28] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">₹{Number(formData.budget).toLocaleString('en-IN')}/mo</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#252B28] block mb-1.5">Target Move-in Date</label>
                  {isEditing ? (
                    <DatePicker
                      value={formData.moveInDate}
                      onChange={v => setFormData({ ...formData, moveInDate: v })}
                      placeholder="Pick a move-in date"
                      min={isoDate()}
                    />
                  ) : (
                    <p className="text-sm font-bold text-[#252B28] px-1 py-1">{formData.moveInDate || 'Flexible'}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Daily Habits & Household Preferences */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
              <h3 className="text-lg font-bold text-[#252B28] mb-5 font-display flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#345348]" /> Daily Habits & Rhythms
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Clock className="w-3.5 h-3.5" /> Sleep Rhythm
                  </div>
                  {isEditing ? (
                    <select
                      value={formData.sleepSchedule}
                      onChange={e => setFormData({ ...formData, sleepSchedule: e.target.value as any })}
                      className="w-full mt-1.5 px-2 py-1.5 rounded-xl bg-white text-xs text-[#252B28] border border-[#E9EBE6] focus:outline-none"
                    >
                      <option value="Early bird">Early bird</option>
                      <option value="Regular">Regular</option>
                      <option value="Night owl">Night owl</option>
                    </select>
                  ) : (
                    <span className="text-xs sm:text-sm font-bold text-[#252B28] mt-1 block">
                      {formData.sleepSchedule}
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Sparkles className="w-3.5 h-3.5" /> Cleanliness
                  </div>
                  {isEditing ? (
                    <select
                      value={formData.cleanliness}
                      onChange={e => setFormData({ ...formData, cleanliness: e.target.value as any })}
                      className="w-full mt-1.5 px-2 py-1.5 rounded-xl bg-white text-xs text-[#252B28] border border-[#E9EBE6] focus:outline-none"
                    >
                      <option value="Neat">Neat</option>
                      <option value="Moderate">Moderate</option>
                      <option value="Relaxed">Relaxed</option>
                    </select>
                  ) : (
                    <span className="text-xs sm:text-sm font-bold text-[#252B28] mt-1 block">
                      {formData.cleanliness}
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Coffee className="w-3.5 h-3.5" /> Cooking
                  </div>
                  {isEditing ? (
                    <select
                      value={formData.cooking}
                      onChange={e => setFormData({ ...formData, cooking: e.target.value as any })}
                      className="w-full mt-1.5 px-2 py-1.5 rounded-xl bg-white text-xs text-[#252B28] border border-[#E9EBE6] focus:outline-none"
                    >
                      <option value="Regular">Regular</option>
                      <option value="Occasional">Occasional</option>
                      <option value="Rarely">Rarely</option>
                    </select>
                  ) : (
                    <span className="text-xs sm:text-sm font-bold text-[#252B28] mt-1 block">
                      {formData.cooking}
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Ban className="w-3.5 h-3.5" /> Smoking
                  </div>
                  {isEditing ? (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, smoking: !formData.smoking })}
                      className={`w-full mt-1.5 py-1.5 text-xs font-bold rounded-xl border transition ${
                        formData.smoking ? 'bg-[#345348] text-white border-[#345348]' : 'bg-white text-[#252B28] border-[#E9EBE6]'
                      }`}
                    >
                      {formData.smoking ? 'Yes' : 'No'}
                    </button>
                  ) : (
                    <span className="text-xs sm:text-sm font-bold text-[#252B28] mt-1 block">
                      {formData.smoking ? 'Yes' : 'No'}
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Wine className="w-3.5 h-3.5" /> Drinking
                  </div>
                  {isEditing ? (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, drinking: !formData.drinking })}
                      className={`w-full mt-1.5 py-1.5 text-xs font-bold rounded-xl border transition ${
                        formData.drinking ? 'bg-[#345348] text-white border-[#345348]' : 'bg-white text-[#252B28] border-[#E9EBE6]'
                      }`}
                    >
                      {formData.drinking ? 'Social' : 'No'}
                    </button>
                  ) : (
                    <span className="text-xs sm:text-sm font-bold text-[#252B28] mt-1 block">
                      {formData.drinking ? 'Social' : 'No'}
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Volume2 className="w-3.5 h-3.5" /> Noise Level
                  </div>
                  {isEditing ? (
                    <select
                      value={formData.noiseTolerance}
                      onChange={e => setFormData({ ...formData, noiseTolerance: e.target.value as any })}
                      className="w-full mt-1.5 px-2 py-1.5 rounded-xl bg-white text-xs text-[#252B28] border border-[#E9EBE6] focus:outline-none"
                    >
                      <option value="Quiet">Quiet</option>
                      <option value="Moderate">Moderate</option>
                      <option value="Lively">Lively</option>
                    </select>
                  ) : (
                    <span className="text-xs sm:text-sm font-bold text-[#252B28] mt-1 block">
                      {formData.noiseTolerance}
                    </span>
                  )}
                </div>
              </div>

              {/* Editable Interests in Edit Mode */}
              {isEditing && (
                <div className="mt-6 pt-5 border-t border-[#E9EBE6]">
                  <label className="text-xs font-bold text-[#252B28] block mb-2">
                    Select Lifestyle Interests ({formData.interests.length} selected)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {availableInterests.map(interest => {
                      const selected = formData.interests.includes(interest);
                      return (
                        <button
                          key={interest}
                          type="button"
                          onClick={() => toggleInterest(interest)}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition border shadow-minimal-xs ${
                            selected
                              ? 'bg-[#345348] text-white border-[#345348]'
                              : 'bg-[#F4F5F1] text-[#252B28] border-[#E9EBE6] hover:bg-[#E9EBE6]'
                          }`}
                        >
                          #{interest}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Selfie & ID Proof Verification Modal */}
      <IdentityVerificationModal
        isOpen={isIdentityModalOpen}
        onClose={() => setIsIdentityModalOpen(false)}
        userId={user?.id || ''}
        onVerificationSubmitted={() => refreshProfile()}
      />

      {/* Trust & Safety Admin Review Queue Modal */}
      {profile?.is_admin && (
        <AdminReviewQueueModal
          isOpen={isAdminQueueOpen}
          onClose={() => setIsAdminQueueOpen(false)}
          onSubmissionReviewed={() => refreshProfile()}
        />
      )}
    </div>
  );
};

export default MyProfilePage;
