/**
 * The zoom controls: a zoom out button, the scale in percent, a zoom in button,
 * and a reset button.
 * @module canvas/UI/zoomControlsUI
 */
import { scale, zoomIn, zoomOut, resetZoom, subscribe } from '../zoom.js';

// The reset icon: a 20 x 20 drawing with lines in the text color of the button
const RESET_ICON = '<svg class="control-icon" viewBox="0 0 20 20" width="16" height="16" '
  + 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" '
  + 'stroke-linejoin="round" aria-hidden="true"><path d="M3 8a7 7 0 1 1 0 5M3 3v5h5"/></svg>';

/**
 * Makes the zoom controls inside a given container.
 * The percent text shows the scale, also when it changes from the wheel or a key.
 * @param {HTMLElement|string} container - The element (or a CSS selector) that holds the controls
 * @returns {{element: HTMLElement, destroy: () => void}}
 *   The controls, and a function that removes the controls
 */
export function createZoomControls(container) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  const element = document.createElement('div');
  element.className = 'canvas-zoom-controls';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Zoom');

  // Makes one button that calls `action` on a click
  function createButton(title, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'canvas-zoom-button';
    button.title = title;
    button.setAttribute('aria-label', title);

    function onClick() {
      action();
    }
    button.addEventListener('click', onClick);

    return button;
  }

  const zoomOutButton = createButton('Zoom out (-)', zoomOut);
  zoomOutButton.textContent = '−';
  element.append(zoomOutButton);

  const scaleText = document.createElement('span');
  scaleText.className = 'canvas-zoom-value';
  element.append(scaleText);

  const zoomInButton = createButton('Zoom in (+)', zoomIn);
  zoomInButton.textContent = '+';
  element.append(zoomInButton);

  const resetButton = createButton('Reset zoom (0)', resetZoom);
  resetButton.innerHTML = RESET_ICON;
  element.append(resetButton);

  // Shows the scale as a whole percent, for example '120%'
  function show(state) {
    const percent = Math.round(state.scale * 100);
    scaleText.textContent = `${percent}%`;
  }

  show({ scale });
  containerElement.append(element);

  // show the scale again each time the zoom state changes
  const unsubscribe = subscribe(show);

  function destroy() {
    unsubscribe();
    element.remove();
  }

  return { element, destroy };
}
