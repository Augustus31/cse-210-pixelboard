/**
 * Chooses which view of the page to show, the editor or the gallery, from the URL hash.
 * @module gallery/route
 */

// The view is in the URL hash, so the browser Back button goes from the gallery
// back to the editor, and the page does not reload
export const GALLERY_HASH = '#gallery';

/**
 * Chooses the view to show. The gallery needs the user's PDS, so a logged-out user
 * sees the editor, also with the gallery hash. The hash stays, so the gallery opens
 * when the login check finishes.
 * @param {Object} state
 * @param {string} state.hash - The URL hash, for example '#gallery' or ''
 * @param {boolean} state.loggedIn
 * @returns {'gallery'|'editor'}
 */
export function viewFor({ hash, loggedIn }) {
  if (hash === GALLERY_HASH && loggedIn) return 'gallery';
  return 'editor';
}
