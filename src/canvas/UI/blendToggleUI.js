/**
 * A button that turns alpha blending of the pencil on and off.
 * It shows a pixelated gray gradient image, the word "Blend", and a black check mark
 * when blending is on.
 * @module canvas/UI/blendToggleUI
 */
import { blend, setBlend, subscribe } from '../tools/main.js';

// The gradient image: four square pixels in a row, from black to white, with no color.
// Each step has a hard edge, so the image looks like pixel art and not like a smooth gradient.
const GRADIENT_IMAGE =
  'linear-gradient(to right, '
  + '#000000 0 25%, #555555 25% 50%, #aaaaaa 50% 75%, #ffffff 75% 100%)';

// The width and height of one pixel of the gradient image, on screen
const GRADIENT_PIXEL_SIZE = 8;
const GRADIENT_PIXEL_COUNT = 4;

// The black check mark: a 20 x 20 drawing
const CHECK_MARK = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" '
  + 'stroke="#000000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" '
  + 'aria-hidden="true"><path d="m4 10.5 4 4 8-9"/></svg>';

/**
 * Makes the blend button inside a given container.
 * A click changes the blend option. The check mark shows the option, also when it
 * changes from other code.
 * @param {HTMLElement|string} container - The element (or a CSS selector) that holds the button
 * @returns {{element: HTMLElement, destroy: () => void}}
 *   The button, and a function that removes the button
 */
export function createBlendToggle(container) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'canvas-blend-toggle';

  // A switch, not a pressed button: the page style of a pressed button is a dark
  // background, and the black check mark does not show on it
  element.setAttribute('role', 'switch');
  element.title = 'Blend a color that has alpha with the color in the cell';
  element.style.display = 'inline-flex';
  element.style.alignItems = 'center';
  element.style.gap = '6px';

  // The gradient image
  const image = document.createElement('span');
  image.className = 'canvas-blend-image';
  image.setAttribute('aria-hidden', 'true');
  image.style.display = 'inline-block';
  image.style.width = `${GRADIENT_PIXEL_SIZE * GRADIENT_PIXEL_COUNT}px`;
  image.style.height = `${GRADIENT_PIXEL_SIZE}px`;
  image.style.boxSizing = 'content-box';
  image.style.border = '1px solid #1e1e1e';
  image.style.backgroundImage = GRADIENT_IMAGE;
  element.append(image);

  // The word
  const label = document.createElement('span');
  label.className = 'canvas-blend-label';
  label.textContent = 'Blend';
  element.append(label);

  // The check mark. It keeps its space when it is not visible, so the button width stays the same.
  const checkMark = document.createElement('span');
  checkMark.className = 'canvas-blend-check';
  checkMark.innerHTML = CHECK_MARK;
  checkMark.style.display = 'inline-flex';
  element.append(checkMark);

  function onClick() {
    setBlend(blend == false);
  }
  element.addEventListener('click', onClick);

  // Shows the check mark when blending is on
  function show(isOn) {
    element.setAttribute('aria-checked', String(isOn));
    if (isOn) {
      checkMark.style.visibility = 'visible';
    } else {
      checkMark.style.visibility = 'hidden';
    }
  }

  show(blend);
  containerElement.append(element);

  // show the option again each time the tool state changes
  function onToolChange(state) {
    show(state.blend);
  }
  const unsubscribe = subscribe(onToolChange);

  function destroy() {
    unsubscribe();
    element.remove();
  }

  return { element, destroy };
}
