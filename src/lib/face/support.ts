/**
 * Cheap browser checks that run before the camera is opened, so they live
 * outside engine.ts (which pulls in the heavy model libraries).
 */

/**
 * MediaPipe's FaceLandmarker needs WebGL2. Without it (e.g. Chrome with
 * "Use graphics acceleration when available" switched off) the landmarker is
 * created without an error, but every detectForVideo() call then throws
 * "Cannot read properties of undefined (reading 'activeTexture')", on the
 * GPU and the CPU delegate alike.
 */
export function hasWebGL2(doc: Pick<Document, 'createElement'> | undefined = typeof document === 'undefined' ? undefined : document): boolean {
  if (!doc) return false;
  try {
    const canvas = doc.createElement('canvas');
    const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return false;
    // Free the context straight away; browsers cap how many can be alive.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** The detector could not run in this browser. Never counts as a failed attempt. */
export class FaceDetectorError extends Error {
  constructor(
    public kind: 'graphics' | 'crashed' | 'stalled',
    message: string,
  ) {
    super(message);
    this.name = 'FaceDetectorError';
  }
}
