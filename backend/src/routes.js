import { HttpError } from './lib/httpError.js';
import { themeForDate } from './lib/themes.js';
import { submit } from './submit.js';

export function getTheme() {
	return Response.json({ theme: themeForDate() });
}

export async function postSubmission(request, env) {
	try {
		const { isNew, submission } = await submit(request, env.DB);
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
