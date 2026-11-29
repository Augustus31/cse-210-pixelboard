/**
 * The eraser tool. It is the same as the pencil, but it writes EMPTY_CELL
 * and not the central color.
 * @module canvas/tools/eraser
 */
import { setCells, EMPTY_CELL } from '../main.js';
import { strokeCells } from '../stroke.js';
import { strokeSize, strokeShape } from './main.js';

export function onDown(cell) {
  const cells = strokeCells(cell.row, cell.column, cell.row, cell.column, strokeSize, strokeShape);
  setCells(cells, EMPTY_CELL);
}

export function onMove(fromCell, toCell) {
  const cells = strokeCells(
    fromCell.row, fromCell.column, toCell.row, toCell.column, strokeSize, strokeShape,
  );
  setCells(cells, EMPTY_CELL);
}

export function onUp() {}
