/**
 * Keeps the PNGs that the gallery has read, as object URLs for <img>. A page that the user
 * saw before shows at once, and each PNG is read from the PDS one time only.
 * A CID always names the same picture, so a kept PNG is never old.
 * @module gallery/thumbnailCache
 */

/**
 * @param {Object} options
 * @param {(imageCid: string) => Promise<Blob>} options.loadImage - Reads one PNG from the PDS
 * @param {(blob: Blob) => string} [options.createUrl] - URL.createObjectURL by default
 * @param {(url: string) => void} [options.revokeUrl] - URL.revokeObjectURL by default
 * @returns {{get: (imageCid: string) => Promise<string>, clear: () => void}}
 */
export function createThumbnailCache({
  loadImage,
  createUrl = (blob) => URL.createObjectURL(blob),
  revokeUrl = (url) => URL.revokeObjectURL(url),
}) {
  // imageCid -> Promise of the object URL. A read in progress is kept too,
  // so two cards with the same picture make one request.
  let urls = new Map();

  // The object URLs that exist now, so clear() can release them at once
  let readyUrls = [];

  async function readUrl(imageCid, cacheAtStart) {
    let blob;
    try {
      blob = await loadImage(imageCid);
    } catch (error) {
      // Forget the failed read, so the next get() tries again
      if (urls === cacheAtStart) urls.delete(imageCid);
      throw error;
    }
    const url = createUrl(blob);

    // The user logged out while the PNG was on its way: do not keep it
    if (urls !== cacheAtStart) {
      revokeUrl(url);
      throw new Error('The thumbnails were cleared.');
    }
    readyUrls.push(url);
    return url;
  }

  /**
   * @param {string} imageCid - The PNG reference of a drawing
   * @returns {Promise<string>} An object URL for <img src>
   */
  function get(imageCid) {
    if (urls.has(imageCid) == false) {
      urls.set(imageCid, readUrl(imageCid, urls));
    }
    return urls.get(imageCid);
  }

  /** Releases all the PNGs, for example on log out, so the next user does not see them. */
  // A read that is still on its way releases its own URL when it arrives (see readUrl).
  function clear() {
    urls = new Map();
    for (const url of readyUrls) revokeUrl(url);
    readyUrls = [];
  }

  return { get, clear };
}
