ALTER TABLE pairings ADD COLUMN post_claimed_at TEXT;
ALTER TABLE pairings ADD COLUMN post_attempts INTEGER NOT NULL DEFAULT 0;
