import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  gridFit, pageCount, clampPage, pageItems, formatDrawingDetails,
} from '../src/gallery/galleryPages.js';

const CARD = { cardWidth: 172, cardHeight: 260, gap: 20 };

describe('gridFit', () => {
  test('the gallery area of the current frame holds 5 columns and 2 rows', () => {
    assert.deepEqual(
      gridFit({ areaWidth: 1040, areaHeight: 578, ...CARD }),
      { columns: 5, rows: 2, perPage: 10 },
    );
  });

  test('an area that is exactly 3 cards and 2 gaps wide holds 3 columns', () => {
    const areaWidth = 3 * CARD.cardWidth + 2 * CARD.gap;
    assert.equal(gridFit({ areaWidth, areaHeight: 300, ...CARD }).columns, 3);
    assert.equal(gridFit({ areaWidth: areaWidth - 1, areaHeight: 300, ...CARD }).columns, 2);
  });

  test('a very small area still holds one card', () => {
    assert.deepEqual(
      gridFit({ areaWidth: 50, areaHeight: 50, ...CARD }),
      { columns: 1, rows: 1, perPage: 1 },
    );
  });

  test('a missing or broken size gives one card', () => {
    assert.deepEqual(
      gridFit({ areaWidth: NaN, areaHeight: -5, ...CARD }),
      { columns: 1, rows: 1, perPage: 1 },
    );
  });
});

describe('pageCount', () => {
  test('an empty list has one empty page', () => {
    assert.equal(pageCount(0, 10), 1);
  });

  test('counts full and partly full pages', () => {
    assert.equal(pageCount(1, 10), 1);
    assert.equal(pageCount(10, 10), 1);
    assert.equal(pageCount(11, 10), 2);
  });
});

describe('clampPage', () => {
  test('a page after the last page becomes the last page', () => {
    // 11 drawings on 2 pages; one is deleted, so page 2 no longer exists
    assert.equal(clampPage(2, 10, 10), 1);
  });

  test('a page before the first page becomes page 1', () => {
    assert.equal(clampPage(0, 25, 10), 1);
    assert.equal(clampPage(-3, 25, 10), 1);
  });

  test('a page that exists does not change', () => {
    assert.equal(clampPage(2, 25, 10), 2);
  });
});

describe('pageItems', () => {
  const items = Array.from({ length: 25 }, (_, index) => index);

  test('gives the items of the first, a middle, and the last page', () => {
    assert.deepEqual(pageItems(items, 1, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.deepEqual(pageItems(items, 2, 10), [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    assert.deepEqual(pageItems(items, 3, 10), [20, 21, 22, 23, 24]);
  });

  test('a page that does not exist gives the nearest page', () => {
    assert.deepEqual(pageItems(items, 9, 10), [20, 21, 22, 23, 24]);
  });

  test('does not change the list', () => {
    const copy = items.slice();
    pageItems(items, 2, 10);
    assert.deepEqual(items, copy);
  });
});

describe('formatDrawingDetails', () => {
  test('gives the size and the save date', () => {
    assert.equal(
      formatDrawingDetails({ size: 32, savedAt: '2026-11-15T12:00:00.000Z' }, 'en-US'),
      '32×32 · 11/15/2026',
    );
  });

  test('gives only the size when the date cannot be read', () => {
    assert.equal(formatDrawingDetails({ size: 64, savedAt: 'not a date' }, 'en-US'), '64×64');
  });
});
