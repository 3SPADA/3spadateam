-- 0012: optimize admin account listing and division history lookups.
-- The partial users index supports the non-admin listing order without indexing admin rows.
CREATE INDEX IF NOT EXISTS idx_users_admin_list
  ON users(full_name COLLATE NOCASE, id)
  WHERE role <> 'admin';

-- Split the previous composite index so both sides of the OR predicate can use an index.
DROP INDEX IF EXISTS idx_division_history_divisions;
CREATE INDEX IF NOT EXISTS idx_division_history_from_date
  ON division_membership_history(from_division_id, changed_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_division_history_to_date
  ON division_membership_history(to_division_id, changed_at DESC, id DESC);
