import { themeForDate } from './lib/themes.js';

export function getTheme() {
	return Response.json({ theme: themeForDate() });
}
