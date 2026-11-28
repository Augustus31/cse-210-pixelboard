/**
 * The status bar below the canvas: a short message at the left, and the cell under the
 * pointer at the right.
 * @module statusBarUI
 */
import { isInGrid } from './canvas/main.js';

// The time that a message stays in the status bar, in milliseconds
export const MESSAGE_DURATION_MS = 5000;

/**
 * Makes the text for a cell position, for example 'x 3, y 7'.
 * x is the column and y is the row. The top left cell is x 0, y 0.
 * @param {{row: number, column: number}} cell
 * @returns {string}
 */
export function cellPositionText(cell) {
  return `x ${cell.column}, y ${cell.row}`;
}

/**
 * Fills the status bar element with its two parts.
 * @param {HTMLElement} container - The status bar element. Its old content is removed.
 * @param {Object} [options]
 * @param {number} [options.messageDuration=MESSAGE_DURATION_MS] - 0 keeps each message
 * @param {(callback: () => void, ms: number) => number} [options.setTimer=setTimeout]
 * @param {(id: number) => void} [options.clearTimer=clearTimeout]
 * @returns {{
 *   showMessage: (message: string) => void,
 *   showCell: (cell: {row: number, column: number}) => void,
 *   hideCell: () => void,
 * }}
 */
export function createStatusBar(container, options = {}) {
  let messageDuration = MESSAGE_DURATION_MS;
  if (options.messageDuration !== undefined) {
    messageDuration = options.messageDuration;
  }
  let setTimer = setTimeout;
  if (options.setTimer !== undefined) {
    setTimer = options.setTimer;
  }
  let clearTimer = clearTimeout;
  if (options.clearTimer !== undefined) {
    clearTimer = options.clearTimer;
  }

  container.textContent = '';

  // Screen readers read the message when it changes. They do not read the position,
  // because it changes at each pointer move.
  const messageElement = document.createElement('span');
  messageElement.className = 'status-message';
  messageElement.setAttribute('role', 'status');

  const positionElement = document.createElement('span');
  positionElement.className = 'status-position';
  positionElement.setAttribute('aria-hidden', 'true');

  container.append(messageElement);
  container.append(positionElement);

  let messageTimer = null;

  function clearMessage() {
    messageElement.textContent = '';
    messageTimer = null;
  }

  /**
   * Shows a message. A new message replaces the old one.
   * @param {string} message
   */
  function showMessage(message) {
    if (messageTimer !== null) {
      clearTimer(messageTimer);
      messageTimer = null;
    }
    messageElement.textContent = message;
    if (messageDuration > 0) {
      messageTimer = setTimer(clearMessage, messageDuration);
    }
  }

  /**
   * Shows the position of the cell under the pointer. A cell outside the grid shows nothing.
   * @param {{row: number, column: number}} cell
   */
  function showCell(cell) {
    if (isInGrid(cell.row, cell.column)) {
      positionElement.textContent = cellPositionText(cell);
    } else {
      positionElement.textContent = '';
    }
  }

  function hideCell() {
    positionElement.textContent = '';
  }

  return { showMessage, showCell, hideCell };
}
