import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createPdsImageStore } from "../src/storage/pds/pdsImageStore.js";
import { timeFromRecordKey } from "../src/storage/pds/recordTime.js";
import { BOARD_COLLECTION } from "../src/storage/pds/oauthAgent.js";

// Canvas primitives are test doubles. Production calls the actual Lexicon functions.
const previousDocument = globalThis.document;
const previousBitmap = globalThis.createImageBitmap;
before(() => {
  globalThis.document = { createElement: () => {
    let bytes;
    const canvas = { width: 0, height: 0 };
    canvas.getContext = () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (image) => { bytes = [...image.data]; },
      drawImage: (bitmap) => { bytes = bitmap.bytes; },
      getImageData: () => ({ data: bytes }),
    });
    canvas.toBlob = (callback) => callback(new globalThis.Blob([
      JSON.stringify({ width: canvas.width, height: canvas.height, bytes }),
    ], { type: "image/png" }));
    return canvas;
  } };
  globalThis.createImageBitmap = async (blob) => ({
    ...JSON.parse(await blob.text()), close() {},
  });
});
after(() => {
  if (previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
  if (previousBitmap === undefined) delete globalThis.createImageBitmap;
  else globalThis.createImageBitmap = previousBitmap;
});

function fixture({ pageSize = 100, intercept, boardIO } = {}) {
  const owner = "did:plc:owner";
  let did = owner;
  let time = "2026-11-26T12:00:00.000Z";
  let sequence = 0;
  const records = new Map();
  const blobs = new Map();
  const calls = [];
  const json = (value, status = 200) => new globalThis.Response(JSON.stringify(value), { status });
  const authFetch = async (path, init) => {
    const url = new globalThis.URL(path, "https://pds.example");
    const method = url.pathname.split(".").at(-1);
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    calls.push({ method, body, url });
    const response = await intercept?.({ method, body, json });
    if (response) return response;
    if (method === "uploadBlob") {
      assert.equal(init.headers["Content-Type"], "image/png");
      const cid = `blob-${++sequence}`;
      blobs.set(cid, body);
      return json({ blob: {
        $type: "blob", ref: { $link: cid }, mimeType: "image/png", size: body.size,
      } });
    }
    if (method === "createRecord" || method === "putRecord") {
      assert.equal(body.repo, owner);
      assert.equal(body.collection, BOARD_COLLECTION);
      assert.equal(body.record.$type, BOARD_COLLECTION);
      const id = body.rkey ?? `drawing-${++sequence}`;
      if (body.swapRecord) assert.equal(body.swapRecord, records.get(id)?.cid);
      const entry = {
        uri: `at://${owner}/${BOARD_COLLECTION}/${id}`,
        cid: `record-${++sequence}`, value: body.record,
      };
      records.set(id, entry);
      return json({ uri: entry.uri, cid: entry.cid });
    }
    if (method === "listRecords") {
      const start = Number(url.searchParams.get("cursor") ?? 0);
      const all = [...records.values()];
      return json({ records: all.slice(start, start + pageSize),
        ...(start + pageSize < all.length ? { cursor: String(start + pageSize) } : {}) });
    }
    if (method === "getRecord") {
      return records.has(url.searchParams.get("rkey"))
        ? json(records.get(url.searchParams.get("rkey"))) : json({ error: "RecordNotFound" }, 400);
    }
    if (method === "getBlob") {
      const blob = blobs.get(url.searchParams.get("cid"));
      return blob ? new globalThis.Response(blob) : json({ error: "BlobNotFound" }, 404);
    }
    if (method === "deleteRecord") {
      assert.equal(body.swapRecord, records.get(body.rkey).cid);
      records.delete(body.rkey);
      return json({});
    }
    throw new Error(`Unexpected endpoint ${method}`);
  };
  const store = createPdsImageStore({
    authFetch, currentDid: () => did, boardIO, now: () => new Date(time),
  });
  return { store, calls, records, setDid: (value) => { did = value; },
    setTime: (value) => { time = value; } };
}
const drawing = (size = 25, color = "#123456") => ({
  size, pixels: Array(size * size).fill(color),
});

for (const size of [25, 40, 64, 512]) {
  test(`shared Lexicon helpers save and restore ${size} square pixels`, async () => {
    const f = fixture();
    const saved = await f.store.saveDraft(drawing(size));
    assert.match(saved.uri, /^at:\/\/did:plc:owner\/cloud\.pixelboard\.imageBoard\//);
    assert.equal(saved.savedAt, "2026-11-26T12:00:00.000Z");
    assert.deepEqual((await f.store.loadDraft(saved.id)).pixels, drawing(size).pixels);
  });
}

test("updates preserve creation time and identity; list sorts by last saved time", async () => {
  const f = fixture({ pageSize: 1 });
  const first = await f.store.saveDraft(drawing());
  f.setTime("2026-11-26T13:00:00.000Z");
  const second = await f.store.saveDraft(drawing(40));
  f.setTime("2026-11-26T14:00:00.000Z");
  const updated = await f.store.updateDraft(first.id, drawing(64, "#abcdef"));
  assert.equal(updated.uri, first.uri);
  assert.equal(f.records.get(first.id).value.createdAt, first.savedAt);
  assert.equal(f.records.get(first.id).value.updatedAt, updated.savedAt);
  const { drawings } = await f.store.listDraftSummaries();
  assert.deepEqual(drawings.map((item) => item.id), [first.id, second.id]);
  assert.equal(await f.store.deleteDraft(first.id), true);
  assert.equal(await f.store.loadDraft(first.id), null);
  assert.equal(await f.store.deleteDraft(first.id), false);
  assert.equal(f.records.size, 1);
});

test("legacy records without timestamps still load", async () => {
  const f = fixture();
  const saved = await f.store.saveDraft(drawing());
  delete f.records.get(saved.id).value.createdAt;
  delete f.records.get(saved.id).value.updatedAt;
  assert.equal((await f.store.loadDraft(saved.id)).savedAt, new Date(0).toISOString());
  assert.equal(timeFromRecordKey("legacy"), new Date(0).toISOString());
});

test("saving has no four-draft cap and does not need to list existing drawings", async () => {
  const f = fixture();
  let saved;
  for (let i = 0; i < 5; i++) saved = await f.store.saveDraft(drawing());
  assert.equal(f.records.size, 5);
  assert.equal(f.calls.some((call) => call.method === "listRecords"), false);
  await f.store.updateDraft(saved.id, drawing(40));
  assert.equal(f.records.size, 5);
  await f.store.deleteDraft(saved.id);
  assert.equal(f.records.size, 4);
});

test("invalid pixels, unsupported dimensions and signed-out sessions cannot write", async () => {
  const f = fixture();
  for (const input of [drawing(513), { size: 25, pixels: Array(625) }, drawing(25, "wrong")]) {
    await assert.rejects(f.store.saveDraft(input), /Drawings require/);
  }
  f.setDid(null);
  await assert.rejects(f.store.listDraftSummaries(), /Sign in/);
  assert.equal(f.calls.length, 0);
});

test("an account switch during upload stops record creation", async () => {
  let f;
  f = fixture({ intercept: ({ method }) => {
    if (method === "uploadBlob") f.setDid("did:plc:other");
  } });
  await assert.rejects(f.store.saveDraft(drawing()), /account changed/);
  assert.equal(f.calls.some((call) => call.method === "createRecord"), false);
});

for (const [status, error, message] of [
  [403, "Forbidden", /access denied/], [429, "RateLimit", /request limit/],
  [400, "InvalidSwap", /changed/], [413, "BlobTooLarge", /HTTP 413/],
]) {
  test(`HTTP ${status} rejects without false success or automatic retries`, async () => {
    const f = fixture({ intercept: ({ method, json }) => method === "uploadBlob"
      ? json({ error }, status) : undefined });
    await assert.rejects(f.store.saveDraft(drawing()), message);
    assert.equal(f.calls.filter((call) => call.method === "uploadBlob").length, 1);
    assert.equal(f.records.size, 0);
  });
}

test("missing records and missing PNG data have distinct results", async () => {
  const f = fixture({ intercept: ({ method, json }) => method === "getBlob"
    ? json({ error: "BlobNotFound" }, 404) : undefined });
  assert.equal(await f.store.loadDraft("absent"), null);
  await assert.rejects(f.store.updateDraft("absent", drawing()), /no longer exists/);
  await assert.rejects(f.store.saveDraft(drawing()), /getBlob failed/);
});

test("repeated pagination cursors reject instead of looping", async () => {
  const f = fixture({ intercept: ({ method, json }) => method === "listRecords"
    ? json({ records: [], cursor: "repeat" }) : undefined });
  await assert.rejects(f.store.listDraftSummaries(), /pagination cursor/);
});


test("editor RGBA saves, updates and loads without dropping alpha", async () => {
  const { rgbaBoard } = await import("../src/storage/pds/rgbaBoard.js");
  const f = fixture({ boardIO: rgbaBoard });
  const input = { size: 32, pixels: Array(1024).fill("#00000000") };
  input.pixels[0] = "#ff000080";
  input.pixels[1] = "#abcdef";
  const saved = await f.store.saveDraft(input);
  assert.deepEqual(saved.pixels.slice(0, 3), ["#ff000080", "#abcdefff", "#00000000"]);
  input.pixels[2] = "#123456ff";
  const updated = await f.store.updateDraft(saved.id, input);
  assert.equal(updated.uri, saved.uri);
  assert.equal((await f.store.loadDraft(saved.id)).pixels[2], "#123456ff");
  await f.store.deleteDraft(saved.id);
  assert.equal(await f.store.loadDraft(saved.id), null);
});

test("the title is saved exactly as typed and returned on load and list", async () => {
  const f = fixture();
  const saved = await f.store.saveDraft({ ...drawing(), title: "  My cat / v2 " });
  assert.equal(f.records.get(saved.id).value.title, "  My cat / v2 ");
  assert.equal(saved.title, "  My cat / v2 ");
  assert.equal((await f.store.loadDraft(saved.id)).title, "  My cat / v2 ");
  const updated = await f.store.updateDraft(saved.id, { ...drawing(), title: "Renamed" });
  assert.equal(updated.title, "Renamed");
  assert.equal(f.records.get(saved.id).value.title, "Renamed");
  const { drawings } = await f.store.listDraftSummaries();
  assert.deepEqual(drawings.map((item) => item.title), ["Renamed"]);
});

test("blank or missing titles are saved as Untitled", async () => {
  const f = fixture();
  for (const title of [undefined, "", "   "]) {
    const saved = await f.store.saveDraft({ ...drawing(), title });
    assert.equal(f.records.get(saved.id).value.title, "Untitled");
  }
});

test("titles over 60 graphemes or not text cannot write", async () => {
  const f = fixture();
  await f.store.saveDraft({ ...drawing(), title: "a".repeat(60) });
  await f.store.saveDraft({ ...drawing(), title: "👩‍👩‍👧".repeat(30) });
  const writes = f.calls.length;
  for (const title of ["a".repeat(61), "👍".repeat(61), 42]) {
    await assert.rejects(f.store.saveDraft({ ...drawing(), title }), /title/);
  }
  assert.equal(f.calls.length, writes);
});

test("records without a title are rejected as damaged", async () => {
  const f = fixture();
  const saved = await f.store.saveDraft(drawing());
  delete f.records.get(saved.id).value.title;
  await assert.rejects(f.store.loadDraft(saved.id), /damaged/);
  const result = await f.store.listDraftSummaries();
  assert.deepEqual(result.drawings, []);
  assert.equal(result.skippedCount, 1);
});

test("editor RGBA saves and updates write the title", async () => {
  const { rgbaBoard } = await import("../src/storage/pds/rgbaBoard.js");
  const f = fixture({ boardIO: rgbaBoard });
  const saved = await f.store.saveDraft({ ...drawing(32, "#00000000"), title: "Sky" });
  assert.equal(f.records.get(saved.id).value.title, "Sky");
  await f.store.updateDraft(saved.id, { ...drawing(32, "#00000000"), title: "" });
  assert.equal(f.records.get(saved.id).value.title, "Untitled");
});

// The gallery needs a fast list: records only, no PNG reads or decodes.
test("summaries list records newest first without reading any PNG", async () => {
  const f = fixture();
  const first = await f.store.saveDraft({ ...drawing(), title: "Old" });
  f.setTime("2026-11-26T13:00:00.000Z");
  const second = await f.store.saveDraft({ ...drawing(40), title: "New" });
  f.calls.length = 0;
  const { drawings, skippedCount } = await f.store.listDraftSummaries();
  assert.equal(skippedCount, 0);
  assert.deepEqual(drawings, [
    { id: second.id, title: "New", size: 40, savedAt: "2026-11-26T13:00:00.000Z",
      imageCid: f.records.get(second.id).value.image.ref.$link,
      cid: second.cid, uri: second.uri },
    { id: first.id, title: "Old", size: 25, savedAt: "2026-11-26T12:00:00.000Z",
      imageCid: f.records.get(first.id).value.image.ref.$link,
      cid: first.cid, uri: first.uri },
  ]);
  assert.deepEqual(f.calls.map((call) => call.method), ["listRecords"]);
});

test("summaries follow the pagination cursor", async () => {
  const f = fixture({ pageSize: 2 });
  for (let i = 0; i < 5; i++) await f.store.saveDraft(drawing());
  f.calls.length = 0;
  const { drawings } = await f.store.listDraftSummaries();
  assert.equal(drawings.length, 5);
  assert.equal(f.calls.filter((call) => call.method === "listRecords").length, 3);
});

test("summaries skip and count damaged records instead of failing", async () => {
  const f = fixture();
  const good = await f.store.saveDraft({ ...drawing(), title: "Good" });
  const bad = await f.store.saveDraft(drawing());
  delete f.records.get(bad.id).value.title;
  const { drawings, skippedCount } = await f.store.listDraftSummaries();
  assert.deepEqual(drawings.map((item) => item.id), [good.id]);
  assert.equal(skippedCount, 1);
});

test("summaries reject when the account changes during the list", async () => {
  let f;
  f = fixture({ intercept: ({ method }) => {
    if (method === "listRecords") f.setDid("did:plc:other");
  } });
  await assert.rejects(f.store.listDraftSummaries(), /account changed/);
});

test("summaries reject when signed out, without a request", async () => {
  const f = fixture();
  f.setDid(null);
  await assert.rejects(f.store.listDraftSummaries(), /Sign in/);
  assert.equal(f.calls.length, 0);
});

test("a drawing image is the saved PNG blob, read with one request", async () => {
  const f = fixture();
  const saved = await f.store.saveDraft(drawing());
  const imageCid = f.records.get(saved.id).value.image.ref.$link;
  f.calls.length = 0;
  const image = await f.store.loadDraftImage(imageCid);
  assert.ok(image instanceof globalThis.Blob);
  assert.deepEqual(JSON.parse(await image.text()).width, 25);
  assert.deepEqual(f.calls.map((call) => call.method), ["getBlob"]);
});

test("a drawing image needs a PNG reference", async () => {
  const f = fixture();
  for (const imageCid of [undefined, "", 42]) {
    await assert.rejects(f.store.loadDraftImage(imageCid), /image reference/);
  }
  assert.equal(f.calls.length, 0);
});

test("board-convert helpers require a valid title", async () => {
  const { saveBoard, updateBoard } = await import("../lexicons/board-convert.js");
  const agent = { assertDid: "did:plc:owner" };
  const pixels = Array(4).fill("#123456");
  await assert.rejects(saveBoard(agent, pixels, 2), /title/);
  await assert.rejects(saveBoard(agent, pixels, 2, ""), /title/);
  await assert.rejects(updateBoard(agent, pixels, 2, "rkey", "a".repeat(61)), /title/);
});
