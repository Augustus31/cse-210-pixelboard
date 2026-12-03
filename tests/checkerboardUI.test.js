import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, DEFAULT_CELL_SIZE } from '../src/canvas/main.js';
import {
  createCheckerboard,
  DEFAULT_CHECKER_LIGHT,
  DEFAULT_CHECKER_DARK,
} from '../src/canvas/UI/checkerboardUI.js';

// The grid is shared module state, so each test starts from a known grid size.
const START_WIDTH = 4;
const START_HEIGHT = 3;

/** A stand-in for a 2D drawing context. It records the filled rectangles. */
class FakeContext {
  constructor() {
    this.fillStyle = '';
    this.filled = [];
  }

  fillRect(x, y, width, height) {
    // A rectangle that covers the full pattern starts a new drawing
    if (x === 0 && y === 0 && width > 1) {
      this.filled = [];
    }
    this.filled.push({ x, y, width, height, color: this.fillStyle });
  }
}

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement {
  constructor() {
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.parent = null;
    this.width = 300;
    this.height = 150;
    this.context = new FakeContext();
  }

  getContext() {
    return this.context;
  }

  append(child) {
    this.children.push(child);
    child.parent = this;
  }

  remove() {
    if (this.parent === null) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }
}

const container = new FakeElement();

before(() => {
  globalThis.document = {
    createElement: () => new FakeElement(),
    querySelector: (selector) => {
      if (selector === '#stage') return container;
      return null;
    },
  };
});

after(() => {
  delete globalThis.document;
});

function makeCheckerboard(options) {
  setGridSize(START_WIDTH, START_HEIGHT);
  container.children = [];
  return createCheckerboard('#stage', options);
}

describe('createCheckerboard setup', () => {
  test('the checkerboard is put in the container from a CSS selector', () => {
    const { element, destroy } = makeCheckerboard();
    assert.deepEqual(container.children, [element]);
    destroy();
  });

  test('the checkerboard is put in a given element', () => {
    setGridSize(START_WIDTH, START_HEIGHT);
    const holder = new FakeElement();
    const { element, destroy } = createCheckerboard(holder);
    assert.deepEqual(holder.children, [element]);
    destroy();
  });

  test('the checkerboard is in grid area 1 / 1, the same as the canvas', () => {
    const { element, destroy } = makeCheckerboard();
    assert.equal(element.style.gridArea, '1 / 1');
    destroy();
  });
});

describe('checkerboard size', () => {
  test('the size on screen is the grid size times the default cell size', () => {
    const { element, destroy } = makeCheckerboard();
    assert.equal(element.style.width, `${START_WIDTH * DEFAULT_CELL_SIZE}px`);
    assert.equal(element.style.height, `${START_HEIGHT * DEFAULT_CELL_SIZE}px`);
    destroy();
  });

  test('the cellSize option sets the size of one cell', () => {
    const { element, destroy } = makeCheckerboard({ cellSize: 10 });
    assert.equal(element.style.width, '40px');
    assert.equal(element.style.height, '30px');
    destroy();
  });

  test('a new grid size shows with no call to draw()', () => {
    const { element, destroy } = makeCheckerboard({ cellSize: 10 });
    setGridSize(8, 2);
    assert.equal(element.style.width, '80px');
    assert.equal(element.style.height, '20px');
    destroy();
  });

  test('setCellSize changes the size on screen, and the squares stay the same per cell', () => {
    const { element, setCellSize, destroy } = makeCheckerboard({ cellSize: 10, squareSize: 5 });
    const pattern = element.children[0];
    setCellSize(40);
    assert.equal(element.style.width, '160px');
    assert.equal(element.style.height, '120px');
    assert.equal(pattern.width, 8);
    assert.equal(pattern.height, 6);
    assert.equal(pattern.style.width, '160px');
    assert.equal(pattern.style.height, '120px');
    destroy();
  });
});

describe('checkerboard pattern', () => {
  test('one square is one cell by default', () => {
    // The pattern has one canvas pixel for each square, and the same size on screen as the grid.
    const { element, destroy } = makeCheckerboard({ cellSize: 10 });
    const pattern = element.children[0];
    assert.equal(pattern.width, START_WIDTH);
    assert.equal(pattern.height, START_HEIGHT);
    assert.equal(pattern.style.width, '40px');
    assert.equal(pattern.style.height, '30px');
    destroy();
  });

  test('a cell size that is not a full number gives no extra squares', () => {
    const { element, destroy } = makeCheckerboard({ cellSize: 512 / 3 });
    const pattern = element.children[0];
    assert.equal(pattern.width, START_WIDTH);
    assert.equal(pattern.height, START_HEIGHT);
    destroy();
  });

  test('the squareSize option sets the size of one square, not the size on screen', () => {
    // 40 x 30 pixels on screen with squares of 8 pixels: 5 x 4 squares cover it.
    const { element, destroy } = makeCheckerboard({ cellSize: 10, squareSize: 8 });
    const pattern = element.children[0];
    assert.equal(pattern.width, 5);
    assert.equal(pattern.height, 4);
    assert.equal(pattern.style.width, '40px');
    assert.equal(pattern.style.height, '32px');
    assert.equal(element.style.width, '40px');
    assert.equal(element.style.height, '30px');
    assert.equal(element.style.overflow, 'hidden');
    destroy();
  });

  test('the pattern is not smoothed when it is made larger', () => {
    const { element, destroy } = makeCheckerboard();
    assert.equal(element.children[0].style.imageRendering, 'pixelated');
    destroy();
  });

  test('the pattern uses the default colors', () => {
    const { element, destroy } = makeCheckerboard();
    const pattern = element.children[0];
    assert.equal(pattern.context.filled[0].color, DEFAULT_CHECKER_LIGHT);
    const darkSquares = pattern.context.filled.filter(
      (rect) => rect.color === DEFAULT_CHECKER_DARK,
    );
    assert.equal(darkSquares.length, 6);
    destroy();
  });

  test('the lightColor and darkColor options set the colors', () => {
    const { element, destroy } = makeCheckerboard({ lightColor: '#111111', darkColor: '#222222' });
    const pattern = element.children[0];
    assert.equal(pattern.context.filled[0].color, '#111111');
    assert.equal(pattern.context.filled.filter((rect) => rect.color === '#222222').length, 6);
    destroy();
  });

  test('each second square is dark, and the top left square is light', () => {
    const { element, destroy } = makeCheckerboard();
    const darkSquares = element.children[0].context.filled.filter(
      (rect) => rect.color === DEFAULT_CHECKER_DARK,
    );
    for (const square of darkSquares) {
      assert.equal((square.x + square.y) % 2, 1);
    }
    destroy();
  });

  test('a new grid size paints the pattern again', () => {
    const { element, destroy } = makeCheckerboard({ cellSize: 10 });
    setGridSize(8, 2);
    const pattern = element.children[0];
    assert.equal(pattern.width, 8);
    assert.equal(pattern.height, 2);
    const darkSquares = pattern.context.filled.filter(
      (rect) => rect.color === DEFAULT_CHECKER_DARK,
    );
    assert.equal(darkSquares.length, 8);
    destroy();
  });
});

describe('destroy', () => {
  test('removes the checkerboard from the container', () => {
    const { destroy } = makeCheckerboard();
    destroy();
    assert.deepEqual(container.children, []);
  });

  test('stops the size changes when the grid changes', () => {
    const { element, destroy } = makeCheckerboard({ cellSize: 10 });
    destroy();
    setGridSize(8, 2);
    assert.equal(element.style.width, '40px');
    assert.equal(element.style.height, '30px');
  });
});
