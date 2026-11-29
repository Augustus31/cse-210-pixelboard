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
const MAX_BLOBS = 30;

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

  let paletteRgb = [];
  let backgroundRgb = [0, 0, 0];

  let gridWidth = 0;
  let gridHeight = 0;
  let imageData = null;

  let blobs = [];
  let lastSplatTime = 0;
  let nextSplatDelay = 0;
  let animationId = null;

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

  function updateBlobs(time) {
    // Automatic splats.
    if (time - lastSplatTime > nextSplatDelay) {
      addRandomSplat();
      lastSplatTime = time;
      chooseNextSplatDelay();
    }

    const survivors = [];

    for (let i = 0; i < blobs.length; i++) {
      const blob = blobs[i];

      blob.x = blob.x + blob.vx;
      blob.y = blob.y + blob.vy;

      if (blob.growth < 1) {
        blob.growth = blob.growth + 0.06;
        if (blob.growth > 1) {
          blob.growth = 1;
        }
      } else {
        // Fade only after the splat has fully landed.
        blob.life = blob.life - blob.fadeRate * fadeSpeed;
      }

      if (blob.life > 0) {
        survivors.push(blob);
      }
    }

    blobs = survivors;

    // Safety limit: remove the oldest splats if there are too many.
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

  function render(time) {
    const data = imageData.data;
    const colorCount = paletteRgb.length;
    const weights = new Float32Array(colorCount);
    const t = time * 0.001;

    // Values that are the same for every pixel of a blob. We calculate them
    // one time per frame, not one time per pixel.
    const frameValues = [];
    for (let i = 0; i < blobs.length; i++) {
      const blob = blobs[i];
      const growth = easeOutBack(blob.growth);

      // The core shrinks as life goes down. The square root keeps the splat
      // near full size for most of its life, then it shrinks faster at the end.
      const coreScale = growth * Math.sqrt(blob.life);

      // Droplets fade faster than the core, so the small spots go away first.
      const dropletScale = growth * blob.life;

      frameValues.push({
        growth: growth,
        coreScale: coreScale,
        dropletScale: dropletScale,
      });
    }

    for (let py = 0; py < gridHeight; py++) {
      for (let px = 0; px < gridWidth; px++) {
        // Reset the weight for each color.
        for (let c = 0; c < colorCount; c++) {
          weights[c] = 0;
        }

        let totalField = 0;

        for (let i = 0; i < blobs.length; i++) {
          const blob = blobs[i];
          const values = frameValues[i];

          // Core blob, with a radius that changes with the angle (edge noise).
          const dx = px - blob.x;
          const dy = py - blob.y;
          const distanceSquared = dx * dx + dy * dy + 0.0001;
          const angle = Math.atan2(dy, dx);
          const moving = t * blob.wobbleSpeed;
          const angleA = angle * blob.wobbleFrequencyA + blob.wobblePhaseA + moving;
          const angleB = angle * blob.wobbleFrequencyB + blob.wobblePhaseB - moving * 1.7;
          const waveA = blob.wobbleAmountA * Math.sin(angleA);
          const waveB = blob.wobbleAmountB * Math.sin(angleB);
          const wobble = 1 + (waveA + waveB) * edgeNoise;
          const coreRadius = blob.radius * wobble * values.coreScale;
          let field = (coreRadius * coreRadius) / distanceSquared;

          // Droplets add field in the same color as their core.
          for (let d = 0; d < blob.droplets.length; d++) {
            const droplet = blob.droplets[d];
            const dropletX = blob.x + droplet.offsetX * values.growth;
            const dropletY = blob.y + droplet.offsetY * values.growth;
            const ddx = px - dropletX;
            const ddy = py - dropletY;
            const dropletDistanceSquared = ddx * ddx + ddy * ddy + 0.0001;
            const dropletRadius = droplet.radius * values.dropletScale;
            field = field + (dropletRadius * dropletRadius) / dropletDistanceSquared;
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
    updateBlobs(time);
    render(time);
    animationId = requestAnimationFrame(frame);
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
    stop: stop,
  };
}
