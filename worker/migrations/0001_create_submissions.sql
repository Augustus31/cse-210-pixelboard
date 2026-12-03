-- Migration number: 0001 	 2026-12-03T18:03:49.407Z
CREATE TABLE submissions (
  id INTEGER PRIMARY KEY,
  theme_date TEXT NOT NULL,
  board_uri TEXT NOT NULL,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (theme_date, board_uri)
);
