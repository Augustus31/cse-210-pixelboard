/**
 * @module canvas/UI/shortcutsUI
 */
import { setTool } from '../tools/main.js';
import { undo, redo } from '../history.js';
import { zoomIn, zoomOut, resetZoom } from '../zoom.js';

// Lower case keys
const TOOL_KEYS = {
  p: 'pencil',
  e: 'eraser',
  i: 'eyedropper',
  f: 'fill',
  l: 'line',
};

// A key press in one of these elements is text input or a button press, not a shortcut
const IGNORED_TAG_NAMES = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'];

/**
 *   P, E, I, F, L: pencil, eraser, eyedropper, fill, line
 *   Ctrl+Z or Cmd+Z: undo
 *   Ctrl+Shift+Z, Cmd+Shift+Z, or Ctrl+Y: redo
 *   + or =: zoom in. -: zoom out. 0: reset zoom.
 * @param {EventTarget} [target=document]
 * @returns {{destroy: () => void}}
 */
export function createShortcuts(target = document) {

  function isInIgnoredElement(event) {
    if (event.target === null || event.target === undefined) return false;
    return IGNORED_TAG_NAMES.includes(event.target.tagName);
  }

  function onKeyDown(event) {
    if (isInIgnoredElement(event)) return;

    const key = event.key.toLowerCase();
    const commandKey = event.ctrlKey || event.metaKey;

    if (commandKey) {
      if (key === 'z' && event.shiftKey == false) {
        event.preventDefault();
        undo();
        return;
      }
      if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        redo();
      }
      return;
    }

    // Alt + a letter is a browser or system shortcut
    if (event.altKey) return;

    if (key === '+' || key === '=') {
      event.preventDefault();
      zoomIn();
      return;
    }
    if (key === '-') {
      event.preventDefault();
      zoomOut();
      return;
    }
    if (key === '0') {
      event.preventDefault();
      resetZoom();
      return;
    }

    const toolName = TOOL_KEYS[key];
    if (toolName === undefined) return;
    setTool(toolName);
  }

  target.addEventListener('keydown', onKeyDown);

  function destroy() {
    target.removeEventListener('keydown', onKeyDown);
  }

  return { destroy };
}
