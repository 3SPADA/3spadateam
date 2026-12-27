-- 0007_in_game_player_id.sql
-- Store the player's real ID from the selected game. It is not the 3SPADA user ID.
ALTER TABLE users ADD COLUMN in_game_player_id TEXT;
