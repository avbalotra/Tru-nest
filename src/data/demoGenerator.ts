/**
 * Endless fictional demo flatmates. generateDemoPerson(index) always returns the same
 * person for the same index: every choice comes from a seeded random function, never
 * Math.random. Indexes 0-49 are the hand-written people in demoPeople.ts, unchanged.
 * Only used when VITE_DEMO_MODE === 'true' (see sampleData.ts).
 */
import { MICRO_CORRIDORS } from './corridors';
import { DEMO_PEOPLE, type DemoPerson, type DemoPrompt } from './demoPeople';

/** mulberry32: small, fast, good enough for picking names. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Walks a list so that the same entry comes back only after `list.length` steps. */
function spread<T>(list: readonly T[], step: number, offset: number): T {
  let stride = 7;
  while (gcd(stride, list.length) !== 1) stride += 2;
  return list[(((step * stride + offset) % list.length) + list.length) % list.length];
}

const MALE = [
  'Aditya', 'Arjun', 'Rohan', 'Siddharth', 'Nikhil', 'Pranav', 'Harsh', 'Yash', 'Omkar', 'Sahil', 'Varun', 'Karthik',
  'Abhishek', 'Tejas', 'Kunal', 'Manav', 'Ritesh', 'Sameer', 'Akash', 'Nihal', 'Dhruv', 'Ishaan', 'Aniket', 'Chirag',
  'Devansh', 'Faizan', 'Gautam', 'Hrishikesh', 'Imran', 'Jatin', 'Keshav', 'Mihir', 'Neeraj', 'Ojas', 'Prateek',
  'Raghav', 'Shreyas', 'Tushar', 'Udit', 'Vedant', 'Zubin', 'Aman', 'Sarthak', 'Arnav', 'Joel', 'Tenzin', 'Ayaan',
] as const;
const FEMALE = [
  'Aditi', 'Shruti', 'Pooja', 'Sneha', 'Neha', 'Isha', 'Kavya', 'Meera', 'Nidhi', 'Prachi', 'Radhika', 'Sakshi',
  'Tanya', 'Vaishnavi', 'Aishwarya', 'Bhakti', 'Charvi', 'Devika', 'Esha', 'Gauri', 'Harini', 'Ira', 'Jahnavi',
  'Kritika', 'Lavanya', 'Mansi', 'Nandini', 'Pallavi', 'Rutuja', 'Simran', 'Swati', 'Urvi', 'Vidhi', 'Zoya',
  'Aarohi', 'Fatima', 'Mrunal', 'Shreya', 'Komal', 'Ankita', 'Divya', 'Anushka', 'Sanika', 'Payal', 'Pema', 'Rhea', 'Alisha',
] as const;
const NON_BINARY = ['Kiran', 'Noor', 'Arin', 'Sasha', 'Rumi', 'Avi', 'Neel', 'Jas', 'Ashu', 'Sonam', 'Ray'] as const;
const SURNAMES = [
  'Patil', 'Joshi', 'Deshpande', 'Gokhale', 'Pawar', 'Shinde', 'Jadhav', 'Gaikwad', 'Nair', 'Menon', 'Pillai',
  'Reddy', 'Rao', 'Naidu', 'Krishnan', 'Subramanian', 'Chatterjee', 'Ghosh', 'Das', 'Bose', 'Mukherjee', 'Verma',
  'Gupta', 'Agarwal', 'Saxena', 'Srivastava', 'Mishra', 'Pandey', 'Singh', 'Chauhan', 'Rathore', 'Gill', 'Sandhu',
  'Malhotra', 'Kapoor', 'Khanna', 'Arora', 'Shah', 'Patel', 'Desai', 'Parikh', 'Bhatt', 'Fernandes', "D'Souza",
  'Pinto', 'Khan', 'Siddiqui', 'Qureshi', 'Ansari', 'Hegde', 'Shetty', 'Kamath', 'Borah', 'Saikia', 'Lepcha',
  'Tamang', 'Sangma', 'Dutta', 'Mohanty', 'Panda', 'Sahu', 'Wagh', 'Bhosale', 'Chavan', 'Thakur',
] as const;

interface Job {
  title: string;
  org: string;
  /** Finishes "I'm ..." */
  intro: string;
  student?: boolean;
}
const JOBS: Job[] = [
  { title: 'Backend Engineer', org: 'Payments startup', intro: 'a backend engineer at a payments startup' },
  { title: 'QA Engineer', org: 'IT services company', intro: 'a QA engineer at an IT services company' },
  { title: 'Data Scientist', org: 'Analytics firm', intro: 'a data scientist at an analytics firm' },
  { title: 'Mechanical Engineer', org: 'Auto parts maker', intro: 'a mechanical engineer at an auto parts maker' },
  { title: 'Chartered Accountant', org: 'Audit firm', intro: 'a chartered accountant at an audit firm' },
  { title: 'HR Executive', org: 'Manufacturing company', intro: 'in HR at a manufacturing company' },
  { title: 'Content Writer', org: 'Edtech company', intro: 'a content writer at an edtech company' },
  { title: 'UX Researcher', org: 'Design studio', intro: 'a UX researcher at a small design studio' },
  { title: 'Sales Manager', org: 'Pharma company', intro: 'a sales manager at a pharma company' },
  { title: 'Business Analyst', org: 'Consulting firm', intro: 'a business analyst at a consulting firm' },
  { title: 'Cloud Engineer', org: 'IT services company', intro: 'a cloud engineer at an IT services company' },
  { title: 'Product Manager', org: 'E-commerce startup', intro: 'a product manager at an e-commerce startup' },
  { title: 'Graphic Designer', org: 'Advertising agency', intro: 'a graphic designer at an ad agency' },
  { title: 'Civil Engineer', org: 'Construction firm', intro: 'a civil engineer at a construction firm' },
  { title: 'Pharmacist', org: 'Hospital pharmacy', intro: 'a pharmacist at a hospital pharmacy' },
  { title: 'Staff Nurse', org: 'Multispeciality hospital', intro: 'a staff nurse at a multispeciality hospital' },
  { title: 'School Teacher', org: 'CBSE school', intro: 'a maths teacher at a CBSE school' },
  { title: 'Sous Chef', org: 'Restaurant', intro: 'a sous chef at a busy restaurant' },
  { title: 'Marketing Executive', org: 'Consumer brand', intro: 'in marketing at a consumer brand' },
  { title: 'Embedded Engineer', org: 'Automotive company', intro: 'an embedded engineer at an automotive company' },
  { title: 'Customer Success Lead', org: 'SaaS company', intro: 'a customer success lead at a SaaS company' },
  { title: 'Journalist', org: 'News website', intro: 'a reporter for a news website' },
  { title: 'Architect', org: 'Architecture studio', intro: 'an architect at a small studio' },
  { title: 'Lab Technician', org: 'Research institute', intro: 'a lab technician at a research institute' },
  { title: 'Supply Chain Analyst', org: 'Logistics firm', intro: 'a supply chain analyst at a logistics firm' },
  { title: 'Fitness Trainer', org: 'Gym', intro: 'a fitness trainer at a neighbourhood gym' },
  { title: 'Game Developer', org: 'Gaming studio', intro: 'a game developer at an indie studio' },
  { title: 'Relationship Manager', org: 'Private bank', intro: 'a relationship manager at a private bank' },
  { title: 'Recruiter', org: 'Staffing firm', intro: 'a recruiter at a staffing firm' },
  { title: 'Android Developer', org: 'Mobility startup', intro: 'an Android developer at a mobility startup' },
  { title: 'MBA Student', org: 'B-school', intro: 'doing my MBA at a B-school', student: true },
  { title: 'Engineering Student', org: 'Engineering college', intro: 'in my final year of engineering', student: true },
  { title: 'Law Student', org: 'Law college', intro: 'a law student', student: true },
  { title: 'M.Sc. Student', org: 'University', intro: 'doing an M.Sc. in microbiology', student: true },
  { title: 'Design Student', org: 'Design institute', intro: 'a design student', student: true },
  { title: 'Pharmacy Student', org: 'Pharmacy college', intro: 'studying pharmacy', student: true },
  { title: 'Film Student', org: 'Film institute', intro: 'studying film editing', student: true },
];

const INTERESTS = [
  'Weekend treks', 'Board games', 'Street food', 'Photography', 'Cricket', 'Football', 'Badminton', 'Cycling',
  'Running', 'Yoga', 'Swimming', 'Reading', 'Poetry', 'Stand-up comedy', 'Indie music', 'Guitar', 'Podcasts',
  'Baking', 'Cooking', 'Gardening', 'Chess', 'Anime', 'Gaming', 'Sketching', 'Painting', 'Museums', 'Theatre',
  'Old films', 'Dancing', 'Coffee', 'Volunteering', 'Birdwatching', 'Thrifting', 'Journaling', 'Pickleball',
  'Bouldering', 'Kathak', 'Long drives', 'Crosswords', 'Pottery', 'Table tennis', 'Karaoke',
] as const;

// Built on first use, not at import: top-level code would keep demo data in the bundle when demo mode is off.
let lookups: { localities: string[]; portraits: Record<DemoPerson['gender'], number[]> } | null = null;
function getLookups() {
  if (!lookups) {
    // Every corridor locality, plus the ones the locality filter offers outside the corridors.
    const localities = [...new Set([...MICRO_CORRIDORS.flatMap(c => c.localities), 'Koregaon Park', 'Kothrud'])];
    // Portraits from the first 50, grouped by the gender they were drawn for.
    const portraits: Record<DemoPerson['gender'], number[]> = { male: [], female: [], 'non-binary': [] };
    DEMO_PEOPLE.forEach((p, i) => portraits[p.gender].push(i + 1));
    lookups = { localities, portraits };
  }
  return lookups;
}
export const portraitFor = (n: number) => `/demo-avatars/${String(n).padStart(2, '0')}.svg`;

const ask = (question: string) => (answer: string): DemoPrompt => ({ question, answer });

/** Index 50 onwards. Every non-binary person sits 17 places apart so names and portraits don't repeat nearby. */
export function generateDemoPerson(index: number): DemoPerson & { portrait: number } {
  const { localities: LOCALITIES, portraits: PORTRAITS } = getLookups();
  const rand = seeded(index * 2654435761 + 0x9e3779b9);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const chance = (p: number) => rand() < p;
  const shuffled = <T>(list: readonly T[]) =>
    list
      .map(value => ({ value, key: rand() }))
      .sort((a, b) => a.key - b.key)
      .map(x => x.value);

  const nb = index % 17 === 5;
  const gender: DemoPerson['gender'] = nb ? 'non-binary' : chance(0.5) ? 'male' : 'female';
  const first = nb ? NON_BINARY[Math.floor(index / 17) % NON_BINARY.length] : spread(gender === 'male' ? MALE : FEMALE, index, 3);
  const name = `${first} ${spread(SURNAMES, index, 11)}`;
  // Portraits go round in order from #50, so they're far from the hand-written people who used them last.
  const pool = PORTRAITS[gender];
  const portrait = nb ? pool[(Math.floor(index / 17) + 1) % pool.length] : pool[(index - 50) % pool.length];

  const job = pick(JOBS);
  const student = Boolean(job.student);
  const age = student ? 20 + Math.floor(rand() * 6) : 22 + Math.floor(rand() * 11);
  const locality = spread(LOCALITIES, index, 0);
  const budget = student ? 8000 + Math.floor(rand() * 21) * 500 : 10000 + Math.floor(rand() * 51) * 500;
  const moveIn = new Date(Date.UTC(2027, 0, 3 + Math.floor(rand() * 110))).toISOString().slice(0, 10);
  const hasRoom = chance(0.4);

  const sleep = pick(['Early bird', 'Early bird', 'Regular', 'Regular', 'Regular', 'Night owl', 'Night owl'] as const);
  const clean = pick(['Neat', 'Neat', 'Moderate', 'Moderate', 'Moderate', 'Relaxed'] as const);
  const cook = pick(['Regular', 'Occasional', 'Occasional', 'Rarely'] as const);
  const food = pick(['Vegetarian', 'Vegetarian', 'Non-veg', 'Non-veg', 'Any', 'Vegan'] as const);
  const noise = pick(['Quiet', 'Quiet', 'Moderate', 'Moderate', 'Lively'] as const);
  const yes: DemoPerson['yes'] = [];
  if (chance(0.12)) yes.push('smoking');
  if (chance(0.4)) yes.push('drinking');
  if (chance(0.28)) yes.push('pets');
  const guests = noise === 'Lively' || chance(0.55);
  if (guests) yes.push('guests');
  if (noise === 'Lively' && chance(0.6)) yes.push('parties');
  const has = (h: DemoPerson['yes'][number]) => yes.includes(h);

  const interests = shuffled(INTERESTS).slice(0, 3);
  const [i1, i2] = interests.map(i => i.toLowerCase());

  // Bio: work and hours, then the room, two habits, then interests. Every clause comes from the fields above.
  const routine = {
    'Early bird': [`I'm ${job.intro}, usually up by six and asleep by half past ten.`, `I'm ${job.intro} and an early riser, so mornings are my best hours.`],
    Regular: [`I'm ${job.intro} and keep fairly regular hours.`, `I'm ${job.intro}, home by seven on most days.`],
    'Night owl': [`I'm ${job.intro} and a night owl, but a quiet one.`, `I'm ${job.intro} and do my best thinking after eleven, with headphones on.`],
  }[sleep];
  const roomDetail = pick(['a small balcony', 'its own cupboard and a big window', 'good morning light', 'an attached bathroom', 'a view of a gulmohar tree', 'a desk by the window']);
  const room = hasRoom
    ? pick([`There's a spare room in my ${locality} flat with ${roomDetail}.`, `My flat in ${locality} has a free room with ${roomDetail}.`])
    : `I'm looking for a room in or around ${locality} ${pick([
        student ? 'to be closer to college' : 'to be closer to work',
        'to cut my commute in half',
        'because I already know the area well',
        'after a year of living with relatives',
      ])}.`;
  const habits = shuffled(
    [
      { Neat: 'I keep shared spaces spotless and like a simple chore rota.', Moderate: 'Dishes get done the same day and the flat gets a proper clean on weekends.', Relaxed: 'My own room gets messy, but I keep the kitchen and hall decent.' }[clean],
      { Vegetarian: "I'm vegetarian and would prefer a mostly veg kitchen.", Vegan: "I'm vegan, though I don't police anyone else's plate.", 'Non-veg': 'I eat non-veg and happily keep separate pans.', Any: 'I eat pretty much anything.' }[food],
      cook === 'Regular' ? 'I cook most days and usually make extra.' : cook === 'Rarely' ? 'I hardly cook, so the stove is mostly yours.' : '',
      has('pets') ? 'Pets are very welcome.' : '',
      has('smoking') ? 'I smoke, only ever on the balcony.' : noise === 'Quiet' ? "I'd like a quiet, smoke-free flat." : '',
      guests ? 'Friends visit now and then, always with a heads-up.' : 'I rarely have guests over.',
      has('parties') ? 'I like hosting the odd house party.' : noise === 'Lively' ? 'I like a lively flat with music on.' : '',
    ].filter(Boolean)
  ).slice(0, 2);
  const hobbies = pick([
    `Weekends usually mean ${i1} and ${i2}.`,
    `Outside ${student ? 'classes' : 'work'}, it's mostly ${i1} and ${i2}.`,
    `Ask me about ${i1}, or ${i2}.`,
  ]);
  const bio = [pick(routine), room, ...habits, hobbies].join(' ');

  // Prompts: the questions match the openers in components/messaging/openers.ts.
  const answers: Record<string, string[]> = {
    'My Sunday morning looks like': {
      'Early bird': ['A run before seven, then a long breakfast.', 'The vegetable market at seven, chai on the balcony after.', 'Yoga, then misal at a place that opens at eight.'],
      Regular: ['Laundry, a podcast and a slow breakfast.', 'A call home, then a long walk.', 'Poha, the newspaper and no plans till noon.'],
      'Night owl': ['Asleep till eleven. Brunch counts as breakfast.', 'A very late start and a very big breakfast.'],
    }[sleep],
    "The chore I'll always do":
      clean === 'Relaxed'
        ? ['Taking out the bins. That one I never skip.', 'The grocery run, for everyone.']
        : ['Kitchen counters, every night.', 'Mopping on Sunday mornings.', 'Wiping down the fridge every week.', 'Watering every plant in the flat.'],
    'A flat dealbreaker for me': [
      'Passive-aggressive notes on the fridge.',
      'Leaving the gas on.',
      'Eating my labelled leftovers.',
      'Bills paid late.',
      ...(has('smoking') ? [] : ['Smoking indoors.']),
      ...(guests ? [] : ['Surprise overnight guests.']),
      ...(noise === 'Quiet' ? ['Loud music after eleven.'] : []),
    ],
    "You'll always find in my fridge": [
      ...{
        Vegetarian: ['Paneer, curd and too many green chillies.', 'Leftover dal and a jar of mango pickle.', 'Chutneys my mother sends every month.'],
        Vegan: ['Tofu, oat milk and peanut butter.', 'Sprouts, hummus and a lot of fruit.'],
        'Non-veg': ['Eggs, always eggs.', 'Leftover chicken curry and lime pickle.'],
        Any: ['Whatever was on offer at the supermarket.', 'Cold coffee and leftovers.'],
      }[food],
      ...(cook === 'Rarely' ? ['Mostly takeaway boxes, honestly.'] : []),
    ],
    'A normal weeknight for me': [
      ...{
        'Early bird': ['Dinner by eight, lights out by half ten.', 'A walk after work and an early night.'],
        Regular: [`Dinner, a call home, then some ${i1}.`, 'Gym, dinner, one episode of something.'],
        'Night owl': ['A late dinner, then a show with headphones on.', 'Reading or gaming until well after midnight.'],
      }[sleep],
      ...(noise === 'Lively' && guests ? ['Friends over for dinner, music on.'] : []),
    ],
    'My one house rule': [
      'Bills get split the day they arrive.',
      "Label your food and I won't touch it.",
      ...(guests ? [] : ['Tell me before anyone stays over.']),
      ...(noise === 'Quiet' ? ['Headphones after ten, please.'] : []),
      ...(clean === 'Neat' ? ['Dishes done before bed.'] : []),
    ],
    'You should know that I': [
      'sing while cooking. Badly.',
      'will remember your birthday.',
      'always have a spare charger.',
      'can fix most things with a screwdriver.',
      'make a very strong cup of chai.',
    ],
    "We'll get along if": [
      'you like a chat over chai.',
      "you're as easygoing as I am.",
      `you'd join me for ${i2} sometimes.`,
      'you tell me when something bothers you.',
    ],
  };
  const prompts = shuffled(Object.keys(answers))
    .slice(0, 3)
    .map(q => ask(q)(pick(answers[q]))) as [DemoPrompt, DemoPrompt, DemoPrompt];

  return {
    name,
    age,
    gender,
    job: job.title,
    org: job.org,
    locality,
    budget,
    moveIn,
    hasRoom,
    sleep,
    clean,
    cook,
    food,
    noise,
    yes,
    interests,
    bio,
    prompts,
    portrait,
  };
}
