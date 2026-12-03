/**
 * The drawing prompt: the subject that every player draws daily.
 * @module prompt/prompt
 */

export const PROMPTS = [
  'A cat in space',
  'A robot on vacation',
  'A rainy day',
];

/**
 * Picks the prompt for a day. Everyone gets the same prompt on the same day.
 * @param {Date} date
 * @param {string[]} [prompts]
 * @returns {string}
 */
export function promptForDate(date, prompts = PROMPTS) {
  const dayNumber = Math.floor(date.getTime() / 86_400_000); 
  return prompts[dayNumber % prompts.length];
}

/**
 * Gets today's prompt. TODO LATER: add backend API; now it uses the local list.
 * @returns {Promise<string>}
 */
export async function loadPrompt() {
  return promptForDate(new Date());
}