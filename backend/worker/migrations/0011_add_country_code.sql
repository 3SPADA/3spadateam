-- Store ISO 3166-1 alpha-2 country of origin for each account.
ALTER TABLE users ADD COLUMN country_code TEXT;
CREATE INDEX IF NOT EXISTS idx_users_country_code ON users(country_code);
