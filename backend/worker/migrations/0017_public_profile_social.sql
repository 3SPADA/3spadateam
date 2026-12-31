-- 0017: public profile social graph and privacy-preserving unique visitor counts.
CREATE TABLE IF NOT EXISTS profile_follows (
  follower_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followed_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_user_id, followed_user_id),
  CHECK (follower_user_id <> followed_user_id)
);
CREATE INDEX IF NOT EXISTS idx_profile_follows_followed
  ON profile_follows(followed_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_follows_follower
  ON profile_follows(follower_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS profile_visits (
  profile_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visitor_hash TEXT NOT NULL,
  first_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (profile_user_id, visitor_hash)
);
CREATE INDEX IF NOT EXISTS idx_profile_visits_profile
  ON profile_visits(profile_user_id, last_seen_at DESC);
