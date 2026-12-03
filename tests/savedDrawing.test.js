import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { createSavedDrawing } from '../src/storage/savedDrawing.js';

const ALICE = 'did:plc:alice';
const BOB = 'did:plc:bob';

describe('createSavedDrawing', () => {
  test('nothing is saved at the start, so Save makes a new record', () => {
    const saved = createSavedDrawing();
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32 }), null);
  });

  test('after a save or a load, Save updates the same record', () => {
    const saved = createSavedDrawing();
    saved.remember({ id: 'rec1', size: 32, did: ALICE });
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32 }), 'rec1');

    // A gallery load replaces the record that Save updates
    saved.remember({ id: 'rec2', size: 64, did: ALICE });
    assert.equal(saved.idToUpdate({ did: ALICE, size: 64 }), 'rec2');
  });

  test('a new canvas size makes a new record', () => {
    const saved = createSavedDrawing();
    saved.remember({ id: 'rec1', size: 32, did: ALICE });
    assert.equal(saved.idToUpdate({ did: ALICE, size: 64 }), null);
  });

  test('another account makes a new record', () => {
    const saved = createSavedDrawing();
    saved.remember({ id: 'rec1', size: 32, did: ALICE });
    assert.equal(saved.idToUpdate({ did: BOB, size: 32 }), null);
  });

  test('forget makes the next Save a new record', () => {
    const saved = createSavedDrawing();
    saved.remember({ id: 'rec1', size: 32, did: ALICE });
    saved.forget();
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32 }), null);
  });

  test('deleting the remembered record forgets it', () => {
    const saved = createSavedDrawing();
    saved.remember({ id: 'rec1', size: 32, did: ALICE });
    assert.equal(saved.forgetIfId('rec1'), true);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32 }), null);
  });

  test('deleting another record keeps the remembered one', () => {
    const saved = createSavedDrawing();
    saved.remember({ id: 'rec1', size: 32, did: ALICE });
    assert.equal(saved.forgetIfId('rec9'), false);
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32 }), 'rec1');
  });

  test('a later change to the given object does not change the remembered record', () => {
    const saved = createSavedDrawing();
    const record = { id: 'rec1', size: 32, did: ALICE };
    saved.remember(record);
    record.id = 'changed';
    assert.equal(saved.idToUpdate({ did: ALICE, size: 32 }), 'rec1');
  });
});
