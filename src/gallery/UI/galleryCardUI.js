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
 * Makes the card of one drawing. A click anywhere on the card selects it.
 * The main part is a button, so keyboard users select a card with Enter or Space.
 * @param {Object} options
 * @param {DrawingSummary} options.drawing
 * @param {boolean} options.selected
 * @param {(imageCid: string) => Promise<string>} options.getThumbnailUrl
 * @param {(id: string) => void} options.onSelect
 * @returns {HTMLLIElement}
 */
export function createGalleryCard({ drawing, selected, getThumbnailUrl, onSelect }) {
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

  // The editor offers 4 sizes only, so a drawing of another size cannot be loaded
  if (isEditorGridSize(drawing.size) == false) {
    main.append(makeElement('span', 'gallery-card-note', 'Unsupported size'));
  }

  card.append(main);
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
