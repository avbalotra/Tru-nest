/**
 * In-browser face models, loaded only when a scan starts (kept out of the main bundle).
 *   - MediaPipe Face Landmarker: per-frame landmarks + blendshapes for liveness.
 *   - face-api.js (@vladmandic/face-api): 128-d face descriptors for matching.
 */
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { FACE_API_MODEL_URL, FACE_LANDMARKER_MODEL_URL, MEDIAPIPE_WASM_URL } from './config';
import { toVisibleCrop, type FrameMetrics } from './liveness';
import { FaceDetectorError } from './support';

type FaceApi = typeof import('@vladmandic/face-api');

let landmarkerPromise: Promise<FaceLandmarker> | null = null;
let faceApiPromise: Promise<FaceApi> | null = null;

/** One detection on a blank canvas: proves the detector really runs in this browser. */
function warmUp(landmarker: FaceLandmarker): void {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 64);
  }
  landmarker.detectForVideo(canvas, performance.now());
}

/**
 * Loads the landmarker and runs one warm-up detection. A landmarker that
 * can't detect (no WebGL2) is created without complaint and only fails on
 * the first frame, so the warm-up is what actually proves it works.
 */
export function loadLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const create = (delegate: 'GPU' | 'CPU') =>
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_LANDMARKER_MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numFaces: 2, // so a second face can be detected and refused
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false,
        });
      let lastError: unknown = null;
      for (const delegate of ['GPU', 'CPU'] as const) {
        let landmarker: FaceLandmarker | null = null;
        try {
          landmarker = await create(delegate);
        } catch (err) {
          lastError = err;
          continue; // e.g. GPU delegate refused: try CPU
        }
        try {
          warmUp(landmarker);
          return landmarker;
        } catch (err) {
          lastError = err;
          try {
            landmarker.close();
          } catch {
            // already broken
          }
        }
      }
      console.error('Face detector could not run:', lastError);
      throw new FaceDetectorError('graphics', 'The face detector could not run in this browser.');
    })().catch(err => {
      landmarkerPromise = null; // allow a retry after a network error
      throw err;
    });
  }
  return landmarkerPromise;
}

/** Drops the cached landmarker so the next scan builds a fresh one. */
export function resetLandmarker(): void {
  const pending = landmarkerPromise;
  landmarkerPromise = null;
  pending
    ?.then(l => {
      try {
        l.close();
      } catch {
        // already broken
      }
    })
    .catch(() => undefined);
}

export function loadFaceApi(): Promise<FaceApi> {
  if (!faceApiPromise) {
    faceApiPromise = (async () => {
      const faceapi = await import('@vladmandic/face-api');
      // The bundled tfjs has these; face-api's type file only re-exports part of tf.
      const tf = faceapi.tf as unknown as { setBackend(name: string): Promise<boolean>; ready(): Promise<void> };
      const webgl = await tf.setBackend('webgl').catch(() => false);
      if (!webgl) await tf.setBackend('cpu');
      await tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(FACE_API_MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(FACE_API_MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(FACE_API_MODEL_URL),
      ]);
      return faceapi;
    })().catch(err => {
      faceApiPromise = null;
      throw err;
    });
  }
  return faceApiPromise;
}

const NOSE_TIP = 1;
const FACE_SIDE_A = 234;
const FACE_SIDE_B = 454;

function score(categories: { categoryName: string; score: number }[] | undefined, names: string[]): number {
  if (!categories) return 0;
  const hits = categories.filter(c => names.includes(c.categoryName));
  return hits.length ? hits.reduce((sum, c) => sum + c.score, 0) / hits.length : 0;
}

/**
 * Runs the landmarker on one video frame and reduces it to the numbers liveness
 * needs. The face box is converted to the visible 3:4 crop. Throws if the
 * detector fails; the caller decides how many bad frames to tolerate.
 */
export function readFrame(landmarker: FaceLandmarker, video: HTMLVideoElement, timestampMs: number): FrameMetrics {
  const result = landmarker.detectForVideo(video, timestampMs);
  const faces = result.faceLandmarks.length;
  if (faces === 0) {
    return { faces: 0, yaw: 0.5, blink: 0, smile: 0, box: { x: 0, y: 0, width: 0, height: 0 } };
  }
  const points = result.faceLandmarks[0];
  let minX = 1, minY = 1, maxX = 0, maxY = 0;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const left = Math.min(points[FACE_SIDE_A].x, points[FACE_SIDE_B].x);
  const right = Math.max(points[FACE_SIDE_A].x, points[FACE_SIDE_B].x);
  const yaw = right - left > 0.001 ? (points[NOSE_TIP].x - left) / (right - left) : 0.5;
  const categories = result.faceBlendshapes?.[0]?.categories;
  return {
    faces,
    yaw,
    blink: score(categories, ['eyeBlinkLeft', 'eyeBlinkRight']),
    smile: score(categories, ['mouthSmileLeft', 'mouthSmileRight']),
    box: toVisibleCrop({ x: minX, y: minY, width: maxX - minX, height: maxY - minY }, video.videoWidth, video.videoHeight),
  };
}

/** Largest face's 128-d descriptor, or null when no face is found. */
export async function computeDescriptor(input: HTMLImageElement | HTMLCanvasElement): Promise<number[] | null> {
  const faceapi = await loadFaceApi();
  for (const scoreThreshold of [0.5, 0.3]) {
    const found = await faceapi
      .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold }))
      .withFaceLandmarks()
      .withFaceDescriptors();
    if (found.length) {
      const largest = found.reduce((a, b) => (b.detection.box.area > a.detection.box.area ? b : a));
      return Array.from(largest.descriptor);
    }
  }
  return null;
}

/** Loads a remote photo without tainting the canvas (fetch -> blob -> image). */
export async function loadImage(url: string): Promise<HTMLImageElement> {
  const response = await fetch(url, { mode: 'cors', cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load your main photo (${response.status}).`);
  const objectUrl = URL.createObjectURL(await response.blob());
  try {
    const img = new Image();
    img.src = objectUrl;
    await img.decode();
    return img;
  } finally {
    // decode() has finished, so the pixels are in memory already
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}

/** Grabs the current video frame (unmirrored) as a canvas, capped at maxSide pixels. */
export function grabFrame(video: HTMLVideoElement, maxSide = 720): HTMLCanvasElement {
  const w = video.videoWidth || 640;
  const h = video.videoHeight || 480;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.88): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Could not encode the capture.'))), 'image/jpeg', quality);
  });
}
