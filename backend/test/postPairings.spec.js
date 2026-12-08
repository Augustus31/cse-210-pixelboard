import { applyD1Migrations, env } from 'cloudflare:test';
import { beforeEach, expect, it, vi } from 'vitest';
import { postPendingPairings } from '../src/lib/postPairings.js';

beforeEach(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pairings'), env.DB.prepare('DELETE FROM submissions'),
  ]);
});
async function seed() {
  for (const id of [1, 2]) {
    await env.DB.prepare(`INSERT INTO submissions
      (id, theme, theme_date, user_did, board_uri) VALUES (?, 'Space', '2026-12-07', ?, ?)`)
      .bind(id, `did:example:user${id}`, `at://did:example:user${id}/cloud.pixelboard.imageBoard/art`)
      .run();
  }
  await env.DB.prepare(`INSERT INTO pairings (id, submission_one_id, submission_two_id)
    VALUES (1, 1, 2)`).run();
}
it('does nothing for an empty queue', async () => {
  const post = vi.fn();
  expect(await postPendingPairings(env, { post })).toBe(0);
  expect(post).not.toHaveBeenCalled();
});
it('passes the real bot signature and stores the main URI for an existing pairing', async () => {
  await seed();
  const post = vi.fn(async () => ({ postUri: 'at://bot/post/game' }));
  expect(await postPendingPairings(env, { post })).toBe(1);
  expect(post).toHaveBeenCalledWith(env,
    'at://did:example:user1/cloud.pixelboard.imageBoard/art',
    'at://did:example:user2/cloud.pixelboard.imageBoard/art', 'Space');
  expect((await env.DB.prepare('SELECT * FROM pairings').first()).post).toBe('at://bot/post/game');
  expect(await postPendingPairings(env, { post })).toBe(0);
  expect(post).toHaveBeenCalledTimes(1);
});
it('keeps a failed game pending', async () => {
  await seed();
  const post = vi.fn(async () => { throw new Error('bot unavailable'); });
  await expect(postPendingPairings(env, { post })).rejects.toThrow('bot unavailable');
  expect((await env.DB.prepare('SELECT post FROM pairings').first()).post).toBeNull();
});
it('rejects a missing post URI without marking a game as posted', async () => {
  await seed();
  await expect(postPendingPairings(env, { post: async () => ({}) }))
    .rejects.toThrow('valid post URI');
  expect((await env.DB.prepare('SELECT post FROM pairings').first()).post).toBeNull();
});
it('skips finished games', async () => {
  await seed();
  await env.DB.prepare('UPDATE pairings SET done = 1').run();
  expect(await postPendingPairings(env, { post: vi.fn() })).toBe(0);
});

it('targets the submitting game instead of another older pending game', async () => {
  await seed();
  for (const id of [3, 4]) {
    await env.DB.prepare(`INSERT INTO submissions
      (id, theme, theme_date, user_did, board_uri) VALUES (?, 'Space', '2026-12-07', ?, ?)`)
      .bind(id, `did:example:user${id}`, `at://did:example:user${id}/cloud.pixelboard.imageBoard/art`)
      .run();
  }
  await env.DB.prepare(`INSERT INTO pairings (id, submission_one_id, submission_two_id)
    VALUES (2, 3, 4)`).run();
  const post = vi.fn(async () => ({ postUri: 'at://bot/post/new' }));
  expect(await postPendingPairings(env, { post, submissionId: 4 })).toBe(1);
  expect((await env.DB.prepare('SELECT post FROM pairings WHERE id = 1').first()).post).toBeNull();
  expect((await env.DB.prepare('SELECT post FROM pairings WHERE id = 2').first()).post)
    .toBe('at://bot/post/new');
});


it('only one concurrent caller can invoke the bot for a game', async () => {
  await seed();
  let started;
  let release;
  const entered = new Promise(resolve => { started = resolve; });
  const complete = new Promise(resolve => { release = resolve; });
  const post = vi.fn(async () => {
    started();
    await complete;
    return { postUri: 'at://bot/post/claimed' };
  });
  const immediate = postPendingPairings(env, { post, submissionId: 2 });
  await entered;
  try {
    expect((await env.DB.prepare('SELECT post_in_progress FROM pairings').first())
      .post_in_progress).toBe(1);
    expect(await postPendingPairings(env, { post })).toBe(0);
    expect(await postPendingPairings(env, { post, submissionId: 1 })).toBe(0);
    expect(post).toHaveBeenCalledTimes(1);
  } finally {
    release();
    await immediate;
  }
  expect(await env.DB.prepare('SELECT post, post_in_progress FROM pairings').first())
    .toEqual({ post: 'at://bot/post/claimed', post_in_progress: 0 });
});

it('guards the claim atomically even when callers selected the same pending row', async () => {
  await seed();
  const realDB = env.DB;
  let selected = 0;
  let release;
  const bothSelected = new Promise(resolve => { release = resolve; });
  const db = { prepare(sql) {
    if (!sql.trimStart().startsWith('SELECT p.id')) return realDB.prepare(sql);
    return { bind(...args) { return { async first() {
      const row = await realDB.prepare(sql).bind(...args).first();
      selected += 1;
      if (selected === 2) release();
      await bothSelected;
      return row;
    } }; } };
  } };
  const post = vi.fn(async () => ({ postUri: 'at://bot/post/atomic' }));
  expect(await Promise.all([
    postPendingPairings({ DB: db }, { post }), postPendingPairings({ DB: db }, { post }),
  ])).toEqual(expect.arrayContaining([0, 1]));
  expect(post).toHaveBeenCalledTimes(1);
});

it('releases the claim after an error so the next run can attempt posting', async () => {
  await seed();
  const post = vi.fn().mockRejectedValueOnce(new Error('bot unavailable'))
    .mockResolvedValueOnce({ postUri: 'at://bot/post/recovered' });
  await expect(postPendingPairings(env, { post })).rejects.toThrow('bot unavailable');
  expect(await env.DB.prepare('SELECT post, post_in_progress FROM pairings').first())
    .toEqual({ post: null, post_in_progress: 0 });
  expect(await postPendingPairings(env, { post })).toBe(1);
});
