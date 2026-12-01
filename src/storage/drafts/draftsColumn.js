/**
 * The drafts column (Spec 1, sections 4.5.3 to 4.5.6): the "Save draft" button, the list of
 * drafts with thumbnails, the two-step load, and the unsaved-work warning.
 * It talks to storage only through the drafts API, so the save/export group can change the
 * storage without changes here.
 * @module draftsColumn
 */
import { pixelsToRgba, formatSavedAt, nextDraftSelection } from './draftDisplay.js';
import { snapshotCanvas, hasUnsavedChanges } from './unsaved.js';
import { askWithDialog } from './dialogs.js';

/**
 * Draws a thumbnail from the saved pixel data.
 * @param {{size: number, pixels: string[]}} drawing - The saved drawing.
 * @returns {HTMLCanvasElement} A preview that preserves transparent cells.
 */
function drawThumbnail({ size, pixels }) {
  const thumbnail = document.createElement('canvas');
  thumbnail.className = 'draft-thumb';
  thumbnail.width = thumbnail.height = size;
  thumbnail.getContext('2d').putImageData(new ImageData(pixelsToRgba(pixels), size, size), 0, 0);
  return thumbnail;
}

/**
 * Builds the original draft card with separate load and delete controls.
 * @param {object} draft - The drawing and its record details.
 * @param {Function} onClick - Selects or loads the drawing by ID.
 * @param {Function} onDelete - Deletes the drawing by ID.
 * @returns {HTMLLIElement} The draft card.
 */
function createDraftItem(draft, onClick, onDelete) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'draft-item';
  button.dataset.id = draft.id;
  const sizeText = `${draft.size} × ${draft.size}`;
  const timeText = formatSavedAt(draft.savedAt);
  button.setAttribute('aria-label',
    `Draft ${sizeText}, saved ${timeText}. Click two times to load.`);
  button.title = 'Click again to load this draft';
  const sizeLabel = document.createElement('span');
  sizeLabel.className = 'draft-size';
  sizeLabel.textContent = sizeText;
  const time = document.createElement('time');
  time.dateTime = draft.savedAt;
  time.textContent = timeText;
  button.append(drawThumbnail(draft), sizeLabel, time);
  button.addEventListener('click', () => onClick(draft.id));
  // A sibling button keeps deleting separate from selecting/loading a draft.
  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'draft-delete';
  deleteButton.textContent = 'Delete';
  deleteButton.setAttribute('aria-label', `Delete draft ${sizeText}, saved ${timeText}`);
  deleteButton.addEventListener('click', async () => {
    deleteButton.disabled = true;
    try { await onDelete(draft.id); }
    finally { deleteButton.disabled = false; }
  });
  item.append(button, deleteButton);
  return item;
}

/**
 * Connects the drafts column to the canvas.
 * Adapted from archive/drafts/draftsColumn.js for the authenticated store.
 * @param {Object} options
 * @param {object} options.store - PDS methods with the existing drafts API.
 * @param {Function} options.getCanvas - Copies the current pixels and dimensions.
 * @param {Function} options.applyDraft - Restores a draft as one undo step.
 * @param {(message: string) => void} options.showStatus - Shows a short status message.
 * @returns {object} Save, refresh, readiness, and session cleanup methods.
 */
export function createDraftsColumn({ getCanvas, applyDraft, showStatus, store }) {
  const { saveDraft, listDrafts, loadDraft, deleteDraft, updateDraft } = store;
  const MAX_DRAFTS = 4;
  let busy = false;
  let usable = true;
  const listElement = document.getElementById('draft-list');
  const emptyHint = document.getElementById('drafts-empty');
  const mainSaveButton = document.getElementById('save-button');
  const saveButton = document.getElementById('save-draft');
  const loadDialog = document.getElementById('load-dialog');
  const unsavedDialog = document.getElementById('unsaved-dialog');
  let drafts = [];
  let selectedId = null;
  let baselineDraftId = null;
  let baseline = null; // null = blank canvas at page open (Spec 4.5.6).

  /** Marks the selected draft without changing the canvas. */
  function showSelection() {
    listElement.querySelectorAll('.draft-item').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.id === selectedId));
    });
  }

  /** Refreshes the list, draft limit, and disabled states. */
  function showDrafts() {
    listElement.replaceChildren(...drafts.map((draft) =>
      createDraftItem(draft, onDraftClick, onDraftDelete)));
    mainSaveButton.disabled = busy || !usable;
    emptyHint.hidden = drafts.length > 0;
    saveButton.disabled = busy || !usable || drafts.length >= MAX_DRAFTS;
    saveButton.textContent = `Save draft (${drafts.length}/${MAX_DRAFTS})`;
    saveButton.title = drafts.length >= MAX_DRAFTS
      ? 'Delete a draft before saving another.' : 'Save the current canvas as a draft';
    document.getElementById('draft-limit').textContent = drafts.length >= MAX_DRAFTS
      ? 'Draft limit reached. Delete a draft to save another.' : '';
    showSelection();
    listElement.querySelectorAll('button').forEach((button) => {
      button.disabled = busy || !usable;
    });
  }

  // Change the list only after storage succeeds; the current canvas stays untouched.
  /**
   * Deletes a confirmed record and keeps the current canvas.
   * @param {string} id - The selected record key.
   * @returns {Promise<void>} Resolves after the list and status have been updated.
   */
  async function onDraftDelete(id) {
    if (busy || !usable) return;
    if (!window.confirm('Delete this draft from your PDS? This cannot be undone.')) return;
    busy = true;
    showDrafts();
    try {
      const removed = await deleteDraft(id);
      if (!usable) return;
      drafts = drafts.filter((draft) => draft.id !== id);
      if (selectedId === id) selectedId = null;
      // A deleted snapshot can no longer count as a saved copy of the current work.
      if (baselineDraftId === id) {
        baseline = null;
        baselineDraftId = null;
      }
      showDrafts();
      showStatus(removed ? 'Draft deleted.' : 'This draft no longer exists.');
    } catch (error) {
      showStatus(error.message);
    } finally {
      busy = false;
      showDrafts();
    }
  }

  // Returns true on success, so "Save, then load" can stop when the save fails.
  /**
   * Saves a snapshot, or updates the last saved or loaded record.
   * @param {boolean} [update=false] - Whether to reuse the open record's key.
   * @returns {Promise<boolean>} False if saving fails or another operation is running.
   */
  async function saveCurrentCanvas(update = false) {
    if (busy || !usable) return false;
    busy = true;
    showDrafts();
    try {
      const snapshot = snapshotCanvas(getCanvas());
      const draft = update && baselineDraftId
        ? await updateDraft(baselineDraftId, snapshot) : await saveDraft(snapshot);
      if (!usable) return false;
      drafts = [draft, ...drafts.filter((item) => item.id !== draft.id)];
      baseline = snapshot;
      baselineDraftId = draft.id;
      showDrafts();
      showStatus(`Draft saved (${draft.size} × ${draft.size}).`);
      return true;
    } catch (error) {
      showStatus(error.message);
      return false;
    } finally {
      busy = false;
      showDrafts();
    }
  }

  /**
   * Loads one drawing without overwriting edits made while the request was pending.
   * @param {string} id - The record key to load.
   * @returns {Promise<void>} Resolves after loading or displaying an error.
   */
  async function loadIntoCanvas(id) {
    try {
      const before = snapshotCanvas(getCanvas());
      const draft = await loadDraft(id);
      if (!usable) return;
      if (JSON.stringify(snapshotCanvas(getCanvas())) !== JSON.stringify(before)) {
        throw new Error('The canvas changed while loading. Try loading again.');
      }
      if (draft === null) {
        showStatus('This draft no longer exists.');
        return;
      }
      applyDraft(draft);
      baseline = snapshotCanvas(getCanvas());
      baselineDraftId = draft.id;
      showStatus(`Draft loaded (${draft.size} × ${draft.size}). Press Ctrl+Z to go back.`);
    } catch (error) {
      showStatus(error.message);
    }
  }

  /**
   * Preserves the original two-click load and unsaved-work confirmation flow.
   * @param {string} id - The clicked draft's record key.
   * @returns {Promise<void>} Resolves after loading or cancellation.
   */
  async function onDraftClick(id) {
    if (busy || !usable) return;
    const step = nextDraftSelection(selectedId, id);
    selectedId = step.selectedId;
    showSelection();
    if (!step.askToLoad) return;
    busy = true;
    showDrafts();
    try {
      if (await askWithDialog(loadDialog) !== 'load' || !usable) return;
      if (hasUnsavedChanges(getCanvas(), baseline)) {
        const choice = await askWithDialog(unsavedDialog);
        if (choice === 'save') {
          busy = false;
          if (!await saveCurrentCanvas(true)) return;
          busy = true;
        } else if (choice !== 'discard') return;
      }
      if (usable) await loadIntoCanvas(id);
    } finally {
      busy = false;
      showDrafts();
    }
  }

  saveButton.addEventListener('click', () => saveCurrentCanvas(false));
  /**
   * Reads the signed-in account's drawings and refreshes the original draft list.
   * @returns {Promise<void>} Resolves after displaying the list or an error.
   */
  function refresh() {
    if (busy || !usable) return Promise.resolve();
    busy = true;
    showDrafts();
    return listDrafts()
    .then((savedDrafts) => { if (usable) drafts = savedDrafts; })
    .catch((error) => showStatus(error.message))
    .finally(() => { busy = false; showDrafts(); });
  }
  const ready = refresh();
  return {
    save: () => saveCurrentCanvas(true),
    refresh,
    ready,
    endSession() {
      usable = false;
      if (loadDialog.open) loadDialog.close('cancel');
      if (unsavedDialog.open) unsavedDialog.close('cancel');
      drafts = [];
      selectedId = baselineDraftId = baseline = null;
      showDrafts();
    },
  };
}
