-- What a game is about, read from its own page when it is added. Its card shows the drawing of that topic.
ALTER TABLE games ADD COLUMN topic TEXT NOT NULL DEFAULT '';
-- Where the result stands in the game's share text, learned from an example. It holds no result itself.
ALTER TABLE room_games ADD COLUMN rule TEXT CHECK(rule IS NULL OR length(rule)<=240);
ALTER TABLE suggestions ADD COLUMN rule TEXT CHECK(rule IS NULL OR length(rule)<=240);
ALTER TABLE suggestions ADD COLUMN lower INTEGER CHECK(lower IN (0,1));
