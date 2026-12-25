CREATE TABLE group_limits (
  day TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  total INTEGER NOT NULL CONSTRAINT daily_group_limit CHECK(total BETWEEN 1 AND 3),
  PRIMARY KEY(day,fingerprint)
) STRICT;
