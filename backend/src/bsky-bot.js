import { AtpAgent,RichText } from '@atproto/api';
import {
    PhotonImage,
    SamplingFilter,
    resize
} from '@cf-wasm/photon/workerd';

const APPVIEW = 'https://public.api.bsky.app';
const agent = new AtpAgent({
        service: 'https://bsky.social',
    });

async function login(env) {
    await agent.login({
        identifier: env.BSKY_HANDLE,
        password: env.BSKY_APP_PASSWORD,
    });
}

/**
 * Finds the PDS that hosts a DID's repo.
 * @param {string} did - A did:plc or did:web identifier.
 * @returns {Promise<string>} The PDS base URL.
 */
async function resolvePds(did) {
    const url = did.startsWith('did:web:')
        ? `https://${did.slice('did:web:'.length)}/.well-known/did.json`
        : `https://plc.directory/${did}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not resolve ${did}`);
    const doc = await res.json();
    const pds = doc.service?.find((s) => s.id.endsWith('#atproto_pds'));
    if (!pds) throw new Error(`No PDS listed for ${did}`);
    return pds.serviceEndpoint;
}

/**
 * Downloads a drawing's PNG from the artist's PDS into memory.
 * @param {string} boardUri - at://did/collection/rkey of the board record.
 * @returns {Promise<Uint8Array>} The PNG bytes.
 */
async function fetchBoardPng(boardUri) {
    const [did, collection, rkey] = boardUri.slice('at://'.length).split('/');
    const pds = await resolvePds(did);
    const query = new URLSearchParams({ repo: did, collection, rkey });
    const recordRes = await fetch(`${pds}/xrpc/com.atproto.repo.getRecord?${query}`);
    if (!recordRes.ok) throw new Error(`Could not read ${boardUri}`);
    const { value } = await recordRes.json();
    const blobQuery = new URLSearchParams({ did, cid: value.image.ref.$link });
    const blobRes = await fetch(`${pds}/xrpc/com.atproto.sync.getBlob?${blobQuery}`);
    if (!blobRes.ok) throw new Error(`Could not download the image for ${boardUri}`);
    return new Uint8Array(await blobRes.arrayBuffer());
}

function resizePng(pngBytes) {
    const image = PhotonImage.new_from_byteslice(pngBytes);

    const width = image.get_width();
    const height = image.get_height();

    // Scale up while preserving aspect ratio
    const scale = Math.max(1, Math.floor(
        Math.min(1024 / width, 1024 / height)
    ));

    const resized = resize(
        image,
        width * scale,
        height * scale,
        SamplingFilter.Nearest
    );

    const output = resized.get_bytes();

    image.free();
    resized.free();

    return output;
}

/**
 * Creates a Bluesky voting post with two images and two nested voting replies.
 *
 * Authenticates the bot, publishes the main post containing the provided
 * images and theme, then creates two replies:
 * - Vote 1: A reply to the main post.
 * - Vote 2: A reply to Vote 1.
 *
 * @param {{BSKY_HANDLE: string, BSKY_APP_PASSWORD: string}} env - Worker env with bot credentials.
 * @param {string} board1Uri - AT URI of the first board record (submissions.board_uri).
 * @param {string} board2Uri - AT URI of the second board record.
 * @param {string} theme - Theme or topic displayed in the main post.
 *
 * @returns {Promise<{
 *   postUri: string,
 *   postCid: string,
 *   vote1Uri: string,
 *   vote2Uri: string
 * }>} URIs and CIDs identifying the main post and voting replies.
 */
export async function createVotingPost(env, board1Uri, board2Uri, theme) {
    await login(env);
    const post = await createPost(board1Uri, board2Uri, theme);

    const votingReplies = await createVotingReplies(post.uri, post.cid);

    return {
        postUri: post.uri,
        postCid: post.cid,
        vote1Uri: votingReplies.vote1Uri,
        vote2Uri: votingReplies.vote2Uri,
    };
}

/**
 * Reads the vote counts from a pairing's post.
 * Votes are likes on the bot's "Vote 1" and "Vote 2" replies (Vote 2 replies to Vote 1).
 * Uses Bluesky's public API, so the bot does not need to log in.
 * @param {string} postUri - pairings.post
 * @param {string} botDid - the bot account's DID
 * @returns {Promise<{votesOne: number, votesTwo: number}>}
 */
export async function getVoteCounts(postUri, botDid) {
    const params = new URLSearchParams({ uri: postUri, depth: '2', parentHeight: '0' });
    const response = await fetch(`${APPVIEW}/xrpc/app.bsky.feed.getPostThread?${params}`);
  if (!response.ok) throw new Error(
    `getPostThread failed for ${postUri}: HTTP ${response.status}`
  );
    const { thread } = await response.json();

    const isBotReply = (reply, text) =>
        reply.post?.author.did === botDid && reply.post.record?.text === text;

    const voteOne = thread.replies?.find((reply) => isBotReply(reply, 'Vote 1'));
    const voteTwo = voteOne?.replies?.find((reply) => isBotReply(reply, 'Vote 2'));
    if (!voteOne || !voteTwo) throw new Error(`Voting replies not found under ${postUri}`);

    return { votesOne: voteOne.post.likeCount, votesTwo: voteTwo.post.likeCount };
}

async function createVotingReplies(postUri, postCid) {

    const vote1 = await agent.post({
        text: "Vote 1",
        reply: {
            root: {
                uri: postUri,
                cid: postCid
            },
            parent: {
                uri: postUri,
                cid: postCid
            }
        }
    });

    const vote2 = await agent.post({
        text: "Vote 2",
        reply: {
            root: {
                uri: postUri,
                cid: postCid
            },
            parent: {
                uri: vote1.uri,
                cid: vote1.cid
            }
        }
    });

    return {
        vote1Uri: vote1.uri,
        vote2Uri: vote2.uri
    };
}


async function createPost(board1Uri,board2Uri,theme) {
    const [fileB1, fileB2] = await Promise.all([
        fetchBoardPng(board1Uri),
        fetchBoardPng(board2Uri),
    ]);

    const resized1 = resizePng(fileB1);
    const resized2 = resizePng(fileB2);

    const uploadResult1 = await agent.uploadBlob(resized1, {
        encoding: 'image/png',
    });

    const uploadResult2 = await agent.uploadBlob(resized2, {
        encoding: 'image/png',
    });
    
    const blobRef1 = uploadResult1.data.blob;
    const blobRef2 = uploadResult2.data.blob;
    const rt = new RichText({
        text: `Theme: ${theme}
        \nWhich image is better? Like the reply 1 or 2 to vote!
        \nWant to draw go to https://pixelboard.cloud`
    });

    await rt.detectFacets(agent);

    const response = await agent.post({
        text: rt.text,
        facets: rt.facets,

        embed: {
            $type: 'app.bsky.embed.images',
            images: [
                {
                    /* image 1 */
                    alt: 'image1',
                    image: blobRef1,
                },
                {
                    /* image 2 */
                    alt: 'image2',
                    image: blobRef2,
                },
            ],
        },
    });



    return{uri: response.uri,cid:response.cid};
}
