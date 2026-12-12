// Dev-only tests, run with `npm test`.
import assert from 'node:assert/strict';
import { formatLastActive } from './lastActive';

const NOW = Date.parse('2026-12-12T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60000;

export const tests: Record<string, () => void> = {
  'hidden or missing status shows nothing'() {
    assert.equal(formatLastActive(null, NOW), null);
    assert.equal(formatLastActive(undefined, NOW), null);
    assert.equal(formatLastActive('nonsense', NOW), null);
  },
  'within 5 minutes is Active now'() {
    assert.equal(formatLastActive(ago(0), NOW), 'Active now');
    assert.equal(formatLastActive(ago(4 * MIN), NOW), 'Active now');
    assert.equal(formatLastActive(new Date(NOW + 30000).toISOString(), NOW), 'Active now'); // clock skew
  },
  'minutes, hours, days'() {
    assert.equal(formatLastActive(ago(12 * MIN), NOW), 'Active 12m ago');
    assert.equal(formatLastActive(ago(2 * 60 * MIN + 5 * MIN), NOW), 'Active 2h ago');
    assert.equal(formatLastActive(ago(3 * 24 * 60 * MIN), NOW), 'Active 3d ago');
  },
  'older than 30 days shows nothing'() {
    assert.equal(formatLastActive(ago(31 * 24 * 60 * MIN), NOW), null);
  },
};
