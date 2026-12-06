import { gridWidth, gridHeight, copyGrid } from '../../canvas/main.js';

/**
 * Copies the current canvas for a PDS save, including transparent cells.
 * @returns {{size: number, pixels: string[]}} The square drawing in row-major order.
 */
export function readEditorDrawing() {
  if (gridWidth !== gridHeight) throw new Error('Only square drawings can be saved.');
  return { size: gridWidth, pixels: copyGrid().flat() };
}
