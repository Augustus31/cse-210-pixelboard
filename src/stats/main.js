/**
 * holds the main functions for the stats module
 * @module stats/main
 */

/**
 * Gets the total wins of a user
 * @returns {Promise<number>}
 */
export async function getStats(did) {
  const response = await fetch(`/api/users/${encodeURIComponent(did)}/stats`);
  if (!response.ok) {
    throw new Error(`Stats request failed: Http ${response.status}`);
  }
  return response.json();
}

export async function getWins(did) {
  const { wins } = await getStats(did);
  return wins;
}

/**
 * Gets the total likes that a user received
 * @returns {Promise<number>}
 */
export async function getLikes() {
  return 0;
}

export { createStatsPanel } from './UI/statsPanelUI.js';
