import { pairSubmission } from './pairings.js';
import { roundKey } from './themes.js';

// One selection plus at most 10 pairing attempts, leaving room for the other cron work.
export const MAX_WAITING_PER_RUN = 10;

/**
 * Tries to pair today's oldest waiting submissions using the submission API's pairing logic.
 * Keeps older/unmatched submissions and stats unchanged. Does not post games or close them.
 * @param {D1Database} db
 * @param {Date} [date] - A moment in the round to process
 * @returns {Promise<number>} Number of new pairings
 */
export async function pairWaitingSubmissions(db, date = new Date()) {
  const { results } = await db.prepare(`
    SELECT s.* FROM submissions s
    WHERE s.theme_date = ?
      AND NOT EXISTS (
        SELECT 1 FROM pairings p
        WHERE s.id IN (p.submission_one_id, p.submission_two_id)
      )
    ORDER BY s.id
    LIMIT ?
  `).bind(roundKey(date), MAX_WAITING_PER_RUN).all();

  let created = 0;
  for (const submission of results) {
    // The shared function checks again atomically, including if another request paired it.
    if (await pairSubmission(db, submission)) created += 1;
  }
  return created;
}
