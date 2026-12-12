// Dev-only tests for the upload queue with a mocked service. Run with `npm test`.
import assert from 'node:assert/strict';
import { PhotoUploadQueue, type PhotoService, type SavedInfo } from './uploadQueue';
import { PhotoFileError } from './preparePhoto';

const file = (name: string) => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/jpeg' });
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
async function until(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await tick(5);
  }
}

function setup(opts: { photos?: string[]; upload?: (f: File) => Promise<string>; save?: (p: string[]) => Promise<boolean>; concurrency?: number } = {}) {
  let photos = opts.photos ?? ['', '', '', '', '', ''];
  const saves: string[][] = [];
  const removed: string[][] = [];
  const revoked: string[] = [];
  let active = 0;
  let maxActive = 0;
  const saved: { photos: string[]; info: SavedInfo }[] = [];
  const service: PhotoService = {
    upload: async f => {
      active++;
      maxActive = Math.max(maxActive, active);
      try {
        return await (opts.upload ? opts.upload(f) : Promise.resolve(`https://cdn/${f.name}`));
      } finally {
        active--;
      }
    },
    save: async p => {
      saves.push([...p]);
      return opts.save ? opts.save(p) : true;
    },
    removeFiles: async paths => {
      removed.push(paths);
    },
  };
  const queue = new PhotoUploadQueue({
    service,
    userId: 'u1',
    getPhotos: () => photos,
    onPhotos: p => (photos = p),
    onSaved: (p, info) => {
      photos = p;
      saved.push({ photos: p, info });
    },
    concurrency: opts.concurrency ?? 3,
    createPreview: f => `blob:${f.name}`,
    revokePreview: u => revoked.push(u),
  });
  return { queue, saves, saved, removed, revoked, getPhotos: () => photos, maxActive: () => maxActive };
}

export const tests: Record<string, () => Promise<void>> = {
  async '6 files finishing in random order land in the right slots with ONE database write'() {
    const delays: Record<string, number> = { 'a.jpg': 60, 'b.jpg': 5, 'c.jpg': 40, 'd.jpg': 1, 'e.jpg': 25, 'f.jpg': 10 };
    const t = setup({ upload: f => tick(delays[f.name]).then(() => `https://cdn/${f.name}`), concurrency: 3 });
    const plan = t.queue.addFiles(['a', 'b', 'c', 'd', 'e', 'f'].map(n => file(`${n}.jpg`)));
    assert.deepEqual(plan.targets, [0, 1, 2, 3, 4, 5]);
    assert.ok(t.queue.busy);
    await until(() => t.saved.length === 1);
    assert.equal(t.saves.length, 1, 'exactly one write');
    assert.deepEqual(t.saves[0], ['a', 'b', 'c', 'd', 'e', 'f'].map(n => `https://cdn/${n}.jpg`));
    assert.ok(t.maxActive() <= 3, `at most 3 at a time (saw ${t.maxActive()})`);
    assert.deepEqual(t.saved[0].info, { mainChanged: true, mainAdded: true, allFilled: true, added: 6 });
    assert.equal(t.revoked.length, 6, 'previews revoked');
    assert.equal(t.queue.busy, false);
  },

  async 'existing photos are kept and never replaced by a batch'() {
    const t = setup({ photos: ['A', '', 'C', '', '', ''] });
    t.queue.addFiles([file('x.jpg'), file('y.jpg')]);
    await until(() => t.saved.length === 1);
    assert.deepEqual(t.saves[0], ['A', 'https://cdn/x.jpg', 'C', 'https://cdn/y.jpg', '', '']);
    assert.equal(t.saved[0].info.mainChanged, false, 'slot 1 unchanged: face check stays');
  },

  async 'file 3 failing: the others are kept and saved; the failed one keeps its slot with the reason'() {
    const t = setup({
      upload: async f => {
        if (f.name === 'c.jpg') throw new PhotoFileError('c.jpg: This iPhone photo format isn’t supported here.', false);
        return `https://cdn/${f.name}`;
      },
    });
    t.queue.addFiles(['a', 'b', 'c', 'd'].map(n => file(`${n}.jpg`)));
    await until(() => t.saved.length === 1);
    assert.deepEqual(t.saves[0], ['https://cdn/a.jpg', 'https://cdn/b.jpg', '', 'https://cdn/d.jpg', '', '']);
    const failed = t.queue.getState().items;
    assert.equal(failed.length, 1);
    assert.equal(failed[0].slot, 2);
    assert.equal(failed[0].status, 'failed');
    assert.match(failed[0].error!, /c\.jpg/);
    assert.equal(failed[0].retryable, false);
    // the failed slot stays reserved for the next batch
    assert.deepEqual(t.queue.addFiles([file('z.jpg')]).targets, [4]);
  },

  async 'retrying the failed one fills its slot with one more write'() {
    let failOnce = true;
    const t = setup({
      upload: async f => {
        if (f.name === 'c.jpg' && failOnce) {
          failOnce = false;
          throw new Error('Network down');
        }
        return `https://cdn/${f.name}`;
      },
    });
    t.queue.addFiles(['a', 'b', 'c'].map(n => file(`${n}.jpg`)));
    await until(() => t.saved.length === 1);
    const [failed] = t.queue.getState().items;
    assert.equal(failed.retryable, true);
    t.queue.retry(failed.id);
    await until(() => t.saved.length === 2);
    assert.equal(t.saves.length, 2);
    assert.deepEqual(t.saves[1].slice(0, 3), ['https://cdn/a.jpg', 'https://cdn/b.jpg', 'https://cdn/c.jpg']);
    assert.equal(t.queue.getState().items.length, 0);
  },

  async 'removing a failed photo frees its slot'() {
    const t = setup({ upload: async f => { if (f.name === 'b.jpg') throw new Error('x'); return `https://cdn/${f.name}`; } });
    t.queue.addFiles([file('a.jpg'), file('b.jpg')]);
    await until(() => t.saved.length === 1);
    t.queue.remove(t.queue.getState().items[0].id);
    assert.equal(t.queue.getState().items.length, 0);
    assert.ok(t.revoked.includes('blob:b.jpg'));
    assert.deepEqual(t.queue.addFiles([file('c.jpg')]).targets, [1]);
  },

  async 'a failed database save shows an error, stays busy, and Retry saves the same photos'() {
    let fail = true;
    const t = setup({ save: async () => !fail });
    t.queue.addFiles([file('a.jpg'), file('b.jpg')]);
    await until(() => t.queue.getState().saveError !== null);
    assert.equal(t.saved.length, 0, 'not reported as saved');
    assert.ok(t.queue.busy, 'Continue/Save stay blocked');
    assert.match(t.queue.getState().saveError!, /couldn’t save/);
    fail = false;
    t.queue.retrySave();
    await until(() => t.saved.length === 1);
    assert.deepEqual(t.saves[1], t.saves[0]);
    assert.equal(t.queue.busy, false);
  },

  async 'discarding an unsaved batch restores the gallery'() {
    const t = setup({ photos: ['A', '', '', '', '', ''], save: async () => false });
    t.queue.addFiles([file('a.jpg')]);
    await until(() => t.queue.getState().saveError !== null);
    assert.equal(t.getPhotos()[1], 'https://cdn/a.jpg', 'shown while unsaved');
    t.queue.discardUnsaved();
    assert.deepEqual(t.getPhotos(), ['A', '', '', '', '', '']);
    assert.equal(t.queue.busy, false);
  },

  async 'replacing a filled slot deletes the old file only if no other slot uses it'() {
    const old = 'https://x.supabase.co/storage/v1/object/public/profile-photos/u1/photo_2.webp?v=1';
    const t = setup({ photos: ['A', old, '', '', '', ''] });
    t.queue.replace(1, file('n.jpg'));
    await until(() => t.saved.length === 1);
    await tick(5);
    assert.deepEqual(t.saves[0][1], 'https://cdn/n.jpg');
    assert.deepEqual(t.removed, [['u1/photo_2.webp']]);
  },
};
