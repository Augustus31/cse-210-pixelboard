import { env } from "cloudflare:test";
import { describe, it, expect, beforeEach } from "vitest";
import {
	findFinishedPairings,
	VOTING_HOURS,
	MAX_PAIRINGS_PER_RUN,
} from "../src/lib/cron.js";
import { clearDatabase, addSubmission, addPairing } from "./helpers/db.js";

const ALICE = "did:plc:alice";
const BOB = "did:plc:bob";
const FINISHED = VOTING_HOURS + 1; // voting should end
const IN_PROGRESS = VOTING_HOURS / 2; // voting should be open

beforeEach(async () => {
	await clearDatabase();
	await addSubmission(1, ALICE);
	await addSubmission(2, BOB);
});


describe("findFinishedPairings", () => {
	it("returns a pairing whose voting has ended", async () => {
		await addPairing(1, 1, 2, { hoursAgo: FINISHED });

    const pairings = await findFinishedPairings(env)
    expect(pairings).toHaveLength(1);
    expect(pairings[0].id).toBe(1)
	});

	it("returns the post and both players' submission ids and DIDs", async () => {
		await addPairing(1, 1, 2, { hoursAgo: FINISHED, post: "at://bot/post/xyz" });

		const [pairing] = await findFinishedPairings(env);
		expect(pairing).toEqual({
			id: 1,
			post: "at://bot/post/xyz",
			one_id: 1,
			one_did: ALICE,
			two_id: 2,
			two_did: BOB,
		});
	});

	it("skips pairings still in their voting window", async () => {
		await addPairing(1, 1, 2, { hoursAgo: IN_PROGRESS });

		const pairings = await findFinishedPairings(env)
    expect(pairings).toHaveLength(0);
	});

	it("skips pairings that are already closed", async () => {
		await addPairing(1, 1, 2, { hoursAgo: FINISHED, done: 1 });

		const pairings = await findFinishedPairings(env)
    expect(pairings).toHaveLength(0);
	});

	it("returns only the finished pairings from a mix", async () => {
		await addSubmission(3, "did:plc:alice");
		await addSubmission(4, "did:plc:bob");
		await addPairing(1, 1, 2, { hoursAgo: FINISHED }); // finished
		await addPairing(2, 3, 4, { hoursAgo: IN_PROGRESS }); // still voting
		await addPairing(3, 1, 4, { hoursAgo: FINISHED, done: 1 }); // already closed

    const pairings = await findFinishedPairings(env)
    expect(pairings).toHaveLength(1);
    expect(pairings[0].id).toBe(1);
	});

	it("returns the oldest pairings first", async () => {
		await addSubmission(3, "did:plc:alice");
		await addSubmission(4, "did:plc:bob");
		await addPairing(1, 1, 2, { hoursAgo: FINISHED });
		await addPairing(2, 3, 4, { hoursAgo: FINISHED + 10 });

		const pairings = await findFinishedPairings(env)
    expect(pairings).toHaveLength(2);
    expect(pairings[0].id).toBe(2);
    expect(pairings[1].id).toBe(1);
	});

	it(`returns at most ${MAX_PAIRINGS_PER_RUN} pairings`, async () => {
		const pairingCount = MAX_PAIRINGS_PER_RUN + 1; // one more than the limit
		for (let id = 1; id <= pairingCount; id++) {
			await addPairing(id, 1, 2, { hoursAgo: FINISHED });
		}

		const pairings = await findFinishedPairings(env);
		expect(pairings).toHaveLength(MAX_PAIRINGS_PER_RUN);
	});

	it("returns nothing when there are no pairings", async () => {
		const pairings = await findFinishedPairings(env);
		expect(pairings).toEqual([]);
	});
});
