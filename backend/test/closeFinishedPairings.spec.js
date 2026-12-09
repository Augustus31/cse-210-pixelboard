import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { closeFinishedPairings } from '../src/lib/cron.js';
import { clearDatabase, addSubmission, addPairing } from './helpers/db.js';

const ALICE = 'did:plc:alice';
const BOB = 'did:plc:bob';

/** A thread like getPostThread returns: the bot's Vote 1 reply, with Vote 2 under it. */
function thread(votesOne, votesTwo) {
  const reply = (text, likeCount, replies = []) => ({
    post: { author: { did: env.BOT_DID }, record: { text }, likeCount },
    replies,
  });
  return { thread: { replies: [reply('Vote 1', votesOne, [reply('Vote 2', votesTwo)])] } };
}

/** Makes Bluesky answer with these vote counts. */
function fakeVotes(votesOne, votesTwo) {
  const fetchMock = vi.fn(async () => Response.json(thread(votesOne, votesTwo)));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function getPairing(id) {
  return env.DB.prepare('SELECT * FROM pairings WHERE id = ?').bind(id).first();
}

async function getStats(did) {
  return env.DB.prepare('SELECT wins, losses FROM userstats WHERE user_did = ?').bind(did).first();
}

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}); // keep the output clean
  vi.spyOn(console, 'log').mockImplementation(() => {});
  await clearDatabase();
  await addSubmission(1, ALICE);
  await addSubmission(2, BOB);
  await addPairing(1, 1, 2, { hoursAgo: 25 });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('closeFinishedPairings', () => {
  it('records submission one as the winner and updates stats', async () => {
    fakeVotes(3, 1);

    await closeFinishedPairings(env);

    const pairing = await getPairing(1);
    expect(pairing.done).toBe(1);
    expect(pairing.winner_submission_id).toBe(1);
    expect(await getStats(ALICE)).toEqual({ wins: 1, losses: 0 });
    expect(await getStats(BOB)).toEqual({ wins: 0, losses: 1 });
  });

  it('records submission two as the winner and updates stats', async () => {
    fakeVotes(0, 2);

    await closeFinishedPairings(env);

    expect((await getPairing(1)).winner_submission_id).toBe(2);
    expect(await getStats(BOB)).toEqual({ wins: 1, losses: 0 });
    expect(await getStats(ALICE)).toEqual({ wins: 0, losses: 1 });
  });

  it('closes a tie with no winner and no stats change', async () => {
    fakeVotes(2, 2);

    await closeFinishedPairings(env);

    const pairing = await getPairing(1);
    expect(pairing.done).toBe(1);
    expect(pairing.winner_submission_id).toBe(null);
    expect(await getStats(ALICE)).toBe(null);
  });

  it('does not count a pairing twice', async () => {
    fakeVotes(1, 0);

    await closeFinishedPairings(env);
    await closeFinishedPairings(env);

    expect(await getStats(ALICE)).toEqual({ wins: 1, losses: 0 });
  });

  it("asks Bluesky for the pairing's post", async () => {
    const fetchMock = fakeVotes(1, 0);
    const { post } = await getPairing(1);

    await closeFinishedPairings(env);

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/xrpc/app.bsky.feed.getPostThread');
    expect(url.searchParams.get('uri')).toBe(post);
  });

  it('ignores replies that are not from the bot', async () => {
    const fake = thread(5, 0);
    fake.thread.replies[0].post.author.did = 'did:plc:someone-else';
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(fake)));

    await closeFinishedPairings(env);

    expect((await getPairing(1)).done).toBe(0);
  });

  it('leaves the pairing open if Bluesky fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 500 })));

    await closeFinishedPairings(env);

    expect((await getPairing(1)).done).toBe(0);
    expect(await getStats(ALICE)).toBe(null);
  });

  it('still closes other pairings when one fails', async () => {
    await addSubmission(3, 'did:plc:carol');
    await addSubmission(4, 'did:plc:dave');
    await addPairing(2, 3, 4, { hoursAgo: 26 }); // older, so it runs first
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response('down', { status: 500 })) // pairing 2 fails
      .mockResolvedValueOnce(Response.json(thread(1, 0)))); // pairing 1 works

    await closeFinishedPairings(env);

    expect((await getPairing(2)).done).toBe(0);
    expect((await getPairing(1)).done).toBe(1);
  });
});
