/**
 * Tru-Nest 8.0 — Supabase PostgreSQL Database Type Definitions
 * Complete schema definition for 13 public tables matching supabase/migrations/20261114000000_nestr_schema.sql
 */

export type FaceVerificationStatus = 'pending' | 'verified' | 'failed' | 'manual_review';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          name: string;
          age: number | null;
          gender: 'male' | 'female' | 'non-binary' | 'prefer_not_to_say' | null;
          profession: string | null;
          company: string | null;
          city: string;
          locality: string;
          budget: number;
          move_in_date: string | null;
          about: string | null;
          image_url: string | null;
          is_verified: boolean;
          verification_submitted: boolean;
          verification_status?: 'not_verified' | 'pending' | 'under_review' | 'verified' | 'rejected' | 'resubmission_required';
          is_admin?: boolean;
          has_room?: boolean | null;
          role_mode?: 'host' | 'seeker' | null;
          preferred_gender?: 'male' | 'female' | 'any' | null;
          three_words?: string[] | null;
          match_preferences?: Json | null;
          verified_institution?: string | null;
          institution_verified_at?: string | null;
          phone: string | null;
          date_of_birth: string | null;
          interests: string[];
          photos?: string[];
          photo_urls?: string[];
          identity_verified?: boolean;
          identity_verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          selfie_path?: string | null;
          id_proof_path?: string | null;
          /** NULL = never tried. Only the face-verification RPCs can change it. */
          face_verification_status?: FaceVerificationStatus | null;
          face_verified_at?: string | null;
          /** FALSE hides last_active_at from everyone else (enforced by public_profiles). */
          show_activity_status?: boolean;
          /** Only on public_profiles rows (from user_activity); NULL when hidden. */
          last_active_at?: string | null;
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          name: string;
          age?: number | null;
          gender?: 'male' | 'female' | 'non-binary' | 'prefer_not_to_say' | null;
          profession?: string | null;
          company?: string | null;
          city: string;
          locality: string;
          budget: number;
          move_in_date?: string | null;
          about?: string | null;
          image_url?: string | null;
          is_verified?: boolean;
          verification_submitted?: boolean;
          verification_status?: 'not_verified' | 'pending' | 'under_review' | 'verified' | 'rejected' | 'resubmission_required';
          is_admin?: boolean;
          has_room?: boolean | null;
          role_mode?: 'host' | 'seeker' | null;
          preferred_gender?: 'male' | 'female' | 'any' | null;
          three_words?: string[] | null;
          match_preferences?: Json | null;
          verified_institution?: string | null;
          institution_verified_at?: string | null;
          phone?: string | null;
          date_of_birth?: string | null;
          interests?: string[];
          photos?: string[];
          photo_urls?: string[];
          identity_verified?: boolean;
          identity_verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          selfie_path?: string | null;
          id_proof_path?: string | null;
          /** NULL = never tried. Only the face-verification RPCs can change it. */
          face_verification_status?: FaceVerificationStatus | null;
          face_verified_at?: string | null;
          show_activity_status?: boolean;
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          name?: string;
          age?: number | null;
          gender?: 'male' | 'female' | 'non-binary' | 'prefer_not_to_say' | null;
          profession?: string | null;
          company?: string | null;
          city?: string;
          locality?: string;
          budget?: number;
          move_in_date?: string | null;
          about?: string | null;
          image_url?: string | null;
          is_verified?: boolean;
          verification_submitted?: boolean;
          verification_status?: 'not_verified' | 'pending' | 'under_review' | 'verified' | 'rejected' | 'resubmission_required';
          is_admin?: boolean;
          has_room?: boolean | null;
          role_mode?: 'host' | 'seeker' | null;
          preferred_gender?: 'male' | 'female' | 'any' | null;
          three_words?: string[] | null;
          match_preferences?: Json | null;
          verified_institution?: string | null;
          institution_verified_at?: string | null;
          phone?: string | null;
          date_of_birth?: string | null;
          interests?: string[];
          photos?: string[];
          photo_urls?: string[];
          identity_verified?: boolean;
          identity_verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          selfie_path?: string | null;
          id_proof_path?: string | null;
          /** NULL = never tried. Only the face-verification RPCs can change it. */
          face_verification_status?: FaceVerificationStatus | null;
          face_verified_at?: string | null;
          show_activity_status?: boolean;
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      lifestyle_preferences: {
        Row: {
          id: string;
          profile_id: string;
          sleep_schedule: 'Early bird' | 'Regular' | 'Night owl';
          cleanliness: 'Neat' | 'Moderate' | 'Relaxed';
          cooking: 'Regular' | 'Occasional' | 'Rarely';
          smoking: boolean;
          drinking: boolean;
          pets: boolean;
          guests: boolean;
          parties: boolean;
          noise_tolerance: 'Quiet' | 'Moderate' | 'Lively';
          food_preference: 'Vegetarian' | 'Non-veg' | 'Vegan' | 'Any';
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          sleep_schedule: 'Early bird' | 'Regular' | 'Night owl';
          cleanliness: 'Neat' | 'Moderate' | 'Relaxed';
          cooking: 'Regular' | 'Occasional' | 'Rarely';
          smoking?: boolean;
          drinking?: boolean;
          pets?: boolean;
          guests?: boolean;
          parties?: boolean;
          noise_tolerance?: 'Quiet' | 'Moderate' | 'Lively';
          food_preference?: 'Vegetarian' | 'Non-veg' | 'Vegan' | 'Any';
          tags?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          profile_id?: string;
          sleep_schedule?: 'Early bird' | 'Regular' | 'Night owl';
          cleanliness?: 'Neat' | 'Moderate' | 'Relaxed';
          cooking?: 'Regular' | 'Occasional' | 'Rarely';
          smoking?: boolean;
          drinking?: boolean;
          pets?: boolean;
          guests?: boolean;
          parties?: boolean;
          noise_tolerance?: 'Quiet' | 'Moderate' | 'Lively';
          food_preference?: 'Vegetarian' | 'Non-veg' | 'Vegan' | 'Any';
          tags?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lifestyle_preferences_profile_id_fkey';
            columns: ['profile_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      matches: {
        Row: {
          id: string;
          user_id: string;
          target_user_id: string;
          status: 'liked' | 'passed' | 'superliked';
          compatibility_score: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          target_user_id: string;
          status: 'liked' | 'passed' | 'superliked';
          compatibility_score?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          target_user_id?: string;
          status?: 'liked' | 'passed' | 'superliked';
          compatibility_score?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      connections: {
        Row: {
          id: string;
          user_a_id: string;
          user_b_id: string;
          status: 'active' | 'unmatched' | 'blocked';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_a_id: string;
          user_b_id: string;
          status?: 'active' | 'unmatched' | 'blocked';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_a_id?: string;
          user_b_id?: string;
          status?: 'active' | 'unmatched' | 'blocked';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          last_message_text: string | null;
          last_message_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          last_message_text?: string | null;
          last_message_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          last_message_text?: string | null;
          last_message_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      conversation_members: {
        Row: {
          id: string;
          conversation_id: string;
          profile_id: string;
          last_read_at: string | null;
          is_archived: boolean;
          is_muted: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          profile_id: string;
          last_read_at?: string | null;
          is_archived?: boolean;
          is_muted?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          profile_id?: string;
          last_read_at?: string | null;
          is_archived?: boolean;
          is_muted?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'conversation_members_conversation_id_fkey';
            columns: ['conversation_id'];
            referencedRelation: 'conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'conversation_members_profile_id_fkey';
            columns: ['profile_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          content: string;
          type: 'text' | 'image' | 'voice' | 'visit_invite';
          attachment_url: string | null;
          voice_duration: string | null;
          metadata: Json;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id: string;
          content: string;
          type?: 'text' | 'image' | 'voice' | 'visit_invite';
          attachment_url?: string | null;
          voice_duration?: string | null;
          metadata?: Json;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          sender_id?: string;
          content?: string;
          type?: 'text' | 'image' | 'voice' | 'visit_invite';
          attachment_url?: string | null;
          voice_duration?: string | null;
          metadata?: Json;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      property_listings: {
        Row: {
          id: string;
          owner_id: string;
          title: string;
          description: string | null;
          locality: string;
          city: string;
          rent: number;
          deposit: number;
          furnishing: 'Furnished' | 'Semi-furnished' | 'Unfurnished';
          room_type: 'Private room' | 'Shared room' | 'Entire flat';
          amenities: string[];
          images: string[];
          is_available: boolean;
          is_verified: boolean;
          space_verified?: boolean;
          space_verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          home_photo_urls?: string[];
          verification_mode?: 'video_call' | 'in_person_visit';
          inspection_slot?: string | null;
          inspection_meeting_link?: string | null;
          listing_verification_status?: 'pending_kyc' | 'pending_inspection' | 'verified_live' | 'rejected';
          walkthrough_video_path?: string | null;
          walkthrough_video_url?: string | null;
          has_room?: boolean;
          available_room_type?: string | null;
          available_from: string | null;
          house_rules: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title: string;
          description?: string | null;
          locality: string;
          city: string;
          rent: number;
          deposit: number;
          furnishing?: 'Furnished' | 'Semi-furnished' | 'Unfurnished';
          room_type?: 'Private room' | 'Shared room' | 'Entire flat';
          amenities?: string[];
          images?: string[];
          is_available?: boolean;
          is_verified?: boolean;
          space_verified?: boolean;
          space_verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          home_photo_urls?: string[];
          verification_mode?: 'video_call' | 'in_person_visit';
          inspection_slot?: string | null;
          inspection_meeting_link?: string | null;
          listing_verification_status?: 'pending_kyc' | 'pending_inspection' | 'verified_live' | 'rejected';
          walkthrough_video_path?: string | null;
          walkthrough_video_url?: string | null;
          has_room?: boolean;
          available_room_type?: string | null;
          available_from?: string | null;
          house_rules?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          title?: string;
          description?: string | null;
          locality?: string;
          city?: string;
          rent?: number;
          deposit?: number;
          furnishing?: 'Furnished' | 'Semi-furnished' | 'Unfurnished';
          room_type?: 'Private room' | 'Shared room' | 'Entire flat';
          amenities?: string[];
          images?: string[];
          is_available?: boolean;
          is_verified?: boolean;
          space_verified?: boolean;
          space_verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          home_photo_urls?: string[];
          verification_mode?: 'video_call' | 'in_person_visit';
          inspection_slot?: string | null;
          inspection_meeting_link?: string | null;
          listing_verification_status?: 'pending_kyc' | 'pending_inspection' | 'verified_live' | 'rejected';
          walkthrough_video_path?: string | null;
          walkthrough_video_url?: string | null;
          has_room?: boolean;
          available_room_type?: string | null;
          available_from?: string | null;
          house_rules?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      viewing_requests: {
        Row: {
          id: string;
          property_id: string | null;
          requester_id: string;
          host_id: string;
          proposed_date: string;
          proposed_time: string;
          note: string | null;
          status: 'pending' | 'confirmed' | 'declined' | 'cancelled';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          property_id?: string | null;
          requester_id: string;
          host_id: string;
          proposed_date: string;
          proposed_time: string;
          note?: string | null;
          status?: 'pending' | 'confirmed' | 'declined' | 'cancelled';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          property_id?: string | null;
          requester_id?: string;
          host_id?: string;
          proposed_date?: string;
          proposed_time?: string;
          note?: string | null;
          status?: 'pending' | 'confirmed' | 'declined' | 'cancelled';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      saved_profiles: {
        Row: {
          id: string;
          user_id: string;
          profile_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          profile_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          profile_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      saved_properties: {
        Row: {
          id: string;
          user_id: string;
          property_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          property_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          property_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          body: string;
          type: 'match' | 'message' | 'viewing' | 'system' | 'like';
          link: string | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          body: string;
          type: 'match' | 'message' | 'viewing' | 'system' | 'like';
          link?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          body?: string;
          type?: 'match' | 'message' | 'viewing' | 'system' | 'like';
          link?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          reporter_id: string;
          reported_user_id: string | null;
          reported_property_id: string | null;
          reason: string;
          details: string | null;
          status: 'pending' | 'investigating' | 'resolved' | 'dismissed';
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_id: string;
          reported_user_id?: string | null;
          reported_property_id?: string | null;
          reason: string;
          details?: string | null;
          status?: 'pending' | 'investigating' | 'resolved' | 'dismissed';
          created_at?: string;
        };
        Update: {
          id?: string;
          reporter_id?: string;
          reported_user_id?: string | null;
          reported_property_id?: string | null;
          reason?: string;
          details?: string | null;
          status?: 'pending' | 'investigating' | 'resolved' | 'dismissed';
          created_at?: string;
        };
        Relationships: [];
      };
      verification_submissions: {
        Row: {
          id: string;
          user_id: string;
          evidence_storage_path: string;
          challenge_phrase: string;
          status: 'pending' | 'under_review' | 'verified' | 'rejected' | 'resubmission_required';
          reviewer_id: string | null;
          reviewer_notes: string | null;
          submitted_at: string;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          evidence_storage_path: string;
          challenge_phrase: string;
          status?: 'pending' | 'under_review' | 'verified' | 'rejected' | 'resubmission_required';
          reviewer_id?: string | null;
          reviewer_notes?: string | null;
          submitted_at?: string;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          evidence_storage_path?: string;
          challenge_phrase?: string;
          status?: 'pending' | 'under_review' | 'verified' | 'rejected' | 'resubmission_required';
          reviewer_id?: string | null;
          reviewer_notes?: string | null;
          submitted_at?: string;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'verification_submissions_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'verification_submissions_reviewer_id_fkey';
            columns: ['reviewer_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      verification_audit_logs: {
        Row: {
          id: string;
          submission_id: string;
          reviewer_id: string;
          target_user_id: string;
          old_status: string;
          new_status: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          submission_id: string;
          reviewer_id: string;
          target_user_id: string;
          old_status: string;
          new_status: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          submission_id?: string;
          reviewer_id?: string;
          target_user_id?: string;
          old_status?: string;
          new_status?: string;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'verification_audit_logs_submission_id_fkey';
            columns: ['submission_id'];
            referencedRelation: 'verification_submissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'verification_audit_logs_reviewer_id_fkey';
            columns: ['reviewer_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'verification_audit_logs_target_user_id_fkey';
            columns: ['target_user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      squads: {
        Row: {
          id: string;
          creator_id: string;
          partner_id: string;
          status: 'pending' | 'active' | 'dissolved';
          target_locality: string | null;
          combined_budget: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          partner_id: string;
          status?: 'pending' | 'active' | 'dissolved';
          target_locality?: string | null;
          combined_budget?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          partner_id?: string;
          status?: 'pending' | 'active' | 'dissolved';
          target_locality?: string | null;
          combined_budget?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'squads_creator_id_fkey';
            columns: ['creator_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'squads_partner_id_fkey';
            columns: ['partner_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      institution_otps: {
        Row: {
          user_id: string;
          institution_label: string;
          organization_label?: string;
          email?: string;
          otp_code?: string;
          otp_hash: string;
          expires_at: string;
          attempts: number;
          created_at: string;
        };
        Insert: {
          user_id: string;
          institution_label: string;
          organization_label?: string;
          email?: string;
          otp_code?: string;
          otp_hash: string;
          expires_at: string;
          attempts?: number;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          institution_label?: string;
          organization_label?: string;
          email?: string;
          otp_code?: string;
          otp_hash?: string;
          expires_at?: string;
          attempts?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      lease_agreements: {
        Row: {
          id: string;
          conversation_id: string;
          proposer_id: string;
          monthly_rent_share: number;
          deposit_share: number;
          utility_split: string;
          guest_policy: string;
          lock_in_months: number;
          move_in_date: string | null;
          status: 'proposed' | 'accepted' | 'declined';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          proposer_id: string;
          monthly_rent_share: number;
          deposit_share: number;
          utility_split?: string;
          guest_policy?: string;
          lock_in_months?: number;
          move_in_date?: string | null;
          status?: 'proposed' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          proposer_id?: string;
          monthly_rent_share?: number;
          deposit_share?: number;
          utility_split?: string;
          guest_policy?: string;
          lock_in_months?: number;
          move_in_date?: string | null;
          status?: 'proposed' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lease_agreements_conversation_id_fkey';
            columns: ['conversation_id'];
            referencedRelation: 'conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lease_agreements_proposer_id_fkey';
            columns: ['proposer_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      deposit_snapshots: {
        Row: {
          id: string;
          squad_id: string;
          uploader_id: string;
          room_area: string;
          photo_url: string;
          condition_note: string | null;
          captured_at: string;
        };
        Insert: {
          id?: string;
          squad_id: string;
          uploader_id: string;
          room_area: string;
          photo_url: string;
          condition_note?: string | null;
          captured_at?: string;
        };
        Update: {
          id?: string;
          squad_id?: string;
          uploader_id?: string;
          room_area?: string;
          photo_url?: string;
          condition_note?: string | null;
          captured_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'deposit_snapshots_squad_id_fkey';
            columns: ['squad_id'];
            referencedRelation: 'squads';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'deposit_snapshots_uploader_id_fkey';
            columns: ['uploader_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      living_ledgers: {
        Row: {
          id: string;
          squad_id: string;
          paid_by: string;
          category: string;
          title: string;
          amount: number;
          split_ratio: string;
          settled: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          squad_id: string;
          paid_by: string;
          category: string;
          title: string;
          amount: number;
          split_ratio?: string;
          settled?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          squad_id?: string;
          paid_by?: string;
          category?: string;
          title?: string;
          amount?: number;
          split_ratio?: string;
          settled?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'living_ledgers_squad_id_fkey';
            columns: ['squad_id'];
            referencedRelation: 'squads';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'living_ledgers_paid_by_fkey';
            columns: ['paid_by'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      user_passes: {
        Row: {
          id: string;
          user_id: string;
          plan_code: string;
          amount_paid: number;
          starts_at: string;
          expires_at: string;
          status: 'active' | 'expired';
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_code?: string;
          amount_paid?: number;
          starts_at?: string;
          expires_at?: string;
          status?: 'active' | 'expired';
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          plan_code?: string;
          amount_paid?: number;
          starts_at?: string;
          expires_at?: string;
          status?: 'active' | 'expired';
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_passes_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      lease_documents: {
        Row: {
          id: string;
          agreement_id: string | null;
          squad_id: string | null;
          creator_id: string;
          property_address: string;
          landlord_name: string | null;
          monthly_rent: number;
          security_deposit: number;
          lock_in_months: number;
          notice_period_days: number;
          payment_status: 'pending' | 'paid';
          amount_paid: number;
          generated_at: string;
        };
        Insert: {
          id?: string;
          agreement_id?: string | null;
          squad_id?: string | null;
          creator_id: string;
          property_address: string;
          landlord_name?: string | null;
          monthly_rent: number;
          security_deposit: number;
          lock_in_months?: number;
          notice_period_days?: number;
          payment_status?: 'pending' | 'paid';
          amount_paid?: number;
          generated_at?: string;
        };
        Update: {
          id?: string;
          agreement_id?: string | null;
          squad_id?: string | null;
          creator_id?: string;
          property_address?: string;
          landlord_name?: string | null;
          monthly_rent?: number;
          security_deposit?: number;
          lock_in_months?: number;
          notice_period_days?: number;
          payment_status?: 'pending' | 'paid';
          amount_paid?: number;
          generated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lease_documents_creator_id_fkey';
            columns: ['creator_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
    };
    Views: {
      public_profiles: {
        /** PII-free projection of profiles (see migration 20261129000100). */
        Row: PublicProfileRow;
        Relationships: [];
      };
    };
    Functions: {
      start_conversation: {
        Args: { p_partner_id: string };
        Returns: string;
      };
      block_user: {
        Args: { p_partner_id: string };
        Returns: undefined;
      };
      get_unread_total: {
        Args: Record<string, never>;
        Returns: number;
      };
      touch_last_active: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      get_likes_you: {
        Args: { p_limit?: number };
        Returns: { profile: Json; liked_at: string }[];
      };
      start_face_verification: {
        Args: Record<string, never>;
        Returns: { session_id: string; actions: string[]; attempts_remaining: number; status: string; expires_at: string }[];
      };
      submit_face_verification: {
        Args: {
          p_session_id: string;
          p_capture_descriptor: number[] | null;
          p_reference_descriptor: number[] | null;
          p_reference_photo_url: string;
          p_completed_actions: string[];
        };
        Returns: { status: FaceVerificationStatus; match_distance: number | null; attempts_remaining: number; reason: string | null }[];
      };
      get_my_face_verification: {
        Args: Record<string, never>;
        Returns: { status: FaceVerificationStatus | null; verified_at: string | null; attempts_remaining: number }[];
      };
      get_face_review_queue: {
        Args: Record<string, never>;
        Returns: {
          user_id: string;
          name: string;
          email: string | null;
          locality: string | null;
          profile_photo_url: string | null;
          reference_photo_url: string | null;
          capture_path: string | null;
          match_distance: number | null;
          liveness_passed: boolean | null;
          attempts: number;
          submitted_at: string | null;
        }[];
      };
      review_face_verification: {
        Args: { p_user_id: string; p_decision: 'verified' | 'rejected'; p_note?: string | null };
        Returns: string;
      };
      get_discover_feed: {
        Args: {
          p_limit?: number;
          p_offset?: number;
          p_city?: string | null;
        };
        Returns: { profile: Json; lifestyle: Json | null; total_count: number }[];
      };
      calculate_compatibility: {
        Args: {
          p_user_a: string;
          p_user_b: string;
        };
        Returns: Json;
      };
      submit_verification_request: {
        Args: {
          p_storage_path: string;
          p_challenge_phrase: string;
        };
        Returns: string;
      };
      review_verification_submission: {
        Args: {
          p_submission_id: string;
          p_new_status: string;
          p_notes?: string | null;
        };
        Returns: boolean;
      };
      get_or_create_squad: {
        Args: {
          p_partner_id: string;
          p_target_locality?: string | null;
        };
        Returns: Database['public']['Tables']['squads']['Row'][];
      };
      get_landing_telemetry: {
        Args: Record<string, never>;
        Returns: {
          verified_residents_count: number;
          active_listings_count: number;
          active_squads_count: number;
        };
      };
      count_listings_within_budget: {
        Args: {
          p_max_rent: number;
        };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export type PropertyListingRow = Database['public']['Tables']['property_listings']['Row'];
export type PropertyListingInsert = Database['public']['Tables']['property_listings']['Insert'];
export type PropertyListingUpdate = Database['public']['Tables']['property_listings']['Update'];

export type LeaseAgreementRow = Database['public']['Tables']['lease_agreements']['Row'];
export type LeaseAgreementInsert = Database['public']['Tables']['lease_agreements']['Insert'];
export type LeaseAgreementUpdate = Database['public']['Tables']['lease_agreements']['Update'];

export type DepositSnapshotRow = Database['public']['Tables']['deposit_snapshots']['Row'];
export type DepositSnapshotInsert = Database['public']['Tables']['deposit_snapshots']['Insert'];

export type LivingLedgerRow = Database['public']['Tables']['living_ledgers']['Row'];
export type LivingLedgerInsert = Database['public']['Tables']['living_ledgers']['Insert'];
export type LivingLedgerUpdate = Database['public']['Tables']['living_ledgers']['Update'];

export type InstitutionOtpRow = Database['public']['Tables']['institution_otps']['Row'];
export type InstitutionOtpInsert = Database['public']['Tables']['institution_otps']['Insert'];

export type UserPassRow = Database['public']['Tables']['user_passes']['Row'];
export type UserPassInsert = Database['public']['Tables']['user_passes']['Insert'];
export type UserPassUpdate = Database['public']['Tables']['user_passes']['Update'];

export type LeaseDocumentRow = Database['public']['Tables']['lease_documents']['Row'];
export type LeaseDocumentInsert = Database['public']['Tables']['lease_documents']['Insert'];
export type LeaseDocumentUpdate = Database['public']['Tables']['lease_documents']['Update'];


/** Columns exposed by the public.public_profiles view (no email/phone/DOB/KYC/admin fields). */
export type PublicProfileRow = Pick<
  Database['public']['Tables']['profiles']['Row'],
  | 'id' | 'name' | 'age' | 'gender' | 'profession' | 'company' | 'city' | 'locality' | 'budget'
  | 'move_in_date' | 'about' | 'image_url' | 'photos' | 'photo_urls' | 'interests' | 'three_words'
  | 'match_preferences' | 'has_room' | 'role_mode' | 'preferred_gender' | 'onboarding_completed'
  | 'is_verified' | 'identity_verified' | 'verified_institution' | 'face_verification_status'
  | 'face_verified_at' | 'created_at' | 'updated_at'
> & { is_demo?: boolean | null; last_active_at?: string | null };

/** Comma-separated select list matching PublicProfileRow, for embeds/selects. */
export const PUBLIC_PROFILE_COLUMNS =
  'id, name, age, gender, profession, company, city, locality, budget, move_in_date, about, image_url, photos, photo_urls, interests, three_words, match_preferences, has_room, role_mode, preferred_gender, onboarding_completed, is_demo, is_verified, identity_verified, verified_institution, face_verification_status, face_verified_at, created_at, updated_at';

/** PUBLIC_PROFILE_COLUMNS plus online status (20261212000000_real_users_activity.sql). */
export const PUBLIC_PROFILE_COLUMNS_WITH_ACTIVITY = `${PUBLIC_PROFILE_COLUMNS}, last_active_at`;
