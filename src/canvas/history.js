/**
 * Undo and redo for the color grid. One step is one user action,
 * for example one stroke, one fill, or one erase all.
 * @module canvas/history
 */
import { grid, gridWidth, gridHeight, copyGrid, setGrid } from './main.js';

// The oldest step is removed when the list is full.
export const MAX_STEPS = 200;

// The newest step is the last item. A step has one of two forms:
//   { changes: [{row, column, before, after}] } - only the cells that changed color
//   { beforeGrid, afterGrid } - two full grids, only for a change of the grid size
let undoStack = [];
let redoStack = [];

// From beginStep(). null when no step is open.
let openStepGrid = null;

const subscribers = new Set();

/**
 * Calls `listener` with {canUndo, canRedo} after each change.
 * @returns {() => void} Call this function to stop the calls
 */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

function callSubscribers() {
  const state = { canUndo: canUndo(), canRedo: canRedo() };
  for (const listener of subscribers) listener(state);
}

// Returns null when the action did not change the grid.
function makeStep(beforeGrid) {
  const sameHeight = beforeGrid.length === gridHeight;
  const sameWidth = beforeGrid[0].length === gridWidth;

  // A different size: the cells cannot be compared one by one, so keep the two full grids
  if (sameHeight == false || sameWidth == false) {
    return { beforeGrid, afterGrid: copyGrid() };
  }

  const changes = [];
  for (let row = 0; row < gridHeight; row++) {
    for (let column = 0; column < gridWidth; column++) {
      const before = beforeGrid[row][column];
      const after = grid[row][column];
      if (before === after) continue;
      changes.push({ row, column, before, after });
    }
  }

  if (changes.length === 0) return null;
  return { changes };
}

// toBefore: true for undo, false for redo. The grid subscribers are called one time.
function applyStep(step, toBefore) {

  if (step.changes === undefined) {
    if (toBefore) {
      setGrid(step.beforeGrid);
    } else {
      setGrid(step.afterGrid);
    }
    return;
  }

  // Change the cells in a copy, then replace the grid one time
  const newGrid = copyGrid();
  for (const change of step.changes) {
    if (toBefore) {
      newGrid[change.row][change.column] = change.before;
    } else {
      newGrid[change.row][change.column] = change.after;
    }
  }
  setGrid(newGrid);
}

export function canUndo() {
  return undoStack.length > 0;
}

export function canRedo() {
  return redoStack.length > 0;
}

// Call this before the action changes the grid.
// A second call before endStep() is ignored, so the step keeps the first copy.
export function beginStep() {
  if (openStepGrid !== null) return;
  openStepGrid = copyGrid();
}

// Call this after the action. A new step removes all redo steps.
// Returns false when the grid did not change or no step was open.
export function endStep() {
  if (openStepGrid === null) return false;

  const beforeGrid = openStepGrid;
  openStepGrid = null;

  // No change, for example a stroke of the eyedropper
  const step = makeStep(beforeGrid);
  if (step === null) return false;

  undoStack.push(step);
  if (undoStack.length > MAX_STEPS) {
    undoStack.shift();
  }
  redoStack = [];
  callSubscribers();
  return true;
}

// Does nothing while a step is open. Returns false when nothing changed.
export function undo() {
  if (openStepGrid !== null) return false;
  if (undoStack.length === 0) return false;

  const step = undoStack.pop();
  redoStack.push(step);
  applyStep(step, true);
  callSubscribers();
  return true;
}

// Does nothing while a step is open. Returns false when nothing changed.
export function redo() {
  if (openStepGrid !== null) return false;
  if (redoStack.length === 0) return false;

  const step = redoStack.pop();
  undoStack.push(step);
  applyStep(step, false);
  callSubscribers();
  return true;
}

// Also closes an open step. Use this when a new image starts,
// for example after a change of the grid size.
export function clearHistory() {
  const hadSteps = canUndo() || canRedo();
  undoStack = [];
  redoStack = [];
  openStepGrid = null;

  // No change: do not call the subscribers
  if (hadSteps == false) return;
  callSubscribers();
}
