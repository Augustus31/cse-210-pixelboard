/**
 * Shows the editor view or the gallery view from the URL hash and the login state,
 * and shows the Gallery link in the header only when the user is logged in.
 * @module gallery/UI/galleryRouteUI
 */
import { viewFor } from '../route.js';

/**
 * @param {Object} options
 * @param {HTMLAnchorElement} options.link - The Gallery link in the header
 * @param {HTMLAnchorElement} options.brand - The Pixelboard name in the header
 * @param {HTMLElement} options.editorView
 * @param {HTMLElement} options.galleryView
 * @param {{open: () => Promise<void>, reset: () => void}} options.gallery - From createGallery()
 * @param {() => Promise<object|null>} options.initAuth - Resolves to the logged-in user, or null
 * @param {Window} [options.browserWindow] - The browser `window` by default
 * @returns {{showEditor: () => void}}
 */
export function connectGalleryRoute({
  link, brand, editorView, galleryView, gallery, initAuth, browserWindow = window,
}) {
  let loggedIn = false;
  let shownView = 'editor';

  function showView() {
    const view = viewFor({ hash: browserWindow.location.hash, loggedIn });
    link.hidden = !loggedIn;
    if (view === 'gallery') link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');

    editorView.hidden = view === 'gallery';
    galleryView.hidden = view !== 'gallery';

    const isOpening = view === 'gallery' && shownView !== 'gallery';
    shownView = view;
    if (isOpening) gallery.open();
  }

  // A hash without a page load: the canvas and its drawing stay
  function showEditor() {
    browserWindow.location.hash = '';
  }

  // The thumbnails of this user must not stay on the screen or in memory
  function onLoggedOut() {
    loggedIn = false;
    gallery.reset();
    showView();
  }

  browserWindow.addEventListener('hashchange', showView);
  browserWindow.addEventListener('auth-ended', onLoggedOut);
  browserWindow.addEventListener('storage-signed-out', onLoggedOut);

  // The brand link goes to './'. From '#gallery' that reloads the page and loses the drawing,
  // so in the gallery it only changes the hash.
  brand.addEventListener('click', (event) => {
    if (shownView !== 'gallery') return;
    event.preventDefault();
    showEditor();
  });

  // Until the login check finishes, the editor shows. The hash stays, so the gallery
  // opens when the check gives a user.
  showView();
  initAuth().then(
    (user) => { loggedIn = user !== null; showView(); },
    () => { loggedIn = false; showView(); },
  );

  return { showEditor };
}
