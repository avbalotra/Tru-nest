// Dev-only tests for the scan loop the modal runs, plus the WebGL2 gate. Run with `npm test`.
import assert from 'node:assert/strict';
import type { LivenessAction } from './config';
import type { FrameMetrics } from './liveness';
import { runScanLoop, type ScanLoopDeps } from './scanLoop';
import { FaceDetectorError, hasWebGL2 } from './support';

const ACTIONS: LivenessAction[] = ['blink', 'turn_left'];

function deps(readFrame: ScanLoopDeps<string>['readFrame'], over: Partial<ScanLoopDeps<string>> = {}): ScanLoopDeps<string> {
  return {
    readFrame,
    grabFrame: () => 'frame',
    now: () => Date.now(),
    requestFrame: cb => setTimeout(cb, 16) as unknown as number, // ~60 fps, like rAF
    cancelFrame: id => clearTimeout(id),
    setInterval: (cb, ms) => setInterval(cb, ms),
    clearInterval: id => clearInterval(id),
    isAlive: () => true,
    onState: () => undefined,
    onSecondsLeft: () => undefined,
    ...over,
  };
}

/** Rejects if `p` hasn't settled within `ms`. */
function within<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    p.finally(() => clearTimeout(timer)),
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`did not settle within ${ms}ms`)), ms);
    }),
  ]);
}

const goodFrame = (over: Partial<FrameMetrics> = {}): FrameMetrics => ({
  faces: 1,
  yaw: 0.5,
  blink: 0.05,
  smile: 0.1,
  box: { x: 0.31, y: 0.3, width: 0.38, height: 0.5 },
  ...over,
});

export const tests: Record<string, () => Promise<void> | void> = {
  async 'landmarker that always throws: rejects with a detector error within a few seconds'() {
    const started = Date.now();
    let calls = 0;
    const err = await within(
      runScanLoop(ACTIONS, deps(() => {
        calls++;
        throw new TypeError("Cannot read properties of undefined (reading 'activeTexture')");
      })).then(
        () => assert.fail('must not resolve'),
        e => e,
      ),
      3000,
    );
    assert.ok(err instanceof FaceDetectorError, String(err));
    assert.equal(err.kind, 'crashed');
    assert.ok(calls >= 5, 'tolerates a few bad frames first');
    assert.ok(Date.now() - started < 3000);
  },

  async 'a single bad frame is tolerated'() {
    let n = 0;
    const script: (FrameMetrics | 'throw')[] = [
      'throw',
      ...Array(10).fill(goodFrame()),
      'throw',
      goodFrame(), goodFrame(), goodFrame({ blink: 0.8 }), goodFrame({ blink: 0.8 }), 'throw', goodFrame(),
      goodFrame(), goodFrame({ yaw: 0.75 }), goodFrame({ yaw: 0.75 }), goodFrame(),
      ...Array(6).fill(goodFrame()),
    ];
    const outcome = await within(
      runScanLoop(ACTIONS, deps(() => {
        const next = script[Math.min(n++, script.length - 1)];
        if (next === 'throw') throw new Error('bad frame');
        return next;
      })),
      3000,
    );
    assert.ok(outcome && !outcome.timedOut && outcome.state.phase === 'done');
  },

  async 'frames that never arrive (rAF frozen): watchdog rejects within a few seconds'() {
    const started = Date.now();
    const err = await within(
      runScanLoop(ACTIONS, deps(() => goodFrame(), { requestFrame: () => 0 })).then(
        () => assert.fail('must not resolve'),
        e => e,
      ),
      7000,
    );
    assert.ok(err instanceof FaceDetectorError);
    assert.equal(err.kind, 'stalled');
    assert.ok(Date.now() - started < 7000);
  },

  async 'step timeout fires from the watchdog even if rAF stops (hidden tab)'() {
    const outcome = await within(
      runScanLoop(ACTIONS, deps(() => goodFrame(), { requestFrame: () => 0, isHidden: () => true }), { actionTimeoutSeconds: 1 }),
      3000,
    );
    assert.ok(outcome?.timedOut);
    assert.equal(outcome?.frame, null, 'never saw a face, so nothing to judge');
  },

  async 'closing the modal settles the loop with null'() {
    let alive = true;
    const p = runScanLoop(ACTIONS, deps(() => goodFrame(), { isAlive: () => alive }));
    setTimeout(() => (alive = false), 50);
    assert.equal(await within(p, 2000), null);
  },

  'WebGL2 unavailable: hasWebGL2() is false'() {
    const noGl = { createElement: () => ({ getContext: () => null }) } as unknown as Document;
    assert.equal(hasWebGL2(noGl), false);
    const throws = { createElement: () => ({ getContext: () => { throw new Error('blocked'); } }) } as unknown as Document;
    assert.equal(hasWebGL2(throws), false);
    assert.equal(hasWebGL2(undefined), false);
    let lost = false;
    const ok = {
      createElement: () => ({
        getContext: () => ({ getExtension: () => ({ loseContext: () => (lost = true) }) }),
      }),
    } as unknown as Document;
    assert.equal(hasWebGL2(ok), true);
    assert.ok(lost, 'test context is released');
  },
};
