-- 0006_profile_banner_url.sql
-- STAGING ONLY: profile/banner image URLs live in Supabase Storage.
-- Existing photo_url values (including legacy data URLs) are intentionally preserved.
ALTER TABLE users ADD COLUMN banner_url TEXT;
