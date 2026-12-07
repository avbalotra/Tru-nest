import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Home,
  Building2,
  ArrowRight,
  ChevronDown,
  Sparkles,
  MapPin,
} from 'lucide-react';
import { FloatingHeroNavbar } from './Navbar';
import AppleBentoGrid from './AppleBentoGrid';
import { useAuth } from '../context/AuthContext';
import { playTap } from '../utils/soundEngine';
import EntryGatewayModal from './EntryGatewayModal';

const PUNE_LOCALITIES = [
  'All Pune Micro-Corridors',
  'Baner · Balewadi',
  'Viman Nagar · Lohegaon',
  'Kharadi · EON IT Park',
  'Hinjawadi · Wakad',
  'Koregaon Park · Kalyani Nagar',
  'Aundh · Model Colony',
  'Kothrud · Deccan',
];

export const HeroSection: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedLocality, setSelectedLocality] = useState('All Pune Micro-Corridors');
  const [searchTarget, setSearchTarget] = useState<'flatmates' | 'homes'>('flatmates');
  const [gatewayOpen, setGatewayOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    playTap();
    const queryParam =
      selectedLocality !== 'All Pune Micro-Corridors'
        ? `?corridor=${encodeURIComponent(selectedLocality)}`
        : '';
    if (searchTarget === 'homes') {
      navigate(`/explore${queryParam}`);
    } else {
      navigate(`/discover${queryParam}`);
    }
  };

  return (
    <div className="bg-[#F8F7F3] w-full pt-2 sm:pt-4">
      {/* ========================================================= */}
      {/* 1. ARCHITECTURAL FRAMED HERO (Flagship Precision Craft)   */}
      {/* Full-bleed architectural hero: rounded-[32px]             */}
      {/* ========================================================= */}
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="relative rounded-[32px] overflow-hidden min-h-[580px] sm:min-h-[680px] flex flex-col justify-between p-4 sm:p-8 border border-[#1C221F]/[0.08] ring-1 ring-inset ring-white/20 shadow-[0_2px_8px_rgba(27,45,40,0.03),0_16px_40px_-12px_rgba(27,45,40,0.07)]">
          {/* Full-bleed Architectural Interior Photography */}
          <img
            src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2000&q=85"
            alt="Bespoke Living Space in Pune"
            loading="eager"
            {...{ fetchpriority: 'high' }}
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          />

          {/* Balanced Multi-Stop Forest Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1815]/90 via-[#14221E]/42 to-transparent pointer-events-none" />

          {/* Subtle bottom-left radial vignette behind headline for effortless contrast */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-[#0D1815]/85 via-[#0D1815]/30 to-transparent pointer-events-none" />

          {/* Floating Specular Liquid Glass Navbar */}
          <FloatingHeroNavbar />

          {/* Asymmetric Bottom-Anchored Keynote Typography & Search Pill */}
          <div className="relative z-10 w-full max-w-4xl pt-24 sm:pt-28 md:pt-36 pb-28 sm:pb-16 md:pb-20">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 mb-3.5 px-3 py-1 rounded-full bg-white/25 border border-white/25 text-[11px] font-medium text-[#DCE7DC] shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[#DCE7DC]" />
                <span className="truncate">Pune Living · Baner · Koregaon Park · Viman Nagar · Wakad</span>
              </div>

              <h1 className="text-[2.15rem] sm:text-5xl lg:text-[4.25rem] font-serif !text-[#F8F7F3] text-[#F8F7F3] tracking-[-0.03em] leading-[1.04] text-balance drop-shadow-[0_2px_18px_rgba(10,18,15,0.55)]">
                Live with people who <em className="italic text-[#DCE7DC]">actually fit</em> your rhythm.
              </h1>

              <p className="text-sm sm:text-base text-[#F8F7F3]/90 font-sans tracking-apple-body font-normal max-w-lg mt-3 sm:mt-4 leading-relaxed drop-shadow-[0_1px_8px_rgba(10,18,15,0.45)]">
                Authentic flatmate discovery and verified Pune spaces. Matched by daily habits, sleep sync, kitchen etiquette, and values.
              </p>
            </div>

            {/* Specular Floating Search Capsule */}
            <form
              onSubmit={handleSearch}
              className="mt-6 sm:mt-8 w-full max-w-xl bg-[#14221E]/95 sm:bg-[#14221E]/90 rounded-2xl sm:rounded-full p-2.5 sm:p-2 border border-white/15 shadow-[0_24px_48px_-12px_rgba(13,24,21,0.5)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-2 text-[#F8F7F3]"
            >
              {/* Tactile Segmented Toggle (Flatmates | Homes) */}
              <div className="w-full sm:w-auto flex items-center bg-black/35 p-1 rounded-full shrink-0 relative border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSearchTarget('flatmates');
                  }}
                  className={`relative z-10 flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 active:scale-[0.97] min-h-[40px] sm:min-h-[34px] ${
                    searchTarget === 'flatmates'
                      ? 'text-[#F8F7F3]'
                      : 'text-[#F8F7F3]/70 hover:text-white'
                  }`}
                >
                  {searchTarget === 'flatmates' && (
                    <motion.div
                      layoutId="hero-segmented-active-pill"
                      className="absolute inset-0 rounded-full bg-[#345348] shadow-[0_2px_8px_rgba(52,83,72,0.4)] border border-white/10 -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}
                  <Users className={`w-3.5 h-3.5 ${searchTarget === 'flatmates' ? 'text-[#DCE7DC]' : 'text-[#DCE7DC]/70'}`} strokeWidth={1.65} />
                  <span>Flatmates</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSearchTarget('homes');
                  }}
                  className={`relative z-10 flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 active:scale-[0.97] min-h-[40px] sm:min-h-[34px] ${
                    searchTarget === 'homes'
                      ? 'text-[#F8F7F3]'
                      : 'text-[#F8F7F3]/70 hover:text-white'
                  }`}
                >
                  {searchTarget === 'homes' && (
                    <motion.div
                      layoutId="hero-segmented-active-pill"
                      className="absolute inset-0 rounded-full bg-[#345348] shadow-[0_2px_8px_rgba(52,83,72,0.4)] border border-white/10 -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}
                  <Home className={`w-3.5 h-3.5 ${searchTarget === 'homes' ? 'text-[#DCE7DC]' : 'text-[#DCE7DC]/70'}`} strokeWidth={1.65} />
                  <span>Homes</span>
                </button>
              </div>

              {/* Clean High-Contrast Pune Locality Selector */}
              <div className="relative w-full sm:flex-1 text-left px-3.5 py-3 sm:py-1.5 rounded-xl border border-white/15 bg-white/10 sm:border-0 sm:bg-transparent">
                <label className="block text-[10px] uppercase font-bold text-[#DCE7DC] tracking-wider mb-0.5">
                  Where in Pune?
                </label>
                <div className="relative">
                  <select
                    value={selectedLocality}
                    onChange={e => setSelectedLocality(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm font-semibold text-[#F8F7F3] focus:outline-none appearance-none pr-7 cursor-pointer py-0.5"
                  >
                    {PUNE_LOCALITIES.map(loc => (
                      <option key={loc} value={loc} className="bg-[#14221E] text-[#F8F7F3]">
                        {loc}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#F8F7F3] absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                </div>
              </div>

              {/* Primary Emerald Action Button */}
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl sm:rounded-full bg-[#345348] hover:bg-[#253D35] text-[#F8F7F3] text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-[0.97] shadow-sm hover:shadow-md min-h-[44px] shrink-0 border border-white/10"
              >
                <span>{searchTarget === 'flatmates' ? 'Explore Flatmates' : 'Explore Homes'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#DCE7DC]" strokeWidth={1.75} />
              </button>
            </form>

            {/* Clean Side-by-Side 2-Column Action Row */}
            <div className="mt-3.5 w-full max-w-xl grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  navigate('/discover');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-[#14221E] hover:bg-[#DCE7DC] border border-white/40 text-xs font-bold shadow-minimal-md transition active:scale-[0.97] min-h-[44px]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#345348] shrink-0" />
                <span className="truncate">Find a Match</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  navigate('/explore?action=list-room');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/30 hover:bg-white/40 border border-white/25 text-[#F8F7F3] text-xs font-bold shadow-minimal-xs transition active:scale-[0.97] min-h-[44px]"
              >
                <Building2 className="w-3.5 h-3.5 text-[#DCE7DC] shrink-0" />
                <span className="truncate">List a Room</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. ARCHITECTURAL ASYMMETRIC BENTO GRID (Below Hero)       */}
      {/* ========================================================= */}
      <AppleBentoGrid />

      {/* DUAL-PATH ENTRY GATEWAY MODAL */}
      <EntryGatewayModal
        isOpen={gatewayOpen}
        onClose={() => setGatewayOpen(false)}
      />
    </div>
  );
};

export default HeroSection;
