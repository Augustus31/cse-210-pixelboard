import { gridWidth, gridHeight, copyGrid, setGrid } from '../canvas/main.js';
import { beginStep, endStep } from '../canvas/history.js';

/**
 * Copies the current canvas for the drafts API, including transparent cells.
 * @returns {{size: number, pixels: string[]}} The square drawing in row-major order.
 */
export function readEditorDrawing() {
  if (gridWidth !== gridHeight) throw new Error('Only square drawings can be saved.');
  return { size: gridWidth, pixels: copyGrid().flat() };
}

/**
 * Restores a saved drawing as one undo step, using the existing canvas model.
 * @param {{size: number, pixels: string[]}} drawing - The saved drawing.
 * @returns {void}
 */
export function applyEditorDrawing(drawing) {
  const rows = Array.from({ length: drawing.size }, (_, row) =>
    drawing.pixels.slice(row * drawing.size, (row + 1) * drawing.size)
      .map((color) => color.length === 7 ? color + 'ff' : color));
  beginStep();
  try {
    if (!setGrid(rows)) throw new Error('The saved drawing could not be restored.');
  } finally {
    endStep();
  }
  const select = document.getElementById('size-select');
  if (![...select.options].some((option) => Number(option.value) === drawing.size)) {
    select.add(new Option(`${drawing.size} × ${drawing.size}`, String(drawing.size)));
  }
  select.value = String(drawing.size);
}
