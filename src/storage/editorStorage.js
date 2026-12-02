import { readEditorDrawing } from './editorDrawing.js';
import { createPdsImageStore } from './pdsImageStore.js';
import { setSaveHandler } from '../canvas/save.js';
import { rgbaBoard } from './rgbaBoard.js';

/**
 * Connects the existing Save button to the signed-in user's PDS.
 * Browsing and opening saved work are left to the separate gallery feature.
 * @param {object} options - Page callbacks.
 * @param {Function} options.showStatus - Shows saving progress and readable errors.
 * @returns {Promise<void>} Resolves after the Save button is connected.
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
    let saved = null;
    setSaveHandler(async ({ title } = {}) => {
      if (saveButton.disabled) return false;
      saveButton.disabled = true;
      showStatus('Saving to your PDS…');
      try {
        const did = auth.currentDid();
        if (!did) throw new Error('Log in with Bluesky before saving.');
        const drawing = { ...readEditorDrawing(), title };
        const result = saved?.did === did && saved.size === drawing.size
          ? await store.updateDraft(saved.id, drawing) : await store.saveDraft(drawing);
        if (auth.currentDid() !== did) throw new Error('Your account changed. Save again.');
        saved = { ...result, did };
        showStatus('Drawing saved to your PDS.');
        return true;
      } catch (error) {
        showStatus(error.message);
        return false;
      } finally {
        saveButton.disabled = false;
      }
    });
    window.addEventListener('auth-ended', () => { saved = null; });
    window.addEventListener('storage-signed-out', () => { saved = null; });
    saveButton.disabled = false;
  } catch (error) {
    showStatus(`Could not connect PDS storage: ${error.message}`);
  }
}
