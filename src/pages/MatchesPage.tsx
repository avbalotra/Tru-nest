import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageCircle,
  Heart,
  ShieldCheck,
  MoreVertical,
  Trash2,
  Sparkles,
  MapPin,
  Building,
  Check,
  ArrowRight,
  Loader2,
  Moon,
  Zap,
  Users,
  ArrowUpRight,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { matchingService, type MutualConnection } from '../services/matchingService';
import { squadService, type SquadWithPartner } from '../services/squadService';
import LivingOsSection from '../components/squad/LivingOsSection';
import LikesYouSection from '../components/discovery/LikesYouSection';
import { invalidateCache } from '../utils/queryCache';

export const MatchesPage: React.FC = () => {
  const location = useLocation();
  const prefillRent = (location.state as any)?.prefillRent;
  const scrollToLivingOs = (location.state as any)?.scrollToLivingOs;

  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();
  const [connections, setConnections] = useState<MutualConnection[]>([]);
  const [mySquad, setMySquad] = useState<SquadWithPartner | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadSquad = useCallback(async () => {
    if (!user) return;
    try {
      const sq = await squadService.getMySquad(user.id);
      setMySquad(sq);
    } catch (err) {
      console.error('Error loading my squad:', err);
    }
  }, [user]);

  // Smooth scroll to Living OS workspace when navigating from accepted agreement in messages
  useEffect(() => {
    if (mySquad && (scrollToLivingOs || prefillRent)) {
      const timer = setTimeout(() => {
        const el = document.getElementById('living-os-workspace');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [mySquad, scrollToLivingOs, prefillRent]);

  const loadConnections = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await matchingService.getMutualConnections(
        user.id,
        myProfile,
        myLifestyle
      );
      setConnections(data);
    } catch (err) {
      console.error('Error loading mutual connections:', err);
      setConnections([]);
    } finally {
      setLoading(false);
    }
  }, [user, myProfile, myLifestyle]);

  useEffect(() => {
    loadConnections();
    loadSquad();
  }, [loadConnections, loadSquad, location.key]);

  const handleSquadUp = async (partnerId: string, partnerName: string, locality?: string) => {
    if (!user) return;
    try {
      const res = await squadService.inviteToSquad(user.id, partnerId, locality);
      if (res.success) {
        setToastMessage(`Squad Up invitation sent to ${partnerName}!`);
        loadSquad();
      } else {
        setToastMessage(res.error || 'Failed to send squad invite.');
      }
    } catch (err) {
      console.error('Error inviting to squad:', err);
      setToastMessage('Error sending squad invite.');
    }
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleUnmatch = async (connectionId: string, partnerName: string) => {
    const success = await matchingService.unmatchUser(connectionId);
    if (success) {
      setConnections(prev => prev.filter(c => c.connectionId !== connectionId));
      setActiveMenu(null);
      setToastMessage(`Unmatched with ${partnerName}`);
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#F8F7F3] text-[#252B28] py-8 sm:py-12 px-4 sm:px-6 lg:px-8 relative selection:bg-[#DCE7DC] selection:text-[#243B35]">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -15, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -15, scale: 0.98 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#243B35] text-white text-xs font-semibold shadow-minimal-lg flex items-center gap-2 border border-white/10"
          >
            <Check className="w-3.5 h-3.5 text-[#DCE7DC]" strokeWidth={1.65} />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-[1360px] mx-auto">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCE7DC] text-[#345348] text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
              <span>Mutual Lifestyle Synergy</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif text-[#243B35] tracking-[-0.03em] leading-[1.04] text-balance">
              Mutual Matches
            </h1>
            <p className="text-xs sm:text-sm text-[#858C87] mt-1 max-w-xl font-sans tracking-apple-body">
              Residents who mutually connected with you. You share verified habits, synchronized bedtimes, and aligned housing budgets.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-[#858C87] bg-white border border-[#252B28]/[0.08] px-3.5 py-2 rounded-full shadow-minimal-xs tabular-nums">
              {connections.length} Mutual Matches
            </span>
            <Link
              to="/messages"
              className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#345348] hover:bg-[#243B35] px-4 py-2 rounded-full transition-all duration-150 active:scale-[0.97] shadow-minimal-xs"
            >
              <MessageCircle className="w-4 h-4 text-white/90" strokeWidth={1.65} />
              <span>Open Messages</span>
            </Link>
          </div>
        </div>

        {user && (
          <LikesYouSection
            userId={user.id}
            onToast={text => {
              setToastMessage(text);
              setTimeout(() => setToastMessage(null), 2500);
            }}
            onMatched={name => {
              invalidateCache('matches:');
              void loadConnections();
              setToastMessage(`It’s a match! You and ${name} can chat now.`);
              setTimeout(() => setToastMessage(null), 3000);
            }}
          />
        )}

        {/* Active Co-Applicant Squad Banner */}
        {mySquad && mySquad.status === 'active' && (
          <div className="mb-8 p-4 sm:p-5 rounded-[24px] bg-[#DCE7DC]/80 border border-[#345348]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-minimal-xs">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2.5 overflow-hidden">
                <img
                  src={mySquad.creator.photos?.[0] || mySquad.creator.image_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'}
                  alt={mySquad.creator.name}
                  className="w-10 h-10 rounded-full ring-2 ring-white object-cover"
                />
                <img
                  src={mySquad.partner.photos?.[0] || mySquad.partner.image_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'}
                  alt={mySquad.partner.name}
                  className="w-10 h-10 rounded-full ring-2 ring-white object-cover"
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif font-bold text-sm text-[#243B35]">Active Co-Applicant Squad</span>
                  <span className="text-[10px] font-bold text-[#345348] bg-white px-2 py-0.5 rounded-full uppercase">Paired</span>
                </div>
                <p className="text-xs text-[#5A6560] mt-0.5">
                  Squad partner: <strong className="text-[#243B35]">{mySquad.partner.name}</strong> · Combined Leasing Budget: <strong className="text-[#345348] tabular-nums font-mono font-bold">₹{(mySquad.combined_budget || 40000).toLocaleString('en-IN')}/mo</strong>
                </p>
              </div>
            </div>

            <Link
              to={`/explore?maxRent=${mySquad.combined_budget || 40000}`}
              className="px-4 py-2 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-semibold flex items-center gap-1.5 transition active:scale-[0.97] shadow-minimal-xs shrink-0"
            >
              <span>Browse Homes Within Combined Budget</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#DCE7DC]" />
            </Link>
          </div>
        )}

        {/* Living OS: Day-1 Deposit Shield & Living Split Ledger Workspace */}
        {mySquad && mySquad.status === 'active' && user && (
          <div id="living-os-workspace">
            <LivingOsSection
              squad={mySquad}
              currentUserId={user.id}
              currentUserName={myProfile?.name || 'You'}
              prefillRent={prefillRent}
              initialTab={prefillRent ? 'ledger' : 'deposit'}
            />
          </div>
        )}

        {/* Content Section */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div
                key={i}
                className="aspect-[3/4] rounded-[28px] shimmer-mask border border-[#252B28]/[0.08]"
              />
            ))}
          </div>
        ) : connections.length === 0 ? (
          /* MANDATORY EMPTY STATE: Explaining mutual matching honestly */
          <div className="text-center py-20 px-8 bg-white rounded-[28px] border border-[#252B28]/[0.08] shadow-[0_2px_8px_rgba(27,45,40,0.03),0_16px_40px_-12px_rgba(27,45,40,0.07)] max-w-lg mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-[#DCE7DC] flex items-center justify-center mx-auto mb-4 text-[#345348]">
              <Heart className="w-7 h-7 text-[#345348]" strokeWidth={1.65} />
            </div>
            <h3 className="text-2xl font-serif text-[#243B35] tracking-apple-display">
              No mutual matches yet
            </h3>
            <p className="text-xs sm:text-sm text-[#858C87] mt-2 mb-4 max-w-sm mx-auto leading-relaxed font-sans tracking-apple-body">
              In Tru-Nest, connections are formed only when two residents mutually connect. Discover other verified residents in Pune to start matching.
            </p>

            {/* 3-Step Visual Lifecycle Explainer */}
            <div className="my-6 p-4 rounded-2xl bg-[#F8F7F3] border border-[#252B28]/10 text-left space-y-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6560] block">
                How Tru-Nest Co-Living Works:
              </span>
              <div className="grid grid-cols-1 gap-2.5 text-xs text-[#14221E]">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-[#345348] text-white flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                    1
                  </div>
                  <span><strong>Mutual Match:</strong> Connect with verified residents based on 13-axis lifestyle rhythm.</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-[#345348] text-white flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                    2
                  </div>
                  <span><strong>In-Chat Split & Rules:</strong> Mutually agree on rent, security deposit, and house rules.</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-[#345348] text-white flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                    3
                  </div>
                  <span><strong>Unlock Tru-Nest Living OS:</strong> Protect your security deposit and manage monthly shared expenses.</span>
                </div>
              </div>
            </div>

            <Link
              to="/discover"
              className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] bg-[#345348] hover:bg-[#243B35] text-white rounded-full text-xs font-semibold transition-all duration-150 active:scale-[0.97] shadow-sm"
            >
              <span>Discover Flatmates in Pune</span>
              <ArrowRight className="w-4 h-4 text-[#DCE7DC]" strokeWidth={1.65} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {connections.map((item, i) => {
              const profile = item.partnerProfile;
              const displayPhoto =
                (profile.photos && profile.photos.length > 0 && profile.photos[0]) ||
                profile.image_url ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80';

              return (
                <motion.div
                  key={item.connectionId}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-[28px] overflow-hidden border border-[#252B28]/[0.08] shadow-[0_2px_8px_rgba(27,45,40,0.03),0_16px_40px_-12px_rgba(27,45,40,0.07)] hover:shadow-[0_4px_16px_rgba(27,45,40,0.05),0_24px_48px_-12px_rgba(27,45,40,0.10)] transition-all group flex flex-col justify-between"
                >
                  <div>
                    {/* Portrait Image */}
                    <div className="relative aspect-[4/3.8] w-full overflow-hidden bg-[#F4F5F1]">
                      <img
                        src={displayPhoto}
                        alt={profile.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 ease-apple group-hover:scale-[1.02]"
                      />

                      {/* Compatibility Badge */}
                      <Link
                        to={`/compatibility/${profile.id}`}
                        className="absolute top-3.5 right-3.5 px-3 py-1 rounded-full text-xs font-bold text-[#345348] bg-[#DCE7DC]/95 shadow-minimal-xs flex items-center gap-1.5 hover:bg-white transition"
                        title="View Compatibility Matrix"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#345348]" />
                        <span className="tabular-nums">{item.compatibility.overall}% match</span>
                      </Link>

                      {/* Action Menu (3 Dots) */}
                      <div className="absolute top-3.5 left-3.5">
                        <button
                          onClick={() => setActiveMenu(activeMenu === item.connectionId ? null : item.connectionId)}
                          className="p-2 rounded-full bg-white/90 hover:bg-white text-[#858C87] hover:text-[#252B28] transition shadow-minimal-xs border border-white/60 active:scale-[0.95]"
                          aria-label="Options"
                        >
                          <MoreVertical className="w-3.5 h-3.5" strokeWidth={1.65} />
                        </button>

                        {activeMenu === item.connectionId && (
                          <div className="absolute left-0 mt-1.5 w-36 bg-white rounded-2xl shadow-minimal-lg border border-[#252B28]/[0.08] p-1.5 z-30 animate-in fade-in">
                            <button
                              onClick={() => handleUnmatch(item.connectionId, profile.name)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl text-left transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.65} /> Unmatch
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Badges: Resident Video Selfie & Institutional Campus/Work Trust */}
                      <div className="absolute bottom-3.5 left-3.5 flex flex-wrap items-center gap-1.5 max-w-[85%] z-10">
                        {profile.is_verified && (
                          <div className="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[#14221E] bg-[#DCE7DC]/95 shadow-minimal-xs flex items-center gap-1 border border-white/20 shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                            <span>Verified Resident</span>
                          </div>
                        )}
                        {(profile as any).verified_institution && (
                          <div className="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[#14221E] bg-[#DCE7DC]/95 shadow-minimal-xs border border-white/20 flex items-center gap-1 shrink-0" title={`Verified at ${(profile as any).verified_institution}`}>
                            <GraduationCap className="w-3.5 h-3.5 text-[#345348]" strokeWidth={1.65} />
                            <span className="truncate max-w-[120px]">Verified · {(profile as any).verified_institution}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Profile Information */}
                    <div className="p-5">
                      <h3 className="text-base font-serif font-bold text-[#243B35]">
                        {profile.name}{profile.age ? `, ${profile.age}` : ''}
                      </h3>
                      <p className="text-xs text-[#858C87] mt-0.5 flex items-center gap-1">
                        <Building className="w-3 h-3 text-[#345348]" strokeWidth={1.65} />
                        <span>{profile.profession || 'Resident'}</span>
                      </p>
                      <p className="text-xs text-[#858C87] mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#345348]" strokeWidth={1.65} />
                        <span>{profile.locality}, {profile.city}</span>
                      </p>

                      <div className="mt-3 pt-3 border-t border-[#252B28]/[0.08] flex items-center justify-between">
                        <span className="text-[10px] text-[#858C87] font-bold uppercase tracking-wider">Target Budget</span>
                        <span className="text-sm font-bold text-[#243B35] tabular-nums">
                          ₹{profile.budget.toLocaleString('en-IN')}<span className="text-[10px] font-normal text-[#858C87]">/mo</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Actions */}
                  <div className="p-5 pt-0">
                    <div className="flex gap-2 pt-2 border-t border-[#252B28]/[0.08]">
                      <Link
                        to={`/messages/${profile.id}`}
                        className="flex-1 py-2.5 bg-[#345348] hover:bg-[#243B35] text-white text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97] shadow-minimal-xs"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-white/90" strokeWidth={1.65} /> Chat
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleSquadUp(profile.id, profile.name, profile.locality)}
                        className="px-3.5 py-2.5 bg-[#DCE7DC] hover:bg-[#cde0cd] text-[#345348] border border-[#345348]/20 text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
                        title="Squad Up and merge budgets"
                      >
                        <Users className="w-3.5 h-3.5" strokeWidth={1.65} />
                        <span className="hidden sm:inline">Squad Up</span>
                      </button>
                      <Link
                        to={`/profile/${profile.id}`}
                        className="px-3.5 py-2.5 bg-[#F8F7F3] hover:bg-[#F4F5F1] border border-[#252B28]/[0.08] text-xs font-semibold text-[#252B28] rounded-full transition-all duration-150 active:scale-[0.97]"
                      >
                        Profile
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchesPage;
