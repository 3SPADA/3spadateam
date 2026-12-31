-- 0020: authenticated recent profile visitors; anonymous visits remain count-only.
CREATE TABLE IF NOT EXISTS profile_recent_visitors (
  profile_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visitor_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (profile_user_id, visitor_user_id),
  CHECK (profile_user_id <> visitor_user_id)
);
CREATE INDEX IF NOT EXISTS idx_profile_recent_visitors_profile ON profile_recent_visitors(profile_user_id, last_seen_at DESC);
