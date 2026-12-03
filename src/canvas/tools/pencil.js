/**
 * The pencil tool. It paints the central color on each cell of a stroke.
 * One stroke blends each cell one time only, so a second pass of the same stroke
 * on a cell does not make the cell more opaque.
 * @module canvas/tools/pencil
 */
import {
  gridWidth, gridHeight, isInGrid, copyGrid, setCellColors,
} from '../main.js';
import { strokeCells } from '../stroke.js';
import { color } from '../../color/main.js';
import { strokeSize, strokeShape, blend } from './main.js';

// Alpha blending of two colors in hex format

const CHANNEL_MAX = 255;

function readChannels(hex) {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  const alpha = parseInt(hex.slice(7, 9), 16) / CHANNEL_MAX;
  return { red, green, blue, alpha };
}

// changes a channel value to a two-digit hex string with rounding and clamping for weird values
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

//blend top color on top of bottom color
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

// null when no stroke is active.
// The pencil blends with these colors, not with the colors that the stroke painted.
let strokeStartGrid = null;

// 'row,column' keys
let paintedCells = new Set();

function startStroke() {
  strokeStartGrid = copyGrid();
  paintedCells = new Set();
}

// The size is different when the grid size changed during the stroke.
function isStrokeCurrent() {
  if (strokeStartGrid === null) return false;
  if (strokeStartGrid.length !== gridHeight) return false;
  if (strokeStartGrid[0].length !== gridWidth) return false;
  return true;
}

function paintCells(cells) {
  const coloredCells = [];
  for (const cell of cells) {
    if (isInGrid(cell.row, cell.column) == false) continue;

    const cellKey = `${cell.row},${cell.column}`;
    if (paintedCells.has(cellKey)) continue;
    paintedCells.add(cellKey);

    let newColor = color;
    if (blend) {
      const startColor = strokeStartGrid[cell.row][cell.column];
      newColor = blendColors(color, startColor);
    }
    coloredCells.push({ row: cell.row, column: cell.column, color: newColor });
  }
  setCellColors(coloredCells);
}

export function onDown(cell) {
  startStroke();
  const cells = strokeCells(cell.row, cell.column, cell.row, cell.column, strokeSize, strokeShape);
  paintCells(cells);
}

export function onMove(fromCell, toCell) {

  // A move with no pointer down before it, or after a change of the grid size
  if (isStrokeCurrent() == false) {
    startStroke();
  }

  const cells = strokeCells(
    fromCell.row, fromCell.column, toCell.row, toCell.column, strokeSize, strokeShape,
  );
  paintCells(cells);
}

export function onUp() {
  strokeStartGrid = null;
  paintedCells = new Set();
}
