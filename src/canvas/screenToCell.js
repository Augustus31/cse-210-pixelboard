/**
 * @module canvas/screenToCell
 */
import { gridWidth, gridHeight } from './main.js';

/**
 * The cell can be outside the grid. Use isInGrid() to check it.
 * @param {number} clientX - For example event.clientX
 * @param {number} clientY - For example event.clientY
 * @param {{left: number, top: number, width: number, height: number}} canvasRect -
 *   From canvas.getBoundingClientRect()
 * @returns {{row: number, column: number}}
 */
export function screenToCell(clientX, clientY, canvasRect) {

  // In screen pixels
  const localX = clientX - canvasRect.left;
  const localY = clientY - canvasRect.top;

  const cellWidth = canvasRect.width / gridWidth;
  const cellHeight = canvasRect.height / gridHeight;

  const column = Math.floor(localX / cellWidth);
  const row = Math.floor(localY / cellHeight);

  return { row, column };
}
