import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { cellSizeFor, cellPixelParts } from '../src/canvas/UI/canvasStageUI.js';

describe('cellSizeFor', () => {
  test('divides the viewport width by the number of cells', () => {
    assert.equal(cellSizeFor(512, 32, 32), 16);
    assert.equal(cellSizeFor(512, 64, 64), 8);
    assert.equal(cellSizeFor(512, 256, 256), 2);
  });

  test('uses the longer side', () => {
    assert.equal(cellSizeFor(512, 32, 64), 8);
    assert.equal(cellSizeFor(512, 64, 32), 8);
  });

  test('rounds down to a whole number of pixels', () => {
    assert.equal(cellSizeFor(500, 32, 32), 15);
  });

  test('is never smaller than 1', () => {
    assert.equal(cellSizeFor(100, 256, 256), 1);
    assert.equal(cellSizeFor(0, 32, 32), 1);
  });

  test('allows half pixels when the pixel parts are 2', () => {
    assert.equal(cellSizeFor(640, 256, 256, 2), 2.5);
    assert.equal(cellSizeFor(640, 32, 32, 2), 20);
    assert.equal(cellSizeFor(645, 256, 256, 2), 2.5);
  });

  test('is never smaller than a half pixel when the pixel parts are 2', () => {
    assert.equal(cellSizeFor(100, 256, 256, 2), 0.5);
  });
});

describe('cellPixelParts', () => {
  test('is 2 when each CSS pixel has 2 or 4 screen pixels', () => {
    assert.equal(cellPixelParts(2), 2);
    assert.equal(cellPixelParts(4), 2);
  });

  test('is 1 for all other screens', () => {
    assert.equal(cellPixelParts(1), 1);
    assert.equal(cellPixelParts(3), 1);
    assert.equal(cellPixelParts(1.5), 1);
    assert.equal(cellPixelParts(1.8), 1);
  });
});
