-- 0010: remove the redundant attendance user index.
-- UNIQUE(user_id, session_date) already creates a composite index whose leftmost
-- user_id prefix supports lookups by user_id.
DROP INDEX IF EXISTS idx_attendance_user;
