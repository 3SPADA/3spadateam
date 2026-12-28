-- 0011: optimize per-member match history lookups and ordering.
-- The composite index replaces idx_stats_user because user_id is its leftmost column.
DROP INDEX IF EXISTS idx_stats_user;
CREATE INDEX IF NOT EXISTS idx_stats_user_date
  ON match_stats(user_id, match_date DESC);
