/**
 * Zoom and pan state for the canvas. It holds the scale and the pan position,
 * and keeps the canvas inside the viewport. It does no drawing, and it does not read the DOM.
 *
 * The viewport is the fixed window on the page. The content is the canvas inside it.
 * The pan position is the distance from the top left corner of the viewport to the
 * top left corner of the content, in screen pixels.
 * @module canvas/zoom
 */

// The smallest and largest scale. 1 is the normal size.
export const MIN_SCALE = 1;
export const MAX_SCALE = 8;

// The change of the scale for one step of the zoom buttons and the zoom keys
export const ZOOM_STEP = 1.2;

export let scale = 1;
export let panX = 0;
export let panY = 0;

// The size of the viewport, and the size of the content at scale 1, in screen pixels
let viewportWidth = 0;
let viewportHeight = 0;
let contentWidth = 0;
let contentHeight = 0;

//functions to call when the scale or the pan position changes
const subscribers = new Set();

/**
 * Calls `listener` each time the scale or the pan position changes.
 * @param {(state: {scale: number, panX: number, panY: number}) => void} listener -
 *   Gets the zoom state after the change
 * @returns {() => void} Call this function to stop the calls
 */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

// Calls all the subscriber functions with the current zoom state
function callSubscribers() {
  const state = { scale, panX, panY };
  for (const listener of subscribers) listener(state);
}

/**
 * Keeps one pan value in its valid range.
 * Content that is smaller than the viewport goes to the center.
 * Larger content cannot leave an empty area at a side of the viewport.
 * @param {number} pan - The pan value to check
 * @param {number} scaledContentSize - The width or height of the content at the current scale
 * @param {number} viewportSize - The width or height of the viewport
 * @returns {number} The valid pan value
 */
function clampPan(pan, scaledContentSize, viewportSize) {
  if (scaledContentSize <= viewportSize) {
    return (viewportSize - scaledContentSize) / 2;
  }

  const smallestPan = viewportSize - scaledContentSize;
  if (pan < smallestPan) return smallestPan;
  if (pan > 0) return 0;
  return pan;
}

/**
 * Changes the state to the given values, with the pan position in its valid range.
 * The subscribers are called only when a value changed.
 */
function applyState(newScale, newPanX, newPanY) {
  const validPanX = clampPan(newPanX, contentWidth * newScale, viewportWidth);
  const validPanY = clampPan(newPanY, contentHeight * newScale, viewportHeight);

  // No change: do not call the subscribers
  if (newScale === scale && validPanX === panX && validPanY === panY) return;

  scale = newScale;
  panX = validPanX;
  panY = validPanY;
  callSubscribers();
}

/**
 * Tells the module the size of the viewport and of the content.
 * Call this at the start, and again when one of the sizes changes.
 * The pan position is put in its valid range for the new sizes.
 * @param {number} newViewportWidth - The width of the viewport, in screen pixels
 * @param {number} newViewportHeight - The height of the viewport, in screen pixels
 * @param {number} newContentWidth - The width of the content at scale 1, in screen pixels
 * @param {number} newContentHeight - The height of the content at scale 1, in screen pixels
 */
export function setSizes(newViewportWidth, newViewportHeight, newContentWidth, newContentHeight) {
  viewportWidth = newViewportWidth;
  viewportHeight = newViewportHeight;
  contentWidth = newContentWidth;
  contentHeight = newContentHeight;
  applyState(scale, panX, panY);
}

/**
 * Changes the scale. The content point below the anchor stays below the anchor.
 * A scale outside MIN_SCALE to MAX_SCALE changes to the nearest valid scale.
 * @param {number} newScale - The new scale, where 1 is the normal size
 * @param {number} [anchorX] - The X position of the anchor in the viewport, in screen pixels.
 *   The default is the center of the viewport.
 * @param {number} [anchorY] - The Y position of the anchor in the viewport, in screen pixels.
 *   The default is the center of the viewport.
 * @returns {boolean} true when the scale is a number, false when it is not
 */
export function zoomTo(newScale, anchorX = viewportWidth / 2, anchorY = viewportHeight / 2) {
  if (Number.isFinite(newScale) == false) return false;

  let validScale = newScale;
  if (validScale < MIN_SCALE) {
    validScale = MIN_SCALE;
  }
  if (validScale > MAX_SCALE) {
    validScale = MAX_SCALE;
  }

  // the point of the content below the anchor, in content pixels at scale 1
  const contentX = (anchorX - panX) / scale;
  const contentY = (anchorY - panY) / scale;

  // the pan position that puts the same content point below the anchor at the new scale
  const newPanX = anchorX - contentX * validScale;
  const newPanY = anchorY - contentY * validScale;

  applyState(validScale, newPanX, newPanY);
  return true;
}

/**
 * Makes the content one step larger, around the center of the viewport.
 */
export function zoomIn() {
  zoomTo(scale * ZOOM_STEP);
}

/**
 * Makes the content one step smaller, around the center of the viewport.
 */
export function zoomOut() {
  zoomTo(scale / ZOOM_STEP);
}

/**
 * Moves the content. The content stops at the sides of the viewport.
 * @param {number} distanceX - The distance to the right, in screen pixels
 * @param {number} distanceY - The distance down, in screen pixels
 */
export function panBy(distanceX, distanceY) {
  applyState(scale, panX + distanceX, panY + distanceY);
}

/**
 * Puts the scale back to 1, with the content in the center of the viewport.
 */
export function resetZoom() {
  applyState(1, 0, 0);
}
