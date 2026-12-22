// Checks the demo flatmates. Run with: npm run check:demo
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';

const CHECKED = 5000;

async function load(demoMode) {
  process.env.VITE_DEMO_MODE = demoMode; // process env wins over .env
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  try {
    return {
      data: await server.ssrLoadModule('/src/data/sampleData.ts'),
      corridors: await server.ssrLoadModule('/src/data/corridors.ts'),
      openers: await server.ssrLoadModule('/src/components/messaging/openers.ts'),
    };
  } finally {
    await server.close();
  }
}

const { data, corridors, openers } = await load('true');
const { getDemoPerson, getDemoRecord, getDemoProfile, getDemoLifestyle, getDemoPrompts, demoId, demoIndexFromId, isSampleId } = data;

// 1. The first 50 are exactly the hand-written people from before (scripts/fixtures/demo-first-50.json).
const baseline = JSON.parse(readFileSync('scripts/fixtures/demo-first-50.json', 'utf8'));
assert.equal(baseline.length, 50);
baseline.forEach((before, i) => {
  const now = getDemoPerson(i);
  assert.deepEqual(JSON.parse(JSON.stringify(now)), before, `person ${i} changed`);
});

// 2. Indexes 0-4999: valid, unique, deterministic, and findable by ID.
const people = [];
for (let i = 0; i < CHECKED; i++) {
  const r = getDemoPerson(i);
  const { profile: p, lifestyle: l, prompts } = r;
  const who = `#${i} ${p.name}`;
  assert.equal(p.id, demoId(i), `${who}: ID format`);
  assert.equal(p.id, '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0'), `${who}: ID format`);
  assert.ok(isSampleId(p.id), `${who}: demo ID prefix`);
  assert.equal(demoIndexFromId(p.id), i, `${who}: index from ID`);
  assert.ok(Number.isInteger(p.age) && p.age >= 20 && p.age <= 32, `${who}: age 20-32 (got ${p.age})`);
  assert.ok(p.budget >= 8000 && p.budget <= 35000, `${who}: budget 8000-35000 (got ${p.budget})`);
  assert.ok(!p.is_verified && !p.identity_verified, `${who}: no ID verification`);
  assert.equal(p.face_verification_status, 'verified', `${who}: counts as face verified`);
  assert.ok(existsSync(`public${p.image_url}`), `${who}: portrait ${p.image_url} exists`);
  assert.ok(p.name && p.about && p.locality && p.profession && p.move_in_date, `${who}: no empty fields`);
  assert.equal(l.profile_id, p.id, `${who}: lifestyle belongs to them`);
  assert.equal(prompts.length, 3, `${who}: three prompts`);
  assert.equal(new Set(prompts.map(q => q.question)).size, 3, `${who}: three different prompts`);
  assert.equal(openers.getOpeners(p, l).length, 3, `${who}: three openers`);
  if (i >= 50) {
    // Bios agree with the person's details.
    assert.ok(p.about.includes(p.locality), `${who}: bio names the locality`);
    assert.equal(/spare room|free room/.test(p.about), p.has_room, `${who}: bio agrees with has_room`);
    assert.ok(!/I smoke/.test(p.about) || l.smoking, `${who}: bio says smoker but isn't`);
    assert.ok(!/Pets are very welcome/.test(p.about) || l.pets, `${who}: bio welcomes pets but pets is false`);
    assert.ok(!/vegetarian/.test(p.about) || l.food_preference === 'Vegetarian', `${who}: bio diet`);
    assert.ok(!/I'm vegan/.test(p.about) || l.food_preference === 'Vegan', `${who}: bio diet`);
    assert.ok(!/rarely have guests/.test(p.about) || !l.guests, `${who}: bio guests`);
    assert.ok(!/house party/.test(p.about) || l.parties, `${who}: bio parties`);
    assert.ok(!/early riser|up by six/.test(p.about) || l.sleep_schedule === 'Early bird', `${who}: bio sleep`);
    assert.ok(!/night owl|after eleven/.test(p.about) || l.sleep_schedule === 'Night owl', `${who}: bio sleep`);
    assert.ok(!/college|classes|student|MBA|engineering|M\.Sc|studying/.test(p.about) || p.age <= 25, `${who}: students are 20-25`);
    assert.ok(!(l.parties && l.noise_tolerance === 'Quiet'), `${who}: quiet people don't throw parties`);
  }
  people.push(r);
}

const ids = new Set(people.map(r => r.profile.id));
assert.equal(ids.size, CHECKED, 'unique IDs');

// Same index, same person: rebuilt from scratch (past the module cache) and looked up by ID.
const fresh = await load('true');
for (const i of [0, 49, 50, 51, 777, 4999, 123456]) {
  assert.deepEqual(fresh.data.getDemoPerson(i), getDemoPerson(i), `#${i} is the same every time`);
  const id = demoId(i);
  assert.deepEqual(getDemoRecord(id), getDemoPerson(i), `#${i} by ID`);
  assert.deepEqual(getDemoProfile(id), getDemoPerson(i).profile);
  assert.deepEqual(getDemoLifestyle(id), getDemoPerson(i).lifestyle);
  assert.deepEqual(getDemoPrompts(id), getDemoPerson(i).prompts);
}
for (const bad of [null, '', 'abc', '00000000-0000-4000-8000-000000000000', '00000000-0000-4000-8000-12345', '11111111-0000-4000-8000-000000000001']) {
  assert.equal(getDemoRecord(bad), null, `no person for ${bad}`);
}

// Variety: nobody shares a name, bio or portrait with someone close by.
const WINDOW = 20;
for (let i = 50; i < CHECKED; i++) {
  for (let j = Math.max(0, i - WINDOW); j < i; j++) {
    const a = people[i].profile;
    const b = people[j].profile;
    assert.notEqual(a.name, b.name, `#${i} and #${j} share the name ${a.name}`);
    assert.notEqual(a.about, b.about, `#${i} and #${j} share a bio`);
    assert.notEqual(a.image_url, b.image_url, `#${i} and #${j} share a portrait`);
  }
}
assert.equal(new Set(people.map(r => r.profile.about)).size, CHECKED, 'every bio is unique');

// Portraits match gender: each one keeps the gender it had in the first 50.
const portraitGender = new Map(people.slice(0, 50).map(r => [r.profile.image_url, r.profile.gender]));
for (const { profile: p } of people) assert.equal(portraitGender.get(p.image_url), p.gender, `${p.name}: portrait matches gender`);

// Coverage: every corridor locality, ~40% with a room.
const localities = new Set(people.map(r => r.profile.locality));
for (const loc of corridors.MICRO_CORRIDORS.flatMap(c => c.localities)) assert.ok(localities.has(loc), `someone lives in ${loc}`);
const withRoom = people.filter(r => r.profile.has_room).length / CHECKED;
assert.ok(withRoom > 0.35 && withRoom < 0.45, `about 40% have a room (got ${(withRoom * 100).toFixed(1)}%)`);

// 3. Demo mode off: nobody.
const off = (await load('false')).data;
for (const i of [0, 1, 49, 50, 5000]) assert.equal(off.getDemoPerson(i), null, `no person #${i} when demo mode is off`);
assert.equal(off.getDemoProfile(demoId(3)), null);
assert.deepEqual(off.getDemoPrompts(demoId(3)), []);

console.log(
  `Demo data OK: first 50 unchanged; ${CHECKED} people with unique IDs, valid ranges and portraits; ` +
    `${localities.size} localities, ${(withRoom * 100).toFixed(1)}% with a room; none when demo mode is off.`
);
