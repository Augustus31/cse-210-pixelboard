/**
 * Gets a player's wins and losses. A player with no finished games has 0 and 0.
 * @param {D1Database} db
 * @param {string} did
 * @returns {Promise<{wins: number, losses: number}>}
 */
export async function getUserStats(db, did) {
	const row = await db
		.prepare('SELECT wins, losses FROM userstats WHERE user_did = ?')
		.bind(did)
		.first();
	return { wins: row?.wins ?? 0, losses: row?.losses ?? 0 };
}
