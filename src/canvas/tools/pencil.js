/**
 * The pencil tool. It paints the central color on each cell of a stroke.
 * One stroke blends each cell one time only, so a second pass of the same stroke
 * on a cell does not make the cell more opaque.
 * @module canvas/tools/pencil
 */
import {
  gridWidth, gridHeight, isInGrid, copyGrid, setCellColors,
} from '../main.js';
import { strokeCells } from '../stroke.js';
import { blendColors } from '../blend.js';
import { color } from '../../color/main.js';
import { strokeSize, strokeShape, blend } from './main.js';

// null when no stroke is active.
// The pencil blends with these colors, not with the colors that the stroke painted.
let strokeStartGrid = null;

// 'row,column' keys
let paintedCells = new Set();

function startStroke() {
  strokeStartGrid = copyGrid();
  paintedCells = new Set();
}

// The size is different when the grid size changed during the stroke.
function isStrokeCurrent() {
  if (strokeStartGrid === null) return false;
  if (strokeStartGrid.length !== gridHeight) return false;
  if (strokeStartGrid[0].length !== gridWidth) return false;
  return true;
}

function paintCells(cells) {
  const coloredCells = [];
  for (const cell of cells) {
    if (isInGrid(cell.row, cell.column) == false) continue;

    const cellKey = `${cell.row},${cell.column}`;
    if (paintedCells.has(cellKey)) continue;
    paintedCells.add(cellKey);

    let newColor = color;
    if (blend) {
      const startColor = strokeStartGrid[cell.row][cell.column];
      newColor = blendColors(color, startColor);
    }
    coloredCells.push({ row: cell.row, column: cell.column, color: newColor });
  }
  setCellColors(coloredCells);
}

export function onDown(cell) {
  startStroke();
  const cells = strokeCells(cell.row, cell.column, cell.row, cell.column, strokeSize, strokeShape);
  paintCells(cells);
}

export function onMove(fromCell, toCell) {

  // A move with no pointer down before it, or after a change of the grid size
  if (isStrokeCurrent() == false) {
    startStroke();
  }

  const cells = strokeCells(
    fromCell.row, fromCell.column, toCell.row, toCell.column, strokeSize, strokeShape,
  );
  paintCells(cells);
}

export function onUp() {
  strokeStartGrid = null;
  paintedCells = new Set();
}
