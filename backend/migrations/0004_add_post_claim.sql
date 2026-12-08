ALTER TABLE pairings ADD COLUMN post_in_progress INTEGER NOT NULL DEFAULT 0
  CHECK (post_in_progress IN (0, 1));
