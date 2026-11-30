/**
 * Holds the tool state: the active tool, and the stroke size and shape that the
 * pencil, the eraser and the line share.
 * @module canvas/tools/main
 */
import { STROKE_SHAPES } from '../stroke.js';
import * as pencil from './pencil.js';
import * as eraser from './eraser.js';
import * as eyedropper from './eyedropper.js';
import * as fill from './fill.js';
import * as line from './line.js';

// Each tool has the same three functions: onDown(cell), onMove(fromCell, toCell), onUp()
const TOOLS = { pencil, eraser, eyedropper, fill, line };

export const TOOL_NAMES = ['pencil', 'eraser', 'eyedropper', 'fill', 'line'];

export let tool = 'pencil';

// The tool that was active before the eyedropper.
// After the eyedropper picks a color, this tool becomes active again.
let toolBeforeEyedropper = 'pencil';

// In cells
export let strokeSize = 1;
export let strokeShape = 'square';

// true: the pencil blends a color with alpha with the color in the cell.
// false: the pencil replaces the color in the cell.
export let blend = true;

const subscribers = new Set();

/**
 * Calls `listener` with {tool, strokeSize, strokeShape, blend} after each change.
 * @returns {() => void} Call this function to stop the calls
 */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

function callSubscribers() {
  const state = { tool, strokeSize, strokeShape, blend };
  for (const listener of subscribers) listener(state);
}

// A name that is not in TOOL_NAMES is ignored. Returns false for it.
export function setTool(name) {
  if (TOOL_NAMES.includes(name) == false) return false;

  // Same value: do not call the subscribers
  if (name === tool) return true;

  if (name === 'eyedropper') {
    toolBeforeEyedropper = tool;
  }

  tool = name;
  callSubscribers();
  return true;
}

// A size that is not a whole number above 0 is ignored. Returns false for it.
export function setStrokeSize(size) {
  if (Number.isInteger(size) == false) return false;
  if (size < 1) return false;

  if (size === strokeSize) return true;

  strokeSize = size;
  callSubscribers();
  return true;
}

// A shape that is not in STROKE_SHAPES is ignored. Returns false for it.
export function setStrokeShape(shape) {
  if (STROKE_SHAPES.includes(shape) == false) return false;

  if (shape === strokeShape) return true;

  strokeShape = shape;
  callSubscribers();
  return true;
}

// A value that is not true or false is ignored. Returns false for it.
export function setBlend(isOn) {
  if (typeof isOn !== 'boolean') return false;

  if (isOn === blend) return true;

  blend = isOn;
  callSubscribers();
  return true;
}

export function toolDown(cell) {
  TOOLS[tool].onDown(cell);
}

// Call it only while the button is down
export function toolMove(fromCell, toCell) {
  TOOLS[tool].onMove(fromCell, toCell);
}

// When the eyedropper picked no color, it stays active, so the user can try again.
export function toolUp() {
  const pickedColor = TOOLS[tool].onUp();

  if (tool !== 'eyedropper') return;
  if (pickedColor !== true) return;

  setTool(toolBeforeEyedropper);
}
