import { getBoard, parseBoardUri } from './lib/boards.js';
import { HttpError } from './lib/httpError.js';
import { pairSubmission } from './lib/pairings.js';
import { authenticate, SUBMIT_METHOD } from './lib/serviceAuth.js';
import { addSubmission, findSubmission } from './lib/submissions.js';
import { themeForDate } from './lib/themes.js';

/**
 * Enters a drawing of the logged-in user in today's competition.
 * @param {Request} request - Its JSON body is `{ uri }`, the AT URI of the saved drawing
 * @param {D1Database} db
 * @param {Date} [date]
 * @returns {Promise<{isNew: boolean, submission: Object}>} `isNew` is false when this drawing
 * was already submitted today. `submission` is a row of the submissions table.
 * @throws {HttpError}
 */
export async function submit(request, db, date = new Date()) {
	const account = await authenticate(request, SUBMIT_METHOD, date.getTime());
	const body = await request.json().catch(() => null);
	const uri = body?.uri;
	const rkey = parseBoardUri(uri, account.did);

	// The UTC date, as in the theme_date column
	const themeDate = date.toISOString().slice(0, 10);
	const existing = await findSubmission(db, account.did, themeDate);
	if (existing !== null) return useExisting(db, existing, uri);

	await getBoard(account, rkey);
	const isNew = await addSubmission(db, {
		did: account.did,
		uri,
		theme: themeForDate(date),
		themeDate,
	});
	// When nothing was added, another request of this user was faster
	const submission = await findSubmission(db, account.did, themeDate);
	if (!isNew) return useExisting(db, submission, uri);

	return { isNew, submission: await tryToPair(db, submission) };
}

async function useExisting(db, submission, uri) {
	if (submission.board_uri !== uri) {
		throw new HttpError(409, 'You already submitted another drawing today.');
	}
	// A submit again can pair a submission that is still waiting
	return { isNew: false, submission: await tryToPair(db, submission) };
}

/**
 * Pairs a waiting submission if another one waits on the same day.
 * @returns {Promise<Object>} The submission, with `paired` up to date
 */
async function tryToPair(db, submission) {
	if (submission.paired) return submission;
	const isPaired = await pairSubmission(db, submission);
	return isPaired ? { ...submission, paired: 1 } : submission;
}
