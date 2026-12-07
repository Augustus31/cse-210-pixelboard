import { AUDIENCE } from './serviceAuth.js';

const DOMAIN = AUDIENCE.replace('did:web:', '');

/**
 * The DID document of the API, served at /.well-known/did.json. The page asks the user's PDS
 * for a token with this DID as the audience, so the DID must resolve to this service.
 * @returns {Response}
 */
export function getDidDocument() {
	return Response.json({
		'@context': ['https://www.w3.org/ns/did/v1'],
		id: AUDIENCE,
		service: [
			{
				id: '#pixelboard_api',
				type: 'PixelboardApi',
				serviceEndpoint: `https://${DOMAIN}`,
			},
		],
	});
}
