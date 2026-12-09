/**
 * Pairs a submission with a waiting one of the same theme date. The pairing row has no `post`
 * yet: the bot (issue 27) posts the pairings that have none.
 *
 * This is one statement, so two submissions at the same time cannot both take the same
 * waiting submission, and a submission cannot get two pairings.
 * @param {D1Database} db
 * @param {Object} submission - A row of the submissions table
 * @param {number} submission.id
 * @param {string} submission.theme_date - UTC date as YYYY-MM-DD
 * @param {string} submission.user_did
 * @returns {Promise<boolean>} Whether a pairing was added
 */
export async function pairSubmission(db, { id, theme, theme_date: themeDate, user_did: did }) {
	const { meta } = await db
		.prepare(
			`INSERT INTO pairings (submission_one_id, submission_two_id)
			SELECT waiting.id, ?1 FROM submissions AS waiting
			WHERE waiting.theme_date = ?2
        AND waiting.theme = ?4
				AND waiting.id <> ?1
				AND waiting.user_did <> ?3
				AND NOT EXISTS (
					SELECT 1 FROM pairings
					WHERE waiting.id IN (pairings.submission_one_id, pairings.submission_two_id)
				)
				AND NOT EXISTS (
					SELECT 1 FROM pairings
					WHERE ?1 IN (pairings.submission_one_id, pairings.submission_two_id)
				)
			-- The submission that waited the longest goes first
			ORDER BY waiting.id
			LIMIT 1`,
		)
		.bind(id, themeDate, did, theme)
		.run();
	return meta.changes > 0;
}
