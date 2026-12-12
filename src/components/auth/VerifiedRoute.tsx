import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Home, ScanFace, ShieldCheck, Users } from 'lucide-react';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { useFaceVerification } from '../../context/FaceVerificationContext';
import { getMainPhoto } from '../../services/faceVerificationService';

interface VerifiedRouteProps {
  children: React.ReactNode;
  /** Shown in the explanation: "to see Flatmates" / "to see Homes". */
  area: 'Flatmates' | 'Homes';
}

/**
 * Signed in + onboarded (ProtectedRoute) + face verified. The API refuses the
 * same data for unverified callers (get_discover_feed, property_listings RLS),
 * so this screen is the friendly half of the gate, not the only half.
 */
export const VerifiedRoute: React.FC<VerifiedRouteProps> = ({ children, area }) => (
  <ProtectedRoute>
    <FaceGate area={area}>{children}</FaceGate>
  </ProtectedRoute>
);

const FaceGate: React.FC<VerifiedRouteProps> = ({ children, area }) => {
  // A demo preview opens the page too; the server still only returns demo people to it.
  const { canBrowse } = useFaceVerification();
  if (canBrowse) return <>{children}</>;
  return <FaceVerificationGateScreen area={area} />;
};

export const FaceVerificationGateScreen: React.FC<{ area: 'Flatmates' | 'Homes' }> = ({ area }) => {
  const { profile } = useAuth();
  const { status, openVerification } = useFaceVerification();
  const hasMainPhoto = Boolean(getMainPhoto(profile));
  const underReview = status === 'manual_review';
  const AreaIcon = area === 'Flatmates' ? Users : Home;

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 pt-24 pb-16 bg-[#F8F7F3]">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E9EBE6] shadow-minimal-md p-6 sm:p-8 text-center space-y-4">
        <div className="relative w-16 h-16 mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-[#DCE7DC] text-[#345348] flex items-center justify-center">
            {underReview ? <Clock className="w-8 h-8" /> : <ScanFace className="w-8 h-8" />}
          </div>
          <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#345348] text-white flex items-center justify-center border-2 border-white">
            <AreaIcon className="w-3.5 h-3.5" />
          </span>
        </div>

        <h1 className="text-xl font-serif text-[#14221E]">
          {underReview ? 'Your face check is being reviewed' : `Verify it’s you to see ${area}`}
        </h1>

        {underReview ? (
          <p className="text-sm text-[#5A6560] leading-relaxed">
            Our automatic check couldn’t confirm your scan, so a person is comparing it with your main photo. That’s usually
            done within a day, and we’ll notify you. {area} opens as soon as you’re approved.
          </p>
        ) : (
          <p className="text-sm text-[#5A6560] leading-relaxed">
            Everyone on Flatmates and Homes has matched a quick live face scan to their main profile photo. It keeps fake
            profiles and brokers out, and it takes about 30 seconds. No ID documents needed.
          </p>
        )}

        {!hasMainPhoto && !underReview && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl p-3">
            First add your photos. We match your scan against photo 1.
          </p>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => openVerification('gate')}
            className="w-full min-h-[48px] rounded-2xl bg-[#345348] hover:bg-[#253D35] text-white text-sm font-bold flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />
            {underReview ? 'See review status' : 'Verify now'}
          </button>
          {!hasMainPhoto && !underReview && (
            <Link
              to="/my-profile?edit=photos"
              className="w-full min-h-[44px] rounded-2xl bg-white border border-[#E9EBE6] text-[#14221E] text-sm font-bold flex items-center justify-center"
            >
              Add my photos
            </Link>
          )}
          <Link to="/my-profile" className="block text-xs font-semibold text-[#345348] hover:underline">
            Go to my profile
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifiedRoute;
