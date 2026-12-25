-- Division ownership is stored directly on users: a user can have only one active division.


ALTER TABLE users ADD COLUMN division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL;

CREATE TABLE divisions (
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

CREATE INDEX idx_users_division_id ON users(division_id);

CREATE TABLE division_membership_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  from_division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
  to_division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note TEXT,
  FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_division_history_member ON division_membership_history(member_id, changed_at DESC);
CREATE INDEX idx_division_history_divisions ON division_membership_history(from_division_id, to_division_id, changed_at DESC);
