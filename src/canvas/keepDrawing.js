/**
 * Keeps the drawing alive. Common examples of when a user
 * would want to keep a drawing alive is:
 *  - forgot to sign in
 *      after signing in they can continue drawing w/out losing canvas
 * @module canvas/keepDrawing
 */
import { copyGrid, setGrid, hasDrawing } from './main.js';

export const KEPT_DRAWING_KEY = 'pixelboard:kept-drawing';

/**
 * Writes the grid and the title to `storage`. Does nothing when the grid is empty.
 * @param {Object} options
 * @param {string} options.title - The drawing name
 * @param {Storage} [options.storage] - sessionStorage by default
 * @returns {boolean} True when the drawing was written
 */
export function keepDrawing({ title, storage = globalThis.sessionStorage }) {
  if (!storage) return false;
  if (hasDrawing() == false) return false;
  try {
    storage.setItem(KEPT_DRAWING_KEY, JSON.stringify({ grid: copyGrid(), title }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Removes a kept drawing without restoring it, for example when login did not start.
 * @param {Storage} [storage] - sessionStorage by default
 */
export function forgetKeptDrawing(storage = globalThis.sessionStorage) {
  if (!storage) return;
  try {
    storage.removeItem(KEPT_DRAWING_KEY);
  } catch {
    // A blocked storage has nothing to remove
  }
}

/**
 * Puts a kept drawing back in the grid and removes it from `storage`.
 * @param {Storage} [storage] - sessionStorage by default
 * @returns {{title: string}|null} The kept title, or null when nothing was restored
 */
export function restoreDrawing(storage = globalThis.sessionStorage) {
  let text;
  let kept;

  if (!storage) return null;

  try {
    text = storage.getItem(KEPT_DRAWING_KEY);
  } catch {
    return null;
  }
  if (text === null) return null;
  forgetKeptDrawing(storage);

  try {
    kept = JSON.parse(text);
  } catch {
    return null;
  }
  if (kept === null || typeof kept !== 'object') return null;
  if (setGrid(kept.grid) == false) return null;

  let title = '';
  if (typeof kept.title === 'string') {
    title = kept.title;
  }
  return { title };
}
