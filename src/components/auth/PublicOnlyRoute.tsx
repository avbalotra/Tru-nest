import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../BrandLogo';

interface PublicOnlyRouteProps {
  children: React.ReactNode;
}

export const PublicOnlyRoute: React.FC<PublicOnlyRouteProps> = ({ children }) => {
  const { user, loading, isOnboarded } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center relative overflow-hidden">
        <div className="w-16 h-16 rounded-3xl bg-white/20 border border-white/20 flex items-center justify-center shadow-glass-lg animate-pulse mb-4">
          <BrandLogo size={32} theme="glass" />
        </div>
        <p className="text-xs text-[#D8C9B5] font-semibold tracking-wider uppercase animate-pulse">
          Loading Tru-Nest...
        </p>
      </div>
    );
  }

  if (user) {
    if (!isOnboarded) {
      return <Navigate to="/onboarding" replace />;
    }
    const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/discover';
    return <Navigate to={from} replace />;
  }

  return <>{children}</>;
};

export default PublicOnlyRoute;

