/**
 * The eyedropper tool. It makes the color of one cell the central color.
 * Empty cells and cells outside the grid keep the central color.
 * @module canvas/tools/eyedropper
 */
import { getCell, EMPTY_CELL } from '../main.js';
import { setColor } from '../../color/main.js';

// true when the active stroke changed the central color at least one time
let pickedColor = false;

function pickColor(cell) {
  const cellColor = getCell(cell.row, cell.column);

  // null: the cell is not in the grid
  if (cellColor === null) return;
  if (cellColor === EMPTY_CELL) return;

  setColor(cellColor);
  pickedColor = true;
}

export function onDown(cell) {
  pickedColor = false;
  pickColor(cell);
}

export function onMove(fromCell, toCell) {
  pickColor(toCell);
}

// Returns true when the stroke picked a color. tools/main.js then goes back to the last tool.
export function onUp() {
  const result = pickedColor;
  pickedColor = false;
  return result;
}
