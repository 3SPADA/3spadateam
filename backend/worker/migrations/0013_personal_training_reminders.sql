-- 0013: personal training schedules and reminder/notification foundation.
-- All timestamps are stored as UTC ISO-8601 strings; user timezone is stored separately.

CREATE TABLE IF NOT EXISTS training_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('manager_assigned', 'self_training')),
  title TEXT NOT NULL,
  training_type TEXT NOT NULL,
  description TEXT,
  scheduled_at_utc TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 5 AND 480),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'missed', 'cancelled')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'team')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_training_schedules_player_time
  ON training_schedules(player_id, scheduled_at_utc, status);
CREATE INDEX IF NOT EXISTS idx_training_schedules_creator_time
  ON training_schedules(created_by, scheduled_at_utc);
CREATE INDEX IF NOT EXISTS idx_training_schedules_due
  ON training_schedules(status, scheduled_at_utc);

CREATE TABLE IF NOT EXISTS training_reminder_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  remind_1440 INTEGER NOT NULL DEFAULT 1 CHECK (remind_1440 IN (0,1)),
  remind_60 INTEGER NOT NULL DEFAULT 1 CHECK (remind_60 IN (0,1)),
  remind_15 INTEGER NOT NULL DEFAULT 1 CHECK (remind_15 IN (0,1)),
  remind_0 INTEGER NOT NULL DEFAULT 1 CHECK (remind_0 IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  action_url TEXT,
  dedupe_key TEXT NOT NULL UNIQUE,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications(user_id, read_at, created_at DESC);

CREATE TABLE IF NOT EXISTS training_reminder_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  schedule_id INTEGER NOT NULL REFERENCES training_schedules(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_offset_minutes INTEGER NOT NULL CHECK (reminder_offset_minutes IN (1440, 60, 15, 0)),
  due_at_utc TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled')),
  sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(schedule_id, reminder_offset_minutes)
);

CREATE INDEX IF NOT EXISTS idx_training_reminder_jobs_due
  ON training_reminder_jobs(status, due_at_utc);

CREATE TABLE IF NOT EXISTS web_push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  expiration_time INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_web_push_subscriptions_user
  ON web_push_subscriptions(user_id);
