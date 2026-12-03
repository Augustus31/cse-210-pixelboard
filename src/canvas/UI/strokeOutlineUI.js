/**
 * The hover outline: the cells that the active tool will change on pointer down.
 * @module canvas/UI/strokeOutlineUI
 */
import { gridWidth, gridHeight, isInGrid, subscribe, DEFAULT_CELL_SIZE } from '../main.js';
import { stampCells } from '../stroke.js';
import {
  tool, strokeSize, strokeShape, subscribe as subscribeTools,
} from '../tools/main.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

// The other tools use one cell
const STAMP_TOOLS = ['pencil', 'eraser', 'line'];

/**
 * SVG path data with one line for each cell side that has no cell of the group next to it.
 * @param {{row: number, column: number}[]} cells
 * @param {number} [cellSize=1] - The path units for one cell. 1 gives cell units.
 * @returns {string} For example 'M0 0L1 0M1 0L1 1'. Empty for no cells.
 */
export function outlinePath(cells, cellSize = 1) {
  const cellKeys = new Set();
  for (const cell of cells) {
    cellKeys.add(`${cell.row},${cell.column}`);
  }

  let path = '';
  for (const cell of cells) {
    const top = cell.row * cellSize;
    const bottom = (cell.row + 1) * cellSize;
    const left = cell.column * cellSize;
    const right = (cell.column + 1) * cellSize;

    if (cellKeys.has(`${cell.row - 1},${cell.column}`) == false) {
      path = path + `M${left} ${top}L${right} ${top}`;
    }
    if (cellKeys.has(`${cell.row + 1},${cell.column}`) == false) {
      path = path + `M${left} ${bottom}L${right} ${bottom}`;
    }
    if (cellKeys.has(`${cell.row},${cell.column - 1}`) == false) {
      path = path + `M${left} ${top}L${left} ${bottom}`;
    }
    if (cellKeys.has(`${cell.row},${cell.column + 1}`) == false) {
      path = path + `M${right} ${top}L${right} ${bottom}`;
    }
  }
  return path;
}

/**
 * The container must have `display: grid`. The outline goes in grid area 1 / 1,
 * the same as the checkerboard and the canvas. Make it after the canvas, so it is on top.
 * The outline ignores pointer events, so it does not block the canvas.
 * @param {HTMLElement|string} container - An element or a CSS selector
 * @param {Object} [options]
 * @param {number} [options.cellSize=DEFAULT_CELL_SIZE] - In screen pixels.
 *   Use the same value as the canvas.
 * @returns {{element: HTMLElement, show: (cell: {row: number, column: number}) => void,
 *   hide: () => void, setCellSize: (cellSize: number) => void, destroy: () => void}}
 */
export function createStrokeOutline(container, { cellSize = DEFAULT_CELL_SIZE } = {}) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  // The wrapper is a <div>, because `hidden` does not work on SVG elements in all browsers
  const element = document.createElement('div');
  element.className = 'canvas-stroke-outline';
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;
  element.style.gridArea = '1 / 1';
  element.style.pointerEvents = 'none';

  // Safari can draw the canvas above the elements after it, so the outline asks to be on top
  element.style.position = 'relative';
  element.style.zIndex = '1';

  // A stamp near an edge has cells outside the grid. Those lines are not shown.
  element.style.overflow = 'hidden';

  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.style.display = 'block';
  svg.style.width = '100%';
  svg.style.height = '100%';
  element.append(svg);

  // The path is in screen pixels, so the line width is in screen pixels too.
  // A viewBox in cell units with `vector-effect: non-scaling-stroke` does not show in Safari.
  function createLine(lineColor, lineWidth) {
    const line = document.createElementNS(SVG_NAMESPACE, 'path');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', lineColor);
    line.setAttribute('stroke-width', String(lineWidth));
    svg.append(line);
    return line;
  }

  // A wide white line below a thin dark line, so the outline shows on light and dark colors
  const lightLine = createLine('white', 3);
  const darkLine = createLine('#222222', 1);

  // null when the outline is hidden
  let pointerCell = null;

  function draw() {
    const screenWidth = gridWidth * cellSize;
    const screenHeight = gridHeight * cellSize;
    element.style.width = `${screenWidth}px`;
    element.style.height = `${screenHeight}px`;

    // One unit is one screen pixel
    svg.setAttribute('viewBox', `0 0 ${screenWidth} ${screenHeight}`);

    if (pointerCell === null) {
      element.hidden = true;
      return;
    }

    let cells = [pointerCell];
    if (STAMP_TOOLS.includes(tool)) {
      cells = stampCells(pointerCell.row, pointerCell.column, strokeSize, strokeShape);
    }

    const path = outlinePath(cells, cellSize);
    lightLine.setAttribute('d', path);
    darkLine.setAttribute('d', path);
    element.hidden = false;
  }

  // A cell outside the grid hides the outline.
  function show(cell) {
    if (isInGrid(cell.row, cell.column) == false) {
      hide();
      return;
    }
    pointerCell = { row: cell.row, column: cell.column };
    draw();
  }

  function hide() {
    pointerCell = null;
    element.hidden = true;
  }

  function setCellSize(newCellSize) {
    cellSize = newCellSize;
    draw();
  }

  draw();
  containerElement.append(element);

  const unsubscribeGrid = subscribe(draw);
  const unsubscribeTools = subscribeTools(draw);

  function destroy() {
    unsubscribeGrid();
    unsubscribeTools();
    element.remove();
  }

  return { element, show, hide, setCellSize, destroy };
}
