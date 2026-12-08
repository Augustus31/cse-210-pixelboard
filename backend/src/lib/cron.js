export const VOTING_HOURS = 24;
export const MAX_PAIRINGS_PER_RUN = 15;

export async function runScheduledJobs(env) {
  try {
    await closeFinishedPairings(env);
    // one more
  } catch (error) {
    console.error('something went wrong: ', error)
  }
}


export async function findFinishedPairings(env) {
  const obj = await env.DB.prepare(`
    SELECT p.id, p.post,
           s1.id AS one_id, s1.user_did AS one_did,
           s2.id AS two_id, s2.user_did AS two_did
    FROM pairings p
    JOIN submissions s1 ON s1.id = p.submission_one_id
    JOIN submissions s2 ON s2.id = p.submission_two_id
    WHERE p.done = 0
      AND p.post IS NOT NULL
      AND datetime(p.paired_at, ?) <= datetime('now')
    ORDER BY p.paired_at
    LIMIT ?
  `).bind(`+${VOTING_HOURS} hours`, MAX_PAIRINGS_PER_RUN).all();
  if (!obj.success) {
    console.error('something went wrong: ', obj.error);
    return null
  };
  return obj.results
}

export async function closeFinishedPairings(env) {
  const pairings = await findFinishedPairings(env)
  if (!pairings) return;
  for (const pairing of pairings) {
    try {
      await closePairings(pairing)
    } catch (err) {
      console.error(err);
    }
  }
}

export async function closePairings() {
  print("does nothing")
}
