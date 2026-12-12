import React, { createContext, Suspense, lazy, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { invalidateCache } from '../utils/queryCache';
import { faceVerificationService, readDemoFace, type FaceStatus } from '../services/faceVerificationService';

const FaceVerificationModal = lazy(() => import('../components/face/FaceVerificationModal'));

export type FaceOpenReason = 'photos' | 'gate' | 'profile';

interface FaceVerificationContextValue {
  /** Real status from the server. A simulated demo scan never changes it. */
  status: FaceStatus;
  verifiedAt: string | null;
  /** Really face verified (server). Use for badges and anything other people rely on. */
  isVerified: boolean;
  /**
   * Did only the simulated scan (demo mode): may browse demo people, but the
   * server still treats them as unverified, so real people stay hidden both ways.
   */
  isDemoPreview: boolean;
  /** May open Flatmates / Homes: really verified, or a demo preview. */
  canBrowse: boolean;
  /** Open the "Verify it's you" modal. */
  openVerification: (reason?: FaceOpenReason) => void;
  /** Called when the photo gallery is complete: opens the modal unless already verified or under review. */
  promptAfterPhotos: () => void;
  /**
   * Re-read the face status from the server (after a verdict or a main-photo
   * change) and clear caches of gated data. Deliberately doesn't reload the whole
   * profile: OnboardingPage re-seeds its unsaved form from it.
   */
  refresh: () => Promise<void>;
}

const FaceVerificationContext = createContext<FaceVerificationContextValue>({
  status: null,
  verifiedAt: null,
  isVerified: false,
  isDemoPreview: false,
  canBrowse: false,
  openVerification: () => {},
  promptAfterPhotos: () => {},
  refresh: async () => {},
});

export const FaceVerificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile } = useAuth();
  const [openReason, setOpenReason] = useState<FaceOpenReason | null>(null);
  // Bumped after a demo scan so readDemoFace() is re-read.
  const [demoVersion, setDemoVersion] = useState(0);
  // Fresher than `profile` once refresh() has run.
  const [server, setServer] = useState<{ userId: string; status: FaceStatus; verifiedAt: string | null } | null>(null);

  const demo = useMemo(
    () => readDemoFace(user?.id),
    // demoVersion is the trigger to re-read localStorage
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.id, demoVersion]
  );

  const fresh = server && server.userId === user?.id ? server : null;
  const status: FaceStatus = fresh ? fresh.status : profile?.face_verification_status ?? null;
  const verifiedAt = fresh ? fresh.verifiedAt : profile?.face_verified_at ?? null;
  const isVerified = status === 'verified';
  const isDemoPreview = !isVerified && Boolean(demo);
  const canBrowse = isVerified || isDemoPreview;

  const openVerification = useCallback((reason: FaceOpenReason = 'profile') => setOpenReason(reason), []);

  const promptAfterPhotos = useCallback(() => {
    if (status === 'verified' || status === 'manual_review') return;
    setOpenReason('photos');
  }, [status]);

  const refresh = useCallback(async () => {
    if (user) invalidateCache(`profile:${user.id}`);
    // Feeds fetched while unverified were empty / refused.
    invalidateCache('discover:');
    invalidateCache('properties:');
    setDemoVersion(v => v + 1);
    if (!user) return;
    const state = await faceVerificationService.getMyState();
    if (state) setServer({ userId: user.id, status: state.status, verifiedAt: state.verifiedAt });
  }, [user]);

  const value = useMemo(
    () => ({ status, verifiedAt, isVerified, isDemoPreview, canBrowse, openVerification, promptAfterPhotos, refresh }),
    [status, verifiedAt, isVerified, isDemoPreview, canBrowse, openVerification, promptAfterPhotos, refresh]
  );

  return (
    <FaceVerificationContext.Provider value={value}>
      {children}
      {user && openReason && (
        <Suspense fallback={null}>
          <FaceVerificationModal
            userId={user.id}
            reason={openReason}
            initialStatus={status}
            onClose={() => setOpenReason(null)}
            onVerdict={refresh}
          />
        </Suspense>
      )}
    </FaceVerificationContext.Provider>
  );
};

export const useFaceVerification = () => useContext(FaceVerificationContext);
