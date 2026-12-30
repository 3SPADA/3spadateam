-- 0016: optional public social/profile links managed by each account owner.
ALTER TABLE users ADD COLUMN profile_links TEXT NOT NULL DEFAULT '[]';
