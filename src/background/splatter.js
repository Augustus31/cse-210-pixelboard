/**
 * Animated pixel paint splatter, drawn on a <canvas>.
 * @module background/splatter
 */

export const PALETTES = {
  pastel: {
    background: '#f7f3ea',
    colors: ['#ffb4a2', '#a8e6cf', '#c3b1e1', '#ffe39f', '#9fd3ff', '#f6a6c9'],
  },
  neon: {
    background: '#1a1a2e',
    colors: ['#ff3fa4', '#3fe0ff', '#b6ff3f', '#7a3fff', '#ffb13f'],
  },
  primary: {
    background: '#f2efe6',
    colors: ['#e63946', '#ffd23f', '#1d4ed8', '#111111'],
  },
};

// 4x4 Bayer matrix, values 0..15. We divide by 16 to get thresholds 0..1.
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const INITIAL_SPLAT_COUNT = 4;

// The most splats on the screen. The render time goes up with each splat.
// At the limit, no new automatic splat is added until an old splat fades.
export const MAX_BLOBS = 10;

// The speeds below (growth, fade, movement) are steps for one frame at 60 fps.
// Each update multiplies them by the real time since the last update, so a splat
// lives the same number of seconds at all frame rates.
const REFERENCE_FRAME_MS = 1000 / 60;

// The most part of the main thread time that the background can use. On a slow computer,
// a render takes longer, so the background draws fewer frames each second.
const MAX_CPU_SHARE = 0.25;

// After a long pause (for example, a hidden tab), do not jump more than this.
const MAX_UPDATE_MS = 100;

// The number of steps in the wobble table of each splat. The table holds the edge
// wobble for each angle, so a pixel does not calculate Math.sin.
const WOBBLE_TABLE_SIZE = 1024;

// A droplet adds field (r * r / distance squared) to all pixels. Near the droplets,
// each droplet is calculated. Farther than this many droplet radii from all droplets,
// all droplets of a splat are calculated as one point at the splat center.
const DROPLET_REACH = 12;

/**
 * Converts '#rrggbb' to [r, g, b].
 * @param {string} hex
 * @returns {number[]}
 */
export function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return [r, g, b];
}

/**
 * A fast Math.atan2. The error is less than 0.005 radians.
 * @param {number} y
 * @param {number} x
 * @returns {number} From -PI to PI
 */
export function fastAtan2(y, x) {
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  if (absX === 0 && absY === 0) {
    return 0;
  }

  // The angle from 0 to PI/4, then from PI/4 to PI/2
  let ratio;
  if (absX >= absY) {
    ratio = absY / absX;
  } else {
    ratio = absX / absY;
  }
  const ratioSquared = ratio * ratio;
  let angle = ((-0.0464964749 * ratioSquared + 0.15931422) * ratioSquared - 0.327622764)
    * ratioSquared * ratio + ratio;
  if (absY > absX) {
    angle = Math.PI / 2 - angle;
  }

  // Move the angle to the correct quarter
  if (x < 0) {
    angle = Math.PI - angle;
  }
  if (y < 0) {
    angle = -angle;
  }
  return angle;
}

/**
 * Small overshoot, so new splats "pop" when they land.
 * @param {number} x - From 0 to 1
 * @returns {number}
 */
export function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const shifted = x - 1;
  return 1 + c3 * shifted * shifted * shifted + c1 * shifted * shifted;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Starts the splatter animation on a canvas. The canvas fills the window.
 * @param {HTMLCanvasElement} canvas
 * @param {Object} [options]
 * @param {string} [options.palette='pastel'] - A key of PALETTES
 * @param {number} [options.pixelSize=6] - Screen pixels for each paint pixel
 * @param {number} [options.splatIntervalSeconds=1.5] - Mean time between automatic splats
 * @param {number} [options.fadeSpeed=1]
 * @param {number} [options.edgeNoise=1]
 * @param {boolean} [options.dither=true]
 * @param {boolean} [options.clickToSplat=true] - Add a splat where the user clicks
 * @param {number} [options.maxFps=30] - The most frames each second. The splats move
 *   slowly, so 30 fps looks the same as 60 fps, for half of the work.
 * @returns {Object} Functions to change the settings and to stop the animation
 */
export function startSplatter(canvas, options = {}) {
  const ctx = canvas.getContext('2d');

  let paletteName = 'pastel';
  if (options.palette !== undefined) {
    paletteName = options.palette;
  }
  let pixelSize = 6;
  if (options.pixelSize !== undefined) {
    pixelSize = options.pixelSize;
  }
  let splatIntervalSeconds = 1.5;
  if (options.splatIntervalSeconds !== undefined) {
    splatIntervalSeconds = options.splatIntervalSeconds;
  }
  let fadeSpeed = 1;
  if (options.fadeSpeed !== undefined) {
    fadeSpeed = options.fadeSpeed;
  }
  let edgeNoise = 1;
  if (options.edgeNoise !== undefined) {
    edgeNoise = options.edgeNoise;
  }
  let useDither = true;
  if (options.dither !== undefined) {
    useDither = options.dither;
  }
  let clickToSplat = true;
  if (options.clickToSplat !== undefined) {
    clickToSplat = options.clickToSplat;
  }
  let maxFps = 30;
  if (options.maxFps !== undefined) {
    maxFps = options.maxFps;
  }

  let paletteRgb = [];
  let backgroundRgb = [0, 0, 0];

  let gridWidth = 0;
  let gridHeight = 0;
  let imageData = null;

  let blobs = [];
  let lastSplatTime = 0;
  let nextSplatDelay = 0;
  let animationId = null;
  // The time of the last update and render. null before the first frame.
  let lastFrameTime = null;
  // The mean time of one render, in ms. Each new render changes it a little.
  let meanRenderMs = 0;

  function loadPalette(name) {
    paletteName = name;
    const palette = PALETTES[name];
    paletteRgb = [];
    for (let i = 0; i < palette.colors.length; i++) {
      paletteRgb.push(hexToRgb(palette.colors[i]));
    }
    backgroundRgb = hexToRgb(palette.background);

    // Keep every blob color index inside the new palette.
    for (let i = 0; i < blobs.length; i++) {
      blobs[i].colorIndex = blobs[i].colorIndex % paletteRgb.length;
    }
  }

  function resizeGrid() {
    gridWidth = Math.ceil(window.innerWidth / pixelSize);
    gridHeight = Math.ceil(window.innerHeight / pixelSize);
    canvas.width = gridWidth;
    canvas.height = gridHeight;
    imageData = ctx.createImageData(gridWidth, gridHeight);
  }

  // The delay to the next automatic splat changes each time,
  // so the splats do not land at a fixed rhythm.
  function chooseNextSplatDelay() {
    const baseMs = splatIntervalSeconds * 1000;
    nextSplatDelay = baseMs * randomBetween(0.5, 1.5);
  }

  // A splat is one core blob plus satellite droplets.
  // Droplets keep an offset from the core, so they move with it.
  function createSplat(x, y, colorIndex) {
    const minSide = Math.min(gridWidth, gridHeight);
    const radius = randomBetween(minSide * 0.08, minSide * 0.2);

    const droplets = [];
    const dropletCount = Math.floor(randomBetween(8, 20));
    for (let i = 0; i < dropletCount; i++) {
      const angle = randomBetween(0, Math.PI * 2);
      const distance = radius * randomBetween(1.1, 2.4);
      // Far droplets are smaller.
      const sizeFactor = 1 - (distance / (radius * 2.6));
      const dropletRadius = radius * randomBetween(0.06, 0.2) * sizeFactor;
      droplets.push({
        offsetX: Math.cos(angle) * distance,
        offsetY: Math.sin(angle) * distance,
        radius: Math.max(dropletRadius, 0.6),
      });
    }

    // Streaks: a line of small droplets that goes out from the core.
    const streakCount = Math.floor(randomBetween(1, 4));
    for (let s = 0; s < streakCount; s++) {
      const angle = randomBetween(0, Math.PI * 2);
      const steps = Math.floor(randomBetween(3, 7));
      for (let step = 0; step < steps; step++) {
        const distance = radius * (0.9 + step * 0.3);
        const dropletRadius = radius * 0.18 * (1 - step / steps);
        droplets.push({
          offsetX: Math.cos(angle) * distance,
          offsetY: Math.sin(angle) * distance,
          radius: Math.max(dropletRadius, 0.6),
        });
      }
    }

    return {
      x: x,
      y: y,
      vx: randomBetween(-0.05, 0.05),
      vy: randomBetween(-0.05, 0.05),
      radius: radius,
      colorIndex: colorIndex,
      droplets: droplets,

      // Edge noise: two sine waves around the edge, at different frequencies.
      // The second wave adds small bumps on top of the large ones.
      wobbleFrequencyA: Math.floor(randomBetween(3, 6)),
      wobbleFrequencyB: Math.floor(randomBetween(7, 12)),
      wobblePhaseA: randomBetween(0, Math.PI * 2),
      wobblePhaseB: randomBetween(0, Math.PI * 2),
      wobbleAmountA: randomBetween(0.12, 0.22),
      wobbleAmountB: randomBetween(0.04, 0.09),
      wobbleSpeed: randomBetween(0.3, 0.9),

      // New splats start small and grow, so a splat looks like an impact.
      growth: 0,

      // life goes from 1 (fresh) to 0 (gone). Each splat fades at its own rate.
      life: 1,
      fadeRate: randomBetween(0.0007, 0.0035),
    };
  }

  function addSplatAt(x, y) {
    const colorIndex = Math.floor(Math.random() * paletteRgb.length);
    const splat = createSplat(x, y, colorIndex);
    blobs.push(splat);
    return splat;
  }

  function addRandomSplat() {
    const x = randomBetween(0, gridWidth);
    const y = randomBetween(0, gridHeight);
    return addSplatAt(x, y);
  }

  function createInitialSplats() {
    blobs = [];
    for (let i = 0; i < INITIAL_SPLAT_COUNT; i++) {
      const splat = addRandomSplat();
      splat.growth = 1;
      // Start them at different ages, so they do not all fade together.
      splat.life = randomBetween(0.4, 1);
    }
  }

  /**
   * @param {number} time - The time now, in ms
   * @param {number} elapsedMs - The time since the last update, in ms
   */
  function updateBlobs(time, elapsedMs) {
    // Automatic splats. At the limit, skip this splat and wait for the next one.
    if (time - lastSplatTime > nextSplatDelay) {
      if (blobs.length < MAX_BLOBS) {
        addRandomSplat();
      }
      lastSplatTime = time;
      chooseNextSplatDelay();
    }

    let usedMs = elapsedMs;
    if (usedMs > MAX_UPDATE_MS) {
      usedMs = MAX_UPDATE_MS;
    }
    const steps = usedMs / REFERENCE_FRAME_MS;

    const survivors = [];

    for (let i = 0; i < blobs.length; i++) {
      const blob = blobs[i];

      blob.x = blob.x + blob.vx * steps;
      blob.y = blob.y + blob.vy * steps;

      if (blob.growth < 1) {
        blob.growth = blob.growth + 0.06 * steps;
        if (blob.growth > 1) {
          blob.growth = 1;
        }
      } else {
        // Fade only after the splat has fully landed.
        blob.life = blob.life - blob.fadeRate * fadeSpeed * steps;
      }

      if (blob.life > 0) {
        survivors.push(blob);
      }
    }

    blobs = survivors;

    // Clicks can add splats past the limit. Remove the oldest splats.
    while (blobs.length > MAX_BLOBS) {
      blobs.shift();
    }
  }

  // Pick the final color for one pixel.
  function choosePixelColor(px, py, weights, totalField) {
    const threshold = 1.0;
    const edgeStart = 0.75;
    const bayerValue = (BAYER_4X4[py % 4][px % 4] + 0.5) / 16;

    // Outside all paint.
    if (totalField < edgeStart) {
      return backgroundRgb;
    }

    // Find the strongest and second strongest colors.
    let firstIndex = 0;
    let secondIndex = -1;
    for (let c = 1; c < weights.length; c++) {
      if (weights[c] > weights[firstIndex]) {
        secondIndex = firstIndex;
        firstIndex = c;
      } else if (secondIndex === -1 || weights[c] > weights[secondIndex]) {
        secondIndex = c;
      }
    }

    let paintColor = paletteRgb[firstIndex];

    // Where two colors meet, mix them with ordered dithering.
    if (secondIndex !== -1 && weights[secondIndex] > 0) {
      const firstWeight = weights[firstIndex];
      const secondWeight = weights[secondIndex];
      // ratio is 0 when the second color is weak, and 0.5 when both are equal.
      const ratio = secondWeight / (firstWeight + secondWeight);
      if (useDither) {
        // Ignore weak second colors (ratio below 0.15), so blob centers stay clean.
        // Then stretch the rest, so the mixed band at the border is easy to see.
        const mixAmount = (ratio - 0.15) * 2.5;
        if (mixAmount > bayerValue) {
          paintColor = paletteRgb[secondIndex];
        }
      }
    }

    // Soft edge: between edgeStart and threshold, dither paint with background.
    if (totalField < threshold) {
      if (!useDither) {
        return backgroundRgb;
      }
      const edgeAmount = (totalField - edgeStart) / (threshold - edgeStart);
      if (edgeAmount > bayerValue) {
        return paintColor;
      }
      return backgroundRgb;
    }

    return paintColor;
  }

  // Values that are the same for every pixel of a blob. They are calculated one time
  // for each frame, not one time for each pixel.
  function prepareBlob(blob, t) {
    const growth = easeOutBack(blob.growth);

    // The core shrinks as life goes down. The square root keeps the splat
    // near full size for most of its life, then it shrinks faster at the end.
    const coreScale = growth * Math.sqrt(blob.life);

    // Droplets fade faster than the core, so the small spots go away first.
    const dropletScale = growth * blob.life;

    // The core radius for each angle, with the edge noise
    const coreRadiusSquared = new Float32Array(WOBBLE_TABLE_SIZE);
    const moving = t * blob.wobbleSpeed;
    for (let k = 0; k < WOBBLE_TABLE_SIZE; k++) {
      const angle = (k / WOBBLE_TABLE_SIZE) * Math.PI * 2 - Math.PI;
      const angleA = angle * blob.wobbleFrequencyA + blob.wobblePhaseA + moving;
      const angleB = angle * blob.wobbleFrequencyB + blob.wobblePhaseB - moving * 1.7;
      const waveA = blob.wobbleAmountA * Math.sin(angleA);
      const waveB = blob.wobbleAmountB * Math.sin(angleB);
      const wobble = 1 + (waveA + waveB) * edgeNoise;
      const coreRadius = blob.radius * wobble * coreScale;
      coreRadiusSquared[k] = coreRadius * coreRadius;
    }

    // The droplet positions and sizes, and one box around all of them and their reach
    const dropletCount = blob.droplets.length;
    const dropletX = new Float32Array(dropletCount);
    const dropletY = new Float32Array(dropletCount);
    const dropletRadiusSquared = new Float32Array(dropletCount);
    let dropletRadiusSquaredSum = 0;
    let boxLeft = Infinity;
    let boxRight = -Infinity;
    let boxTop = Infinity;
    let boxBottom = -Infinity;
    for (let d = 0; d < dropletCount; d++) {
      const droplet = blob.droplets[d];
      const x = blob.x + droplet.offsetX * growth;
      const y = blob.y + droplet.offsetY * growth;
      const radius = droplet.radius * dropletScale;
      const reach = radius * DROPLET_REACH;
      dropletX[d] = x;
      dropletY[d] = y;
      dropletRadiusSquared[d] = radius * radius;
      dropletRadiusSquaredSum = dropletRadiusSquaredSum + radius * radius;
      boxLeft = Math.min(boxLeft, x - reach);
      boxRight = Math.max(boxRight, x + reach);
      boxTop = Math.min(boxTop, y - reach);
      boxBottom = Math.max(boxBottom, y + reach);
    }

    return {
      x: blob.x,
      y: blob.y,
      colorIndex: blob.colorIndex,
      coreRadiusSquared: coreRadiusSquared,
      dropletCount: dropletCount,
      dropletX: dropletX,
      dropletY: dropletY,
      dropletRadiusSquared: dropletRadiusSquared,
      dropletRadiusSquaredSum: dropletRadiusSquaredSum,
      boxLeft: boxLeft,
      boxRight: boxRight,
      boxTop: boxTop,
      boxBottom: boxBottom,
    };
  }

  function render(time) {
    const data = imageData.data;
    const colorCount = paletteRgb.length;
    const weights = new Float32Array(colorCount);
    const t = time * 0.001;
    const tableScale = WOBBLE_TABLE_SIZE / (Math.PI * 2);

    const prepared = [];
    for (let i = 0; i < blobs.length; i++) {
      prepared.push(prepareBlob(blobs[i], t));
    }

    for (let py = 0; py < gridHeight; py++) {
      for (let px = 0; px < gridWidth; px++) {
        // Reset the weight for each color.
        for (let c = 0; c < colorCount; c++) {
          weights[c] = 0;
        }

        let totalField = 0;

        for (let i = 0; i < prepared.length; i++) {
          const blob = prepared[i];

          // Core blob, with a radius that changes with the angle (edge noise).
          const dx = px - blob.x;
          const dy = py - blob.y;
          const distanceSquared = dx * dx + dy * dy + 0.0001;
          let tableIndex = Math.floor((fastAtan2(dy, dx) + Math.PI) * tableScale);
          if (tableIndex >= WOBBLE_TABLE_SIZE) {
            tableIndex = WOBBLE_TABLE_SIZE - 1;
          }
          let field = blob.coreRadiusSquared[tableIndex] / distanceSquared;

          // Droplets add field in the same color as their core.
          // Outside the box, the droplets are far, so they are one point at the center.
          const isInBox = px >= blob.boxLeft && px <= blob.boxRight
            && py >= blob.boxTop && py <= blob.boxBottom;
          if (isInBox) {
            for (let d = 0; d < blob.dropletCount; d++) {
              const ddx = px - blob.dropletX[d];
              const ddy = py - blob.dropletY[d];
              const dropletDistanceSquared = ddx * ddx + ddy * ddy + 0.0001;
              field = field + blob.dropletRadiusSquared[d] / dropletDistanceSquared;
            }
          } else {
            field = field + blob.dropletRadiusSquaredSum / distanceSquared;
          }

          weights[blob.colorIndex] = weights[blob.colorIndex] + field;
          totalField = totalField + field;
        }

        const color = choosePixelColor(px, py, weights, totalField);

        const index = (py * gridWidth + px) * 4;
        data[index] = color[0];
        data[index + 1] = color[1];
        data[index + 2] = color[2];
        data[index + 3] = 255;
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }

  function frame(time) {
    animationId = requestAnimationFrame(frame);

    // The time between renders: the time for maxFps, or more when renders are slow.
    let minIntervalMs = 1000 / maxFps;
    const cpuIntervalMs = meanRenderMs / MAX_CPU_SHARE;
    if (cpuIntervalMs > minIntervalMs) {
      minIntervalMs = cpuIntervalMs;
    }

    // Skip this frame when it comes too soon after the last one.
    // The 1ms margin keeps 30 fps on a 60 Hz screen, where frames come every 16.7ms.
    let elapsedMs = 0;
    if (lastFrameTime !== null) {
      elapsedMs = time - lastFrameTime;
      if (elapsedMs < minIntervalMs - 1) {
        return;
      }
    }
    lastFrameTime = time;

    updateBlobs(time, elapsedMs);

    const renderStart = performance.now();
    render(time);
    const renderMs = performance.now() - renderStart;
    if (meanRenderMs === 0) {
      meanRenderMs = renderMs;
    } else {
      meanRenderMs = meanRenderMs * 0.9 + renderMs * 0.1;
    }
  }

  function handleClick(event) {
    if (!clickToSplat) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / pixelSize;
    const y = (event.clientY - rect.top) / pixelSize;
    addSplatAt(x, y);
  }

  function handleResize() {
    resizeGrid();
  }

  function setPixelSize(newPixelSize) {
    const oldPixelSize = pixelSize;
    pixelSize = newPixelSize;
    // Scale blob positions and sizes so the picture keeps the same layout.
    const scale = oldPixelSize / pixelSize;
    for (let i = 0; i < blobs.length; i++) {
      const blob = blobs[i];
      blob.x = blob.x * scale;
      blob.y = blob.y * scale;
      blob.radius = blob.radius * scale;
      for (let d = 0; d < blob.droplets.length; d++) {
        const droplet = blob.droplets[d];
        droplet.offsetX = droplet.offsetX * scale;
        droplet.offsetY = droplet.offsetY * scale;
        droplet.radius = droplet.radius * scale;
      }
    }
    resizeGrid();
  }

  function setSplatInterval(seconds) {
    splatIntervalSeconds = seconds;
    chooseNextSplatDelay();
  }

  function setFadeSpeed(value) {
    fadeSpeed = value;
  }

  function setEdgeNoise(value) {
    edgeNoise = value;
  }

  function setDither(value) {
    useDither = value;
  }

  function clear() {
    blobs = [];
  }

  function getSplatCount() {
    return blobs.length;
  }

  function stop() {
    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    canvas.removeEventListener('click', handleClick);
    window.removeEventListener('resize', handleResize);
  }

  canvas.addEventListener('click', handleClick);
  window.addEventListener('resize', handleResize);

  loadPalette(paletteName);
  resizeGrid();
  createInitialSplats();
  chooseNextSplatDelay();
  animationId = requestAnimationFrame(frame);

  return {
    setPalette: loadPalette,
    setPixelSize: setPixelSize,
    setSplatInterval: setSplatInterval,
    setFadeSpeed: setFadeSpeed,
    setEdgeNoise: setEdgeNoise,
    setDither: setDither,
    addSplatAt: addSplatAt,
    clear: clear,
    getSplatCount: getSplatCount,
    stop: stop,
  };
}
