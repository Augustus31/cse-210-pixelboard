/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

import { getDidDocument } from './lib/didDocument.js';
import { getTheme, getStats, postSubmission } from './routes.js';
import { postPendingPairings } from './lib/postPairings.js';
import { pairWaitingSubmissions } from './lib/pairingCron.js';

const STATS_ROUTE = new URLPattern({ pathname: '/api/users/:did/stats' });

export default {
	async scheduled(controller, env) {
		await pairWaitingSubmissions(env.DB, new Date(controller.scheduledTime));
		await postPendingPairings(env);
	},
	async fetch(request, env) {
		const { pathname } = new URL(request.url);

		if (request.method === 'GET' && pathname === '/api/theme') {
			return getTheme();
		}
		if (request.method === 'POST' && pathname === '/api/submissions') {
			return postSubmission(request, env);
		}
		if (request.method === 'GET' && pathname === '/.well-known/did.json') {
			return getDidDocument();
		}

		const stats = STATS_ROUTE.exec(request.url);
		if (request.method === 'GET' && stats) {
			return getStats(env, stats.pathname.groups.did);
		}

		return Response.json({ error: 'Not found'}, { status: 404 });

	},
};
