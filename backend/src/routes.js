import { HttpError } from './lib/httpError.js';
import { themeForDate } from './lib/themes.js';
import { getUserStats } from './lib/stats.js';
import { submit } from './submit.js';
import { isValidDid } from '@atproto/syntax';
import { postPendingPairings } from './lib/postPairings.js';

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

export async function postSubmission(request, env) {
	try {
		const { isNew, submission } = await submit(request, env.DB);
		if (submission.paired) {
			try {
				await postPendingPairings(env, { submissionId: submission.id });
			} catch (error) {
				// Submission succeeded; leave the game pending for the cron to retry.
				console.error(`Game posting failed: ${error.message}`);
			}
		}
		const body = {
			uri: submission.board_uri,
			theme: submission.theme,
			themeDate: submission.theme_date,
			status: submission.paired ? 'paired' : 'waiting',
		};
		return Response.json(body, { status: isNew ? 201 : 200 });
	} catch (error) {
		if (error instanceof HttpError) {
			return Response.json({ error: error.message }, { status: error.status });
		}
		console.error(`Submission failed: ${error.stack}`);
		return Response.json({ error: 'Something went wrong.' }, { status: 500 });
	}
}
