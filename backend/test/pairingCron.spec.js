import {
  applyD1Migrations, createExecutionContext, createScheduledController, env,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';
import { MAX_WAITING_PER_RUN, pairWaitingSubmissions } from '../src/lib/pairingCron.js';
import { pairSubmission } from '../src/lib/pairings.js';
import { roundKey } from '../src/lib/themes.js';

vi.mock('../src/lib/postPairings.js', () => ({ postPendingPairings: vi.fn(async () => 0) }));

const DATE = new Date('2026-12-07T00:01:00Z');
const DAY = roundKey(DATE);

beforeEach(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pairings'),
    env.DB.prepare('DELETE FROM userstats'),
    env.DB.prepare('DELETE FROM submissions'),
  ]);
});

async function add(id, did = `did:example:user${id}`, day = DAY) {
  await env.DB.prepare(`
    INSERT INTO submissions (id, theme, theme_date, user_did, board_uri)
    VALUES (?, 'Space', ?, ?, ?)
  `).bind(id, day, did, `at://${did}/cloud.pixelboard.imageBoard/${id}`).run();
}

async function pairs() {
  return (await env.DB.prepare('SELECT * FROM pairings ORDER BY id').all()).results;
}

describe('pairing cron', () => {
  it('reports database failures to the scheduler instead of hiding them', async () => {
    const db = { prepare() { throw new Error('database unavailable'); } };
    await expect(pairWaitingSubmissions(db, DATE)).rejects.toThrow('database unavailable');
  });

  it('does nothing when the queue is empty or only one user waits', async () => {
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(0);
    await add(1);
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(0);
    expect(await pairs()).toEqual([]);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM submissions').first()).toEqual({ n: 1 });
  });

  it('pairs oldest submissions, leaves an odd entry, and can run repeatedly', async () => {
    for (const id of [5, 4, 3, 2, 1]) await add(id);
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(2);
    expect((await pairs()).map(p => [p.submission_one_id, p.submission_two_id]))
      .toEqual([[2, 1], [4, 3]]);
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(0);
    expect((await pairs()).every(p => p.post === null && p.done === 0)).toBe(true);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM userstats').first()).toEqual({ n: 0 });
  });

  it('never matches the same user to themselves', async () => {
    await add(1, 'did:example:alice');
    await add(2, 'did:example:alice');
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(0);
    await add(3, 'did:example:bob');
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(1);
    expect(await pairs()).toMatchObject([{ submission_one_id: 3, submission_two_id: 1 }]);
  });

  it('excludes yesterday without deleting submissions or changing stats', async () => {
    await add(1, undefined, roundKey(new Date('2026-12-06T00:01:00Z')));
    await add(2, undefined, roundKey(new Date('2026-12-06T00:01:00Z')));
    await add(3);
    await add(4);
    await env.DB.prepare('INSERT INTO userstats (user_did, wins) VALUES (?, 2)')
      .bind('did:example:user1').run();
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(1);
    expect(await pairs()).toMatchObject([{ submission_one_id: 4, submission_two_id: 3 }]);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM submissions').first()).toEqual({ n: 4 });
    expect(await env.DB.prepare('SELECT wins, losses FROM userstats').first())
      .toEqual({ wins: 2, losses: 0 });
  });

  it('does not reuse either participant of a completed pairing', async () => {
    for (let id = 1; id <= 4; id++) await add(id);
    await env.DB.prepare(`
      INSERT INTO pairings (submission_one_id, submission_two_id, done) VALUES (2, 1, 1)
    `).run();
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(1);
    expect(await pairs()).toHaveLength(2);
    expect((await pairs())[1]).toMatchObject({ submission_one_id: 4, submission_two_id: 3 });
  });

  it('safely overlaps another cron run and immediate submission pairing', async () => {
    for (let id = 1; id <= 8; id++) await add(id);
    const submission = await env.DB.prepare('SELECT * FROM submissions WHERE id = 8').first();
    await Promise.all([
      pairWaitingSubmissions(env.DB, DATE),
      pairWaitingSubmissions(env.DB, DATE),
      pairSubmission(env.DB, submission),
    ]);
    const rows = await pairs();
    const ids = rows.flatMap(p => [p.submission_one_id, p.submission_two_id]);
    expect(rows).toHaveLength(4);
    expect(new Set(ids).size).toBe(8);
  });

  it('bounds the candidate scan and processes remaining entries on the next run', async () => {
    for (let id = 1; id <= MAX_WAITING_PER_RUN + 2; id++) await add(id);
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(MAX_WAITING_PER_RUN / 2);
    expect(await pairWaitingSubmissions(env.DB, DATE)).toBe(1);
  });

  it('runs the pairing function from the actual scheduled handler', async () => {
    await add(1);
    await add(2);
    const controller = createScheduledController({
      scheduledTime: DATE.getTime(), cron: '*/5 * * * *',
    });
    const ctx = createExecutionContext();
    await worker.scheduled(controller, env, ctx);
    await waitOnExecutionContext(ctx);
    expect(await pairs()).toHaveLength(1);
  });
});
