import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell } from '../src/canvas/main.js';
import {
  save, setSaveHandler, fileNameFromTitle, makeImage, DEFAULT_FILE_NAME,
} from '../src/canvas/save.js';

const RED = '#ff0000ff';
const HALF_BLUE = '#0000ff80';

/** A stand-in for a 2D context. It keeps a list of the squares that were painted. */
class FakeContext {
  constructor() {
    this.fillStyle = '';
    this.squares = [];
  }

  fillRect(x, y, width, height) {
    this.squares.push({ color: this.fillStyle, x, y, width, height });
  }
}

/** A stand-in for a <canvas> element. Node has no DOM, so the tests use this. */
class FakeCanvas {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.context = new FakeContext();
  }

  getContext() {
    return this.context;
  }
}

before(() => {
  globalThis.document = {
    createElement: () => new FakeCanvas(),
  };
});

after(() => {
  delete globalThis.document;
});

describe('fileNameFromTitle', () => {
  test('keeps letters, numbers, "-" and "_"', () => {
    assert.equal(fileNameFromTitle('cat_2-final', 'png'), 'cat_2-final.png');
  });

  test('changes each group of other characters to one "-"', () => {
    assert.equal(fileNameFromTitle('My cat / v2', 'png'), 'My-cat-v2.png');
  });

  test('removes "-" at the start and the end', () => {
    assert.equal(fileNameFromTitle('  (cat)  ', 'png'), 'cat.png');
  });

  test('an empty name gives the default name', () => {
    assert.equal(fileNameFromTitle('', 'png'), `${DEFAULT_FILE_NAME}.png`);
    assert.equal(fileNameFromTitle(' ?! ', 'png'), `${DEFAULT_FILE_NAME}.png`);
  });
});

describe('makeImage', () => {
  test('the image is the grid size multiplied by the cell size', () => {
    setGridSize(4, 3);
    const image = makeImage(8);
    assert.equal(image.width, 32);
    assert.equal(image.height, 24);
  });

  test('a colored cell is one square of cellSize pixels, and empty cells are not painted', () => {
    setGridSize(4, 3);
    setCell(0, 0, RED);
    setCell(2, 1, HALF_BLUE);
    const image = makeImage(8);
    assert.deepEqual(image.context.squares, [
      { color: RED, x: 0, y: 0, width: 8, height: 8 },
      { color: HALF_BLUE, x: 8, y: 16, width: 8, height: 8 },
    ]);
  });
});

describe('save', () => {
  test('save forwards to the connected storage handler and returns its result', async () => {
    let title;
    setSaveHandler(async (drawing) => { title = drawing.title; return true; });
    try {
      assert.equal(await save({ title: 'cat' }), true);
      assert.equal(title, 'cat');
    } finally { setSaveHandler(null); }
    await assert.rejects(save({ title: 'cat' }), /not ready/);
  });
});
