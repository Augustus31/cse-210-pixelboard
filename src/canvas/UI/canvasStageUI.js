/**
 * Building the three layers of canvas, and handling corresponding events when the canvas changes
 * @module canvas/UI/canvasStageUI
 */
import { gridWidth, gridHeight, setGridSize, subscribe as subscribeGrid } from '../main.js';
import { clearHistory } from '../history.js';
import { scale, resetZoom, subscribe as subscribeZoom } from '../zoom.js';
import { createCheckerboard } from './checkerboardUI.js';
import { createCanvas } from './canvasUI.js';
import { createStrokeOutline } from './strokeOutlineUI.js';
import { createZoom } from './zoomUI.js';

/**
 * The number of parts that a CSS pixel can have in a cell size, so that each cell is
 * still a whole number of screen pixels.
 * With 2 or 4 screen pixels in each CSS pixel, a half CSS pixel is a whole number of
 * screen pixels, so the result is 2. In all other cases (for example 1, 1.5, or 3), it is 1.
 * The result is only 1 or 2, so the canvas step (256 cells / result) is a whole number.
 * @param {number} devicePixelRatio - For example window.devicePixelRatio
 * @returns {number} 1 or 2
 */
export function cellPixelParts(devicePixelRatio) {
  if (Number.isInteger(devicePixelRatio) == false) return 1;
  if (devicePixelRatio % 2 !== 0) return 1;
  return 2;
}

/**
 * The largest cell size that fits the longer side in the viewport, and that is a whole
 * number of screen pixels. A part of a screen pixel makes the checkerboard and the colors
 * disagree in Safari.
 * @param {number} viewportWidth - In CSS pixels
 * @param {number} width - In cells
 * @param {number} height - In cells
 * @param {number} [pixelParts=1] - From cellPixelParts(). 2 allows half CSS pixels.
 * @returns {number} In CSS pixels. 1 / pixelParts or more.
 */
export function cellSizeFor(viewportWidth, width, height, pixelParts = 1) {
  let longerSide = width;
  if (height > width) {
    longerSide = height;
  }

  let partsInCell = Math.floor((viewportWidth * pixelParts) / longerSide);
  if (partsInCell < 1) {
    partsInCell = 1;
  }
  return partsInCell / pixelParts;
}

/**
 * Reads the screen, and gives its pixel parts to the CSS (--cell-pixel), so the CSS
 * makes a canvas size that fits whole cells.
 * @returns {number} 1 or 2
 */
function applyCellPixelParts() {
  const pixelParts = cellPixelParts(window.devicePixelRatio);
  document.documentElement.style.setProperty('--cell-pixel', `${1 / pixelParts}px`);
  return pixelParts;
}

/**
 * The CSS must keep the viewport size the same for all grid sizes.
 * The functions always use the current layers, so callers keep them after a rebuild.
 * @param {HTMLElement} viewport - The fixed window, with `overflow: hidden`
 * @param {HTMLElement} stage - The element inside the viewport that holds the layers
 * @returns {{
 *   applyGridSize: (size: number) => void,
 *   getCanvasRect: () => DOMRect,
 *   showHover: (cell: {row: number, column: number}) => void,
 *   hideHover: () => void,
 *   getCellSize: () => number,
 *   destroy: () => void,
 * }}
 */
export function createCanvasStage(viewport, stage) {
  let checkerboard = null;
  let canvas = null;
  let strokeOutline = null;

  // The viewport width and the cell size when the layers were made, in CSS pixels
  let builtViewportSize = 0;
  let builtCellSize = 1;

  // The grid size when the layers were made, in cells
  let builtGridWidth = 0;
  let builtGridHeight = 0;

  // 2 when a cell size can have half CSS pixels
  let pixelParts = applyCellPixelParts();

  // Checkerboard -> canvas -> input detection
  function makeLayers() {
    builtGridWidth = gridWidth;
    builtGridHeight = gridHeight;
    builtViewportSize = viewport.clientWidth;
    builtCellSize = cellSizeFor(builtViewportSize, gridWidth, gridHeight, pixelParts);

    const cellSize = builtCellSize * scale;
    checkerboard = createCheckerboard(stage, { cellSize });
    canvas = createCanvas(stage, { cellSize });
    strokeOutline = createStrokeOutline(stage, { cellSize });
  }

  // The zoom makes the layers larger, and does not scale them with a CSS transform.
  // Safari enlarges a scaled canvas with smoothing, so the cells look blurry.
  // A larger CSS size keeps the canvas images small, and the browser enlarges them pixelated.
  function applyZoomScale(state) {
    const cellSize = builtCellSize * state.scale;
    checkerboard.setCellSize(cellSize);
    canvas.setCellSize(cellSize);
    strokeOutline.setCellSize(cellSize);
  }

  function removeLayers() {
    checkerboard.destroy();
    canvas.destroy();
    strokeOutline.destroy();
  }

  makeLayers();

  // Wheel: zoom. Right button drag: pan.
  const zoom = createZoom(viewport, stage, {
    scaleContent: false,
    getContentSize: () => ({
      width: gridWidth * builtCellSize,
      height: gridHeight * builtCellSize,
    }),
  });
  const unsubscribeZoom = subscribeZoom(applyZoomScale);

  // The stage has a new size, so the zoom reads the sizes again
  function rebuild() {
    removeLayers();
    makeLayers();
    zoom.measure();
    resetZoom();
  }

  function onViewportResize() {
    if (viewport.clientWidth === builtViewportSize) {
      return;
    }
    rebuild();
  }
  const viewportObserver = new ResizeObserver(onViewportResize);
  viewportObserver.observe(viewport);

  // A browser zoom, or a move to a different screen, can change the screen pixels
  // in each CSS pixel. The CSS then makes a new canvas size, and the observer rebuilds.
  // If the canvas size does not change, the layers are made again here.
  function onWindowResize() {
    const newPixelParts = applyCellPixelParts();
    if (newPixelParts === pixelParts) {
      return;
    }
    pixelParts = newPixelParts;
    rebuild();
  }
  window.addEventListener('resize', onWindowResize);

  // The grid size can change without the size menu: a drawing from the gallery,
  // or Undo and Redo of that load. The layers need a new cell size for the new grid,
  // so the canvas keeps its size on screen.
  function onGridChange() {
    if (gridWidth === builtGridWidth && gridHeight === builtGridHeight) {
      return;
    }
    rebuild();
  }
  const unsubscribeGrid = subscribeGrid(onGridChange);

  /**
   * Starts a new empty image. The canvas keeps its size on screen.
   * The grid listener (onGridChange) makes the layers for the new size.
   * @param {number} size - In cells, for the width and the height
   */
  function applyGridSize(size) {
    setGridSize(size, size);

    // Undo steps from the old size do not fit the new grid
    clearHistory();
  }

  function getCanvasRect() {
    return canvas.element.getBoundingClientRect();
  }

  function showHover(cell) {
    strokeOutline.show(cell);
  }

  function hideHover() {
    strokeOutline.hide();
  }

  function getCellSize() {
    return builtCellSize;
  }

  function destroy() {
    unsubscribeZoom();
    unsubscribeGrid();
    viewportObserver.disconnect();
    window.removeEventListener('resize', onWindowResize);
    zoom.destroy();
    removeLayers();
  }

  return { applyGridSize, getCanvasRect, showHover, hideHover, getCellSize, destroy };
}
