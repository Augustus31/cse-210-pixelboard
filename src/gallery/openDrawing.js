/**
 * Opens a drawing from the gallery's Load button in the editor.
 * @module gallery/openDrawing
 */

/**
 * Makes the function that opens a drawing: the drawing goes on the canvas as one undo step,
 * its name goes in the title box, and a Save with the same title updates its record.
 * The page parts come in as options, so Node tests can use fakes.
 * @param {Object} options
 * @param {(drawing: object) => boolean} options.replaceDrawing - From canvas/replaceDrawing.js
 * @param {{value: string}} options.titleInput - The title box of the editor
 * @param {() => Promise<object>} options.getEditorStorage - Gives the object from
 *   connectEditorStorage(), which has rememberLoadedDrawing()
 * @param {() => void} options.showEditor - Shows the editor view
 * @param {() => void} options.clearFocus - Takes the focus away from the hidden gallery
 * @param {(message: string) => void} options.showStatus
 * @returns {(drawing: {id: string, size: number, pixels: string[], title: string})
 *   => Promise<boolean>} False when the drawing cannot go on the canvas; then nothing changes
 */
export function createOpenDrawing({
  replaceDrawing, titleInput, getEditorStorage, showEditor, clearFocus, showStatus,
}) {
  return async function openDrawing(drawing) {
    if (replaceDrawing(drawing) == false) return false;
    titleInput.value = drawing.title;
    (await getEditorStorage()).rememberLoadedDrawing({
      id: drawing.id, size: drawing.size, title: drawing.title,
    });
    showEditor();

    // The focused button is in the hidden gallery now. Without a focus, the
    // tool shortcuts (P, E, I, F) work at once.
    clearFocus();
    showStatus(`Opened ${drawing.title}.`);
    return true;
  };
}
