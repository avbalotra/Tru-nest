import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Moon,
  Sparkles,
  Wallet,
  MapPin,
  Coffee,
  Users,
  Wine,
  MessageCircle,
  Zap,
  Loader2,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { profileService, type ProfileRow, type LifestyleRow } from '../services/profileService';
import DemoTag from '../components/common/DemoTag';
import { matchingService } from '../services/matchingService';

export const CompatibilityPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();

  const [targetProfile, setTargetProfile] = useState<ProfileRow | null>(null);
  const [targetLifestyle, setTargetLifestyle] = useState<LifestyleRow | null>(null);
  const [loading, setLoading] = useState(true);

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
          setTargetProfile(prof);
          setTargetLifestyle(life);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error('Error fetching compatibility target:', err);
        if (isMounted) {
          setTargetProfile(null);
          setTargetLifestyle(null);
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
        <div className="w-full max-w-3xl aspect-[16/9] rounded-[28px] shimmer-mask border border-[#252B28]/[0.08]" />
      </div>
    );
  }

  if (!targetProfile) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-[#F8F7F3] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-[24px] bg-white border border-[#252B28]/[0.08] shadow-minimal-sm flex items-center justify-center text-[#858C87] mb-4">
          <UserX className="w-8 h-8 opacity-60" strokeWidth={1.65} />
        </div>
        <h2 className="text-2xl font-bold font-serif text-[#1C221F] tracking-[-0.03em] leading-[1.04] text-balance">Resident Profile Not Found</h2>
        <p className="text-xs sm:text-sm text-[#858C87] max-w-sm mt-2 mb-6 leading-relaxed font-sans tracking-apple-body">
          The requested resident profile could not be retrieved from the database. Tru-Nest only evaluates real registered profiles.
        </p>
        <Link
          to="/discover"
          className="px-5 py-2.5 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-semibold shadow-minimal-xs transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]"
        >
          Discover Flatmates
        </Link>
      </div>
    );
  }

  const compat = matchingService.calculateFromRows(
    myProfile,
    myLifestyle,
    targetProfile,
    targetLifestyle
  );

  const myPhoto =
    (myProfile?.photos && myProfile.photos[0]) ||
    myProfile?.image_url ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';

  const targetPhoto =
    (targetProfile.photos && targetProfile.photos[0]) ||
    targetProfile.image_url ||
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80';

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (compat.overall / 100) * circumference;

  const weights = [
    {
      label: 'Budget Alignment',
      weight: '25%',
      score: compat.breakdown.budget,
      icon: Wallet,
      note: myProfile
        ? `Budget variance: ₹${Math.abs(myProfile.budget - targetProfile.budget).toLocaleString('en-IN')} (₹${myProfile.budget.toLocaleString('en-IN')} vs ₹${targetProfile.budget.toLocaleString('en-IN')})`
        : 'Budget calculated against target profile',
    },
    {
      label: 'Location Proximity',
      weight: '20%',
      score: compat.breakdown.location,
      icon: MapPin,
      note: `${targetProfile.locality}, ${targetProfile.city}`,
    },
    {
      label: 'Sleep Rhythm',
      weight: '15%',
      score: compat.breakdown.sleep,
      icon: Moon,
      note: `Target routine: ${targetLifestyle?.sleep_schedule || 'Regular'} sleep hours`,
    },
    {
      label: 'Cleanliness Standards',
      weight: '15%',
      score: compat.breakdown.cleanliness,
      icon: Sparkles,
      note: `Upkeep preference: ${targetLifestyle?.cleanliness || 'Moderate'} shared space upkeep`,
    },
    {
      label: 'Social & Noise Environment',
      weight: '10%',
      score: compat.breakdown.social,
      icon: Users,
      note: `Noise tolerance: ${targetLifestyle?.noise_tolerance || 'Moderate'} expectations`,
    },
    {
      label: 'Guest & Visitor Policy',
      weight: '5%',
      score: compat.breakdown.guests,
      icon: ShieldCheck,
      note: targetLifestyle?.guests ? 'Friends and guests welcome' : 'Quiet, private household',
    },
    {
      label: 'Smoking & Pet Alignment',
      weight: '10%',
      score: compat.breakdown.smokingPets,
      icon: Wine,
      note: `${targetLifestyle?.smoking ? 'Smoker friendly' : 'Non-smoking'} · ${targetLifestyle?.pets ? 'Pet friendly' : 'No pets'}`,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F8F7F3] text-[#252B28] py-8 sm:py-12 px-4 sm:px-6 lg:px-12 relative overflow-hidden">
      <div className="max-w-[1360px] mx-auto relative z-10">
        {/* Navigation link */}
        <div className="flex items-center justify-between mb-8">
          <Link
            to={`/profile/${targetProfile.id}`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#858C87] hover:text-[#252B28] bg-white px-4 py-2 rounded-full border border-[#252B28]/[0.08] transition-all duration-150 active:scale-[0.97] shadow-minimal-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.65} /> Back to {targetProfile.name}&apos;s Profile
          </Link>

          <Link
            to={`/messages/${targetProfile.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#345348] hover:bg-[#243B35] px-4 py-2 rounded-full transition-all duration-150 active:scale-[0.97] shadow-minimal-xs"
          >
            <MessageCircle className="w-3.5 h-3.5 text-white/80" strokeWidth={1.65} /> Start Conversation
          </Link>
        </div>

        {/* Hero Score Banner */}
        <div className="bg-white rounded-[28px] p-6 sm:p-8 lg:p-10 border border-[#1C221F]/[0.07] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_1px_2px_rgba(20,34,30,0.03),0_12px_32px_-12px_rgba(20,34,30,0.06)] relative overflow-hidden mb-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-6">
              {/* Linked Avatars */}
              <div className="relative flex items-center justify-center shrink-0">
                <div className="flex -space-x-4">
                  <div className="relative">
                    <img
                      src={myPhoto}
                      alt={myProfile?.name || 'You'}
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-full border-2 border-white object-cover shadow-minimal-sm ring-2 ring-[#DCE7DC]"
                    />
                    <span className="absolute bottom-0 right-0 bg-[#345348] text-[9px] font-bold text-white px-1.5 py-0.2 rounded-full border border-white">
                      You
                    </span>
                  </div>
                  <div className="relative">
                    <img
                      src={targetPhoto}
                      alt={targetProfile.name}
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-full border-2 border-white object-cover shadow-minimal-sm ring-2 ring-[#DCE7DC]"
                    />
                    <span className="absolute bottom-0 right-0 bg-[#345348] text-[9px] font-bold text-white px-1.5 py-0.2 rounded-full border border-white">
                      {targetProfile.name.split(' ')[0]}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7DC] text-[#345348] text-xs font-semibold mb-2">
                  <Zap className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                  <span>Deterministic 7-Point Algorithm</span>
                </div>
                <DemoTag profileId={targetProfile.id} className="ml-2 align-middle" />
                <h1 className="text-2xl sm:text-3xl font-serif text-[#1C221F] tracking-[-0.03em] leading-[1.04] text-balance">
                  Lifestyle Compatibility Breakdown
                </h1>
                <p className="text-xs sm:text-sm text-[#858C87] mt-1 max-w-xl leading-relaxed">
                  {compat.explanation}
                </p>
              </div>
            </div>

            {/* Circular Gauge */}
            <div className="relative flex items-center justify-center shrink-0">
              <svg className="w-36 h-36 -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke="#E9EBE6"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke="#345348"
                  strokeWidth="8"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-black text-[#252B28] font-display">
                  {compat.overall}%
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#345348]">
                  Compatibility
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Dimension Breakdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {weights.map(item => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="bg-white p-5 rounded-2xl border border-[#E9EBE6] shadow-minimal-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#F8F7F3] border border-[#E9EBE6] flex items-center justify-center text-[#345348]">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#252B28]">{item.label}</h4>
                        <span className="text-[10px] text-[#858C87]">{item.weight} weight</span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-[#345348]">{item.score}%</span>
                  </div>
                  <div className="w-full bg-[#F4F5F1] rounded-full h-1.5 overflow-hidden my-2">
                    <div
                      className="bg-[#345348] h-1.5 rounded-full"
                      style={{ width: `${item.score}%` }}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#858C87] mt-1">{item.note}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CompatibilityPage;
