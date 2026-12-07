import { HttpError } from './httpError.js';
import { getJson } from './identity.js';

const COLLECTION = 'cloud.pixelboard.imageBoard';
const MAX_SIZE = 512;
const BOARD_URI = /^at:\/\/([^/]+)\/([^/]+)\/([A-Za-z0-9._~:-]{1,512})$/;

/**
 * Checks that a link is a drawing of an account.
 * @param {any} uri - AT URI from the request
 * @param {string} did - The account
 * @returns {string} The record key of the drawing
 * @throws {HttpError} 400 for a bad link, 403 for the drawing of another account
 */
export function parseBoardUri(uri, did) {
	const match = typeof uri === 'string' ? BOARD_URI.exec(uri) : null;
	if (match === null || match[2] !== COLLECTION) {
		throw new HttpError(400, 'uri must be the AT URI of a drawing.');
	}
	if (match[1] !== did) throw new HttpError(403, 'This drawing belongs to another account.');
	return match[3];
}

function isSize(value) {
	return Number.isInteger(value) && value >= 1 && value <= MAX_SIZE;
}

/**
 * Checks that a drawing exists in the PDS of its owner.
 * @param {Object} owner
 * @param {string} owner.did
 * @param {string} owner.pds - Address of the PDS
 * @param {string} rkey - Record key of the drawing
 * @returns {Promise<void>}
 * @throws {HttpError} 404 for no drawing, 400 for a damaged one, 502 when the PDS fails
 */
export async function getBoard({ did, pds }, rkey) {
	const url = new URL('/xrpc/com.atproto.repo.getRecord', pds);
	url.search = new URLSearchParams({ repo: did, collection: COLLECTION, rkey });

	const { ok, body } = await getJson(url);
	if (!ok && body?.error === 'RecordNotFound') {
		throw new HttpError(404, 'The drawing does not exist. Save it first.');
	}
	if (!ok) {
		throw new HttpError(502, 'Could not read the drawing from your PDS. Try again.');
	}

	const { image, width, height } = body.value ?? {};
	if (image?.mimeType !== 'image/png' || !isSize(width) || !isSize(height)) {
		throw new HttpError(400, 'The drawing is damaged.');
	}
}
