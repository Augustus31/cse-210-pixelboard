import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpenDrawing } from '../src/gallery/openDrawing.js';

const DRAWING = { id: 'rec1', size: 32, title: 'Cat', pixels: [] };

// Fakes for every part that openDrawing changes. `calls` keeps the order of the calls.
function makeFakes({ canReplace = true } = {}) {
  const calls = [];
  const titleInput = { value: 'Old title' };
  const options = {
    replaceDrawing: (drawing) => { calls.push(['replace', drawing.id]); return canReplace; },
    titleInput,
    getEditorStorage: async () => ({
      rememberLoadedDrawing: (record) => calls.push(['remember', record]),
    }),
    showEditor: () => calls.push(['showEditor']),
    clearFocus: () => calls.push(['clearFocus']),
    showStatus: (text) => calls.push(['status', text]),
  };
  return { calls, titleInput, options };
}

test('a good drawing goes on the canvas and the editor shows', async () => {
  const { calls, titleInput, options } = makeFakes();
  const openDrawing = createOpenDrawing(options);

  assert.equal(await openDrawing(DRAWING), true);
  assert.equal(titleInput.value, 'Cat');
  assert.deepEqual(calls, [
    ['replace', 'rec1'],
    ['remember', { id: 'rec1', size: 32, title: 'Cat' }],
    ['showEditor'],
    ['clearFocus'],
    ['status', 'Opened Cat.'],
  ]);
});

test('a drawing that cannot go on the canvas changes nothing', async () => {
  const { calls, titleInput, options } = makeFakes({ canReplace: false });
  const openDrawing = createOpenDrawing(options);

  assert.equal(await openDrawing(DRAWING), false);
  assert.equal(titleInput.value, 'Old title');
  assert.deepEqual(calls, [['replace', 'rec1']]);
});
