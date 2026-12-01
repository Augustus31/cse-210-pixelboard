import { readEditorDrawing, applyEditorDrawing } from './editorDrawing.js';
import { createPdsImageStore } from './pdsImageStore.js';
import { setSaveHandler } from '../canvas/save.js';
import { rgbaBoard } from './rgbaBoard.js';
import { createDraftsColumn } from './drafts/draftsColumn.js';
import './drafts/drafts.css';

/**
 * Connects the existing Save button and restored drafts column to real PDS storage.
 * OAuth owns the session; this module only uses its public request and DID helpers.
 * @param {object} options - Page callbacks.
 * @param {Function} options.showStatus - Shows save/load results or readable errors.
 * @returns {Promise<void>} Resolves after the account and drafts controls are ready.
 */
export async function connectEditorStorage({ showStatus }) {
  const saveButton = document.getElementById('save-button');
  const draftButton = document.getElementById('save-draft');
  saveButton.disabled = draftButton.disabled = true;
  try {
    const auth = await import('../Oauth/oauthClient.js');
    await auth.initAuth();
    const store = createPdsImageStore({
      authFetch: auth.authFetch, currentDid: auth.currentDid, boardIO: rgbaBoard,
    });
    const drafts = createDraftsColumn({
      getCanvas: readEditorDrawing, applyDraft: applyEditorDrawing, showStatus, store,
    });
    setSaveHandler(() => drafts.save());
    await drafts.ready;
    window.addEventListener('auth-ended', () => drafts.endSession());
    window.addEventListener('storage-signed-out', () => drafts.endSession());
  } catch (error) {
    showStatus(`Could not connect PDS storage: ${error.message}`);
  }
}
