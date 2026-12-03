/**
 * Remembers which PDS record the canvas belongs to, so Save updates that record
 * and does not make a copy. The record comes from the last Save, or from a gallery Load.
 * @module storage/savedDrawing
 */

/**
 * @typedef {Object} SavedRecord
 * @property {string} id - The record key of the drawing in the PDS
 * @property {number} size - The canvas size of the drawing, in cells
 * @property {string} did - The account that owns the record
 */

/**
 * Makes the memory of the canvas record. It starts empty: the first Save makes a new record.
 * @returns {{
 *   remember: (record: SavedRecord) => void,
 *   forget: () => void,
 *   forgetIfId: (id: string) => boolean,
 *   idToUpdate: (canvas: {did: string, size: number}) => string|null,
 * }}
 */
export function createSavedDrawing() {
  /** @type {SavedRecord|null} */
  let current = null;

  // Keep a copy, so a later change to the caller's object does not change it
  function remember({ id, size, did }) {
    current = { id, size, did };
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

  // A new canvas size is a new drawing, and another account cannot write this record,
  // so both make a new record (null)
  function idToUpdate({ did, size }) {
    if (current === null) return null;
    if (current.did !== did || current.size !== size) return null;
    return current.id;
  }

  return { remember, forget, forgetIfId, idToUpdate };
}
