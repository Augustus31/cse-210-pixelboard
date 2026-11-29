/**
 * The fill tool. It writes the central color to the connected area of cells
 * that have the same color as the cell below the pointer.
 * @module canvas/tools/fill
 */
import { grid, isInGrid, setCells } from '../main.js';
import { color } from '../../color/main.js';

/**
 * The connected cells that have the same color as the start cell, with the start cell.
 * Cells that touch only at a corner are not connected.
 * @returns {{row: number, column: number}[]} Empty when the start cell is not in the grid
 */
export function floodCells(row, column) {
  if (isInGrid(row, column) == false) return [];

  const startColor = grid[row][column];
  const cells = [];

  const foundCells = new Set();
  foundCells.add(`${row},${column}`);

  const cellsToCheck = [{ row, column }];

  while (cellsToCheck.length > 0) {
    const cell = cellsToCheck.pop();
    cells.push(cell);

    const neighbors = [
      { row: cell.row - 1, column: cell.column },
      { row: cell.row + 1, column: cell.column },
      { row: cell.row, column: cell.column - 1 },
      { row: cell.row, column: cell.column + 1 },
    ];

    for (const neighbor of neighbors) {
      if (isInGrid(neighbor.row, neighbor.column) == false) continue;
      if (grid[neighbor.row][neighbor.column] !== startColor) continue;

      const key = `${neighbor.row},${neighbor.column}`;
      if (foundCells.has(key)) continue;

      foundCells.add(key);
      cellsToCheck.push(neighbor);
    }
  }
  return cells;
}

export function onDown(cell) {
  const cells = floodCells(cell.row, cell.column);
  setCells(cells, color);
}

// A fill occurs only on pointer down
export function onMove() {}

export function onUp() {}
