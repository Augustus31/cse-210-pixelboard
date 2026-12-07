/**
 * Enters a saved drawing in today's competition through the Worker (POST /api/submissions).
 * The Worker checks who sends the request with a short token that the user's PDS signs
 * (com.atproto.server.getServiceAuth), so the page never sends its own login to the Worker.
 * @module submission/submission
 */

/* These two values must be the same as in backend/src/lib/serviceAuth.js */
export const SUBMIT_AUDIENCE = 'did:web:pixelboard.cloud';
export const SUBMIT_METHOD = 'cloud.pixelboard.submit';

export const SUBMISSIONS_PATH = '/api/submissions';

/* The token is used at once, so it can expire soon */
const TOKEN_LIFETIME_SECONDS = 60;

/**
 * Asks the user's PDS for a token that the Worker accepts for a submission.
 * @param {(path: string, init?: RequestInit) => Promise<Response>} authFetch - Sends a request
 *   to the user's PDS as the logged-in user
 * @param {number} [now] - In milliseconds
 * @returns {Promise<string>} The token
 */
export async function getSubmitToken(authFetch, now = Date.now()) {
  const query = new URLSearchParams({
    aud: SUBMIT_AUDIENCE,
    lxm: SUBMIT_METHOD,
    exp: String(Math.floor(now / 1000) + TOKEN_LIFETIME_SECONDS),
  });
  let response;
  try {
    response = await authFetch(`/xrpc/com.atproto.server.getServiceAuth?${query}`);
  } catch (cause) {
    throw new Error('Could not reach your PDS. Check your connection and try again.', { cause });
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.token !== 'string') {
    throw new Error('Your PDS did not allow the submission. Log in again and try again.');
  }
  return body.token;
}

/**
 * Sends the drawing to the Worker.
 * @param {Object} options
 * @param {string} options.uri - AT URI of the saved drawing
 * @param {string} options.token - From getSubmitToken()
 * @param {typeof fetch} [options.fetch]
 * @returns {Promise<{isNew: boolean, uri: string, theme: string, themeDate: string,
 *   status: 'waiting'|'paired'}>} `isNew` is false when the drawing was submitted before
 * @throws {Error} With the message of the Worker, for example for another drawing today
 */
export async function sendSubmission({ uri, token, fetch = globalThis.fetch }) {
  let response;
  try {
    response = await fetch(SUBMISSIONS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ uri }),
    });
  } catch (cause) {
    throw new Error('Could not reach Pixelboard. Check your connection and try again.', { cause });
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body?.error === 'string'
      ? body.error : `The submission failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return { ...body, isNew: response.status === 201 };
}

/**
 * Gives the message for the user after a submission.
 * @param {{isNew: boolean, theme: string, status: string}} result - From sendSubmission()
 * @returns {string}
 */
export function submissionMessage({ isNew, theme, status }) {
  const start = isNew ? `Submitted to “${theme}”.` : `Already submitted to “${theme}”.`;
  const end = status === 'paired'
    ? 'It is paired with another drawing for the vote.'
    : 'It waits for another drawing to pair with.';
  return `${start} ${end}`;
}
