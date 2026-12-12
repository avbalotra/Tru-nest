// Dev-only tests, run with `npm test`.
import assert from 'node:assert/strict';
import { validateOnboardingStep, type OnboardingValues } from './onboardingValidation';

const TODAY = '2026-12-12';
const complete: OnboardingValues = {
  name: 'Asha',
  profession: 'Engineer',
  locality: 'Baner · Balewadi',
  budget: '22000',
  dateOfBirth: '1999-05-01',
  moveInDate: TODAY,
  myVibe: ['Early Riser'],
  whatIWant: ['Non-Smoker'],
  threeWords: ['Calm', 'Techie', 'Foodie'],
  photos: ['a', 'b', 'c', 'd', 'e', 'f'],
  about: 'Hi',
};
const fields = (step: number, v: Partial<OnboardingValues>) =>
  validateOnboardingStep(step, { ...complete, ...v }, TODAY).map(i => i.field);

export const tests: Record<string, () => void> = {
  'a complete profile passes every step'() {
    for (const step of [1, 2, 3]) assert.deepEqual(fields(step, {}), []);
  },
  'step 1 lists every missing field at once, including date of birth'() {
    assert.deepEqual(fields(1, { name: ' ', profession: '', locality: '', budget: '0', dateOfBirth: '', moveInDate: '' }), [
      'name', 'profession', 'locality', 'budget', 'dateOfBirth', 'moveInDate',
    ]);
  },
  'move-in date: past rejected (incl. the old 2026-12-01 default), today accepted'() {
    assert.deepEqual(fields(1, { moveInDate: '2026-12-01' }), ['moveInDate']);
    assert.deepEqual(fields(1, { moveInDate: '2026-12-11' }), ['moveInDate']);
    assert.deepEqual(fields(1, { moveInDate: TODAY }), []);
    assert.deepEqual(fields(1, { moveInDate: '2027-01-15' }), []);
  },
  'date of birth: under 16 rejected'() {
    assert.deepEqual(fields(1, { dateOfBirth: '2015-01-01' }), ['dateOfBirth']);
    assert.deepEqual(fields(1, { dateOfBirth: '2010-12-12' }), []);
  },
  'step 2 needs a vibe and a want; dealbreakers optional'() {
    assert.deepEqual(fields(2, { myVibe: [], whatIWant: [] }), ['myVibe', 'whatIWant']);
  },
  'step 3 says how many are missing'() {
    const issues = validateOnboardingStep(3, { ...complete, threeWords: ['Calm'], photos: ['a', 'b', '', 'c', 'd', ''], about: '' }, TODAY);
    assert.deepEqual(issues.map(i => i.message), ['Pick 2 more words (1/3).', 'Add 2 more photos (4/6).', 'Write a short bio.']);
    const one = validateOnboardingStep(3, { ...complete, photos: ['a', 'b', 'c', 'd', 'e', ''] }, TODAY);
    assert.equal(one[0].message, 'Add 1 more photo (5/6).');
  },
};
