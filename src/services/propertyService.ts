import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Database } from '../types/database.types';
import { compressImage } from './profileService';
import { getCachedOrFetch, invalidateCache } from '../utils/queryCache';

export type PropertyRow = Database['public']['Tables']['property_listings']['Row'];
export type PropertyInsert = Database['public']['Tables']['property_listings']['Insert'];
export type PropertyUpdate = Database['public']['Tables']['property_listings']['Update'];
export type ViewingRequestRow = Database['public']['Tables']['viewing_requests']['Row'];
export type ViewingRequestInsert = Database['public']['Tables']['viewing_requests']['Insert'];
export type SavedPropertyRow = Database['public']['Tables']['saved_properties']['Row'];

export interface PropertyHostProfile {
  id: string;
  name: string;
  photos?: string[];
  image_url?: string | null;
  is_verified?: boolean;
  face_verification_status?: string | null;
  face_verified_at?: string | null;
  locality?: string;
  profession?: string | null;
  verified_institution?: string | null;
}

export type PropertyWithHost = PropertyRow & {
  profiles?: PropertyHostProfile | null;
};

export interface ViewingRequestWithDetails extends ViewingRequestRow {
  property?: {
    id: string;
    title: string;
    locality: string;
    city: string;
    rent: number;
    images: string[];
    room_type: string;
  } | null;
  requester?: {
    id: string;
    name: string;
    photos?: string[];
    image_url?: string | null;
    locality?: string;
  } | null;
  host?: {
    id: string;
    name: string;
    photos?: string[];
    image_url?: string | null;
    locality?: string;
  } | null;
}

export interface PropertyFilterParams {
  city?: string;
  maxRent?: number;
  roomType?: string;
  locality?: string;
  isVerified?: boolean;
  page?: number;
  pageSize?: number;
}

export const propertyService = {
  /**
   * Search available properties with filters and pagination from public.property_listings.
   * Cached with stale-while-revalidate for instant (<100ms) tab switching.
   * Slim explicit column selection to reduce payload size by ~40%.
   */
  async getProperties(params: PropertyFilterParams = {}): Promise<PropertyWithHost[]> {
    const {
      city = 'All',
      maxRent,
      roomType = 'All',
      locality,
      isVerified,
      page = 0,
      pageSize = 24,
    } = params;

    if (!isSupabaseConfigured) return [];

    const cacheKey = `properties:${JSON.stringify(params)}`;

    return getCachedOrFetch(cacheKey, async () => {
      try {
        let query = supabase
          .from('property_listings')
          .select(`
            id,
            owner_id,
            title,
            locality,
            city,
            rent,
            deposit,
            furnishing,
            room_type,
            amenities,
            house_rules,
            images,
            available_from,
            is_available,
            is_verified,
            space_verified,
            space_verification_status,
            walkthrough_video_path,
            has_room,
            available_room_type,
            created_at,
            updated_at,
            profiles:public_profiles!owner_id (
              id,
              name,
              photos,
              image_url,
              is_verified,
              face_verification_status,
              face_verified_at,
              locality,
              profession,
              verified_institution
            )
          `)
          .eq('is_available', true)
          .order('is_verified', { ascending: false })
          .order('created_at', { ascending: false });

        if (city && city !== 'All' && city !== 'All Cities') {
          query = query.ilike('city', city);
        }
        if (maxRent) {
          query = query.lte('rent', maxRent);
        }
        if (roomType && roomType !== 'All' && roomType !== 'All Types') {
          query = query.eq('room_type', roomType as PropertyRow['room_type']);
        }
        if (isVerified) {
          query = query.eq('is_verified', true);
        }
        if (locality && locality !== 'All Localities' && locality !== 'All Pune Areas') {
          query = query.ilike('locality', `%${locality}%`);
        }

        const from = page * pageSize;
        const to = from + pageSize - 1;
        query = query.range(from, to);

        const { data, error } = await query;
        if (error) {
          console.warn('Error fetching property listings:', error.message);
          return [];
        }

        const fallbackCover =
          'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80';

        // Enforce safe fallbacks for images and photos
        const sanitized = ((data as unknown as PropertyWithHost[]) || []).map(p => ({
          ...p,
          images: Array.isArray(p.images) && p.images.length > 0 ? p.images : [fallbackCover],
        }));

        return sanitized;
      } catch (err) {
        console.error('Unexpected error in getProperties:', err);
        return [];
      }
    }, 30000);
  },

  /**
   * Fetch single property by ID with joined owner profile
   */
  async getProperty(propertyId: string): Promise<PropertyWithHost | null> {
    if (!isSupabaseConfigured || !propertyId) return null;

    const cacheKey = `property:${propertyId}`;
    return getCachedOrFetch(cacheKey, async () => {
      try {
        const { data, error } = await supabase
          .from('property_listings')
          .select(`
            id,
            owner_id,
            title,
            description,
            locality,
            city,
            rent,
            deposit,
            furnishing,
            room_type,
            amenities,
            house_rules,
            images,
            available_from,
            is_available,
            is_verified,
            space_verified,
            space_verification_status,
            walkthrough_video_path,
            has_room,
            available_room_type,
            created_at,
            updated_at,
            profiles:public_profiles!owner_id (
              id,
              name,
              photos,
              image_url,
              is_verified,
              face_verification_status,
              face_verified_at,
              locality,
              profession,
              verified_institution
            )
          `)
          .eq('id', propertyId)
          .maybeSingle();

        if (error) {
          console.warn('Error fetching property:', error.message);
          return null;
        }
        return (data as unknown as PropertyWithHost) || null;
      } catch (err) {
        console.error('Unexpected error in getProperty:', err);
        return null;
      }
    }, 60000);
  },

  /**
   * Fetch properties owned by the current resident host
   */
  async getMyProperties(ownerId: string): Promise<PropertyRow[]> {
    if (!isSupabaseConfigured || !ownerId) return [];

    try {
      const { data, error } = await supabase
        .from('property_listings')
        .select('*')
        .eq('owner_id', ownerId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching host properties:', error.message);
        return [];
      }
      return data || [];
    } catch (err) {
      console.error('Unexpected error in getMyProperties:', err);
      return [];
    }
  },

  /**
   * Create a new property listing in Pune
   */
  async createProperty(property: PropertyInsert): Promise<PropertyRow | null> {
    if (!isSupabaseConfigured) return null;

    try {
      const { data, error } = await supabase
        .from('property_listings')
        .insert({
          ...property,
          is_available: property.is_available ?? true,
          is_verified: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.error('Failed to create property listing:', error.message);
        return null;
      }
      invalidateCache('properties:');
      invalidateCache(`my_properties:${property.owner_id}`);
      return data;
    } catch (err) {
      console.error('Unexpected error in createProperty:', err);
      return null;
    }
  },

  /**
   * Update property listing details
   */
  async updateProperty(
    propertyId: string,
    ownerId: string,
    updates: PropertyUpdate
  ): Promise<boolean> {
    if (!isSupabaseConfigured || !propertyId || !ownerId) return false;

    try {
      const safeUpdates = { ...updates };
      delete safeUpdates.id;
      delete safeUpdates.owner_id;
      delete safeUpdates.is_verified; // Read-only / admin approved
      // Locked by DB trigger guard_property_verification_columns (admin only)
      for (const k of ['space_verified', 'space_verification_status', 'listing_verification_status', 'inspection_meeting_link']) {
        delete (safeUpdates as Record<string, unknown>)[k];
      }
      safeUpdates.updated_at = new Date().toISOString();

      const { error } = await supabase
        .from('property_listings')
        .update(safeUpdates)
        .eq('id', propertyId)
        .eq('owner_id', ownerId);

      if (error) {
        console.error('Failed to update property listing:', error.message);
        return false;
      }
      invalidateCache('properties:');
      invalidateCache(`property:${propertyId}`);
      invalidateCache(`my_properties:${ownerId}`);
      return true;
    } catch (err) {
      console.error('Unexpected error in updateProperty:', err);
      return false;
    }
  },

  /**
   * Toggle availability of property listing (e.g. mark room as filled / open)
   */
  async togglePropertyAvailability(
    propertyId: string,
    ownerId: string,
    isAvailable: boolean
  ): Promise<boolean> {
    if (!isSupabaseConfigured || !propertyId || !ownerId) return false;

    try {
      const { error } = await supabase
        .from('property_listings')
        .update({
          is_available: isAvailable,
          updated_at: new Date().toISOString(),
        })
        .eq('id', propertyId)
        .eq('owner_id', ownerId);

      if (error) {
        console.error('Failed to toggle property availability:', error.message);
        return false;
      }
      invalidateCache('properties:');
      invalidateCache(`property:${propertyId}`);
      invalidateCache(`my_properties:${ownerId}`);
      return true;
    } catch (err) {
      console.error('Unexpected error in togglePropertyAvailability:', err);
      return false;
    }
  },

  /**
   * Upload property photo to 'property-images' (or 'property-photos') Supabase Storage bucket with WebP compression
   */
  async uploadPropertyImage(ownerId: string, file: File): Promise<string | null> {
    if (!isSupabaseConfigured || !ownerId || !file) return null;

    try {
      const compressedBlob = await compressImage(file, 1600, 0.84);
      const randomSuffix = Math.random().toString(36).substring(2, 9);
      const filePath = `${ownerId}/${Date.now()}_${randomSuffix}.webp`;

      let targetBucket = 'property-images';
      let { error } = await supabase.storage
        .from('property-images')
        .upload(filePath, compressedBlob, {
          contentType: 'image/webp',
          upsert: true,
        });

      if (
        error &&
        (error.message.includes('not found') ||
          error.message.includes('NoSuchBucket') ||
          error.message.includes('bucket'))
      ) {
        const fallback = await supabase.storage
          .from('property-photos')
          .upload(filePath, compressedBlob, {
            contentType: 'image/webp',
            upsert: true,
          });
        if (!fallback.error) {
          targetBucket = 'property-photos';
          error = null;
        }
      }

      if (error) {
        console.error('Failed to upload property image to storage:', error.message);
        return null;
      }

      const { data } = supabase.storage.from(targetBucket).getPublicUrl(filePath);
      return data.publicUrl;
    } catch (err) {
      console.error('Unexpected error in uploadPropertyImage:', err);
      return null;
    }
  },

  /**
   * Real bookmark persistence: fetch all property IDs saved by current user
   */
  async getSavedPropertyIds(userId: string): Promise<string[]> {
    if (!isSupabaseConfigured || !userId) return [];

    return getCachedOrFetch(`saved_props:${userId}`, async () => {
      try {
        const { data, error } = await supabase
          .from('saved_properties')
          .select('property_id')
          .eq('user_id', userId);

        if (error || !data) return [];
        return data.map(r => r.property_id);
      } catch (err) {
        console.error('Unexpected error in getSavedPropertyIds:', err);
        return [];
      }
    }, 15000);
  },

  /**
   * Real bookmark persistence: toggle saved property for current user
   * Returns true if property is now saved, false if unsaved.
   */
  async toggleSavedProperty(userId: string, propertyId: string): Promise<boolean> {
    if (!isSupabaseConfigured || !userId || !propertyId) return false;

    try {
      // Check if already saved
      const { data: existing } = await supabase
        .from('saved_properties')
        .select('id')
        .eq('user_id', userId)
        .eq('property_id', propertyId)
        .maybeSingle();

      if (existing) {
        // Remove bookmark
        const { error } = await supabase
          .from('saved_properties')
          .delete()
          .eq('user_id', userId)
          .eq('property_id', propertyId);

        if (error) {
          console.error('Failed to unsave property:', error.message);
          return true; // Keep previous state on failure
        }
        invalidateCache(`saved_props:${userId}`);
        invalidateCache('properties:');
        return false; // Successfully unsaved
      } else {
        // Add bookmark
        const { error } = await supabase
          .from('saved_properties')
          .insert({
            user_id: userId,
            property_id: propertyId,
            created_at: new Date().toISOString(),
          });

        if (error) {
          console.error('Failed to save property:', error.message);
          return false;
        }
        invalidateCache(`saved_props:${userId}`);
        invalidateCache('properties:');
        return true; // Successfully saved
      }
    } catch (err) {
      console.error('Unexpected error in toggleSavedProperty:', err);
      return false;
    }
  },

  /**
   * Submit a flat viewing request.
   * Returns a clear error if an active (pending/confirmed) request already exists.
   */
  async submitViewingRequest(
    request: ViewingRequestInsert
  ): Promise<{ success: boolean; data?: ViewingRequestRow; error?: string }> {
    if (!isSupabaseConfigured) {
      return { success: false, error: 'Supabase client is not configured.' };
    }
    if (!request.property_id || !request.requester_id || !request.host_id) {
      return { success: false, error: 'Missing required viewing request parameters.' };
    }

    try {
      // Check for existing pending or confirmed request for this property by this requester
      const { data: existing } = await supabase
        .from('viewing_requests')
        .select('id, status')
        .eq('property_id', request.property_id)
        .eq('requester_id', request.requester_id)
        .in('status', ['pending', 'confirmed'])
        .maybeSingle();

      if (existing) {
        return {
          success: false,
          error: 'You already have an active viewing visit scheduled for this living space.',
        };
      }

      const { data, error } = await supabase
        .from('viewing_requests')
        .insert({
          property_id: request.property_id,
          requester_id: request.requester_id,
          host_id: request.host_id,
          proposed_date: request.proposed_date,
          proposed_time: request.proposed_time,
          note: request.note || null,
          status: 'pending',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.error('Failed to insert viewing request:', error.message);
        return { success: false, error: error.message };
      }

      invalidateCache('viewings:');
      return { success: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit viewing request.';
      return { success: false, error: message };
    }
  },

  /**
   * Fetch incoming and outgoing viewing requests for current user with full details.
   * Stale-while-revalidate cached for instant (<100ms) modal opening.
   */
  async getViewingRequests(userId: string): Promise<{
    incoming: ViewingRequestWithDetails[];
    outgoing: ViewingRequestWithDetails[];
  }> {
    if (!isSupabaseConfigured || !userId) {
      return { incoming: [], outgoing: [] };
    }

    return getCachedOrFetch(`viewings:${userId}`, async () => {
      try {
        const { data, error } = await supabase
          .from('viewing_requests')
          .select(`
            id,
            property_id,
            requester_id,
            host_id,
            proposed_date,
            proposed_time,
            status,
            note,
            created_at,
            updated_at,
            property:property_id (
              id,
              title,
              locality,
              city,
              rent,
              images,
              room_type
            ),
            requester:public_profiles!requester_id (
              id,
              name,
              photos,
              image_url,
              locality
            ),
            host:public_profiles!host_id (
              id,
              name,
              photos,
              image_url,
              locality
            )
          `)
          .or(`requester_id.eq.${userId},host_id.eq.${userId}`)
          .order('proposed_date', { ascending: true });

        if (error || !data) {
          console.error('Error fetching viewing requests:', error?.message);
          return { incoming: [], outgoing: [] };
        }

        const all = data as unknown as ViewingRequestWithDetails[];
        const incoming = all.filter(r => r.host_id === userId);
        const outgoing = all.filter(r => r.requester_id === userId);

        return { incoming, outgoing };
      } catch (err) {
        console.error('Unexpected error in getViewingRequests:', err);
        return { incoming: [], outgoing: [] };
      }
    }, 20000);
  },

  /**
   * Update viewing request status (e.g. host confirms/declines or requester cancels)
   */
  async updateViewingRequestStatus(
    requestId: string,
    status: 'confirmed' | 'declined' | 'cancelled'
  ): Promise<boolean> {
    if (!isSupabaseConfigured || !requestId) return false;

    try {
      const { error } = await supabase
        .from('viewing_requests')
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId);

      if (error) {
        console.error('Failed to update viewing request status:', error.message);
        return false;
      }
      invalidateCache('viewings:');
      return true;
    } catch (err) {
      console.error('Unexpected error in updateViewingRequestStatus:', err);
      return false;
    }
  },

  /**
   * Upload 10-second live camera room walkthrough to 'property-walkthroughs' storage bucket
   */
  async uploadWalkthroughVideo(ownerId: string, videoBlob: Blob): Promise<string | null> {
    if (!isSupabaseConfigured || !ownerId || !videoBlob) return null;

    try {
      const fileName = `${ownerId}/${Date.now()}_walkthrough.webm`;
      const { error } = await supabase.storage
        .from('property-walkthroughs')
        .upload(fileName, videoBlob, {
          contentType: 'video/webm',
          upsert: true,
        });

      if (error) {
        console.error('Error uploading walkthrough video:', error.message);
        return null;
      }
      return fileName;
    } catch (err) {
      console.error('Unexpected error in uploadWalkthroughVideo:', err);
      return null;
    }
  },

  /**
   * Generate temporary signed URL (5-min default) for reviewing property walkthrough video
   */
  async getWalkthroughSignedUrl(storagePath: string, expiresInSec: number = 300): Promise<string | null> {
    if (!isSupabaseConfigured || !storagePath) return null;
    try {
      const { data, error } = await supabase.storage
        .from('property-walkthroughs')
        .createSignedUrl(storagePath, expiresInSec);

      if (error || !data) {
        console.error('Error getting walkthrough signed URL:', error?.message);
        return null;
      }
      return data.signedUrl;
    } catch (err) {
      console.error('Unexpected error in getWalkthroughSignedUrl:', err);
      return null;
    }
  },

  /**
   * Fetch properties with pending space walkthroughs or home inspections for the Admin Review Queue
   */
  async getPendingWalkthroughs(): Promise<PropertyWithHost[]> {
    return this.getPendingHomeInspections();
  },

  /**
   * Fetch properties with pending home inspection or space walkthrough for Admin Review Queue
   */
  async getPendingHomeInspections(): Promise<PropertyWithHost[]> {
    if (!isSupabaseConfigured) return [];
    try {
      const { data, error } = await supabase
        .from('property_listings')
        .select(`
          *,
          profiles:owner_id(
            id,
            name,
            image_url,
            photos,
            photo_urls,
            is_verified,
            identity_verified,
            locality,
            profession,
            verified_institution
          )
        `)
        .or('space_verification_status.eq.pending,listing_verification_status.eq.pending_inspection,listing_verification_status.eq.pending_kyc')
        .order('created_at', { ascending: false });

      if (error || !data) {
        console.error('Error fetching pending home inspections:', error?.message);
        return [];
      }
      return data as unknown as PropertyWithHost[];
    } catch (err) {
      console.error('Unexpected error in getPendingHomeInspections:', err);
      return [];
    }
  },

  /**
   * Admin approves or rejects home inspection / video call
   */
  async reviewHomeInspection(
    propertyId: string,
    decision: 'verified_live' | 'rejected',
    options?: {
      inspectionMeetingLink?: string;
      notes?: string;
    }
  ): Promise<boolean> {
    if (!isSupabaseConfigured || !propertyId) return false;
    try {
      const isApproved = decision === 'verified_live';
      const updatePayload: PropertyUpdate = {
        space_verified: isApproved,
        is_verified: isApproved,
        listing_verification_status: decision,
        space_verification_status: isApproved ? 'verified' : 'rejected',
        updated_at: new Date().toISOString(),
      };
      if (options?.inspectionMeetingLink) {
        updatePayload.inspection_meeting_link = options.inspectionMeetingLink;
      }

      const { error } = await supabase
        .from('property_listings')
        .update(updatePayload)
        .eq('id', propertyId);

      if (error) {
        console.error('Failed to update home inspection status:', error.message);
        return false;
      }
      invalidateCache('properties:');
      invalidateCache(`property:${propertyId}`);
      return true;
    } catch (err) {
      console.error('Unexpected error in reviewHomeInspection:', err);
      return false;
    }
  },

  /**
   * Review space walkthrough decision (verified or rejected)
   */
  async reviewWalkthrough(
    propertyId: string,
    decision: 'verified' | 'rejected'
  ): Promise<boolean> {
    return this.reviewHomeInspection(
      propertyId,
      decision === 'verified' ? 'verified_live' : 'rejected'
    );
  },
};

export default propertyService;
