-- Historical role intervals for attendance automation.
-- All timestamps are UTC text in the sortable format YYYY-MM-DD HH:MM:SS.mmm.
-- Audit events are backfilled only when every role_change event for that user is valid
-- and the from/to chain is internally consistent. Unknown history is never invented.

CREATE TABLE IF NOT EXISTS user_role_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('community', 'player', 'staff', 'admin')),
  valid_from TEXT NOT NULL,
  valid_until TEXT,
  source TEXT NOT NULL CHECK (source IN ('audit_backfill', 'current_snapshot', 'registration', 'role_change')),
  confidence TEXT NOT NULL CHECK (confidence IN ('verified', 'snapshot')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (valid_until IS NULL OR valid_until > valid_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_role_history_one_open
  ON user_role_history(user_id) WHERE valid_until IS NULL;
CREATE INDEX IF NOT EXISTS idx_user_role_history_lookup
  ON user_role_history(user_id, valid_from, valid_until);

WITH
raw_events AS (
  SELECT
    a.id AS audit_id,
    CAST(a.entity_id AS INTEGER) AS user_id,
    a.actor_id,
    a.created_at,
    CASE WHEN json_valid(a.details) THEN json_extract(a.details, '$.from') END AS role_from,
    CASE WHEN json_valid(a.details) THEN json_extract(a.details, '$.to') END AS role_to
  FROM audit_logs a
  WHERE a.action = 'role_change'
    AND a.entity = 'user'
    AND CASE WHEN json_valid(a.details) THEN json_extract(a.details, '$.from') END IN ('community', 'player', 'staff', 'admin')
    AND CASE WHEN json_valid(a.details) THEN json_extract(a.details, '$.to') END IN ('community', 'player', 'staff', 'admin')
),
event_counts AS (
  SELECT entity_id, COUNT(*) AS total_events
  FROM audit_logs
  WHERE action = 'role_change' AND entity = 'user'
  GROUP BY entity_id
),
valid_counts AS (
  SELECT CAST(user_id AS TEXT) AS entity_id, COUNT(*) AS valid_events
  FROM raw_events
  GROUP BY user_id
),
ranked_events AS (
  SELECT
    r.*,
    LAG(r.role_to) OVER (PARTITION BY r.user_id ORDER BY r.created_at, r.audit_id) AS previous_to,
    ROW_NUMBER() OVER (PARTITION BY r.user_id ORDER BY r.created_at, r.audit_id) AS sequence_no
  FROM raw_events r
),
chain_quality AS (
  SELECT
    user_id,
    SUM(CASE WHEN sequence_no > 1 AND role_from <> previous_to THEN 1 ELSE 0 END) AS chain_breaks
  FROM ranked_events
  GROUP BY user_id
),
consistent_events AS (
  SELECT r.*
  FROM ranked_events r
  JOIN event_counts ec ON ec.entity_id = CAST(r.user_id AS TEXT)
  JOIN valid_counts vc ON vc.entity_id = CAST(r.user_id AS TEXT)
  JOIN chain_quality cq ON cq.user_id = r.user_id
  WHERE ec.total_events = vc.valid_events
    AND cq.chain_breaks = 0
),
sequenced_events AS (
  SELECT
    e.*,
    LEAD(e.created_at) OVER (PARTITION BY e.user_id ORDER BY e.created_at, e.audit_id) AS next_created_at,
    ROW_NUMBER() OVER (PARTITION BY e.user_id ORDER BY e.created_at DESC, e.audit_id DESC) AS reverse_sequence
  FROM consistent_events e
)
INSERT INTO user_role_history
  (user_id, role, valid_from, valid_until, source, confidence)
SELECT
  s.user_id,
  s.role_to,
  CASE WHEN instr(s.created_at, '.') = 0 THEN s.created_at || '.000' ELSE s.created_at END,
  CASE
    WHEN s.next_created_at IS NOT NULL THEN
      CASE WHEN instr(s.next_created_at, '.') = 0 THEN s.next_created_at || '.000' ELSE s.next_created_at END
    WHEN s.role_to <> u.role THEN strftime('%Y-%m-%d %H:%M:%f', 'now')
    ELSE NULL
  END,
  'audit_backfill',
  'verified'
FROM sequenced_events s
JOIN users u ON u.id = s.user_id;

-- Accounts without a complete, consistent audit chain receive a point-in-time snapshot.
-- A snapshot is valid only from this migration onward; it does not assert earlier history.
INSERT INTO user_role_history
  (user_id, role, valid_from, valid_until, source, confidence)
SELECT
  u.id,
  u.role,
  strftime('%Y-%m-%d %H:%M:%f', 'now'),
  NULL,
  'current_snapshot',
  'snapshot'
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM user_role_history h
  WHERE h.user_id = u.id AND h.valid_until IS NULL
);

-- Future account creation always receives a verified initial role interval.
CREATE TRIGGER IF NOT EXISTS trg_users_role_history_insert
AFTER INSERT ON users
BEGIN
  INSERT INTO user_role_history
    (user_id, role, valid_from, valid_until, source, confidence)
  VALUES (
    NEW.id,
    NEW.role,
    CASE
      WHEN NEW.created_at IS NULL THEN strftime('%Y-%m-%d %H:%M:%f', 'now')
      WHEN instr(NEW.created_at, '.') = 0 THEN NEW.created_at || '.000'
      ELSE NEW.created_at
    END,
    NULL,
    'registration',
    'verified'
  );
END;

-- Every actual role change closes the prior interval and opens the new one atomically
-- with the users update. The matching admin actor remains recorded in audit_logs.
CREATE TRIGGER IF NOT EXISTS trg_users_role_history_update
AFTER UPDATE OF role ON users
WHEN OLD.role <> NEW.role
BEGIN
  UPDATE user_role_history
  SET valid_until = CASE
    WHEN strftime('%Y-%m-%d %H:%M:%f', 'now') > valid_from
      THEN strftime('%Y-%m-%d %H:%M:%f', 'now')
    ELSE strftime('%Y-%m-%d %H:%M:%f', julianday(valid_from) + (1.0 / 86400000.0))
  END
  WHERE user_id = OLD.id AND valid_until IS NULL;

  INSERT INTO user_role_history
    (user_id, role, valid_from, valid_until, source, confidence)
  SELECT
    NEW.id,
    NEW.role,
    COALESCE(
      (SELECT valid_until FROM user_role_history WHERE user_id = OLD.id ORDER BY id DESC LIMIT 1),
      strftime('%Y-%m-%d %H:%M:%f', 'now')
    ),
    NULL,
    'role_change',
    'verified';
END;
