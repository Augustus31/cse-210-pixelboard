/**
 * Saves, lists, loads, and deletes drawings as records in the signed-in user's PDS.
 * @module storage/pdsImageStore
 */
import {
  saveBoard, loadBoard, updateBoard, isValidTitle, validateTitle,
} from "../../lexicons/board-convert.js";
import { BOARD_COLLECTION, createOAuthAgent } from "./oauthAgent.js";
import { timeFromRecordKey } from "./recordTime.js";
export { timeFromRecordKey } from "./recordTime.js";

const RKEY = /^(?!\.{1,2}$)[a-zA-Z0-9._~:-]{1,512}$/;
const HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
export const DEFAULT_TITLE = "Untitled";
const validTime = (value) => typeof value === "string" && Number.isFinite(Date.parse(value));

/**
 * Creates a store for drawings saved in the signed-in user's PDS.
 * Uses board-convert.js to convert, save, load, and update drawings.
 * @param {object} options - Request functions and the save-time clock.
 * @param {Function} options.authFetch - Sends authenticated requests to the user's PDS.
 * @param {Function} options.currentDid - Returns the current user's DID, or null when signed out.
 * @param {string} [options.collection] - The collection defined by the drawing schema.
 * @param {object} [options.boardIO] - PNG operations; the editor supplies RGBA support.
 * @param {Function} [options.now] - Returns the current date for save timestamps.
 * @returns {object} Methods for saving, listing, loading, updating, and deleting drawings.
 */
export function createPdsImageStore({
  authFetch, currentDid, collection = BOARD_COLLECTION,
  now = () => new Date(), boardIO = { saveBoard, loadBoard, updateBoard },
}) {
  if (collection !== BOARD_COLLECTION) {
    throw new Error(`Use the Lexicon collection ${BOARD_COLLECTION}.`);
  }
  // Check the request functions now. Sign-in is checked when an operation runs.
  createOAuthAgent({ authFetch, currentDid });
  const idFromUri = (uri, did) => {
    const prefix = `at://${did}/${collection}/`;
    if (typeof uri !== "string" || !uri.startsWith(prefix)
      || !RKEY.test(uri.slice(prefix.length))) {
      throw new Error("PDS returned an invalid drawing URI.");
    }
    return uri.slice(prefix.length);
  };
  const validateId = (id) => {
    if (typeof id !== "string" || !RKEY.test(id)) throw new Error("Invalid drawing id.");
  };
  function snapshot({ size, pixels, title } = {}) {
    if (!Number.isInteger(size) || size < 1 || size > 512 || !Array.isArray(pixels)
      || pixels.length !== size * size
      || !Array.from(pixels).every((p) => typeof p === "string" && HEX.test(p))) {
      throw new Error("Drawings require size 1–512 and size × size hex color pixels.");
    }
    if (title !== undefined && typeof title !== "string") {
      throw new Error("Drawing title must be text.");
    }
    // A blank title is saved as "Untitled"; any other title is saved exactly as typed.
    const name = title === undefined || title.trim() === "" ? DEFAULT_TITLE : title;
    validateTitle(name);
    return { size, pixels: pixels.slice(), title: name };
  }
  function agentFor(existing) {
    const time = now().toISOString();
    return createOAuthAgent({ authFetch, currentDid, prepareWrite: (body) => ({
      ...body,
      ...(existing?.cid ? { swapRecord: existing.cid } : {}),
      record: {
        ...body.record,
        createdAt: validTime(existing?.value?.createdAt) ? existing.value.createdAt
          : existing ? timeFromRecordKey(existing.id) : time,
        updatedAt: time,
      },
    }) });
  }
  function checkEntry(entry, did) {
    const id = idFromUri(entry?.uri, did);
    const value = entry?.value;
    if (value?.$type !== collection || !Number.isInteger(value.width)
      || value.width < 1 || value.width > 512 || value.height !== value.width
      || value.image?.mimeType !== "image/png" || !value.image.ref?.$link
      || !isValidTitle(value.title)) {
      throw new Error("Unsupported or damaged PDS drawing record.");
    }
    return id;
  }
  async function getEntry(agent, id) {
    validateId(id);
    try {
      const { data } = await agent.com.atproto.repo.getRecord({
        repo: agent.assertDid, collection, rkey: id,
      });
      if (checkEntry(data, agent.assertDid) !== id) {
        throw new Error("PDS returned another drawing.");
      }
      return { ...data, id };
    } catch (error) {
      if ([400, 404].includes(error.status) && error.error === "RecordNotFound") return null;
      throw error;
    }
  }
  // With onDamaged, a damaged record is passed to it and skipped; without it, the list fails.
  async function entries(agent, onDamaged) {
    const found = new Map();
    const cursors = new Set();
    let cursor;
    do {
      const { data } = await agent.com.atproto.repo.listRecords({
        repo: agent.assertDid, collection, limit: "100", ...(cursor ? { cursor } : {}),
      });
      if (!Array.isArray(data?.records)) throw new Error("PDS returned an invalid drawing list.");
      for (const entry of data.records) {
        let id;
        try {
          id = checkEntry(entry, agent.assertDid);
        } catch (error) {
          if (!onDamaged) throw error;
          onDamaged(entry);
          continue;
        }
        found.set(id, { ...entry, id });
      }
      cursor = data.cursor;
      if (cursor !== undefined && (typeof cursor !== "string" || cursors.has(cursor))) {
        throw new Error("PDS returned an invalid pagination cursor.");
      }
      if (cursor) cursors.add(cursor);
    } while (cursor);
    return [...found.values()];
  }
  const savedTime = (entry) => validTime(entry.value.updatedAt) ? entry.value.updatedAt
    : validTime(entry.value.createdAt) ? entry.value.createdAt : timeFromRecordKey(entry.id);
  async function decode(agent, entry) {
    const { size, pixels } = await boardIO.loadBoard(agent, entry.id);
    checkEntry(entry, agent.assertDid);
    const drawing = snapshot({ size, pixels, title: entry.value.title });
    return { ...drawing, id: entry.id, uri: entry.uri, cid: entry.cid, savedAt: savedTime(entry) };
  }

  /**
   * Saves a copy of the drawing as a new PDS record.
   * @param {{size: number, pixels: string[], title?: string}} canvas - The current drawing.
   *   A missing or blank title is saved as "Untitled".
   * @returns {Promise<object>} The saved drawing, including its record URI and CID.
   */
  async function saveDraft(canvas) {
    const drawing = snapshot(canvas);
    const agent = agentFor();
    const did = agent.assertDid;
    const result = await boardIO.saveBoard(agent, drawing.pixels, drawing.size, drawing.title);
    const id = idFromUri(result.uri, did);
    const entry = await getEntry(agent, id);
    if (!entry) throw new Error("PDS save could not be confirmed. Reload before retrying.");
    return decode(agent, entry);
  }
  /**
   * Lists saved drawings, with the most recently saved first.
   * @returns {Promise<object[]>} The drawings and their record details.
   */
  async function listDrafts() {
    const agent = agentFor();
    const result = [];
    for (const entry of await entries(agent)) result.push(await decode(agent, entry));
    return result.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  }
  /**
   * Lists saved drawings without their pictures, with the most recently saved first.
   * It reads only the records, so it stays fast with many drawings (gallery, issue #19).
   * A damaged record is skipped and counted, so it does not hide the other drawings.
   * @returns {Promise<{drawings: object[], skippedCount: number}>} Each drawing is
   *   `{ id, title, size, savedAt, imageCid, cid, uri }`.
   */
  async function listDraftSummaries() {
    const agent = agentFor();
    let skippedCount = 0;
    const found = await entries(agent, () => { skippedCount += 1; });
    const drawings = found.map((entry) => ({
      id: entry.id, title: entry.value.title, size: entry.value.width,
      savedAt: savedTime(entry), imageCid: entry.value.image.ref.$link,
      cid: entry.cid, uri: entry.uri,
    }));
    drawings.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
    return { drawings, skippedCount };
  }
  /**
   * Reads the saved PNG of a drawing, without decoding it, so the page can show it as an image.
   * @param {string} imageCid - The PNG reference from listDraftSummaries().
   * @returns {Promise<Blob>} The PNG file.
   */
  async function loadDraftImage(imageCid) {
    if (typeof imageCid !== "string" || imageCid === "") {
      throw new Error("A drawing image reference is required.");
    }
    const agent = agentFor();
    const { data } = await agent.com.atproto.sync.getBlob({ did: agent.assertDid, cid: imageCid });
    return data;
  }
  /**
   * Loads a saved PNG and converts it back to editable pixels.
   * @param {string} id - The record key selected by the UI.
   * @returns {Promise<object|null>} The drawing, or null if its record is absent.
   */
  async function loadDraft(id) {
    const agent = agentFor();
    const entry = await getEntry(agent, id);
    return entry ? decode(agent, entry) : null;
  }
  /**
   * Updates the same record and preserves its creation time.
   * @param {string} id - The existing record key.
   * @param {{size: number, pixels: string[], title?: string}} canvas - The replacement drawing.
   *   A missing or blank title is saved as "Untitled".
   * @returns {Promise<object>} The updated drawing, including its record URI and CID.
   */
  async function updateDraft(id, canvas) {
    const drawing = snapshot(canvas);
    const readAgent = agentFor();
    const entry = await getEntry(readAgent, id);
    if (!entry) throw new Error("This drawing no longer exists. Save it as a new drawing.");
    const agent = agentFor(entry);
    if (agent.assertDid !== readAgent.assertDid) throw new Error("Your account changed.");
    const result = await boardIO.updateBoard(
      agent, drawing.pixels, drawing.size, id, drawing.title,
    );
    if (idFromUri(result.uri, agent.assertDid) !== id) {
      throw new Error("PDS returned another drawing.");
    }
    const saved = await getEntry(agent, id);
    if (!saved) throw new Error("PDS update could not be confirmed. Reload before retrying.");
    return decode(agent, saved);
  }
  /**
   * Deletes a saved drawing. Rejects if the record changed after it was read.
   * @param {string} id - The selected record key.
   * @returns {Promise<boolean>} Whether an existing record was deleted.
   */
  async function deleteDraft(id) {
    const agent = agentFor();
    const entry = await getEntry(agent, id);
    if (!entry) return false;
    await agent.com.atproto.repo.deleteRecord({
      repo: agent.assertDid, collection, rkey: id, ...(entry.cid ? { swapRecord: entry.cid } : {}),
    });
    return true;
  }
  return {
    saveDraft, listDrafts, listDraftSummaries, loadDraft, loadDraftImage, updateDraft, deleteDraft,
  };
}
