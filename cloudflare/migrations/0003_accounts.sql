-- Username and password accounts. secret is an HMAC of a key the browser derives from the password.
CREATE TABLE accounts(
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 24),
 slug TEXT NOT NULL UNIQUE,
 secret TEXT NOT NULL CHECK(length(secret)=64)
) STRICT;
-- One row per signed in browser.
CREATE TABLE logins(
 hash TEXT PRIMARY KEY CHECK(length(hash)=64),
 account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE
) STRICT;
-- Accounts allowed to reset a forgotten password. Filled by hand, never through the API.
CREATE TABLE admins(slug TEXT PRIMARY KEY) STRICT;
CREATE TABLE attempts(
 day TEXT NOT NULL,
 fingerprint TEXT NOT NULL,
 total INTEGER NOT NULL,
 PRIMARY KEY(day,fingerprint)
) STRICT;
-- NULL for members who joined before accounts existed. They keep using members.session.
ALTER TABLE members ADD COLUMN account TEXT;
CREATE UNIQUE INDEX one_account ON members(room,account) WHERE revoked=0 AND account IS NOT NULL;
CREATE INDEX account_rooms ON members(account) WHERE account IS NOT NULL;
