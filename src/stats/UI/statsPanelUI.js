/**
 * Shows the wins and likes of the logged-in user, or a message if the user is logged out.
 * @module stats/UI/statsPanelUI
 */

export const EMPTY_VALUE = '–';
export const LOADING_VALUE = '…';
export const LOGGED_OUT_MESSAGE = 'Log in to see your wins and likes.';
export const ERROR_MESSAGE = 'Could not load your stats.';

/**
 * Connects the stats box to the login state and to the backend callbacks.
 * @param {Object} options
 * @param {{textContent: string}} options.winsValue - Shows the wins
 * @param {{textContent: string}} options.likesValue - Shows the likes
 * @param {{textContent: string}} options.message - Shows the logged-out or error message
 * @param {() => Promise<{did: string, handle?: string}|null>} options.initAuth -
 *   Resolves to the logged-in user, or null
 * @param {(did: string) => number|Promise<number>} options.getWins - The wins from the backend
 * @param {(did: string) => number|Promise<number>} options.getLikes - The likes from the backend
 * @param {EventTarget} [options.eventTarget] - Fires `auth-ended` and `storage-signed-out`
 *   (the browser `window` by default)
 */
export function createStatsPanel({
  winsValue, likesValue, message, initAuth, getWins, getLikes, eventTarget = window,
}) {
  // counter to ensure the  user is actually logged in
  let loginCount = 0;

  // text displayed when the user is logged out or when the backend call fails
  winsValue.textContent = EMPTY_VALUE;
  likesValue.textContent = EMPTY_VALUE;
  message.textContent = '';

  // logout or the end of the session shows the logged-out state
  eventTarget.addEventListener('auth-ended', showLoggedOut);
  eventTarget.addEventListener('storage-signed-out', showLoggedOut);

  // load the stats of the logged-in user or ask the user to log in
  const loginAtStart = loginCount;
  initAuth().then(
    (user) => {
      // A logout during the check already shows the logged-out state
      if (loginAtStart !== loginCount) return;
      if (!user) {
        showLoggedOut();
        return;
      }
      message.textContent = '';
      loadWins(user.did);
      loadLikes(user.did);
    },
    () => {
      // The account menu reports the login error, so this box only shows the logged-out state
      showLoggedOut();
    },
  );


  function loadWins(did) {
    const login = loginCount;
    winsValue.textContent = LOADING_VALUE;

    Promise.resolve()
      .then(() => getWins(did))
      .then(
        (wins) => showValue(winsValue, wins, login),
        () => showFailure(winsValue, login),
      );
  }

  function loadLikes(did) {
    const login = loginCount;
    likesValue.textContent = LOADING_VALUE;

    Promise.resolve()
      .then(() => getLikes(did))
      .then(
        (likes) => showValue(likesValue, likes, login),
        () => showFailure(likesValue, login),
      );
  }

  // sync the value with the backend call
  function showValue(valueElement, value, login) {
    if (login !== loginCount) return;

    // A count is a whole number of 0 or more
    if (Number.isInteger(value) && value >= 0) {
      valueElement.textContent = String(value);
    } else {
      valueElement.textContent = EMPTY_VALUE;
      message.textContent = ERROR_MESSAGE;
    }
  }

  // Shows that the backend call failed
  function showFailure(valueElement, login) {
    if (login !== loginCount) return;

    valueElement.textContent = EMPTY_VALUE;
    message.textContent = ERROR_MESSAGE;
  }

  function showLoggedOut() {
    loginCount += 1;
    winsValue.textContent = EMPTY_VALUE;
    likesValue.textContent = EMPTY_VALUE;
    message.textContent = LOGGED_OUT_MESSAGE;
  }
}
