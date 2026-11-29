/**
 * menu to pick the grid size, and a confirm message when the user has a drawing
 * and changes the size.
 * @module canvas/UI/sizePickerUI
 */
import { gridWidth, hasDrawing, subscribe } from '../main.js';

/**
 * Uses the menu and the confirm message that are already in the page. The confirm message
 * is part of the page, because a browser dialog can take the first click on the canvas
 * after it closes.
 * @param {Object} elements
 * @param {HTMLSelectElement} elements.select
 * @param {HTMLElement} elements.confirm - The confirm message, hidden at the start
 * @param {HTMLElement} elements.cancelButton
 * @param {HTMLElement} elements.acceptButton
 * @param {(size: number) => void} elements.onApply - Called with the new size
 * @returns {{destroy: () => void}}
 */
export function createSizePicker({ select, confirm, cancelButton, acceptButton, onApply }) {
  // The size that the user selected, while the confirm message is open
  let pendingSize = null;

  function showGridSize() {
    select.value = String(gridWidth);
  }

  function apply(size) {
    onApply(size);
    showGridSize();

    // Give the focus back to the page, so the next click starts a stroke
    select.blur();
  }

  function closeConfirm() {
    confirm.hidden = true;
    pendingSize = null;
  }

  function onChange() {
    const size = Number(select.value);

    // The menu keeps the current size until the user accepts
    if (hasDrawing()) {
      pendingSize = size;
      showGridSize();
      confirm.hidden = false;
      acceptButton.focus();
      return;
    }

    apply(size);
  }

  function onAccept() {
    const size = pendingSize;
    closeConfirm();
    apply(size);
  }

  function onCancel() {
    closeConfirm();
    select.focus();
  }

  function onConfirmKey(event) {
    if (event.key === 'Escape') {
      onCancel();
    }
  }

  showGridSize();
  const unsubscribe = subscribe(showGridSize);
  select.addEventListener('change', onChange);
  acceptButton.addEventListener('click', onAccept);
  cancelButton.addEventListener('click', onCancel);
  confirm.addEventListener('keydown', onConfirmKey);

  function destroy() {
    unsubscribe();
    select.removeEventListener('change', onChange);
    acceptButton.removeEventListener('click', onAccept);
    cancelButton.removeEventListener('click', onCancel);
    confirm.removeEventListener('keydown', onConfirmKey);
  }

  return { destroy };
}
