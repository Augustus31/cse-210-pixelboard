import { applyD1Migrations, env } from "cloudflare:test";
// empties database between test runs
export async function clearDatabase() {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
	await env.DB.batch([
		env.DB.prepare("DELETE FROM userstats"),
		env.DB.prepare("DELETE FROM pairings"),
		env.DB.prepare("DELETE FROM submissions"),
	]);
}

/** Adds a submission by `did` with the given id. */
export async function addSubmission(id, did) {
	await env.DB.prepare(`
		INSERT INTO submissions (id, theme, theme_date, user_did, board_uri)
		VALUES (?, 'Storm', '2026-12-05', ?, ?)
	`).bind(id, did, `at://${did}/cloud.pixelboard.imageBoard/${id}`).run();
}

/**
 * Adds a pairing between two submissions.
 * @param {number} id
 * @param {number} oneId - submission_one_id
 * @param {number} twoId - submission_two_id
 * @param {object} options
 * @param {number} options.hoursAgo - how long ago it was paired
 * @param {string|null} [options.post] - the bot's post URI (null = never posted)
 * @param {0|1} [options.done]
 */
export async function addPairing(id, oneId, twoId, { hoursAgo, post = `at://bot/post/${id}`, done = 0 }) {
	await env.DB.prepare(`
		INSERT INTO pairings (id, submission_one_id, submission_two_id, paired_at, post, done)
		VALUES (?, ?, ?, datetime('now', ?), ?, ?)
	`).bind(id, oneId, twoId, `-${hoursAgo} hours`, post, done).run();
}
