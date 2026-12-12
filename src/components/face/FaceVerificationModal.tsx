import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
  MonitorOff,
  ScanFace,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  faceVerificationService,
  FaceServiceError,
  writeDemoFace,
  type FaceStatus,
  type FaceVerdict,
} from '../../services/faceVerificationService';
import { ENABLE_SAMPLE_DATA } from '../../data/sampleData';
import {
  ACTION_PROMPTS,
  ACTION_TIMEOUT_SECONDS,
  CAPTURE_RETENTION_DAYS,
  MAX_FACE_ATTEMPTS,
  type LivenessAction,
} from '../../lib/face/config';
import { HINT_TEXT, initialLivenessState, type LivenessState } from '../../lib/face/liveness';
import { FaceDetectorError, hasWebGL2 } from '../../lib/face/support';
import { runScanLoop } from '../../lib/face/scanLoop';
import type { FaceOpenReason } from '../../context/FaceVerificationContext';
import { playSuccess, playTap } from '../../utils/soundEngine';

type CameraProblem = 'denied' | 'missing' | 'busy' | 'insecure' | 'unknown';

type Step =
  | { kind: 'intro' }
  | { kind: 'camera' }
  | { kind: 'camera_error'; problem: CameraProblem }
  | { kind: 'graphics' }
  | { kind: 'loading'; text: string }
  | { kind: 'scanning' }
  | { kind: 'checking' }
  | { kind: 'result'; verdict: FaceVerdict }
  | { kind: 'review' }
  | { kind: 'verified' }
  | { kind: 'preview_done' }
  | { kind: 'error'; message: string; canSimulate?: boolean; needsPhoto?: boolean }
  | { kind: 'simulating'; index: number };

export interface FaceVerificationModalProps {
  userId: string;
  reason: FaceOpenReason;
  initialStatus: FaceStatus;
  onClose: () => void;
  onVerdict: () => Promise<void> | void;
}

const SIMULATED_ACTIONS: LivenessAction[] = ['blink', 'turn_left'];

function cameraProblem(err: unknown): CameraProblem {
  const name = (err as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'missing';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
  return 'unknown';
}

const CAMERA_HELP: Record<CameraProblem, { title: string; body: string[] }> = {
  denied: {
    title: 'Camera access is blocked',
    body: [
      'Click the camera or lock icon in your browser’s address bar and set Camera to “Allow” for this site, then press Try again.',
      'iPhone: Settings → Safari → Camera → Allow. Android Chrome: tap the lock icon → Permissions → Camera.',
    ],
  },
  missing: {
    title: 'We couldn’t find a camera',
    body: ['Connect a webcam, or open Tru-Nest on your phone, then press Try again.'],
  },
  busy: {
    title: 'Your camera is busy',
    body: ['Another app (a video call, for example) is using it. Close that app, then press Try again.'],
  },
  insecure: {
    title: 'Camera needs a secure connection',
    body: ['Open the site over https:// to use the camera.'],
  },
  unknown: {
    title: 'The camera didn’t start',
    body: ['Reload the page and press Try again. If it keeps failing, try another browser.'],
  },
};

const REASON_TEXT: Record<string, string> = {
  liveness: 'We couldn’t confirm the actions in time, or the scan didn’t look live.',
  mismatch: 'Your face didn’t match your main profile photo closely enough.',
  no_face: 'We couldn’t find a clear face in the scan or in your main photo.',
  photo_changed: 'Your main photo changed during the scan.',
};

export const FaceVerificationModal: React.FC<FaceVerificationModalProps> = ({
  userId,
  reason,
  initialStatus,
  onClose,
  onVerdict,
}) => {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(() =>
    initialStatus === 'verified' ? { kind: 'verified' } : initialStatus === 'manual_review' ? { kind: 'review' } : { kind: 'intro' }
  );
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [actions, setActions] = useState<LivenessAction[]>([]);
  const [live, setLive] = useState<LivenessState>(initialLivenessState);
  const [secondsLeft, setSecondsLeft] = useState(ACTION_TIMEOUT_SECONDS);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const runIdRef = useRef(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  // Status when the modal opened; later context updates must not restart this effect.
  const openedWithRef = useRef(initialStatus);
  useEffect(() => {
    mountedRef.current = true;
    const openedWith = openedWithRef.current;
    if (openedWith !== 'verified') {
      faceVerificationService.getMyState().then(state => {
        if (!mountedRef.current || !state) return;
        setAttemptsRemaining(state.attemptsRemaining);
        // e.g. an admin decided since the app loaded
        if (state.status !== openedWith) onVerdict();
        if (state.status === 'manual_review') setStep(s => (s.kind === 'intro' ? { kind: 'review' } : s));
        if (state.status === 'verified') setStep(s => (s.kind === 'intro' || s.kind === 'review' ? { kind: 'verified' } : s));
      });
    }
    return () => {
      mountedRef.current = false;
      // Intentionally the latest value: invalidates whatever scan is running.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      runIdRef.current++;
      stopCamera();
    };
    // Runs once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    runIdRef.current++;
    stopCamera();
    onClose();
  }, [onClose, stopCamera]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  // ------------------------------------------------------------------
  // Real scan
  // ------------------------------------------------------------------
  const startScan = useCallback(async () => {
    playTap();
    const runId = ++runIdRef.current;
    const alive = () => mountedRef.current && runId === runIdRef.current;
    stopCamera();

    // 0. The detector needs WebGL2. Check before the camera or a session, so nothing is used up.
    if (!hasWebGL2()) {
      setStep({ kind: 'graphics' });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStep({ kind: 'camera_error', problem: window.isSecureContext ? 'missing' : 'insecure' });
      return;
    }

    // 1. Camera permission
    setStep({ kind: 'camera' });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
    } catch (err) {
      if (alive()) setStep({ kind: 'camera_error', problem: cameraProblem(err) });
      return;
    }
    if (!alive()) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    streamRef.current = stream;

    try {
      // 2. Models + the face in the main photo (no attempt is used if this fails)
      setStep({ kind: 'loading', text: 'Getting the face check ready…' });
      const engine = await import('../../lib/face/engine');
      const mainPhotoUrl = await faceVerificationService.getMainPhotoUrl(userId);
      if (!mainPhotoUrl) {
        throw new FaceServiceError('no_main_photo', 'Add your main profile photo first. We match your scan against it.');
      }
      const [landmarker, referenceDescriptor] = await Promise.all([
        engine.loadLandmarker(),
        engine.loadImage(mainPhotoUrl).then(img => engine.computeDescriptor(img)),
      ]);
      if (!alive()) return;
      if (!referenceDescriptor) {
        setStep({
          kind: 'error',
          needsPhoto: true,
          message: 'We couldn’t find a clear face in your main profile photo. Use a front-facing photo of just you as photo 1, then try again.',
        });
        stopCamera();
        return;
      }

      // 3. Ask the server for this attempt's two actions
      const session = await faceVerificationService.startSession();
      if (!alive()) return;
      setAttemptsRemaining(session.attemptsRemaining);
      setActions(session.actions);

      // 4. Liveness loop
      setLive(initialLivenessState());
      setSecondsLeft(ACTION_TIMEOUT_SECONDS);
      setStep({ kind: 'scanning' });
      for (let i = 0; i < 50 && !videoRef.current; i++) await new Promise(r => setTimeout(r, 20)); // let the <video> mount
      const video = videoRef.current;
      if (!video) throw new Error('Video element missing');
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      await new Promise<void>(resolve => {
        if (video.readyState >= 2) resolve();
        else video.onloadeddata = () => resolve();
      });

      const outcome = await runScanLoop(session.actions, {
        readFrame: now => (video.readyState >= 2 ? engine.readFrame(landmarker, video, now) : null),
        grabFrame: () => engine.grabFrame(video),
        now: () => performance.now(),
        requestFrame: cb => {
          const id = requestAnimationFrame(cb);
          rafRef.current = id;
          return id;
        },
        cancelFrame: id => cancelAnimationFrame(id),
        setInterval: (cb, ms) => setInterval(cb, ms),
        clearInterval: id => clearInterval(id),
        isAlive: alive,
        isHidden: () => document.visibilityState === 'hidden',
        onState: setLive,
        onSecondsLeft: setSecondsLeft,
      });

      if (!outcome || !alive()) return;
      stopCamera();

      if (!outcome.frame) {
        // Never saw a face: nothing to judge, so don't use up an attempt.
        setStep({
          kind: 'error',
          message: 'We couldn’t see your face. Face a window or a lamp, hold the phone at eye level and try again. This didn’t use up an attempt.',
        });
        return;
      }

      // 5. Descriptor + upload + server verdict
      setStep({ kind: 'checking' });
      // A timed-out scan is still judged (as failed liveness) so it counts as an attempt.
      const captureDescriptor = await engine.computeDescriptor(outcome.frame);
      const jpeg = await engine.canvasToJpeg(outcome.frame);
      await faceVerificationService.uploadCapture(userId, jpeg);
      const verdict = await faceVerificationService.submit({
        sessionId: session.sessionId,
        captureDescriptor,
        referenceDescriptor,
        referencePhotoUrl: mainPhotoUrl,
        completedActions: outcome.state.completed,
      });
      if (!alive()) return;
      setAttemptsRemaining(verdict.attemptsRemaining);
      if (verdict.status === 'verified') playSuccess();
      setStep({ kind: 'result', verdict });
      await onVerdict();
    } catch (err) {
      stopCamera();
      if (!alive()) return;
      if (err instanceof FaceDetectorError) {
        // The detector can't run here. No verdict was asked for, so no attempt is used.
        import('../../lib/face/engine').then(e => e.resetLandmarker()).catch(() => undefined);
        if (err.kind === 'stalled') {
          setStep({
            kind: 'error',
            message: 'The face check stopped responding. Close other tabs or apps that use the camera and try again. This didn’t use up an attempt.',
            canSimulate: ENABLE_SAMPLE_DATA,
          });
        } else {
          setStep({ kind: 'graphics' });
        }
        return;
      }
      if (err instanceof FaceServiceError) {
        if (err.code === 'already_verified') {
          await onVerdict();
          setStep({ kind: 'verified' });
          return;
        }
        if (err.code === 'locked') {
          await onVerdict();
          setStep({ kind: 'review' });
          return;
        }
        setStep({
          kind: 'error',
          message:
            err.code === 'unavailable'
              ? 'Face verification isn’t switched on for this server yet.'
              : err.code === 'session_expired'
              ? 'The scan took too long. Please try again.'
              : err.message,
          canSimulate: ENABLE_SAMPLE_DATA,
          needsPhoto: err.code === 'no_main_photo',
        });
        return;
      }
      console.error('Face scan failed:', err);
      setStep({
        kind: 'error',
        message: 'We couldn’t load the face check. Check your connection and try again.',
        canSimulate: ENABLE_SAMPLE_DATA,
      });
    }
  }, [onVerdict, stopCamera, userId]);

  // ------------------------------------------------------------------
  // Demo mode: simulated scan (no camera, nothing uploaded)
  // ------------------------------------------------------------------
  const simulateScan = useCallback(async () => {
    playTap();
    const runId = ++runIdRef.current;
    stopCamera();
    setActions(SIMULATED_ACTIONS);
    for (let i = 0; i <= SIMULATED_ACTIONS.length; i++) {
      setStep({ kind: 'simulating', index: i });
      await new Promise(r => setTimeout(r, 1100));
      if (!mountedRef.current || runId !== runIdRef.current) return;
    }
    // Browser-only: unlocks demo people. Never touches the database, so real
    // people can't see this person and they can't see real people.
    writeDemoFace(userId);
    playSuccess();
    setStep({ kind: 'preview_done' });
    await onVerdict();
  }, [onVerdict, stopCamera, userId]);

  const goToPhotos = () => {
    close();
    navigate('/my-profile?edit=photos');
  };

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  const currentAction = step.kind === 'scanning' && live.phase === 'action' ? actions[live.actionIndex] : null;
  const instruction =
    step.kind !== 'scanning'
      ? ''
      : live.phase === 'align'
      ? HINT_TEXT[live.hint] || 'Fit your face in the oval.'
      : live.phase === 'action' && currentAction
      ? live.hint === 'do_action'
        ? ACTION_PROMPTS[currentAction].title
        : HINT_TEXT[live.hint]
      : HINT_TEXT[live.hint] || 'Hold still…';
  const ovalGood = step.kind === 'scanning' && (live.hint === 'do_action' || live.hint === 'hold_still');

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="face-verify-title"
    >
      <div className="w-full sm:max-w-md max-h-[94vh] overflow-y-auto bg-[#F8F7F3] text-[#14221E] rounded-t-3xl sm:rounded-3xl shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white border-b border-[#E9EBE6]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#345348] text-white flex items-center justify-center">
              <ScanFace className="w-4 h-4 text-[#DCE7DC]" />
            </div>
            <div>
              <h2 id="face-verify-title" className="text-sm font-bold">Verify it’s you</h2>
              <p className="text-[11px] text-[#5A6560]">A 30-second live face check</p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F8F7F3] hover:bg-[#E9EBE6] text-[#5A6560] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {step.kind === 'intro' && (
            <>
              {reason === 'photos' && (
                <div className="p-3 rounded-2xl bg-[#DCE7DC] border border-[#345348]/20 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#345348] shrink-0" />
                  <span>Photos uploaded. One last step.</span>
                </div>
              )}
              <p className="text-sm leading-relaxed">
                We’ll use your camera to check that the person in your <strong>main profile photo</strong> is really you.
                Everyone on Flatmates and Homes has done this, which keeps fake profiles and brokers out.
              </p>
              <ol className="space-y-2 text-xs text-[#3F4A45]">
                <li className="flex gap-2"><Camera className="w-4 h-4 text-[#345348] shrink-0" />Allow camera access when your browser asks.</li>
                <li className="flex gap-2"><Eye className="w-4 h-4 text-[#345348] shrink-0" />Fit your face in the oval and do the 2 quick actions we show (like blink or turn your head).</li>
                <li className="flex gap-2"><ShieldCheck className="w-4 h-4 text-[#345348] shrink-0" />We compare the scan with your main photo and tell you straight away.</li>
              </ol>
              <PrivacyNote />
              {attemptsRemaining !== null && attemptsRemaining < MAX_FACE_ATTEMPTS && (
                <p className="text-[11px] text-[#5A6560]">
                  {attemptsRemaining} of {MAX_FACE_ATTEMPTS} attempts left. After that a person on our team reviews your scan.
                </p>
              )}
              <PrimaryButton onClick={startScan} icon={<Camera className="w-4 h-4 text-[#DCE7DC]" />}>
                Allow camera and start
              </PrimaryButton>
              {ENABLE_SAMPLE_DATA && <DemoButton onClick={simulateScan} />}
            </>
          )}

          {step.kind === 'camera' && (
            <Centered icon={<Loader2 className="w-7 h-7 animate-spin text-[#345348]" />} title="Waiting for camera permission…">
              Choose <strong>Allow</strong> in the browser prompt. We only use the camera during this check.
            </Centered>
          )}

          {step.kind === 'camera_error' && (
            <>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2" role="alert">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  {CAMERA_HELP[step.problem].title}
                </div>
                {CAMERA_HELP[step.problem].body.map(line => (
                  <p key={line} className="text-xs text-amber-900 leading-relaxed">{line}</p>
                ))}
              </div>
              <PrimaryButton onClick={startScan} icon={<RefreshCw className="w-4 h-4 text-[#DCE7DC]" />}>
                Try again
              </PrimaryButton>
              {ENABLE_SAMPLE_DATA && <DemoButton onClick={simulateScan} />}
            </>
          )}

          {step.kind === 'graphics' && (
            <>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2" role="alert">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                  <MonitorOff className="w-4 h-4 text-amber-600" />
                  Your browser’s graphics acceleration is off
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  The face check needs it to see your face. This didn’t use up an attempt.
                </p>
                <ol className="text-xs text-amber-900 list-decimal pl-4 space-y-0.5">
                  <li>Open Chrome <strong>Settings</strong> → <strong>System</strong>.</li>
                  <li>Turn on <strong>“Use graphics acceleration when available”</strong>.</li>
                  <li>Press <strong>Relaunch</strong>, then come back and press Try again.</li>
                </ol>
                <p className="text-xs text-amber-900 leading-relaxed">Or open Tru-Nest on your phone and do the check there.</p>
              </div>
              <PrimaryButton onClick={startScan} icon={<RefreshCw className="w-4 h-4 text-[#DCE7DC]" />}>
                Try again
              </PrimaryButton>
              {ENABLE_SAMPLE_DATA && <DemoButton onClick={simulateScan} />}
            </>
          )}

          {step.kind === 'loading' && (
            <Centered icon={<Loader2 className="w-7 h-7 animate-spin text-[#345348]" />} title={step.text}>
              This can take a few seconds the first time.
            </Centered>
          )}

          {step.kind === 'scanning' && (
            <>
              <div className="relative mx-auto w-full max-w-[340px] aspect-[3/4] rounded-3xl overflow-hidden bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 w-full h-full object-cover -scale-x-100"
                />
                {/* Face outline guide */}
                <svg viewBox="0 0 300 400" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                  <defs>
                    <mask id="face-oval-mask">
                      <rect width="300" height="400" fill="white" />
                      <ellipse cx="150" cy="185" rx="98" ry="132" fill="black" />
                    </mask>
                  </defs>
                  <rect width="300" height="400" fill="rgba(0,0,0,0.45)" mask="url(#face-oval-mask)" />
                  <ellipse
                    cx="150"
                    cy="185"
                    rx="98"
                    ry="132"
                    fill="none"
                    stroke={ovalGood ? '#7BD88F' : '#FFFFFF'}
                    strokeWidth="4"
                    strokeDasharray={ovalGood ? undefined : '10 8'}
                  />
                </svg>
                <div className="absolute top-3 inset-x-3 flex justify-center gap-1.5">
                  {actions.map((a, i) => {
                    const done = live.completed.length > i;
                    const active = live.phase === 'action' && live.actionIndex === i;
                    return (
                      <span
                        key={a + i}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          done
                            ? 'bg-[#7BD88F] text-[#0F2A16] border-transparent'
                            : active
                            ? 'bg-white text-[#14221E] border-transparent'
                            : 'bg-black/50 text-white/80 border-white/20'
                        }`}
                      >
                        {done ? '✓ ' : ''}{ACTION_PROMPTS[a].chip}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="text-center space-y-1 min-h-[64px]" aria-live="polite">
                <p className="text-base font-bold">{instruction}</p>
                {currentAction && live.hint === 'do_action' && (
                  <p className="text-xs text-[#5A6560]">{ACTION_PROMPTS[currentAction].hint}</p>
                )}
                {secondsLeft <= 10 && (
                  <p className="text-[11px] text-amber-700 font-semibold">{secondsLeft}s left for this step</p>
                )}
              </div>
            </>
          )}

          {step.kind === 'checking' && (
            <Centered icon={<Loader2 className="w-7 h-7 animate-spin text-[#345348]" />} title="Checking your scan…">
              Comparing it with your main photo.
            </Centered>
          )}

          {step.kind === 'simulating' && (
            <Centered icon={<Sparkles className="w-7 h-7 text-[#345348] animate-pulse" />} title="Demo preview (simulated scan)">
              {step.index < SIMULATED_ACTIONS.length
                ? `${ACTION_PROMPTS[SIMULATED_ACTIONS[step.index]].title}… ✓`
                : 'Comparing with your main photo… ✓'}
              <br />
              <span className="text-[11px]">No camera is used and nothing is uploaded.</span>
            </Centered>
          )}

          {step.kind === 'result' && step.verdict.status === 'verified' && (
            <SuccessView onDone={close} />
          )}

          {step.kind === 'result' && step.verdict.status === 'failed' && (
            <>
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2" role="alert">
                <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  That didn’t work
                </div>
                <p className="text-xs text-rose-900">
                  {REASON_TEXT[step.verdict.reason || ''] || 'We couldn’t verify this scan.'}
                </p>
                <ul className="text-xs text-rose-900 list-disc pl-4 space-y-0.5">
                  <li>Face a window or lamp so your face is evenly lit.</li>
                  <li>Remove sunglasses, masks or hats.</li>
                  <li>Make sure photo 1 on your profile is a clear photo of just you.</li>
                </ul>
                <p className="text-xs font-semibold text-rose-900">
                  {step.verdict.attemptsRemaining} {step.verdict.attemptsRemaining === 1 ? 'attempt' : 'attempts'} left.
                </p>
              </div>
              <PrimaryButton onClick={startScan} icon={<RefreshCw className="w-4 h-4 text-[#DCE7DC]" />}>
                Try again
              </PrimaryButton>
              <button type="button" onClick={goToPhotos} className="w-full text-xs font-semibold text-[#345348] underline">
                Change my main photo
              </button>
            </>
          )}

          {((step.kind === 'result' && step.verdict.status === 'manual_review') || step.kind === 'review') && (
            <Centered icon={<Clock className="w-7 h-7 text-amber-600" />} title="A person will review your scan">
              We couldn’t confirm it automatically after {MAX_FACE_ATTEMPTS} tries, so someone on our team will compare your scan
              with your main photo, usually within a day. We’ll notify you when it’s done.
              <br />
              <span className="text-[11px]">
                Your scan photo is deleted {CAPTURE_RETENTION_DAYS} days after their decision.
              </span>
              <div className="pt-3">
                <SecondaryButton onClick={close}>Close</SecondaryButton>
              </div>
            </Centered>
          )}

          {step.kind === 'verified' && <SuccessView onDone={close} />}

          {step.kind === 'preview_done' && (
            <Centered icon={<Sparkles className="w-7 h-7 text-[#345348]" />} title="Demo preview is on">
              You can browse <strong>demo people only</strong>. You’re not face verified, so real people can’t see you and
              you can’t see them.
              <div className="pt-3 space-y-2">
                <PrimaryButton onClick={startScan} icon={<Camera className="w-4 h-4 text-[#DCE7DC]" />}>
                  Do the real face scan
                </PrimaryButton>
                <SecondaryButton onClick={close}>Browse demo people</SecondaryButton>
              </div>
            </Centered>
          )}

          {step.kind === 'error' && (
            <>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex gap-2" role="alert">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{step.message}</span>
              </div>
              {step.needsPhoto ? (
                <PrimaryButton onClick={goToPhotos} icon={<Camera className="w-4 h-4 text-[#DCE7DC]" />}>
                  Update my photos
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={startScan} icon={<RefreshCw className="w-4 h-4 text-[#DCE7DC]" />}>
                  Try again
                </PrimaryButton>
              )}
              {step.canSimulate && <DemoButton onClick={simulateScan} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const PrivacyNote: React.FC = () => (
  <div className="p-3 rounded-2xl bg-white border border-[#E9EBE6] text-[11px] text-[#3F4A45] leading-relaxed flex gap-2">
    <Lock className="w-4 h-4 text-[#345348] shrink-0 mt-0.5" />
    <span>
      We keep only your result, the date, a match score and <strong>one photo from this scan</strong> in private storage, so
      a reviewer can check it if needed. That photo is <strong>deleted automatically {CAPTURE_RETENTION_DAYS} days</strong> after
      a decision. No ID documents, and the face measurements we compare aren’t saved.
    </span>
  </div>
);

const SuccessView: React.FC<{ onDone: () => void }> = ({ onDone }) => (
  <Centered icon={<CheckCircle2 className="w-8 h-8 text-[#345348]" />} title="You’re face verified">
    Flatmates and Homes are open now, and your profile shows the Face verified badge.
    <div className="pt-3">
      <PrimaryButton onClick={onDone} icon={<ShieldCheck className="w-4 h-4 text-[#DCE7DC]" />}>
        Continue
      </PrimaryButton>
    </div>
  </Centered>
);

const Centered: React.FC<{ icon: React.ReactNode; title: string; children?: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="py-6 text-center space-y-2">
    <div className="w-14 h-14 rounded-full bg-white border border-[#E9EBE6] flex items-center justify-center mx-auto">{icon}</div>
    <h3 className="text-base font-bold">{title}</h3>
    <div className="text-xs text-[#5A6560] leading-relaxed max-w-xs mx-auto">{children}</div>
  </div>
);

const PrimaryButton: React.FC<{ onClick: () => void; icon?: React.ReactNode; children: React.ReactNode }> = ({ onClick, icon, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[48px] px-5 rounded-2xl bg-[#345348] hover:bg-[#253D35] text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
  >
    {icon}
    {children}
  </button>
);

const SecondaryButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[44px] px-5 rounded-2xl bg-white border border-[#E9EBE6] text-[#14221E] text-sm font-bold hover:bg-[#F4F5F1]"
  >
    {children}
  </button>
);

const DemoButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[44px] px-5 rounded-2xl border border-dashed border-[#345348]/40 text-[#345348] text-xs font-bold hover:bg-[#DCE7DC]/40 flex items-center justify-center gap-2"
  >
    <Sparkles className="w-3.5 h-3.5" />
    Preview with demo people only
  </button>
);

export default FaceVerificationModal;
