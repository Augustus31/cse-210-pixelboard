import test, { describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell, copyGrid, gridWidth, gridHeight } from '../src/canvas/main.js';
import { clearHistory, canUndo, undo, redo } from '../src/canvas/history.js';
import {
  EDITOR_GRID_SIZES, isEditorGridSize, gridFromPixels, replaceDrawing,
} from '../src/canvas/replaceDrawing.js';

const RED = '#ff0000ff';
const HALF_BLUE = '#0000ff80';
const EMPTY = '#00000000';

beforeEach(() => {
  setGridSize(32, 32);
  clearHistory();
});

// A drawing of size n x n with one color
const drawingOf = (size, color) => ({ size, pixels: Array(size * size).fill(color) });

describe('isEditorGridSize', () => {
  test('the editor sizes are the sizes of the size menu', () => {
    assert.deepEqual(EDITOR_GRID_SIZES, [32, 64, 128, 256]);
  });

  test('is true only for the editor sizes', () => {
    for (const size of [32, 64, 128, 256]) assert.equal(isEditorGridSize(size), true, size);
    for (const size of [1, 25, 40, 48, 512, '32', 32.5]) {
      assert.equal(isEditorGridSize(size), false, size);
    }
  });
});

describe('gridFromPixels', () => {
  test('makes rows from the flat list, row by row', () => {
    assert.deepEqual(
      gridFromPixels({ size: 2, pixels: [RED, EMPTY, HALF_BLUE, RED] }),
      [[RED, EMPTY], [HALF_BLUE, RED]],
    );
  });

  test('gives the editor color form: lower case with alpha', () => {
    assert.deepEqual(
      gridFromPixels({ size: 1, pixels: ['#ABCDEF'] }),
      [['#abcdefff']],
    );
  });

  test('gives null for a wrong number of pixels or a wrong color', () => {
    assert.equal(gridFromPixels({ size: 2, pixels: [RED, RED, RED] }), null);
    assert.equal(gridFromPixels({ size: 1, pixels: ['red'] }), null);
    assert.equal(gridFromPixels({ size: 0, pixels: [] }), null);
  });
});

describe('replaceDrawing', () => {
  test('puts the drawing and its size on the canvas', () => {
    const drawing = drawingOf(64, HALF_BLUE);
    drawing.pixels[1] = RED;
    assert.equal(replaceDrawing(drawing), true);
    assert.equal(gridWidth, 64);
    assert.equal(gridHeight, 64);
    assert.deepEqual(copyGrid()[0].slice(0, 3), [HALF_BLUE, RED, HALF_BLUE]);
  });

  test('is one undo step that gives back the old drawing and size', () => {
    setCell(1, 1, RED);
    const oldGrid = copyGrid();
    replaceDrawing(drawingOf(64, HALF_BLUE));

    assert.equal(canUndo(), true);
    undo();
    assert.equal(gridWidth, 32);
    assert.deepEqual(copyGrid(), oldGrid);
    assert.equal(canUndo(), false);

    redo();
    assert.equal(gridWidth, 64);
    assert.equal(copyGrid()[0][0], HALF_BLUE);
  });

  test('a broken drawing changes nothing and adds no undo step', () => {
    setCell(0, 0, RED);
    const oldGrid = copyGrid();
    assert.equal(replaceDrawing({ size: 32, pixels: [RED] }), false);
    assert.deepEqual(copyGrid(), oldGrid);
    assert.equal(canUndo(), false);
  });

  test('a size that the editor does not offer changes nothing', () => {
    setCell(0, 0, RED);
    const oldGrid = copyGrid();
    for (const size of [25, 48]) {
      assert.equal(replaceDrawing(drawingOf(size, HALF_BLUE)), false, size);
    }
    assert.deepEqual(copyGrid(), oldGrid);
    assert.equal(canUndo(), false);
  });
});
