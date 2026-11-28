/**
 * Holds the color grid. The grid is the image. The screen only shows it.
 * All colors are '#rrggbbaa' in lower case. Rows and columns start at 0 at the top left.
 * @module canvas/main
 */

export const EMPTY_CELL = '#00000000';

// In screen pixels
export const DEFAULT_CELL_SIZE = 16;

const DEFAULT_GRID_SIZE = 32;
export let gridWidth = DEFAULT_GRID_SIZE;
export let gridHeight = DEFAULT_GRID_SIZE;
export let grid = makeEmptyGrid(gridWidth, gridHeight);

const subscribers = new Set();

/**
 * Calls `listener` with the grid after each change of a cell color or the grid size.
 * @returns {() => void} Call this function to stop the calls
 */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

function makeEmptyGrid(width, height) {
  const rows = [];
  for (let row = 0; row < height; row++) {
    const cells = [];
    for (let column = 0; column < width; column++) {
      cells.push(EMPTY_CELL);
    }
    rows.push(cells);
  }
  return rows;
}

export function isInGrid(row, column) {
  if (Number.isInteger(row) == false) return false;
  if (Number.isInteger(column) == false) return false;
  if (row < 0) return false;
  if (row >= gridHeight) return false;
  if (column < 0) return false;
  if (column >= gridWidth) return false;
  return true;
}

// Returns null when the cell is not in the grid.
export function getCell(row, column) {
  if (isInGrid(row, column) == false) return null;
  return grid[row][column];
}

// Returns false when the cell is not in the grid. The same color still returns true.
export function setCell(row, column, cellColor) {
  if (isInGrid(row, column) == false) return false;

  // Same color: do not call the subscribers. This also stops a loop.
  if (grid[row][column] === cellColor) return true;

  grid[row][column] = cellColor;
  for (const listener of subscribers) listener(grid);
  return true;
}

// Calls the subscribers one time only, so the canvas draws one time and not one time
// for each cell. Cells outside the grid are ignored. Returns the number of changed cells.
export function setCells(cells, cellColor) {
  let changedCount = 0;
  for (const cell of cells) {
    if (isInGrid(cell.row, cell.column) == false) continue;
    if (grid[cell.row][cell.column] === cellColor) continue;
    grid[cell.row][cell.column] = cellColor;
    changedCount = changedCount + 1;
  }

  // No change: do not call the subscribers
  if (changedCount === 0) return 0;

  for (const listener of subscribers) listener(grid);
  return changedCount;
}

// The same as setCells(), but each cell has its own color. For a stroke that blends colors.
// coloredCells: [{row, column, color}]
export function setCellColors(coloredCells) {
  let changedCount = 0;
  for (const cell of coloredCells) {
    if (isInGrid(cell.row, cell.column) == false) continue;
    if (grid[cell.row][cell.column] === cell.color) continue;
    grid[cell.row][cell.column] = cell.color;
    changedCount = changedCount + 1;
  }

  // No change: do not call the subscribers
  if (changedCount === 0) return 0;

  for (const listener of subscribers) listener(grid);
  return changedCount;
}

// All cells become empty. A size that is not a whole number above 0 is ignored.
// Returns false for it.
export function setGridSize(width, height) {
  if (Number.isInteger(width) == false) return false;
  if (Number.isInteger(height) == false) return false;
  if (width < 1) return false;
  if (height < 1) return false;

  gridWidth = width;
  gridHeight = height;
  grid = makeEmptyGrid(gridWidth, gridHeight);

  for (const listener of subscribers) listener(grid);
  return true;
}

// A change to the copy does not change the grid.
export function copyGrid() {
  const rows = [];
  for (let row = 0; row < gridHeight; row++) {
    const cells = [];
    for (let column = 0; column < gridWidth; column++) {
      cells.push(grid[row][column]);
    }
    rows.push(cells);
  }
  return rows;
}

// 1 or more rows, all with the same length of 1 or more, and each cell is a string
function isValidGrid(rows) {
  if (Array.isArray(rows) == false) return false;
  if (rows.length < 1) return false;
  if (Array.isArray(rows[0]) == false) return false;

  const width = rows[0].length;
  if (width < 1) return false;

  for (const cells of rows) {
    if (Array.isArray(cells) == false) return false;
    if (cells.length !== width) return false;
    for (const cell of cells) {
      if (typeof cell !== 'string') return false;
    }
  }
  return true;
}

// The grid size becomes the size of `newGrid`. The grid keeps a copy, so a later change
// to `newGrid` does not change the grid. An invalid grid is ignored. Returns false for it.
export function setGrid(newGrid) {
  if (isValidGrid(newGrid) == false) return false;

  const rows = [];
  for (const cells of newGrid) {
    rows.push(cells.slice());
  }

  gridHeight = rows.length;
  gridWidth = rows[0].length;
  grid = rows;

  for (const listener of subscribers) listener(grid);
  return true;
}

// Returns the number of changed cells. Subscribers are called only when a cell changed.
export function clearGrid() {
  let changedCount = 0;
  for (let row = 0; row < gridHeight; row++) {
    for (let column = 0; column < gridWidth; column++) {
      if (grid[row][column] === EMPTY_CELL) continue;
      grid[row][column] = EMPTY_CELL;
      changedCount = changedCount + 1;
    }
  }

  // No change: do not call the subscribers
  if (changedCount === 0) return 0;

  for (const listener of subscribers) listener(grid);
  return changedCount;
}

export { createCheckerboard } from './UI/checkerboardUI.js';
export { createCanvas } from './UI/canvasUI.js';
export { screenToCell } from './screenToCell.js';
export { stampCells, lineCells, strokeCells, STROKE_SHAPES } from './stroke.js';
export { floodCells } from './floodFill.js';
