/**
 * Zoom and pan state. It keeps the canvas inside the viewport. It does not read the DOM.
 *
 * The viewport is the fixed window on the page. The content is the canvas inside it.
 * The pan position is the distance from the top left corner of the viewport to the
 * top left corner of the content, in screen pixels.
 * @module canvas/zoom
 */

// 1 is the normal size
export const MIN_SCALE = 1;
export const MAX_SCALE = 8;

// For the zoom buttons and the zoom keys
export const ZOOM_STEP = 1.2;

export let scale = 1;
export let panX = 0;
export let panY = 0;

// In screen pixels. The content size is at scale 1.
let viewportWidth = 0;
let viewportHeight = 0;
let contentWidth = 0;
let contentHeight = 0;

const subscribers = new Set();

/**
 * Calls `listener` with {scale, panX, panY} after each change.
 * @returns {() => void} Call this function to stop the calls
 */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

function callSubscribers() {
  const state = { scale, panX, panY };
  for (const listener of subscribers) listener(state);
}

// Content that is smaller than the viewport goes to the center.
// Larger content cannot leave an empty area at a side of the viewport.
function clampPan(pan, scaledContentSize, viewportSize) {
  if (scaledContentSize <= viewportSize) {
    return (viewportSize - scaledContentSize) / 2;
  }

  const smallestPan = viewportSize - scaledContentSize;
  if (pan < smallestPan) return smallestPan;
  if (pan > 0) return 0;
  return pan;
}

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

// Call this at the start, and again when one of the sizes changes.
// All sizes are in screen pixels. The content size is at scale 1.
export function setSizes(newViewportWidth, newViewportHeight, newContentWidth, newContentHeight) {
  viewportWidth = newViewportWidth;
  viewportHeight = newViewportHeight;
  contentWidth = newContentWidth;
  contentHeight = newContentHeight;
  applyState(scale, panX, panY);
}

/**
 * The content point below the anchor stays below the anchor.
 * A scale outside MIN_SCALE to MAX_SCALE changes to the nearest valid scale.
 * @param {number} [anchorX] - In viewport screen pixels. The default is the center.
 * @param {number} [anchorY] - In viewport screen pixels. The default is the center.
 * @returns {boolean} false when the scale is not a number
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

  // In content pixels at scale 1
  const contentX = (anchorX - panX) / scale;
  const contentY = (anchorY - panY) / scale;

  const newPanX = anchorX - contentX * validScale;
  const newPanY = anchorY - contentY * validScale;

  applyState(validScale, newPanX, newPanY);
  return true;
}

export function zoomIn() {
  zoomTo(scale * ZOOM_STEP);
}

export function zoomOut() {
  zoomTo(scale / ZOOM_STEP);
}

// In screen pixels. The content stops at the sides of the viewport.
export function panBy(distanceX, distanceY) {
  applyState(scale, panX + distanceX, panY + distanceY);
}

// applyState() puts content that fits the viewport in the center
export function resetZoom() {
  applyState(1, 0, 0);
}
