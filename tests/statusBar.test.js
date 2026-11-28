import test, { describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setGridSize } from '../src/canvas/main.js';
import {
  cellPositionText, createStatusBar, MESSAGE_DURATION_MS,
} from '../src/statusBarUI.js';

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement {
  constructor() {
    this.children = [];
    this.attributes = {};
    this.className = '';
    this.textContent = '';
  }

  append(child) {
    this.children.push(child);
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }
}

/** A timer that runs only when the test calls run(). */
function makeFakeTimer() {
  const timer = {
    callbacks: new Map(),
    delays: [],
    nextId: 1,
    setTimer(callback, ms) {
      const id = timer.nextId;
      timer.nextId = timer.nextId + 1;
      timer.callbacks.set(id, callback);
      timer.delays.push(ms);
      return id;
    },
    clearTimer(id) {
      timer.callbacks.delete(id);
    },
    run() {
      const callbacks = [...timer.callbacks.values()];
      timer.callbacks.clear();
      for (const callback of callbacks) {
        callback();
      }
    },
  };
  return timer;
}

let container;
let timer;
let statusBar;

before(() => {
  globalThis.document = { createElement: () => new FakeElement() };
});

after(() => {
  delete globalThis.document;
});

beforeEach(() => {
  setGridSize(16, 16);
  container = new FakeElement();
  container.textContent = 'status';
  timer = makeFakeTimer();
  statusBar = createStatusBar(container, {
    setTimer: timer.setTimer,
    clearTimer: timer.clearTimer,
  });
});

function messageElement() {
  return container.children[0];
}

function positionElement() {
  return container.children[1];
}

describe('cellPositionText', () => {
  test('gives the column as x and the row as y', () => {
    assert.equal(cellPositionText({ row: 7, column: 3 }), 'x 3, y 7');
  });
});

describe('createStatusBar', () => {
  test('removes the old content and adds a message part and a position part', () => {
    assert.equal(container.textContent, '');
    assert.equal(container.children.length, 2);
    assert.equal(messageElement().attributes.role, 'status');
    assert.equal(positionElement().attributes['aria-hidden'], 'true');
  });

  test('shows a message, then clears it after the duration', () => {
    statusBar.showMessage('Logged out.');
    assert.equal(messageElement().textContent, 'Logged out.');
    assert.deepEqual(timer.delays, [MESSAGE_DURATION_MS]);

    timer.run();
    assert.equal(messageElement().textContent, '');
  });

  test('a new message replaces the old one and starts a new timer', () => {
    statusBar.showMessage('First');
    statusBar.showMessage('Second');
    assert.equal(messageElement().textContent, 'Second');
    assert.equal(timer.callbacks.size, 1);
  });

  test('a duration of 0 keeps the message', () => {
    const keepContainer = new FakeElement();
    const keepBar = createStatusBar(keepContainer, {
      messageDuration: 0,
      setTimer: timer.setTimer,
      clearTimer: timer.clearTimer,
    });
    keepBar.showMessage('Stays');
    assert.equal(timer.callbacks.size, 0);
    assert.equal(keepContainer.children[0].textContent, 'Stays');
  });

  test('shows the cell under the pointer', () => {
    statusBar.showCell({ row: 2, column: 5 });
    assert.equal(positionElement().textContent, 'x 5, y 2');
  });

  test('shows nothing for a cell outside the grid', () => {
    statusBar.showCell({ row: 2, column: 5 });
    statusBar.showCell({ row: -1, column: 5 });
    assert.equal(positionElement().textContent, '');

    statusBar.showCell({ row: 0, column: 16 });
    assert.equal(positionElement().textContent, '');
  });

  test('hideCell clears the position', () => {
    statusBar.showCell({ row: 2, column: 5 });
    statusBar.hideCell();
    assert.equal(positionElement().textContent, '');
  });
});
