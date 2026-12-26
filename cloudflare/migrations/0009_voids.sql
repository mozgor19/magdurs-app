-- Wrong results that a group's owner removed. The trace stays, so nobody's result disappears quietly.
CREATE TABLE voids(
 id INTEGER PRIMARY KEY,
 room TEXT NOT NULL,
 member TEXT NOT NULL,
 day TEXT NOT NULL,
 game INTEGER NOT NULL,
 value INTEGER NOT NULL,
 outof INTEGER,
 owner TEXT NOT NULL,
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 FOREIGN KEY(room,member) REFERENCES members(room,id) ON DELETE CASCADE
) STRICT;
CREATE INDEX void_day ON voids(room,day);
