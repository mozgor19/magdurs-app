-- 4 Size It Up (0-500 puan) and 5 Minellion (0-210 blok). SQLite cannot change a CHECK, so the table is rebuilt.
CREATE TABLE scores_next(
 room TEXT NOT NULL,
 member TEXT NOT NULL,
 day TEXT NOT NULL CHECK(length(day)=10 AND date(day) IS NOT NULL AND date(day)=day),
 game INTEGER NOT NULL CHECK(game BETWEEN 0 AND 5),
 value INTEGER NOT NULL CHECK(value BETWEEN 0 AND CASE WHEN game<2 THEN 6 WHEN game<4 THEN 7000 WHEN game=4 THEN 500 ELSE 210 END),
 grid TEXT CHECK(grid IS NULL OR length(grid) BETWEEN 7 AND 49),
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
