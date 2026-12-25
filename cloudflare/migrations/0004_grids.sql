-- Emoji rows from the game's own share text. NULL when the score was typed by hand.
ALTER TABLE scores ADD COLUMN grid TEXT CHECK(grid IS NULL OR length(grid) BETWEEN 7 AND 35);
