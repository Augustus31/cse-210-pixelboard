/**
 * The fill tool. It writes the central color to the connected area of cells
 * that have the same color as the cell below the pointer.
 * @module canvas/tools/fill
 */
import { setCells } from '../main.js';
import { floodCells } from '../floodFill.js';
import { color } from '../../color/main.js';

export function onDown(cell) {
  const cells = floodCells(cell.row, cell.column);
  setCells(cells, color);
}

// A fill occurs only on pointer down
export function onMove() {}

export function onUp() {}
