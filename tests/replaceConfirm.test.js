import test, { describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createReplaceConfirm } from '../src/storage/editor/UI/replaceConfirmUI.js';

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement extends EventTarget {
  constructor() {
    super();
    this.hidden = true;
    this.textContent = '';
    this.focused = false;
  }

  focus() {
    this.focused = true;
  }
}

let box;
let text;
let cancelButton;
let acceptButton;
let confirm;

function pressEscape() {
  const escape = new Event('keydown');
  escape.key = 'Escape';
  box.dispatchEvent(escape);
}

beforeEach(() => {
  box = new FakeElement();
  text = new FakeElement();
  cancelButton = new FakeElement();
  acceptButton = new FakeElement();
  confirm = createReplaceConfirm({ box, text, cancelButton, acceptButton });
});

describe('createReplaceConfirm', () => {
  test('shows the question with the title, and the focus is on Cancel', () => {
    confirm.ask('Cat');
    assert.equal(box.hidden, false);
    assert.equal(
      text.textContent,
      'A drawing named “Cat” is already in your PDS. Save replaces it.',
    );
    assert.equal(cancelButton.focused, true);
  });

  test('Replace answers yes and closes the box', async () => {
    const answer = confirm.ask('Cat');
    acceptButton.dispatchEvent(new Event('click'));
    assert.equal(await answer, true);
    assert.equal(box.hidden, true);
  });

  test('Cancel answers no and closes the box', async () => {
    const answer = confirm.ask('Cat');
    cancelButton.dispatchEvent(new Event('click'));
    assert.equal(await answer, false);
    assert.equal(box.hidden, true);
  });

  test('Escape answers no', async () => {
    const answer = confirm.ask('Cat');
    pressEscape();
    assert.equal(await answer, false);
    assert.equal(box.hidden, true);
  });

  test('a second question answers no to the first', async () => {
    const first = confirm.ask('Cat');
    const second = confirm.ask('Dog');
    assert.equal(await first, false);
    assert.equal(text.textContent.includes('Dog'), true);
    acceptButton.dispatchEvent(new Event('click'));
    assert.equal(await second, true);
  });

  test('a click when no question is open does nothing', () => {
    acceptButton.dispatchEvent(new Event('click'));
    assert.equal(box.hidden, true);
  });
});
