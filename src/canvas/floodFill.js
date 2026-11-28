/**
 * Gives the cells that the fill tool changes. It does not change the grid.
 * @module canvas/floodFill
 */
import { grid, isInGrid } from './main.js';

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
