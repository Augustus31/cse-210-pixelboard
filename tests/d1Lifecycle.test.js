import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const workerDir = fileURLToPath(new URL('../backend/', import.meta.url));
const wranglerPath = join(workerDir, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const skip = !existsSync(wranglerPath) && 'Install the dependencies in backend/ to test D1';

test('local D1 records a match and clears all game tables', { skip }, (t) => {
  const tempRoot = realpathSync(tmpdir());
  const databaseDir = mkdtempSync(join(tempRoot, 'pixelboard-d1-'));
  t.after(() => {
    const resolvedPath = realpathSync(databaseDir);
    assert.equal(dirname(resolvedPath), tempRoot);
    rmSync(resolvedPath, { recursive: true, maxRetries: 3 });
  });

  function wrangler(...args) {
    return execFileSync(process.execPath, [
      wranglerPath, 'd1', ...args, '--local', '--persist-to', databaseDir,
    ], {
      cwd: workerDir,
      encoding: 'utf8',
      timeout: 30_000,
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
        WRANGLER_LOG_PATH: join(databaseDir, 'wrangler.log'),
      },
    });
  }

  function query(sql) {
    return JSON.parse(wrangler('execute', 'DB', '--json', '--command', sql));
  }

  wrangler('migrations', 'apply', 'DB');

  try {
    query(`
      INSERT INTO submissions (id, theme, theme_date, user_did, board_uri)
      VALUES
        (1, 'Space', '2026-12-03', 'did:example:alice',
         'at://did:example:alice/cloud.pixelboard.imageBoard/board-a'),
        (2, 'Space', '2026-12-03', 'did:example:bob',
         'at://did:example:bob/cloud.pixelboard.imageBoard/board-b');

      INSERT INTO pairings (id, submission_one_id, submission_two_id, post)
      VALUES (1, 1, 2, 'at://did:example:pixelboard/app.bsky.feed.post/match-1');
      UPDATE pairings SET done = 1, winner_submission_id = 1 WHERE id = 1;

      INSERT INTO userstats (user_did) SELECT user_did FROM submissions;
      UPDATE userstats SET wins = wins + 1 WHERE user_did = (
        SELECT submissions.user_did
        FROM pairings JOIN submissions ON submissions.id = pairings.winner_submission_id
        WHERE pairings.id = 1
      );
    `);

    const [submissions, pairings, userstats] = query(`
      SELECT * FROM submissions ORDER BY id;
      SELECT * FROM pairings ORDER BY id;
      SELECT * FROM userstats ORDER BY user_did;
    `).map(({ results }) => results);

    for (const [table, rows] of Object.entries({ submissions, pairings, userstats })) {
      console.log(table);
      console.table(rows);
    }

    assert.deepEqual(submissions.map(({ id }) => id), [1, 2]);
    assert.equal(pairings.length, 1);
    const [pairing] = pairings;
    assert.deepEqual([pairing.submission_one_id, pairing.submission_two_id], [1, 2]);
    assert.equal(pairing.done, 1);
    assert.equal(pairing.winner_submission_id, 1);
    assert.equal(pairing.post, 'at://did:example:pixelboard/app.bsky.feed.post/match-1');
    assert.deepEqual(userstats, [
      { user_did: 'did:example:alice', wins: 1, losses: 0 },
      { user_did: 'did:example:bob', wins: 0, losses: 0 },
    ]);
  } finally {
    const cleanup = query(`
      DELETE FROM pairings;
      DELETE FROM userstats;
      DELETE FROM submissions;
      SELECT
        (SELECT COUNT(*) FROM submissions) AS submissions,
        (SELECT COUNT(*) FROM pairings) AS pairings,
        (SELECT COUNT(*) FROM userstats) AS userstats;
    `);
    assert.deepEqual(cleanup.at(-1).results, [{ submissions: 0, pairings: 0, userstats: 0 }]);
  }
});

/*
 * Example: add sample submissions to the development database in backend/.wrangler/state.
 * Apply the local migrations first. With --local alone, Wrangler uses that default directory.
 * These rows persist after the script exits.

const sql = `
  INSERT INTO submissions (theme, theme_date, user_did, board_uri)
  VALUES
    ('Space', '2026-12-03', 'did:example:alice',
     'at://did:example:alice/cloud.pixelboard.imageBoard/board-a'),
    ('Space', '2026-12-03', 'did:example:bob',
     'at://did:example:bob/cloud.pixelboard.imageBoard/board-b')
  ON CONFLICT (theme_date, board_uri) DO NOTHING;
`;

execFileSync(process.execPath, [
  wranglerPath, 'd1', 'execute', 'DB', '--local', '--command', sql,
], { cwd: workerDir, stdio: 'inherit' });
*/
