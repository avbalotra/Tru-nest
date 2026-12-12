/**
 * The per-frame liveness loop, kept free of React and of MediaPipe so it can be
 * tested with fake frames and fake timers.
 *
 * Guarantees:
 *   - A single bad frame is tolerated; MAX_CONSECUTIVE_FRAME_ERRORS in a row
 *     rejects with FaceDetectorError('crashed').
 *   - A watchdog on a normal timer (not requestAnimationFrame) enforces the
 *     step timeout and rejects with FaceDetectorError('stalled') if no frame is
 *     processed for too long, so the promise always settles.
 *   - A detector failure never resolves as a pass.
 */
import { ACTION_TIMEOUT_SECONDS, type LivenessAction } from './config';
import { initialLivenessState, stepLiveness, type FrameMetrics, type LivenessState } from './liveness';
import { FaceDetectorError } from './support';

export const MAX_CONSECUTIVE_FRAME_ERRORS = 5;
/** No processed frame for this long (while the tab is visible) means the detector is stuck. */
export const FRAME_STALL_MS = 5000;
export const WATCHDOG_INTERVAL_MS = 500;

export interface ScanOutcome<F> {
  state: LivenessState;
  /** Frame to judge: the final capture, or the latest single-face frame on timeout. */
  frame: F | null;
  timedOut: boolean;
}

export interface ScanLoopDeps<F> {
  /** Reads one frame. Returns null while the video isn't ready. Throws when the detector fails. */
  readFrame(timestampMs: number): FrameMetrics | null;
  grabFrame(): F;
  now(): number;
  requestFrame(cb: () => void): number;
  cancelFrame(id: number): void;
  setInterval(cb: () => void, ms: number): ReturnType<typeof setInterval>;
  clearInterval(id: ReturnType<typeof setInterval>): void;
  /** False once the modal closed or a newer scan started. */
  isAlive(): boolean;
  /** True while the tab is in the background (rAF is paused then, which is not a stall). */
  isHidden?(): boolean;
  onState(state: LivenessState): void;
  onSecondsLeft(seconds: number): void;
}

export interface ScanLoopOptions {
  actionTimeoutSeconds?: number;
  stallMs?: number;
  watchdogMs?: number;
  maxFrameErrors?: number;
}

export function runScanLoop<F>(
  actions: LivenessAction[],
  deps: ScanLoopDeps<F>,
  opts: ScanLoopOptions = {},
): Promise<ScanOutcome<F> | null> {
  const timeoutSeconds = opts.actionTimeoutSeconds ?? ACTION_TIMEOUT_SECONDS;
  const stallMs = opts.stallMs ?? FRAME_STALL_MS;
  const maxErrors = opts.maxFrameErrors ?? MAX_CONSECUTIVE_FRAME_ERRORS;
  // Every stage (align, each action, capture) has its own timeout; this is the ceiling for all of them.
  const hardLimitMs = (actions.length + 3) * timeoutSeconds * 1000;

  return new Promise((resolve, reject) => {
    let state = initialLivenessState();
    let lastFaceFrame: F | null = null;
    let lastFaceGrab = -Infinity;
    let stageKey = '';
    const startedAt = deps.now();
    let stageStarted = startedAt;
    let lastProcessed = startedAt;
    let lastTs = -Infinity;
    let lastSecond = timeoutSeconds;
    let consecutiveErrors = 0;
    let lastError: unknown = null;
    let rafId: number | null = null;
    let settled = false;

    const cleanup = () => {
      settled = true;
      if (rafId !== null) deps.cancelFrame(rafId);
      rafId = null;
      deps.clearInterval(watchdog);
    };
    const finish = (value: ScanOutcome<F> | null) => {
      if (settled) return;
      cleanup();
      resolve(value);
    };
    const fail = (err: FaceDetectorError) => {
      if (settled) return;
      cleanup();
      if (lastError) console.error('Face detector failed:', lastError);
      reject(err);
    };

    /** Step timeout + stall detection. Called from both the frame loop and the watchdog. */
    const checkTime = (now: number): boolean => {
      if (deps.isHidden?.()) lastProcessed = now; // paused rAF in a background tab is not a stall
      if (now - lastProcessed > stallMs) {
        fail(new FaceDetectorError('stalled', 'The face check stopped responding.'));
        return true;
      }
      const remaining = Math.max(0, Math.ceil(timeoutSeconds - (now - stageStarted) / 1000));
      if (remaining !== lastSecond) {
        lastSecond = remaining;
        deps.onSecondsLeft(remaining);
      }
      if (remaining === 0 || now - startedAt > hardLimitMs) {
        finish({ state, frame: lastFaceFrame, timedOut: true });
        return true;
      }
      return false;
    };

    const tick = () => {
      rafId = null;
      if (settled) return;
      if (!deps.isAlive()) return finish(null);
      const now = deps.now();
      try {
        if (now > lastTs) {
          const metrics = deps.readFrame(now);
          if (metrics) {
            lastTs = now;
            lastProcessed = now;
            consecutiveErrors = 0;
            state = stepLiveness(state, metrics, actions);
            // Keep a recent single-face frame for the reviewer if liveness never finishes.
            if (metrics.faces === 1 && now - lastFaceGrab > 500) {
              lastFaceFrame = deps.grabFrame();
              lastFaceGrab = now;
            }
            const key = `${state.phase}:${state.actionIndex}`;
            if (key !== stageKey) {
              stageKey = key;
              stageStarted = now;
            }
            deps.onState(state);
            if (state.phase === 'done') return finish({ state, frame: deps.grabFrame(), timedOut: false });
          }
        }
      } catch (err) {
        lastError = err;
        consecutiveErrors++;
        if (consecutiveErrors >= maxErrors) {
          return fail(new FaceDetectorError('crashed', 'The face detector stopped working in this browser.'));
        }
      }
      if (checkTime(now)) return;
      rafId = deps.requestFrame(tick);
    };

    const watchdog = deps.setInterval(() => {
      if (settled) return;
      if (!deps.isAlive()) return finish(null);
      checkTime(deps.now());
    }, opts.watchdogMs ?? WATCHDOG_INTERVAL_MS);

    rafId = deps.requestFrame(tick);
  });
}
