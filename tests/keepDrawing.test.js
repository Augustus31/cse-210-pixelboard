import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  setGridSize, setCell, getCell, gridWidth, gridHeight, EMPTY_CELL,
} from '../src/canvas/main.js';
import {
  keepDrawing, restoreDrawing, forgetKeptDrawing, KEPT_DRAWING_KEY,
} from '../src/canvas/keepDrawing.js';

const RED = '#ff0000ff';

/** A stand-in for sessionStorage. Node has no DOM storage. */
class FakeStorage {
  constructor() {
    this.items = new Map();
  }
  getItem(key) {
    return this.items.has(key) ? this.items.get(key) : null;
  }
  setItem(key, value) {
    this.items.set(key, String(value));
  }
  removeItem(key) {
    this.items.delete(key);
  }
}

let storage;
beforeEach(() => {
  storage = new FakeStorage();
  setGridSize(32, 32);
});

test('an empty grid is not kept', () => {
  assert.equal(keepDrawing({ title: 'A', storage }), false);
  assert.equal(storage.getItem(KEPT_DRAWING_KEY), null);
});

test('a kept drawing comes back with its size and title, one time only', () => {
  setGridSize(8, 8);
  setCell(2, 3, RED);
  assert.equal(keepDrawing({ title: 'My cat', storage }), true);

  // The page loads again with a new empty grid
  setGridSize(32, 32);
  assert.deepEqual(restoreDrawing(storage), { title: 'My cat' });
  assert.equal(gridWidth, 8);
  assert.equal(gridHeight, 8);
  assert.equal(getCell(2, 3), RED);
  assert.equal(getCell(0, 0), EMPTY_CELL);

  assert.equal(storage.getItem(KEPT_DRAWING_KEY), null);
  assert.equal(restoreDrawing(storage), null);
});

test('a forgotten drawing does not come back', () => {
  setCell(0, 0, RED);
  keepDrawing({ title: 'A', storage });
  forgetKeptDrawing(storage);
  assert.equal(restoreDrawing(storage), null);
});

test('broken data is ignored and removed', () => {
  storage.setItem(KEPT_DRAWING_KEY, '{not json');
  assert.equal(restoreDrawing(storage), null);
  assert.equal(storage.getItem(KEPT_DRAWING_KEY), null);

  storage.setItem(KEPT_DRAWING_KEY, JSON.stringify({ grid: [], title: 'A' }));
  assert.equal(restoreDrawing(storage), null);
  assert.equal(gridWidth, 32);
});

test('a storage that throws does not stop the caller', () => {
  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('full'); },
    removeItem() { throw new Error('blocked'); },
  };
  setCell(0, 0, RED);
  assert.equal(keepDrawing({ title: 'A', storage: broken }), false);
  assert.equal(restoreDrawing(broken), null);
  assert.doesNotThrow(() => forgetKeptDrawing(broken));
});
