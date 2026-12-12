/**
 * Checks and compresses one photo in the browser before upload.
 * Never uploads the original file: the result is always a re-encoded WebP or
 * JPEG under the bucket's 10MB limit.
 */

export const MAX_INPUT_BYTES = 12 * 1024 * 1024; // before compression
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // profile-photos bucket limit
const MAX_WIDTH = 1080;
const MAX_HEIGHT = 1440;

export const HEIC_MESSAGE =
  'This iPhone photo format isn’t supported here. Choose a JPEG, or on iPhone set Camera > Formats > Most Compatible.';

/** A photo that can't be used. `retryable` is false when retrying can't help. */
export class PhotoFileError extends Error {
  constructor(
    message: string,
    public readonly retryable = false
  ) {
    super(message);
    this.name = 'PhotoFileError';
  }
}

export interface PreparedPhoto {
  blob: Blob;
  contentType: 'image/webp' | 'image/jpeg';
  extension: 'webp' | 'jpg';
}

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
/** For the file input's accept attribute. HEIC is offered so we can try to decode it. */
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

export function isHeic(file: Pick<File, 'name' | 'type'>): boolean {
  return /^image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

/** Type and size checks for one file. Throws PhotoFileError naming the file. */
export function checkPhotoFile(file: Pick<File, 'name' | 'type' | 'size'>): void {
  const name = file.name || 'This photo';
  if (!ACCEPTED.includes(file.type) && !isHeic(file)) {
    throw new PhotoFileError(`${name}: choose a JPEG, PNG or WebP photo.`);
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new PhotoFileError(`${name} is over 12MB. Choose a smaller photo.`);
  }
  if (file.size === 0) {
    throw new PhotoFileError(`${name} is empty. Choose another photo.`);
  }
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode failed'));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  checkPhotoFile(file);
  const name = file.name || 'This photo';

  let img: HTMLImageElement;
  try {
    img = await loadImage(file); // Safari decodes HEIC; most other browsers can't
  } catch {
    throw new PhotoFileError(isHeic(file) ? `${name}: ${HEIC_MESSAGE}` : `${name} couldn’t be read. Choose another photo.`);
  }

  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth, MAX_HEIGHT / img.naturalHeight);
  let width = Math.max(1, Math.round(img.naturalWidth * scale));
  let height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');

  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new PhotoFileError(`${name} couldn’t be processed on this device. Please try again.`, true);
      ctx.drawImage(img, 0, 0, width, height);

      const quality = [0.82, 0.72, 0.6, 0.5][attempt];
      // Some browsers silently return PNG when they can't make WebP: check the type.
      const webp = await toBlob(canvas, 'image/webp', quality);
      if (webp && webp.type === 'image/webp' && webp.size <= MAX_UPLOAD_BYTES) {
        return { blob: webp, contentType: 'image/webp', extension: 'webp' };
      }
      const jpeg = await toBlob(canvas, 'image/jpeg', quality + 0.05);
      if (jpeg && jpeg.type === 'image/jpeg' && jpeg.size <= MAX_UPLOAD_BYTES) {
        return { blob: jpeg, contentType: 'image/jpeg', extension: 'jpg' };
      }
      width = Math.max(1, Math.round(width * 0.75));
      height = Math.max(1, Math.round(height * 0.75));
    }
    throw new PhotoFileError(`${name} couldn’t be made small enough to upload. Choose another photo.`);
  } finally {
    // Free the bitmap memory straight away (matters on phones).
    canvas.width = 0;
    canvas.height = 0;
  }
}
