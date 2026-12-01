/**
 * Save and Save PNG for the drawing.
 * @module canvas/save
 */
import { grid, gridWidth, gridHeight, EMPTY_CELL } from './main.js';

// The file name when the drawing name has no letters or numbers
export const DEFAULT_FILE_NAME = 'pixelboard';

let saveHandler = null;

/**
 * Connects the Save button's existing entry point to the drawing store.
 * @param {Function|null} handler - Saves or updates the current drawing.
 * @returns {void}
 */
export function setSaveHandler(handler) {
  saveHandler = handler;
}

/**
 * Saves the current drawing through the connected PDS storage controller.
 * @param {{title: string}} drawing - The editor's current drawing name.
 * @returns {Promise<boolean>} Whether the drawing was saved successfully.
 */
export async function save(drawing) {
  if (!saveHandler) throw new Error('PDS storage is not ready. Please try again.');
  return saveHandler(drawing);
}

/**
 * Makes a file name from the drawing name, for example 'My cat / v2' gives 'My-cat-v2.png'.
 * Other characters than letters, numbers, "-" and "_" become "-".
 * @param {string} title - The drawing name
 * @param {string} extension - Without the dot, for example 'png'
 * @returns {string}
 */
export function fileNameFromTitle(title, extension) {
  let name = title.trim();
  name = name.replace(/[^A-Za-z0-9_-]+/g, '-');
  name = name.replace(/^-+|-+$/g, '');
  if (name === '') {
    name = DEFAULT_FILE_NAME;
  }
  return `${name}.${extension}`;
}

/**
 * Makes an image of the drawing in a new <canvas>. Each cell is a sharp square of
 * `cellSize` pixels, and empty cells are transparent.
 * @param {number} cellSize - In pixels. The cell size on screen gives the canvas size.
 * @returns {HTMLCanvasElement}
 */
export function makeImage(cellSize) {
  const image = document.createElement('canvas');
  image.width = gridWidth * cellSize;
  image.height = gridHeight * cellSize;
  const context = image.getContext('2d');

  for (let row = 0; row < gridHeight; row++) {
    for (let column = 0; column < gridWidth; column++) {
      const cellColor = grid[row][column];
      if (cellColor === EMPTY_CELL) continue;
      context.fillStyle = cellColor;
      context.fillRect(column * cellSize, row * cellSize, cellSize, cellSize);
    }
  }

  return image;
}

/**
 * Starts the download of a file.
 * @param {Blob} blob
 * @param {string} fileName
 */
function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();

  // Some browsers start the download after the click, so keep the URL a short time
  function revokeUrl() {
    URL.revokeObjectURL(url);
  }
  setTimeout(revokeUrl, 1000);
}

/**
 * Downloads the drawing as a PNG file named after the drawing.
 * @param {Object} options
 * @param {string} options.title - The drawing name
 * @param {number} options.cellSize - In pixels
 * @param {(message: string) => void} [options.onError] - Called when the PNG cannot be made
 */
export function savePng({ title, cellSize, onError = null }) {
  const image = makeImage(cellSize);
  const fileName = fileNameFromTitle(title, 'png');

  function onBlob(blob) {
    if (blob === null) {
      if (onError !== null) {
        onError('The PNG file could not be made.');
      }
      return;
    }
    downloadBlob(blob, fileName);
  }
  image.toBlob(onBlob, 'image/png');
}
