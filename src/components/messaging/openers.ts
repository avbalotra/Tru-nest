import { DEMO_PROMPTS } from '../../data/sampleData';
import type { LifestyleRow, ProfileRow } from '../../services/profileService';

const PROMPT_OPENERS: Record<string, string> = {
  'My Sunday morning looks like': 'Your Sunday mornings sound great. Is the flat usually quiet or social on weekends?',
  "The chore I'll always do": 'You had me at the chore you always do. How would you split the rest of the cleaning?',
  'A flat dealbreaker for me': "I read your dealbreaker and I think I'm safe! Any others I should know about?",
  "You'll always find in my fridge": 'Your fridge sounds interesting. Do you like cooking together or separately?',
  'A normal weeknight for me': 'Your weeknights sound a bit like mine. What time does the flat usually go quiet?',
  'My one house rule': 'I like your one house rule. How do you handle guests?',
  'You should know that I': 'Thanks for the warning on your profile, it made me laugh. What are you looking for in a flatmate?',
  "We'll get along if": "I think we'd get along, going by your profile. When are you hoping to move?",
};

/** Three first messages based on the person's prompts, or on their profile when they have none. */
export function getOpeners(profile: ProfileRow, lifestyle: LifestyleRow | null): string[] {
  const fromPrompts = (DEMO_PROMPTS[profile.id] || []).map(p => PROMPT_OPENERS[p.question]).filter(Boolean);
  const interest = profile.interests?.[0];
  const fromProfile = [
    interest ? `I saw you're into ${interest.toLowerCase()}. How did you get into it?` : '',
    profile.has_room ? `Is the room in ${profile.locality} still available?` : `Are you set on ${profile.locality}, or open to nearby areas?`,
    lifestyle ? `${lifestyle.sleep_schedule === 'Regular' ? 'You keep regular hours' : `I saw you're ${lifestyle.sleep_schedule === 'Early bird' ? 'an early bird' : 'a night owl'}`}. What does a normal weekday look like for you?` : '',
    'When are you hoping to move in?',
  ].filter(Boolean);
  return [...fromPrompts, ...fromProfile].slice(0, 3);
}
