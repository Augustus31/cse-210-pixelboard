/**
 * The question below the Save button when the PDS already has a drawing with the same title:
 * Save replaces that drawing, so the user decides first.
 * @module storage/UI/replaceConfirmUI
 */

/**
 * Uses the question box that is already in the page (the same pattern as the size menu
 * confirm: a browser dialog can take the next click on the canvas).
 * @param {Object} elements
 * @param {HTMLElement} elements.box - The question box, hidden at the start
 * @param {HTMLElement} elements.text - The question text
 * @param {HTMLElement} elements.cancelButton
 * @param {HTMLElement} elements.acceptButton - The Replace button
 * @returns {{ask: (title: string) => Promise<boolean>}}
 */
export function createReplaceConfirm({ box, text, cancelButton, acceptButton }) {
  // Gives the answer of the open question. null when no question is open.
  let finish = null;

  function close(isYes) {
    if (finish === null) return;
    box.hidden = true;
    const answer = finish;
    finish = null;
    answer(isYes);
  }

  cancelButton.addEventListener('click', () => close(false));
  acceptButton.addEventListener('click', () => close(true));
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(false);
  });

  /**
   * Asks if Save may replace the saved drawing with this title.
   * A replace cannot be undone, so the focus goes to Cancel.
   * @param {string} title - The title, as it is saved
   * @returns {Promise<boolean>} True for Replace
   */
  function ask(title) {
    close(false);
    text.textContent = `A drawing named “${title}” is already in your PDS. Save replaces it.`;
    box.hidden = false;
    cancelButton.focus();
    return new Promise((resolve) => { finish = resolve; });
  }

  return { ask };
}
