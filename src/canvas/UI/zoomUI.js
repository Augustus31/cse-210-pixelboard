/**
 * The wheel zooms around the pointer. A drag with the right mouse button moves the canvas.
 * @module canvas/UI/zoomUI
 */
import {
  scale, panX, panY, setSizes, zoomTo, panBy, subscribe,
} from '../zoom.js';

const PAN_BUTTON = 2;

// Scale change for one unit of wheel movement.
// A trackpad gives smaller units than a mouse wheel.
const WHEEL_SPEED = 0.005;

/**
 * The viewport is the fixed window on the page. Give it `overflow: hidden` in CSS.
 * The content is the element inside the viewport that holds the canvas, for example the stage.
 * The content gets a CSS transform, so the pointer input needs no change:
 * getBoundingClientRect() gives the position and size after the transform.
 * @param {HTMLElement|string} viewport - An element or a CSS selector
 * @param {HTMLElement|string} content - An element or a CSS selector
 * @param {Object} [options]
 * @param {boolean} [options.scaleContent=true] - false moves the content but does not scale it.
 *   Then the caller makes the content larger, for example with a subscriber of the zoom state.
 * @param {(() => {width: number, height: number})|null} [options.getContentSize=null] -
 *   The content size at scale 1, in pixels. null reads offsetWidth and offsetHeight.
 * @returns {{measure: () => void, destroy: () => void}}
 *   Call measure() after the canvas size or the page layout changes.
 */
export function createZoom(viewport, content, { scaleContent = true, getContentSize = null } = {}) {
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

  function show(state) {
    if (scaleContent) {
      contentElement.style.transform =
        `translate(${state.panX}px, ${state.panY}px) scale(${state.scale})`;
    } else {
      contentElement.style.transform = `translate(${state.panX}px, ${state.panY}px)`;
    }
  }

  // offsetWidth and offsetHeight give the size before the transform,
  // so the scale does not change them.
  function measure() {
    let contentSize = { width: contentElement.offsetWidth, height: contentElement.offsetHeight };
    if (getContentSize !== null) {
      contentSize = getContentSize();
    }
    setSizes(
      viewportElement.clientWidth,
      viewportElement.clientHeight,
      contentSize.width,
      contentSize.height,
    );
    show({ scale, panX, panY });
  }

  function viewportPosition(event) {
    const rect = viewportElement.getBoundingClientRect();
    const x = event.clientX - rect.left - viewportElement.clientLeft;
    const y = event.clientY - rect.top - viewportElement.clientTop;
    return { x, y };
  }

  function onWheel(event) {
    event.preventDefault();
    const newScale = scale * (1 - event.deltaY * WHEEL_SPEED);
    const anchor = viewportPosition(event);
    zoomTo(newScale, anchor.x, anchor.y);
  }

  // null when no pan is active
  let lastPanPosition = null;
  let panPointerId = null;

  function onPointerDown(event) {
    if (event.button !== PAN_BUTTON) return;
    if (lastPanPosition !== null) return;

    event.preventDefault();
    viewportElement.setPointerCapture(event.pointerId);
    panPointerId = event.pointerId;
    lastPanPosition = { x: event.clientX, y: event.clientY };
    viewportElement.style.cursor = 'grabbing';
  }

  function onPointerMove(event) {
    if (lastPanPosition === null) return;
    if (event.pointerId !== panPointerId) return;

    panBy(event.clientX - lastPanPosition.x, event.clientY - lastPanPosition.y);
    lastPanPosition = { x: event.clientX, y: event.clientY };
  }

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
