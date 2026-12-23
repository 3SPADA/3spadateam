-- Apply once to the existing production/staging D1 database before deploying the Worker.
-- Safe to run only when match_stats.defense does not already exist.
ALTER TABLE match_stats ADD COLUMN defense INTEGER NOT NULL DEFAULT 0;
