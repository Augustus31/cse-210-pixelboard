import test from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell, gridWidth } from '../src/canvas/main.js';
import { readEditorDrawing } from '../src/storage/editor/editorDrawing.js';

test('saving copies the current RGBA pixels without changing the canvas', () => {
  setGridSize(32, 32);
  setCell(0, 0, '#ff000080');
  const drawing = readEditorDrawing();
  assert.equal(drawing.size, 32);
  assert.equal(drawing.pixels.length, 1024);
  assert.equal(drawing.pixels[0], '#ff000080');
  assert.equal(drawing.pixels[1], '#00000000');
  setCell(0, 0, '#00ff00ff');
  assert.equal(drawing.pixels[0], '#ff000080');
  assert.equal(gridWidth, 32);
});

test('save rejects a rectangular grid without changing its dimensions', () => {
  setGridSize(32, 64);
  assert.throws(readEditorDrawing, /square/);
  assert.equal(gridWidth, 32);
});
