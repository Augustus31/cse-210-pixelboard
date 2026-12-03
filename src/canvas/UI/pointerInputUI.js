/**
 * Changes pointer events to cells, and sends the cells to the active tool.
 * @module canvas/UI/pointerInputUI
 */
import { screenToCell } from '../screenToCell.js';
import { toolDown, toolMove, toolUp } from '../tools/main.js';

// The left mouse button, a touch, or a pen tip
const MAIN_BUTTON = 0;

/**
 * Only one stroke can be active at a time.
 * @param {HTMLElement|string} target - An element or a CSS selector, for example the stage
 *   that holds the checkerboard and the canvas
 * @param {Object} options
 * @param {() => {left: number, top: number, width: number, height: number}} options.getCanvasRect -
 *   For example () => canvas.element.getBoundingClientRect(). It is called for each
 *   pointer event, so the cells stay correct after a scroll, a zoom, or a new canvas.
 * @param {(cell: {row: number, column: number}) => void} [options.onHover] - The cell can be
 *   outside the grid.
 * @param {() => void} [options.onLeave]
 * @param {() => void} [options.onStrokeStart] - Called before the tool gets the pointer down
 * @param {() => void} [options.onStrokeEnd] - Called after the tool gets the pointer up
 * @returns {{isStrokeActive: () => boolean, destroy: () => void}}
 *   destroy() also stops an active stroke.
 */
export function createPointerInput(target, {
  getCanvasRect, onHover = null, onLeave = null, onStrokeStart = null, onStrokeEnd = null,
}) {
  let targetElement = target;
  if (typeof target === 'string') {
    targetElement = document.querySelector(target);
  }

  // null when no stroke is active
  let lastCell = null;

  // Other pointers are ignored during the stroke.
  let strokePointerId = null;

  function cellFromEvent(event) {
    const rect = getCanvasRect();
    return screenToCell(event.clientX, event.clientY, rect);
  }

  function onPointerDown(event) {
    if (event.button !== MAIN_BUTTON) return;
    if (lastCell !== null) return;

    // The element keeps the pointer, so the stroke continues outside the element
    targetElement.setPointerCapture(event.pointerId);

    strokePointerId = event.pointerId;
    lastCell = cellFromEvent(event);
    if (onStrokeStart !== null) {
      onStrokeStart();
    }
    toolDown(lastCell);
  }

  function onPointerMove(event) {
    const cell = cellFromEvent(event);
    if (onHover !== null) {
      onHover(cell);
    }

    if (lastCell === null) return;
    if (event.pointerId !== strokePointerId) return;

    // Same cell: the tool has nothing new to paint
    if (cell.row === lastCell.row && cell.column === lastCell.column) return;

    toolMove(lastCell, cell);
    lastCell = cell;
  }

  function stopStroke() {
    if (lastCell === null) return;
    lastCell = null;
    strokePointerId = null;
    toolUp();
    if (onStrokeEnd !== null) {
      onStrokeEnd();
    }
  }

  function onPointerUp(event) {
    if (event.pointerId !== strokePointerId) return;
    stopStroke();
  }

  function onPointerLeave() {
    if (onLeave !== null) {
      onLeave();
    }
  }

  targetElement.addEventListener('pointerdown', onPointerDown);
  targetElement.addEventListener('pointerleave', onPointerLeave);
  targetElement.addEventListener('pointermove', onPointerMove);
  targetElement.addEventListener('pointerup', onPointerUp);
  targetElement.addEventListener('pointercancel', onPointerUp);

  function isStrokeActive() {
    return lastCell !== null;
  }

  function destroy() {
    stopStroke();
    targetElement.removeEventListener('pointerdown', onPointerDown);
    targetElement.removeEventListener('pointerleave', onPointerLeave);
    targetElement.removeEventListener('pointermove', onPointerMove);
    targetElement.removeEventListener('pointerup', onPointerUp);
    targetElement.removeEventListener('pointercancel', onPointerUp);
  }

  return { isStrokeActive, destroy };
}
