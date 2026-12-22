import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Grid3X3, Layers, RefreshCw, ScanFace, SlidersHorizontal, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DiscoverFeedError, profileService, type LifestyleRow, type ProfileRow } from '../services/profileService';
import { matchingService } from '../services/matchingService';
import { monetizationService } from '../services/monetizationService';
import { getDemoDecisions } from '../services/demoStore';
import { ENABLE_SAMPLE_DATA, demoId, getDemoPerson, isDemoProfile, isSampleId } from '../data/sampleData';
import { MICRO_CORRIDORS } from '../data/corridors';
import FlatmateCard from '../components/FlatmateCard';
import SwipeDeck from '../components/discovery/SwipeDeck';
import MatchOverlay from '../components/discovery/MatchOverlay';
import type { DeckItem, SwipeDirection } from '../components/discovery/deckTypes';
import { FloatingPillSearch } from '../components/navigation/FloatingPillSearch';
import { UrgencyPassBanner } from '../components/monetization/UrgencyPassBanner';
import { isFaceVerifiedProfile } from '../services/faceVerificationService';
import { useFaceVerification } from '../context/FaceVerificationContext';
import { invalidateCache } from '../utils/queryCache';
import { mergeFeed } from '../utils/feedMerge';
import { onResume } from '../lib/realtime';
import { playMatchChime, playTap } from '../utils/soundEngine';
import type { UserPassRow } from '../types/database.types';

const ALL_PUNE = 'All Pune Areas';
/** FloatingPillSearch shows 65000 and up as "Any Budget": no limit until the person picks one. */
const BUDGET_ANY = 65000;
const REFRESH_MIN_GAP_MS = 10000;
const REFRESH_EVERY_MS = 60000;
/** Add demo people when fewer than this many cards are left. */
const TOP_UP_BELOW = 10;
const DEMO_BATCH = 20;
/** The most demo people one top-up looks at, for filters that match nobody. */
const DEMO_SCAN_LIMIT = 2000;
/** Swiped demo people kept for undo; older ones are dropped so a long session doesn't keep growing. */
const KEEP_SWIPED_DEMOS = 20;
const GRID_STEP = 24;

type FeedItem = { profile: ProfileRow; lifestyle: LifestyleRow | null };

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

/** Real profiles must be face verified and have 6 photos. Demo people are exempt, in demo mode only. */
function isListable(p: ProfileRow): boolean {
  if (isDemoProfile(p.id)) return true;
  const photos = p.photo_urls?.length ? p.photo_urls : p.photos || [];
  return isFaceVerifiedProfile(p) && photos.filter(Boolean).length >= 6;
}

function passesFilters(p: ProfileRow, l: LifestyleRow | null, f: Filters): boolean {
  if (!inCorridor(p.locality, f.corridor)) return false;
  if (f.locality !== ALL_PUNE && !normalise(p.locality).includes(normalise(f.locality))) return false;
  if (f.maxBudget < BUDGET_ANY && p.budget > f.maxBudget) return false;
  switch (f.lifestyle) {
    case 'verified':
      return isFaceVerifiedProfile(p);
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
    maxBudget: BUDGET_ANY,
    lifestyle: 'all',
  };
}

export const DiscoverPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, profile: myProfile, lifestyle: myLifestyle } = useAuth();
  const { isDemoPreview, isVerified: faceVerified, openVerification } = useFaceVerification();
  const userId = user?.id;
  const city = myProfile?.city || 'Pune';

  const [viewMode, setViewMode] = useState<'deck' | 'grid'>('deck');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => filtersFromUrl(searchParams));
  const filtersKey = JSON.stringify(filters);
  /** The filters for which a full scan of demo people found nobody. */
  const [noDemosFor, setNoDemosFor] = useState<string | null>(null);
  const [gridLimit, setGridLimit] = useState(GRID_STEP);
  const nextDemo = useRef(0);
  // A new filter gets a fresh scan, and the grid starts from the top again.
  const changeFilters = (next: (prev: Filters) => Filters) => {
    setFilters(next);
    setNoDemosFor(null);
    setGridLimit(GRID_STEP);
  };
  const patchFilters = (patch: Partial<Filters>) => changeFilters(prev => ({ ...prev, ...patch }));

  const [loading, setLoading] = useState(true);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  /** Why real people are missing: not really face verified, or the request failed. */
  const [feedError, setFeedError] = useState<'face_gate' | 'network' | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [decided, setDecided] = useState<Set<string>>(new Set());
  const [lastPass, setLastPass] = useState<{ item: DeckItem; saved: Promise<boolean> } | null>(null);
  const [match, setMatch] = useState<ProfileRow | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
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

  // Real people only; demo people are generated below. Feed errors are shown, not swallowed.
  const loadFeed = useCallback(
    async (fresh: boolean): Promise<{ items: FeedItem[]; error: 'face_gate' | 'network' | null }> => {
      if (fresh) invalidateCache('discover:real:');
      let real: FeedItem[] = [];
      let error: 'face_gate' | 'network' | null = null;
      try {
        real = await profileService.getRealDiscoverFeed(city);
      } catch (err) {
        error = err instanceof DiscoverFeedError ? err.kind : 'network';
        if (error === 'network') console.error('Error loading discover profiles:', err);
      }
      const items = real.filter(r => r.profile.id !== userId);
      return { items, error };
    },
    [city, userId]
  );

  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    setLoading(true);
    void loadFeed(false).then(({ items, error }) => {
      if (!mounted) return;
      nextDemo.current = 0;
      setNoDemosFor(null);
      setFeed(items);
      setFeedError(error);
      setDecided(new Set(Object.keys(getDemoDecisions(userId))));
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [userId, loadFeed]);

  // Background refresh (tab regains focus, retry): new people join without moving the current card.
  const currentIdRef = useRef<string | null>(null);
  const lastRefresh = useRef(0);
  const refreshFeed = useCallback(
    async (force = false) => {
      if (!userId) return;
      const now = Date.now();
      if (!force && now - lastRefresh.current < REFRESH_MIN_GAP_MS) return;
      lastRefresh.current = now;
      const { items, error } = await loadFeed(true);
      setFeedError(error);
      // On a failure keep what's on screen.
      if (error === 'network') return;
      setFeed(prev =>
        mergeFeed(prev, [...items, ...prev.filter(r => isSampleId(r.profile.id))], currentIdRef.current, isSampleId)
      );
    },
    [loadFeed, userId]
  );

  useEffect(() => {
    if (!userId) return;
    const onFocus = () => void refreshFeed();
    window.addEventListener('focus', onFocus);
    const stopResume = onResume(onFocus);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') onFocus();
    }, REFRESH_EVERY_MS);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      stopResume();
    };
  }, [refreshFeed, userId]);

  // Real scan just passed: real people are available now.
  const wasVerified = useRef(faceVerified);
  useEffect(() => {
    if (faceVerified && !wasVerified.current) void refreshFeed(true);
    wasVerified.current = faceVerified;
  }, [faceVerified, refreshFeed]);

  const retryFeed = async () => {
    setRetrying(true);
    await refreshFeed(true);
    setRetrying(false);
  };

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
  useEffect(() => {
    currentIdRef.current = visible[0]?.profile.id ?? null;
  }, [visible]);
  const showRealScanBanner = isDemoPreview || feedError === 'face_gate';

  // Demo mode: the deck never ends. When few cards are left, add more demo people who
  // fit the filters. Anyone already liked, passed or blocked is skipped.
  const wanted = viewMode === 'deck' ? TOP_UP_BELOW : gridLimit + TOP_UP_BELOW;
  useEffect(() => {
    if (!ENABLE_SAMPLE_DATA || !userId || loading) return;
    if (visible.length >= wanted || noDemosFor === filtersKey) return;

    const decisions = getDemoDecisions(userId);
    const batch: FeedItem[] = [];
    let i = nextDemo.current;
    for (const stop = i + DEMO_SCAN_LIMIT; i < stop && batch.length < DEMO_BATCH; i++) {
      if (decisions[demoId(i)]) continue;
      const person = getDemoPerson(i);
      if (person && passesFilters(person.profile, person.lifestyle, filters)) {
        batch.push({ profile: person.profile, lifestyle: person.lifestyle });
      }
    }
    nextDemo.current = i;
    if (batch.length === 0) {
      setNoDemosFor(filtersKey);
      return;
    }

    const swiped = feed
      .map(r => r.profile.id)
      .filter(id => isSampleId(id) && decided.has(id) && !(id in pendingSaves.current) && id !== lastPass?.item.profile.id);
    const drop = new Set(swiped.slice(0, Math.max(0, swiped.length - KEEP_SWIPED_DEMOS)));
    setFeed(prev => {
      const known = new Set(prev.map(r => r.profile.id));
      return [...prev.filter(r => !drop.has(r.profile.id)), ...batch.filter(r => !known.has(r.profile.id))];
    });
  }, [decided, feed, filters, filtersKey, lastPass, loading, noDemosFor, userId, visible.length, wanted]);

  // Grid view: show (and generate) more people as the user scrolls.
  const gridEnd = useRef<HTMLDivElement>(null);
  const moreInGrid = visible.length > gridLimit || (ENABLE_SAMPLE_DATA && noDemosFor !== filtersKey);
  useEffect(() => {
    const el = gridEnd.current;
    if (viewMode !== 'grid' || !el || !moreInGrid) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) setGridLimit(n => n + GRID_STEP);
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [gridLimit, moreInGrid, viewMode, visible.length]);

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

  const resetFilters = () =>
    changeFilters(() => ({ locality: ALL_PUNE, corridor: 'all', maxBudget: BUDGET_ANY, lifestyle: 'all' }));

  const filterCount =
    Number(filters.locality !== ALL_PUNE) +
    Number(filters.corridor !== 'all') +
    Number(filters.maxBudget < BUDGET_ANY) +
    Number(filters.lifestyle !== 'all');

  // In demo mode the deck is only empty for a moment, unless the filters match nobody at all.
  const noMatches =
    visible.length === 0 && filterCount > 0 && (ENABLE_SAMPLE_DATA ? noDemosFor === filtersKey : remaining.length > 0);
  const generating = ENABLE_SAMPLE_DATA && visible.length === 0 && !noMatches;

  const pill = 'flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors';

  const undoButton = lastPass && (
    <button type="button" onClick={undoLastPass} className={`${pill} border border-[#DDE1DA] bg-white`}>
      Undo last pass
    </button>
  );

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

        {showRealScanBanner && (
          <div
            role="status"
            className="mb-4 flex flex-col gap-3 rounded-[20px] border border-[#345348]/20 bg-[#DCE7DC]/60 p-4 sm:flex-row sm:items-center"
          >
            <ScanFace className="h-6 w-6 shrink-0 text-[#345348]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#1C221F]">Do the real face scan to see real people and be seen by them</p>
              <p className="mt-0.5 text-xs text-[#4A5550]">
                {ENABLE_SAMPLE_DATA ? 'Right now you’re only seeing demo people. ' : ''}It takes about 30 seconds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openVerification('gate')}
              className={`${pill} shrink-0 justify-center bg-[#345348] text-white hover:bg-[#253D35]`}
            >
              <ScanFace className="h-4 w-4" /> Do the real scan
            </button>
          </div>
        )}

        {feedError === 'network' && (
          <div role="alert" className="mb-4 flex flex-col gap-3 rounded-[20px] border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm font-semibold text-amber-900">
              We couldn’t load real people. Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={retryFeed}
              disabled={retrying}
              className={`${pill} shrink-0 justify-center border border-amber-300 bg-white text-amber-900 disabled:opacity-60`}
            >
              <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} /> Retry
            </button>
          </div>
        )}

        <div className={viewMode === 'deck' ? 'lg:grid lg:grid-cols-[320px_minmax(0,1fr)_320px] lg:items-start lg:gap-8' : ''}>
          <div id="discover-filters" className={`${filtersOpen ? 'block' : 'hidden'} mb-4 min-w-0 lg:block`}>
            <FloatingPillSearch
              selectedLocality={filters.locality}
              onLocalityChange={locality => patchFilters({ locality })}
              maxBudget={filters.maxBudget}
              onBudgetChange={maxBudget => patchFilters({ maxBudget })}
              lifestyleCategory={filters.lifestyle}
              onLifestyleCategoryChange={lifestyle => patchFilters({ lifestyle })}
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
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            {loading || generating ? (
              <div className="shimmer-mask mx-auto h-[calc(100dvh-290px)] max-h-[700px] min-h-[400px] w-full max-w-[440px] rounded-[28px] border border-[#E9EBE6]" />
            ) : noMatches ? (
              <div className="mx-auto max-w-md rounded-[28px] border border-[#E9EBE6] bg-white px-6 py-10 text-center">
                <Users className="mx-auto h-9 w-9 text-[#345348]" />
                <h2 className="mt-3 font-serif text-2xl text-[#243B35]">No one fits these filters</h2>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={resetFilters} className={`${pill} bg-[#345348] text-white`}>
                    Clear filters
                  </button>
                  {undoButton}
                </div>
              </div>
            ) : visible.length === 0 ? (
              <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-3 py-6 text-sm text-[#5A6560]">
                <p role="status">Looking for new flatmates</p>
                {undoButton}
              </div>
            ) : viewMode === 'deck' ? (
              <SwipeDeck
                items={visible.slice(0, 5)}
                me={myProfile}
                myLifestyle={myLifestyle}
                onDecide={saveDecision}
                onExited={finishDecision}
                onMessage={item => openChat(item.profile.id)}
                onUndo={undoLastPass}
                canUndo={Boolean(lastPass)}
                disabled={Boolean(match)}
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {visible.slice(0, gridLimit).map((item, i) => (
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
                {moreInGrid && <div ref={gridEnd} className="h-10" aria-hidden />}
              </>
            )}

          </div>
        </div>

        {user && (
          <div className="mx-auto mt-10 max-w-4xl space-y-4">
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
    </div>
  );
};

export default DiscoverPage;
