/**
 * Page math for the gallery: how many cards fit in the gallery area, and which
 * drawings are on which page.
 * @module gallery/galleryPages
 */

// No DOM here, so the unit tests run in Node. Pages are counted from 1.

/**
 * Counts the cards of one size that fit next to each other in a length, with a gap between them.
 * A broken length still gives 1, so the gallery always shows at least one card.
 * @param {number} length - The free length in CSS pixels
 * @param {number} cardLength - The card length in CSS pixels
 * @param {number} gap - The space between two cards in CSS pixels
 * @returns {number} 1 or more
 */
function cardsInLength(length, cardLength, gap) {
  const count = Math.floor((length + gap) / (cardLength + gap));
  if (Number.isFinite(count) == false) return 1;
  return Math.max(1, count);
}

/**
 * Finds the number of columns and rows of cards that fit in the gallery area without a scroll bar.
 * @param {Object} sizes - All in CSS pixels
 * @param {number} sizes.areaWidth - The free width for the cards
 * @param {number} sizes.areaHeight - The free height for the cards
 * @param {number} sizes.cardWidth
 * @param {number} sizes.cardHeight
 * @param {number} sizes.gap - The space between two cards
 * @returns {{columns: number, rows: number, perPage: number}} Each value is 1 or more
 */
export function gridFit({ areaWidth, areaHeight, cardWidth, cardHeight, gap }) {
  const columns = cardsInLength(areaWidth, cardWidth, gap);
  const rows = cardsInLength(areaHeight, cardHeight, gap);
  return { columns, rows, perPage: columns * rows };
}

/**
 * @param {number} total - The number of drawings
 * @param {number} perPage - The number of cards on one page
 * @returns {number} 1 or more. An empty list has one empty page.
 */
export function pageCount(total, perPage) {
  return Math.max(1, Math.ceil(total / perPage));
}

/**
 * Keeps a page number inside the pages that exist, for example after a delete
 * removes the last drawing of the last page.
 * @param {number} page
 * @param {number} total - The number of drawings
 * @param {number} perPage - The number of cards on one page
 * @returns {number} From 1 to the number of pages
 */
export function clampPage(page, total, perPage) {
  const lastPage = pageCount(total, perPage);
  return Math.min(Math.max(1, page), lastPage);
}

/**
 * Gives the items of one page. A page that does not exist gives the nearest page.
 * @template T
 * @param {T[]} items - All drawings, in the order of the gallery
 * @param {number} page
 * @param {number} perPage - The number of cards on one page
 * @returns {T[]} A new list; `items` does not change
 */
export function pageItems(items, page, perPage) {
  const start = (clampPage(page, items.length, perPage) - 1) * perPage;
  return items.slice(start, start + perPage);
}

/**
 * Makes the details line of a card, for example '32×32 · 11/15/2026'.
 * @param {{size: number, savedAt: string}} drawing - `savedAt` is an ISO date text
 * @param {string} [locale] - For example 'en-US'. The browser language by default.
 * @returns {string} Only the size when the date cannot be read
 */
export function formatDrawingDetails({ size, savedAt }, locale = undefined) {
  const sizeText = `${size}×${size}`;
  const savedDate = new Date(savedAt);
  if (Number.isNaN(savedDate.getTime())) return sizeText;
  return `${sizeText} · ${savedDate.toLocaleDateString(locale)}`;
}
