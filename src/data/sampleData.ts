import type { Database } from '../types/database.types';
import { ENABLE_SAMPLE_DATA } from '../config/sampleDataConfig';
import { DEMO_PEOPLE, type DemoPrompt } from './demoPeople';

export { ENABLE_SAMPLE_DATA };
export type { DemoPrompt };

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type LifestyleRow = Database['public']['Tables']['lifestyle_preferences']['Row'];

const SAMPLE_ID_PREFIX = '00000000-0000-4000-8000-';

/** Checks whether an ID belongs to a fictional demo person. */
export function isSampleId(id?: string | null): boolean {
  if (!id) return false;
  return id.startsWith(SAMPLE_ID_PREFIX) || id.startsWith('sample-profile-');
}

/** True only for demo people while demo mode is on. */
export function isDemoProfile(id?: string | null): boolean {
  return ENABLE_SAMPLE_DATA && isSampleId(id);
}

const CREATED_AT = '2026-11-01T08:00:00Z';
const demoId = (index: number) => SAMPLE_ID_PREFIX + String(index + 1).padStart(12, '0');

// The ternaries let the bundler drop every demo person when VITE_DEMO_MODE is off.
export const SAMPLE_PROFILES: ProfileRow[] = ENABLE_SAMPLE_DATA
  ? DEMO_PEOPLE.map((p, i) => {
      const photo = `/demo-avatars/${String(i + 1).padStart(2, '0')}.svg`;
      return {
        id: demoId(i),
        email: null,
        name: p.name,
        age: p.age,
        gender: p.gender,
        profession: p.job,
        company: p.org,
        city: 'Pune',
        locality: p.locality,
        budget: p.budget,
        move_in_date: p.moveIn,
        about: p.bio,
        image_url: photo,
        photos: [photo],
        interests: p.interests,
        has_room: p.hasRoom,
        role_mode: p.hasRoom ? 'host' : 'seeker',
        phone: null,
        date_of_birth: null,
        is_verified: false,
        identity_verified: false,
        // Demo people count as face verified, so they pass the same gate as real people.
        face_verification_status: 'verified',
        face_verified_at: CREATED_AT,
        verification_submitted: false,
        onboarding_completed: true,
        created_at: CREATED_AT,
        updated_at: CREATED_AT,
      };
    })
  : [];

export const SAMPLE_LIFESTYLES: LifestyleRow[] = ENABLE_SAMPLE_DATA
  ? DEMO_PEOPLE.map((p, i) => ({
      id: demoId(i).replace('-8000-', '-8100-'),
      profile_id: demoId(i),
      sleep_schedule: p.sleep,
      cleanliness: p.clean,
      cooking: p.cook,
      food_preference: p.food,
      noise_tolerance: p.noise,
      smoking: p.yes.includes('smoking'),
      drinking: p.yes.includes('drinking'),
      pets: p.yes.includes('pets'),
      guests: p.yes.includes('guests'),
      parties: p.yes.includes('parties'),
      tags: p.interests,
      created_at: CREATED_AT,
      updated_at: CREATED_AT,
    }))
  : [];

/** Three living-together prompts per demo person. Real profiles have none and show their bio. */
export const DEMO_PROMPTS: Record<string, DemoPrompt[]> = ENABLE_SAMPLE_DATA
  ? Object.fromEntries(DEMO_PEOPLE.map((p, i) => [demoId(i), p.prompts]))
  : {};
