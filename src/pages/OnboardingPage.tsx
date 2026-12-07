import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  GraduationCap,
  Sparkles,
  Camera,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Calendar,
  Building2,
  AlertCircle,
  Briefcase,
  ShieldCheck,
  Heart,
  Plus,
  X,
  Sliders,
  Check,
  Home,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { profileService } from '../services/profileService';
import PhotoGalleryUploader from '../components/PhotoGalleryUploader';
import { playTap, playSuccess } from '../utils/soundEngine';
import BrandLogo from '../components/BrandLogo';
import EntryGatewayModal from '../components/EntryGatewayModal';
import DatePicker, { isoDate } from '../components/common/DatePicker';

const STEPS = [
  { id: 1, title: 'Identity & Match Preferences', icon: User },
  { id: 2, title: 'Likes, Wants & Dealbreakers', icon: Sparkles },
  { id: 3, title: '3 Words, Photos & Bio', icon: Camera },
];

const PUNE_MICRO_CORRIDORS = [
  { label: 'Viman Nagar · Lohegaon', value: 'Viman Nagar · Lohegaon', hint: 'Near Symbiosis, Airport, Phoenix Mall' },
  { label: 'Kharadi · EON IT Park', value: 'Kharadi · EON IT Park', hint: 'Near EON Free Zone, Barclays, UBS' },
  { label: 'Hinjawadi · Wakad', value: 'Hinjawadi · Wakad', hint: 'Near Rajiv Gandhi Infotech Park, Wipro, Infosys' },
  { label: 'Baner · Balewadi', value: 'Baner · Balewadi', hint: 'High-Street cafes, Veritas, quick Mumbai bypass' },
  { label: 'Koregaon Park · Kalyani Nagar', value: 'Koregaon Park · Kalyani Nagar', hint: 'Lifestyle district, dining, co-working hub' },
];

// Curated 3-word vibe cloud
const CURATED_VIBE_WORDS = [
  'Calm',
  'Driven',
  'Foodie',
  'Minimalist',
  'Night-Owl',
  'Techie',
  'Bookworm',
  'Gym-Rat',
  'Clean-Freak',
  'Easygoing',
  'Creative',
  'Ambivert',
  'Plant-Parent',
  'Gamer',
];

// Step 2 Chip Groups
const VIBE_LIKES = [
  'Early Riser',
  'Night Owl',
  'Home Cooking',
  'Weekend Hosting',
  'WFH Quiet Hours',
  'Fitness & Running',
  'Pet Friendly',
];

const WHAT_I_WANT = [
  'Clean Common Areas',
  'Shared Cook/Maid',
  'Split Groceries',
  'Chill & Independent',
  'Social & Hangouts',
  'Non-Smoker',
];

const HARD_DEALBREAKERS = [
  'No Indoor Smoking',
  'No Loud Late-Night Parties',
  'No Unannounced Overnight Guests',
  'Strict Veg Kitchen',
  'No Pets',
];

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, refreshProfile } = useAuth();

  const [currentStep, setCurrentStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gatewayOpen, setGatewayOpen] = useState(false);

  // Custom 1-word tag state
  const [customTagInput, setCustomTagInput] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    // Step 1: Identity & Preferences
    name: '',
    dateOfBirth: '',
    phone: '',
    city: 'Pune',
    locality: 'Baner · Balewadi',
    budget: '22000',
    gender: 'prefer_not_to_say' as 'male' | 'female' | 'non-binary' | 'prefer_not_to_say',
    preferredGender: 'any' as 'male' | 'female' | 'any',
    profession: '',
    company: '',
    moveInDate: '2026-12-01',

    // Step 2: Likes, Wants & Dealbreakers
    myVibe: ['Early Riser', 'Home Cooking'] as string[],
    whatIWant: ['Clean Common Areas', 'Shared Cook/Maid'] as string[],
    dealbreakers: ['No Indoor Smoking', 'No Loud Late-Night Parties'] as string[],

    // Step 3: Describe in 3 Words, Photos & Bio
    threeWords: ['Calm', 'Techie', 'Minimalist'] as string[],
    about: '',
    imageUrl: '',
    photos: ['', '', '', '', '', ''] as string[],
  });

  // Populate from existing user / profile if available
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: prev.name || user.user_metadata?.full_name || '',
      }));
    }
    if (profile) {
      const matchPrefs = (profile as any).match_preferences || {};
      setFormData(prev => ({
        ...prev,
        name: profile.name || prev.name,
        city: profile.city || prev.city,
        locality: profile.locality || prev.locality,
        budget: profile.budget ? String(profile.budget) : prev.budget,
        profession: profile.profession || prev.profession,
        company: profile.company || prev.company,
        about: profile.about || prev.about,
        imageUrl: profile.image_url || prev.imageUrl,
        phone: profile.phone || prev.phone,
        dateOfBirth: profile.date_of_birth || prev.dateOfBirth,
        moveInDate: profile.move_in_date || prev.moveInDate,
        gender: (profile.gender as any) || prev.gender,
        preferredGender: ((profile as any).preferred_gender as any) || prev.preferredGender,
        threeWords:
          (profile as any).three_words && (profile as any).three_words.length > 0
            ? (profile as any).three_words.slice(0, 3)
            : prev.threeWords,
        myVibe: Array.isArray(matchPrefs.my_vibe) && matchPrefs.my_vibe.length > 0 ? matchPrefs.my_vibe : prev.myVibe,
        whatIWant: Array.isArray(matchPrefs.what_i_want) && matchPrefs.what_i_want.length > 0 ? matchPrefs.what_i_want : prev.whatIWant,
        dealbreakers: Array.isArray(matchPrefs.dealbreakers) && matchPrefs.dealbreakers.length > 0 ? matchPrefs.dealbreakers : prev.dealbreakers,
        photos:
          profile.photos && profile.photos.length === 6
            ? profile.photos
            : profile.photos && profile.photos.length > 0
            ? Array.from({ length: 6 }, (_, i) => profile.photos![i] || '')
            : prev.photos,
      }));
    }
  }, [user, profile]);

  // Handle SixPhotoUploader updates
  const handlePhotosChange = (updatedPhotos: string[]) => {
    setFormData(prev => ({
      ...prev,
      photos: updatedPhotos,
      imageUrl: updatedPhotos[0] || prev.imageUrl,
    }));
  };

  // Toggle helpers with sound
  const toggleVibe = (item: string) => {
    playTap();
    setFormData(prev => {
      const exists = prev.myVibe.includes(item);
      return {
        ...prev,
        myVibe: exists ? prev.myVibe.filter(v => v !== item) : [...prev.myVibe, item],
      };
    });
  };

  const toggleWant = (item: string) => {
    playTap();
    setFormData(prev => {
      const exists = prev.whatIWant.includes(item);
      return {
        ...prev,
        whatIWant: exists ? prev.whatIWant.filter(w => w !== item) : [...prev.whatIWant, item],
      };
    });
  };

  const toggleDealbreaker = (item: string) => {
    playTap();
    setFormData(prev => {
      const exists = prev.dealbreakers.includes(item);
      return {
        ...prev,
        dealbreakers: exists ? prev.dealbreakers.filter(d => d !== item) : [...prev.dealbreakers, item],
      };
    });
  };

  // 3-word exact selection handler
  const handleToggleWord = (word: string) => {
    playTap();
    setFormData(prev => {
      const exists = prev.threeWords.includes(word);
      if (exists) {
        return {
          ...prev,
          threeWords: prev.threeWords.filter(w => w !== word),
        };
      }
      if (prev.threeWords.length >= 3) {
        setErrorMessage('Exactly 3 signature vibe words are permitted. Deselect one word to replace it.');
        setTimeout(() => setErrorMessage(null), 3000);
        return prev;
      }
      return {
        ...prev,
        threeWords: [...prev.threeWords, word],
      };
    });
  };

  const handleAddCustomWord = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customTagInput.trim().replace(/[^a-zA-Z0-9-]/g, '');
    if (!clean) return;
    if (clean.length > 18) {
      setErrorMessage('Custom tag must be under 18 characters.');
      return;
    }
    if (formData.threeWords.includes(clean)) {
      setCustomTagInput('');
      return;
    }
    if (formData.threeWords.length >= 3) {
      setErrorMessage('You already selected 3 words. Deselect one word to add your custom tag.');
      return;
    }
    playTap();
    setFormData(prev => ({
      ...prev,
      threeWords: [...prev.threeWords, clean],
    }));
    setCustomTagInput('');
    setErrorMessage(null);
  };

  // Navigation handlers
  const handleNext = () => {
    playTap();
    setErrorMessage(null);

    // Step 1 Validation
    if (currentStep === 1) {
      if (!formData.name.trim()) {
        setErrorMessage('Please enter your full name.');
        return;
      }
      if (!formData.profession.trim()) {
        setErrorMessage('Please enter your profession, company, or college.');
        return;
      }
      if (!formData.locality.trim()) {
        setErrorMessage('Please select your preferred Pune micro-corridor.');
        return;
      }
      if (!formData.budget || Number(formData.budget) <= 0) {
        setErrorMessage('Please specify your monthly rent budget.');
        return;
      }
    }

    // Step 2 Validation
    if (currentStep === 2) {
      if (formData.myVibe.length === 0) {
        setErrorMessage('Please select at least 1 vibe highlight.');
        return;
      }
      if (formData.whatIWant.length === 0) {
        setErrorMessage('Please select at least 1 quality you want in a flatmate.');
        return;
      }
    }

    if (currentStep < 3) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    playTap();
    setErrorMessage(null);
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Final Onboarding Submission
  const handleCompleteOnboarding = async () => {
    if (!user) {
      setErrorMessage('You must be signed in to complete onboarding.');
      return;
    }

    // Step 3 Validation: Exact 3 Words Guard
    if (formData.threeWords.length !== 3) {
      setErrorMessage(`Please select exactly 3 vibe words (${formData.threeWords.length}/3 selected).`);
      return;
    }

    // Mandatory Six-Photo Guard
    const uploadedPhotosCount = formData.photos.filter(Boolean).length;
    if (uploadedPhotosCount < 6) {
      setErrorMessage(
        `All 6 photographs are mandatory (${uploadedPhotosCount}/6 uploaded). Please upload 3 portraits and 3 lifestyle shots.`
      );
      return;
    }

    if (!formData.about.trim()) {
      setErrorMessage('Please write a short bio about yourself.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      // 1. Calculate age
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
      }

      // 2. Synthesize compatibility engine lifestyle inputs from Step 2 choices
      const sleepSchedule = formData.myVibe.includes('Early Riser')
        ? 'Early bird'
        : formData.myVibe.includes('Night Owl')
        ? 'Night owl'
        : 'Regular';

      const cleanliness = formData.whatIWant.includes('Clean Common Areas') ? 'Neat' : 'Moderate';
      const cooking = formData.myVibe.includes('Home Cooking') ? 'Regular' : 'Occasional';
      const smoking = !formData.dealbreakers.includes('No Indoor Smoking');
      const pets = !formData.dealbreakers.includes('No Pets') && formData.myVibe.includes('Pet Friendly');
      const guests = !formData.dealbreakers.includes('No Unannounced Overnight Guests');

      // 3. Persist Profile Row to Supabase
      const primaryPhoto = formData.photos[0] || formData.imageUrl || null;
      const profileSuccess = await profileService.updateProfile(user.id, {
        name: formData.name.trim(),
        city: formData.city,
        locality: formData.locality,
        budget: Number(formData.budget),
        profession: formData.profession.trim(),
        company: formData.company.trim() || null,
        date_of_birth: formData.dateOfBirth || null,
        age: calculatedAge,
        gender: formData.gender,
        preferred_gender: formData.preferredGender,
        phone: formData.phone.trim() || null,
        move_in_date: formData.moveInDate || null,
        about: formData.about.trim(),
        image_url: primaryPhoto,
        photos: formData.photos,
        photo_urls: formData.photos,
        interests: [...formData.threeWords, ...formData.myVibe.slice(0, 3)],
        three_words: formData.threeWords,
        role_mode: 'seeker',
        has_room: false,
        match_preferences: {
          my_vibe: formData.myVibe,
          what_i_want: formData.whatIWant,
          dealbreakers: formData.dealbreakers,
        },
        onboarding_completed: true,
      } as any);

      // 4. Persist Lifestyle Preferences to Supabase
      const lifestyleSuccess = await profileService.updateLifestyle(user.id, {
        sleep_schedule: sleepSchedule as any,
        cleanliness: cleanliness as any,
        cooking: cooking as any,
        smoking,
        drinking: false,
        pets,
        guests,
        parties: !formData.dealbreakers.includes('No Loud Late-Night Parties'),
        noise_tolerance: formData.myVibe.includes('WFH Quiet Hours') ? 'Quiet' : 'Moderate',
        food_preference: formData.dealbreakers.includes('Strict Veg Kitchen') ? 'Vegetarian' : 'Any',
        tags: formData.threeWords,
      });

      if (!profileSuccess || !lifestyleSuccess) {
        setErrorMessage('Failed to persist onboarding data. Please check your connection and try again.');
        setSaving(false);
        return;
      }

      playSuccess();
      await refreshProfile();
      setSaving(false);
      navigate('/discover');
    } catch (err: any) {
      console.error('Error completing onboarding:', err);
      setSaving(false);
      setErrorMessage(err.message || 'An unexpected error occurred while saving profile.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#14221E] py-8 sm:py-12 px-4 selection:bg-[#DCE7DC] selection:text-[#14221E]">
      <div className="max-w-2xl mx-auto">
        {/* ========================================================= */}
        {/* TOP EDITORIAL HEADER & DUAL-PATH ROLE SWITCHER            */}
        {/* ========================================================= */}
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#14221E]/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-white border border-[#14221E]/10 flex items-center justify-center shadow-minimal-xs">
              <BrandLogo size={16} theme="light" />
            </div>
            <div>
              <span className="text-xs font-bold tracking-wider uppercase text-[#345348] block">
                Tru-Nest Pune · Guided Match
              </span>
              <span className="text-[11px] text-[#5A6560]">3-Step Lifestyle Profile</span>
            </div>
          </div>

          {/* Quick Dual-Path Switcher CTA */}
          <button
            type="button"
            onClick={() => {
              playTap();
              setGatewayOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DCE7DC] hover:bg-[#cde0cd] text-[#345348] text-[11px] font-bold border border-[#345348]/20 transition shadow-minimal-xs active:scale-95"
            title="Have a room to fill? List space"
          >
            <Building2 className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
            <span className="hidden sm:inline">Have a Room? List Property →</span>
            <span className="sm:hidden">List Space →</span>
          </button>
        </div>

        {/* ========================================================= */}
        {/* ANIMATED TOP PROGRESS BAR (1 of 3 -> 3 of 3)             */}
        {/* ========================================================= */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-semibold mb-2">
            <span className="text-[#14221E] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#345348]" />
              <span>Step {currentStep} of 3: {STEPS[currentStep - 1].title}</span>
            </span>
            <span className="text-[#345348] font-mono font-bold">
              {Math.round((currentStep / 3) * 100)}%
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-[#E9EBE6] overflow-hidden p-0.5">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#345348] to-[#14221E]"
              initial={{ width: '33%' }}
              animate={{ width: `${(currentStep / 3) * 100}%` }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            />
          </div>

          {/* Step Pill Indicators */}
          <div className="grid grid-cols-3 gap-2 mt-3">
            {STEPS.map(s => {
              const Icon = s.icon;
              const isActive = s.id === currentStep;
              const isPast = s.id < currentStep;
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-1.5 py-1 px-2 rounded-lg text-[11px] transition-colors ${
                    isActive
                      ? 'bg-white border border-[#345348] text-[#345348] font-bold shadow-minimal-xs'
                      : isPast
                      ? 'text-[#345348] font-medium'
                      : 'text-[#858C87]'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] shrink-0 ${
                      isPast
                        ? 'bg-[#345348] text-white'
                        : isActive
                        ? 'bg-[#DCE7DC] text-[#345348]'
                        : 'bg-[#E9EBE6] text-[#858C87]'
                    }`}
                  >
                    {isPast ? <Check className="w-2.5 h-2.5" /> : s.id}
                  </div>
                  <span className="truncate">{s.title.split('&')[0].trim()}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Error Banner */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 rounded-2xl bg-[#FFF5F5] border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2.5 shadow-minimal-xs"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================= */}
        {/* STEP WORKSPACES                                           */}
        {/* ========================================================= */}
        <div className="bg-white rounded-[32px] border border-[#14221E]/[0.08] p-6 sm:p-8 shadow-[0_4px_24px_-8px_rgba(20,34,30,0.06)]">
          {/* STEP 1: IDENTITY & MATCH PREFERENCES */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/15 text-[#345348] text-[11px] font-bold uppercase tracking-wider mb-2">
                  <User className="w-3 h-3" /> Step 1 of 3 · Identity &amp; Target Corridor
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-black text-[#14221E]">
                  Who are you, and where in Pune?
                </h2>
                <p className="text-xs sm:text-sm text-[#5A6560] mt-1 leading-relaxed">
                  Tell us your identity and housing preferences so we can match you with compatible residents.
                </p>
              </div>

              {/* Full Name & Profession */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#14221E] block mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Atharav Balotra"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#14221E] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#14221E] block mb-1.5">Profession or College *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Software Engineer · Infosys"
                    value={formData.profession}
                    onChange={e => setFormData({ ...formData, profession: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#14221E] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs"
                  />
                </div>
              </div>

              {/* Gender & Preferred Flatmate Gender (Tactile Pills) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#14221E]/[0.06]">
                {/* User's Gender */}
                <div>
                  <label className="text-xs font-bold text-[#14221E] block mb-2">My Gender</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Male', val: 'male' },
                      { label: 'Female', val: 'female' },
                      { label: 'Non-binary', val: 'non-binary' },
                    ].map(g => (
                      <button
                        key={g.val}
                        type="button"
                        onClick={() => {
                          playTap();
                          setFormData({ ...formData, gender: g.val as any });
                        }}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition text-center active:scale-95 ${
                          formData.gender === g.val
                            ? 'bg-[#345348] text-white border-[#345348] shadow-minimal-xs'
                            : 'bg-[#F8F7F3] border-[#E9EBE6] text-[#5A6560] hover:bg-[#E9EBE6]'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preferred Flatmate Gender */}
                <div>
                  <label className="text-xs font-bold text-[#14221E] block mb-2">Flatmate Gender Preference</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Male', val: 'male' },
                      { label: 'Female', val: 'female' },
                      { label: 'Any Gender', val: 'any' },
                    ].map(pg => (
                      <button
                        key={pg.val}
                        type="button"
                        onClick={() => {
                          playTap();
                          setFormData({ ...formData, preferredGender: pg.val as any });
                        }}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition text-center active:scale-95 ${
                          formData.preferredGender === pg.val
                            ? 'bg-[#345348] text-white border-[#345348] shadow-minimal-xs'
                            : 'bg-[#F8F7F3] border-[#E9EBE6] text-[#5A6560] hover:bg-[#E9EBE6]'
                        }`}
                      >
                        {pg.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Target Pune Micro-Corridor */}
              <div className="pt-2 border-t border-[#14221E]/[0.06]">
                <label className="text-xs font-bold text-[#14221E] block mb-2">
                  Target Pune Micro-Corridor *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PUNE_MICRO_CORRIDORS.map(corridor => {
                    const isSelected = formData.locality === corridor.value;
                    return (
                      <button
                        key={corridor.value}
                        type="button"
                        onClick={() => {
                          playTap();
                          setFormData({ ...formData, locality: corridor.value });
                        }}
                        className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-[#DCE7DC]/60 border-[#345348] shadow-minimal-xs'
                            : 'bg-[#F8F7F3] border-[#E9EBE6] hover:bg-white hover:border-[#345348]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-bold ${isSelected ? 'text-[#14221E]' : 'text-[#243B35]'}`}>
                            {corridor.label}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#345348]" />}
                        </div>
                        <span className="text-[10px] text-[#5A6560] block mt-0.5 leading-snug">
                          {corridor.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Monthly Budget Range with tabular-nums */}
              <div className="p-4 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6]">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-bold text-[#14221E]">Target Monthly Budget Share</label>
                  <span className="text-lg font-black text-[#14221E] font-serif tabular-nums">
                    ₹{Number(formData.budget).toLocaleString('en-IN')}
                    <span className="text-xs font-normal text-[#5A6560]"> / month</span>
                  </span>
                </div>
                <input
                  type="range"
                  min="6000"
                  max="60000"
                  step="1000"
                  value={formData.budget}
                  onChange={e => setFormData({ ...formData, budget: e.target.value })}
                  className="w-full accent-[#345348] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#858C87] mt-1 font-mono">
                  <span>₹6,000</span>
                  <span>₹25,000</span>
                  <span>₹60,000+</span>
                </div>
              </div>

              {/* Date of Birth & Move-In Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-[#14221E] block mb-1.5">Date of Birth</label>
                  <DatePicker
                    mode="birthday"
                    value={formData.dateOfBirth}
                    onChange={v => setFormData({ ...formData, dateOfBirth: v })}
                    placeholder="When were you born?"
                    min={isoDate(100)}
                    max={isoDate(16)}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#14221E] block mb-1.5">Target Move-in Date</label>
                  <DatePicker
                    value={formData.moveInDate}
                    onChange={v => setFormData({ ...formData, moveInDate: v })}
                    placeholder="Pick a move-in date"
                    min={isoDate(0)}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 2: LIKES, WANTS & HARD DEALBREAKERS */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/15 text-[#345348] text-[11px] font-bold uppercase tracking-wider mb-2">
                  <Sparkles className="w-3 h-3" /> Step 2 of 3 · Living Rhythms &amp; Alignment
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-black text-[#14221E]">
                  Likes, Wants &amp; Hard Dealbreakers
                </h2>
                <p className="text-xs sm:text-sm text-[#5A6560] mt-1 leading-relaxed">
                  Honest living habits prevent future friction. Select what describes your rhythm, what you expect, and non-negotiables.
                </p>
              </div>

              {/* Group 1: What I Like / My Vibe */}
              <div className="p-5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#345348] flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-[#345348]" />
                    <span>1. What I Like · My Living Vibe</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#5A6560]">
                    {formData.myVibe.length} selected
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6560]">Select the everyday habits that characterize your lifestyle.</p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {VIBE_LIKES.map(item => {
                    const isSelected = formData.myVibe.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleVibe(item)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#345348] text-white border-[#345348] shadow-minimal-xs'
                            : 'bg-white border-[#E9EBE6] text-[#243B35] hover:border-[#345348]/40'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#DCE7DC]" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group 2: What I Want in a Flatmate */}
              <div className="p-5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#345348] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#345348]" />
                    <span>2. What I Want in a Flatmate</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#5A6560]">
                    {formData.whatIWant.length} selected
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6560]">Qualities and household arrangements that make living together smooth.</p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {WHAT_I_WANT.map(item => {
                    const isSelected = formData.whatIWant.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleWant(item)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#14221E] text-white border-[#14221E] shadow-minimal-xs'
                            : 'bg-white border-[#E9EBE6] text-[#243B35] hover:border-[#14221E]/40'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#DCE7DC]" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group 3: Hard Dealbreakers */}
              <div className="p-5 rounded-2xl bg-[#FFFBF7] border border-[#F0E6D8] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C47A55] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-[#C47A55]" />
                    <span>3. Hard Dealbreakers · Strict Non-Negotiables</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#C47A55]">
                    {formData.dealbreakers.length} active
                  </span>
                </div>
                <p className="text-[11px] text-[#858C87]">Matches violating these criteria will be flagged or deprioritized in compatibility scoring.</p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {HARD_DEALBREAKERS.map(item => {
                    const isSelected = formData.dealbreakers.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleDealbreaker(item)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#C47A55] text-white border-[#C47A55] shadow-minimal-xs'
                            : 'bg-white border-[#F0E6D8] text-[#5A6560] hover:border-[#C47A55]/50'
                        }`}
                      >
                        {isSelected && <X className="w-3.5 h-3.5 text-white" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 3: "DESCRIBE YOURSELF IN 3 WORDS", PHOTOS & BIO */}
          {currentStep === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/15 text-[#345348] text-[11px] font-bold uppercase tracking-wider mb-2">
                  <Camera className="w-3 h-3" /> Step 3 of 3 · 3 Words, Photos &amp; Bio
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-black text-[#14221E]">
                  Describe Yourself in 3 Words
                </h2>
                <p className="text-xs sm:text-sm text-[#5A6560] mt-1 leading-relaxed">
                  Your 3 words appear prominently as signature editorial pills across Pune Discovery.
                </p>
              </div>

              {/* Exact 3-Word Cloud Selector */}
              <div className="p-5 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#345348]">
                    Signature Vibe Cloud
                  </span>
                  <span
                    className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border transition-colors ${
                      formData.threeWords.length === 3
                        ? 'bg-[#DCE7DC] text-[#345348] border-[#345348]/30'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {formData.threeWords.length} / 3 selected {formData.threeWords.length === 3 && '✓'}
                  </span>
                </div>

                {/* Selected Pill Badges Preview */}
                <div className="flex flex-wrap gap-2 min-h-[38px] p-2.5 rounded-xl bg-white border border-[#E9EBE6] items-center">
                  {formData.threeWords.length === 0 ? (
                    <span className="text-xs text-[#858C87] italic">
                      Pick 3 signature words from below or add a custom keyword...
                    </span>
                  ) : (
                    formData.threeWords.map(word => (
                      <span
                        key={word}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/20 text-xs font-bold text-[#14221E] shadow-minimal-xs"
                      >
                        <span>{word}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleWord(word)}
                          className="hover:text-red-600 transition"
                          title="Remove word"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Curated Word Cloud */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {CURATED_VIBE_WORDS.map(word => {
                    const isSelected = formData.threeWords.includes(word);
                    return (
                      <button
                        key={word}
                        type="button"
                        onClick={() => handleToggleWord(word)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all active:scale-95 ${
                          isSelected
                            ? 'bg-[#345348] text-white border-[#345348] shadow-minimal-xs'
                            : 'bg-white border-[#E9EBE6] text-[#243B35] hover:border-[#345348]/40'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>

                {/* Add Custom Word Input */}
                <form onSubmit={handleAddCustomWord} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Add custom 1-word tag (e.g. Architect)"
                    value={customTagInput}
                    onChange={e => setCustomTagInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E9EBE6] text-xs text-[#14221E] focus:outline-none focus:border-[#345348]"
                  />
                  <button
                    type="submit"
                    disabled={formData.threeWords.length >= 3 || !customTagInput.trim()}
                    className="px-3 py-2 rounded-xl bg-[#345348] text-white text-xs font-bold hover:bg-[#243B35] disabled:opacity-40 transition shadow-minimal-xs flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>
              </div>

              {/* LIVE DISCOVERY PREVIEW BADGE */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#DCE7DC]/40 to-white border border-[#345348]/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#DCE7DC] overflow-hidden border border-[#345348]/20 shrink-0 flex items-center justify-center text-[#345348] font-bold">
                    {formData.photos[0] ? (
                      <img src={formData.photos[0]} alt="Avatar preview" className="w-full h-full object-cover" />
                    ) : (
                      formData.name.charAt(0) || 'R'
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#14221E] block">
                      {formData.name || 'Your Name'} · {formData.profession || 'Pune Resident'}
                    </span>
                    <span className="text-[11px] text-[#5A6560] block font-mono">
                      {formData.locality} · ₹{Number(formData.budget).toLocaleString('en-IN')}/mo
                    </span>
                  </div>
                </div>

                {/* The 3 Words Pills */}
                <div className="hidden sm:flex flex-wrap gap-1.5 justify-end">
                  {formData.threeWords.map(w => (
                    <span key={w} className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCE7DC] text-[#14221E] border border-[#345348]/20">
                      {w}
                    </span>
                  ))}
                </div>
              </div>

              {/* MANDATORY SIX-PHOTO SYSTEM */}
              <div className="pt-2 border-t border-[#14221E]/[0.06]">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-[#14221E]">
                    Mandatory 6 Photographs *
                  </label>
                  <span className="text-[11px] text-[#5A6560]">
                    {formData.photos.filter(Boolean).length} / 6 uploaded
                  </span>
                </div>
                <PhotoGalleryUploader
                  photos={formData.photos}
                  onChange={handlePhotosChange}
                  userId={user?.id || 'demo-user'}
                />
              </div>

              {/* SHORT BIO / ABOUT */}
              <div>
                <label className="text-xs font-bold text-[#14221E] block mb-1.5">
                  About Yourself &amp; Flatmate Rhythm *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Share a short introduction: what you do, your weekday routine, and what makes a great co-living dynamic..."
                  value={formData.about}
                  onChange={e => setFormData({ ...formData, about: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6] text-sm text-[#14221E] placeholder-[#858C87] focus:outline-none focus:border-[#345348] focus:bg-white transition shadow-minimal-xs resize-none"
                />
              </div>
            </motion.div>
          )}

          {/* ========================================================= */}
          {/* BOTTOM CONTROLS & ACTIONS                                 */}
          {/* ========================================================= */}
          <div className="mt-8 pt-6 border-t border-[#14221E]/10 flex items-center justify-between">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={saving}
                className="px-5 py-2.5 rounded-full border border-[#14221E]/15 hover:bg-[#F8F7F3] text-xs font-bold text-[#14221E] transition flex items-center gap-1.5 active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setGatewayOpen(true)}
                className="text-xs font-semibold text-[#5A6560] hover:text-[#14221E] transition flex items-center gap-1"
              >
                <span>Switch to Host flow</span>
              </button>
            )}

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-3 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-bold transition flex items-center gap-2 shadow-minimal-xs active:scale-95"
              >
                <span>Continue to Step {currentStep + 1}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#DCE7DC]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCompleteOnboarding}
                disabled={saving || formData.threeWords.length !== 3}
                className="px-8 py-3.5 rounded-full bg-gradient-to-r from-[#345348] to-[#14221E] hover:from-[#243B35] hover:to-[#0A1210] text-white text-xs font-bold transition flex items-center gap-2 shadow-minimal-md disabled:opacity-50 active:scale-95"
              >
                {saving ? (
                  <span>Saving Guided Profile...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#DCE7DC]" />
                    <span>Complete &amp; Find Matches</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dual-Path Gateway Modal (Openable at any time) */}
      <EntryGatewayModal
        isOpen={gatewayOpen}
        onClose={() => setGatewayOpen(false)}
        onSelectPath={path => {
          if (path === 'host') {
            navigate('/explore?action=list-room');
          }
        }}
      />
    </div>
  );
};

export default OnboardingPage;
