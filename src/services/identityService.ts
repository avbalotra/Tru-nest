import { supabase, isSupabaseConfigured } from '../lib/supabase';

// Profile photo helpers. (The ID-document KYC that used to live here
// was replaced by face verification: see faceVerificationService.ts.)

/**
 * Compresses an image file client-side to WebP format with capped dimension and quality.
 */
export async function compressImageToWebP(
  fileOrBlob: File | Blob,
  maxWidth = 1080,
  quality = 0.82
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image for compression'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              // Fallback to original blob if canvas export fails
              resolve(fileOrBlob);
            }
          },
          'image/webp',
          quality
        );
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(fileOrBlob);
  });
}

export const identityService = {
  /**
   * Compresses an image client-side to WebP and uploads it to 'profile-photos' bucket.
   */
  async uploadProfilePhoto(userId: string, file: File, slotIndex: number): Promise<string | null> {
    if (!isSupabaseConfigured || !userId || !file) return null;

    try {
      // 1. Client-side WebP compression
      const compressedBlob = await compressImageToWebP(file, 1080, 0.82);
      const filePath = `${userId}/photo_${slotIndex}.webp`;

      // 2. Upload to profile-photos bucket
      const { error: uploadError } = await supabase.storage
        .from('profile-photos')
        .upload(filePath, compressedBlob, {
          contentType: 'image/webp',
          upsert: true,
        });

      if (uploadError) {
        console.error('Error uploading profile photo to storage:', uploadError);
        return null;
      }

      // 3. Obtain public URL
      const { data: { publicUrl } } = supabase.storage
        .from('profile-photos')
        .getPublicUrl(filePath);

      const urlWithCacheBust = `${publicUrl}?v=${Date.now()}`;

      // 4. Update photo_urls array on profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('photo_urls, photos')
        .eq('id', userId)
        .single();

      const existingUrls: string[] = (profile as any)?.photo_urls || profile?.photos || [];
      const updatedUrls = Array.from({ length: 6 }, (_, i) => existingUrls[i] || '');
      updatedUrls[slotIndex - 1] = urlWithCacheBust;

      const cleanedUrls = updatedUrls.map(u => u.trim());

      await supabase
        .from('profiles')
        .update({
          photo_urls: cleanedUrls,
          photos: cleanedUrls,
          image_url: cleanedUrls[0] || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      return urlWithCacheBust;
    } catch (err) {
      console.error('Unexpected error uploading profile photo:', err);
      return null;
    }
  },

  /**
   * Updates the user's 6-photo array in public.profiles.
   */
  async updatePhotoUrls(userId: string, photoUrls: string[]): Promise<boolean> {
    if (!isSupabaseConfigured || !userId) return false;

    try {
      const normalized = Array.from({ length: 6 }, (_, i) => photoUrls[i] || '');
      const primaryUrl = normalized[0] || null;

      const { error } = await supabase
        .from('profiles')
        .update({
          photo_urls: normalized,
          photos: normalized,
          image_url: primaryUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      return !error;
    } catch (err) {
      console.error('Error updating photo_urls:', err);
      return false;
    }
  },

  /**
   * Deletes a profile photo slot and removes it from storage and database.
   */
  async deleteProfilePhoto(userId: string, slotIndex: number, currentUrls: string[]): Promise<string[]> {
    if (!isSupabaseConfigured || !userId) return currentUrls;

    try {
      const filePath = `${userId}/photo_${slotIndex}.webp`;
      await supabase.storage.from('profile-photos').remove([filePath]);

      const nextUrls = [...currentUrls];
      nextUrls[slotIndex - 1] = '';

      await this.updatePhotoUrls(userId, nextUrls);
      return nextUrls;
    } catch (err) {
      console.error('Error deleting profile photo:', err);
      return currentUrls;
    }
  },
};
