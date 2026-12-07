import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Grid3X3, Layers, RotateCcw, SlidersHorizontal, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { profileService, type LifestyleRow, type ProfileRow } from '../services/profileService';
import { matchingService } from '../services/matchingService';
import { monetizationService } from '../services/monetizationService';
import { getDemoDecisions, resetDemoDecisions } from '../services/demoStore';
import { ENABLE_SAMPLE_DATA, isDemoProfile, isSampleId } from '../data/sampleData';
import { MICRO_CORRIDORS } from '../data/corridors';
import FlatmateCard from '../components/FlatmateCard';
import SwipeDeck from '../components/discovery/SwipeDeck';
import MatchOverlay from '../components/discovery/MatchOverlay';
import type { DeckItem, SwipeDirection } from '../components/discovery/deckTypes';
import { FloatingPillSearch } from '../components/navigation/FloatingPillSearch';
import { UrgencyPassBanner } from '../components/monetization/UrgencyPassBanner';
import IdentityVerificationModal from '../components/IdentityVerificationModal';
import TrustBadgeStrip from '../components/TrustBadgeStrip';
import { playMatchChime, playTap } from '../utils/soundEngine';
import type { UserPassRow } from '../types/database.types';

const ALL_PUNE = 'All Pune Areas';
const DEFAULT_MAX_BUDGET = 35000;
const FEED_SIZE = 100; // the most get_discover_feed returns in one call

interface Filters {
  locality: string;
  corridor: string;
  maxBudget: number;
  lifestyle: string;
}

// "Hinjewadi" and "Hinjawadi" are both in common use.
const normalise = (text: string | null | undefined) => (text || '').toLowerCase().replace('hinje', 'hinja');

const inCorridor = (locality: string, corridorId: string) => {
  const corridor = MICRO_CORRIDORS.find(c => c.id === corridorId);
  return !corridor?.localities.length || corridor.localities.some(l => normalise(locality).includes(normalise(l)));
};

/** Real profiles must be verified and have 6 photos. Demo people are exempt, in demo mode only. */
function isListable(p: ProfileRow): boolean {
  if (isDemoProfile(p.id)) return true;
  const photos = p.photo_urls?.length ? p.photo_urls : p.photos || [];
  return (p.identity_verified === true || p.is_verified === true) && photos.filter(Boolean).length >= 6;
}

function passesFilters(p: ProfileRow, l: LifestyleRow | null, f: Filters): boolean {
  if (!inCorridor(p.locality, f.corridor)) return false;
  if (f.locality !== ALL_PUNE && !normalise(p.locality).includes(normalise(f.locality))) return false;
  if (p.budget > f.maxBudget) return false;
  switch (f.lifestyle) {
    case 'verified':
      return Boolean(p.is_verified || p.identity_verified);
    case 'early-bird':
      return !l?.sleep_schedule || l.sleep_schedule === 'Early bird';
    case 'veg':
      return !l?.food_preference || l.food_preference === 'Vegetarian' || l.food_preference === 'Vegan';
    case 'non-smoker':
      return !l?.smoking;
    case 'pet-friendly':
      return !l || l.pets;
    default:
      return true;
  }
}

/** Landing page links use ?corridor=Baner · Balewadi */
function filtersFromUrl(params: URLSearchParams): Filters {
  const names = (params.get('corridor') || '').split('·').map(s => s.trim()).filter(Boolean);
  const corridor = names.length
    ? MICRO_CORRIDORS.find(c => c.localities.some(l => names.some(n => normalise(l) === normalise(n))))
    : undefined;
  return {
    corridor: corridor?.id || 'all',
    locality: !corridor && names[0] ? names[0] : ALL_PUNE,
    maxBudget: DEFAULT_MAX_BUDGET,
    lifestyle: 'all',
  };
}

export const DiscoverPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, profile: myProfile, lifestyle: myLifestyle, refreshProfile } = useAuth();
  const userId = user?.id;

  const [viewMode, setViewMode] = useState<'deck' | 'grid'>('deck');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => filtersFromUrl(searchParams));
  const patchFilters = (patch: Partial<Filters>) => setFilters(prev => ({ ...prev, ...patch }));

  const [loading, setLoading] = useState(true);
  const [feed, setFeed] = useState<{ profile: ProfileRow; lifestyle: LifestyleRow | null }[]>([]);
  const [decided, setDecided] = useState<Set<string>>(new Set());
  const [lastPass, setLastPass] = useState<{ item: DeckItem; saved: Promise<boolean> } | null>(null);
  const [match, setMatch] = useState<ProfileRow | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [activePass, setActivePass] = useState<UserPassRow | null>(null);

  // Saves still running, by profile ID. The card leaves first; a failed save brings it back.
  const pendingSaves = useRef<Record<string, Promise<boolean>>>({});

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.error ? 5000 : 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    monetizationService.getActiveUrgencyPass(userId).then(pass => {
      if (mounted) setActivePass(pass);
    });
    return () => {
      mounted = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    setLoading(true);
    profileService
      .getDiscoverFeed('Pune', 0, FEED_SIZE)
      .catch(err => {
        console.error('Error loading discover profiles:', err);
        return [];
      })
      .then(rows => {
        if (!mounted) return;
        setFeed(rows.filter(r => r.profile.id !== userId));
        setDecided(new Set(Object.keys(getDemoDecisions(userId))));
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [userId]);

  const remaining = useMemo<DeckItem[]>(
    () =>
      feed
        .filter(({ profile: p }) => isListable(p) && !decided.has(p.id))
        .map(row => ({
          ...row,
          compatibility: matchingService.calculateFromRows(myProfile, myLifestyle, row.profile, row.lifestyle),
        })),
    [feed, decided, myProfile, myLifestyle]
  );
  const visible = useMemo(
    () => remaining.filter(({ profile, lifestyle }) => passesFilters(profile, lifestyle, filters)),
    [remaining, filters]
  );

  const hide = useCallback((id: string) => setDecided(prev => new Set(prev).add(id)), []);
  const restore = useCallback((id: string) => {
    setDecided(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const saveDecision = useCallback(
    (item: DeckItem, direction: SwipeDirection) => {
      if (!userId) return;
      const { profile } = item;
      playTap();
      const saved =
        direction === 'left'
          ? matchingService.passUser(userId, profile.id)
          : matchingService.likeUser(userId, profile.id, item.compatibility.overall).then(result => {
              if (result.success && result.isMutual) {
                playMatchChime();
                setMatch(profile);
              }
              return result.success;
            });
      pendingSaves.current[profile.id] = saved.catch(() => false);
      if (direction === 'left') setLastPass({ item, saved: pendingSaves.current[profile.id] });
    },
    [userId]
  );

  const finishDecision = useCallback(
    (item: DeckItem) => {
      const { id, name } = item.profile;
      hide(id);
      void pendingSaves.current[id]?.then(ok => {
        delete pendingSaves.current[id];
        if (ok) return;
        restore(id);
        setLastPass(prev => (prev?.item.profile.id === id ? null : prev));
        setToast({ text: `Couldn't save your choice for ${name}. Please try again.`, error: true });
      });
    },
    [hide, restore]
  );

  const undoLastPass = useCallback(async () => {
    if (!lastPass || !userId) return;
    const { item, saved } = lastPass;
    setLastPass(null);
    if (!(await saved)) return; // the failed save already restored the card
    if (await matchingService.undoPass(userId, item.profile.id)) {
      restore(item.profile.id);
    } else {
      setLastPass(prev => prev ?? lastPass);
      setToast({ text: `Couldn't undo. ${item.profile.name} is still passed.`, error: true });
    }
  }, [lastPass, restore, userId]);

  const decideFromGrid = (item: DeckItem, direction: SwipeDirection) => {
    if (item.profile.id in pendingSaves.current) return;
    saveDecision(item, direction);
    finishDecision(item);
  };

  const openChat = useCallback((id: string) => navigate(`/messages/${id}`), [navigate]);

  const startOver = () => {
    if (!userId) return;
    resetDemoDecisions(userId);
    const kept = new Set(Object.keys(getDemoDecisions(userId)));
    setDecided(prev => new Set([...prev].filter(id => !isSampleId(id) || kept.has(id))));
    setLastPass(null);
  };

  const resetFilters = () =>
    setFilters({ locality: ALL_PUNE, corridor: 'all', maxBudget: DEFAULT_MAX_BUDGET, lifestyle: 'all' });

  const filterCount =
    Number(filters.locality !== ALL_PUNE) +
    Number(filters.corridor !== 'all') +
    Number(filters.maxBudget !== DEFAULT_MAX_BUDGET) +
    Number(filters.lifestyle !== 'all');

  const pill = 'flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors';

  return (
    <div className="relative min-h-[calc(100dvh-68px)] overflow-x-hidden bg-[#F8F7F3] px-4 py-3 text-[#252B28] sm:px-6 md:py-5">
      {toast && (
        <div
          role={toast.error ? 'alert' : 'status'}
          className={`fixed left-1/2 top-20 z-[70] w-max max-w-[90vw] -translate-x-1/2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-white shadow-minimal-lg ${
            toast.error ? 'bg-[#9B3A2E]' : 'bg-[#243B35]'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="mx-auto max-w-6xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="font-serif text-2xl text-[#243B35] max-[380px]:sr-only sm:text-3xl">Flatmates</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen(open => !open)}
              aria-expanded={filtersOpen}
              aria-controls="discover-filters"
              className={`${pill} border border-[#DDE1DA] bg-white lg:hidden`}
            >
              <SlidersHorizontal className="h-4 w-4" /> Filters{filterCount > 0 ? ` (${filterCount})` : ''}
            </button>
            <div className="flex rounded-full border border-[#DDE1DA] bg-white p-0.5" role="group" aria-label="View">
              {(
                [
                  ['deck', 'Swipe', Layers],
                  ['grid', 'Grid', Grid3X3],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={`${pill} !min-h-[36px] ${viewMode === mode ? 'bg-[#345348] text-white' : 'text-[#5A6560]'}`}
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={viewMode === 'deck' ? 'lg:grid lg:grid-cols-[320px_minmax(0,1fr)_320px] lg:items-start lg:gap-8' : ''}>
          <div id="discover-filters" className={`${filtersOpen ? 'block' : 'hidden'} mb-4 min-w-0 lg:block`}>
            <FloatingPillSearch
              selectedLocality={filters.locality}
              onLocalityChange={locality => patchFilters({ locality })}
              maxBudget={filters.maxBudget}
              onBudgetChange={maxBudget => patchFilters({ maxBudget })}
              lifestyleCategory={filters.lifestyle}
              onLifestyleCategoryChange={lifestyle => patchFilters({ lifestyle })}
              totalResults={visible.length}
              mode="flatmates"
            />
            <div className={`mt-3 flex gap-1.5 overflow-x-auto pb-1 ${viewMode === 'deck' ? 'lg:flex-wrap' : 'lg:justify-center'}`}>
              {MICRO_CORRIDORS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={filters.corridor === c.id}
                  onClick={() => patchFilters({ corridor: c.id })}
                  className={`${pill} shrink-0 border ${
                    filters.corridor === c.id ? 'border-[#345348] bg-[#345348] text-white' : 'border-[#DDE1DA] bg-white text-[#4A5550]'
                  }`}
                >
                  {c.label}
                  <span className="tabular-nums opacity-70">
                    {remaining.filter(r => inCorridor(r.profile.locality, c.id)).length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            {loading ? (
              <div className="shimmer-mask mx-auto h-[calc(100dvh-290px)] max-h-[700px] min-h-[400px] w-full max-w-[440px] rounded-[28px] border border-[#E9EBE6]" />
            ) : visible.length === 0 ? (
              <div className="mx-auto max-w-md rounded-[28px] border border-[#E9EBE6] bg-white px-6 py-12 text-center">
                <Users className="mx-auto h-10 w-10 text-[#345348]" />
                <h2 className="mt-4 font-serif text-2xl text-[#243B35]">
                  {remaining.length > 0 ? 'No one fits these filters' : "You've seen everyone for now"}
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#5A6560]">
                  {remaining.length > 0
                    ? `${remaining.length} more ${remaining.length === 1 ? 'person is' : 'people are'} looking in Pune. Widen your filters to see them.`
                    : 'New people join as they finish verification. Check back soon.'}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {remaining.length > 0 && (
                    <button type="button" onClick={resetFilters} className={`${pill} bg-[#345348] text-white`}>
                      Clear filters
                    </button>
                  )}
                  {ENABLE_SAMPLE_DATA && remaining.length === 0 && (
                    <button type="button" onClick={startOver} className={`${pill} bg-[#345348] text-white`}>
                      <RotateCcw className="h-4 w-4" /> Start over
                    </button>
                  )}
                  {lastPass && (
                    <button type="button" onClick={undoLastPass} className={`${pill} border border-[#DDE1DA] bg-white`}>
                      Undo last pass
                    </button>
                  )}
                </div>
              </div>
            ) : viewMode === 'deck' ? (
              <SwipeDeck
                items={visible}
                me={myProfile}
                myLifestyle={myLifestyle}
                onDecide={saveDecision}
                onExited={finishDecision}
                onMessage={item => openChat(item.profile.id)}
                onUndo={undoLastPass}
                canUndo={Boolean(lastPass)}
                disabled={Boolean(match) || isKycModalOpen}
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visible.map((item, i) => (
                  <FlatmateCard
                    key={item.profile.id}
                    profile={{ ...item.profile, lifestyle: item.lifestyle || undefined }}
                    index={i}
                    onLike={() => decideFromGrid(item, 'right')}
                    onPass={() => decideFromGrid(item, 'left')}
                    onReplyPrompt={() => openChat(item.profile.id)}
                  />
                ))}
              </div>
            )}

          </div>
        </div>

        {user && (
          <div className="mx-auto mt-10 max-w-4xl space-y-4">
            {(!myProfile?.identity_verified || !myProfile?.is_verified) && (
              <div className="flex justify-center">
                <TrustBadgeStrip
                  isOwnerPending
                  kycProgressText="Verify your identity so others can see you"
                  onOpenVerification={() => setIsKycModalOpen(true)}
                />
              </div>
            )}
            <UrgencyPassBanner
              userId={user.id}
              activePass={activePass}
              onPassActivated={setActivePass}
              locality={myProfile?.locality || 'Pune'}
            />
          </div>
        )}
      </div>

      {match && (
        <MatchOverlay
          me={myProfile}
          partner={match}
          onMessage={() => openChat(match.id)}
          onClose={() => setMatch(null)}
        />
      )}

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

export default DiscoverPage;
