// Selects a submission and whether it is in a pairing yet
const SELECT_SUBMISSION = `
	SELECT submissions.*, EXISTS (
		SELECT 1 FROM pairings
		WHERE submissions.id IN (pairings.submission_one_id, pairings.submission_two_id)
	) AS paired
	FROM submissions`;

/**
 * Finds the submission of a user on a theme date.
 * @param {D1Database} db
 * @param {string} did
 * @param {string} themeDate - UTC date as YYYY-MM-DD
 * @returns {Promise<Object|null>} A row of the submissions table, with `paired` 0 or 1
 */
export function findSubmission(db, did, themeDate) {
	return db
		.prepare(`${SELECT_SUBMISSION} WHERE user_did = ? AND theme_date = ? ORDER BY id LIMIT 1`)
		.bind(did, themeDate)
		.first();
}

/**
 * Adds a submission. Does nothing if the user already has one on this theme date. This is
 * one statement, so two requests at the same time cannot both add one.
 * @param {D1Database} db
 * @param {Object} submission
 * @param {string} submission.did
 * @param {string} submission.uri - AT URI of the drawing
 * @param {string} submission.theme
 * @param {string} submission.themeDate - UTC date as YYYY-MM-DD
 * @returns {Promise<boolean>} Whether a row was added
 */
export async function addSubmission(db, { did, uri, theme, themeDate }) {
	const { meta } = await db
		.prepare(
			`INSERT INTO submissions (theme, theme_date, user_did, board_uri)
			SELECT ?1, ?2, ?3, ?4
			WHERE NOT EXISTS (
				SELECT 1 FROM submissions WHERE user_did = ?3 AND theme_date = ?2
			)
			ON CONFLICT (theme_date, board_uri) DO NOTHING`,
		)
		.bind(theme, themeDate, did, uri)
		.run();
	return meta.changes > 0;
}
