/**
 * Key messages for the user. Code calls showStatus(text); the page subscribes to show it.
 * @module status
 */

const subscribers = new Set();

/**
 * @param {(text: string) => void} listener
 * @returns {() => void} Call this function to stop the calls
 */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

/**
 * @param {string} text
 */
export function showStatus(text) {
  for (const listener of subscribers) {
    listener(text);
  }
}
