export const THEMES = [
  'Space', 'Seaside', 'Storm', 'Sunset', 'Alpine', 'Loss', 'Faith',
  'Love', 'Nostalgia', 'Earth', 'Revolution', 'Empire', 'Cutting Edge', 'Time',
]; //I literally just picked these off the top of my head, feel free to add more


//date.getTime() is returned in miliseconds

const DAY_MS = 24 * 60 * 60 * 1000; // miliseconds in a day
export function themeForDate(date = new Date()) {
	// date.getTime() = # of miliseconds that have passed since Janurary 1, 1970, UTC
	const day = Math.floor((date.getTime() / DAY_MS));

	return THEMES[day % THEMES.length];
}
