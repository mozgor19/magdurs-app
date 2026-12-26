-- Game links that members suggest to their group.
CREATE TABLE suggestions(
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 room TEXT NOT NULL,
 member TEXT NOT NULL,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 40),
 url TEXT NOT NULL CHECK(length(url)<=300 AND (url LIKE 'https://%' OR url LIKE 'http://%')),
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(room,url),
 FOREIGN KEY(room,member) REFERENCES members(room,id) ON DELETE CASCADE
) STRICT;
CREATE TRIGGER suggestion_insert AFTER INSERT ON suggestions BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER suggestion_delete AFTER DELETE ON suggestions BEGIN
 UPDATE rooms SET version=version+1 WHERE id=OLD.room;
END;
