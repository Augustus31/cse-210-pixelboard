import test from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell, copyGrid, gridWidth, gridHeight } from '../src/canvas/main.js';
import { clearHistory, undo, redo } from '../src/canvas/history.js';
import { readEditorDrawing, applyEditorDrawing } from '../src/storage/editorDrawing.js';
import { pixelsToRgba } from '../src/storage/drafts/draftDisplay.js';
import { hasUnsavedChanges } from '../src/storage/drafts/unsaved.js';

test('loaded RGBA drawing changes size in one undo step and preserves its pixels', () => {
  const previousDocument = globalThis.document;
  const select = { options: [{ value: '64' }], value: '32' };
  globalThis.document = { getElementById: () => select };
  try {
    setGridSize(32, 32);
    setCell(0, 0, '#123456ff');
    clearHistory();
    const before = copyGrid();
    const drawing = { size: 64, pixels: Array(4096).fill('#00000000') };
    drawing.pixels[0] = '#ff000080';
    applyEditorDrawing(drawing);
    assert.equal(gridWidth, 64);
    assert.deepEqual(readEditorDrawing(), drawing);
    assert.equal(select.value, '64');
    assert.equal(undo(), true);
    assert.equal(gridWidth, 32);
    assert.deepEqual(copyGrid(), before);
    assert.equal(redo(), true);
    assert.equal(gridWidth, 64);
    assert.equal(gridHeight, 64);
    assert.deepEqual(readEditorDrawing(), drawing);
  } finally {
    globalThis.document = previousDocument;
    clearHistory();
  }
});

test('draft thumbnails preserve alpha and opaque legacy RGB colors', () => {
  assert.deepEqual([...pixelsToRgba(['#ff000080', '#00000000', '#abcdef'])],
    [255, 0, 0, 128, 0, 0, 0, 0, 171, 205, 239, 255]);
});

test('unsaved warning recognizes transparent cells and detects changed RGBA pixels', () => {
  const blank = { size: 1, pixels: ['#00000000'] };
  const saved = { size: 1, pixels: ['#ff000080'] };
  assert.equal(hasUnsavedChanges(blank, null), false);
  assert.equal(hasUnsavedChanges(saved, null), true);
  assert.equal(hasUnsavedChanges(saved, saved), false);
  assert.equal(hasUnsavedChanges({ size: 1, pixels: ['#ffffffff'] }, saved), true);
});
