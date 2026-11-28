/**
 * It is only a background. It holds no pixel data, and it is not in the saved image.
 * @module canvas/UI/checkerboardUI
 */
import { gridWidth, gridHeight, subscribe, DEFAULT_CELL_SIZE } from '../main.js';

export const DEFAULT_CHECKER_LIGHT = '#ffffff';
export const DEFAULT_CHECKER_DARK = '#dddddd';

/**
 * The container must have `display: grid`. The checkerboard and the canvas
 * both go in grid area 1 / 1, so the canvas is exactly above the checkerboard.
 * Make the checkerboard first, then the canvas.
 * @param {HTMLElement|string} container - An element or a CSS selector
 * @param {Object} [options]
 * @param {number} [options.cellSize=DEFAULT_CELL_SIZE] - In screen pixels.
 *   Use the same value as the canvas.
 * @param {number} [options.squareSize=cellSize] - In screen pixels
 * @param {string} [options.lightColor=DEFAULT_CHECKER_LIGHT]
 * @param {string} [options.darkColor=DEFAULT_CHECKER_DARK]
 * @returns {{element: HTMLElement, draw: () => void, destroy: () => void}}
 *   draw() runs by itself each time the grid changes.
 */
export function createCheckerboard(container, {
  cellSize = DEFAULT_CELL_SIZE,
  squareSize = cellSize,
  lightColor = DEFAULT_CHECKER_LIGHT,
  darkColor = DEFAULT_CHECKER_DARK,
} = {}) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  // The wrapper has the size of the canvas on screen. It hides the squares outside that size.
  const element = document.createElement('div');
  element.className = 'canvas-checkerboard';
  element.setAttribute('aria-hidden', 'true');

  element.style.gridArea = '1 / 1';
  element.style.overflow = 'hidden';

  // The pattern is a <canvas> with one canvas pixel for each square, the same as the color grid.
  // A repeated CSS background is not used: Safari rounds the tile size to full pixels,
  // so the squares move away from the cells when the cell size is not a full number.
  const pattern = document.createElement('canvas');
  pattern.className = 'canvas-checkerboard-pattern';
  pattern.style.display = 'block';

  // No smoothing when CSS makes the pattern larger
  pattern.style.imageRendering = 'pixelated';
  element.append(pattern);

  const context = pattern.getContext('2d');

  function draw() {
    const screenWidth = gridWidth * cellSize;
    const screenHeight = gridHeight * cellSize;
    element.style.width = `${screenWidth}px`;
    element.style.height = `${screenHeight}px`;

    // The small tolerance stops an extra square from a floating point error.
    const columns = Math.ceil(screenWidth / squareSize - 0.000001);
    const rows = Math.ceil(screenHeight / squareSize - 0.000001);

    if (pattern.width !== columns) {
      pattern.width = columns;
    }
    if (pattern.height !== rows) {
      pattern.height = rows;
    }

    pattern.style.width = `${columns * squareSize}px`;
    pattern.style.height = `${rows * squareSize}px`;

    context.fillStyle = lightColor;
    context.fillRect(0, 0, columns, rows);

    context.fillStyle = darkColor;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const isDarkSquare = (row + column) % 2 === 1;
        if (isDarkSquare) {
          context.fillRect(column, row, 1, 1);
        }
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

  return { element, draw, destroy };
}
