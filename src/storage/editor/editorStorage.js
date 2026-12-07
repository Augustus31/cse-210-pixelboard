/**
 * Connects the editor's Save button and the gallery to the drawing store in the user's PDS.
 * @module storage/editor/editorStorage
 */
import { readEditorDrawing } from './editorDrawing.js';
import { createPdsImageStore } from '../pds/pdsImageStore.js';
import { setSaveHandler } from '../../canvas/save.js';
import { rgbaBoard } from '../pds/rgbaBoard.js';
import { createSavedDrawing, findSameTitle, saveTitle } from './savedDrawing.js';

/**
 * @typedef {Object} EditorStorage
 * @property {object} store - The PDS drawing store; the gallery lists, opens, and deletes with it
 * @property {(drawing: {id: string, size: number, title: string}) => void} rememberLoadedDrawing -
 *   After a gallery Load: a Save with the same title replaces this record (after the question)
 *   and does not make a copy
 * @property {(id: string) => void} forgetDeletedDrawing -
 *   After a gallery Delete: if the canvas belonged to this record, the next Save makes a new one
 */

/**
 * Connects the existing Save button to the signed-in user's PDS.
 * A new title makes a new record. A saved drawing with the same title is replaced only after
 * the user says yes; the record of the canvas (from the last Save or a gallery Load) is
 * replaced first when several drawings have the title.
 * @param {object} options - Page callbacks.
 * @param {Function} options.showStatus - Shows saving progress and readable errors.
 * @param {(title: string) => Promise<boolean>} options.askToReplace - Asks if Save may replace
 *   the saved drawing with this title.
 * @returns {Promise<EditorStorage|null>} Resolves after the Save button is connected,
 *   or to null when the PDS storage could not connect.
 */
export async function connectEditorStorage({ showStatus, askToReplace }) {
  const saveButton = document.getElementById('save-button');
  saveButton.disabled = true;
  try {
    const auth = await import('../../Oauth/oauthClient.js');
    await auth.initAuth();
    const store = createPdsImageStore({
      authFetch: auth.authFetch, currentDid: auth.currentDid, boardIO: rgbaBoard,
    });
    const saved = createSavedDrawing();

    // Gives the record that Save writes: an id to replace, null for a new record,
    // or false when the user does not want to replace the drawing with the same title.
    // A replace cannot be undone, so Save always asks first, also after a Load (user decision).
    async function recordToWrite(did, drawing) {
      const canvasId = saved.idToUpdate({ did, size: drawing.size, title: drawing.title });
      const { drawings } = await store.listDraftSummaries();
      const sameTitle = findSameTitle(drawings, drawing.title, canvasId);
      if (sameTitle === null) return null;
      if (await askToReplace(saveTitle(drawing.title)) == false) return false;
      return sameTitle.id;
    }

    setSaveHandler(async ({ title } = {}) => {
      if (saveButton.disabled) return false;
      saveButton.disabled = true;
      showStatus('Saving to your PDS…');
      try {
        const did = auth.currentDid();
        if (!did) throw new Error('Log in with Bluesky before saving.');
        const drawing = { ...readEditorDrawing(), title };
        const id = await recordToWrite(did, drawing);
        if (id === false) {
          showStatus('Not saved. Change the title to save a new drawing.');
          return false;
        }
        const result = id !== null
          ? await store.updateDraft(id, drawing) : await store.saveDraft(drawing);
        if (auth.currentDid() !== did) throw new Error('Your account changed. Save again.');
        saved.remember({ id: result.id, size: result.size, did, title: result.title });
        const savedName = `“${result.title}”`;
        showStatus(id !== null
          ? `Replaced ${savedName} in your PDS.` : `Saved ${savedName} as a new drawing.`);
        return true;
      } catch (error) {
        showStatus(error.message);
        return false;
      } finally {
        saveButton.disabled = false;
      }
    });
    window.addEventListener('auth-ended', saved.forget);
    window.addEventListener('storage-signed-out', saved.forget);
    saveButton.disabled = false;

    // The gallery opens drawings of the logged-in account only
    function rememberLoadedDrawing({ id, size, title }) {
      saved.remember({ id, size, title, did: auth.currentDid() });
    }
    return { store, rememberLoadedDrawing, forgetDeletedDrawing: saved.forgetIfId };
  } catch (error) {
    showStatus(`Could not connect PDS storage: ${error.message}`);
    return null;
  }
}
