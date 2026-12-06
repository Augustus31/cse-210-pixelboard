import { BOARD_COLLECTION } from './oauthAgent.js';
import { validateTitle } from '../../../lexicons/board-convert.js';

/**
 * Converts editor colors to a PNG without flattening empty or translucent cells.
 * @param {string[]} pixels - Row-major #rrggbb or #rrggbbaa colors.
 * @param {number} size - Width and height in cells.
 * @returns {Promise<Blob>} The drawing at its original pixel size.
 */
export async function encodeRgba(pixels, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('PNG encoding is unavailable.');
  const image = context.createImageData(size, size);
  pixels.forEach((color, index) => {
    const channels = color.slice(1).match(/../g).map((part) => parseInt(part, 16));
    image.data.set([...channels.slice(0, 3), channels[3] ?? 255], index * 4);
  });
  context.putImageData(image, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not encode the drawing.');
  return blob;
}

/**
 * Reads a PNG as editable RGBA colors and checks its recorded dimensions.
 * @param {Blob} blob - The saved PNG.
 * @param {number} size - The width and height from the record.
 * @returns {Promise<{size: number, pixels: string[]}>} Editable pixels.
 */
export async function decodeRgba(blob, size) {
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
  try {
    if (bitmap.width !== size || bitmap.height !== size) {
      throw new Error('PNG dimensions do not match the saved drawing.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('PNG decoding is unavailable.');
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, size, size);
    const pixels = Array.from({ length: size * size }, (_, index) =>
      '#' + Array.from(data.slice(index * 4, index * 4 + 4),
        (byte) => byte.toString(16).padStart(2, '0')).join(''));
    return { size, pixels };
  } finally {
    bitmap.close();
  }
}

/**
 * Uploads a PNG and creates a record, or replaces the record at the given key.
 * @param {object} agent - The authenticated PDS request adapter.
 * @param {string[]} pixels - Row-major RGB or RGBA hex colors.
 * @param {number} size - Width and height in cells.
 * @param {string} title - The drawing name.
 * @param {string} [rkey] - The record to update; omit it to create a drawing.
 * @returns {Promise<{uri: string, cid: string}>} The saved record identifiers.
 */
async function write(agent, pixels, size, title, rkey) {
  validateTitle(title);
  const { data: uploaded } = await agent.uploadBlob(await encodeRgba(pixels, size));
  if (!uploaded?.blob) throw new Error('PDS did not return a PNG reference.');
  const body = {
    repo: agent.assertDid, collection: BOARD_COLLECTION,
    record: { image: uploaded.blob, width: size, height: size, title },
    ...(rkey ? { rkey } : {}),
  };
  const method = rkey ? 'putRecord' : 'createRecord';
  const { data } = await agent.com.atproto.repo[method](body);
  return data;
}

/** PNG operations for the editor, using the existing record schema and OAuth agent. */
export const rgbaBoard = {
  /**
   * Saves a new drawing with its transparent pixels intact.
   * @param {object} agent - The authenticated PDS request adapter.
   * @param {string[]} pixels - Row-major hex colors.
   * @param {number} size - Width and height in cells.
   * @param {string} title - The drawing name.
   * @returns {Promise<{uri: string, cid: string}>} The new record identifiers.
   */
  saveBoard: (agent, pixels, size, title) => write(agent, pixels, size, title),
  /**
   * Replaces the PNG and title in an existing drawing record.
   * @param {object} agent - The authenticated PDS request adapter.
   * @param {string[]} pixels - Row-major hex colors.
   * @param {number} size - Width and height in cells.
   * @param {string} id - The record key to keep.
   * @param {string} title - The drawing name.
   * @returns {Promise<{uri: string, cid: string}>} The updated record identifiers.
   */
  updateBoard: (agent, pixels, size, id, title) => write(agent, pixels, size, title, id),
  /**
   * Reads a saved PNG and restores its editable colors.
   * @param {object} agent - The authenticated PDS request adapter.
   * @param {string} id - The drawing's record key.
   * @returns {Promise<{size: number, pixels: string[]}>} The decoded RGBA drawing.
   */
  async loadBoard(agent, id) {
    const { data } = await agent.com.atproto.repo.getRecord({
      repo: agent.assertDid, collection: BOARD_COLLECTION, rkey: id,
    });
    const { data: blob } = await agent.com.atproto.sync.getBlob({
      did: agent.assertDid, cid: data.value.image.ref.$link,
    });
    return decodeRgba(blob, data.value.width);
  },
};
