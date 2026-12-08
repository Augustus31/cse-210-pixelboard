import { createVotingPost } from '../bsky-bot.js';

export const MAX_POSTS_PER_RUN = 3;
export const CLAIM_MINUTES = 15;
export const MAX_ATTEMPTS = 5;

/**
 * Publishes one unposted game, including pairings created during user submission.
 * @param {object} env - Worker DB binding and bot credentials
 * @param {object} [options]
 * @param {number|null} [options.submissionId] - Limit immediate posting to this submission's game
 * @param {Function} [options.post] - Bot function; injectable for tests
 * @returns {Promise<number>} Number of games published (0 or 1)
 */
export async function postPendingPairings(env, {
  submissionId = null, post = createVotingPost, limit = MAX_POSTS_PER_RUN,
} = {}) {
  const { results } = await env.DB.prepare(`
    SELECT p.id, a.theme, a.board_uri AS one_uri, b.board_uri AS two_uri
    FROM pairings p
    JOIN submissions a ON a.id = p.submission_one_id
    JOIN submissions b ON b.id = p.submission_two_id
    WHERE p.post IS NULL AND p.done = 0 AND p.post_attempts < ?
      AND (p.post_claimed_at IS NULL OR p.post_claimed_at < datetime('now', ?))
      AND (? IS NULL OR a.id = ? OR b.id = ?)
    ORDER BY p.post_attempts, p.id
    LIMIT ?
  `).bind(MAX_ATTEMPTS, `-${CLAIM_MINUTES} minutes`,
    submissionId, submissionId, submissionId, limit).all();

  let posted = 0;
  for (const row of results) {
    try {
      if (await postOne(env, row, post)) posted += 1;
    } catch (error) {
      console.error(`Could not post pairing ${row.id}:`, error);
    }
  }
  return posted;
}

async function postOne(env, row, post) {
  const claim = await env.DB.prepare(`
    UPDATE pairings SET post_claimed_at = datetime('now'), post_attempts = post_attempts + 1
    WHERE id = ? AND post IS NULL AND done = 0
      AND (post_claimed_at IS NULL OR post_claimed_at < datetime('now', ?))
  `).bind(row.id, `-${CLAIM_MINUTES} minutes`).run();
  if (claim.meta.changes === 0) return false;

  try {
    const result = await post(env, row.one_uri, row.two_uri, row.theme);
    if (typeof result?.postUri !== 'string' || !result.postUri.startsWith('at://')) {
      throw new Error('Bot did not return a valid post URI.');
    }
    await env.DB.prepare('UPDATE pairings SET post = ?, post_claimed_at = NULL WHERE id = ?')
      .bind(result.postUri, row.id).run();
    return true;
  } catch (error) {
    await env.DB.prepare('UPDATE pairings SET post_claimed_at = NULL WHERE id = ?')
      .bind(row.id).run();
    throw error;
  }
}
