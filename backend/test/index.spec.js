import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src";
import { THEMES } from "../src/lib/themes.js";


describe("GET /api/theme", () => {
	it("returns a theme from the list (unit style)", async () => {
		const request = new Request("http://example.com/api/theme");
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
		const body = await response.json();
		expect(THEMES).toContain(body.theme)
	});

	it("returns a theme from the list (integration style)", async () => {
		const response = await SELF.fetch("http://example.com/api/theme");

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toContain("application/json");
		const body = await response.json();
		expect(THEMES).toContain(body.theme)
	});

	it("rejects POST method with 404", async () => {
		const response = await SELF.fetch("http://example.com/api/theme", {
			method: "POST",
		});

		expect(response.status).toBe(404);
	});
});


describe("unknown API routes", () => {
	it("return 404", async () => {
		const response = await SELF.fetch("http://example.com/api/nope");

		expect(response.status).toBe(404);
	});
});
