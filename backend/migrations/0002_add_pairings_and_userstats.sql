CREATE TABLE submissions_new (
  id INTEGER PRIMARY KEY,
  theme TEXT NOT NULL,
  theme_date TEXT NOT NULL,
  user_did TEXT NOT NULL,
  board_uri TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (theme_date, board_uri)
) STRICT;

-- Recover missing fields using the theme schedule and DID-based board URIs at migration time.
WITH themes(day_index, name) AS (
  VALUES
    (0, 'Space'), (1, 'Seaside'), (2, 'Storm'), (3, 'Sunset'), (4, 'Alpine'),
    (5, 'Loss'), (6, 'Faith'), (7, 'Love'), (8, 'Nostalgia'), (9, 'Earth'),
    (10, 'Revolution'), (11, 'Empire'), (12, 'Cutting Edge'), (13, 'Time')
)
INSERT INTO submissions_new (id, theme, theme_date, user_did, board_uri, submitted_at)
SELECT
  submissions.id,
  themes.name,
  submissions.theme_date,
  CASE WHEN submissions.board_uri GLOB 'at://did:*:*/cloud.pixelboard.imageBoard/?*'
    THEN substr(submissions.board_uri, 6, instr(substr(submissions.board_uri, 6), '/') - 1)
  END,
  submissions.board_uri,
  submissions.submitted_at
FROM submissions
LEFT JOIN themes ON themes.day_index = (unixepoch(submissions.theme_date) / 86400) % 14;

DROP TABLE submissions;
ALTER TABLE submissions_new RENAME TO submissions;

CREATE TABLE pairings (
  id INTEGER PRIMARY KEY,
  submission_one_id INTEGER NOT NULL REFERENCES submissions (id),
  submission_two_id INTEGER NOT NULL REFERENCES submissions (id),
  paired_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  winner_submission_id INTEGER REFERENCES submissions (id),
  CHECK (submission_one_id <> submission_two_id),
  CHECK (winner_submission_id IN (submission_one_id, submission_two_id))
) STRICT;

CREATE TABLE userstats (
  user_did TEXT NOT NULL PRIMARY KEY,
  wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0)
) STRICT;
