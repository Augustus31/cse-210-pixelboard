import { verifySignature } from '@atproto/crypto';
import { HttpError } from './httpError.js';
import { resolveIdentity } from './identity.js';

// The page asks the user's PDS for a token with these two values
// (com.atproto.server.getServiceAuth), so a token made for another app or action is refused.
export const AUDIENCE = 'did:web:pixelboard.cloud';
export const SUBMIT_METHOD = 'cloud.pixelboard.submit';

// The PDS signs with one of these, depending on the account's key
const ALGORITHMS = ['ES256', 'ES256K'];

function decodeBytes(part) {
	const binary = atob(part.replaceAll('-', '+').replaceAll('_', '/'));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJson(part) {
	return JSON.parse(new TextDecoder().decode(decodeBytes(part)));
}

function parseToken(token) {
	const parts = token.split('.');
	if (parts.length !== 3) throw new HttpError(401, 'The token is invalid.');
	try {
		return {
			header: decodeJson(parts[0]),
			payload: decodeJson(parts[1]),
			signed: new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
			signature: decodeBytes(parts[2]),
		};
	} catch {
		throw new HttpError(401, 'The token is invalid.');
	}
}

/**
 * Checks the token of a request: the user's PDS must have signed it for us.
 * @param {Request} request
 * @param {string} method - The action that the token must be for
 * @param {number} now - In milliseconds
 * @returns {Promise<{did: string, pds: string}>} The account that sends the request
 * @throws {HttpError} 401 for a bad token, 502 when the account cannot be looked up
 */
export async function authenticate(request, method, now) {
	const token = /^Bearer (\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
	if (!token) throw new HttpError(401, 'Log in with Bluesky before submitting.');

	const { header, payload, signed, signature } = parseToken(token);
	// The claims are checked first, so a bad token does not cause a network request
	if (!ALGORITHMS.includes(header?.alg) || typeof payload?.iss !== 'string') {
		throw new HttpError(401, 'The token is invalid.');
	}
	if (payload.aud !== AUDIENCE || payload.lxm !== method) {
		throw new HttpError(401, 'The token is for another app or action.');
	}
	if (typeof payload.exp !== 'number' || payload.exp * 1000 <= now) {
		throw new HttpError(401, 'The token has expired.');
	}

	const { signingKey, pds } = await resolveIdentity(payload.iss);
	let isValid = false;
	try {
		isValid = await verifySignature(signingKey, signed, signature, { jwtAlg: header.alg });
	} catch {
		// The key or the signature has a wrong format, so the token stays invalid
	}
	if (!isValid) throw new HttpError(401, 'The token is invalid.');
	return { did: payload.iss, pds };
}
