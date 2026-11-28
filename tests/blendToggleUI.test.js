import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell, getCell } from '../src/canvas/main.js';
import { setColor } from '../src/color/main.js';
import {
  blend, setBlend, setTool, setStrokeSize, setStrokeShape, subscribe, toolDown, toolUp,
} from '../src/canvas/tools/main.js';
import { createBlendToggle } from '../src/canvas/UI/blendToggleUI.js';

const BLUE = '#0000ffff';
const HALF_RED = '#ff000080';

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement extends EventTarget {
  constructor() {
    super();
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.parent = null;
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

  click() {
    this.dispatchEvent(new Event('click'));
  }
}

const container = new FakeElement();

before(() => {
  globalThis.document = {
    createElement: () => new FakeElement(),
    querySelector: (selector) => {
      if (selector === '#blend') return container;
      return null;
    },
  };
});

after(() => {
  setBlend(true);
  delete globalThis.document;
});

/** Each test starts with blending on, an empty 4 x 4 grid, and a size 1 pencil. */
function reset() {
  toolUp();
  setBlend(true);
  setGridSize(4, 4);
  setTool('pencil');
  setStrokeSize(1);
  setStrokeShape('square');
  container.children = [];
}

describe('setBlend', () => {
  test('blending starts on', () => {
    reset();
    assert.equal(blend, true);
  });

  test('changes the option and calls the listener with the new state', () => {
    reset();
    let lastState = null;
    const unsubscribe = subscribe((state) => {
      lastState = state;
    });
    assert.equal(setBlend(false), true);
    unsubscribe();
    assert.equal(blend, false);
    assert.equal(lastState.blend, false);
  });

  test('the same value does not call the listener', () => {
    reset();
    let callCount = 0;
    const unsubscribe = subscribe(() => {
      callCount = callCount + 1;
    });
    setBlend(true);
    unsubscribe();
    assert.equal(callCount, 0);
  });

  test('a value that is not true or false is ignored', () => {
    reset();
    assert.equal(setBlend('off'), false);
    assert.equal(setBlend(0), false);
    assert.equal(blend, true);
  });
});

describe('pencil with blending off', () => {
  test('a color with alpha replaces the color in the cell', () => {
    reset();
    setBlend(false);
    setColor(HALF_RED);
    setCell(1, 1, BLUE);
    toolDown({ row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), HALF_RED);
  });

  test('with blending on again, the color is blended', () => {
    reset();
    setBlend(false);
    setBlend(true);
    setColor(HALF_RED);
    setCell(1, 1, BLUE);
    toolDown({ row: 1, column: 1 });
    toolUp();
    assert.equal(getCell(1, 1), '#80007fff');
  });
});

describe('createBlendToggle', () => {
  test('the button has a gray gradient image, the word Blend, and a black check mark', () => {
    reset();
    const { element, destroy } = createBlendToggle('#blend');
    assert.deepEqual(container.children, [element]);
    const image = element.children[0];
    const label = element.children[1];
    const checkMark = element.children[2];
    assert.match(image.style.backgroundImage, /^linear-gradient/);

    // Four gray steps with hard edges: each color has the same red, green, and blue
    const colors = image.style.backgroundImage.match(/#[0-9a-f]{6}/g);
    assert.deepEqual(colors, ['#000000', '#555555', '#aaaaaa', '#ffffff']);
    assert.equal(image.style.width, '32px');
    assert.equal(image.style.height, '8px');
    assert.equal(label.textContent, 'Blend');
    assert.match(checkMark.innerHTML, /stroke="#000000"/);
    destroy();
  });

  test('the check mark shows when blending is on', () => {
    reset();
    const { element, destroy } = createBlendToggle(container);
    assert.equal(element.children[2].style.visibility, 'visible');
    assert.equal(element.attributes['aria-checked'], 'true');
    destroy();
  });

  test('a click turns blending off and hides the check mark', () => {
    reset();
    const { element, destroy } = createBlendToggle(container);
    element.click();
    assert.equal(blend, false);
    assert.equal(element.children[2].style.visibility, 'hidden');
    assert.equal(element.attributes['aria-checked'], 'false');
    element.click();
    assert.equal(blend, true);
    assert.equal(element.children[2].style.visibility, 'visible');
    destroy();
  });

  test('a change from other code shows on the button', () => {
    reset();
    const { element, destroy } = createBlendToggle(container);
    setBlend(false);
    assert.equal(element.children[2].style.visibility, 'hidden');
    destroy();
  });

  test('destroy removes the button and stops the updates', () => {
    reset();
    const { element, destroy } = createBlendToggle(container);
    destroy();
    assert.deepEqual(container.children, []);
    setBlend(false);
    assert.equal(element.children[2].style.visibility, 'visible');
  });
});
