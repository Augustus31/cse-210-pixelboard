/**
 * The "unsaved" rule from Spec 1, section 4.5.6.
 * The baseline is a copy of the canvas at the last successful save or load (null at page open,
 * which means a blank canvas). A nonblank canvas is unsaved when it differs from the baseline.
 * @module unsaved
 */

/**
 * @typedef {Object} CanvasContent
 * @property {number}   size    Canvas width and height in cells
 * @property {string[]} pixels  One '#rrggbb' color per cell, row by row
 */

/**
 * @param {string[]} pixels
 * @returns {boolean} True for an empty RGBA canvas or the legacy RGB white background.
 */
export function isBlankCanvas(pixels) {
  return pixels.every((color) => color.toLowerCase() === '#ffffff'
    || /00$/i.test(color.slice(7)));
}

/**
 * Makes a baseline copy, so later drawing does not change it.
 * @param {CanvasContent} canvas
 * @returns {CanvasContent}
 */
export function snapshotCanvas({ size, pixels }) {
  return { size, pixels: pixels.slice() };
}

/**
 * A blank canvas never counts as unsaved, so it never shows the unsaved warning.
 * @param {CanvasContent} canvas - The current canvas
 * @param {CanvasContent|null} baseline - The last saved or loaded canvas; null means blank.
 * @returns {boolean}
 */
export function hasUnsavedChanges(canvas, baseline) {
  if (isBlankCanvas(canvas.pixels)) return false;
  if (baseline === null || baseline.size !== canvas.size) return true;
  return canvas.pixels.some((color, index) => color !== baseline.pixels[index]);
}
