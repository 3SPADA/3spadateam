-- 0011_add_profile_bio.sql
-- Adds a short self-authored profile description; exposed only through authenticated /api/me.
ALTER TABLE users ADD COLUMN bio TEXT;
