import { themeForDate } from './lib/themes.js';
import { isValidDid } from '@atproto/syntax';

import { getUserStats } from './lib/stats.js';

export function getTheme() {
	return Response.json({ theme: themeForDate() });
}

export async function getStats(env, encodedDid) {
  let did;
  try {
    did = decodeURIComponent(encodedDid);
  } catch {
    return Response.json({ error: 'Invalid DID' }, { status: 400 });
  }

	if (!isValidDid(did)) {
		return Response.json({ error: 'Invalid DID' }, { status: 400 });
	}
	const stats = await getUserStats(env.DB, did);
	return Response.json(stats);
}
