// Checks the demo flatmates. Run with: npm run check:demo
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';

async function load(demoMode) {
  process.env.VITE_DEMO_MODE = demoMode; // process env wins over .env
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  try {
    return await server.ssrLoadModule('/src/data/sampleData.ts');
  } finally {
    await server.close();
  }
}

const on = await load('true');
const { SAMPLE_PROFILES: people, SAMPLE_LIFESTYLES: lifestyles, DEMO_PROMPTS: prompts, isSampleId } = on;

assert.equal(people.length, 50, 'exactly 50 profiles');
assert.equal(lifestyles.length, 50, 'exactly 50 lifestyles');
for (const key of ['id', 'name', 'about', 'image_url']) {
  assert.equal(new Set(people.map(p => p[key])).size, 50, `unique ${key}`);
}
assert.equal(new Set(people.map(p => readFileSync(`public${p.image_url}`, 'utf8'))).size, 50, 'unique portraits');

for (const p of people) {
  assert.ok(isSampleId(p.id), `${p.name}: demo ID prefix`);
  assert.ok(p.age >= 20 && p.age <= 32, `${p.name}: adult aged 20-32`);
  assert.ok(p.budget >= 8000 && p.budget <= 35000, `${p.name}: budget range`);
  assert.ok(!p.is_verified && !p.identity_verified, `${p.name}: no ID verification`);
  assert.equal(p.face_verification_status, 'verified', `${p.name}: counts as face verified`);
  assert.ok(existsSync(`public${p.image_url}`), `${p.name}: portrait exists`);
  assert.equal(lifestyles.filter(l => l.profile_id === p.id).length, 1, `${p.name}: one lifestyle`);
  assert.equal(prompts[p.id]?.length, 3, `${p.name}: three prompts`);
}
const withRoom = people.filter(p => p.has_room).length;
assert.ok(withRoom >= 18 && withRoom <= 22, `about 40% have a room (got ${withRoom})`);

const off = await load('false');
assert.equal(off.SAMPLE_PROFILES.length, 0, 'no demo people when demo mode is off');
assert.equal(off.SAMPLE_LIFESTYLES.length, 0);

console.log(`Demo data OK: 50 people, ${withRoom} with a room, none when demo mode is off.`);
