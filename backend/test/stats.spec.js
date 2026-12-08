import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
	applyD1Migrations,
} from "cloudflare:test";

import { describe, it, expect, beforeEach } from "vitest";
import worker from "../src";

const ALICE = "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa";
const statsUrl = (did) => `http://example.com/api/users/${encodeURIComponent(did)}/stats`;

beforeEach(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
	await env.DB.prepare("DELETE FROM userstats").run();
});

describe("GET /api/users/:did/stats", () => {
	it("returns the wins and losses of a player (unit style)", async () => {
		await env.DB.prepare("INSERT INTO userstats (user_did, wins, losses) VALUES (?, 3, 1)")
			.bind(ALICE)
			.run();

		const request = new Request(statsUrl(ALICE));
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body).toEqual({ wins: 3, losses: 1 });
	});

	it("returns the wins and losses of a player (integration style)", async () => {
		await env.DB.prepare("INSERT INTO userstats (user_did, wins, losses) VALUES (?, 3, 1)")
			.bind(ALICE)
			.run();

		const response = await SELF.fetch(statsUrl(ALICE));

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toContain("application/json");
		const body = await response.json();
		expect(body).toEqual({ wins: 3, losses: 1 });
	});

	it("returns zeros for a player with no finished games", async () => {
		const response = await SELF.fetch(statsUrl(ALICE));

		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body).toEqual({ wins: 0, losses: 0 });
	});

	it("rejects a value that is not a DID with 400", async () => {
		const response = await SELF.fetch(statsUrl("alice"));

		expect(response.status).toBe(400);
	});

	it("rejects a badly encoded DID with 400", async () => {
		const response = await SELF.fetch("http://example.com/api/users/%E0%A4/stats");

		expect(response.status).toBe(400);
	});

	it("rejects POST method with 404", async () => {
		const response = await SELF.fetch(statsUrl(ALICE), {
			method: "POST",
		});

		expect(response.status).toBe(404);
	});
});
