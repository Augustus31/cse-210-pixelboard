import { readEditorDrawing } from './editorDrawing.js';
import { createPdsImageStore } from './pdsImageStore.js';
import { setSaveHandler } from '../canvas/save.js';
import { rgbaBoard } from './rgbaBoard.js';
import { createSavedDrawing } from './savedDrawing.js';

/**
 * @typedef {Object} EditorStorage
 * @property {object} store - The PDS drawing store; the gallery lists, opens, and deletes with it
 * @property {(drawing: {id: string, size: number}) => void} rememberLoadedDrawing -
 *   After a gallery Load: the next Save updates this record and does not make a copy
 * @property {(id: string) => void} forgetDeletedDrawing -
 *   After a gallery Delete: if the canvas belonged to this record, the next Save makes a new one
 */

/**
 * Connects the existing Save button to the signed-in user's PDS.
 * @param {object} options - Page callbacks.
 * @param {Function} options.showStatus - Shows saving progress and readable errors.
 * @returns {Promise<EditorStorage|null>} Resolves after the Save button is connected,
 *   or to null when the PDS storage could not connect.
 */
export async function connectEditorStorage({ showStatus }) {
  const saveButton = document.getElementById('save-button');
  saveButton.disabled = true;
  try {
    const auth = await import('../Oauth/oauthClient.js');
    await auth.initAuth();
    const store = createPdsImageStore({
      authFetch: auth.authFetch, currentDid: auth.currentDid, boardIO: rgbaBoard,
    });
    const saved = createSavedDrawing();
    setSaveHandler(async ({ title } = {}) => {
      if (saveButton.disabled) return false;
      saveButton.disabled = true;
      showStatus('Saving to your PDS…');
      try {
        const did = auth.currentDid();
        if (!did) throw new Error('Log in with Bluesky before saving.');
        const drawing = { ...readEditorDrawing(), title };
        const idToUpdate = saved.idToUpdate({ did, size: drawing.size });
        const result = idToUpdate !== null
          ? await store.updateDraft(idToUpdate, drawing) : await store.saveDraft(drawing);
        if (auth.currentDid() !== did) throw new Error('Your account changed. Save again.');
        saved.remember({ id: result.id, size: result.size, did });
        showStatus('Drawing saved to your PDS.');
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
    function rememberLoadedDrawing({ id, size }) {
      saved.remember({ id, size, did: auth.currentDid() });
    }
    return { store, rememberLoadedDrawing, forgetDeletedDrawing: saved.forgetIfId };
  } catch (error) {
    showStatus(`Could not connect PDS storage: ${error.message}`);
    return null;
  }
}
