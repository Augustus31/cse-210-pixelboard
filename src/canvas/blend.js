/**
 * Alpha blending. All colors are '#rrggbbaa' in lower case.
 * @module canvas/blend
 */

const CHANNEL_MAX = 255;

// red, green, and blue are 0 to 255. alpha is 0 to 1.
function readChannels(hex) {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  const alpha = parseInt(hex.slice(7, 9), 16) / CHANNEL_MAX;
  return { red, green, blue, alpha };
}

// The value is rounded and kept in 0 to 255. Returns two digits, for example '0a'.
function channelToHex(value) {
  let whole = Math.round(value);
  if (whole < 0) {
    whole = 0;
  }
  if (whole > CHANNEL_MAX) {
    whole = CHANNEL_MAX;
  }
  return whole.toString(16).padStart(2, '0');
}

// The "source over" formula: topColor is the paint, bottomColor is the color in the cell.
export function blendColors(topColor, bottomColor) {
  const top = readChannels(topColor);
  const bottom = readChannels(bottomColor);

  // No calculation is necessary for these two cases, and the result has no rounding error
  if (top.alpha === 1) return topColor;
  if (top.alpha === 0) return bottomColor;

  // The part of the bottom color that shows through the top color
  const bottomPart = bottom.alpha * (1 - top.alpha);
  const alpha = top.alpha + bottomPart;

  const red = (top.red * top.alpha + bottom.red * bottomPart) / alpha;
  const green = (top.green * top.alpha + bottom.green * bottomPart) / alpha;
  const blue = (top.blue * top.alpha + bottom.blue * bottomPart) / alpha;

  return '#' + channelToHex(red) + channelToHex(green) + channelToHex(blue)
    + channelToHex(alpha * CHANNEL_MAX);
}
