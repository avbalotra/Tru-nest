import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../BrandLogo';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowIncompleteOnboarding?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowIncompleteOnboarding = false,
}) => {
  const { user, loading, isOnboarded } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center relative overflow-hidden">
        <div className="w-16 h-16 rounded-3xl bg-white/20 border border-white/20 flex items-center justify-center shadow-glass-lg animate-pulse mb-4">
          <BrandLogo size={32} theme="glass" />
        </div>
        <p className="text-xs text-[#D8C9B5] font-semibold tracking-wider uppercase animate-pulse">
          Authenticating resident session...
        </p>
      </div>
    );
  }

  // Not logged in -> redirect to login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in, but onboarding not yet completed
  if (!isOnboarded && !allowIncompleteOnboarding && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  // Logged in, and onboarding is already complete, but trying to visit onboarding page
  if (isOnboarded && location.pathname === '/onboarding') {
    return <Navigate to="/discover" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;

