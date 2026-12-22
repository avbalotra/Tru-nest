import type { ProfileRow, LifestyleRow } from '../../services/profileService';
import type { CompatibilityReport } from '../../services/matchingService';

export interface DeckItem {
  profile: ProfileRow;
  lifestyle: LifestyleRow | null;
  compatibility: CompatibilityReport;
}

export type SwipeDirection = 'left' | 'right';

export function mainPhoto(p: ProfileRow): string | null {
  return p.photo_urls?.find(Boolean) || p.photos?.find(Boolean) || p.image_url || null;
}

/** Up to 4 reasons taken from both people's saved answers, strongest first. */
export function getMatchReasons(
  me: ProfileRow | null,
  myLifestyle: LifestyleRow | null,
  { profile: p, lifestyle: l, compatibility }: DeckItem
): string[] {
  const reasons: string[] = [];
  const add = (when: unknown, text: string) => {
    if (when) reasons.push(text);
  };

  if (me) {
    add(compatibility.breakdown.location === 100, `You both want ${p.locality}`);
    add(compatibility.breakdown.budget >= 80, 'Your budgets are close');
  }
  if (myLifestyle && l) {
    const m = myLifestyle;
    add(l.sleep_schedule && m.sleep_schedule === l.sleep_schedule, l.sleep_schedule === 'Regular' ? 'You both keep regular hours' : `You're both ${l.sleep_schedule?.toLowerCase()}s`);
    add(l.cleanliness && m.cleanliness === l.cleanliness, `Same cleaning style: ${l.cleanliness?.toLowerCase()}`);
    add(l.food_preference && m.food_preference === l.food_preference && l.food_preference !== 'Any', `Same food at home: ${l.food_preference?.toLowerCase()}`);
    add(!m.smoking && !l.smoking, 'Neither of you smokes');
    add(m.pets && l.pets, 'You both like pets');
    add(l.noise_tolerance && m.noise_tolerance === l.noise_tolerance, `You both like a ${l.noise_tolerance?.toLowerCase()} home`);
    add(m.guests === l.guests, l.guests ? "You're both fine with guests" : 'You both prefer few guests');
  }
  if (me) {
    const shared = (p.interests || []).filter(i => i && (me.interests || []).some(mine => mine?.toLowerCase() === i.toLowerCase()));
    add(shared.length, `You're both into ${shared.slice(0, 2).join(' and ').toLowerCase()}`);
    if (me.move_in_date && p.move_in_date) {
      const days = Math.abs(Date.parse(me.move_in_date) - Date.parse(p.move_in_date)) / 86_400_000;
      add(days <= 31, 'You want to move around the same time');
    }
    add(compatibility.breakdown.location === 75, `You're both looking in ${p.city}`);
  }
  if (myLifestyle && l) {
    add(myLifestyle.sleep_schedule !== l.sleep_schedule && compatibility.breakdown.sleep >= 65, 'Your sleep times can work together');
    add(myLifestyle.cleanliness !== l.cleanliness && compatibility.breakdown.cleanliness >= 70, 'Your cleaning habits are close');
  }
  return reasons.slice(0, 4);
}
