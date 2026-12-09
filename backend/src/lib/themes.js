export const THEMES = [
  'Space', 'Seaside', 'Storm', 'Sunset', 'Alpine', 'Loss', 'Faith',
  'Love', 'Nostalgia', 'Earth', 'Revolution', 'Empire', 'Cutting Edge', 'Time',
]; //I literally just picked these off the top of my head, feel free to add more

const DAY_MINUTES = 24 * 60;

/**
 * How long one round (one theme, one submission per user) lasts.
 * DAY_MINUTES gives one theme per UTC day. For testing, 10 gives a new theme every 10 minutes.
 */
export const ROUND_MINUTES = DAY_MINUTES;
export const ROUND_MS = ROUND_MINUTES * 60 * 1000;

/**
 * The round a moment belongs to, as stored in the theme_date column.
 * Daily rounds give the UTC date (YYYY-MM-DD); shorter rounds give the UTC start
 * of the round (YYYY-MM-DDTHH:MM).
 * @param {Date} [date]
 * @returns {string}
 */
export function roundKey(date = new Date()) {
	if (ROUND_MINUTES === DAY_MINUTES) return date.toISOString().slice(0, 10);
	const start = Math.floor(date.getTime() / ROUND_MS) * ROUND_MS;
	return new Date(start).toISOString().slice(0, 16);
}

export function themeForDate(date = new Date()) {
	// date.getTime() = # of miliseconds that have passed since Janurary 1, 1970, UTC
	const round = Math.floor(date.getTime() / ROUND_MS);

	return THEMES[round % THEMES.length];
}
