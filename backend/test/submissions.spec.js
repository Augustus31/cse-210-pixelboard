import { P256Keypair, Secp256k1Keypair } from "@atproto/crypto";
import { applyD1Migrations, env, SELF } from "cloudflare:test";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src";
import { HttpError } from "../src/lib/httpError.js";
import { AUDIENCE, SUBMIT_METHOD } from "../src/lib/serviceAuth.js";
import { addSubmission } from "../src/lib/submissions.js";
import { roundKey, themeForDate } from "../src/lib/themes.js";
import { submit } from "../src/submit.js";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";

vi.mock("../src/lib/postPairings.js", () => ({ postPendingPairings: vi.fn(async () => 0) }));

const DID = "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa";
const OTHER_DID = "did:plc:bbbbbbbbbbbbbbbbbbbbbbbb";
const PDS = "https://pds.example.com";
const URI = `at://${DID}/cloud.pixelboard.imageBoard/3abc`;
const TODAY = () => roundKey();
const RECORD = { image: { $type: "blob", mimeType: "image/png" }, width: 64, height: 64 };

let keypair;
let otherKeypair;
let p256Keypair;

function encode(data) {
	const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
	const base64 = btoa(String.fromCharCode(...bytes));
	return base64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Makes the token that a PDS would make. */
async function makeToken({ key = keypair, alg = key.jwtAlg, ...claims } = {}) {
	const payload = {
		iss: DID,
		aud: AUDIENCE,
		lxm: SUBMIT_METHOD,
		exp: Math.floor(Date.now() / 1000) + 60,
		...claims,
	};
	const parts = [{ typ: "JWT", alg }, payload];
	const signed = parts.map((part) => encode(JSON.stringify(part))).join(".");
	const signature = await key.sign(new TextEncoder().encode(signed));
	return `${signed}.${encode(signature)}`;
}

function didDocument(key = keypair, did = DID) {
	const other = otherKeypair.did().replace("did:key:", "");
	const own = key.did().replace("did:key:", "");
	return {
		id: did,
		verificationMethod: [
			// Not the signing key, though its name starts the same
			{ id: `${did}#atproto_kem`, type: "Multikey", publicKeyMultibase: other },
			{ id: `${did}#atproto`, type: "Multikey", publicKeyMultibase: own },
		],
		service: [{ id: "#atproto_pds", serviceEndpoint: PDS }],
	};
}

/** Replaces the network. A test can change the answer of the directory or of the PDS. */
function mockNetwork({
	directory = () => Response.json(didDocument()),
	pds = () => Response.json({ uri: URI, cid: "cid1", value: RECORD }),
} = {}) {
	const mock = vi.fn(async (url) => {
		const { origin } = new URL(url);
		return origin === PDS ? pds(new URL(url)) : directory(new URL(url));
	});
	vi.stubGlobal("fetch", mock);
	return mock;
}

function makeRequest(token, body = { uri: URI }) {
	return new Request("http://example.com/api/submissions", {
		method: "POST",
		headers: token ? { Authorization: `Bearer ${token}` } : {},
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

async function post(token, body) {
  const ctx = createExecutionContext();
	const response = await worker.fetch(makeRequest(token, body), env, ctx);
	await waitOnExecutionContext(ctx);
	return { status: response.status, body: await response.json() };
}

async function allRows() {
	return (await env.DB.prepare("SELECT * FROM submissions").all()).results;
}

beforeAll(async () => {
	keypair = await Secp256k1Keypair.create();
	otherKeypair = await Secp256k1Keypair.create();
	p256Keypair = await P256Keypair.create();
});

beforeEach(async () => {
	await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
	await env.DB.prepare("DELETE FROM pairings").run();
	await env.DB.prepare("DELETE FROM submissions").run();
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("POST /api/submissions", () => {
	it("saves a waiting submission", async () => {
		const network = mockNetwork();
		const { status, body } = await post(await makeToken());

		const theme = themeForDate();
		expect(status).toBe(201);
		expect(body).toEqual({ uri: URI, theme, themeDate: TODAY(), status: "waiting" });
		expect(await allRows()).toMatchObject([
			{ user_did: DID, board_uri: URI, theme, theme_date: TODAY() },
		]);

		const [directoryUrl, recordUrl] = network.mock.calls.map(([url]) => new URL(url));
		expect(directoryUrl.href).toBe(`https://plc.directory/${DID}`);
		expect(Object.fromEntries(recordUrl.searchParams)).toEqual({
			repo: DID,
			collection: "cloud.pixelboard.imageBoard",
			rkey: "3abc",
		});
	});

	it("accepts an account with the other key type", async () => {
		mockNetwork({ directory: () => Response.json(didDocument(p256Keypair)) });
		expect((await post(await makeToken({ key: p256Keypair }))).status).toBe(201);
	});

	it("accepts a did:web account", async () => {
		const did = "did:web:ana.example.org";
		const network = mockNetwork({ directory: () => Response.json(didDocument(keypair, did)) });
		const uri = URI.replace(DID, did);
		expect((await post(await makeToken({ iss: did }), { uri })).status).toBe(201);
		expect(String(network.mock.calls[0][0])).toBe("https://ana.example.org/.well-known/did.json");
	});

	it("answers 200 for the same drawing without asking the PDS again", async () => {
		mockNetwork();
		const first = await post(await makeToken());

		const network = mockNetwork();
		const { status, body } = await post(await makeToken());
		expect(status).toBe(200);
		expect(body).toEqual(first.body);
		expect(network).toHaveBeenCalledTimes(1);
		expect(await allRows()).toHaveLength(1);
	});

	it("answers 200 with the status paired after pairing", async () => {
		mockNetwork();
		await post(await makeToken());
		await env.DB.prepare(
			`INSERT INTO submissions (theme, theme_date, user_did, board_uri)
			VALUES ('Space', ?, ?, 'at://other')`,
		)
			.bind(TODAY(), OTHER_DID)
			.run();
		await env.DB.prepare(
			"INSERT INTO pairings (submission_one_id, submission_two_id) VALUES (2, 1)",
		).run();

		const { status, body } = await post(await makeToken());
		expect(status).toBe(200);
		expect(body.status).toBe("paired");
	});

	it("keeps the rows that other code made", async () => {
		mockNetwork();
		await env.DB.prepare(
			`INSERT INTO submissions (theme, theme_date, user_did, board_uri)
			VALUES ('Space', '2026-01-01', ?, ?)`,
		)
			.bind(DID, URI)
			.run();
		expect((await post(await makeToken())).status).toBe(201);
		expect(await allRows()).toHaveLength(2);
	});

	it("answers 409 for another drawing on the same day", async () => {
		mockNetwork();
		await post(await makeToken());
		const { status } = await post(await makeToken(), { uri: `${URI}d` });
		expect(status).toBe(409);
		expect(await allRows()).toHaveLength(1);
	});

	it("uses the UTC date", async () => {
		mockNetwork();
		const date = new Date("2026-12-06T23:30:00-08:00");
		const exp = Math.floor(date.getTime() / 1000) + 60;
		await submit(makeRequest(await makeToken({ exp })), env.DB, date);
		expect(await allRows()).toMatchObject([
			{ theme_date: roundKey(new Date("2026-12-07T07:30:00Z")), theme: themeForDate(date) },
		]);
	});

	it("allows a new drawing on the next day", async () => {
		mockNetwork();
		const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
		const exp = Math.floor(tomorrow.getTime() / 1000) + 60;
		await submit(makeRequest(await makeToken()), env.DB);
		await submit(makeRequest(await makeToken({ exp })), env.DB, tomorrow);
		expect(await allRows()).toHaveLength(2);
	});

	it("adds one row when the same request comes many times at once", async () => {
		mockNetwork();
		const token = await makeToken();
		const results = await Promise.all([1, 2, 3, 4].map(() => post(token)));
		expect(results.map(({ status }) => status).sort()).toEqual([200, 200, 200, 201]);
		expect(await allRows()).toHaveLength(1);
	});

	it("answers 409 when another drawing is added while the PDS answers", async () => {
		mockNetwork({
			pds: async () => {
				await addSubmission(env.DB, {
					did: DID,
					uri: `${URI}d`,
					theme: "Space",
					themeDate: TODAY(),
				});
				return Response.json({ cid: "cid1", value: RECORD });
			},
		});
		expect((await post(await makeToken())).status).toBe(409);
	});

	it("answers 500 without details when the database fails", async () => {
		mockNetwork();
		vi.spyOn(console, "error").mockImplementation(() => {});
		const response = await worker.fetch(makeRequest(await makeToken()), { DB: null });
		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: "Something went wrong." });
	});

	it("is only a POST route", async () => {
		expect((await SELF.fetch("http://example.com/api/submissions")).status).toBe(404);
	});
});

describe("token", () => {
	it("is required, and a bad one causes no network request", async () => {
		const network = mockNetwork();
		const now = Math.floor(Date.now() / 1000);
		const tokens = [
			null,
			"abc",
			"a.b.c",
			`${encode("null")}.${encode("null")}.${encode("x")}`,
			await makeToken({ aud: "did:web:other.example.com" }),
			await makeToken({ lxm: "com.atproto.repo.createRecord" }),
			await makeToken({ lxm: undefined }),
			await makeToken({ exp: now - 1 }),
			await makeToken({ exp: undefined }),
			await makeToken({ alg: "none" }),
			await makeToken({ iss: undefined }),
			await makeToken({ iss: "did:web:127.0.0.1" }),
			await makeToken({ iss: "did:web:localhost" }),
			await makeToken({ iss: "did:web:example.com:path" }),
			await makeToken({ iss: "did:key:abc" }),
		];
		for (const token of tokens) expect((await post(token)).status).toBe(401);
		expect(network).not.toHaveBeenCalled();
		expect(await allRows()).toHaveLength(0);
	});

	it("must be signed with the key of the account", async () => {
		mockNetwork();
		expect((await post(await makeToken({ key: otherKeypair }))).status).toBe(401);
		expect((await post(await makeToken({ alg: "ES256" }))).status).toBe(401);
	});

	it("must not be changed after it was signed", async () => {
		mockNetwork({ directory: () => Response.json(didDocument(keypair, OTHER_DID)) });
		const [header, , signature] = (await makeToken()).split(".");
		const [, payload] = (await makeToken({ iss: OTHER_DID, key: otherKeypair })).split(".");
		expect((await post(`${header}.${payload}.${signature}`)).status).toBe(401);
	});

	it("must be from an account that exists", async () => {
		mockNetwork({ directory: () => Response.json({}, { status: 404 }) });
		expect((await post(await makeToken())).status).toBe(401);
	});

	it("answers 401 when the account has no key or no secure PDS", async () => {
		mockNetwork({ directory: () => Response.json({ id: DID }) });
		expect((await post(await makeToken())).status).toBe(401);

		const service = [{ id: "#atproto_pds", serviceEndpoint: "http://pds.example.com" }];
		mockNetwork({ directory: () => Response.json({ ...didDocument(), service }) });
		expect((await post(await makeToken())).status).toBe(401);
	});

	it("answers 502 when the account cannot be looked up", async () => {
		const answers = [
			() => Promise.reject(new Error("no network")),
			() => new Response("down", { status: 503 }),
			() => new Response(null, { status: 302, headers: { Location: "https://x.example" } }),
			() => Response.json(didDocument(keypair, OTHER_DID)),
		];
		for (const directory of answers) {
			mockNetwork({ directory });
			expect((await post(await makeToken())).status).toBe(502);
		}
	});
});

describe("drawing", () => {
	it("needs a valid link", async () => {
		mockNetwork();
		const token = await makeToken();
		const bodies = [
			"not json",
			"null",
			{},
			{ uri: 5 },
			{ uri: "https://example.com" },
			{ uri: `at://${DID}/app.bsky.feed.post/3abc` },
			{ uri: `${URI}/x` },
			{ uri: `${URI}?x` },
		];
		for (const body of bodies) expect((await post(token, body)).status).toBe(400);
	});

	it("must belong to the user", async () => {
		mockNetwork();
		const { status } = await post(await makeToken(), { uri: URI.replace(DID, OTHER_DID) });
		expect(status).toBe(403);
	});

	it("must exist", async () => {
		mockNetwork({ pds: () => Response.json({ error: "RecordNotFound" }, { status: 400 }) });
		expect((await post(await makeToken())).status).toBe(404);
	});

	it("must be a PNG of a valid size", async () => {
		const image = { mimeType: "image/jpeg" };
		const values = [
			undefined,
			{ ...RECORD, image },
			{ ...RECORD, width: 513 },
			{ ...RECORD, height: 0 },
		];
		for (const value of values) {
			mockNetwork({ pds: () => Response.json({ cid: "cid1", value }) });
			expect((await post(await makeToken())).status).toBe(400);
		}
	});

	it("answers 502 when the PDS fails, and a retry works", async () => {
		const answers = [
			() => Promise.reject(new Error("no network")),
			() => new Response("down", { status: 503 }),
		];
		for (const pds of answers) {
			mockNetwork({ pds });
			expect((await post(await makeToken())).status).toBe(502);
		}
		mockNetwork();
		expect((await post(await makeToken())).status).toBe(201);
	});
});

describe("HttpError", () => {
	it("is thrown by submit() with the status", async () => {
		await expect(submit(makeRequest(null), env.DB)).rejects.toBeInstanceOf(HttpError);
	});
});

describe("pairing", () => {
	const THIRD_DID = "did:plc:cccccccccccccccccccccccc";

	/** The key of each account, so that several users can submit. */
	function keyOf(did) {
		return { [DID]: keypair, [OTHER_DID]: otherKeypair, [THIRD_DID]: p256Keypair }[did];
	}

	function mockUsers() {
		mockNetwork({
			directory: (url) => {
				const did = url.pathname.slice(1);
				return Response.json(didDocument(keyOf(did), did));
			},
		});
	}

	async function postAs(did) {
		const token = await makeToken({ iss: did, key: keyOf(did) });
		return post(token, { uri: URI.replace(DID, did) });
	}

	async function allPairings() {
		return (await env.DB.prepare("SELECT * FROM pairings").all()).results;
	}

	it("pairs a new submission with the one that waits", async () => {
		mockUsers();
		const first = await postAs(DID);
		const second = await postAs(OTHER_DID);

		expect(first.body.status).toBe("waiting");
		expect(second).toMatchObject({ status: 201, body: { status: "paired" } });
		const [one, two] = await allRows();
		expect(await allPairings()).toMatchObject([
			{ submission_one_id: one.id, submission_two_id: two.id, done: 0, post: null },
		]);

		// The first user now sees the pairing too
		expect((await postAs(DID)).body.status).toBe("paired");
		expect(await allPairings()).toHaveLength(1);
	});

	it("leaves the next submission waiting", async () => {
		mockUsers();
		await postAs(DID);
		await postAs(OTHER_DID);
		const third = await postAs(THIRD_DID);
		expect(third.body.status).toBe("waiting");
		expect(await allPairings()).toHaveLength(1);
	});

	it("does not pair with a submission of another day", async () => {
		mockUsers();
		await addSubmission(env.DB, {
			did: OTHER_DID,
			uri: URI.replace(DID, OTHER_DID),
			theme: "Space",
			themeDate: "2026-01-01",
		});
		expect((await postAs(DID)).body.status).toBe("waiting");
		expect(await allPairings()).toHaveLength(0);
	});

	it("pairs a waiting submission when it is sent again", async () => {
		mockUsers();
		await postAs(DID);
		// Added by other code, without a pairing
		await addSubmission(env.DB, {
			did: OTHER_DID,
			uri: URI.replace(DID, OTHER_DID),
			theme: themeForDate(),
			themeDate: TODAY(),
		});
		const again = await postAs(DID);
		expect(again).toMatchObject({ status: 200, body: { status: "paired" } });
		expect(await allPairings()).toHaveLength(1);
	});

	it("puts no submission in two pairings when users submit at once", async () => {
		mockUsers();
		const results = await Promise.all([DID, OTHER_DID, THIRD_DID].map(postAs));
		expect(results.map(({ status }) => status)).toEqual([201, 201, 201]);

		// An answer shows the state when it was sent: a waiting submission can be paired after it
		const pairings = await allPairings();
		expect(pairings).toHaveLength(1);
		const { submission_one_id: one, submission_two_id: two } = pairings[0];
		expect(one).not.toBe(two);
		expect(results.filter(({ body }) => body.status === "paired")).not.toHaveLength(0);
	});
});

describe("GET /.well-known/did.json", () => {
	it("describes the DID that the tokens are for", async () => {
		const response = await SELF.fetch("http://example.com/.well-known/did.json");
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({
			id: AUDIENCE,
			service: [{ id: "#pixelboard_api", serviceEndpoint: "https://pixelboard.cloud" }],
		});
	});
});
