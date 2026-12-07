/**
 * Liveness check as a pure state machine, fed one frame of face metrics at a time.
 * No browser APIs here, so it can be unit tested with plain numbers.
 *
 * Why this stops a printed photo or a phone screen: the server picks 2 random
 * actions per attempt (blink / turn left / turn right / smile) and each one needs
 * a change over time from a neutral baseline (eyes open -> closed -> open, face
 * centred -> turned -> centred, relaxed -> smiling). A still image never changes,
 * and a pre-recorded video doesn't know which 2 actions will be asked for.
 */
import type { LivenessAction } from './config';

export interface FrameMetrics {
  /** Number of faces in the frame. */
  faces: number;
  /**
   * Where the nose sits between the two sides of the face, in raw (unmirrored)
   * camera coordinates: 0.5 = looking straight, higher = turned to the person's
   * own left, lower = to their own right.
   */
  yaw: number;
  /** 0..1, both eyes closed = 1 (MediaPipe eyeBlink blendshapes, averaged). */
  blink: number;
  /** 0..1 (MediaPipe mouthSmile blendshapes, averaged). */
  smile: number;
  /** Face bounding box in normalised [0..1] coordinates. */
  box: { x: number; y: number; width: number; height: number };
}

export type LivenessPhase = 'align' | 'action' | 'capture' | 'done';

export type LivenessHint =
  | 'no_face'
  | 'multiple_faces'
  | 'move_closer'
  | 'center_face'
  | 'hold_still'
  | 'do_action'
  | 'look_straight'
  | 'open_eyes';

export interface LivenessState {
  phase: LivenessPhase;
  actionIndex: number;
  completed: LivenessAction[];
  hint: LivenessHint;
  /** Internal per-action progress. */
  stage: 'baseline' | 'peak' | 'return';
  stableFrames: number;
}

const ALIGN_FRAMES = 8;
const PEAK_FRAMES = 2;
const CAPTURE_FRAMES = 4;

const T = {
  minFaceWidth: 0.22,
  centre: { minX: 0.28, maxX: 0.72, minY: 0.2, maxY: 0.8 },
  frontal: { min: 0.4, max: 0.6 },
  turnedLeft: 0.66,
  turnedRight: 0.34,
  eyesOpen: 0.3,
  eyesClosed: 0.55,
  smileRelaxed: 0.35,
  smiling: 0.6,
};

export function initialLivenessState(): LivenessState {
  return { phase: 'align', actionIndex: 0, completed: [], hint: 'no_face', stage: 'baseline', stableFrames: 0 };
}

function framingHint(m: FrameMetrics): LivenessHint | null {
  if (m.faces === 0) return 'no_face';
  if (m.faces > 1) return 'multiple_faces';
  if (m.box.width < T.minFaceWidth) return 'move_closer';
  const cx = m.box.x + m.box.width / 2;
  const cy = m.box.y + m.box.height / 2;
  if (cx < T.centre.minX || cx > T.centre.maxX || cy < T.centre.minY || cy > T.centre.maxY) return 'center_face';
  return null;
}

const isFrontal = (m: FrameMetrics) => m.yaw >= T.frontal.min && m.yaw <= T.frontal.max;

/** Does this frame show the neutral state, the peak, or the way back, for an action? */
function actionSignals(action: LivenessAction, m: FrameMetrics) {
  switch (action) {
    case 'blink':
      return { baseline: m.blink < T.eyesOpen, peak: m.blink > T.eyesClosed, back: m.blink < T.eyesOpen };
    case 'turn_left':
      return { baseline: isFrontal(m), peak: m.yaw > T.turnedLeft, back: isFrontal(m) };
    case 'turn_right':
      return { baseline: isFrontal(m), peak: m.yaw < T.turnedRight, back: isFrontal(m) };
    case 'smile':
      return { baseline: m.smile < T.smileRelaxed, peak: m.smile > T.smiling, back: m.smile < T.smileRelaxed };
  }
}

export function stepLiveness(state: LivenessState, m: FrameMetrics, actions: LivenessAction[]): LivenessState {
  if (state.phase === 'done') return state;

  // Turned heads drift off-centre, so only face count matters mid-turn.
  const framing = framingHint(m);
  const turning = state.phase === 'action' && actions[state.actionIndex]?.startsWith('turn') && state.stage !== 'baseline';
  const blocking = turning ? (m.faces === 0 ? 'no_face' : m.faces > 1 ? 'multiple_faces' : null) : framing;
  if (blocking) {
    // A second face or no face resets the hold counters but keeps finished actions.
    return { ...state, hint: blocking, stableFrames: 0 };
  }

  if (state.phase === 'align') {
    const stableFrames = state.stableFrames + 1;
    if (stableFrames >= ALIGN_FRAMES) {
      return { ...state, phase: actions.length ? 'action' : 'capture', hint: actions.length ? 'do_action' : 'look_straight', stableFrames: 0, stage: 'baseline' };
    }
    return { ...state, stableFrames, hint: 'hold_still' };
  }

  if (state.phase === 'action') {
    const action = actions[state.actionIndex];
    const s = actionSignals(action, m);
    if (state.stage === 'baseline') {
      return s.baseline ? { ...state, stage: 'peak', stableFrames: 0, hint: 'do_action' } : { ...state, hint: 'do_action' };
    }
    if (state.stage === 'peak') {
      const stableFrames = s.peak ? state.stableFrames + 1 : 0;
      if (stableFrames >= PEAK_FRAMES) return { ...state, stage: 'return', stableFrames: 0, hint: 'do_action' };
      return { ...state, stableFrames, hint: 'do_action' };
    }
    // return
    if (s.back) {
      const completed = [...state.completed, action];
      const next = state.actionIndex + 1;
      if (next >= actions.length) {
        return { ...state, completed, actionIndex: next, phase: 'capture', stage: 'baseline', stableFrames: 0, hint: 'look_straight' };
      }
      return { ...state, completed, actionIndex: next, stage: 'baseline', stableFrames: 0, hint: 'do_action' };
    }
    return { ...state, hint: 'do_action' };
  }

  // capture: looking straight, eyes open, held for a few frames
  if (!isFrontal(m)) return { ...state, stableFrames: 0, hint: 'look_straight' };
  if (m.blink >= T.eyesOpen) return { ...state, stableFrames: 0, hint: 'open_eyes' };
  const stableFrames = state.stableFrames + 1;
  if (stableFrames >= CAPTURE_FRAMES) return { ...state, phase: 'done', stableFrames, hint: 'hold_still' };
  return { ...state, stableFrames, hint: 'hold_still' };
}

export const HINT_TEXT: Record<LivenessHint, string> = {
  no_face: "We can't see a face. Make sure your face is lit and in the oval.",
  multiple_faces: 'Only one person should be in the frame.',
  move_closer: 'Move a little closer so your face fills the oval.',
  center_face: 'Centre your face in the oval.',
  hold_still: 'Hold still…',
  do_action: '',
  look_straight: 'Now look straight at the camera.',
  open_eyes: 'Keep your eyes open.',
};
