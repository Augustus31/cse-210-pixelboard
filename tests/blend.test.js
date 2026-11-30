import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  setGridSize, setCell, getCell, setCellColors, subscribe, EMPTY_CELL,
} from '../src/canvas/main.js';
import { blendColors } from '../src/canvas/tools/pencil.js';
import { setColor } from '../src/color/main.js';
import {
  setTool, setStrokeSize, setStrokeShape, toolDown, toolMove, toolUp,
} from '../src/canvas/tools/main.js';

const RED = '#ff0000ff';
const BLUE = '#0000ffff';
const HALF_RED = '#ff000080';

// Shared module state: each test starts from an empty 6 x 5 grid and a size 1 pencil.
function start(centralColor) {
  toolUp();
  setGridSize(6, 5);
  setColor(centralColor);
  setStrokeSize(1);
  setStrokeShape('square');
  setTool('pencil');
}

describe('blendColors', () => {
  test('an opaque top color gives the top color', () => {
    assert.equal(blendColors(RED, BLUE), RED);
    assert.equal(blendColors(RED, EMPTY_CELL), RED);
  });

  test('a fully transparent top color gives the bottom color', () => {
    assert.equal(blendColors('#ff000000', BLUE), BLUE);
    assert.equal(blendColors('#ff000000', EMPTY_CELL), EMPTY_CELL);
  });

  test('a top color on an empty cell keeps its color and its alpha', () => {
    assert.equal(blendColors(HALF_RED, EMPTY_CELL), HALF_RED);
  });

  test('a half transparent color on an opaque color mixes the two, and stays opaque', () => {
    // alpha 0x80 is 128 / 255. Red: 255 * 0.502 = 128. Blue: 255 * 0.498 = 127.
    assert.equal(blendColors(HALF_RED, BLUE), '#80007fff');
  });

  test('two half transparent colors give a color that is more opaque', () => {
    // alpha: 0.502 + 0.502 * 0.498 = 0.752, which is 0xc0
    const result = blendColors(HALF_RED, HALF_RED);
    assert.equal(result, '#ff0000c0');
  });

  test('the result is lower case with 9 characters', () => {
    assert.match(blendColors('#abcdef40', '#12345680'), /^#[0-9a-f]{8}$/);
  });
});

describe('setCellColors', () => {
  test('gives each cell its own color and calls the subscribers one time', () => {
    setGridSize(6, 5);
    let callCount = 0;
    const unsubscribe = subscribe(() => {
      callCount = callCount + 1;
    });
    const changedCount = setCellColors([
      { row: 0, column: 0, color: RED },
      { row: 1, column: 2, color: BLUE },
      { row: -1, column: 0, color: RED },
    ]);
    unsubscribe();
    assert.equal(changedCount, 2);
    assert.equal(getCell(0, 0), RED);
    assert.equal(getCell(1, 2), BLUE);
    assert.equal(callCount, 1);
  });

  test('no change does not call the subscribers', () => {
    setGridSize(6, 5);
    setCell(0, 0, RED);
    let callCount = 0;
    const unsubscribe = subscribe(() => {
      callCount = callCount + 1;
    });
    assert.equal(setCellColors([{ row: 0, column: 0, color: RED }]), 0);
    assert.equal(setCellColors([]), 0);
    unsubscribe();
    assert.equal(callCount, 0);
  });
});

describe('pencil with alpha', () => {
  test('a half transparent color is blended with the color in the cell', () => {
    start(HALF_RED);
    setCell(1, 1, BLUE);
    toolDown({ row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), '#80007fff');
  });

  test('a half transparent color on an empty cell keeps its alpha', () => {
    start(HALF_RED);
    toolDown({ row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), HALF_RED);
  });

  test('one stroke blends a cell one time only', () => {
    start(HALF_RED);
    toolDown({ row: 1, column: 1 });
    toolMove({ row: 1, column: 1 }, { row: 1, column: 3 });
    toolMove({ row: 1, column: 3 }, { row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), HALF_RED);
    assert.equal(getCell(1, 2), HALF_RED);
    assert.equal(getCell(1, 3), HALF_RED);
  });

  test('a second stroke blends with the result of the first stroke', () => {
    start(HALF_RED);
    toolDown({ row: 1, column: 1 });
    toolUp();
    toolDown({ row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), '#ff0000c0');
  });

  test('an opaque color replaces the color in the cell', () => {
    start(RED);
    setCell(1, 1, BLUE);
    toolDown({ row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), RED);
  });

  test('a stroke that starts outside the grid paints the cells in the grid', () => {
    start(HALF_RED);
    toolDown({ row: 0, column: -2 });
    toolMove({ row: 0, column: -2 }, { row: 0, column: 1 });
    toolUp();
    assert.equal(getCell(0, 0), HALF_RED);
    assert.equal(getCell(0, 1), HALF_RED);
  });
});
