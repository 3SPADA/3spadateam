-- 3SPADA D1 schema (SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS divisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  logo_url TEXT,
  color TEXT NOT NULL DEFAULT '#ff2e4d',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 0,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK(role IN ('player','staff','admin','community')),
  is_journalist INTEGER NOT NULL DEFAULT 0 CHECK (is_journalist IN (0, 1)),
  staff_level TEXT NOT NULL DEFAULT 'staff' CHECK(staff_level IN ('staff','manager')),
  game_role TEXT,
  age INTEGER,
  rank_tier TEXT,
  ign TEXT,
  in_game_player_id TEXT,
  photo_url TEXT,
  banner_url TEXT,
  division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
  joined_at TEXT DEFAULT (date('now')),
  created_at TEXT DEFAULT (datetime('now'))
);


CREATE TABLE IF NOT EXISTS division_membership_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  from_division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
  to_division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note TEXT,
  FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_label TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'failed')),
  details TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_national_holidays (
  holiday_date TEXT PRIMARY KEY,
  holiday_name TEXT NOT NULL,
  holiday_year INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_session_closures (
  session_date TEXT PRIMARY KEY,
  result TEXT NOT NULL CHECK(result IN ('closed','holiday')),
  processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'hadir' CHECK(status IN ('hadir','izin','alpha')),
  note TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, session_date)
);

CREATE TABLE IF NOT EXISTS match_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_date TEXT NOT NULL,
  opponent TEXT NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('menang','kalah')),
  goals INTEGER DEFAULT 0,
  assists INTEGER DEFAULT 0,
  passes INTEGER DEFAULT 0,
  defense INTEGER NOT NULL DEFAULT 0,
  rating REAL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_date TEXT NOT NULL,
  name TEXT NOT NULL,
  location TEXT,
  tag TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS team_matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_date TEXT NOT NULL,
  opponent TEXT NOT NULL,
  score TEXT NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('menang','kalah')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sponsors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS site_content (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  pinned INTEGER DEFAULT 0,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  year TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(session_date);
CREATE INDEX IF NOT EXISTS idx_stats_user_date ON match_stats(user_id, match_date DESC);
CREATE INDEX IF NOT EXISTS idx_stats_date ON match_stats(match_date);
CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date);
CREATE INDEX IF NOT EXISTS idx_team_matches_date ON team_matches(match_date);
CREATE INDEX IF NOT EXISTS idx_announcements_created ON announcements(created_at);

CREATE INDEX IF NOT EXISTS idx_users_division_id ON users(division_id);
CREATE INDEX IF NOT EXISTS idx_users_admin_list
  ON users(full_name COLLATE NOCASE, id)
  WHERE role <> 'admin';
CREATE INDEX IF NOT EXISTS idx_division_history_member ON division_membership_history(member_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_division_history_from_date
  ON division_membership_history(from_division_id, changed_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_division_history_to_date
  ON division_membership_history(to_division_id, changed_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action, created_at DESC);

CREATE TABLE IF NOT EXISTS community_stories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_label TEXT,
  story_text TEXT NOT NULL,
  story_quote TEXT,
  photo_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0,1)),
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_community_stories_public_order
  ON community_stories(is_published, is_featured DESC, sort_order, id);

CREATE TABLE IF NOT EXISTS news_articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT,
  body TEXT NOT NULL,
  cover_url TEXT,
  category TEXT NOT NULL DEFAULT 'Berita',
  article_type TEXT NOT NULL DEFAULT 'news' CHECK (article_type IN ('news', 'journal', 'tips')),
  author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_news_articles_public
  ON news_articles(status, published_at DESC);
