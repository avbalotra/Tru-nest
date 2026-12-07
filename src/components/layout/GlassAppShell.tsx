import React from 'react';
import { useLocation } from 'react-router-dom';
import CinematicBackground from '../CinematicBackground';
import AppNavbar from '../navigation/AppNavbar';
import MobileBottomNav from '../navigation/MobileBottomNav';
import PageTransition from '../PageTransition';

export interface GlassAppShellProps {
  children: React.ReactNode;
  showNavbar?: boolean;
  showBackground?: boolean;
}

/**
 * Tru-Nest 11.0 — Global Application Shell
 * Design inspiration: Airbnb × Hinge
 * Light-first layout (#F8F7F3), architectural borders (#E9EBE6),
 * responsive desktop top navigation & mobile bottom navigation.
 */
export const GlassAppShell: React.FC<GlassAppShellProps> = ({
  children,
  showNavbar = true,
  showBackground = true,
}) => {
  const location = useLocation();
  const isAuthPage = ['/login', '/signup', '/forgot-password'].includes(location.pathname);
  const isLandingPage = location.pathname === '/';
  // Switching chats must not remount the inbox
  const pageKey = location.pathname.startsWith('/messages') ? '/messages' : location.pathname;

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] text-[#252B28] font-sans antialiased overflow-x-hidden selection:bg-[#DCE7DC] selection:text-[#252B28] relative">
        <main className="relative z-10 w-full min-h-screen">
          <PageTransition key={location.pathname}>
            {children}
          </PageTransition>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#252B28] font-sans antialiased overflow-x-hidden selection:bg-[#DCE7DC] selection:text-[#252B28] relative">
      {/* Subtle Airy Background Canvas */}
      {showBackground && <CinematicBackground />}

      {/* Top Header Navigation (Inner Pages: Sticky Laptop Header) */}
      {showNavbar && !isLandingPage && (
        /* An open chat is full screen on phones and has its own header */
        <div className={/^\/messages\/./.test(location.pathname) ? 'hidden md:contents' : 'contents'}>
          <AppNavbar />
        </div>
      )}

      {/* Main Page Surface with safe-area bottom padding on mobile for MobileBottomNav */}
      <main className={`relative z-10 w-full ${isLandingPage ? 'min-h-screen' : 'min-h-[calc(100vh-68px)]'} ${pageKey === '/messages' ? '' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-12'}`}>
        <PageTransition key={pageKey}>
          {children}
        </PageTransition>
      </main>

      {/* Tactile Mobile Bottom Navigation Bar (md:hidden) */}
      <MobileBottomNav />
    </div>
  );
};

export default GlassAppShell;
