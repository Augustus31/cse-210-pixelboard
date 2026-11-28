/**
 * Zoom and pan input for the canvas. The wheel changes the scale around the pointer,
 * and a drag with the right mouse button moves the canvas.
 * @module canvas/UI/zoomUI
 */
import {
  scale, panX, panY, setSizes, zoomTo, panBy, subscribe,
} from '../zoom.js';

// The right mouse button
const PAN_BUTTON = 2;

// The change of the scale for one unit of wheel movement.
// A trackpad gives smaller units than a mouse wheel.
const WHEEL_SPEED = 0.005;

/**
 * Connects zoom and pan to a viewport and its content.
 * The viewport is the fixed window on the page. Give it `overflow: hidden` in CSS.
 * The content is the element inside the viewport that holds the canvas, for example the stage.
 * The content gets a CSS transform, so the pointer input needs no change:
 * getBoundingClientRect() gives the position and size after the transform.
 * @param {HTMLElement|string} viewport - The viewport element (or a CSS selector)
 * @param {HTMLElement|string} content - The content element (or a CSS selector)
 * @returns {{measure: () => void, destroy: () => void}}
 *   A function that reads the sizes of the two elements again (call it after the
 *   canvas size or the page layout changes), and a function that removes the zoom.
 */
export function createZoom(viewport, content) {
  let viewportElement = viewport;
  if (typeof viewport === 'string') {
    viewportElement = document.querySelector(viewport);
  }
  let contentElement = content;
  if (typeof content === 'string') {
    contentElement = document.querySelector(content);
  }

  // The transform starts at the top left corner of the content, the same as the pan position
  contentElement.style.transformOrigin = '0 0';

  // Shows the zoom state on the content
  function show(state) {
    contentElement.style.transform =
      `translate(${state.panX}px, ${state.panY}px) scale(${state.scale})`;
  }

  // Reads the size of the viewport and of the content. offsetWidth and offsetHeight
  // give the size before the transform, so the scale does not change them.
  function measure() {
    setSizes(
      viewportElement.clientWidth,
      viewportElement.clientHeight,
      contentElement.offsetWidth,
      contentElement.offsetHeight,
    );
    show({ scale, panX, panY });
  }

  // Changes a window position to a position in the viewport
  function viewportPosition(event) {
    const rect = viewportElement.getBoundingClientRect();
    const x = event.clientX - rect.left - viewportElement.clientLeft;
    const y = event.clientY - rect.top - viewportElement.clientTop;
    return { x, y };
  }

  // Wheel: change the scale around the pointer. The page does not scroll.
  function onWheel(event) {
    event.preventDefault();
    const newScale = scale * (1 - event.deltaY * WHEEL_SPEED);
    const anchor = viewportPosition(event);
    zoomTo(newScale, anchor.x, anchor.y);
  }

  // The last pointer position of the pan drag, or null when no pan is active
  let lastPanPosition = null;
  let panPointerId = null;

  // Right button down: start a pan
  function onPointerDown(event) {
    if (event.button !== PAN_BUTTON) return;
    if (lastPanPosition !== null) return;

    event.preventDefault();
    viewportElement.setPointerCapture(event.pointerId);
    panPointerId = event.pointerId;
    lastPanPosition = { x: event.clientX, y: event.clientY };
    viewportElement.style.cursor = 'grabbing';
  }

  // Pointer move: move the content by the distance from the last position
  function onPointerMove(event) {
    if (lastPanPosition === null) return;
    if (event.pointerId !== panPointerId) return;

    panBy(event.clientX - lastPanPosition.x, event.clientY - lastPanPosition.y);
    lastPanPosition = { x: event.clientX, y: event.clientY };
  }

  // Pointer up or cancel: stop the pan
  function onPointerUp(event) {
    if (event.pointerId !== panPointerId) return;
    lastPanPosition = null;
    panPointerId = null;
    viewportElement.style.cursor = '';
  }

  // The right button is for the pan, so the browser menu does not open
  function onContextMenu(event) {
    event.preventDefault();
  }

  // passive: false, because onWheel calls preventDefault()
  viewportElement.addEventListener('wheel', onWheel, { passive: false });
  viewportElement.addEventListener('pointerdown', onPointerDown);
  viewportElement.addEventListener('pointermove', onPointerMove);
  viewportElement.addEventListener('pointerup', onPointerUp);
  viewportElement.addEventListener('pointercancel', onPointerUp);
  viewportElement.addEventListener('contextmenu', onContextMenu);

  measure();

  // show the zoom state again each time it changes
  const unsubscribe = subscribe(show);

  function destroy() {
    unsubscribe();
    viewportElement.removeEventListener('wheel', onWheel);
    viewportElement.removeEventListener('pointerdown', onPointerDown);
    viewportElement.removeEventListener('pointermove', onPointerMove);
    viewportElement.removeEventListener('pointerup', onPointerUp);
    viewportElement.removeEventListener('pointercancel', onPointerUp);
    viewportElement.removeEventListener('contextmenu', onContextMenu);
    contentElement.style.transform = '';
    viewportElement.style.cursor = '';
  }

  return { measure, destroy };
}
