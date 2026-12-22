import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  X,
  MapPin,
  Check,
  Home,
  ShieldCheck,
  Sun,
  Utensils,
  Wifi,
  Wind,
  Heart,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { playTap } from '../../utils/soundEngine';

export interface FloatingPillSearchProps {
  selectedLocality: string;
  onLocalityChange: (loc: string) => void;
  maxBudget: number;
  onBudgetChange: (budget: number) => void;
  moveInTimeline?: string;
  onMoveInChange?: (val: string) => void;
  roomType?: string;
  onRoomTypeChange?: (val: string) => void;
  lifestyleCategory?: string;
  onLifestyleCategoryChange?: (val: string) => void;
  totalResults?: number;
  mode?: 'homes' | 'flatmates';
}

const PUNE_LOCALITIES = [
  'All Pune Areas',
  'Baner',
  'Koregaon Park',
  'Viman Nagar',
  'Kharadi',
  'Wakad',
  'Kothrud',
  'Hinjewadi',
  'Aundh',
];

const BUDGET_PRESETS = [
  { label: 'Under ₹15k', val: 15000 },
  { label: 'Under ₹22k', val: 22000 },
  { label: 'Under ₹30k', val: 30000 },
  { label: 'Under ₹45k', val: 45000 },
  { label: '₹50k+', val: 65000 },
];

const TIMELINE_PRESETS = [
  'Anytime',
  'Immediate',
  'Within 2 weeks',
  'Next month',
];

const ROOM_TYPES = ['All Types', 'Private room', 'Shared room', 'Entire flat'];

export const CATEGORY_ICONS = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'verified', label: 'Verified Homes', icon: ShieldCheck },
  { id: 'early-bird', label: 'Early Birds', icon: Sun },
  { id: 'veg', label: 'Veg Kitchen', icon: Utensils },
  { id: 'wfh', label: 'WFH Setup', icon: Wifi },
  { id: 'non-smoker', label: 'Non-Smoker', icon: Wind },
  { id: 'pet-friendly', label: 'Pet Friendly', icon: Heart },
];

export const FloatingPillSearch: React.FC<FloatingPillSearchProps> = ({
  selectedLocality,
  onLocalityChange,
  maxBudget,
  onBudgetChange,
  moveInTimeline = 'Anytime',
  onMoveInChange,
  roomType = 'All Types',
  onRoomTypeChange,
  lifestyleCategory = 'all',
  onLifestyleCategoryChange,
  totalResults,
  mode = 'homes',
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  // Local draft state for bottom sheet before applying
  const [draftLocality, setDraftLocality] = useState(selectedLocality);
  const [draftBudget, setDraftBudget] = useState(maxBudget);
  const [draftTimeline, setDraftTimeline] = useState(moveInTimeline);
  const [draftRoomType, setDraftRoomType] = useState(roomType);

  const handleOpenSheet = () => {
    setDraftLocality(selectedLocality);
    setDraftBudget(maxBudget);
    setDraftTimeline(moveInTimeline);
    setDraftRoomType(roomType);
    setSheetOpen(true);
  };

  const handleApply = () => {
    onLocalityChange(draftLocality);
    onBudgetChange(draftBudget);
    if (onMoveInChange) onMoveInChange(draftTimeline);
    if (onRoomTypeChange) onRoomTypeChange(draftRoomType);
    setSheetOpen(false);
  };

  const handleReset = () => {
    setDraftLocality('All Pune Areas');
    // Flatmates have no budget limit by default (65000 = "Any Budget").
    setDraftBudget(mode === 'flatmates' ? 65000 : 45000);
    setDraftTimeline('Anytime');
    setDraftRoomType('All Types');
  };

  const formatSummary = () => {
    const loc = selectedLocality === 'All Pune Areas' ? 'Pune' : selectedLocality;
    const b = maxBudget >= 65000 ? 'Any Budget' : `Under ₹${(maxBudget / 1000).toFixed(0)}k`;
    const t = moveInTimeline === 'Anytime' ? 'Flexible move-in' : moveInTimeline;
    return `${loc} · ${b} · ${t}`;
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* ========================================================= */}
      {/* 1. TOP AIRBNB-GRADE FLOATING SEARCH PILL (Reference 4)    */}
      {/* ========================================================= */}
      <button
        type="button"
        onClick={handleOpenSheet}
        className="w-full max-w-xl nestr-glass rounded-full hover:shadow-minimal-hover p-2 pl-5 sm:pl-6 flex items-center justify-between transition-all duration-200 active:scale-[0.98] group text-left min-h-[54px]"
      >
        <div className="flex flex-col truncate pr-2">
          <span className="text-xs sm:text-sm font-bold text-[#243B35] truncate flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#345348] shrink-0" />
            <span>Where in Pune?</span>
          </span>
          <span className="text-[11px] text-[#858C87] truncate mt-0.5">
            {formatSummary()}
          </span>
        </div>

        {/* Circular Filter Sliders Trigger */}
        <div className="w-10 h-10 rounded-full bg-[#345348] text-white flex items-center justify-center shrink-0 group-hover:bg-[#243B35] transition-colors shadow-minimal-xs">
          <SlidersHorizontal className="w-4 h-4 text-[#DCE7DC]" />
        </div>
      </button>

      {/* ========================================================= */}
      {/* 2. HORIZONTAL CATEGORY ICON STRIP WITH SLIDING ACTIVE BAR  */}
      {/* ========================================================= */}
      {onLifestyleCategoryChange && (
        <div className="w-full max-w-4xl mt-5 overflow-x-auto scrollbar-none pb-2 flex items-center justify-start sm:[justify-content:safe_center] gap-3 sm:gap-6 border-b border-[#E9EBE6]/80 px-2">
          {CATEGORY_ICONS.map(cat => {
            const Icon = cat.icon;
            const isActive = lifestyleCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => {
                  playTap();
                  onLifestyleCategoryChange(cat.id);
                }}
                className={`relative flex flex-col items-center gap-1.5 py-2 px-2 shrink-0 transition-all active:scale-[0.96] ${
                  isActive ? 'text-[#345348]' : 'text-[#858C87] hover:text-[#252B28]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    isActive ? 'scale-110 stroke-[2.2px]' : 'stroke-[1.6px]'
                  }`}
                />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {cat.label}
                </span>

                {/* Crisp Sliding Active Underline */}
                {isActive && (
                  <motion.div
                    layoutId="activeCategoryUnderline"
                    className="absolute -bottom-2 left-0 right-0 h-[2px] bg-[#345348] rounded-full"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. NATIVE MOBILE FILTER BOTTOM SHEET (< 768px) & MODAL     */}
      {/* ========================================================= */}
      <AnimatePresence>
        {sheetOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
            {/* Backdrop Scrim */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheetOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            />

            {/* iOS Bottom Sheet (Mobile) / Centered Modal (Laptop) */}
            <motion.div
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 w-full md:max-w-xl bg-white rounded-t-[32px] md:rounded-3xl p-5 sm:p-6 shadow-2xl border border-[#E9EBE6] max-h-[88vh] overflow-y-auto pb-safe"
            >
              {/* Drag Indicator Bar on Mobile */}
              <div className="w-10 h-1 bg-[#E9EBE6] rounded-full mx-auto mb-4 md:hidden" />

              {/* Sheet Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[#E9EBE6] mb-5">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-serif font-bold text-[#243B35]">
                    Filter Living Spaces in Pune
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-[#F4F5F1] text-[#858C87] hover:text-[#252B28] transition active:scale-[0.96]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Section 1: Pune Neighborhoods */}
              <div className="mb-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#858C87] mb-2.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#345348]" />
                  <span>Pune Neighborhood</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {PUNE_LOCALITIES.map(loc => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setDraftLocality(loc)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold transition active:scale-[0.97] min-h-[38px] ${
                        draftLocality === loc
                          ? 'bg-[#345348] text-white shadow-minimal-xs border border-[#345348]'
                          : 'bg-[#F4F5F1] text-[#252B28] hover:bg-[#E9EBE6] border border-[#E9EBE6]'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section 2: Budget Presets & Custom Slider */}
              <div className="mb-6">
                <div className="flex items-baseline justify-between mb-2.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#858C87]">
                    Maximum Monthly Rent
                  </label>
                  <span className="text-sm font-black text-[#243B35] tabular-nums font-sans">
                    {draftBudget >= 65000 ? 'Any Budget' : `₹${draftBudget.toLocaleString('en-IN')}/mo`}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-3">
                  {BUDGET_PRESETS.map(b => (
                    <button
                      key={b.val}
                      type="button"
                      onClick={() => setDraftBudget(b.val)}
                      className={`py-2 px-1 rounded-xl text-xs font-semibold text-center transition active:scale-[0.97] min-h-[38px] ${
                        draftBudget === b.val
                          ? 'bg-[#DCE7DC] text-[#345348] font-bold border border-[#345348]/20'
                          : 'bg-[#F4F5F1] text-[#858C87] hover:text-[#252B28] border border-[#E9EBE6]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min="10000"
                  max="65000"
                  step="2500"
                  value={draftBudget}
                  onChange={e => setDraftBudget(Number(e.target.value))}
                  className="w-full accent-[#345348] cursor-pointer"
                />
              </div>

              {/* Section 3: Room Format (if applicable) */}
              {onRoomTypeChange && (
                <div className="mb-6">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#858C87] mb-2.5">
                    Room Format
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ROOM_TYPES.map(type => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setDraftRoomType(type)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold text-center transition active:scale-[0.97] min-h-[38px] ${
                          draftRoomType === type
                            ? 'bg-[#345348] text-white shadow-minimal-xs'
                            : 'bg-[#F4F5F1] text-[#858C87] hover:text-[#252B28] border border-[#E9EBE6]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 4: Move-in Timeline */}
              {onMoveInChange && (
                <div className="mb-8">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#858C87] mb-2.5">
                    Move-in Timeline
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TIMELINE_PRESETS.map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDraftTimeline(t)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold text-center transition active:scale-[0.97] min-h-[38px] ${
                          draftTimeline === t
                            ? 'bg-[#DCE7DC] text-[#345348] font-bold border border-[#345348]/20'
                            : 'bg-[#F4F5F1] text-[#858C87] hover:text-[#252B28] border border-[#E9EBE6]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sticky Action Footer */}
              <div className="pt-4 border-t border-[#E9EBE6] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-3 rounded-2xl text-xs font-bold text-[#858C87] hover:text-[#252B28] transition active:scale-[0.97]"
                >
                  Clear all
                </button>

                <button
                  type="button"
                  onClick={handleApply}
                  className="flex-1 min-h-[48px] py-3 px-6 rounded-2xl bg-[#345348] hover:bg-[#243B35] text-white text-xs sm:text-sm font-bold shadow-minimal-md flex items-center justify-center gap-2 transition active:scale-[0.97]"
                >
                  <Check className="w-4 h-4 text-[#DCE7DC]" />
                  <span>
                    Show Results {totalResults !== undefined ? `(${totalResults})` : ''}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FloatingPillSearch;

