/**
 * The gallery view: the saved drawings of the logged-in user as cards, page by page.
 * It reads the list of records first (fast), then only the PNGs of the cards on the page.
 * @module gallery/UI/galleryUI
 */
import { gridFit, pageCount, clampPage, pageItems } from '../galleryPages.js';
import { createThumbnailCache } from '../thumbnailCache.js';
import { createGalleryCard, createPlaceholderCard, setCardSelected } from './galleryCardUI.js';

const EMPTY_MESSAGE = 'No saved drawings yet. Draw something and press Save.';

/**
 * Reads a CSS length (for example '172px') from a custom property of the element.
 * @param {HTMLElement} element
 * @param {string} name - For example '--card-width'
 * @returns {number} In CSS pixels
 */
function cssPixels(element, name) {
  return parseFloat(getComputedStyle(element).getPropertyValue(name));
}

/**
 * Connects the gallery elements in the page (inside `root`).
 * @param {HTMLElement} root - The gallery view, `<main id="gallery">`
 * @param {Object} options
 * @param {() => Promise<object>} options.getStore - Gives the PDS drawing store
 * @param {() => void} options.onBackToCanvas - Shows the editor view
 * @returns {{open: () => Promise<void>, reset: () => void}}
 */
export function createGallery(root, { getStore, onBackToCanvas }) {
  const body = root.querySelector('.gallery-body');
  const list = root.querySelector('#gallery-list');
  const message = root.querySelector('#gallery-message');
  const messageText = root.querySelector('#gallery-message-text');
  const retryButton = root.querySelector('#gallery-retry');
  const refreshButton = root.querySelector('#gallery-refresh');
  const skippedLine = root.querySelector('#gallery-skipped');
  const pager = root.querySelector('.gallery-pager');
  const previousButton = root.querySelector('#gallery-previous');
  const nextButton = root.querySelector('#gallery-next');
  const pageLabel = root.querySelector('#gallery-page');

  const thumbnails = createThumbnailCache({
    loadImage: async (imageCid) => (await getStore()).loadDraftImage(imageCid),
  });

  // 'loading' | 'error' | 'ready'
  let state = 'loading';
  let errorText = '';
  let drawings = [];
  let skippedCount = 0;
  let page = 1;
  let perPage = 1;
  let selectedId = null;

  // Each list request gets a number. An answer for an older number is ignored,
  // for example after a log out or a second Refresh.
  let listRequest = 0;

  // Columns and rows from the size of the free area and the card size in the CSS
  function measure() {
    const fit = gridFit({
      areaWidth: body.clientWidth,
      areaHeight: body.clientHeight,
      cardWidth: cssPixels(root, '--card-width'),
      cardHeight: cssPixels(root, '--card-height'),
      gap: cssPixels(root, '--card-gap'),
    });
    list.style.setProperty('--columns', String(fit.columns));
    return fit.perPage;
  }

  function showMessage(text, { retry }) {
    message.hidden = false;
    messageText.textContent = text;
    retryButton.hidden = !retry;
  }

  function renderPager() {
    const lastPage = pageCount(drawings.length, perPage);
    pager.hidden = state !== 'ready' || lastPage === 1;
    pageLabel.textContent = `Page ${page} of ${lastPage}`;
    previousButton.disabled = page <= 1;
    nextButton.disabled = page >= lastPage;
  }

  function selectCard(id) {
    selectedId = id;
    for (const card of list.children) {
      setCardSelected(card, card.dataset.id === id);
    }
  }

  function renderCards() {
    const cards = pageItems(drawings, page, perPage).map((drawing) => createGalleryCard({
      drawing,
      selected: drawing.id === selectedId,
      getThumbnailUrl: thumbnails.get,
      onSelect: selectCard,
    }));
    list.replaceChildren(...cards);
  }

  function render() {
    message.hidden = true;
    refreshButton.disabled = state === 'loading';
    skippedLine.hidden = state !== 'ready' || skippedCount === 0;
    skippedLine.textContent = `${skippedCount} saved items could not be read.`;

    if (state === 'loading') {
      const placeholders = Array.from({ length: perPage }, createPlaceholderCard);
      list.replaceChildren(...placeholders);
    } else if (state === 'error') {
      list.replaceChildren();
      showMessage(`Could not load your drawings: ${errorText}`, { retry: true });
    } else if (drawings.length === 0) {
      list.replaceChildren();
      showMessage(EMPTY_MESSAGE, { retry: false });
    } else {
      renderCards();
    }
    renderPager();
  }

  // Reads the list of records. The PNGs are read later, card by card.
  async function loadList() {
    listRequest += 1;
    const request = listRequest;
    state = 'loading';
    render();
    try {
      const store = await getStore();
      const result = await store.listDraftSummaries();
      if (request !== listRequest) return;
      drawings = result.drawings;
      skippedCount = result.skippedCount;
      state = 'ready';
      page = clampPage(page, drawings.length, perPage);

      // Refresh keeps the selection only if the drawing is still in the PDS
      if (drawings.some((drawing) => drawing.id === selectedId) == false) selectedId = null;
    } catch (error) {
      if (request !== listRequest) return;
      state = 'error';
      errorText = error.message;
    }
    render();
  }

  function goToPage(newPage) {
    page = clampPage(newPage, drawings.length, perPage);
    render();
  }

  // The frame has a fixed size today, but the cards follow the area if it changes.
  // The first card of the page stays on the new page.
  function onAreaResize() {
    if (root.hidden || body.clientWidth === 0) return;
    const firstIndex = (page - 1) * perPage;
    const newPerPage = measure();
    if (newPerPage === perPage) return;
    perPage = newPerPage;
    page = clampPage(Math.floor(firstIndex / perPage) + 1, drawings.length, perPage);
    render();
  }
  new ResizeObserver(onAreaResize).observe(body);

  refreshButton.addEventListener('click', loadList);
  retryButton.addEventListener('click', loadList);
  previousButton.addEventListener('click', () => goToPage(page - 1));
  nextButton.addEventListener('click', () => goToPage(page + 1));
  root.querySelector('#gallery-back').addEventListener('click', onBackToCanvas);

  /**
   * Shows the gallery and reads the list again. The list is one small request
   * (for up to 100 drawings), so a drawing saved in the editor shows at once.
   * The PNGs that were read before come from the cache.
   * @returns {Promise<void>}
   */
  function open() {
    perPage = measure();
    root.querySelector('#gallery-title').focus();
    return loadList();
  }

  /** Forgets the drawings and the PNGs, for example on log out. */
  function reset() {
    listRequest += 1;
    thumbnails.clear();
    drawings = [];
    skippedCount = 0;
    selectedId = null;
    page = 1;
    state = 'loading';
    list.replaceChildren();
  }

  return { open, reset };
}
