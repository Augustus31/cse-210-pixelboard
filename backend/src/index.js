/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

import { getTheme } from './routes.js';

export default {
	async fetch(request) {
		const { pathname } = new URL(request.url);

		if (request.method === 'GET' && pathname === '/api/theme') {
			return getTheme();
		}
		return Response.json({ error: 'Not found'}, { status: 404 });

	},
  async scheduled() {
    console.log("processed cron jobs");
	}
};
