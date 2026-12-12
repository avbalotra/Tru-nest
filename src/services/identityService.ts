import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { preparePhoto, PhotoFileError } from '../lib/photos/preparePhoto';
import { PHOTO_BUCKET, normalizePhotos } from '../lib/photos/slots';
import type { PhotoService } from '../lib/photos/uploadQueue';

// Profile photo helpers. (The ID-document KYC that used to live here
// was replaced by face verification: see faceVerificationService.ts.)
//
// Uploading and saving are separate on purpose: uploadPhotoFile only stores a
// file and returns its URL, and updatePhotoUrls writes all 6 slots at once.
// (The old per-photo upload read the array, changed one slot and wrote it
// back, so parallel uploads overwrote each other.)

/** Unique file name inside the person's own folder (storage RLS allows only that folder). */
function newPhotoPath(userId: string, extension: string): string {
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${userId}/${id}.${extension}`;
}

export const identityService = {
  /**
   * Checks, compresses (WebP, or JPEG where WebP isn't available) and uploads
   * one photo under a new unique name. Returns its public URL. Never touches
   * the profile row. Throws an Error with a message for the person.
   */
  async uploadPhotoFile(userId: string, file: File): Promise<string> {
    if (!isSupabaseConfigured || !userId) {
      throw new PhotoFileError('Photo uploads aren’t available right now.', true);
    }
    const prepared = await preparePhoto(file);
    const path = newPhotoPath(userId, prepared.extension);
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, prepared.blob, {
      contentType: prepared.contentType,
      cacheControl: '31536000', // the name never changes, so it can be cached for good
      upsert: false,
    });
    if (error) {
      console.error('Error uploading profile photo:', error.message);
      throw new PhotoFileError(`${file.name || 'This photo'} didn’t upload. Check your connection and try again.`, true);
    }
    return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  },

  /** Writes all 6 slots (and image_url = slot 1) in one update. False if it didn't save. */
  async updatePhotoUrls(userId: string, photoUrls: string[]): Promise<boolean> {
    if (!isSupabaseConfigured || !userId) return false;
    try {
      const normalized = normalizePhotos(photoUrls);
      const { data, error } = await supabase
        .from('profiles')
        .update({
          photo_urls: normalized,
          photos: normalized,
          image_url: normalized[0] || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select('id');
      if (error) {
        console.error('Error saving photos:', error.message);
        return false;
      }
      // RLS hides rows it won't update instead of failing: nothing back = not saved.
      return Boolean(data && data.length);
    } catch (err) {
      console.error('Error saving photos:', err);
      return false;
    }
  },

  /** Best effort: deletes files from the person's own folder. Callers pass only unused paths. */
  async removePhotoFiles(userId: string, paths: string[]): Promise<void> {
    const own = paths.filter(p => p.startsWith(`${userId}/`));
    if (!isSupabaseConfigured || !own.length) return;
    const { error } = await supabase.storage.from(PHOTO_BUCKET).remove(own);
    if (error) console.warn('Could not delete old photo files:', error.message);
  },

  /** The PhotoService the gallery's upload queue uses. */
  photoService(userId: string): PhotoService {
    return {
      upload: file => this.uploadPhotoFile(userId, file),
      save: photos => this.updatePhotoUrls(userId, photos),
      removeFiles: paths => this.removePhotoFiles(userId, paths),
    };
  },
};
