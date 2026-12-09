/**
 * The drawing prompt: the subject that every player draws daily.
 * @module prompt/prompt
 */

/**
 * Gets today's prompt. TODO LATER: add backend API; now it uses the local list.
 * @returns {Promise<string>}
 */
export async function loadPrompt() {
  const response = await fetch('/api/theme');
  if (!response.ok) {
     throw new Error(`Prompt request failed: HTTP ${response.status}`);
  }
  const { theme } = await response.json();
  if (typeof theme !== "string" || theme === '') {
    throw new Error(`Malformed or empty theme`);
  }
  return theme;

}


/* The name in the title box before the prompt loads (index.html) */
export const UNNAMED_TITLE = 'Untitled';

/**
 * Gives the drawing name after today's prompt loads. A new drawing is named after the prompt,
 * so the gallery shows which prompt it was for and each day starts with a new name.
 * A name the user typed, or the name of a drawing that came back after login, stays.
 * @param {string} currentTitle - The text of the title box
 * @param {string} prompt - Today's prompt
 * @returns {string} The name for the title box
 */
export function titleForPrompt(currentTitle, prompt) {
  if (typeof prompt !== 'string' || prompt.trim() === '') return currentTitle;
  const isUnnamed = currentTitle.trim() === '' || currentTitle === UNNAMED_TITLE;
  return isUnnamed ? prompt : currentTitle;
}
