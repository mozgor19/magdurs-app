-- Games that a group adds by link. The six built-in ones keep the numbers 0-5, the others start at 100.
CREATE TABLE games(
 id INTEGER PRIMARY KEY CHECK(id>=100),
 site TEXT NOT NULL UNIQUE,
 url TEXT NOT NULL CHECK(length(url)<=300 AND (url LIKE 'https://%' OR url LIKE 'http://%')),
 lang TEXT NOT NULL DEFAULT ''
) STRICT;
-- The name and who wins belong to the group. lower: 1 the smallest result wins, 0 the biggest, NULL not known until the first result.
CREATE TABLE room_games(
 room TEXT NOT NULL,
 game INTEGER NOT NULL REFERENCES games(id),
 member TEXT NOT NULL,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 40),
 lower INTEGER CHECK(lower IN (0,1)),
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(room,game),
 FOREIGN KEY(room,member) REFERENCES members(room,id) ON DELETE CASCADE
) STRICT;
CREATE TRIGGER room_game_insert AFTER INSERT ON room_games BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER room_game_change AFTER UPDATE ON room_games BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER room_game_delete AFTER DELETE ON room_games BEGIN
 UPDATE rooms SET version=version+1 WHERE id=OLD.room;
END;
-- For an added game value is in hundredths, -1 is a miss (X), and outof is the 6 of "4/6".
CREATE TABLE scores_next(
 room TEXT NOT NULL,
 member TEXT NOT NULL,
 day TEXT NOT NULL CHECK(length(day)=10 AND date(day) IS NOT NULL AND date(day)=day),
 game INTEGER NOT NULL CHECK(game BETWEEN 0 AND 5 OR game>=100),
 value INTEGER NOT NULL CHECK(CASE WHEN game>=100 THEN value BETWEEN -1 AND 999999999
  ELSE value BETWEEN 0 AND CASE WHEN game<2 THEN 6 WHEN game<4 THEN 7000 WHEN game=4 THEN 500 ELSE 210 END END),
 grid TEXT CHECK(grid IS NULL OR length(grid) BETWEEN 1 AND 200),
 outof INTEGER CHECK(outof IS NULL OR game>=100 AND outof BETWEEN 1 AND 9999999),
 PRIMARY KEY(room,member,day,game),
 FOREIGN KEY(room,member) REFERENCES members(room,id) ON DELETE CASCADE
) STRICT;
INSERT INTO scores_next(room,member,day,game,value,grid) SELECT room,member,day,game,value,grid FROM scores;
DROP TABLE scores;
ALTER TABLE scores_next RENAME TO scores;
CREATE TRIGGER score_insert AFTER INSERT ON scores BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER score_change AFTER UPDATE ON scores BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER score_delete AFTER DELETE ON scores BEGIN
 UPDATE rooms SET version=version+1 WHERE id=OLD.room;
END;
-- A suggestion may be only a name. note says why its link could not become a game.
CREATE TABLE suggestions_next(
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 room TEXT NOT NULL,
 member TEXT NOT NULL,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 40),
 url TEXT CHECK(url IS NULL OR length(url)<=300 AND (url LIKE 'https://%' OR url LIKE 'http://%')),
 note TEXT CHECK(note IS NULL OR length(note)<=160),
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(room,url),
 FOREIGN KEY(room,member) REFERENCES members(room,id) ON DELETE CASCADE
) STRICT;
INSERT INTO suggestions_next(id,room,member,title,url,created) SELECT id,room,member,title,url,created FROM suggestions ORDER BY rowid;
DROP TABLE suggestions;
ALTER TABLE suggestions_next RENAME TO suggestions;
CREATE TRIGGER suggestion_insert AFTER INSERT ON suggestions BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER suggestion_delete AFTER DELETE ON suggestions BEGIN
 UPDATE rooms SET version=version+1 WHERE id=OLD.room;
END;
