// Dev-only tests, run with `npm test`.
import assert from 'node:assert/strict';
import { mergeFeed } from './feedMerge';

const item = (id: string, v = 1) => ({ profile: { id }, v });
const isDemo = (id: string) => id.startsWith('demo');
const ids = (list: { profile: { id: string } }[]) => list.map(i => i.profile.id);

export const tests: Record<string, () => void> = {
  'new real people go after existing real people, before demo'() {
    const merged = mergeFeed([item('r1'), item('r2'), item('demo1')], [item('r1'), item('r2'), item('r3'), item('demo1')], 'r1', isDemo);
    assert.deepEqual(ids(merged), ['r1', 'r2', 'r3', 'demo1']);
  },
  'the current card never changes, even when it is a demo person'() {
    const merged = mergeFeed([item('r1'), item('demo1'), item('demo2')], [item('r9'), item('demo1'), item('demo2')], 'demo1', isDemo);
    // r1 was decided and is gone; r9 is new and must not jump ahead of demo1
    assert.equal(merged[0].profile.id, 'demo1');
    assert.deepEqual(ids(merged), ['demo1', 'r9', 'demo2']);
  },
  'the current card stays even if the refresh no longer has it'() {
    const merged = mergeFeed([item('r1'), item('r2')], [item('r2')], 'r1', isDemo);
    assert.deepEqual(ids(merged), ['r1', 'r2']);
  },
  'people gone from the feed are dropped; data is refreshed'() {
    const merged = mergeFeed([item('r1'), item('r2', 1)], [item('r2', 2)], 'r2', isDemo);
    assert.deepEqual(ids(merged), ['r2']);
    assert.equal(merged[0].v, 2);
  },
  'empty screen takes the fresh feed with real people first'() {
    assert.deepEqual(ids(mergeFeed([], [item('r1'), item('demo1')], null, isDemo)), ['r1', 'demo1']);
  },
};
