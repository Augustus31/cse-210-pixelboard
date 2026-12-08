/**
 * Counts total number of votes for each player, ignoring votes from each player
 * Assumes that each player has voted only once (ie bot functino removes duplicate votes)
 * @param {*} votes
 * @param {*} players
 * @returns
 */
export function tallyVotes(votes, players) {
  let voteOne = 0;
  let voteTwo = 0;

  for (const { did, vote } of votes) {
    if (players.includes(did)) continue;
    if (vote === 1) {
      voteOne++;
    } else if (vote === 2) {
      voteTwo++;
    }
  }
  return {voteOne, voteTwo}
}

export function pickWinner({ voteOne, voteTwo }) {
  if (voteOne > voteTwo) {
    return 1;
  } else if (voteTwo > voteOne) {
    return 2;
  } else {
    return 3;
  }
}
