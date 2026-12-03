/**
 * Decides where Save writes. The title is the name of a drawing: a new title makes a new
 * drawing, and a Save with the title of a saved drawing replaces it after the user says yes
 * (the page always asks). The canvas belongs to a PDS record after a Save or a gallery Load;
 * when several saved drawings have the title, Save replaces that record.
 * @module storage/savedDrawing
 */
import { DEFAULT_TITLE } from './pdsImageStore.js';

/**
 * @typedef {Object} SavedRecord
 * @property {string} id - The record key of the drawing in the PDS
 * @property {number} size - The canvas size of the drawing, in cells
 * @property {string} did - The account that owns the record
 * @property {string} title - The title in the record, exactly as saved
 */

/**
 * Gives the title that the store saves: a blank title becomes "Untitled", and any other
 * title stays exactly as typed (the same rule as pdsImageStore.js).
 * @param {string|undefined} title - The text of the title box
 * @returns {string}
 */
export function saveTitle(title) {
  if (title === undefined || title.trim() === '') return DEFAULT_TITLE;
  return title;
}

/**
 * Finds the saved drawing that a Save with this title replaces. The titles are compared
 * exactly, as saved. When several drawings have the title, the drawing of the canvas
 * (`preferredId`) is used, else the newest.
 * @param {{id: string, title: string}[]} drawings - Newest first, from listDraftSummaries()
 * @param {string|undefined} title - The text of the title box
 * @param {string|null} [preferredId] - The record of the canvas, from idToUpdate()
 * @returns {{id: string, title: string}|null} The drawing to replace, or null
 */
export function findSameTitle(drawings, title, preferredId = null) {
  const name = saveTitle(title);
  const sameTitle = drawings.filter((drawing) => drawing.title === name);
  return sameTitle.find((drawing) => drawing.id === preferredId) ?? sameTitle[0] ?? null;
}

/**
 * Makes the memory of the canvas record. It starts empty: the first Save makes a new record.
 * @returns {{
 *   remember: (record: SavedRecord) => void,
 *   forget: () => void,
 *   forgetIfId: (id: string) => boolean,
 *   idToUpdate: (canvas: {did: string, size: number, title: string}) => string|null,
 * }}
 */
export function createSavedDrawing() {
  /** @type {SavedRecord|null} */
  let current = null;

  // Keep a copy, so a later change to the caller's object does not change it
  function remember({ id, size, did, title }) {
    current = { id, size, did, title };
  }

  function forget() {
    current = null;
  }

  // For a gallery Delete: the deleted record cannot be updated, so the next Save makes a new one
  function forgetIfId(id) {
    if (current === null || current.id !== id) return false;
    current = null;
    return true;
  }

  // A new title or a new canvas size is a new drawing, and another account cannot write
  // this record, so each of them gives null
  function idToUpdate({ did, size, title }) {
    if (current === null) return null;
    if (current.did !== did || current.size !== size) return null;
    if (current.title !== saveTitle(title)) return null;
    return current.id;
  }

  return { remember, forget, forgetIfId, idToUpdate };
}
