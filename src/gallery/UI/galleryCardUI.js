/**
 * One card of the gallery: the thumbnail, the title, and the details line of one saved drawing.
 * @module gallery/UI/galleryCardUI
 */
import { formatDrawingDetails } from '../galleryPages.js';
import { isEditorGridSize } from '../../canvas/replaceDrawing.js';

/**
 * @typedef {Object} DrawingSummary
 * @property {string} id - The record key
 * @property {string} title
 * @property {number} size - In cells, for the width and the height
 * @property {string} savedAt - ISO date text
 * @property {string} imageCid - The PNG reference
 */

/**
 * Makes an element with a class and a text.
 * @param {string} tagName
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function makeElement(tagName, className, text = '') {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

/**
 * Shows the PNG in the thumbnail box when it arrives, or "No preview" when it cannot be read.
 * The browser scales the PNG to the box; the CSS keeps the pixel edges sharp.
 * @param {HTMLElement} box - The thumbnail box of the card
 * @param {DrawingSummary} drawing
 * @param {(imageCid: string) => Promise<string>} getThumbnailUrl
 */
function showThumbnail(box, drawing, getThumbnailUrl) {
  getThumbnailUrl(drawing.imageCid).then(
    (url) => {
      // The user changed the page before the PNG arrived: this card is gone
      if (box.isConnected == false) return;
      const image = document.createElement('img');
      image.src = url;
      image.alt = '';
      box.append(image);
    },
    () => {
      if (box.isConnected == false) return;
      box.append(makeElement('span', 'gallery-no-preview', 'No preview'));
    },
  );
}

/**
 * Marks a card as the selected card, or not.
 * @param {HTMLElement} card - From createGalleryCard()
 * @param {boolean} selected
 */
export function setCardSelected(card, selected) {
  card.classList.toggle('selected', selected);
  card.querySelector('.gallery-card-main').setAttribute('aria-pressed', String(selected));
}

/**
 * Makes the Load and Delete buttons of a card. Their names include the title,
 * because every card has the same button text.
 * @param {DrawingSummary} drawing
 * @param {Object} actions
 * @param {(drawing: DrawingSummary, card: HTMLElement) => void} actions.onLoad
 * @param {(drawing: DrawingSummary, card: HTMLElement) => void} actions.onDelete
 * @param {HTMLElement} card
 * @returns {HTMLElement}
 */
function createCardActions(drawing, { onLoad, onDelete }, card) {
  const actions = makeElement('span', 'gallery-card-actions');

  const loadButton = makeElement('button', 'button primary gallery-load', 'Load');
  loadButton.type = 'button';
  loadButton.setAttribute('aria-label', `Load ${drawing.title}`);
  // The editor offers 4 sizes only, so a drawing of another size cannot be loaded
  loadButton.disabled = isEditorGridSize(drawing.size) == false;
  loadButton.addEventListener('click', () => onLoad(drawing, card));

  const deleteButton = makeElement('button', 'button gallery-delete', 'Delete');
  deleteButton.type = 'button';
  deleteButton.setAttribute('aria-label', `Delete ${drawing.title}`);
  deleteButton.addEventListener('click', () => onDelete(drawing, card));

  actions.append(loadButton, deleteButton);
  return actions;
}

/**
 * Turns the Load and Delete buttons of a card on or off, for example while a delete runs.
 * Load stays off for a size that the editor does not offer.
 * @param {HTMLElement} card - From createGalleryCard()
 * @param {boolean} busy
 */
export function setCardBusy(card, busy) {
  const loadButton = card.querySelector('.gallery-load');
  loadButton.disabled = busy || card.dataset.unsupported === 'true';
  card.querySelector('.gallery-delete').disabled = busy;
}

// Each confirm box gets its own id, for aria-labelledby
let confirmCount = 0;

/**
 * Asks a yes/no question in a box that covers the card. The box is inside the card,
 * so the edge of the gallery area never cuts it. A browser confirm() dialog is not used,
 * because it can take the next click (the same reason as the size menu confirm).
 * Esc or Cancel answers no.
 * @param {HTMLElement} card - From createGalleryCard()
 * @param {Object} question
 * @param {string} question.text - For example 'Delete "Cat" from your PDS? This cannot be undone.'
 * @param {string} question.acceptLabel - The text of the yes button, for example 'Delete'
 * @param {'accept'|'cancel'} question.focus - The button that gets the focus
 * @returns {{answer: Promise<boolean>, cancel: () => void}} `cancel()` closes the box with no
 */
export function askInCard(card, { text, acceptLabel, focus }) {
  confirmCount += 1;
  const box = makeElement('div', 'gallery-confirm');
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-labelledby', `gallery-confirm-text-${confirmCount}`);

  const question = makeElement('p', 'gallery-confirm-text', text);
  question.id = `gallery-confirm-text-${confirmCount}`;
  const cancelButton = makeElement('button', 'button secondary', 'Cancel');
  cancelButton.type = 'button';
  const acceptButton = makeElement('button', 'button primary', acceptLabel);
  acceptButton.type = 'button';
  const buttons = makeElement('span', 'gallery-confirm-buttons');
  buttons.append(cancelButton, acceptButton);
  box.append(question, buttons);

  let finish;
  const answer = new Promise((resolve) => { finish = resolve; });
  function close(isYes) {
    if (box.isConnected == false) return;
    box.remove();
    finish(isYes);
  }

  cancelButton.addEventListener('click', () => close(false));
  acceptButton.addEventListener('click', () => close(true));
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(false);
  });

  card.append(box);
  if (focus === 'accept') acceptButton.focus();
  else cancelButton.focus();

  // A box that is closed from outside answers no
  return { answer, cancel: () => { box.remove(); finish(false); } };
}

/**
 * Makes the card of one drawing. A click anywhere on the card selects it.
 * The main part is a button, so keyboard users select a card with Enter or Space.
 * @param {Object} options
 * @param {DrawingSummary} options.drawing
 * @param {boolean} options.selected
 * @param {(imageCid: string) => Promise<string>} options.getThumbnailUrl
 * @param {(id: string) => void} options.onSelect
 * @param {(drawing: DrawingSummary, card: HTMLElement) => void} options.onLoad
 * @param {(drawing: DrawingSummary, card: HTMLElement) => void} options.onDelete
 * @returns {HTMLLIElement}
 */
export function createGalleryCard({
  drawing, selected, getThumbnailUrl, onSelect, onLoad, onDelete,
}) {
  const card = makeElement('li', 'gallery-card');
  card.dataset.id = drawing.id;

  const main = makeElement('button', 'gallery-card-main');
  main.type = 'button';
  main.setAttribute('aria-label', `${drawing.title}, ${drawing.size} × ${drawing.size} pixels`);

  const thumbnail = makeElement('span', 'gallery-thumb');
  const title = makeElement('span', 'gallery-card-title', drawing.title);
  title.title = drawing.title;
  const details = makeElement('span', 'gallery-card-details', formatDrawingDetails(drawing));
  main.append(thumbnail, title, details);

  const isSupported = isEditorGridSize(drawing.size);
  card.dataset.unsupported = String(isSupported == false);
  // The note is a label on the thumbnail, so all cards keep the same height
  if (isSupported == false) {
    thumbnail.append(makeElement('span', 'gallery-card-note', 'Unsupported size'));
  }

  card.append(main, createCardActions(drawing, { onLoad, onDelete }, card));
  card.addEventListener('click', () => onSelect(drawing.id));
  setCardSelected(card, selected);
  showThumbnail(thumbnail, drawing, getThumbnailUrl);
  return card;
}

/**
 * Makes an empty card for the loading state: only the thumbnail box, with no text.
 * @returns {HTMLLIElement}
 */
export function createPlaceholderCard() {
  const card = makeElement('li', 'gallery-card placeholder');
  card.setAttribute('aria-hidden', 'true');
  card.append(makeElement('span', 'gallery-thumb'));
  return card;
}
