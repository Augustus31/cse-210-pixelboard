import { createVotingPost } from '../bsky-bot.js';

/**
 * Publishes one unposted game, including pairings created during user submission.
 * @param {object} env - Worker DB binding and bot credentials
 * @param {object} [options]
 * @param {number|null} [options.submissionId] - Limit immediate posting to this submission's game
 * @param {Function} [options.post] - Bot function; injectable for tests
 * @returns {Promise<number>} Number of games published (0 or 1)
 */
export async function postPendingPairings(env, {
  submissionId = null, post = createVotingPost,
} = {}) {
  const row = await env.DB.prepare(`
    SELECT p.id, a.theme, a.board_uri AS one_uri, b.board_uri AS two_uri
    FROM pairings p
    JOIN submissions a ON a.id = p.submission_one_id
    JOIN submissions b ON b.id = p.submission_two_id
    WHERE p.post IS NULL AND p.done = 0 AND p.post_in_progress = 0
      AND (? IS NULL OR a.id = ? OR b.id = ?)
    ORDER BY p.id LIMIT 1
  `).bind(submissionId, submissionId, submissionId).first();
  if (!row) return 0;
  // Only the caller that claims this game may invoke the bot.
  const claim = await env.DB.prepare(`
    UPDATE pairings SET post_in_progress = 1
    WHERE id = ? AND post IS NULL AND done = 0 AND post_in_progress = 0
  `).bind(row.id).run();
  if (claim.meta.changes === 0) return 0;

  try {
    const result = await post(env, row.one_uri, row.two_uri, row.theme);
    if (typeof result?.postUri !== 'string' || !result.postUri.startsWith('at://')) {
      throw new Error('Bot did not return a valid post URI.');
    }
    await env.DB.prepare('UPDATE pairings SET post = ?, post_in_progress = 0 WHERE id = ?')
      .bind(result.postUri, row.id).run();
    return 1;
  } catch (error) {
    // Allow a later attempt. Recovery after partially published threads is out of scope.
    await env.DB.prepare('UPDATE pairings SET post_in_progress = 0 WHERE id = ?')
      .bind(row.id).run();
    throw error;
  }
}
