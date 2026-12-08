import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSubmitToken, sendSubmission, submissionMessage,
  SUBMIT_AUDIENCE, SUBMIT_METHOD, SUBMISSIONS_PATH,
} from '../src/submission/submission.js';

const URI = 'at://did:plc:aaaaaaaaaaaaaaaaaaaaaaaa/cloud.pixelboard.imageBoard/3abc';

/** Records the calls and gives one answer. */
function fakeFetch(answer) {
  const calls = [];
  async function fetch(path, init) {
    calls.push({ path, init });
    if (answer instanceof Error) throw answer;
    return answer;
  }
  return { fetch, calls };
}

describe('getSubmitToken', () => {
  test('asks the PDS for a token for the Worker and the submit action', async () => {
    const { fetch, calls } = fakeFetch(Response.json({ token: 'abc' }));
    const now = Date.UTC(2026, 11, 6, 12);

    assert.equal(await getSubmitToken(fetch, now), 'abc');
    const url = new URL(calls[0].path, 'https://pds.example');
    assert.equal(url.pathname, '/xrpc/com.atproto.server.getServiceAuth');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      aud: SUBMIT_AUDIENCE,
      lxm: SUBMIT_METHOD,
      exp: String(now / 1000 + 60),
    });
  });

  test('uses the same audience and action as the Worker', () => {
    assert.equal(SUBMIT_AUDIENCE, 'did:web:pixelboard.cloud');
    assert.equal(SUBMIT_METHOD, 'cloud.pixelboard.submit');
  });

  test('gives a readable error when the PDS says no', async () => {
    const { fetch } = fakeFetch(Response.json({ error: 'InvalidToken' }, { status: 401 }));
    await assert.rejects(getSubmitToken(fetch), /did not allow the submission/);
  });

  test('gives a readable error when the answer has no token', async () => {
    const { fetch } = fakeFetch(Response.json({}));
    await assert.rejects(getSubmitToken(fetch), /did not allow the submission/);
  });

  test('gives a readable error when the PDS cannot be reached', async () => {
    const { fetch } = fakeFetch(new TypeError('Failed to fetch'));
    await assert.rejects(getSubmitToken(fetch), /Could not reach your PDS/);
  });
});

describe('sendSubmission', () => {
  test('posts the drawing link with the token', async () => {
    const body = { uri: URI, theme: 'Space', themeDate: '2026-12-06', status: 'waiting' };
    const { fetch, calls } = fakeFetch(Response.json(body, { status: 201 }));

    const result = await sendSubmission({ uri: URI, token: 'abc', fetch });
    assert.deepEqual(result, { ...body, isNew: true });
    assert.equal(calls[0].path, SUBMISSIONS_PATH);
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.headers.Authorization, 'Bearer abc');
    assert.deepEqual(JSON.parse(calls[0].init.body), { uri: URI });
  });

  test('marks a drawing that was submitted before (HTTP 200)', async () => {
    const body = { uri: URI, theme: 'Space', themeDate: '2026-12-06', status: 'paired' };
    const { fetch } = fakeFetch(Response.json(body, { status: 200 }));
    assert.equal((await sendSubmission({ uri: URI, token: 'abc', fetch })).isNew, false);
  });

  test('shows the message of the Worker', async () => {
    const error = { error: 'You already submitted another drawing today.' };
    const { fetch } = fakeFetch(Response.json(error, { status: 409 }));
    await assert.rejects(
      sendSubmission({ uri: URI, token: 'abc', fetch }),
      { message: 'You already submitted another drawing today.' },
    );
  });

  test('gives the HTTP status when the answer is not JSON', async () => {
    const { fetch } = fakeFetch(new Response('Bad gateway', { status: 502 }));
    await assert.rejects(
      sendSubmission({ uri: URI, token: 'abc', fetch }),
      { message: 'The submission failed (HTTP 502).' },
    );
  });

  test('gives a readable error when the Worker cannot be reached', async () => {
    const { fetch } = fakeFetch(new TypeError('Failed to fetch'));
    await assert.rejects(
      sendSubmission({ uri: URI, token: 'abc', fetch }),
      /Could not reach Pixelboard/,
    );
  });
});

describe('submissionMessage', () => {
  test('a new waiting submission', () => {
    assert.equal(
      submissionMessage({ isNew: true, theme: 'Space', status: 'waiting' }),
      'Submitted to “Space”. It waits for another drawing to pair with.',
    );
  });

  test('a submission that was paired', () => {
    assert.equal(
      submissionMessage({ isNew: false, theme: 'Storm', status: 'paired' }),
      'Already submitted to “Storm”. It is paired with another drawing for the vote.',
    );
  });
});
