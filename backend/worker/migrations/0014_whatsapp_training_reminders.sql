-- 0014: explicit WhatsApp consent and outbound delivery queue.
-- Phone numbers are stored in E.164 format and are never exposed by public endpoints.

CREATE TABLE IF NOT EXISTS whatsapp_contacts (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  verified_at TEXT,
  opted_in_at TEXT,
  opted_out_at TEXT,
  consent_source TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (opted_out_at IS NULL OR opted_in_at IS NULL OR opted_out_at >= opted_in_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_contacts_phone
  ON whatsapp_contacts(phone_e164);

CREATE TABLE IF NOT EXISTS whatsapp_message_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schedule_id INTEGER REFERENCES training_schedules(id) ON DELETE CASCADE,
  notification_id INTEGER REFERENCES notifications(id) ON DELETE SET NULL,
  template_name TEXT NOT NULL,
  language_code TEXT NOT NULL DEFAULT 'id',
  template_parameters TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  provider_message_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error_code TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_outbox_due
  ON whatsapp_message_outbox(status, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_whatsapp_outbox_user
  ON whatsapp_message_outbox(user_id, created_at DESC);
