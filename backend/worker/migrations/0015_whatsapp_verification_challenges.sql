-- 0015: short-lived WhatsApp phone verification challenges.
-- OTP values are never stored; only an HMAC digest is persisted.

CREATE TABLE IF NOT EXISTS whatsapp_verification_challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_challenges_user
  ON whatsapp_verification_challenges(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_challenges_expiry
  ON whatsapp_verification_challenges(expires_at, used_at);
