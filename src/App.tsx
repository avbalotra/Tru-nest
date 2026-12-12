import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { usePresenceHeartbeat } from './hooks/usePresenceHeartbeat';
import { UnreadProvider } from './context/UnreadContext';
import { FaceVerificationProvider } from './context/FaceVerificationContext';
import GlassAppShell from './components/layout/GlassAppShell';
import ProtectedRoute from './components/auth/ProtectedRoute';
import VerifiedRoute from './components/auth/VerifiedRoute';
import PublicOnlyRoute from './components/auth/PublicOnlyRoute';
import PageSkeleton from './components/common/PageSkeleton';
import RouteProgressBar from './components/RouteProgressBar';
import { NotificationPillToast } from './components/NotificationCenter';
import { ErrorBoundary } from './components/ErrorBoundary';

// Statically imported critical landing route for instant FCP
import LandingPage from './pages/LandingPage';

// Code-split dynamic routes for fast initial page load on mobile networks
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const CompatibilityPage = lazy(() => import('./pages/CompatibilityPage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const MatchesPage = lazy(() => import('./pages/MatchesPage'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const MyProfilePage = lazy(() => import('./pages/MyProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

// Scroll to top and hash anchor handling
const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    } else {
      const targetId = hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [pathname, hash]);

  return null;
};

/** Keeps "Active now" fresh for the signed-in person. */
const PresenceHeartbeat: React.FC = () => {
  const { user, isOnboarded } = useAuth();
  usePresenceHeartbeat(isOnboarded ? user?.id : null);
  return null;
};

const App: React.FC = () => (
  <ErrorBoundary>
    <AuthProvider>
    <UnreadProvider>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <FaceVerificationProvider>
        <ScrollToTop />
        <PresenceHeartbeat />
        <RouteProgressBar />
        <NotificationPillToast />
        <GlassAppShell>
          <Suspense fallback={<PageSkeleton />}>
            <Routes>
            {/* Public Landing Page (instant load, no code split delay) */}
            <Route path="/" element={<LandingPage />} />

            {/* Public-Only Auth Routes */}
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/auth"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <PublicOnlyRoute>
                  <SignupPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPasswordPage />
                </PublicOnlyRoute>
              }
            />

            {/* Onboarding Route (Accessible only to logged in users who haven't completed it) */}
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute allowIncompleteOnboarding>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />

            {/* Protected Application Routes. Flatmates (/discover) and Homes (/explore)
                also need a passed face check (VerifiedRoute). */}
            <Route
              path="/discover"
              element={
                <VerifiedRoute area="Flatmates">
                  <DiscoverPage />
                </VerifiedRoute>
              }
            />
            <Route
              path="/profile/:id"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/compatibility/:id"
              element={
                <ProtectedRoute>
                  <CompatibilityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/explore"
              element={
                <VerifiedRoute area="Homes">
                  <ExplorePage />
                </VerifiedRoute>
              }
            />
            <Route
              path="/matches"
              element={
                <ProtectedRoute>
                  <MatchesPage />
                </ProtectedRoute>
              }
            />
            {/* One route, so switching chats doesn't remount the inbox */}
            <Route
              path="/messages/:id?"
              element={
                <ProtectedRoute>
                  <MessagesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-profile"
              element={
                <ProtectedRoute>
                  <MyProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </GlassAppShell>
        </FaceVerificationProvider>
    </Router>
    </UnreadProvider>
  </AuthProvider>
</ErrorBoundary>
);

export default App;
