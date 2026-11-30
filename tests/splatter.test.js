import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startSplatter, fastAtan2, MAX_BLOBS } from '../src/background/splatter.js';

// Node has no DOM. These stand-ins let the test call each animation frame.
let frameCallback = null;
let renderCount = 0;

function fakeCanvas() {
  return {
    width: 0,
    height: 0,
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect() {
      return { left: 0, top: 0 };
    },
    getContext() {
      return {
        createImageData(width, height) {
          return { data: new Uint8ClampedArray(width * height * 4) };
        },
        putImageData() {
          renderCount = renderCount + 1;
        },
      };
    },
  };
}

beforeEach(() => {
  frameCallback = null;
  renderCount = 0;
  globalThis.window = {
    innerWidth: 320,
    innerHeight: 240,
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.requestAnimationFrame = (callback) => {
    frameCallback = callback;
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};
});

afterEach(() => {
  delete globalThis.window;
  delete globalThis.requestAnimationFrame;
  delete globalThis.cancelAnimationFrame;
});

// Calls the animation frames from 0ms to totalMs, one frame each frameMs
function runFrames(frameMs, totalMs) {
  let time = 0;
  while (time < totalMs) {
    time = time + frameMs;
    frameCallback(time);
  }
}

describe('fastAtan2', () => {
  test('is near Math.atan2 in all directions', () => {
    for (let k = 0; k < 360; k++) {
      const angle = (k / 360) * Math.PI * 2;
      const x = Math.cos(angle) * 7;
      const y = Math.sin(angle) * 7;
      const difference = Math.abs(fastAtan2(y, x) - Math.atan2(y, x));
      // At PI and -PI, the two angles are the same direction
      const wrappedDifference = Math.min(difference, Math.PI * 2 - difference);
      assert.ok(wrappedDifference < 0.005, `angle ${k}: difference ${wrappedDifference}`);
    }
  });

  test('returns 0 at the center', () => {
    assert.equal(fastAtan2(0, 0), 0);
  });
});

describe('startSplatter', () => {
  test('a splat fades in the same time at 10 fps and at 60 fps', () => {
    const lives = [];
    for (const frameMs of [100, 1000 / 60]) {
      const splatter = startSplatter(fakeCanvas(), {
        splatIntervalSeconds: 1e9,
        clickToSplat: false,
        maxFps: 1000,
      });
      splatter.clear();
      const splat = splatter.addSplatAt(10, 10);
      splat.growth = 1;
      splat.fadeRate = 0.002;
      // The first frame has no frame before it, so it does not count time
      frameCallback(0);
      runFrames(frameMs, 2000);
      lives.push(splat.life);
      splatter.stop();
    }
    // 2 seconds at 60 fps is 120 steps of 0.002
    assert.ok(Math.abs(lives[0] - lives[1]) < 0.01, `lives ${lives}`);
    assert.ok(Math.abs(lives[1] - (1 - 120 * 0.002)) < 0.01, `life ${lives[1]}`);
  });

  test('automatic splats stop at MAX_BLOBS', () => {
    const splatter = startSplatter(fakeCanvas(), {
      splatIntervalSeconds: 0.01,
      fadeSpeed: 0,
      clickToSplat: false,
      maxFps: 1000,
    });
    runFrames(1000 / 60, 5000);
    assert.equal(splatter.getSplatCount(), MAX_BLOBS);
    splatter.stop();
  });

  test('draws at most maxFps frames each second', () => {
    const splatter = startSplatter(fakeCanvas(), { clickToSplat: false, maxFps: 30 });
    runFrames(1000 / 60, 1000);
    // The small canvas renders fast, so the CPU limit does not lower the frame rate
    assert.ok(renderCount >= 29 && renderCount <= 31, `renders ${renderCount}`);
    splatter.stop();
  });
});
