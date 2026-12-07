import { HttpError } from './httpError.js';

const TIMEOUT_MS = 10 * 1000;
const DID_PLC = /^did:plc:[a-z2-7]{24}$/;
// A domain name only: no port, path, or IP address
const DID_WEB = /^did:web:((?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*)$/;

/**
 * Sends a GET request. Does not follow redirects, so a user's server cannot send us elsewhere.
 * @param {string|URL} url
 * @returns {Promise<{status: number, ok: boolean, body: any}>} `body` is null if it is not JSON
 * @throws {HttpError} 502 when the server cannot be reached
 */
export async function getJson(url) {
	try {
		const response = await fetch(url, {
			redirect: 'manual',
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
		const body = await response.json().catch(() => null);
		return { status: response.status, ok: response.ok, body };
	} catch {
		throw new HttpError(502, 'Could not reach the server of this account. Try again.');
	}
}

/**
 * Gives the address of a DID document.
 * @param {string} did
 * @returns {string|null} Null for an unsupported DID
 */
function didDocumentUrl(did) {
	if (DID_PLC.test(did)) return `https://plc.directory/${did}`;
	const domain = DID_WEB.exec(did)?.[1];
	return domain ? `https://${domain}/.well-known/did.json` : null;
}

/**
 * Finds the signing key and the PDS of an account.
 * @param {string} did
 * @returns {Promise<{signingKey: string, pds: string}>} `signingKey` is a did:key
 * @throws {HttpError} 401 for an unknown account, 502 when its data cannot be read
 */
export async function resolveIdentity(did) {
	const url = didDocumentUrl(did);
	if (url === null) throw new HttpError(401, 'The account is not supported.');

	const { status, ok, body } = await getJson(url);
	if (status === 404 || status === 410) {
		throw new HttpError(401, 'The account does not exist.');
	}
	if (!ok || body?.id !== did) {
		throw new HttpError(502, 'Could not read the identity of this account. Try again.');
	}

	const key = list(body.verificationMethod).find((method) => hasId(method, did, 'atproto'));
	const service = list(body.service).find((item) => hasId(item, did, 'atproto_pds'));
	const pds = URL.parse(service?.serviceEndpoint);
	if (key?.type !== 'Multikey' || typeof key.publicKeyMultibase !== 'string'
		|| pds?.protocol !== 'https:') {
		throw new HttpError(401, 'The account has no usable signing key or PDS.');
	}
	return { signingKey: `did:key:${key.publicKeyMultibase}`, pds: pds.origin };
}

function list(value) {
	return Array.isArray(value) ? value : [];
}

function hasId(item, did, name) {
	return item?.id === `#${name}` || item?.id === `${did}#${name}`;
}
