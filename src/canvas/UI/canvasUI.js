/**
 * @module canvas/UI/canvasUI
 */
import {
  grid, gridWidth, gridHeight, subscribe, EMPTY_CELL, DEFAULT_CELL_SIZE,
} from '../main.js';

/**
 * The container must have `display: grid`. The checkerboard and the canvas
 * both go in grid area 1 / 1, so the canvas is exactly above the checkerboard.
 * Make the checkerboard first, then the canvas.
 * @param {HTMLElement|string} container - An element or a CSS selector
 * @param {Object} [options]
 * @param {number} [options.cellSize=DEFAULT_CELL_SIZE] - In screen pixels.
 *   Use the same value as the checkerboard.
 * @returns {{element: HTMLCanvasElement, draw: () => void,
 *   setCellSize: (cellSize: number) => void, destroy: () => void}}
 *   draw() runs by itself each time the grid changes. setCellSize() changes only the size
 *   on screen, so the zoom can call it often.
 */
export function createCanvas(container, { cellSize = DEFAULT_CELL_SIZE } = {}) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  const element = document.createElement('canvas');
  element.className = 'canvas-grid';
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', 'Pixel art canvas');

  element.style.gridArea = '1 / 1';

  // No smoothing when CSS makes the canvas larger
  element.style.imageRendering = 'pixelated';

  const context = element.getContext('2d');

  function applySize() {
    element.style.width = `${gridWidth * cellSize}px`;
    element.style.height = `${gridHeight * cellSize}px`;
  }

  function setCellSize(newCellSize) {
    cellSize = newCellSize;
    applySize();
  }

  function draw() {

    // One canvas pixel for each cell. A change of width or height also clears the canvas.
    if (element.width !== gridWidth) {
      element.width = gridWidth;
    }
    if (element.height !== gridHeight) {
      element.height = gridHeight;
    }

    applySize();

    context.clearRect(0, 0, gridWidth, gridHeight);

    for (let row = 0; row < gridHeight; row++) {
      for (let column = 0; column < gridWidth; column++) {
        const cellColor = grid[row][column];
        if (cellColor === EMPTY_CELL) continue;
        context.fillStyle = cellColor;
        context.fillRect(column, row, 1, 1);
      }
    }
  }

  draw();
  containerElement.append(element);

  const unsubscribe = subscribe(draw);

  function destroy() {
    unsubscribe();
    element.remove();
  }

  return { element, draw, setCellSize, destroy };
}
