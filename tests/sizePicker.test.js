import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize, setCell, hasDrawing } from '../src/canvas/main.js';
import { createSizePicker } from '../src/canvas/UI/sizePickerUI.js';

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement extends EventTarget {
  constructor() {
    super();
    this.value = '';
    this.hidden = true;
    this.focused = false;
  }

  focus() {
    this.focused = true;
  }

  blur() {
    this.focused = false;
  }
}

let select;
let confirm;
let cancelButton;
let acceptButton;
let appliedSizes;
let picker;

function chooseSize(size) {
  select.value = String(size);
  select.dispatchEvent(new Event('change'));
}

beforeEach(() => {
  setGridSize(32, 32);
  select = new FakeElement();
  confirm = new FakeElement();
  cancelButton = new FakeElement();
  acceptButton = new FakeElement();
  appliedSizes = [];
  picker = createSizePicker({
    select,
    confirm,
    cancelButton,
    acceptButton,
    onApply: (size) => {
      appliedSizes.push(size);
      setGridSize(size, size);
    },
  });
});

afterEach(() => {
  picker.destroy();
});

describe('hasDrawing', () => {
  test('is false for an empty grid and true after a cell gets a color', () => {
    assert.equal(hasDrawing(), false);
    setCell(0, 0, '#ff0000ff');
    assert.equal(hasDrawing(), true);
  });
});

describe('createSizePicker', () => {
  test('shows the current grid size', () => {
    assert.equal(select.value, '32');
    setGridSize(64, 64);
    assert.equal(select.value, '64');
  });

  test('an empty grid changes size at once', () => {
    chooseSize(64);
    assert.deepEqual(appliedSizes, [64]);
    assert.equal(confirm.hidden, true);
  });

  test('a drawing opens the confirm message and keeps the old size', () => {
    setCell(0, 0, '#ff0000ff');
    chooseSize(64);
    assert.deepEqual(appliedSizes, []);
    assert.equal(confirm.hidden, false);
    assert.equal(select.value, '32');
    assert.equal(acceptButton.focused, true);
  });

  test('accept applies the selected size', () => {
    setCell(0, 0, '#ff0000ff');
    chooseSize(128);
    acceptButton.dispatchEvent(new Event('click'));
    assert.deepEqual(appliedSizes, [128]);
    assert.equal(confirm.hidden, true);
    assert.equal(select.value, '128');
  });

  test('cancel and Escape close the message without a change', () => {
    setCell(0, 0, '#ff0000ff');
    chooseSize(64);
    cancelButton.dispatchEvent(new Event('click'));
    assert.equal(confirm.hidden, true);
    assert.equal(select.focused, true);

    chooseSize(64);
    const escape = new Event('keydown');
    escape.key = 'Escape';
    confirm.dispatchEvent(escape);
    assert.equal(confirm.hidden, true);
    assert.deepEqual(appliedSizes, []);
  });
});
