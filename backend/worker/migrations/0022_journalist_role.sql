-- Jurnalis is an editorial capability/role overlay to preserve the existing users.role
-- CHECK constraint and avoid rebuilding users while dependent D1 tables reference it.
ALTER TABLE users ADD COLUMN is_journalist INTEGER NOT NULL DEFAULT 0 CHECK (is_journalist IN (0, 1));
ALTER TABLE news_articles ADD COLUMN author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE news_articles ADD COLUMN article_type TEXT NOT NULL DEFAULT 'news' CHECK (article_type IN ('news', 'journal', 'tips'));
CREATE INDEX IF NOT EXISTS idx_news_articles_author ON news_articles(author_user_id, updated_at DESC);
