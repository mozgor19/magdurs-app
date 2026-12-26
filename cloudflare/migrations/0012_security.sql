-- A sign-in ends by itself: 90 days without a visit, for the admin 12 hours after signing in. Every check reads the view.
ALTER TABLE logins ADD COLUMN created INTEGER NOT NULL DEFAULT 0;
ALTER TABLE logins ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
UPDATE logins SET created=unixepoch(),seen=unixepoch();
CREATE VIEW live_logins AS SELECT l.hash,l.account,l.seen FROM logins l JOIN accounts a ON a.id=l.account
 WHERE l.seen>unixepoch()-7776000 AND (l.created>unixepoch()-43200 OR a.slug NOT IN (SELECT slug FROM admins));
-- Browser keys from before accounts stop working where the membership belongs to an account.
UPDATE members SET session=lower(hex(randomblob(32))) WHERE account IS NOT NULL AND revoked=0;
-- Every group keeps the address it was given itself. games.url was shared by all of them.
ALTER TABLE room_games ADD COLUMN url TEXT;
UPDATE room_games SET url=(SELECT url FROM games WHERE id=room_games.game);
-- What the admin did, and failed attempts to sign in as the admin.
CREATE TABLE audit(
 id INTEGER PRIMARY KEY,
 at INTEGER NOT NULL,
 action TEXT NOT NULL,
 note TEXT NOT NULL CHECK(length(note)<=200)
) STRICT;
