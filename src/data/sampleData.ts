import type { Database } from '../types/database.types';
import { ENABLE_SAMPLE_DATA } from '../config/sampleDataConfig';
import { DEMO_PEOPLE, type DemoPerson, type DemoPrompt } from './demoPeople';
import { generateDemoPerson, portraitFor } from './demoGenerator';

export { ENABLE_SAMPLE_DATA };
export type { DemoPrompt };

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type LifestyleRow = Database['public']['Tables']['lifestyle_preferences']['Row'];

export interface DemoRecord {
  profile: ProfileRow;
  lifestyle: LifestyleRow;
  prompts: DemoPrompt[];
}

const SAMPLE_ID_PREFIX = '00000000-0000-4000-8000-';
/** The ID suffix has 12 digits and holds index + 1. */
export const MAX_DEMO_INDEX = 999_999_999_998;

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
export const demoId = (index: number) => SAMPLE_ID_PREFIX + String(index + 1).padStart(12, '0');

/** The index a demo ID was built from, or null for anything else. */
export function demoIndexFromId(id?: string | null): number | null {
  if (!id || !id.startsWith(SAMPLE_ID_PREFIX)) return null;
  const digits = id.slice(SAMPLE_ID_PREFIX.length);
  if (!/^\d{12}$/.test(digits)) return null;
  const index = Number(digits) - 1;
  return index >= 0 && index <= MAX_DEMO_INDEX ? index : null;
}

function toRecord(index: number, p: DemoPerson, portrait: number): DemoRecord {
  const id = demoId(index);
  const photo = portraitFor(portrait);
  return {
    profile: {
      id,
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
    },
    lifestyle: {
      id: id.replace('-8000-', '-8100-'),
      profile_id: id,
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
    },
    prompts: p.prompts,
  };
}

// Built people are cheap but not free; keep the recently used ones.
const cache = new Map<number, DemoRecord>();
const CACHE_SIZE = 400;

/**
 * The demo person at this index: always the same profile, lifestyle and prompts.
 * Indexes 0-49 are the hand-written people. Null when demo mode is off.
 */
export function getDemoPerson(index: number): DemoRecord | null {
  // A compile-time constant: with demo mode off the bundler drops everything below.
  if (!ENABLE_SAMPLE_DATA) return null;
  if (!Number.isInteger(index) || index < 0 || index > MAX_DEMO_INDEX) return null;
  const hit = cache.get(index);
  if (hit) return hit;
  let record: DemoRecord;
  if (index < DEMO_PEOPLE.length) {
    record = toRecord(index, DEMO_PEOPLE[index], index + 1);
  } else {
    const generated = generateDemoPerson(index);
    record = toRecord(index, generated, generated.portrait);
  }
  cache.set(index, record);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as number);
  return record;
}

export function getDemoRecord(id?: string | null): DemoRecord | null {
  const index = demoIndexFromId(id);
  return index === null ? null : getDemoPerson(index);
}

export const getDemoProfile = (id?: string | null): ProfileRow | null => getDemoRecord(id)?.profile ?? null;
export const getDemoLifestyle = (id?: string | null): LifestyleRow | null => getDemoRecord(id)?.lifestyle ?? null;
/** Three living-together prompts per demo person. Real profiles have none and show their bio. */
export const getDemoPrompts = (id?: string | null): DemoPrompt[] => getDemoRecord(id)?.prompts ?? [];
