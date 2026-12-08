/**
 * holds the main functions for the stats module
 * @module stats/main
 */

/**
 * Gets the total wins of a user
 * @returns {Promise<number>}
 */
export async function getWins() {
  //todo: add a `did` parameter and get the total wins of that user
  return 0;
}

/**
 * Gets the total likes that a user received
 * @returns {Promise<number>}
 */
export async function getLikes() {
  //todo:  add a `did` parameter and get the total likes of that user
  return 0;
}

export { createStatsPanel } from './UI/statsPanelUI.js';
