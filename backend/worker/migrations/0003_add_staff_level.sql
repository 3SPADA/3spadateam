-- Separate operational staff from manager permissions.
-- Existing staff accounts default to the least-privileged staff level.
ALTER TABLE users ADD COLUMN staff_level TEXT NOT NULL DEFAULT 'staff' CHECK (staff_level IN ('staff', 'manager'));
