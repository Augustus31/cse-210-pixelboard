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

