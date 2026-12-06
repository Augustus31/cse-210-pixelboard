import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSavedDrawing, saveTitle, findSameTitle,
} from '../src/storage/editor/savedDrawing.js';

const ALICE = 'did:plc:alice';
const BOB = 'did:plc:bob';
const CAT = { id: 'rec1', size: 32, did: ALICE, title: 'Cat' };

describe('createSavedDrawing', () => {
  test('nothing is saved at the start, so Save makes a new record', () => {
    const saved = createSavedDrawing();
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), null);
  });

  test('the same drawing with the same title updates its record', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), 'rec1');
  });

  // The bug of the first version: every Save went to one record
  test('a new title makes a new record', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Dog' }), null);
  });

  test('a gallery load replaces the remembered record', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    saved.remember({ id: 'rec2', size: 64, did: ALICE, title: 'Dog' });
    assert.equal(saved.idToUpdate({ did: ALICE, size: 64, title: 'Dog' }), 'rec2');
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), null);
  });

  test('a new canvas size makes a new record', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 64, title: 'Cat' }), null);
  });

  test('another account makes a new record', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    assert.equal(saved.idToUpdate({ did: BOB, size: 32, title: 'Cat' }), null);
  });

  test('forget makes the next Save a new record', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    saved.forget();
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), null);
  });

  test('deleting the remembered record forgets it', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    assert.equal(saved.forgetIfId('rec1'), true);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), null);
  });

  test('deleting another record keeps the remembered one', () => {
    const saved = createSavedDrawing();
    saved.remember(CAT);
    assert.equal(saved.forgetIfId('rec9'), false);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), 'rec1');
  });

  test('a later change to the given object does not change the remembered record', () => {
    const saved = createSavedDrawing();
    const record = { ...CAT };
    saved.remember(record);
    record.id = 'changed';
    record.title = 'changed';
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32, title: 'Cat' }), 'rec1');
  });
});

describe('saveTitle', () => {
  test('a blank title is saved as Untitled', () => {
    for (const title of [undefined, '', '   ']) assert.equal(saveTitle(title), 'Untitled');
  });

  test('any other title is kept exactly', () => {
    assert.equal(saveTitle(' Cat '), ' Cat ');
  });
});

describe('findSameTitle', () => {
  const drawings = [
    { id: 'new', title: 'Cat' },
    { id: 'old', title: 'Cat' },
    { id: 'dog', title: 'Dog' },
  ];

  test('gives the newest drawing with the same title', () => {
    assert.equal(findSameTitle(drawings, 'Cat').id, 'new');
  });

  test('gives null when no title is the same', () => {
    assert.equal(findSameTitle(drawings, 'Bird'), null);
  });

  test('compares the titles exactly', () => {
    assert.equal(findSameTitle(drawings, 'cat'), null);
    assert.equal(findSameTitle(drawings, 'Cat '), null);
  });

  test('a blank title is compared as Untitled', () => {
    assert.equal(findSameTitle([{ id: 'u', title: 'Untitled' }], '  ').id, 'u');
  });

  // Several drawings can have the same title: Replace must update the one on the canvas
  test('prefers the drawing of the canvas when it has the same title', () => {
    assert.equal(findSameTitle(drawings, 'Cat', 'old').id, 'old');
  });

  test('a preferred drawing with another title is not used', () => {
    assert.equal(findSameTitle(drawings, 'Cat', 'dog').id, 'new');
    assert.equal(findSameTitle(drawings, 'Bird', 'dog'), null);
  });
});
