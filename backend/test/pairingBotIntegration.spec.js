import {
  applyD1Migrations, createExecutionContext, createScheduledController, env,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import worker from '../src/index.js';
import { pairSubmission } from '../src/lib/pairings.js';
import { roundKey } from '../src/lib/themes.js';


const TINY_PNG = Uint8Array.from(
  atob(
    `iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAA 
    DUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==`),
  (char) => char.charCodeAt(0),
);

const mocks = vi.hoisted(() => ({
  login: vi.fn(), uploadBlob: vi.fn(), post: vi.fn(), submit: vi.fn(),
}));
vi.mock('../src/submit.js', () => ({ submit: mocks.submit }));
// Keep the team's actual bot functions; replace only the external Bluesky client.
vi.mock('@atproto/api', () => ({
  AtpAgent: class { constructor() { return mocks; } },
  RichText: class {
    constructor({ text }) { this.text = text; }
    async detectFacets() {}
  },
}));
beforeEach(async () => {
  vi.resetAllMocks();
  mocks.login.mockResolvedValue({});
  mocks.uploadBlob.mockResolvedValue({ data: { blob: { ref: 'image' } } });
  let count = 0;
  mocks.post.mockImplementation(async () => {
    count += 1;
    return { uri: `at://bot/post/${count}`, cid: `cid${count}` };
  });
  vi.stubGlobal('fetch', vi.fn(async url => {
    const path = new URL(url).pathname;
    if (path.includes('getBlob')) return new Response(TINY_PNG);
    if (path.includes('getRecord')) return Response.json({ value: {
      image: { ref: { $link: 'image-cid' } },
    } });
    return Response.json({ service: [{
      id: '#atproto_pds', serviceEndpoint: 'https://pds.example',
    }] });
  }));
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pairings'), env.DB.prepare('DELETE FROM submissions'),
  ]);
  for (const id of [1, 2]) {
    await env.DB.prepare(`INSERT INTO submissions
      (id, theme, theme_date, user_did, board_uri) VALUES (?, 'Space', ?, ?, ?)`)
      .bind(id, roundKey(new Date('2026-12-07T12:00:00Z')), `did:example:user${id}`, `at://did:example:user${id}/cloud.pixelboard.imageBoard/art`)
      .run();
  }
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it.each(['immediate', 'waiting'])('posts a %s pairing through the team bot', async mode => {
  if (mode === 'immediate') {
    await env.DB.prepare(`INSERT INTO pairings (submission_one_id, submission_two_id)
      VALUES (1, 2)`).run();
  }
  const controller = createScheduledController({
    scheduledTime: Date.parse('2026-12-07T12:00:00Z'),
  });
  const ctx = createExecutionContext();
  const bindings = { DB: env.DB, BSKY_HANDLE: 'test-bot', BSKY_APP_PASSWORD: 'test-only' };
  await worker.scheduled(controller, bindings, ctx);
  await waitOnExecutionContext(ctx);
  expect(mocks.login).toHaveBeenCalledWith({ identifier: 'test-bot', password: 'test-only' });
  expect(mocks.uploadBlob).toHaveBeenCalledTimes(2);
  expect(mocks.post).toHaveBeenCalledTimes(3);
  expect(mocks.post.mock.calls[0][0].embed.images).toHaveLength(2);
  expect(mocks.post.mock.calls[1][0].text).toBe('Vote 1');
  expect(mocks.post.mock.calls[2][0].text).toBe('Vote 2');
  expect((await env.DB.prepare('SELECT post FROM pairings').first()).post).toBe('at://bot/post/1');
  await worker.scheduled(controller, bindings, createExecutionContext());
  expect(mocks.post).toHaveBeenCalledTimes(3);
});


async function submitPaired() {
  mocks.submit.mockImplementation(async () => {
    const submission = await env.DB.prepare('SELECT * FROM submissions WHERE id = 2').first();
    await pairSubmission(env.DB, submission);
    return { isNew: true, submission: { ...submission, paired: 1 } };
  });
  const ctx = createExecutionContext();
  const response = await worker.fetch(new Request('https://example.com/api/submissions', { method: 'POST' }), {
    DB: env.DB, BSKY_HANDLE: 'test-bot', BSKY_APP_PASSWORD: 'test-only',
  }, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

it('publishes immediately through the submission route without invoking cron', async () => {
  const response = await submitPaired();
  expect(response.status).toBe(201);
  expect((await response.json()).status).toBe('paired');
  expect(mocks.post).toHaveBeenCalledTimes(3);
  expect((await env.DB.prepare('SELECT post FROM pairings').first()).post).toBe('at://bot/post/1');
  await submitPaired();
  expect(mocks.post).toHaveBeenCalledTimes(3);
});

it('keeps a successful submission when posting fails and lets cron publish it later', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.post.mockRejectedValueOnce(new Error('Bluesky temporarily unavailable'));
  expect((await submitPaired()).status).toBe(201);
  expect((await env.DB.prepare('SELECT post FROM pairings').first()).post).toBeNull();
  await worker.scheduled(createScheduledController({
    scheduledTime: Date.parse('2026-12-07T12:00:00Z'),
  }), { DB: env.DB, BSKY_HANDLE: 'test-bot', BSKY_APP_PASSWORD: 'test-only' });
  expect((await env.DB.prepare('SELECT post FROM pairings').first()).post).toBe('at://bot/post/1');
});

it('does not call the bot for an unmatched submission', async () => {
  mocks.submit.mockResolvedValue({ isNew: true, submission: {
    id: 1, board_uri: 'at://drawing', theme: 'Space', theme_date: '2026-12-07', paired: 0,
  } });
  const response = await worker.fetch(
    new Request('https://example.com/api/submissions', { method: 'POST' }), env,
  );
  expect((await response.json()).status).toBe('waiting');
  expect(mocks.post).not.toHaveBeenCalled();
});

it('cron skips a game while the immediate submission is posting it', async () => {
  let started;
  let release;
  const entered = new Promise(resolve => { started = resolve; });
  const continueLogin = new Promise(resolve => { release = resolve; });
  mocks.login.mockImplementation(async () => { started(); await continueLogin; });
  const immediate = submitPaired();
  await entered;
  try {
    await worker.scheduled(createScheduledController({
      scheduledTime: Date.parse('2026-12-07T12:00:00Z'),
    }), { DB: env.DB, BSKY_HANDLE: 'test-bot', BSKY_APP_PASSWORD: 'test-only' });
    expect(mocks.login).toHaveBeenCalledTimes(1);
    expect(mocks.post).not.toHaveBeenCalled();
  } finally {
    release();
    await immediate;
  }
  expect(mocks.post).toHaveBeenCalledTimes(3);
  expect(await env.DB.prepare('SELECT post, post_claimed_at FROM pairings').first())
    .toEqual({ post: 'at://bot/post/1', post_claimed_at: null });
});
