/**
 * Puts a saved drawing on the canvas, for example from the gallery's Load button.
 * @module canvas/replaceDrawing
 */
import { setGrid } from './main.js';
import { beginStep, endStep } from './history.js';

// '#rrggbb' or '#rrggbbaa', in upper or lower case
const HEX_COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

// The grid sizes that the editor offers. Keep them the same as the size menu in index.html.
// The PDS record format allows 1 to 512, so a saved drawing (for example an old 25 x 25
// draft) can have another size. The editor does not load it.
export const EDITOR_GRID_SIZES = [32, 64, 128, 256];

/**
 * @param {number} size - In cells, for the width and the height
 * @returns {boolean} True when the size menu offers this size
 */
export function isEditorGridSize(size) {
  return EDITOR_GRID_SIZES.includes(size);
}

/**
 * Makes grid rows from a flat list of colors. The colors get the form of the grid:
 * '#rrggbbaa' in lower case. A color without alpha is fully visible.
 * @param {{size: number, pixels: string[]}} drawing - A square drawing; the pixels are row by row
 * @returns {string[][]|null} The rows, or null when the drawing is broken
 */
export function gridFromPixels({ size, pixels }) {
  if (Number.isInteger(size) == false || size < 1) return null;
  if (Array.isArray(pixels) == false || pixels.length !== size * size) return null;

  const rows = [];
  for (let row = 0; row < size; row++) {
    const cells = [];
    for (let column = 0; column < size; column++) {
      const color = pixels[row * size + column];
      if (typeof color !== 'string' || HEX_COLOR.test(color) == false) return null;
      cells.push(color.length === 7 ? `${color.toLowerCase()}ff` : color.toLowerCase());
    }
    rows.push(cells);
  }
  return rows;
}

/**
 * Replaces the drawing and its size with a saved drawing. This is one undo step,
 * so Undo gives back the drawing that was on the canvas before.
 * @param {{size: number, pixels: string[]}} drawing - The pixels are row by row
 * @returns {boolean} False when the drawing is broken or its size is not an editor size;
 *   then nothing changes
 */
export function replaceDrawing(drawing) {
  if (isEditorGridSize(drawing.size) == false) return false;
  const rows = gridFromPixels(drawing);
  if (rows === null) return false;

  beginStep();
  setGrid(rows);
  endStep();
  return true;
}
