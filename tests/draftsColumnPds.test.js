import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraftsColumn } from '../src/storage/drafts/draftsColumn.js';

class Element {
  constructor(tag = '') {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.events = {};
    this.className = '';
  }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  setAttribute() {}
  addEventListener(name, callback) { this.events[name] = callback; }
  getContext() { return { putImageData() {} }; }
  querySelectorAll(selector) {
    return this.children.flatMap((child) => [
      ...(selector === 'button' && child.tag === 'button'
        || selector === '.draft-item' && child.className === 'draft-item' ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
}

async function fixture(run) {
  const previous = { document: globalThis.document, ImageData: globalThis.ImageData };
  const elements = new Map();
  globalThis.document = {
    getElementById: (id) => {
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    },
    createElement: (tag) => new Element(tag),
  };
  globalThis.ImageData = class { constructor() {} };
  const records = new Map();
  let calls = 0;
  let color = '#ff000080';
  const save = async (id, drawing) => {
    calls++;
    const draft = { ...drawing, id, savedAt: '2026-12-01T12:00:00.000Z' };
    records.set(id, draft);
    return draft;
  };
  const store = {
    listDrafts: async () => [],
    saveDraft: (drawing) => save(String(records.size + 1), drawing),
    updateDraft: save,
    loadDraft: async (id) => records.get(id),
    deleteDraft: async (id) => records.delete(id),
  };
  const messages = [];
  const api = createDraftsColumn({
    store, getCanvas: () => ({ size: 1, pixels: [color] }),
    applyDraft() {}, showStatus: (message) => messages.push(message),
  });
  try {
    await api.ready;
    await run({ api, records, messages, elements, store,
      calls: () => calls, edit: (value) => { color = value; } });
  } finally {
    globalThis.document = previous.document;
    globalThis.ImageData = previous.ImageData;
  }
}

test('Save updates the open record; Save draft creates another snapshot', async () => {
  await fixture(async ({ api, records, elements, edit }) => {
    assert.equal(await api.save(), true);
    edit('#00ff00ff');
    assert.equal(await api.save(), true);
    assert.equal(records.size, 1);
    assert.equal(records.get('1').pixels[0], '#00ff00ff');
    await elements.get('save-draft').events.click();
    assert.equal(records.size, 2);
    assert.equal(elements.get('draft-list').children.length, 2);
  });
});

test('failed saves keep the record; sign-out clears drafts and blocks writes', async () => {
  await fixture(async ({ api, records, messages, elements, calls }) => {
    await api.save();
    const previousSet = records.set;
    records.set = () => { throw new Error('offline'); };
    assert.equal(await api.save(), false);
    assert.equal(records.size, 1);
    assert.equal(messages.at(-1), 'offline');
    records.set = previousSet;
    assert.equal(await api.save(), true);
    api.endSession();
    const count = calls();
    assert.equal(await api.save(), false);
    assert.equal(calls(), count);
    assert.equal(elements.get('draft-list').children.length, 0);
    assert.equal(elements.get('save-button').disabled, true);
  });
});
