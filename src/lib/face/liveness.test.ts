// Dev-only tests, run with `npm test`. Never imported by the app.
import assert from 'node:assert/strict';
import type { LivenessAction } from './config';
import {
  eyeBaselineFrom,
  eyesOpenLimit,
  initialLivenessState,
  stepLiveness,
  toVisibleCrop,
  type FaceBox,
  type FrameMetrics,
  type LivenessState,
} from './liveness';

const close = (a: number, b: number, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

/** A centred face whose width is `width` of the visible crop. */
function frame(over: Partial<FrameMetrics> = {}, width = 0.38): FrameMetrics {
  const box: FaceBox = { x: 0.5 - width / 2, y: 0.3, width, height: width * 1.3 };
  return { faces: 1, yaw: 0.5, blink: 0.05, smile: 0.1, box, ...over };
}

function run(frames: FrameMetrics[], actions: LivenessAction[], state: LivenessState = initialLivenessState()): LivenessState {
  for (const f of frames) state = stepLiveness(state, f, actions);
  return state;
}

const repeat = (f: FrameMetrics, n: number) => Array.from({ length: n }, () => f);

/** A real person doing the two actions with the given open-eye level. */
function performance(actions: LivenessAction[], openEyes: number, closedEyes: number): FrameMetrics[] {
  const out: FrameMetrics[] = [];
  const jitter = (i: number) => ((i % 3) - 1) * 0.02;
  for (let i = 0; i < 10; i++) out.push(frame({ blink: openEyes + jitter(i) })); // align
  for (const a of actions) {
    out.push(...repeat(frame({ blink: openEyes }), 2)); // neutral
    if (a === 'blink') out.push(...repeat(frame({ blink: closedEyes }), 3));
    if (a === 'turn_left') out.push(...repeat(frame({ blink: openEyes, yaw: 0.72 }), 3));
    if (a === 'turn_right') out.push(...repeat(frame({ blink: openEyes, yaw: 0.28 }), 3));
    if (a === 'smile') out.push(...repeat(frame({ blink: openEyes, smile: 0.8 }), 3));
    out.push(...repeat(frame({ blink: openEyes }), 2)); // back
  }
  out.push(...repeat(frame({ blink: openEyes }), 6)); // capture
  return out;
}

const ALL: LivenessAction[] = ['blink', 'turn_left', 'turn_right', 'smile'];
const PAIRS: LivenessAction[][] = ALL.flatMap(a => ALL.filter(b => b !== a).map(b => [a, b]));

export const tests: Record<string, () => void> = {
  'crop: 640x480 landscape, face filling the oval (0.21 of the frame) is big enough'() {
    // Measured on a laptop: 0.21 wide, centred, on the full 640x480 frame.
    const raw: FaceBox = { x: 0.5 - 0.105, y: 0.25, width: 0.21, height: 0.4 };
    const crop = toVisibleCrop(raw, 640, 480);
    close(crop.width, 0.21 * 640 / 360); // only 360 of 640 px are visible
    close(crop.x + crop.width / 2, 0.5);
    close(crop.y, 0.25);
    const state = run(repeat(frame({ box: crop }), 3), ['blink', 'smile']);
    assert.equal(state.hint, 'hold_still');
  },

  'crop: 1280x720 landscape, face 0.16 of the frame is big enough'() {
    const raw: FaceBox = { x: 0.5 - 0.08, y: 0.3, width: 0.16, height: 0.3 };
    const crop = toVisibleCrop(raw, 1280, 720);
    close(crop.width, 0.16 * 1280 / 540);
    close(crop.x + crop.width / 2, 0.5);
    assert.ok(crop.width > 0.22);
    assert.equal(run([frame({ box: crop })], ['blink', 'smile']).hint, 'hold_still');
    // Without the conversion this was the bug: "move closer" forever.
    assert.equal(run([frame({ box: raw })], ['blink', 'smile']).hint, 'move_closer');
  },

  'crop: 480x640 portrait is already 3:4, nothing changes'() {
    const raw: FaceBox = { x: 0.3, y: 0.25, width: 0.4, height: 0.4 };
    assert.deepEqual(toVisibleCrop(raw, 480, 640), raw);
  },

  'crop: 720x1280 portrait (9:16) cuts top and bottom'() {
    const raw: FaceBox = { x: 0.3, y: 0.4, width: 0.4, height: 0.2 };
    const crop = toVisibleCrop(raw, 720, 1280);
    const visible = 960 / 1280;
    close(crop.height, 0.2 / visible);
    close(crop.y, (0.4 - (1 - visible) / 2) / visible);
    close(crop.width, 0.4);
  },

  'crop: a face off to the side of a wide frame is off-centre in the crop'() {
    const raw: FaceBox = { x: 0.2, y: 0.3, width: 0.12, height: 0.3 }; // left third of 1280x720
    const crop = toVisibleCrop(raw, 1280, 720);
    assert.ok(crop.x + crop.width / 2 < 0.28);
    assert.equal(run([frame({ box: crop })], ['blink']).hint, 'center_face');
  },

  'starting hint until the first frame; no_face only after a frame with no face'() {
    const s0 = initialLivenessState();
    assert.equal(s0.hint, 'starting');
    const s1 = stepLiveness(s0, { ...frame(), faces: 0 }, ['blink', 'smile']);
    assert.equal(s1.hint, 'no_face');
  },

  'blink: open-eye baseline of 0.40 (glasses, looking down) passes'() {
    for (const actions of PAIRS.filter(p => p.includes('blink'))) {
      const state = run(performance(actions, 0.4, 0.75), actions);
      close(state.eyeBaseline, 0.4, 0.03);
      assert.equal(state.phase, 'done', `${actions.join('+')} should finish`);
      assert.deepEqual(state.completed, actions);
    }
  },

  'blink: a normal person (baseline ~0.05) still passes'() {
    const actions: LivenessAction[] = ['blink', 'turn_right'];
    const state = run(performance(actions, 0.05, 0.7), actions);
    assert.equal(state.phase, 'done');
  },

  'blink: a squint from baseline 0.40 to 0.50 is not a blink'() {
    const actions: LivenessAction[] = ['blink', 'smile'];
    const state = run(performance(actions, 0.4, 0.5), actions);
    assert.notEqual(state.phase, 'done');
    assert.deepEqual(state.completed, []);
  },

  'still photo never passes, for every action pair and eye level'() {
    for (const blink of [0.02, 0.2, 0.4, 0.6, 0.9]) {
      for (const smile of [0.1, 0.7]) {
        for (const yaw of [0.5, 0.3, 0.7]) {
          for (const actions of PAIRS) {
            const state = run(repeat(frame({ blink, smile, yaw }), 2000), actions);
            assert.notEqual(state.phase, 'done', `photo passed: ${actions} blink=${blink} smile=${smile} yaw=${yaw}`);
            assert.ok(state.completed.length < actions.length);
          }
        }
      }
    }
  },

  'closed eyes during align are capped and never count as open'() {
    assert.equal(eyeBaselineFrom([0.9, 0.92, 0.88]), 0.45);
    assert.ok(eyesOpenLimit(eyeBaselineFrom([0.9, 0.92, 0.88])) <= 0.56);
    const actions: LivenessAction[] = ['blink', 'turn_left'];
    // Eyes closed the whole time: the blink can't even start.
    const closed = run(repeat(frame({ blink: 0.9 }), 500), actions);
    assert.equal(closed.phase, 'action');
    assert.deepEqual(closed.completed, []);
    // Closed during align, then a real blink still works once the eyes open.
    const later = run([...repeat(frame({ blink: 0.9 }), 10), ...performance(actions, 0.05, 0.8).slice(10)], actions);
    assert.equal(later.phase, 'done');
  },

  'capture refuses closed eyes even after both actions'() {
    const actions: LivenessAction[] = ['turn_left', 'smile'];
    const frames = performance(actions, 0.05, 0.8);
    const beforeCapture = run(frames.slice(0, -6), actions);
    assert.equal(beforeCapture.phase, 'capture');
    const shut = run(repeat(frame({ blink: 0.9 }), 20), actions, beforeCapture);
    assert.equal(shut.phase, 'capture');
    assert.equal(shut.hint, 'open_eyes');
  },

  'actions must happen in the server order'() {
    const asked: LivenessAction[] = ['turn_left', 'blink'];
    const state = run(performance(['blink', 'turn_left'], 0.05, 0.8), asked);
    assert.notEqual(state.phase, 'done');
  },

  'two faces block progress'() {
    const state = run(repeat(frame({ faces: 2 }), 50), ['blink', 'smile']);
    assert.equal(state.phase, 'align');
    assert.equal(state.hint, 'multiple_faces');
  },
};
