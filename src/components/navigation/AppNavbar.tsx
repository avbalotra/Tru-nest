import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Heart,
  MessageCircle,
  User,
  Settings,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Users,
  SlidersHorizontal,
} from 'lucide-react';
import BrandLogo from '../BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useUnreadTotal } from '../../context/UnreadContext';
import { NotificationBell } from '../NotificationCenter';
import { preloadRoute } from '../../utils/queryCache';
import { useFaceVerification } from '../../context/FaceVerificationContext';
import { formatFaceDate } from '../TrustBadgeStrip';

export const AppNavbar: React.FC = () => {
  const { user, profile, signOut } = useAuth();
  const { isVerified: faceVerified, verifiedAt: faceVerifiedAt, status: faceStatus, openVerification } = useFaceVerification();
  const navigate = useNavigate();
  const location = useLocation();

  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const { unreadTotal } = useUnreadTotal();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    setProfileDropdownOpen(false);
    await signOut();
    navigate('/login');
  };

  const isFlatmatesMode = location.pathname.startsWith('/discover') || location.pathname === '/';
  const isHomesMode = location.pathname.startsWith('/explore');

  const avatarUrl =
    (profile?.photos && profile.photos.length > 0 && profile.photos[0]) ||
    profile?.image_url;

  const displayName = profile?.name || (user?.email ? user.email.split('@')[0] : 'Resident');

  return (
    <header className="sticky top-0 sm:top-2.5 z-40 w-full max-w-[1360px] mx-auto px-3 sm:px-6 transition-all">
      <div className="h-14 md:h-[64px] rounded-full bg-[#F8F7F3]/85 backdrop-blur-2xl backdrop-saturate-[180%] border border-[#252B28]/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.85),0_12px_36px_-8px_rgba(27,45,40,0.08)] px-3 sm:px-4 md:px-3 lg:px-6 flex items-center justify-between">
        {/* ========================================================= */}
        {/* BRAND IDENTITY: Editorial Serif Wordmark + City Badge     */}
        {/* ========================================================= */}
        <Link
          to="/"
          className="flex items-center gap-2 sm:gap-2.5 shrink-0 group focus:outline-none min-h-[44px] min-w-[44px] active:scale-[0.97] transition-transform duration-150"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white border border-[#252B28]/[0.08] flex items-center justify-center transition-all group-hover:border-[#345348]/40 shadow-minimal-xs">
            <BrandLogo size={16} theme="light" />
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="text-lg sm:text-2xl font-black tracking-tight text-[#243B35] leading-none font-serif">
              TrueNest
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold tracking-wider uppercase text-[#345348] bg-[#DCE7DC] px-2 py-0.5 rounded-full border border-[#345348]/15">
              Pune
            </span>
          </div>
        </Link>

        {/* ========================================================= */}
        {/* CENTER LIQUID GLASS GLIDING PILL NAVIGATION (Desktop/Tab) */}
        {/* ========================================================= */}
        <div className="hidden md:flex items-center bg-[#252B28]/[0.04] p-1 rounded-full border border-[#252B28]/[0.06] gap-0.5 lg:gap-1">
          <Link
            to="/discover"
            onMouseEnter={() => preloadRoute('/discover')}
            onTouchStart={() => preloadRoute('/discover')}
            className={`flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap transition-all duration-150 active:scale-[0.97] ${
              isFlatmatesMode
                ? 'bg-[#345348]/[0.10] text-[#345348] font-semibold shadow-[inset_0_0_0_1px_rgba(52,83,72,0.15)]'
                : 'text-[#5A6560] hover:text-[#1C221F] font-medium hover:bg-white/60'
            }`}
          >
            <Users className="w-3.5 h-3.5" strokeWidth={1.65} />
            <span>Flatmates</span>
          </Link>

          <Link
            to="/explore"
            onMouseEnter={() => preloadRoute('/explore')}
            onTouchStart={() => preloadRoute('/explore')}
            className={`flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap transition-all duration-150 active:scale-[0.97] ${
              isHomesMode
                ? 'bg-[#345348]/[0.10] text-[#345348] font-semibold shadow-[inset_0_0_0_1px_rgba(52,83,72,0.15)]'
                : 'text-[#5A6560] hover:text-[#1C221F] font-medium hover:bg-white/60'
            }`}
          >
            <Home className="w-3.5 h-3.5" strokeWidth={1.65} />
            <span>Homes</span>
          </Link>

          {user && (
            <>
              <NavLink
                to="/matches"
                onMouseEnter={() => preloadRoute('/matches')}
                onTouchStart={() => preloadRoute('/matches')}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap transition-all duration-150 active:scale-[0.97] ${
                    isActive
                      ? 'bg-[#345348]/[0.10] text-[#345348] font-semibold shadow-[inset_0_0_0_1px_rgba(52,83,72,0.15)]'
                      : 'text-[#5A6560] hover:text-[#1C221F] font-medium hover:bg-white/60'
                  }`
                }
              >
                <Heart className="w-3.5 h-3.5" strokeWidth={1.65} />
                <span>Matches</span>
              </NavLink>

              <NavLink
                to="/messages"
                onMouseEnter={() => preloadRoute('/messages')}
                onTouchStart={() => preloadRoute('/messages')}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap transition-all duration-150 active:scale-[0.97] relative ${
                    isActive
                      ? 'bg-[#345348]/[0.10] text-[#345348] font-semibold shadow-[inset_0_0_0_1px_rgba(52,83,72,0.15)]'
                      : 'text-[#5A6560] hover:text-[#1C221F] font-medium hover:bg-white/60'
                  }`
                }
              >
                <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.65} />
                <span>Messages</span>
                {unreadTotal > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] font-bold text-white bg-[#345348] rounded-full tabular-nums">
                    {unreadTotal}
                  </span>
                )}
              </NavLink>
            </>
          )}
        </div>

        {/* ========================================================= */}
        {/* RIGHT TRIGGERS: Desktop Navigation & Mobile Compact Pill  */}
        {/* ========================================================= */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile Quick Mode Pill (Compact trigger on phones) */}
          <div className="flex md:hidden items-center">
            {isHomesMode ? (
              <Link
                to="/discover"
                onMouseEnter={() => preloadRoute('/discover')}
                onTouchStart={() => preloadRoute('/discover')}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#345348]/[0.08] text-[#345348] border border-[#345348]/20 flex items-center gap-1 active:scale-[0.97] transition-all"
              >
                <Users className="w-3 h-3" strokeWidth={1.65} />
                <span>Flatmates</span>
              </Link>
            ) : (
              <Link
                to="/explore"
                onMouseEnter={() => preloadRoute('/explore')}
                onTouchStart={() => preloadRoute('/explore')}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white text-[#243B35] border border-[#252B28]/[0.08] flex items-center gap-1 shadow-minimal-xs active:scale-[0.97] transition-all"
              >
                <Home className="w-3 h-3 text-[#345348]" strokeWidth={1.65} />
                <span>Homes</span>
              </Link>
            )}
          </div>

          {user ? (
            <>
              {/* Notification Bell */}
              <NotificationBell />

              {/* User Avatar Menu */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center gap-1.5 sm:gap-2 p-1 pl-1.5 sm:pl-2 bg-white hover:bg-[#F4F5F1] rounded-full border border-[#252B28]/[0.08] shadow-minimal-xs transition focus:outline-none min-h-[38px] sm:min-h-[42px] active:scale-[0.97]"
                  aria-label="Account menu"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      width={28}
                      height={28}
                      loading="lazy"
                      decoding="async"
                      className="w-7 h-7 rounded-full object-cover border border-[#252B28]/[0.08]"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#DCE7DC] flex items-center justify-center text-[#345348] font-bold text-xs">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="hidden sm:inline text-xs font-semibold text-[#252B28]">
                    {displayName.split(' ')[0]}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-[#858C87] transition-transform ${profileDropdownOpen ? 'rotate-180' : ''}`} strokeWidth={1.65} />
                </button>

                {/* Profile Dropdown Menu */}
                {profileDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-3xl shadow-[0_16px_40px_-12px_rgba(27,45,40,0.12)] border border-[#252B28]/[0.08] p-2 z-50 animate-in fade-in">
                    <div className="px-3.5 py-2.5 border-b border-[#252B28]/[0.06] mb-1">
                      <p className="text-xs font-bold text-[#252B28] truncate">{displayName}</p>
                      <p className="text-[10px] text-[#858C87] truncate">{user.email}</p>
                      {faceVerified ? (
                        <div className="flex items-center gap-1 text-[10px] text-[#345348] font-semibold mt-1">
                          <ShieldCheck className="w-3 h-3 text-[#345348]" strokeWidth={1.65} />
                          <span>Face verified{faceVerifiedAt ? ` · ${formatFaceDate(faceVerifiedAt)}` : ''}</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileDropdownOpen(false);
                            openVerification('profile');
                          }}
                          className="flex items-center gap-1 text-[10px] text-amber-800 font-semibold mt-1 hover:underline"
                        >
                          <ShieldCheck className="w-3 h-3 text-amber-700" strokeWidth={1.65} />
                          <span>{faceStatus === 'manual_review' ? 'Face check in review' : 'Verify your face'}</span>
                        </button>
                      )}
                    </div>

                    <Link
                      to="/my-profile"
                      onMouseEnter={() => preloadRoute('/my-profile')}
                      onTouchStart={() => preloadRoute('/my-profile')}
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-[#252B28] hover:bg-[#F8F7F3] transition active:scale-[0.98]"
                    >
                      <User className="w-4 h-4 text-[#345348]" strokeWidth={1.65} />
                      <span>My Profile & Photos</span>
                    </Link>

                    <Link
                      to="/matches"
                      onMouseEnter={() => preloadRoute('/matches')}
                      onTouchStart={() => preloadRoute('/matches')}
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-[#252B28] hover:bg-[#F8F7F3] transition md:hidden active:scale-[0.98]"
                    >
                      <Heart className="w-4 h-4 text-[#345348]" strokeWidth={1.65} />
                      <span>Mutual Matches</span>
                    </Link>

                    <Link
                      to="/settings"
                      onMouseEnter={() => preloadRoute('/settings')}
                      onTouchStart={() => preloadRoute('/settings')}
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-[#252B28] hover:bg-[#F8F7F3] transition active:scale-[0.98]"
                    >
                      <Settings className="w-4 h-4 text-[#345348]" strokeWidth={1.65} />
                      <span>Account Settings</span>
                    </Link>

                    <div className="pt-1 mt-1 border-t border-[#252B28]/[0.06]">
                      <button
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition text-left active:scale-[0.98]"
                      >
                        <LogOut className="w-4 h-4" strokeWidth={1.65} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                onMouseEnter={() => preloadRoute('/login')}
                onTouchStart={() => preloadRoute('/login')}
                className="text-xs font-semibold text-[#252B28] hover:text-[#345348] px-3.5 py-2 rounded-full transition min-h-[40px] flex items-center active:scale-[0.97]"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                onMouseEnter={() => preloadRoute('/signup')}
                onTouchStart={() => preloadRoute('/signup')}
                className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[#345348] hover:bg-[#243B35] text-white text-xs font-semibold transition shadow-minimal-xs min-h-[40px] active:scale-[0.97]"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default AppNavbar;
