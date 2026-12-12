import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import ActiveStatus from '../components/common/ActiveStatus';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  MessageCircle,
  ShieldCheck,
  MapPin,
  Wallet,
  Moon,
  Sparkles,
  Coffee,
  ArrowLeft,
  Share2,
  Check,
  Building,
  Building2,
  UserCheck,
  Clock,
  Dog,
  Ban,
  Wine,
  Loader2,
  UserX,
  FileCheck2,
  Calendar,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { profileService, type ProfileRow, type LifestyleRow } from '../services/profileService';
import { matchingService } from '../services/matchingService';
import DemoTag from '../components/common/DemoTag';
import { isDemoProfile } from '../data/sampleData';
import { ResidentDossierCard } from '../components/discovery/ResidentDossierCard';
import { InstitutionalVerificationCard } from '../components/profile/InstitutionalVerificationCard';
import { TrustBadgeStrip, formatFaceDate } from '../components/TrustBadgeStrip';
import { isFaceVerifiedProfile } from '../services/faceVerificationService';
import { playNotificationChime } from '../utils/soundEffects';

const ProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();

  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [lifestyle, setLifestyle] = useState<LifestyleRow | null>(null);
  const [loading, setLoading] = useState(true);

  const [liked, setLiked] = useState(false);
  /** This person liked me and I haven't liked or passed them yet (server check). */
  const [likesMe, setLikesMe] = useState(false);
  const [deciding, setDeciding] = useState<'like' | 'pass' | null>(null);
  const [matched, setMatched] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadProfileData = useCallback(() => {
    if (!id) return;
    Promise.all([
      profileService.getProfile(id),
      profileService.getLifestyle(id),
    ]).then(([prof, life]) => {
      setProfile(prof);
      setLifestyle(life);
    });
  }, [id]);

  useEffect(() => {
    if (!id || !user || id === user.id) {
      setLikesMe(false);
      return;
    }
    let isMounted = true;
    matchingService.getLikesYou(user.id).then(list => {
      if (isMounted) setLikesMe(list.some(l => l.profile.id === id));
    });
    return () => {
      isMounted = false;
    };
  }, [id, user]);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);

    Promise.all([
      profileService.getProfile(id),
      profileService.getLifestyle(id),
    ])
      .then(([prof, life]) => {
        if (isMounted) {
          setProfile(prof);
          setLifestyle(life);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error('Error fetching profile:', err);
        if (isMounted) {
          setProfile(null);
          setLifestyle(null);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-[#F8F7F3] flex flex-col items-center justify-center py-12 px-4">
        <div className="w-full max-w-[440px] aspect-[3/4] rounded-[28px] shimmer-mask border border-[#252B28]/[0.08]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-[#F8F7F3] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-white border border-[#E9EBE6] shadow-minimal-sm flex items-center justify-center text-[#858C87] mb-4">
          <UserX className="w-8 h-8 opacity-60" />
        </div>
        <h2 className="text-2xl font-bold font-serif text-[#252B28]">Resident Profile Not Found</h2>
        <p className="text-xs sm:text-sm text-[#858C87] max-w-sm mt-2 mb-6 leading-relaxed">
          The requested resident profile does not exist or has been removed. Tru-Nest displays only verified registered accounts.
        </p>
        <Link
          to="/discover"
          className="px-5 py-2.5 rounded-xl bg-[#345348] hover:bg-[#243B35] text-white text-xs font-semibold shadow-minimal-xs transition"
        >
          Discover Flatmates
        </Link>
      </div>
    );
  }

  const compat = matchingService.calculateFromRows(
    myProfile,
    myLifestyle,
    profile,
    lifestyle
  );

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setToastMessage('Profile link copied to clipboard');
    setTimeout(() => {
      setCopiedLink(false);
      setToastMessage(null);
    }, 2500);
  };

  const handleLikeToggle = async () => {
    if (!user) {
      setToastMessage('Please sign in to connect with this resident.');
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    const nextLiked = !liked;
    setLiked(nextLiked);

    if (nextLiked) {
      playNotificationChime();
      const res = await matchingService.likeUser(user.id, profile.id, compat.overall);
      if (res.isMutual) {
        setToastMessage(`Mutual match! You and ${profile.name} are connected.`);
      } else {
        setToastMessage(`Connected with ${profile.name}.`);
      }
    } else {
      setToastMessage(`Removed ${profile.name} from favorites.`);
    }
    setTimeout(() => setToastMessage(null), 2500);
  };

  const showToast = (text: string) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Answer someone who liked me. A pass is silent: they're never told.
  const answerLike = async (choice: 'like' | 'pass') => {
    if (!user || deciding) return;
    setDeciding(choice);
    if (choice === 'like') {
      const res = await matchingService.likeUser(user.id, profile.id, compat.overall);
      setDeciding(null);
      if (!res.success) return showToast('Couldn’t save that. Please try again.');
      setLikesMe(false);
      setLiked(true);
      playNotificationChime();
      if (res.isMutual) setMatched(true);
      showToast(res.isMutual ? `It’s a match! You and ${profile.name} can chat now.` : `You liked ${profile.name}.`);
    } else {
      const ok = await matchingService.passUser(user.id, profile.id);
      setDeciding(null);
      if (!ok) return showToast('Couldn’t save that. Please try again.');
      setLikesMe(false);
      navigate('/matches', { replace: true });
    }
  };

  return (
    <div className="min-h-screen py-8 sm:py-10 px-4 sm:px-6 lg:px-12 relative overflow-hidden bg-[#F8F7F3] text-[#252B28]">
      {/* Subtle ambient warmth */}
      <div className="absolute top-16 left-1/4 w-[480px] h-[480px] bg-[#DCE7DC]/40 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 right-10 w-[420px] h-[420px] bg-[#D9CBB8]/30 rounded-full blur-[140px] pointer-events-none" />

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-white/95 border border-[#345348]/20 text-[#252B28] text-xs font-semibold shadow-minimal-md flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5 text-[#345348]" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-[1180px] mx-auto relative z-10">
        {/* Navigation Bar */}
        <div className="flex items-center justify-between mb-8">
          <Link
            to="/discover"
            className="inline-flex items-center gap-2 text-xs font-bold text-[#252B28] hover:text-[#345348] bg-white hover:bg-[#F4F5F1] px-4 py-2 rounded-xl border border-[#E9EBE6] transition shadow-minimal-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Discover
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleShare}
              className="p-2.5 rounded-xl bg-white hover:bg-[#F4F5F1] border border-[#E9EBE6] text-[#252B28] transition shadow-minimal-xs flex items-center gap-1.5 text-xs font-medium"
              title="Share profile"
            >
              {copiedLink ? <Check className="w-4 h-4 text-[#345348]" /> : <Share2 className="w-4 h-4 text-[#345348]" />}
              <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================================= */}
          {/* LEFT COLUMN: SIGNATURE FROSTED-GLASS RESIDENT DOSSIER CARD               */}
          {/* ========================================================================= */}
          <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-24">
            {(likesMe || matched) && (
              <div className="bg-white rounded-3xl p-5 border border-[#345348]/25 shadow-minimal-sm" role="region" aria-label="Likes you">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FBE9E4] text-[#B5523B] flex items-center justify-center shrink-0">
                    <Heart className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#14221E]">
                      {matched ? `You and ${profile.name} matched` : `${profile.name} likes you`}
                    </p>
                    <p className="text-[11px] text-[#5A6560]">
                      {matched ? 'Say hello while it’s fresh.' : 'Like them back to match, or pass. They won’t be told if you pass.'}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {matched ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/messages/${profile.id}`)}
                      className="col-span-2 min-h-[44px] rounded-2xl bg-[#345348] hover:bg-[#253D35] text-white text-sm font-bold flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" /> Message {profile.name.split(' ')[0]}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => answerLike('pass')}
                        disabled={Boolean(deciding)}
                        className="min-h-[44px] rounded-2xl bg-white border border-[#E9EBE6] text-[#14221E] text-sm font-bold hover:bg-[#F4F5F1] disabled:opacity-60"
                      >
                        {deciding === 'pass' ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Pass'}
                      </button>
                      <button
                        type="button"
                        onClick={() => answerLike('like')}
                        disabled={Boolean(deciding)}
                        className="min-h-[44px] rounded-2xl bg-[#345348] hover:bg-[#253D35] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        {deciding === 'like' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Heart className="w-4 h-4" />} Like back
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            <ResidentDossierCard
              profile={profile}
              lifestyle={lifestyle}
              compatibility={compat}
              onLike={handleLikeToggle}
              onOpenMessage={() => navigate(`/messages/${profile.id}`)}
              showPassButton={false}
              className="max-w-none shadow-minimal-lg"
            />

            {/* Verification & Trust Badge Card */}
            <div className="bg-white rounded-3xl p-5 border border-[#E9EBE6] shadow-minimal-xs">
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-8 h-8 rounded-xl bg-[#DCE7DC] flex items-center justify-center text-[#345348]">
                  <FileCheck2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#243B35] block">
                    Trust & Verification Status
                  </span>
                  <span className="text-[10px] text-[#858C87]">
                    {isDemoProfile(profile.id)
                      ? 'Fictional demo person · counts as verified in demo mode'
                      : isFaceVerifiedProfile(profile)
                      ? 'Face verified resident'
                      : 'Not verified yet'}
                  </span>
                </div>
              </div>

              <div className="pt-2.5 pb-2 border-t border-[#E9EBE6]">
                <TrustBadgeStrip
                  faceVerified={isFaceVerifiedProfile(profile)}
                  faceVerifiedAt={profile.face_verified_at}
                  verifiedInstitution={profile.verified_institution}
                />
              </div>

              <div className="space-y-2 text-xs pt-2 border-t border-[#E9EBE6]">
                <div className="flex items-center justify-between text-[#858C87]">
                  <span>Face check</span>
                  <span className="font-semibold text-[#345348] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />{' '}
                    {isDemoProfile(profile.id)
                      ? 'Demo'
                      : isFaceVerifiedProfile(profile)
                      ? `Face verified${profile.face_verified_at ? ` · ${formatFaceDate(profile.face_verified_at)}` : ''}`
                      : 'Not yet'}
                  </span>
                </div>
                {profile.verified_institution && (
                  <div className="flex items-center justify-between text-[#858C87]">
                    <span>Campus / Workplace</span>
                    <span className="font-semibold text-[#14221E] flex items-center gap-1 bg-[#DCE7DC] px-2.5 py-0.5 rounded-full text-[11px] border border-[#345348]/15">
                      <GraduationCap className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                      <span>Verified · {profile.verified_institution}</span>
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[#858C87]">
                  <span>Target Area</span>
                  <span className="font-semibold text-[#252B28]">{profile.locality}, Pune</span>
                </div>
                <div className="flex items-center justify-between text-[#858C87]">
                  <span>Member Since</span>
                  <span className="font-semibold text-[#252B28]">
                    {profile.created_at ? new Date(profile.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '2026'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* RIGHT COLUMN: LIFESTYLE DETAILS & COMPATIBILITY MATRIX                     */}
          {/* ========================================================================= */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* About & Bio */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
              <h2 className="text-lg sm:text-xl font-serif text-[#243B35] mb-3">
                About {profile.name} <DemoTag profileId={profile.id} className="align-middle" />
              </h2>
              <ActiveStatus lastActiveAt={profile.last_active_at} className="-mt-1 mb-3" />

              {/* Signature 3-Word Vibe Pills */}
              {Array.isArray((profile as any).three_words) && (profile as any).three_words.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-4 p-3 rounded-2xl bg-[#F8F7F3] border border-[#E9EBE6]">
                  <span className="text-[11px] font-bold text-[#345348] uppercase tracking-wider">Signature Vibe:</span>
                  {(profile as any).three_words.map((w: string) => (
                    <span
                      key={w}
                      className="px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/20 text-xs font-bold text-[#14221E] shadow-minimal-xs"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-xs sm:text-sm text-[#858C87] leading-relaxed whitespace-pre-wrap">
                {profile.about || `Hi! I am looking for a compatible flatmate in ${profile.locality}, ${profile.city}.`}
              </p>

              {profile.interests && profile.interests.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#E9EBE6]">
                  <h3 className="text-xs font-bold text-[#252B28] uppercase tracking-wider mb-2.5">
                    Interests & Hobbies
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {profile.interests.map(interest => (
                      <span
                        key={interest}
                        className="px-3 py-1 bg-[#F8F7F3] border border-[#E9EBE6] rounded-xl text-xs font-semibold text-[#252B28]"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Campus & Work Institutional Trust Card */}
            {user?.id === profile.id ? (
              <InstitutionalVerificationCard
                userId={user.id}
                verifiedInstitution={profile.verified_institution}
                onVerified={loadProfileData}
              />
            ) : profile.verified_institution ? (
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center">
                      <GraduationCap className="w-5 h-5 text-[#345348]" strokeWidth={1.65} />
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-base text-[#243B35]">
                        Campus & Work Institutional Trust
                      </h3>
                      <span className="text-[11px] text-[#858C87]">
                        Verified official domain credentials
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#DCE7DC] text-[#345348] text-xs font-bold flex items-center gap-1.5 border border-[#345348]/20 shadow-minimal-xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                    <span>Verified · {profile.verified_institution}</span>
                  </span>
                </div>
                <p className="text-xs text-[#5A6560] leading-relaxed">
                  {profile.name} has verified their institutional credentials with <strong className="text-[#14221E]">{profile.verified_institution}</strong>. This provides high-confidence identity validation without exposing any personal contact numbers or inboxes.
                </p>
              </div>
            ) : null}

            {/* Daily Habits & Household Preferences */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg sm:text-xl font-serif text-[#243B35]">
                  Daily Living Habits
                </h2>
                <span className="text-xs text-[#345348] font-bold">{isDemoProfile(profile.id) ? 'Demo data' : 'Self-reported'}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Clock className="w-3.5 h-3.5" /> Sleep Rhythm
                  </div>
                  <span className="text-sm font-bold text-[#252B28] mt-1.5 block">
                    {lifestyle?.sleep_schedule || 'Regular'}
                  </span>
                </div>

                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Sparkles className="w-3.5 h-3.5" /> Cleanliness
                  </div>
                  <span className="text-sm font-bold text-[#252B28] mt-1.5 block">
                    {lifestyle?.cleanliness || 'Moderate'}
                  </span>
                </div>

                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Coffee className="w-3.5 h-3.5" /> Kitchen & Cooking
                  </div>
                  <span className="text-sm font-bold text-[#252B28] mt-1.5 block">
                    {lifestyle?.cooking || 'Regular'}
                  </span>
                </div>

                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Ban className="w-3.5 h-3.5" /> Smoking
                  </div>
                  <span className="text-sm font-bold text-[#252B28] mt-1.5 block">
                    {lifestyle?.smoking ? 'Smoker friendly' : 'Non-smoker'}
                  </span>
                </div>

                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Wine className="w-3.5 h-3.5" /> Drinking
                  </div>
                  <span className="text-sm font-bold text-[#252B28] mt-1.5 block">
                    {lifestyle?.drinking ? 'Social drinks' : 'Non-drinker'}
                  </span>
                </div>

                <div className="p-4 bg-[#F8F7F3] rounded-2xl border border-[#E9EBE6]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                    <Dog className="w-3.5 h-3.5" /> Pet Friendliness
                  </div>
                  <span className="text-sm font-bold text-[#252B28] mt-1.5 block">
                    {lifestyle?.pets ? 'Pet lover' : 'No pets'}
                  </span>
                </div>
              </div>
            </div>

            {/* Flatmate Compatibility Report */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E9EBE6] shadow-minimal-xs">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg sm:text-xl font-serif text-[#243B35]">
                  Lifestyle Compatibility Analysis
                </h2>
                <Link
                  to={`/compatibility/${profile.id}`}
                  className="text-xs font-bold text-[#345348] hover:underline"
                >
                  Full Matrix →
                </Link>
              </div>
              <p className="text-xs sm:text-sm text-[#858C87] leading-relaxed mb-4">
                {compat.explanation}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div className="p-3 bg-[#F8F7F3] rounded-xl border border-[#E9EBE6]">
                  <span className="text-[10px] text-[#858C87] block uppercase">Budget (25%)</span>
                  <span className="font-bold text-[#345348] text-sm">{compat.breakdown.budget}%</span>
                </div>
                <div className="p-3 bg-[#F8F7F3] rounded-xl border border-[#E9EBE6]">
                  <span className="text-[10px] text-[#858C87] block uppercase">Location (20%)</span>
                  <span className="font-bold text-[#345348] text-sm">{compat.breakdown.location}%</span>
                </div>
                <div className="p-3 bg-[#F8F7F3] rounded-xl border border-[#E9EBE6]">
                  <span className="text-[10px] text-[#858C87] block uppercase">Sleep (15%)</span>
                  <span className="font-bold text-[#345348] text-sm">{compat.breakdown.sleep}%</span>
                </div>
                <div className="p-3 bg-[#F8F7F3] rounded-xl border border-[#E9EBE6]">
                  <span className="text-[10px] text-[#858C87] block uppercase">Clean (15%)</span>
                  <span className="font-bold text-[#345348] text-sm">{compat.breakdown.cleanliness}%</span>
                </div>
              </div>
            </div>

            {/* Direct Connect Action Footer */}
            <div className="bg-[#14221E] rounded-3xl p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-xl sm:text-2xl text-[#F8F7F3]">
                  Ready to connect with {profile.name}?
                </h3>
                <p className="text-xs text-[#F8F7F3]/75 mt-0.5">
                  Start a direct chat or send an introduction to discuss shared living in {profile.locality}.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleLikeToggle}
                  className={`flex-1 sm:flex-initial px-5 py-3 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                    liked
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${liked ? 'fill-white' : ''}`} />
                  <span>{liked ? 'Liked' : 'Connect'}</span>
                </button>
                <Link
                  to={`/messages/${profile.id}`}
                  className="flex-1 sm:flex-initial px-6 py-3 rounded-2xl bg-[#DCE7DC] hover:bg-[#cbe0cb] text-[#14221E] text-xs font-bold transition shadow-minimal-md flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Message</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
