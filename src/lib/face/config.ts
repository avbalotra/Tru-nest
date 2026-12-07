/**
 * Face verification settings shared by the browser-side scan.
 *
 * MATCH THRESHOLD: 0.50 (Euclidean distance between 128-d face-api.js descriptors)
 *   face-api.js's FaceRecognitionNet is a ResNet-34 trained like dlib's model;
 *   its usual "same person" cut-off is 0.60. That number is tuned for finding
 *   people in photo collections. Here we do 1:1 verification where a false accept
 *   lets an impostor in, while a false reject only costs a retry (and after three,
 *   a human review). So we tighten it to 0.50: genuine selfie-vs-profile-photo
 *   pairs in normal light usually land around 0.30-0.45, different people mostly
 *   above 0.60.
 *
 *   The server (submit_face_verification in
 *   supabase/migrations/20261204000000_face_verification.sql) holds the real
 *   threshold and makes the decision; this copy is only for display.
 */
export const FACE_MATCH_THRESHOLD = 0.5;

export const MAX_FACE_ATTEMPTS = 3;

/** Captures are deleted this many days after a decision. Shown in the modal. */
export const CAPTURE_RETENTION_DAYS = 30;

// Pinned model sources. Swap for self-hosted copies (e.g. /models/...) if you
// don't want a third-party CDN in the path.
export const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
export const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
export const FACE_API_MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model';

/** Liveness actions the server can ask for. Keep in sync with start_face_verification(). */
export type LivenessAction = 'blink' | 'turn_left' | 'turn_right' | 'smile';

export const ACTION_PROMPTS: Record<LivenessAction, { title: string; hint: string; chip: string }> = {
  blink: { chip: 'Blink', title: 'Blink slowly', hint: 'Close both eyes for a moment, then open them.' },
  turn_left: { chip: 'Turn left', title: 'Turn your head to your left', hint: 'Slowly, then come back to the centre.' },
  turn_right: { chip: 'Turn right', title: 'Turn your head to your right', hint: 'Slowly, then come back to the centre.' },
  smile: { chip: 'Smile', title: 'Give us a big smile', hint: 'Then relax your face again.' },
};

/** Seconds a single action may take before the attempt counts as failed. */
export const ACTION_TIMEOUT_SECONDS = 20;
