/**
 * A horizontal line of the last used colors. A click on a color makes it the central color.
 * @module color/UI/lastUsedColorsUI
 */
import { color, setColor } from '../main.js';

/**
 * Makes a line of last used colors inside a given container.
 * The line starts empty. Call `remember()` each time the user draws with the central color.
 * The newest color is at the left. A color that is in the line already moves to the left,
 * so it does not show twice. The oldest color is removed when the line is full.
 * @param {HTMLElement|string} container - The element (or a CSS selector) that holds the line
 * @param {Object} [options]
 * @param {number} [options.max=8] - The largest number of colors in the line
 * @param {boolean} [options.showSlots=false] - Adds a group of `max` empty places before the line
 * @returns {{element: HTMLElement, remember: () => void, destroy: () => void}}
 *   The line, a function that adds the current central color, and a function that removes the line
 */
export function createLastUsedColors(container, { max = 8, showSlots = false } = {}) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  let slots = null;
  if (showSlots) {
    slots = document.createElement('div');
    slots.className = 'used-slots';
    slots.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < max; index += 1) {
      const slot = document.createElement('span');
      slot.className = 'used-slot';
      slots.append(slot);
    }
    containerElement.append(slots);
  }

  const element = document.createElement('div');
  element.className = 'last-used-colors';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Last used colors');
  containerElement.append(element);

  // The last used colors, '#rrggbbaa', newest first
  let lastUsedColors = [];

  // Makes one color button. A click makes its color the central color.
  function createColorButton(hex) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'last-used-color';
    button.style.setProperty('--color', hex);
    button.title = hex;
    button.setAttribute('aria-label', 'Use color ' + hex);

    function onClick() {
      setColor(hex);
    }
    button.addEventListener('click', onClick);

    return button;
  }

  // Shows the list in the line, newest at the left
  function show() {
    const buttons = [];
    for (const hex of lastUsedColors) {
      buttons.push(createColorButton(hex));
    }
    element.replaceChildren(...buttons);
  }

  // Puts the current central color at the front of the list
  function remember() {
    const newList = [color];
    for (const hex of lastUsedColors) {
      if (newList.length >= max) {
        break;
      }
      if (hex !== color) {
        newList.push(hex);
      }
    }
    lastUsedColors = newList;
    show();
  }

  function destroy() {
    if (slots !== null) {
      slots.remove();
    }
    element.remove();
  }

  return { element, remember, destroy };
}
