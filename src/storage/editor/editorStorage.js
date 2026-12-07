/**
 * Connects the editor's Save button and the gallery to the drawing store in the user's PDS.
 * @module storage/editor/editorStorage
 */
import { readEditorDrawing } from './editorDrawing.js';
import { createPdsImageStore } from '../pds/pdsImageStore.js';
import { setSaveHandler } from '../../canvas/save.js';
import { rgbaBoard } from '../pds/rgbaBoard.js';
import { createSavedDrawing, findSameTitle, saveTitle } from './savedDrawing.js';
import {
  getSubmitToken, sendSubmission, submissionMessage,
} from '../../submission/submission.js';

/**
 * @typedef {Object} EditorStorage
 * @property {object} store - The PDS drawing store; the gallery lists, opens, and deletes with it
 * @property {(drawing: {id: string, size: number, title: string}) => void} rememberLoadedDrawing -
 *   After a gallery Load: a Save with the same title replaces this record (after the question)
 *   and does not make a copy
 * @property {(id: string) => void} forgetDeletedDrawing -
 *   After a gallery Delete: if the canvas belonged to this record, the next Save makes a new one
 * @property {(drawing: {title: string}) => Promise<boolean>} submitDrawing - Saves the canvas,
 *   then enters it in today's competition. Gives whether it was submitted.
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
  const submitButton = document.getElementById('submit-button');
  saveButton.disabled = true;
  if (submitButton) submitButton.disabled = true;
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

    let isBusy = false;
    function setBusy(busy) {
      isBusy = busy;
      saveButton.disabled = busy;
      if (submitButton) submitButton.disabled = busy;
    }

    // Saves the canvas. Gives the saved drawing, or null when it was not saved
    // (the message is shown).
    async function saveCanvas(title) {
      showStatus('Saving to your PDS…');
      try {
        const did = auth.currentDid();
        if (!did) throw new Error('Log in with Bluesky before saving.');
        const drawing = { ...readEditorDrawing(), title };
        const id = await recordToWrite(did, drawing);
        if (id === false) {
          showStatus('Not saved. Change the title to save a new drawing.');
          return null;
        }
        const result = id !== null
          ? await store.updateDraft(id, drawing) : await store.saveDraft(drawing);
        if (auth.currentDid() !== did) throw new Error('Your account changed. Save again.');
        saved.remember({ id: result.id, size: result.size, did, title: result.title });
        const savedName = `“${result.title}”`;
        showStatus(id !== null
          ? `Replaced ${savedName} in your PDS.` : `Saved ${savedName} as a new drawing.`);
        return result;
      } catch (error) {
        showStatus(error.message);
        return null;
      }
    }

    setSaveHandler(async ({ title } = {}) => {
      if (isBusy) return false;
      setBusy(true);
      try {
        return (await saveCanvas(title)) !== null;
      } finally {
        setBusy(false);
      }
    });

    // Saves the canvas first, so the submitted drawing is the one on the canvas,
    // then enters it in today's competition (issue 28).
    async function submitDrawing({ title } = {}) {
      if (isBusy) return false;
      setBusy(true);
      try {
        const drawing = await saveCanvas(title);
        if (drawing === null) return false;
        showStatus('Submitting to today’s prompt…');
        const token = await getSubmitToken(auth.authFetch);
        const result = await sendSubmission({ uri: drawing.uri, token });
        showStatus(submissionMessage(result));
        return true;
      } catch (error) {
        showStatus(error.message);
        return false;
      } finally {
        setBusy(false);
      }
    }
    window.addEventListener('auth-ended', saved.forget);
    window.addEventListener('storage-signed-out', saved.forget);
    setBusy(false);

    // The gallery opens drawings of the logged-in account only
    function rememberLoadedDrawing({ id, size, title }) {
      saved.remember({ id, size, title, did: auth.currentDid() });
    }
    return {
      store, rememberLoadedDrawing, forgetDeletedDrawing: saved.forgetIfId, submitDrawing,
    };
  } catch (error) {
    showStatus(`Could not connect PDS storage: ${error.message}`);
    return null;
  }
}
