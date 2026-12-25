CREATE TABLE rooms(
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 24),
 owner TEXT NOT NULL CHECK(length(owner)=32),
 version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0),
 invite TEXT CHECK(invite IS NULL OR length(invite)=64),
 expires INTEGER,
 CHECK((invite IS NULL)=(expires IS NULL))
) STRICT;
CREATE TABLE members(
 room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 id TEXT NOT NULL CHECK(length(id)=32),
 session TEXT NOT NULL CHECK(length(session)=64),
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 24),
 slug TEXT NOT NULL,
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 PRIMARY KEY(room,id), UNIQUE(room,session)
) STRICT;
CREATE UNIQUE INDEX unique_member ON members(room,slug) WHERE revoked=0;
CREATE TABLE scores(
 room TEXT NOT NULL,
 member TEXT NOT NULL,
 day TEXT NOT NULL CHECK(length(day)=10 AND date(day) IS NOT NULL AND date(day)=day),
 game INTEGER NOT NULL CHECK(game BETWEEN 0 AND 3),
 value INTEGER NOT NULL CHECK((game<2 AND value BETWEEN 0 AND 6) OR
                                (game>=2 AND value BETWEEN 0 AND 7000)),
 PRIMARY KEY(room,member,day,game),
 FOREIGN KEY(room,member) REFERENCES members(room,id) ON DELETE CASCADE
) STRICT;

-- Consumption is part of the qualifying INSERT, including rollback on name conflict.
CREATE TRIGGER member_join AFTER INSERT ON members BEGIN
 UPDATE rooms SET invite=NULL,expires=NULL,version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER member_update AFTER UPDATE ON members BEGIN
 UPDATE rooms SET version=version+1,
 invite=CASE WHEN NEW.revoked=1 THEN NULL ELSE invite END,
 expires=CASE WHEN NEW.revoked=1 THEN NULL ELSE expires END WHERE id=NEW.room;
END;
CREATE TRIGGER score_insert AFTER INSERT ON scores BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER score_change AFTER UPDATE ON scores BEGIN
 UPDATE rooms SET version=version+1 WHERE id=NEW.room;
END;
CREATE TRIGGER score_delete AFTER DELETE ON scores BEGIN
 UPDATE rooms SET version=version+1 WHERE id=OLD.room;
END;
