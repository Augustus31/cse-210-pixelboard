/**
 * @module canvas/UI/historyButtonsUI
 */
import { clearGrid } from '../main.js';
import {
  beginStep, endStep, undo, redo, canUndo, canRedo, subscribe,
} from '../history.js';

// One undo step. Returns false when the grid was empty already.
export function eraseAll() {
  beginStep();
  clearGrid();
  return endStep();
}

/**
 * @param {HTMLElement|string} container - An element or a CSS selector
 * @returns {{element: HTMLElement, destroy: () => void}}
 */
export function createHistoryButtons(container) {
  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  const element = document.createElement('div');
  element.className = 'canvas-history-buttons';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'History');

  function createButton(text, title, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button canvas-history-button';
    button.textContent = text;
    button.title = title;

    function onClick() {
      action();
    }
    button.addEventListener('click', onClick);

    element.append(button);
    return button;
  }

  const undoButton = createButton('Undo', 'Undo (Ctrl+Z)', undo);
  const redoButton = createButton('Redo', 'Redo (Ctrl+Shift+Z)', redo);
  createButton('Erase all', 'Erase every cell of the canvas (undoable)', eraseAll);

  function show(state) {
    undoButton.disabled = state.canUndo == false;
    redoButton.disabled = state.canRedo == false;
  }

  show({ canUndo: canUndo(), canRedo: canRedo() });
  containerElement.append(element);

  const unsubscribe = subscribe(show);

  function destroy() {
    unsubscribe();
    element.remove();
  }

  return { element, destroy };
}
