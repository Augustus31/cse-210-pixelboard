/**
 * The line tool. Press on a cell, drag, and release: a straight line goes from the
 * start cell to the end cell, with the stroke size, the stroke shape and the blend setting.
 * @module canvas/tools/line
 */
import { gridWidth, gridHeight, isInGrid, copyGrid, setGrid } from '../main.js';
import { strokeCells } from '../stroke.js';
import { color } from '../../color/main.js';
import { strokeSize, strokeShape, blend } from './main.js';
import { blendColors } from './pencil.js';

// The grid before the line. null when no line is active.
// Each move draws the line again on a copy of it, so the old preview line goes away.
let startGrid = null;
let startCell = null;

function startLine(cell) {
  startGrid = copyGrid();
  startCell = cell;
}

// The size is different when the grid size changed during the line.
function isLineCurrent() {
  if (startGrid === null) return false;
  if (startGrid.length !== gridHeight) return false;
  if (startGrid[0].length !== gridWidth) return false;
  return true;
}

function drawLine(endCell) {
  const newGrid = copyGridFrom(startGrid);
  const cells = strokeCells(
    startCell.row, startCell.column, endCell.row, endCell.column, strokeSize, strokeShape,
  );

  for (const cell of cells) {
    if (isInGrid(cell.row, cell.column) == false) continue;

    let newColor = color;
    if (blend) {
      newColor = blendColors(color, startGrid[cell.row][cell.column]);
    }
    newGrid[cell.row][cell.column] = newColor;
  }

  // one grid change for each move, so the canvas draws one time
  setGrid(newGrid);
}

function copyGridFrom(rows) {
  const copy = [];
  for (const cells of rows) {
    copy.push(cells.slice());
  }
  return copy;
}

export function onDown(cell) {
  startLine(cell);
  drawLine(cell);
}

export function onMove(fromCell, toCell) {

  // A move with no pointer down before it, or after a change of the grid size
  if (isLineCurrent() == false) {
    startLine(fromCell);
  }

  drawLine(toCell);
}

export function onUp() {
  startGrid = null;
  startCell = null;
}
