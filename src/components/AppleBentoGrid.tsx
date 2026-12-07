import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ShieldCheck,
  Lock,
  Users,
  ArrowRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  Plus,
  Minus,
  Check,
  ExternalLink,
  ChevronRight,
  Home,
  Sliders,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { matchingService, type CompatibilityReport } from '../services/matchingService';
import { verificationService } from '../services/verificationService';
import { squadService, type SquadWithPartner } from '../services/squadService';
import { isSampleId } from '../data/sampleData';
import { profileService, type ProfileRow, type LifestyleRow } from '../services/profileService';
import { supabase } from '../lib/supabase';
import { playTap } from '../utils/soundEngine';

/**
 * AnimatedNumber:
 * Smooth 600ms count-up transition for tabular compatibility percentages.
 */
const AnimatedNumber: React.FC<{ value: number }> = ({ value }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = displayValue;
    const end = value;
    if (start === end) return;
    const duration = 600;
    const startTime = performance.now();

    const update = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = Math.round(start + (end - start) * eased);
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    };

    const handle = requestAnimationFrame(update);
    return () => cancelAnimationFrame(handle);
  }, [value]);

  return <span className="tabular-nums">{displayValue}</span>;
};

export const AppleBentoGrid: React.FC = () => {
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();

  // ---------------------------------------------------------------------------
  // TILE 1 STATE: 13-Axis Matching Engine
  // ---------------------------------------------------------------------------
  const [topMatchProfile, setTopMatchProfile] = useState<ProfileRow | null>(null);
  const [topMatchLifestyle, setTopMatchLifestyle] = useState<LifestyleRow | null>(null);
  const [realCompatReport, setRealCompatReport] = useState<CompatibilityReport | null>(null);
  const [verifiedResidentsCount, setVerifiedResidentsCount] = useState<number>(0);

  // Interactive Rhythm Preview for Signed-Out / Exploration Mode
  const [interactiveBedtime, setInteractiveBedtime] = useState<'Early bird' | 'Night owl'>('Early bird');
  const [interactiveCleanliness, setInteractiveCleanliness] = useState<'Neat' | 'Moderate'>('Neat');
  const [interactiveNoise, setInteractiveNoise] = useState<'Quiet' | 'Moderate'>('Quiet');

  // ---------------------------------------------------------------------------
  // TILE 2 STATE: DPDP Zero-ID Liveness Shield
  // ---------------------------------------------------------------------------
  const [challengePhrase, setChallengePhrase] = useState(() =>
    verificationService.generateChallengePhrase()
  );

  const handleRefreshChallenge = () => {
    setChallengePhrase(verificationService.generateChallengePhrase());
  };

  // ---------------------------------------------------------------------------
  // TILE 3 STATE: Squad Up Co-Applicant & Inventory
  // ---------------------------------------------------------------------------
  const [activeSquad, setActiveSquad] = useState<SquadWithPartner | null>(null);
  const [budgetA, setBudgetA] = useState<number>(myProfile?.budget || 18000);
  const [budgetB, setBudgetB] = useState<number>(18000);
  const [unlockedCount, setUnlockedCount] = useState<number>(0);
  const combinedBudget = budgetA + budgetB;

  // Sync budgetA if myProfile loads later
  useEffect(() => {
    if (myProfile?.budget) {
      setBudgetA(myProfile.budget);
    }
  }, [myProfile?.budget]);

  // 1. Fetch live Top Match when signed in, or live verified residents count when signed out
  useEffect(() => {
    let isMounted = true;

    // Fetch verified residents count from Supabase via telemetry RPC / count
    squadService.getLandingTelemetry().then(telemetry => {
      if (isMounted) {
        setVerifiedResidentsCount(telemetry.verifiedResidentsCount);
      }
    });

    if (user && myProfile) {
      // Fetch discover candidates from live DB
      profileService.getDiscoverFeed('Pune', 0, 5).then(feed => {
        if (!isMounted) return;
        const candidates = feed.filter(({ profile: p }) => p.id !== user.id && !isSampleId(p.id));
        if (candidates.length > 0) {
          const { profile: candidate, lifestyle } = candidates[0];
          if (isMounted) {
            setTopMatchProfile(candidate);
            setTopMatchLifestyle(lifestyle);
            if (candidate.budget) {
              setBudgetB(candidate.budget);
            }

            if (myLifestyle) {
              const report = matchingService.calculateFromRows(
                myProfile,
                myLifestyle,
                candidate,
                lifestyle
              );
              setRealCompatReport(report);
            }
          }
        }
      });
    }

    return () => {
      isMounted = false;
    };
  }, [user, myProfile, myLifestyle]);

  // 2. Fetch User's Active Squad when signed in
  useEffect(() => {
    let isMounted = true;
    if (user) {
      squadService.getMySquad(user.id).then(sq => {
        if (isMounted) {
          setActiveSquad(sq);
        }
      });
    } else {
      setActiveSquad(null);
    }
    return () => {
      isMounted = false;
    };
  }, [user]);

  // 3. Query live unlocked property listings count from Supabase based on combined budget (debounced)
  useEffect(() => {
    let isMounted = true;
    const targetBudget = activeSquad && activeSquad.status === 'active' && activeSquad.combined_budget
      ? activeSquad.combined_budget
      : combinedBudget;

    const timer = setTimeout(() => {
      squadService.countListingsWithinBudget(targetBudget).then(cnt => {
        if (isMounted) {
          setUnlockedCount(cnt);
        }
      });
    }, 150);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [activeSquad, combinedBudget]);

  // Dynamic interactive calculation for signed-out preview
  const interactiveCompat = matchingService.calculate(
    {
      id: 'demo-user-a',
      name: 'You',
      city: 'Pune',
      locality: 'Baner',
      budget: budgetA,
      lifestyle: {
        sleepSchedule: interactiveBedtime,
        cleanliness: interactiveCleanliness,
        cooking: 'Regular',
        smoking: false,
        drinking: false,
        pets: false,
        guests: true,
        noiseTolerance: interactiveNoise,
      },
    },
    {
      id: 'demo-user-b',
      name: 'Pune Candidate',
      city: 'Pune',
      locality: 'Baner',
      budget: budgetB,
      lifestyle: {
        sleepSchedule: 'Early bird',
        cleanliness: 'Neat',
        cooking: 'Regular',
        smoking: false,
        drinking: false,
        pets: false,
        guests: true,
        noiseTolerance: 'Quiet',
      },
    }
  );

  // Active compatibility breakdown to render
  const displayedCompat = user && realCompatReport ? realCompatReport : interactiveCompat;
  const isLifestyleMissing = user && (!myLifestyle || !myLifestyle.sleep_schedule);

  return (
    <section className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-12 py-16 sm:py-24">
      {/* Editorial Section Header */}
      <div className="max-w-2xl mb-10 sm:mb-14 text-left">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCE7DC] border border-[#345348]/15 text-[11px] font-bold uppercase tracking-wider text-[#345348] mb-3.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#345348]" />
          <span>Engineered for Authentic Living</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-serif text-[#1C221F] tracking-[-0.03em] leading-[1.04] text-balance">
          Every interaction designed with <em className="italic text-[#345348]">architectural</em> precision.
        </h2>
        <p className="text-sm sm:text-base text-[#5A6560] font-sans mt-3 tracking-apple-body leading-relaxed">
          Zero simulated accounts. Zero stored identity numbers. Verified flatmate discovery and homes matched on living rhythms.
        </p>
      </div>

      {/* Razor-Sharp 3-Tile Bento Grid (gap-5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* =================================================================== */}
        {/* TILE 1: 13-Axis Compatibility Bento Tile (Col 1-7)                 */}
        {/* =================================================================== */}
        <div className="lg:col-span-7 bg-white rounded-[28px] p-6 sm:p-8 border border-[#1C221F]/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_2px_rgba(20,34,30,0.03),0_12px_32px_-12px_rgba(20,34,30,0.06)] flex flex-col justify-between h-full hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.95),0_4px_16px_rgba(20,34,30,0.05),0_24px_48px_-12px_rgba(20,34,30,0.10)] transition-all duration-300">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC]/80 text-[#345348] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                <span>13-Axis Matching Engine</span>
              </span>
              <span className="text-xs font-semibold text-[#345348] bg-[#F8F7F3] border border-[#1C221F]/[0.06] px-2.5 py-1 rounded-full tabular-nums">
                {displayedCompat.overall}% Overall Sync
              </span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-serif text-[#1C221F] tracking-[-0.03em] leading-[1.04] text-balance mb-2">
              {user && topMatchProfile
                ? `Sync with ${topMatchProfile.name} in ${topMatchProfile.locality}`
                : 'Sleep, kitchen, noise & rhythm sync'}
            </h3>
            <p className="text-xs sm:text-sm text-[#5A6560] font-sans tracking-apple-body leading-relaxed mb-5">
              {user && topMatchProfile
                ? 'Derived mathematically from your authentic saved lifestyle preferences.'
                : 'Derived mathematically from authentic daily routines—not horoscope or arbitrary tags.'}
            </p>

            {/* If Signed In but Lifestyle Incomplete */}
            {isLifestyleMissing ? (
              <div className="p-5 rounded-[18px] bg-[#FAF9F5] border border-[#345348]/15 text-center">
                <p className="text-xs font-semibold text-[#243B35] mb-2">
                  Complete your 13-axis lifestyle profile to calculate real-time compatibility scores.
                </p>
                <Link
                  to="/my-profile"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#345348] hover:bg-[#243B35] px-4 py-2 rounded-full transition active:scale-[0.97]"
                >
                  <span>Complete Your 13-Axis Profile</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.65} />
                </Link>
              </div>
            ) : (
              /* Sage Progress Bars with Precision Rails & Staggered Reveal */
              <div className="space-y-3.5 bg-[#F8F7F3] rounded-[18px] p-4 sm:p-5 border border-[#1C221F]/[0.06]">
                {/* Metric 1 */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-semibold text-[#1C221F] shrink-0">Sleep Sync</span>
                    <span className="font-medium text-[#345348] tabular-nums text-right truncate">
                      <AnimatedNumber value={displayedCompat.breakdown.sleep} />% · {user && topMatchLifestyle ? topMatchLifestyle.sleep_schedule : interactiveBedtime}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#345348] rounded-full"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${displayedCompat.breakdown.sleep}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>

                {/* Metric 2 */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-semibold text-[#1C221F] shrink-0">Kitchen Etiquette</span>
                    <span className="font-medium text-[#345348] tabular-nums text-right truncate">
                      <AnimatedNumber value={displayedCompat.breakdown.cleanliness} />% · {user && topMatchLifestyle ? topMatchLifestyle.cleanliness : interactiveCleanliness}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#345348] rounded-full"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${displayedCompat.breakdown.cleanliness}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>

                {/* Metric 3 */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-semibold text-[#1C221F] shrink-0">WFH & Noise Rhythm</span>
                    <span className="font-medium text-[#345348] tabular-nums text-right truncate">
                      <AnimatedNumber value={displayedCompat.breakdown.social} />% · {user && topMatchLifestyle ? topMatchLifestyle.noise_tolerance || 'Quiet' : interactiveNoise}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#345348] rounded-full"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${displayedCompat.breakdown.social}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>

                {/* Metric 4 */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-semibold text-[#1C221F] shrink-0">Budget Alignment</span>
                    <span className="font-medium text-[#345348] tabular-nums text-right truncate">
                      <AnimatedNumber value={displayedCompat.breakdown.budget} />% · ₹{(user && myProfile ? myProfile.budget : budgetA).toLocaleString('en-IN')} vs ₹{(user && topMatchProfile ? topMatchProfile.budget : budgetB).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#345348] rounded-full"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${displayedCompat.breakdown.budget}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Interactive Rhythm Switchers for Signed-Out or Quick Exploration */}
            {!user && (
              <div className="mt-4 pt-3 border-t border-[#1C221F]/[0.06] flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[#5A6560] mr-1">Test Rhythm:</span>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setInteractiveBedtime(prev => (prev === 'Early bird' ? 'Night owl' : 'Early bird'));
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-full font-semibold border transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] ${
                    interactiveBedtime === 'Early bird'
                      ? 'bg-[#345348] text-white border-[#345348] shadow-xs'
                      : 'bg-[#F8F7F3] text-[#1C221F] border-[#1C221F]/10'
                  }`}
                >
                  Bedtime: {interactiveBedtime}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setInteractiveCleanliness(prev => (prev === 'Neat' ? 'Moderate' : 'Neat'));
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-full font-semibold border transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] ${
                    interactiveCleanliness === 'Neat'
                      ? 'bg-[#345348] text-white border-[#345348] shadow-xs'
                      : 'bg-[#F8F7F3] text-[#1C221F] border-[#1C221F]/10'
                  }`}
                >
                  Kitchen: {interactiveCleanliness}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setInteractiveNoise(prev => (prev === 'Quiet' ? 'Moderate' : 'Quiet'));
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-full font-semibold border transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] ${
                    interactiveNoise === 'Quiet'
                      ? 'bg-[#345348] text-white border-[#345348] shadow-xs'
                      : 'bg-[#F8F7F3] text-[#1C221F] border-[#1C221F]/10'
                  }`}
                >
                  Noise: {interactiveNoise}
                </button>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#1C221F]/[0.06] flex items-center justify-between">
            <span className="text-xs text-[#5A6560] font-sans tabular-nums">
              {verifiedResidentsCount > 0 ? `${verifiedResidentsCount} verified Pune residents live` : 'Weighted compatibility calculation'}
            </span>
            <Link
              to="/discover"
              className="text-xs font-semibold text-[#345348] hover:text-[#243B35] flex items-center gap-1 active:scale-[0.97] transition-all"
            >
              <span>Explore Flatmates</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.65} />
            </Link>
          </div>
        </div>

        {/* =================================================================== */}
        {/* TILE 2: DPDP Zero-ID Trust Bento Tile (Col 8-12)                   */}
        {/* =================================================================== */}
        <div className="lg:col-span-5 bg-white rounded-[28px] p-6 sm:p-8 border border-[#1C221F]/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_2px_rgba(20,34,30,0.03),0_12px_32px_-12px_rgba(20,34,30,0.06)] flex flex-col justify-between h-full hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.95),0_4px_16px_rgba(20,34,30,0.05),0_24px_48px_-12px_rgba(20,34,30,0.10)] transition-all duration-300">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC]/80 text-[#345348] text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                <span>DPDP 2023 Compliant</span>
              </span>

              {/* Dynamic User Verification Status */}
              {user && myProfile?.is_verified ? (
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                  <Check className="w-3 h-3" strokeWidth={1.65} /> VERIFIED RESIDENT
                </span>
              ) : user && myProfile?.verification_status === 'pending' ? (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  UNDER REVIEW
                </span>
              ) : user ? (
                <span className="text-[10px] font-bold text-amber-900 bg-amber-100/80 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  ACTION REQUIRED
                </span>
              ) : (
                <span className="text-[10px] font-bold text-[#345348] bg-[#DCE7DC] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  SHIELD ACTIVE
                </span>
              )}
            </div>

            <h3 className="text-2xl sm:text-3xl font-serif text-[#1C221F] tracking-[-0.03em] leading-[1.04] text-balance mb-2">
              Zero-ID Liveness Shield
            </h3>
            <p className="text-xs sm:text-sm text-[#5A6560] font-sans tracking-apple-body leading-relaxed mb-6">
              No ID documents or ID numbers. A live face scan matched to your main photo, with one private scan photo deleted 30 days after review.
            </p>

            {/* Specular Ephemeral Liveness Card */}
            <div className="bg-[#13211D] text-white rounded-[20px] p-5 border border-white/10 ring-1 ring-inset ring-white/10 shadow-[0_12px_32px_rgba(14,25,22,0.35)] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#345348]/20 rounded-full blur-2xl pointer-events-none" />

              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex items-center justify-center w-4 h-4">
                    <span className="animate-radar-wave absolute inline-flex h-full w-full rounded-full bg-emerald-400/40" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  </div>
                  <span className="text-xs font-semibold text-[#DCE7DC]">
                    Live Video Challenge
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    handleRefreshChallenge();
                  }}
                  className="text-[10px] font-mono bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-full text-white/90 tabular-nums flex items-center gap-1.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95"
                  title="Generate new ephemeral phrase"
                >
                  <RotateCcw className="w-2.5 h-2.5" strokeWidth={1.65} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Dynamic Ephemeral Phrase with Smooth Crossfade */}
              <div className="bg-white/10 rounded-xl p-3 border border-white/10 mb-3 min-h-[64px] flex flex-col justify-center">
                <p className="text-[11px] text-white/70 uppercase tracking-wider font-semibold mb-1">
                  Dynamic Challenge Phrase:
                </p>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={challengePhrase}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="text-sm font-mono italic text-white tracking-wide"
                  >
                    &ldquo;{challengePhrase}&rdquo;
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#DCE7DC]">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={1.65} />
                <span>Verified Resident Badge Issued · Media Purged</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#1C221F]/[0.06] flex items-center justify-between text-xs text-[#5A6560]">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#345348]" strokeWidth={1.65} />
              <span>AES-256 Encrypted</span>
            </span>

            {user ? (
              <Link
                to="/my-profile#verification"
                className="font-semibold text-[#345348] hover:underline flex items-center gap-1"
              >
                <span>{myProfile?.is_verified ? 'Verified Resident Profile →' : 'Verify in 5 Sec →'}</span>
              </Link>
            ) : (
              <Link to="/signup?redirect=/my-profile" className="font-semibold text-[#345348] hover:underline">
                Zero ID leaks guaranteed · Verify in 5 Sec →
              </Link>
            )}
          </div>
        </div>

        {/* =================================================================== */}
        {/* TILE 3: Squad Up Co-Applicant Bento Tile (Col 1-12)                */}
        {/* =================================================================== */}
        <div className="lg:col-span-12 bg-gradient-to-br from-white via-[#FAF9F5] to-[#F4F5F1] rounded-[28px] p-6 sm:p-8 border border-[#1C221F]/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_2px_rgba(20,34,30,0.03),0_12px_32px_-12px_rgba(20,34,30,0.06)] hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.95),0_4px_16px_rgba(20,34,30,0.05),0_24px_48px_-12px_rgba(20,34,30,0.10)] transition-all duration-300">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC]/80 text-[#345348] text-xs font-semibold mb-3">
                <Users className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                <span>Squad Up Co-Applicant Architecture</span>
              </span>

              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-serif text-[#1C221F] tracking-[-0.03em] leading-[1.04] text-balance mb-2">
                {activeSquad && activeSquad.status === 'active'
                  ? `Paired with ${activeSquad.partner.name} · ₹${(activeSquad.combined_budget || combinedBudget).toLocaleString('en-IN')}/mo Leasing Power`
                  : 'Merge budgets to unlock premium Pune 2BHK & 3BHK flats'}
              </h3>
              <p className="text-xs sm:text-sm text-[#5A6560] font-sans tracking-apple-body leading-relaxed max-w-xl">
                Instead of searching alone for expensive 1BHKs, pair with a verified Pune resident who shares your sleep, kitchen, and cleanliness rhythm. Merge budgets and apply as co-tenants with zero brokerage.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  to="/discover"
                  className="px-5 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] shadow-sm"
                >
                  <span>Find a Co-Applicant</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#DCE7DC]" strokeWidth={1.65} />
                </Link>
                <Link
                  to={`/explore?maxRent=${activeSquad?.combined_budget || combinedBudget}`}
                  className="px-5 py-2.5 rounded-full bg-white hover:bg-[#F4F5F1] text-[#1C221F] border border-[#1C221F]/[0.08] text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] shadow-minimal-xs"
                >
                  <span>Browse {unlockedCount > 0 ? `${unlockedCount} Shared Homes` : 'Shared Homes'}</span>
                </Link>
              </div>
            </div>

            {/* Right Interactive Math Visualizer / Live Active Squad */}
            <div className="lg:col-span-5 bg-white rounded-[20px] p-5 sm:p-6 border border-[#1C221F]/[0.07] shadow-minimal-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6560]">
                  {activeSquad && activeSquad.status === 'active'
                    ? 'Active Co-Applicant Squad'
                    : 'Budget Unlocking Simulator'}
                </span>
                <span className="text-[11px] font-bold text-[#345348] bg-[#DCE7DC] px-2 py-0.5 rounded-full tabular-nums">
                  {unlockedCount > 0 ? `${unlockedCount} Live Flats Unlocked` : 'Live Inventory Sync'}
                </span>
              </div>

              {activeSquad && activeSquad.status === 'active' ? (
                /* Real User Active Squad State */
                <div className="space-y-3 mb-3">
                  <div className="flex items-center gap-3 p-3 bg-[#F8F7F3] rounded-xl border border-[#1C221F]/[0.06]">
                    <div className="flex -space-x-2">
                      <img
                        src={activeSquad.creator.image_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'}
                        alt={activeSquad.creator.name}
                        className="w-8 h-8 rounded-full ring-2 ring-white object-cover"
                      />
                      <img
                        src={activeSquad.partner.image_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'}
                        alt={activeSquad.partner.name}
                        className="w-8 h-8 rounded-full ring-2 ring-white object-cover"
                      />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[#1C221F]">
                        {activeSquad.creator.name} & {activeSquad.partner.name}
                      </span>
                      <p className="text-[10px] text-[#5A6560]">Target Locality: {activeSquad.target_locality || 'Pune'}</p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Interactive Stepper Simulator - Responsive single column on narrow screens (< 400px), 2-col on >= 640px */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  {/* Resident A Stepper */}
                  <div className="bg-[#F8F7F3] p-3 rounded-xl border border-[#1C221F]/[0.06]">
                    <p className="text-[10px] text-[#5A6560] font-medium">Resident A Budget</p>
                    <p className="text-base font-bold text-[#1C221F] tabular-nums mt-0.5 truncate">
                      ₹{budgetA.toLocaleString('en-IN')} / mo
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          setBudgetA(prev => Math.max(10000, prev - 1000));
                        }}
                        className="w-10 h-10 min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full bg-white border border-[#1C221F]/10 text-[#1C221F] flex items-center justify-center hover:bg-[#EFECE6] shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90"
                        aria-label="Decrease Resident A budget"
                      >
                        <Minus className="w-3.5 h-3.5" strokeWidth={1.65} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          setBudgetA(prev => Math.min(60000, prev + 1000));
                        }}
                        className="w-10 h-10 min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full bg-white border border-[#1C221F]/10 text-[#1C221F] flex items-center justify-center hover:bg-[#EFECE6] shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90"
                        aria-label="Increase Resident A budget"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.65} />
                      </button>
                    </div>
                  </div>

                  {/* Resident B Stepper */}
                  <div className="bg-[#F8F7F3] p-3 rounded-xl border border-[#1C221F]/[0.06]">
                    <p className="text-[10px] text-[#5A6560] font-medium">Resident B Budget</p>
                    <p className="text-base font-bold text-[#1C221F] tabular-nums mt-0.5 truncate">
                      ₹{budgetB.toLocaleString('en-IN')} / mo
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          setBudgetB(prev => Math.max(10000, prev - 1000));
                        }}
                        className="w-10 h-10 min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full bg-white border border-[#1C221F]/10 text-[#1C221F] flex items-center justify-center hover:bg-[#EFECE6] shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90"
                        aria-label="Decrease Resident B budget"
                      >
                        <Minus className="w-3.5 h-3.5" strokeWidth={1.65} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          setBudgetB(prev => Math.min(60000, prev + 1000));
                        }}
                        className="w-10 h-10 min-w-[44px] min-h-[44px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full bg-white border border-[#1C221F]/10 text-[#1C221F] flex items-center justify-center hover:bg-[#EFECE6] shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90"
                        aria-label="Increase Resident B budget"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.65} />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Combined Output Box with Smooth Numeric Roll */}
              <div className="bg-[#DCE7DC]/50 rounded-xl p-3 border border-[#345348]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#345348] tracking-wider block">
                    Combined Leasing Power
                  </span>
                  <div className="overflow-hidden h-7 flex items-center">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={activeSquad?.combined_budget || combinedBudget}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="text-lg font-bold text-[#243B35] tabular-nums block"
                      >
                        ₹{(activeSquad?.combined_budget || combinedBudget).toLocaleString('en-IN')} / month
                      </motion.span>
                    </AnimatePresence>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-semibold text-[#345348] bg-white px-2 py-0.5 rounded-full border border-[#345348]/20 block mb-0.5 tabular-nums">
                    {unlockedCount > 0
                      ? `Unlocks ${unlockedCount} live Pune homes`
                      : `0 homes yet at ₹${(activeSquad?.combined_budget || combinedBudget).toLocaleString('en-IN')} — List first`}
                  </span>
                  <span className="text-[10px] text-[#5A6560]">Zero Broker Fee</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AppleBentoGrid;
