/**
 * Alpha blending: puts one color with alpha on top of a second color with alpha.
 * The function here only calculates a color. It does not change the grid or the DOM.
 * @module canvas/blend
 */

// The largest value of one color channel
const CHANNEL_MAX = 255;

/**
 * Reads the four channels of a '#rrggbbaa' color.
 * @param {string} hex - The color, '#rrggbbaa'
 * @returns {{red: number, green: number, blue: number, alpha: number}}
 *   The red, green, and blue channels from 0 to 255, and the alpha from 0 to 1
 */
function readChannels(hex) {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  const alpha = parseInt(hex.slice(7, 9), 16) / CHANNEL_MAX;
  return { red, green, blue, alpha };
}

/**
 * Changes one channel from 0 to 255 to two hex digits in lower case.
 * @param {number} value - The channel value. It is rounded and kept in 0 to 255.
 * @returns {string} The two hex digits, for example '0a'
 */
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

/**
 * Puts the top color on the bottom color (the "source over" formula).
 * An opaque top color gives the top color. A fully transparent top color gives the bottom color.
 * @param {string} topColor - The color to paint, '#rrggbbaa' in lower case
 * @param {string} bottomColor - The color that is in the cell, '#rrggbbaa' in lower case
 * @returns {string} The color of the cell after the paint, '#rrggbbaa' in lower case
 */
export function blendColors(topColor, bottomColor) {
  const top = readChannels(topColor);
  const bottom = readChannels(bottomColor);

  // No calculation is necessary for these two cases, and the result has no rounding error
  if (top.alpha === 1) return topColor;
  if (top.alpha === 0) return bottomColor;

  // the part of the bottom color that shows through the top color
  const bottomPart = bottom.alpha * (1 - top.alpha);
  const alpha = top.alpha + bottomPart;

  const red = (top.red * top.alpha + bottom.red * bottomPart) / alpha;
  const green = (top.green * top.alpha + bottom.green * bottomPart) / alpha;
  const blue = (top.blue * top.alpha + bottom.blue * bottomPart) / alpha;

  return '#' + channelToHex(red) + channelToHex(green) + channelToHex(blue)
    + channelToHex(alpha * CHANNEL_MAX);
}
