import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { createThumbnailCache } from '../src/gallery/thumbnailCache.js';

/** Fake image reads and object URLs. Each test gets its own. */
function fixture({ failFor = [] } = {}) {
  const reads = [];
  const revoked = [];
  let urlCount = 0;
  const cache = createThumbnailCache({
    loadImage: async (imageCid) => {
      reads.push(imageCid);
      if (failFor.includes(imageCid)) throw new Error(`no ${imageCid}`);
      return { png: imageCid };
    },
    createUrl: (blob) => `blob:${++urlCount}:${blob.png}`,
    revokeUrl: (url) => revoked.push(url),
  });
  return { cache, reads, revoked };
}

describe('createThumbnailCache', () => {
  test('gives an object URL for the PNG', async () => {
    const { cache, reads } = fixture();
    assert.equal(await cache.get('cidA'), 'blob:1:cidA');
    assert.deepEqual(reads, ['cidA']);
  });

  test('reads each PNG one time only, also when asked again before it arrives', async () => {
    const { cache, reads } = fixture();
    const [first, second] = await Promise.all([cache.get('cidA'), cache.get('cidA')]);
    const third = await cache.get('cidA');
    assert.equal(first, second);
    assert.equal(first, third);
    assert.deepEqual(reads, ['cidA']);
  });

  test('a failed read rejects and can be tried again', async () => {
    const failFor = ['cidA'];
    const { cache, reads } = fixture({ failFor });
    await assert.rejects(cache.get('cidA'), /no cidA/);
    failFor.length = 0;
    assert.equal(await cache.get('cidA'), 'blob:1:cidA');
    assert.deepEqual(reads, ['cidA', 'cidA']);
  });

  test('clear releases every URL and forgets the PNGs', async () => {
    const { cache, reads, revoked } = fixture();
    await cache.get('cidA');
    await cache.get('cidB');
    cache.clear();
    assert.deepEqual(revoked, ['blob:1:cidA', 'blob:2:cidB']);
    await cache.get('cidA');
    assert.deepEqual(reads, ['cidA', 'cidB', 'cidA']);
  });

  test('a PNG that arrives after clear is released at once and not kept', async () => {
    let finishRead;
    const revoked = [];
    const cache = createThumbnailCache({
      loadImage: () => new Promise((resolve) => { finishRead = resolve; }),
      createUrl: () => 'blob:late',
      revokeUrl: (url) => revoked.push(url),
    });
    const late = cache.get('cidA');
    cache.clear();
    finishRead({ png: 'cidA' });
    await assert.rejects(late, /cleared/);
    assert.deepEqual(revoked, ['blob:late']);
  });
});
