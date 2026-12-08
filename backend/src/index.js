/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

import { getTheme, getStats } from './routes.js';

const STATS_ROUTE = new URLPattern({ pathname: '/api/users/:did/stats' });

export default {
	async fetch(request, env) {
		const { pathname } = new URL(request.url);

		if (request.method === 'GET' && pathname === '/api/theme') {
			return getTheme();
		}

		const stats = STATS_ROUTE.exec(request.url)
		if (request.method === 'GET' && stats) {
			return getStats(env, stats.pathname.groups.did);
		}

		return Response.json({ error: 'Not found'}, { status: 404 });

	},
};
