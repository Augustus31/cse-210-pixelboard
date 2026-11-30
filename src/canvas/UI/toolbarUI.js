/**
 * @module canvas/UI/toolbarUI
 */
import { tool, setTool, subscribe } from '../tools/main.js';

// The tools in the toolbar, in order. The eyedropper is not here: it is next to the hex box.
export const TOOLBAR_TOOLS = ['pencil', 'eraser', 'line', 'fill'];

const TOOL_LABELS = {
  pencil: 'Pencil',
  eraser: 'Eraser',
  eyedropper: 'Eyedropper',
  fill: 'Fill',
  line: 'Line',
};

// Shown in the tooltip. Keep the same as shortcutsUI.js.
const TOOL_KEYS = {
  pencil: 'P',
  eraser: 'E',
  eyedropper: 'I',
  fill: 'F',
  line: 'L',
};

const ICON_START = '<svg class="control-icon" viewBox="0 0 20 20" width="16" height="16" '
  + 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" '
  + 'stroke-linejoin="round" aria-hidden="true">';
const ICON_END = '</svg>';

const TOOL_ICON_PATHS = {
  pencil: '<path d="m4 13-1 5 5-1L18 7l-4-4Z"/><path d="m12 5 4 4"/>',
  eraser: '<path d="m4 11 8-8a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-8 8H7l-4-4a2 2 0 0 1 1-2Z"/>'
    + '<path d="m8 7 7 7M10 17h8"/>',
  eyedropper: '<path d="m12 4 5 5M11 6l-7 7-1 5 5-1 7-7M14 3l3 3"/>',
  fill: '<path d="m9 3 7 7-6 6a2 2 0 0 1-3 0l-4-4a2 2 0 0 1 0-3Z"/>'
    + '<path d="M3 10h12M17 13c1 1.5 1.5 2.5 1.5 3.2a1.5 1.5 0 0 1-3 0c0-.7.5-1.7 1.5-3.2Z"/>',
  line: '<path d="M5 15 15 5"/><circle cx="4" cy="16" r="1.5"/><circle cx="16" cy="4" r="1.5"/>',
};

/**
 * The pressed button also changes when other code changes the tool,
 * for example a keyboard shortcut.
 * @param {HTMLElement|string} container - An element or a CSS selector
 * @param {{tools?: string[]}} [options] - tools: the tools to show, in order
 * @returns {{element: HTMLElement, destroy: () => void}}
 */
export function createToolbar(container, options = {}) {
  let toolNames = TOOLBAR_TOOLS;
  if (options.tools) {
    toolNames = options.tools;
  }

  let containerElement = container;
  if (typeof container === 'string') {
    containerElement = document.querySelector(container);
  }

  const element = document.createElement('div');
  element.className = 'canvas-toolbar-tools';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Drawing tools');

  const buttons = {};

  function createToolButton(name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button canvas-tool-button';
    button.title = `${TOOL_LABELS[name]} (${TOOL_KEYS[name]})`;
    button.dataset.tool = name;

    const icon = document.createElement('span');
    icon.className = 'canvas-tool-icon';
    icon.innerHTML = ICON_START + TOOL_ICON_PATHS[name] + ICON_END;
    button.append(icon);

    const label = document.createElement('span');
    label.className = 'canvas-tool-label';
    label.textContent = TOOL_LABELS[name];
    button.append(label);

    function onClick() {
      setTool(name);
    }
    button.addEventListener('click', onClick);

    return button;
  }

  for (const name of toolNames) {
    const button = createToolButton(name);
    buttons[name] = button;
    element.append(button);
  }

  function show(activeTool) {
    for (const name of toolNames) {
      const isActive = name === activeTool;
      buttons[name].setAttribute('aria-pressed', String(isActive));
      buttons[name].classList.toggle('active', isActive);
    }
  }

  show(tool);
  containerElement.append(element);

  function onToolChange(state) {
    show(state.tool);
  }
  const unsubscribe = subscribe(onToolChange);

  function destroy() {
    unsubscribe();
    element.remove();
  }

  return { element, destroy };
}
