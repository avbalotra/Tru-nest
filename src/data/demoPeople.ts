/**
 * 50 fictional demo flatmates, used only when VITE_DEMO_MODE === 'true'.
 * Every person, bio and answer is invented. Portraits are illustrations in
 * public/demo-avatars (Avataaars by Pablo Stanley, free for personal and commercial use).
 * sampleData.ts turns these into database-shaped rows. The array order sets the IDs: append, don't reorder.
 */
export interface DemoPrompt {
  question: string;
  answer: string;
}

export interface DemoPerson {
  name: string;
  age: number;
  gender: 'male' | 'female' | 'non-binary';
  job: string;
  org: string;
  locality: string;
  budget: number;
  moveIn: string;
  hasRoom: boolean;
  sleep: 'Early bird' | 'Regular' | 'Night owl';
  clean: 'Neat' | 'Moderate' | 'Relaxed';
  cook: 'Regular' | 'Occasional' | 'Rarely';
  food: 'Vegetarian' | 'Non-veg' | 'Vegan' | 'Any';
  noise: 'Quiet' | 'Moderate' | 'Lively';
  /** Only the habits that are true. */
  yes: ('smoking' | 'drinking' | 'pets' | 'guests' | 'parties')[];
  interests: string[];
  bio: string;
  prompts: [DemoPrompt, DemoPrompt, DemoPrompt];
}

const ask = (question: string) => (answer: string): DemoPrompt => ({ question, answer });
const sunday = ask('My Sunday morning looks like');
const chore = ask("The chore I'll always do");
const dealbreaker = ask('A flat dealbreaker for me');
const fridge = ask("You'll always find in my fridge");
const weeknight = ask('A normal weeknight for me');
const rule = ask('My one house rule');
const know = ask('You should know that I');
const getAlong = ask("We'll get along if");

export const DEMO_PEOPLE: DemoPerson[] = [
  {
    name: 'Aarav Mehta', age: 25, gender: 'male', job: 'Frontend Engineer', org: 'Fintech startup', locality: 'Baner', budget: 22000, moveIn: '2026-12-15', hasRoom: true,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Vegetarian', noise: 'Quiet', yes: ['guests'], interests: ['Coffee', 'Trail running', 'Design'],
    bio: 'I run up Baner hill before work and am useless after 10:30 pm. One room is free in my 2BHK: east-facing, gets loud parrots at sunrise.',
    prompts: [sunday('Pour-over coffee, hill run, then poha from the corner stall.'), chore('Kitchen counters. I find it oddly calming.'), dealbreaker('Dishes that sit in the sink for two days.')],
  },
  {
    name: 'Riya Sen', age: 24, gender: 'female', job: 'Product Designer', org: 'SaaS company', locality: 'Wakad', budget: 24000, moveIn: '2027-01-01', hasRoom: false,
    sleep: 'Regular', clean: 'Neat', cook: 'Regular', food: 'Any', noise: 'Moderate', yes: ['pets', 'guests'], interests: ['Pottery', 'Plants', 'Jazz'],
    bio: 'Kolkata girl, two years into Pune. I own fourteen plants and a lopsided set of mugs I made myself. You can use all of them except the blue one.',
    prompts: [fridge('Mustard fish, kasundi and a suspicious number of limes.'), chore('Watering every plant, including yours.'), getAlong('you like music on while cooking.')],
  },
  {
    name: 'Kabir Deshmukh', age: 26, gender: 'male', job: 'Data Analyst', org: 'Logistics firm', locality: 'Kharadi', budget: 25000, moveIn: '2026-12-20', hasRoom: false,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Occasional', food: 'Non-veg', noise: 'Lively', yes: ['drinking', 'guests', 'parties'], interests: ['Badminton', 'Board games', 'Misal'],
    bio: 'Born in Pune, so I come with opinions about misal. I host a board game night every other Friday and you are automatically invited.',
    prompts: [weeknight('Badminton at 8, dinner at 10, Catan arguments till midnight.'), dealbreaker('Anyone who moves my game pieces "just to clean".'), chore('Taking the bins down.')],
  },
  {
    name: 'Ananya Sharma', age: 23, gender: 'female', job: 'LL.M. Student', org: 'Law college', locality: 'Viman Nagar', budget: 16000, moveIn: '2027-01-05', hasRoom: false,
    sleep: 'Early bird', clean: 'Neat', cook: 'Occasional', food: 'Vegetarian', noise: 'Quiet', yes: [], interests: ['Reading', 'Yoga', 'Old bookshops'],
    bio: 'Studying law, which means case files at the dining table and a lot of chai. Exams in April, so a quiet flat matters more to me than a fancy one.',
    prompts: [rule('Headphones after ten, please.'), sunday('Yoga, then two hours lost in a second-hand bookshop.'), know('will read your rental agreement. All of it.')],
  },
  {
    name: 'Vikram Iyer', age: 28, gender: 'male', job: 'DevOps Engineer', org: 'Cloud company', locality: 'Hinjawadi', budget: 21000, moveIn: '2026-12-10', hasRoom: true,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Regular', food: 'Vegetarian', noise: 'Moderate', yes: ['guests'], interests: ['Filter coffee', 'Keyboards', 'Cricket'],
    bio: 'On call one week a month, so you may hear me muttering at 3 am. I make up for it with proper filter coffee and dosa batter that never runs out.',
    prompts: [fridge('Dosa batter. Always dosa batter.'), chore('Fixing the Wi-Fi before anyone notices.'), dealbreaker('Microwaving filter coffee.')],
  },
  {
    name: 'Tanvi Kulkarni', age: 27, gender: 'female', job: 'Physiotherapist', org: 'Sports clinic', locality: 'Kothrud', budget: 14000, moveIn: '2027-01-10', hasRoom: true,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Vegetarian', noise: 'Quiet', yes: ['pets'], interests: ['Swimming', 'Marathi theatre', 'Cats'],
    bio: 'I share an old Kothrud flat with Chakli, a rescue cat who thinks she pays the rent. Her approval is the final round of the interview.',
    prompts: [dealbreaker('Not liking cats. Chakli will know.'), sunday('Pool at seven, upma at nine, a play in the evening.'), know('will correct your posture at dinner.')],
  },
  {
    name: 'Rohan Joshi', age: 22, gender: 'male', job: 'Engineering Student', org: 'Engineering college', locality: 'Shivajinagar', budget: 9000, moveIn: '2027-01-02', hasRoom: false,
    sleep: 'Night owl', clean: 'Relaxed', cook: 'Rarely', food: 'Any', noise: 'Lively', yes: ['guests', 'parties'], interests: ['Robotics', 'Football', 'Anime'],
    bio: 'Final year, living on canteen vada pav and deadlines. Looking for a cheap room near FC Road where a half-built robot on the desk is acceptable.',
    prompts: [weeknight('Lab, football, instant noodles, regret.'), getAlong('you also start assignments the night before.'), chore('Grocery runs, because I never say no to an outing.')],
  },
  {
    name: 'Pooja Nair', age: 29, gender: 'female', job: 'HR Manager', org: 'Auto components maker', locality: 'Pimple Saudagar', budget: 19000, moveIn: '2027-02-01', hasRoom: false,
    sleep: 'Regular', clean: 'Neat', cook: 'Regular', food: 'Non-veg', noise: 'Moderate', yes: ['guests'], interests: ['Classical dance', 'Baking', 'Crime shows'],
    bio: 'I mediate arguments for a living, so I would rather come home to none. Expect appam on weekends and a shared expense sheet with colour coding.',
    prompts: [rule('Say it out loud. No notes on the fridge.'), fridge('Coconut milk and half a birthday cake.'), chore('Splitting the bills on the first of the month.')],
  },
  {
    name: 'Aditya Singhania', age: 30, gender: 'male', job: 'Investment Associate', org: 'Family office', locality: 'Koregaon Park', budget: 35000, moveIn: '2026-12-18', hasRoom: true,
    sleep: 'Regular', clean: 'Neat', cook: 'Rarely', food: 'Any', noise: 'Moderate', yes: ['drinking', 'guests', 'parties'], interests: ['Tennis', 'Wine', 'Podcasts'],
    bio: 'Large balcony, good speakers, zero cooking skills. The cook comes at seven; the second bedroom opens up when my flatmate moves to Singapore.',
    prompts: [sunday('Tennis, a long brunch, calling my grandmother.'), know('have burnt water. Literally.'), dealbreaker('Cancelling the cook without telling me.')],
  },
  {
    name: 'Meera Varma', age: 26, gender: 'female', job: 'Documentary Editor', org: 'Freelance', locality: 'Aundh', budget: 18000, moveIn: '2027-01-15', hasRoom: false,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Occasional', food: 'Vegan', noise: 'Quiet', yes: ['drinking'], interests: ['Film', 'Birding', 'Cycling'],
    bio: 'I work from home with headphones on and forget daylight exists. A flatmate who knocks and says "have you eaten?" would be ideal.',
    prompts: [fridge('Oat milk, tofu, leftover rajma.'), weeknight('Cutting footage until the street dogs start singing.'), chore('Composting. I have a whole system.')],
  },
  {
    name: 'Siddharth Roy', age: 31, gender: 'male', job: 'Architect', org: 'Design studio', locality: 'Kalyani Nagar', budget: 30000, moveIn: '2027-02-10', hasRoom: false,
    sleep: 'Regular', clean: 'Neat', cook: 'Regular', food: 'Non-veg', noise: 'Quiet', yes: ['drinking', 'guests'], interests: ['Sketching', 'Vinyl', 'Cooking'],
    bio: 'I notice door hinges. Looking for a flat with decent light and someone who will not mind me rearranging the living room once, maybe twice.',
    prompts: [sunday('Records on, slow-cooked kosha mangsho for whoever is home.'), dealbreaker('White tube lights.'), know('carry a measuring tape everywhere.')],
  },
  {
    name: 'Divya Hegde', age: 25, gender: 'female', job: 'Pharma Researcher', org: 'Biotech lab', locality: 'Hadapsar', budget: 15000, moveIn: '2026-12-28', hasRoom: true,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Vegetarian', noise: 'Moderate', yes: ['guests'], interests: ['Trekking', 'Sudoku', 'Yakshagana'],
    bio: 'Lab coat on weekdays, Sahyadri forts on Saturdays. My spare room has a wide window and a shelf I built following a video, badly.',
    prompts: [chore('Labelling jars. Everything has a date on it.'), getAlong('a 5 am trek start sounds fun, not cruel.'), fridge('Kokum, curd and three kinds of chutney.')],
  },
  {
    name: 'Harpreet Singh', age: 27, gender: 'male', job: 'Operations Manager', org: 'Food delivery firm', locality: 'Kharadi', budget: 20000, moveIn: '2027-01-08', hasRoom: true,
    sleep: 'Regular', clean: 'Moderate', cook: 'Regular', food: 'Vegetarian', noise: 'Lively', yes: ['guests', 'pets'], interests: ['Dhol', 'Gym', 'Road trips'],
    bio: 'From Ludhiana with a pressure cooker and loud laughter. There is one room going in my 3BHK, and Sunday rajma-chawal is included in the rent.',
    prompts: [sunday('Gurdwara, then feeding whoever is still in pyjamas.'), chore('Cooking for a crowd. Small portions confuse me.'), dealbreaker('Eating alone in your room every night.')],
  },
  {
    name: 'Zoya Khan', age: 24, gender: 'female', job: 'UX Writer', org: 'Travel app', locality: 'Viman Nagar', budget: 23000, moveIn: '2026-12-22', hasRoom: false,
    sleep: 'Regular', clean: 'Moderate', cook: 'Occasional', food: 'Non-veg', noise: 'Moderate', yes: ['guests', 'pets'], interests: ['Poetry', 'Biryani', 'Film cameras'],
    bio: 'Lucknow manners, Pune rent. I write tiny bits of text for apps and long letters to friends. Moving out because my landlord is selling the flat.',
    prompts: [getAlong('you think chai is a meeting, not a drink.'), know('label leftovers with short poems.'), rule('Guests get the good cups.')],
  },
  {
    name: 'Arjun Reddy', age: 29, gender: 'male', job: 'Mechanical Engineer', org: 'EV manufacturer', locality: 'Chinchwad', budget: 13000, moveIn: '2027-01-20', hasRoom: false,
    sleep: 'Early bird', clean: 'Moderate', cook: 'Regular', food: 'Non-veg', noise: 'Moderate', yes: ['smoking', 'drinking'], interests: ['Motorcycles', 'Gardening', 'Carnatic music'],
    bio: 'Plant shift starts at seven, so my evenings end early. I smoke on the balcony only, and I will fix anything in the flat that has a screw in it.',
    prompts: [chore('Repairs. The toolbox is the first thing I unpack.'), fridge('Gongura pickle that can make you cry.'), dealbreaker('No parking for my bike.')],
  },
  {
    name: 'Ishita Bose', age: 21, gender: 'female', job: 'Design Student', org: 'Design institute', locality: 'Vishrantwadi', budget: 10000, moveIn: '2027-01-04', hasRoom: false,
    sleep: 'Night owl', clean: 'Relaxed', cook: 'Rarely', food: 'Any', noise: 'Lively', yes: ['guests', 'pets'], interests: ['Illustration', 'Thrifting', 'Indie music'],
    bio: 'Third-year student with paint on most of my clothes. I will happily do a mural on one wall if the owner never finds out. Kidding. Mostly.',
    prompts: [sunday('Asleep. Please describe it to me.'), know('collect ticket stubs, buttons and other people\'s chairs.'), chore('Sweeping, since most of the mess is glitter and mine.')],
  },
  {
    name: 'Nikhil Patil', age: 32, gender: 'male', job: 'Secondary School Teacher', org: 'CBSE school', locality: 'Sinhagad Road', budget: 12000, moveIn: '2027-03-01', hasRoom: true,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Vegetarian', noise: 'Quiet', yes: [], interests: ['Astronomy', 'Chess', 'Gardening'],
    bio: 'I teach physics to fourteen-year-olds, so I value silence deeply. The terrace has a telescope; the free room has its own bathroom.',
    prompts: [weeknight('Marking papers, one chess game, lights out by ten.'), rule('Switch off what you are not using.'), getAlong('you would get up at 4 am for a meteor shower.')],
  },
  {
    name: 'Sneha Pillai', age: 28, gender: 'female', job: 'Paediatric Nurse', org: 'Multi-speciality hospital', locality: 'Wanowrie', budget: 14500, moveIn: '2026-12-27', hasRoom: false,
    sleep: 'Regular', clean: 'Neat', cook: 'Occasional', food: 'Non-veg', noise: 'Quiet', yes: ['guests'], interests: ['Knitting', 'Malayalam cinema', 'Walking'],
    bio: 'My shifts rotate, so some days I sleep at noon. All I need is blackout curtains and a flatmate who closes doors softly.',
    prompts: [dealbreaker('Slammed doors at 2 pm after my night shift.'), chore('Restocking the first-aid box.'), sunday('Either a hospital corridor or a two-hour breakfast.')],
  },
  {
    name: 'Dev Chatterjee', age: 26, gender: 'male', job: 'Sound Engineer', org: 'Recording studio', locality: 'Koregaon Park', budget: 27000, moveIn: '2027-01-12', hasRoom: false,
    sleep: 'Night owl', clean: 'Relaxed', cook: 'Occasional', food: 'Non-veg', noise: 'Lively', yes: ['smoking', 'drinking', 'guests', 'parties'], interests: ['Synths', 'Football', 'Street food'],
    bio: 'I come home from gigs when the milkman is arriving. I use headphones, I tidy in bursts, and I know every egg roll stall within five kilometres.',
    prompts: [weeknight('Soundcheck, gig, egg roll, repeat.'), getAlong('silence makes you a bit nervous too.'), know('can tell which of your speakers is dying.')],
  },
  {
    name: 'Lakshmi Raghavan', age: 30, gender: 'female', job: 'Backend Lead', org: 'Payments company', locality: 'Balewadi', budget: 29000, moveIn: '2027-01-18', hasRoom: true,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Vegetarian', noise: 'Quiet', yes: ['pets', 'guests'], interests: ['Veena', 'Running', 'Home automation'],
    bio: 'The lights in this flat obey voice commands and occasionally me. Room available for someone tidy; my old beagle Murugan sleeps eighteen hours a day.',
    prompts: [chore('Morning dog walk, rain or not.'), fridge('Curd rice, emergency curd, backup curd.'), rule('Shoes stay at the door.')],
  },
  {
    name: 'Imran Shaikh', age: 25, gender: 'male', job: 'Chartered Accountant', org: 'Audit firm', locality: 'Camp', budget: 17000, moveIn: '2026-12-16', hasRoom: true,
    sleep: 'Regular', clean: 'Neat', cook: 'Occasional', food: 'Non-veg', noise: 'Moderate', yes: ['guests'], interests: ['Cricket', 'Old Hindi songs', 'Kebabs'],
    bio: 'March is audit season and I become a ghost. The other eleven months I know which Camp bakery has fresh mawa cake, and at what time.',
    prompts: [chore('Anything involving a spreadsheet.'), sunday('Gully cricket, then bun maska with three teas.'), dealbreaker('"I will pay you back later" without a date.')],
  },
  {
    name: 'Kritika Thakur', age: 23, gender: 'female', job: 'Management Trainee', org: 'FMCG company', locality: 'Baner', budget: 18500, moveIn: '2027-01-03', hasRoom: false,
    sleep: 'Regular', clean: 'Moderate', cook: 'Rarely', food: 'Vegetarian', noise: 'Lively', yes: ['drinking', 'guests', 'parties'], interests: ['Salsa', 'Stand-up', 'Hiking'],
    bio: 'Shimla to Pune with one suitcase and a heater I have never needed here. First job, first flat, and I would like to meet people beyond my office lift.',
    prompts: [getAlong('you say yes first and ask for details later.'), weeknight('Salsa class, street momos, video call home.'), know('still find 18 degrees warm.')],
  },
  {
    name: 'Manav Shah', age: 27, gender: 'male', job: 'Startup Founder', org: 'Agri-tech startup', locality: 'Aundh', budget: 21500, moveIn: '2027-01-25', hasRoom: false,
    sleep: 'Early bird', clean: 'Moderate', cook: 'Rarely', food: 'Vegetarian', noise: 'Moderate', yes: ['guests'], interests: ['Farming', 'Biographies', 'Garba'],
    bio: 'I spend half the week visiting farms and return with vegetables nobody ordered. I pay rent on time, and the flat will never run out of tomatoes.',
    prompts: [fridge('Nine kilos of seasonal something.'), chore('Dropping off the recycling on my way out.'), dealbreaker('Throwing food away.')],
  },
  {
    name: 'Ritu Yadav', age: 29, gender: 'female', job: 'Police Sub-Inspector', org: 'State services', locality: 'Shivajinagar', budget: 15500, moveIn: '2027-02-05', hasRoom: true,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Non-veg', noise: 'Moderate', yes: [], interests: ['Boxing', 'Wrestling', 'Old films'],
    bio: 'Long hours, strict about locks, soft about stray puppies. The second room suits someone who wants a safe flat and does not need entertaining.',
    prompts: [rule('Lock both bolts. Both.'), sunday('Boxing practice, then parathas with white butter.'), know('look stern and cry at every film.')],
  },
  {
    name: 'Joel Fernandes', age: 28, gender: 'male', job: 'Pastry Chef', org: 'Boutique bakery', locality: 'Kalyani Nagar', budget: 19500, moveIn: '2026-12-30', hasRoom: false,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Any', noise: 'Moderate', yes: ['drinking', 'guests', 'pets'], interests: ['Sourdough', 'Guitar', 'Football'],
    bio: 'Up at 4 am to make croissants, home by two with the ugly ones. A good oven would make me choose your flat over a better one.',
    prompts: [fridge('Butter. An unreasonable amount of butter.'), getAlong('you are willing to be a dessert tester.'), dealbreaker('Touching the sourdough starter. His name is Pedro.')],
  },
  {
    name: 'Nandini Gowda', age: 22, gender: 'female', job: 'MBA Student', org: 'Business school', locality: 'Lavale', budget: 11000, moveIn: '2027-01-06', hasRoom: false,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Occasional', food: 'Any', noise: 'Moderate', yes: ['drinking', 'guests'], interests: ['Debating', 'Throwball', 'Thrillers'],
    bio: 'Group projects till midnight, filter kaapi till the end of time. I want to live off campus with someone who can talk about anything except placements.',
    prompts: [weeknight('A case study, a call from Amma, a second dinner.'), dealbreaker('Finishing the coffee powder in silence.'), chore('Dusting, while losing an argument on the phone.')],
  },
  {
    name: 'Farhan Qureshi', age: 24, gender: 'male', job: 'Game Developer', org: 'Indie studio', locality: 'Wakad', budget: 16500, moveIn: '2027-01-11', hasRoom: true,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Rarely', food: 'Non-veg', noise: 'Moderate', yes: ['guests', 'pets'], interests: ['Pixel art', 'Table tennis', 'Ramen'],
    bio: 'Two monitors, one very round hamster, and a spare room since my cousin got married. I am building a game where you are the landlord. You lose.',
    prompts: [know('will ask you to playtest at odd hours.'), chore('Assembling furniture without the manual.'), getAlong('you are fine with a hamster called Boss Level.')],
  },
  {
    name: 'Shruti Agarwal', age: 26, gender: 'female', job: 'Consultant', org: 'Strategy firm', locality: 'Kharadi', budget: 28000, moveIn: '2027-02-15', hasRoom: false,
    sleep: 'Regular', clean: 'Neat', cook: 'Rarely', food: 'Vegetarian', noise: 'Quiet', yes: ['drinking'], interests: ['Travel', 'Pilates', 'Crosswords'],
    bio: 'Away at client sites Monday to Thursday, so you basically get a flat to yourself at half price. On Fridays I return with airport chocolate.',
    prompts: [sunday('Crossword, Pilates, aggressively unpacking a suitcase.'), chore('Booking the deep clean every month.'), dealbreaker('Someone else\'s hair in the drain.')],
  },
  {
    name: 'Tenzin Dorjee', age: 27, gender: 'male', job: 'Outdoor Instructor', org: 'Adventure company', locality: 'Pashan', budget: 13500, moveIn: '2027-01-09', hasRoom: false,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Non-veg', noise: 'Quiet', yes: ['guests'], interests: ['Climbing', 'Momos', 'Photography'],
    bio: 'From Dharamshala, now teaching people to trust ropes. I keep very few things, and most of them are drying on the balcony after a trek.',
    prompts: [weeknight('Climbing wall, thukpa, asleep by half past nine.'), chore('Mopping. It counts as a warm-up.'), know('fold momos faster than you can eat them.')],
  },
  {
    name: 'Aditi Bhosale', age: 31, gender: 'female', job: 'Dentist', org: 'Own clinic', locality: 'Kothrud', budget: 20500, moveIn: '2027-02-20', hasRoom: true,
    sleep: 'Regular', clean: 'Neat', cook: 'Occasional', food: 'Non-veg', noise: 'Moderate', yes: ['drinking', 'guests'], interests: ['Classic scooters', 'Cooking shows', 'Badminton'],
    bio: 'My sister moved to Canada and left behind a sunny room and an exercise bike. Free toothbrushes for life, plus unsolicited advice about cola.',
    prompts: [rule('Rinse the mug when you are done. Just rinse it.'), fridge('Solkadhi and cold coffee.'), getAlong('you can laugh at terrible tooth jokes.')],
  },
  {
    name: 'Kiran Das', age: 25, gender: 'non-binary', job: 'Social Worker', org: 'Education NGO', locality: 'Sadashiv Peth', budget: 9500, moveIn: '2026-12-26', hasRoom: false,
    sleep: 'Regular', clean: 'Moderate', cook: 'Regular', food: 'Vegan', noise: 'Moderate', yes: ['guests', 'pets'], interests: ['Community theatre', 'Zines', 'Cycling'],
    bio: 'They/them. I run after-school classes and cycle everywhere. Hoping for a warm, queer-friendly home where people share food and tell the truth.',
    prompts: [getAlong('you treat home as something we build together.'), chore('Cooking dal for everyone on Mondays.'), dealbreaker('Unkind jokes, even "harmless" ones.')],
  },
  {
    name: 'Varun Malhotra', age: 30, gender: 'male', job: 'Sales Manager', org: 'Medical devices firm', locality: 'Magarpatta', budget: 26000, moveIn: '2027-01-30', hasRoom: true,
    sleep: 'Regular', clean: 'Relaxed', cook: 'Rarely', food: 'Non-veg', noise: 'Lively', yes: ['smoking', 'drinking', 'guests', 'parties'], interests: ['Golf', 'F1', 'Barbecue'],
    bio: 'Delhi volume, Pune weather. The living room has a projector for race weekends. Looking for someone who wants a social flat and owns earplugs.',
    prompts: [sunday('Recovering, then marinating things.'), know('talk to delivery agents for ten minutes.'), chore('Hosting. I do all the clearing up after.')],
  },
  {
    name: 'Mridula Saikia', age: 24, gender: 'female', job: 'Journalist', org: 'Digital newsroom', locality: 'Deccan', budget: 14000, moveIn: '2027-01-14', hasRoom: false,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Regular', food: 'Non-veg', noise: 'Moderate', yes: ['smoking', 'guests'], interests: ['Tea', 'Long reads', 'Folk music'],
    bio: 'From Jorhat, so I take tea personally. I cover city news, quit smoking every Monday, and would love a Deccan flat within walking distance of everything.',
    prompts: [fridge('Bamboo shoot pickle. You have been warned.'), weeknight('Chasing one quote until eleven.'), dealbreaker('Tea bags.')],
  },
  {
    name: 'Yash Gaikwad', age: 23, gender: 'male', job: 'Fitness Coach', org: 'Neighbourhood gym', locality: 'Pimpri', budget: 10500, moveIn: '2026-12-19', hasRoom: true,
    sleep: 'Early bird', clean: 'Moderate', cook: 'Regular', food: 'Non-veg', noise: 'Moderate', yes: ['guests'], interests: ['Kabaddi', 'Meal prep', 'Dance reels'],
    bio: 'My first client is at 5:30 am, so I tiptoe like a professional. The free room is small but the rent is too, and eggs are bought by the crate.',
    prompts: [fridge('Forty eggs and one lonely cucumber.'), chore('Carrying the water cans up.'), getAlong('you can handle a motivational speech before breakfast.')],
  },
  {
    name: 'Prerna Jain', age: 28, gender: 'female', job: 'Jewellery Designer', org: 'Own label', locality: 'Bibwewadi', budget: 16000, moveIn: '2027-02-12', hasRoom: false,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Vegetarian', noise: 'Quiet', yes: [], interests: ['Gemstones', 'Meditation', 'Rangoli'],
    bio: 'Jain kitchen, so no onion, garlic or root vegetables at home. If that sounds easy to you, I promise the food is better than you imagine.',
    prompts: [rule('Only vegetarian food in the kitchen.'), sunday('Temple, sketchbook, a very long lunch.'), know('can spot a fake emerald across a room.')],
  },
  {
    name: 'Abhishek Kumar', age: 26, gender: 'male', job: 'UPSC Aspirant and Tutor', org: 'Coaching centre', locality: 'Sadashiv Peth', budget: 8000, moveIn: '2026-12-12', hasRoom: false,
    sleep: 'Early bird', clean: 'Moderate', cook: 'Regular', food: 'Any', noise: 'Quiet', yes: [], interests: ['History', 'Newspapers', 'Litti chokha'],
    bio: 'Patna to the Peths, second attempt in progress. My day runs on a timetable stuck to the wall. I need a table, a fan and very little drama.',
    prompts: [weeknight('Polity notes, dinner, more polity notes.'), chore('Cooking khichdi on days nobody can think.'), dealbreaker('TV on full volume during revision.')],
  },
  {
    name: 'Simran Kaur', age: 27, gender: 'female', job: 'Air Traffic Trainee', org: 'Aviation authority', locality: 'Lohegaon', budget: 17500, moveIn: '2027-01-16', hasRoom: true,
    sleep: 'Regular', clean: 'Neat', cook: 'Occasional', food: 'Any', noise: 'Moderate', yes: ['pets', 'guests'], interests: ['Planes', 'Bhangra', 'Dogs'],
    bio: 'I can name aircraft by engine noise, handy since the flat is near the airport. One room free, rooftop views of every landing, one indie dog.',
    prompts: [know('wave at planes. Every time.'), chore('Keeping a shared calendar nobody asked for.'), dealbreaker('Feeding chocolate to the dog.')],
  },
  {
    name: 'Rahul Menon', age: 32, gender: 'male', job: 'Cardiology Resident', org: 'Teaching hospital', locality: 'Camp', budget: 22500, moveIn: '2027-02-25', hasRoom: false,
    sleep: 'Regular', clean: 'Moderate', cook: 'Rarely', food: 'Non-veg', noise: 'Quiet', yes: ['drinking'], interests: ['Chess', 'Sleep', 'Crime novels'],
    bio: 'Thirty-hour shifts mean I am less a flatmate and more a rumour. I pay in advance, make no mess, and will check your blood pressure for free.',
    prompts: [sunday('On call. If not, unconscious.'), getAlong('you enjoy having a flat to yourself.'), fridge('A single tub of curd and hope.')],
  },
  {
    name: 'Neha Rathore', age: 25, gender: 'female', job: 'Wedding Planner', org: 'Events company', locality: 'Undri', budget: 15000, moveIn: '2027-03-10', hasRoom: false,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Occasional', food: 'Vegetarian', noise: 'Lively', yes: ['drinking', 'guests', 'parties'], interests: ['Flowers', 'Ghoomar', 'Karaoke'],
    bio: 'From Udaipur, so weddings were unavoidable. December to February I am barely home; after that I am planning your birthday whether you like it or not.',
    prompts: [chore('Fresh flowers on the table every week.'), weeknight('Negotiating with a tent supplier in three languages.'), know('cry at strangers\' vows.')],
  },
  {
    name: 'Samuel Lyngdoh', age: 29, gender: 'male', job: 'Music Teacher', org: 'International school', locality: 'Undri', budget: 18000, moveIn: '2027-01-21', hasRoom: true,
    sleep: 'Regular', clean: 'Neat', cook: 'Regular', food: 'Non-veg', noise: 'Lively', yes: ['drinking', 'guests', 'pets'], interests: ['Choirs', 'Blues', 'Pork curry'],
    bio: 'Shillong raised me on rock concerts and rain. The flat has a piano, and the room next to it is free, so a love of scales would help.',
    prompts: [sunday('Choir, then a pot of jadoh for the building.'), rule('Piano stops at nine. No exceptions, even for me.'), getAlong('you hum without noticing.')],
  },
  {
    name: 'Gayatri Mishra', age: 30, gender: 'female', job: 'Assistant Professor', org: 'Social sciences college', locality: 'Deccan', budget: 19000, moveIn: '2027-02-18', hasRoom: false,
    sleep: 'Early bird', clean: 'Relaxed', cook: 'Regular', food: 'Non-veg', noise: 'Quiet', yes: ['guests', 'pets'], interests: ['Economic history', 'Odissi', 'Fish curry'],
    bio: 'Bhubaneswar by birth, buried in books by choice. The mess is paper, never plates. I want a flatmate who will argue about films over dinner.',
    prompts: [know('own eleven hundred books and one good chair.'), chore('All the cooking, if you do all the washing.'), dealbreaker('Borrowing a book and folding the corners.')],
  },
  {
    name: 'Om Jadhav', age: 20, gender: 'male', job: 'Commerce Student', org: 'Arts and commerce college', locality: 'Karve Nagar', budget: 8500, moveIn: '2027-01-07', hasRoom: false,
    sleep: 'Regular', clean: 'Moderate', cook: 'Rarely', food: 'Any', noise: 'Lively', yes: ['guests'], interests: ['Dhol-tasha', 'Cricket', 'Stock market memes'],
    bio: 'From Satara, living away from home for the first time. My mother will phone you. She sends laddoos every month, so it is a fair trade.',
    prompts: [sunday('Cricket, then washing my whites and hoping.'), getAlong('you can teach me to cook one thing properly.'), chore('Dealing with the gas cylinder delivery.')],
  },
  {
    name: 'Alisha D\'Souza', age: 26, gender: 'female', job: 'Marketing Manager', org: 'Beverage brand', locality: 'Koregaon Park', budget: 31000, moveIn: '2026-12-29', hasRoom: true,
    sleep: 'Night owl', clean: 'Moderate', cook: 'Occasional', food: 'Non-veg', noise: 'Lively', yes: ['smoking', 'drinking', 'guests', 'parties'], interests: ['Live music', 'Surfing', 'Cocktails'],
    bio: 'Goan, so the flat has a hammock and the door is usually open. I need someone for the second bedroom who enjoys company on a weeknight.',
    prompts: [fridge('Chouriço, tonic water, seven hot sauces.'), dealbreaker('Passive-aggressive group chats.'), weeknight('A gig, or pretending I will skip the gig.')],
  },
  {
    name: 'Parth Trivedi', age: 24, gender: 'male', job: 'Cybersecurity Analyst', org: 'Security consultancy', locality: 'Hinjawadi', budget: 17000, moveIn: '2027-01-13', hasRoom: false,
    sleep: 'Night owl', clean: 'Neat', cook: 'Occasional', food: 'Vegetarian', noise: 'Quiet', yes: [], interests: ['Puzzles', 'Table tennis', 'Thepla'],
    bio: 'My shift follows US hours, so I work while you sleep and the kettle is already hot when you wake. Your Wi-Fi password is too short, by the way.',
    prompts: [know('use a different password for everything, even the biscuit tin.'), chore('Wiping down the stove every single night.'), fridge('Thepla from home, strictly rationed.')],
  },
  {
    name: 'Bhavna Solanki', age: 29, gender: 'female', job: 'Interior Stylist', org: 'Home decor brand', locality: 'Balewadi', budget: 25500, moveIn: '2027-02-08', hasRoom: false,
    sleep: 'Regular', clean: 'Neat', cook: 'Regular', food: 'Vegan', noise: 'Moderate', yes: ['drinking', 'guests', 'pets'], interests: ['Block printing', 'Flea markets', 'Cats'],
    bio: 'I can make a rented flat look owned using two lamps and a rug. Comes with a cat named Bandhani and a strict ban on plastic flowers.',
    prompts: [dealbreaker('Plastic flowers. I mean it.'), sunday('Flea market by eight, regret over the heavy chair by ten.'), chore('Changing the cushion covers with the season.')],
  },
  {
    name: 'Lalrin Hmar', age: 23, gender: 'non-binary', job: 'Barista', org: 'Speciality cafe', locality: 'Viman Nagar', budget: 12500, moveIn: '2027-01-17', hasRoom: true,
    sleep: 'Regular', clean: 'Neat', cook: 'Occasional', food: 'Non-veg', noise: 'Moderate', yes: ['guests'], interests: ['Latte art', 'K-dramas', 'Skateboarding'],
    bio: 'They/them, from Aizawl. I have a spare room, a hand grinder and a habit of making coffee for anyone who looks sad. Rent is split evenly.',
    prompts: [weeknight('Closing shift, skateboard home, two episodes.'), rule('Tell me if you are upset. I will make coffee.'), getAlong('you cry at K-dramas and admit it.')],
  },
  {
    name: 'Gaurav Bisht', age: 31, gender: 'male', job: 'Army Veteran, Security Lead', org: 'Tech campus', locality: 'Wanowrie', budget: 23500, moveIn: '2027-03-05', hasRoom: false,
    sleep: 'Early bird', clean: 'Neat', cook: 'Regular', food: 'Non-veg', noise: 'Quiet', yes: ['drinking', 'pets'], interests: ['Long walks', 'Military history', 'Dogs'],
    bio: 'Pahadi, punctual, and a better cook than I look. The bed is made by 5:45. I do not expect the same from you, though I will be quietly impressed.',
    prompts: [sunday('Ten kilometres, a newspaper, aloo ke gutke.'), chore('Ironing. Hand me your shirts.'), dealbreaker('Being late and not calling.')],
  },
  {
    name: 'Trisha Banerjee', age: 22, gender: 'female', job: 'Psychology Student', org: 'Liberal arts college', locality: 'Kothrud', budget: 11500, moveIn: '2027-01-19', hasRoom: false,
    sleep: 'Night owl', clean: 'Relaxed', cook: 'Rarely', food: 'Non-veg', noise: 'Moderate', yes: ['guests', 'pets'], interests: ['Murder mysteries', 'Rabindrasangeet', 'Puzzles'],
    bio: 'I promise not to analyse you, at least not out loud. My side of the flat is chaotic and the common room never is. That is the deal I offer.',
    prompts: [getAlong('you enjoy guessing the killer by episode two.'), know('talk to myself before exams.'), chore('Folding laundry while a podcast plays.')],
  },
  {
    name: 'Naveen Prakash', age: 28, gender: 'male', job: 'Urban Planner', org: 'Transport consultancy', locality: 'Swargate', budget: 16500, moveIn: '2027-02-22', hasRoom: true,
    sleep: 'Regular', clean: 'Moderate', cook: 'Regular', food: 'Vegan', noise: 'Moderate', yes: ['guests'], interests: ['Maps', 'Buses', 'Idli'],
    bio: 'I chose this flat because four bus routes and the metro meet outside. The spare room looks onto a neem tree. No car, no regrets.',
    prompts: [fridge('Peanut chutney and cut fruit.'), know('will plan your commute better than your phone does.'), dealbreaker('Parking in front of the gate.')],
  },
  {
    name: 'Anjali Tiwari', age: 27, gender: 'female', job: 'Bank Officer', org: 'Public sector bank', locality: 'Hadapsar', budget: 13000, moveIn: '2027-03-15', hasRoom: false,
    sleep: 'Early bird', clean: 'Moderate', cook: 'Regular', food: 'Vegetarian', noise: 'Moderate', yes: ['guests'], interests: ['Stitching', 'Chaat', 'Cricket'],
    bio: 'Transferred from Varanasi with three weeks of notice. I am learning Marathi from the vegetable seller. Need an easygoing flat near the bus line.',
    prompts: [weeknight('Counter closed, chaat, then one over of highlights.'), chore('Sewing on buttons for the whole building.'), rule('Tell me before relatives arrive. I need time to make snacks.')],
  },
];
