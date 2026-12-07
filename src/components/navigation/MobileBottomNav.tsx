import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Users, Compass, Heart, MessageSquare } from 'lucide-react';
import { useUnreadTotal } from '../../context/UnreadContext';
import { preloadRoute } from '../../utils/queryCache';
import { playTap } from '../../utils/soundEngine';

/**
 * Tru-Nest Responsive Mobile Bottom Dock
 * Fixed floating liquid-glass capsule for mobile viewports (< 768px).
 * 5 primary tabs: Home, Flatmates, Homes, Matches, Messages.
 * Meets >= 44x44px touch target guidelines, safe-area bottom offset, and crisp 11px typography.
 */
export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const { unreadTotal } = useUnreadTotal();

  // Hide on auth, onboarding, and active individual chat routes
  const hidePaths = ['/login', '/signup', '/forgot-password', '/onboarding'];
  const isMessageDetail = location.pathname.startsWith('/messages/') && location.pathname !== '/messages';
  const isHidden = hidePaths.includes(location.pathname) || isMessageDetail;

  // Early return must come after all hooks (Rules of Hooks)
  if (isHidden) {
    return null;
  }

  const navItems = [
    {
      to: '/',
      label: 'Home',
      icon: Home,
      exact: true,
    },
    {
      to: '/discover',
      label: 'Flatmates',
      icon: Users,
    },
    {
      to: '/explore',
      label: 'Homes',
      icon: Compass,
    },
    {
      to: '/matches',
      label: 'Matches',
      icon: Heart,
    },
    {
      to: '/messages',
      label: 'Messages',
      icon: MessageSquare,
      badge: unreadTotal,
    },
  ];

  return (
    <nav
      aria-label="Mobile Navigation Dock"
      className="fixed bottom-3 inset-x-3 max-w-lg mx-auto z-50 md:hidden rounded-full bg-[#14221E]/95 backdrop-blur-xl border border-white/15 shadow-2xl px-1.5 py-1 transition-all"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0.75rem))' }}
    >
      <div className="grid grid-cols-5 items-center justify-around h-12">
        {navItems.map(item => {
          const isActive = item.exact
            ? location.pathname === '/'
            : location.pathname.startsWith(item.to);
          const Icon = item.icon;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => playTap()}
              onMouseEnter={() => preloadRoute(item.to)}
              onTouchStart={() => preloadRoute(item.to)}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] min-w-[44px] px-1 rounded-full transition-all duration-150 select-none active:scale-[0.95] ${
                isActive
                  ? 'text-[#F8F7F3] font-bold'
                  : 'text-[#F8F7F3]/75 hover:text-[#F8F7F3] font-medium'
              }`}
            >
              <div
                className={`relative flex items-center justify-center w-7 h-7 rounded-full transition-all ${
                  isActive
                    ? 'bg-[#345348] text-[#F8F7F3] shadow-[0_2px_8px_rgba(52,83,72,0.4)] border border-white/15'
                    : 'bg-transparent text-[#F8F7F3]/75'
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-transform ${
                    isActive ? 'scale-110 text-[#F8F7F3]' : 'text-[#F8F7F3]/75'
                  }`}
                  strokeWidth={isActive ? 2 : 1.75}
                />

                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-[#345348] text-[#F8F7F3] border border-white/20 text-[9px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                    {item.badge}
                  </span>
                ) : null}
              </div>
              <span
                className={`text-[11px] leading-tight tracking-tight mt-0.5 ${
                  isActive ? 'font-bold text-[#F8F7F3]' : 'text-[#F8F7F3]/75'
                }`}
              >
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
