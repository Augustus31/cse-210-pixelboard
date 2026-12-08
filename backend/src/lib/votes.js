const APPVIEW = 'https://public.api.bsky.app';

/**
 * Reads the vote counts from a pairing's post.
 * Votes are likes on the bot's "Vote 1" and "Vote 2" replies (Vote 2 replies to Vote 1).
 * @param {string} postUri - pairings.post
 * @param {string} botDid - the bot account's DID
 * @returns {Promise<{votesOne: number, votesTwo: number}>}
 */
export async function getVoteCounts(postUri, botDid) {
  const params = new URLSearchParams({ uri: postUri, depth: '2', parentHeight: '0' });
  const response = await fetch(`${APPVIEW}/xrpc/app.bsky.feed.getPostThread?${params}`);
  if (!response.ok) throw new Error(`getPostThread failed for ${postUri}: HTTP ${response.status}`);
  const { thread } = await response.json();

  const isBotReply = (reply, text) =>
    reply.post?.author.did === botDid && reply.post.record?.text === text;

  const voteOne = thread.replies?.find((reply) => isBotReply(reply, 'Vote 1'));
  const voteTwo = voteOne?.replies?.find((reply) => isBotReply(reply, 'Vote 2'));
  if (!voteOne || !voteTwo) throw new Error(`Voting replies not found under ${postUri}`);

  return { votesOne: voteOne.post.likeCount, votesTwo: voteTwo.post.likeCount };
}
