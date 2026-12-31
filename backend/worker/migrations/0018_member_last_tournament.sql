-- 0018: one member-managed Last Tournament showcase item per user.
CREATE TABLE IF NOT EXISTS member_last_tournaments (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  organizer TEXT,
  event_date TEXT NOT NULL,
  game_title TEXT,
  team_name TEXT,
  result TEXT,
  caption TEXT,
  image_url TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_member_last_tournaments_event_date
  ON member_last_tournaments(event_date DESC);
