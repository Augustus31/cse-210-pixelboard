import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  scale, panX, panY, MIN_SCALE, MAX_SCALE, ZOOM_STEP,
  setSizes, zoomTo, zoomIn, zoomOut, panBy, resetZoom, subscribe,
} from '../src/canvas/zoom.js';

// The zoom state is shared module state, so each test starts from a known state:
// a 400 x 400 viewport with 400 x 400 content, at scale 1.
function reset() {
  setSizes(400, 400, 400, 400);
  resetZoom();
}

describe('start state', () => {
  test('the scale is 1 and the content is at the top left corner', () => {
    reset();
    assert.equal(scale, 1);
    assert.equal(panX, 0);
    assert.equal(panY, 0);
  });
});

describe('setSizes', () => {
  test('content smaller than the viewport goes to the center', () => {
    reset();
    setSizes(400, 400, 200, 100);
    assert.equal(panX, 100);
    assert.equal(panY, 150);
  });

  test('a smaller viewport puts the pan position back in range', () => {
    reset();
    zoomTo(2, 400, 400);
    assert.equal(panX, -400);
    setSizes(600, 600, 400, 400);
    assert.equal(panX, -200);
    assert.equal(panY, -200);
  });
});

describe('zoomTo', () => {
  test('the default anchor is the center of the viewport', () => {
    reset();
    assert.equal(zoomTo(2), true);
    assert.equal(scale, 2);
    assert.equal(panX, -200);
    assert.equal(panY, -200);
  });

  test('the content point below the anchor stays below the anchor', () => {
    reset();
    zoomTo(2, 100, 300);

    // The content point (100, 300) is at 100 * 2 + panX on screen
    assert.equal(100 * scale + panX, 100);
    assert.equal(300 * scale + panY, 300);
  });

  test('an anchor at the top left corner keeps the pan position at 0', () => {
    reset();
    zoomTo(4, 0, 0);
    assert.equal(panX, 0);
    assert.equal(panY, 0);
  });

  test('a scale out of range changes to the nearest valid scale', () => {
    reset();
    zoomTo(1000);
    assert.equal(scale, MAX_SCALE);
    zoomTo(0.01);
    assert.equal(scale, MIN_SCALE);
  });

  test('a value that is not a number is ignored', () => {
    reset();
    zoomTo(2);
    assert.equal(zoomTo(NaN), false);
    assert.equal(scale, 2);
  });

  test('zoom out to scale 1 puts the content back in the viewport', () => {
    reset();
    zoomTo(4, 400, 400);
    zoomTo(1, 0, 0);
    assert.equal(panX, 0);
    assert.equal(panY, 0);
  });
});

describe('zoomIn and zoomOut', () => {
  test('zoomIn multiplies the scale by ZOOM_STEP', () => {
    reset();
    zoomIn();
    assert.equal(scale, ZOOM_STEP);
  });

  test('zoomOut divides the scale by ZOOM_STEP', () => {
    reset();
    zoomTo(3);
    zoomOut();
    assert.equal(scale, 3 / ZOOM_STEP);
  });

  test('zoomOut at the smallest scale does nothing', () => {
    reset();
    zoomOut();
    assert.equal(scale, MIN_SCALE);
  });
});

describe('panBy', () => {
  test('moves the content when it is larger than the viewport', () => {
    reset();
    zoomTo(2);
    panBy(50, -30);
    assert.equal(panX, -150);
    assert.equal(panY, -230);
  });

  test('the content stops at the sides of the viewport', () => {
    reset();
    zoomTo(2);
    panBy(10000, 10000);
    assert.equal(panX, 0);
    assert.equal(panY, 0);
    panBy(-10000, -10000);
    assert.equal(panX, -400);
    assert.equal(panY, -400);
  });

  test('content that fits in the viewport does not move', () => {
    reset();
    panBy(50, 50);
    assert.equal(panX, 0);
    assert.equal(panY, 0);
  });
});

describe('resetZoom', () => {
  test('puts the scale back to 1 and the content in the center', () => {
    reset();
    setSizes(400, 400, 200, 200);
    zoomTo(4, 10, 10);
    resetZoom();
    assert.equal(scale, 1);
    assert.equal(panX, 100);
    assert.equal(panY, 100);
  });
});

describe('subscribe', () => {
  test('the listener gets the state after a change', () => {
    reset();
    let lastState = null;
    const unsubscribe = subscribe((state) => {
      lastState = state;
    });
    zoomTo(2);
    unsubscribe();
    assert.deepEqual(lastState, { scale: 2, panX: -200, panY: -200 });
  });

  test('no change does not call the listener', () => {
    reset();
    let callCount = 0;
    const unsubscribe = subscribe(() => {
      callCount = callCount + 1;
    });
    zoomTo(1);
    panBy(5, 5);
    resetZoom();
    unsubscribe();
    assert.equal(callCount, 0);
  });

  test('the function from subscribe stops the calls', () => {
    reset();
    let callCount = 0;
    const unsubscribe = subscribe(() => {
      callCount = callCount + 1;
    });
    unsubscribe();
    zoomTo(2);
    assert.equal(callCount, 0);
  });
});
