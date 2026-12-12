/**
 * Onboarding validation: every required field in a step is checked at once,
 * so the banner can list all of them. Pure, so it can be unit tested.
 */

export type OnboardingField =
  | 'name'
  | 'profession'
  | 'locality'
  | 'budget'
  | 'dateOfBirth'
  | 'moveInDate'
  | 'myVibe'
  | 'whatIWant'
  | 'threeWords'
  | 'photos'
  | 'about';

export interface FieldIssue {
  field: OnboardingField;
  /** Short field name for the banner, e.g. "Date of birth". */
  label: string;
  /** What to do, shown under the field and in the banner. */
  message: string;
}

export interface OnboardingValues {
  name: string;
  profession: string;
  locality: string;
  budget: string;
  dateOfBirth: string;
  moveInDate: string;
  myVibe: string[];
  whatIWant: string[];
  threeWords: string[];
  photos: string[];
  about: string;
}

export const MIN_AGE = 16;
export const REQUIRED_PHOTOS = 6;
export const REQUIRED_WORDS = 3;

/** Local-time YYYY-MM-DD. */
export function localIsoDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isIsoDate = (s: string) => ISO.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime());

/** YYYY-MM-DD `years` before `today` (both local ISO strings). */
function yearsBefore(today: string, years: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return `${y - years}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function validateOnboardingStep(step: number, v: OnboardingValues, today = localIsoDate()): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const add = (field: OnboardingField, label: string, message: string) => issues.push({ field, label, message });

  if (step === 1) {
    if (!v.name.trim()) add('name', 'Full name', 'Enter your full name.');
    if (!v.profession.trim()) add('profession', 'Profession or college', 'Enter your profession or college.');
    if (!v.locality.trim()) add('locality', 'Micro-corridor', 'Pick the part of Pune you want to live in.');
    if (!v.budget || !(Number(v.budget) > 0)) add('budget', 'Monthly budget', 'Set your monthly budget.');

    if (!v.dateOfBirth) add('dateOfBirth', 'Date of birth', 'Add your date of birth.');
    else if (!isIsoDate(v.dateOfBirth)) add('dateOfBirth', 'Date of birth', 'Pick a valid date of birth.');
    else if (v.dateOfBirth > yearsBefore(today, MIN_AGE)) add('dateOfBirth', 'Date of birth', `You must be at least ${MIN_AGE}.`);

    if (!v.moveInDate) add('moveInDate', 'Move-in date', 'Pick a move-in date.');
    else if (!isIsoDate(v.moveInDate)) add('moveInDate', 'Move-in date', 'Pick a valid move-in date.');
    else if (v.moveInDate < today) add('moveInDate', 'Move-in date', 'Move-in date can’t be in the past. Pick today or later.');
  }

  if (step === 2) {
    if (v.myVibe.length === 0) add('myVibe', 'My living vibe', 'Pick at least 1 vibe.');
    if (v.whatIWant.length === 0) add('whatIWant', 'What I want in a flatmate', 'Pick at least 1 thing you want.');
  }

  if (step === 3) {
    const words = v.threeWords.length;
    if (words < REQUIRED_WORDS) {
      const missing = REQUIRED_WORDS - words;
      add('threeWords', '3 words', `Pick ${missing} more ${plural(missing, 'word', 'words')} (${words}/${REQUIRED_WORDS}).`);
    } else if (words > REQUIRED_WORDS) {
      add('threeWords', '3 words', `Remove ${words - REQUIRED_WORDS} (${words}/${REQUIRED_WORDS}).`);
    }
    const photos = v.photos.filter(Boolean).length;
    if (photos < REQUIRED_PHOTOS) {
      const missing = REQUIRED_PHOTOS - photos;
      add('photos', 'Photos', `Add ${missing} more ${plural(missing, 'photo', 'photos')} (${photos}/${REQUIRED_PHOTOS}).`);
    }
    if (!v.about.trim()) add('about', 'Bio', 'Write a short bio.');
  }

  return issues;
}
