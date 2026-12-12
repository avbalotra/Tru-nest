// Dev-only tests, run with `npm test`.
import assert from 'node:assert/strict';
import { batchSummary, pathFromPhotoUrl, planSlots, progressText, unusedPaths } from './slots';

const E = ['', '', '', '', '', ''];
const U = 'user-1';
const url = (file: string, owner = U) => `https://x.supabase.co/storage/v1/object/public/profile-photos/${owner}/${file}?v=1`;

export const tests: Record<string, () => void> = {
  '6 photos into an empty gallery fill slots 1-6 in order'() {
    assert.deepEqual(planSlots(E, 6), { targets: [0, 1, 2, 3, 4, 5], leftOut: 0 });
  },
  '3 photos into a gallery with gaps use only the gaps, in order'() {
    assert.deepEqual(planSlots(['a', '', 'c', '', '', 'f'], 3), { targets: [1, 3, 4], leftOut: 0 });
  },
  '8 chosen: 6 fit, 2 left out'() {
    assert.deepEqual(planSlots(E, 8), { targets: [0, 1, 2, 3, 4, 5], leftOut: 2 });
  },
  '4 already filled and 5 chosen: 2 added, 3 left out, nothing replaced'() {
    assert.deepEqual(planSlots(['a', 'b', '', 'd', '', 'f'], 5), { targets: [2, 4], leftOut: 3 });
  },
  'from a clicked slot: first goes there, the rest to the next empty slots, then earlier ones'() {
    assert.deepEqual(planSlots(E, 3, [], 3).targets, [3, 4, 5]);
    assert.deepEqual(planSlots(E, 4, [], 3).targets, [3, 4, 5, 0]);
    assert.deepEqual(planSlots(['a', '', '', 'd', '', ''], 2, [], 2).targets, [2, 4]);
  },
  'all full: nothing added'() {
    assert.deepEqual(planSlots(['a', 'b', 'c', 'd', 'e', 'f'], 3), { targets: [], leftOut: 3 });
  },
  'slots still uploading or failed count as taken'() {
    assert.deepEqual(planSlots(E, 6, [0, 2]).targets, [1, 3, 4, 5]);
  },
  'path comes from the URL, only inside the person’s own folder'() {
    assert.equal(pathFromPhotoUrl(url('photo_1.webp'), U), `${U}/photo_1.webp`);
    assert.equal(pathFromPhotoUrl(url('abc.jpg'), U), `${U}/abc.jpg`);
    assert.equal(pathFromPhotoUrl(url('abc.jpg', 'someone-else'), U), null);
    assert.equal(pathFromPhotoUrl('https://images.example.com/a.jpg', U), null);
    assert.equal(pathFromPhotoUrl(url('../x/abc.jpg'), U), null);
    assert.equal(pathFromPhotoUrl('', U), null);
  },
  'never delete a file another slot still shows (old swapped photo_<n> files)'() {
    // slot 2 shows photo_1.webp after an old swap; removing a second copy must keep it
    const remaining = ['', url('photo_1.webp'), url('photo_3.webp'), '', '', ''];
    assert.deepEqual(unusedPaths([url('photo_1.webp').replace('v=1', 'v=2')], remaining, U), []);
    assert.deepEqual(unusedPaths([url('photo_2.webp')], remaining, U), [`${U}/photo_2.webp`]);
  },
  'messages'() {
    assert.equal(batchSummary(4, 2), 'Added 4 photos. 2 were left out because you can have 6.');
    assert.equal(batchSummary(1, 0), 'Added 1 photo.');
    assert.equal(batchSummary(5, 0, 1), 'Added 5 photos. 1 photo couldn’t be uploaded.');
    assert.equal(progressText(2, 6), 'Uploading 3 of 6…');
    assert.equal(progressText(6, 6), 'Uploading 6 of 6…');
  },
};
