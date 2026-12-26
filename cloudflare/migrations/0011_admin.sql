-- The admin account (table admins) manages every group without being a player in any. A group's founder only invites.
-- What the admin did to a result. For 'added' value is the new one, otherwise the one that was there before.
ALTER TABLE voids ADD COLUMN kind TEXT NOT NULL DEFAULT 'removed' CHECK(kind IN ('removed','changed','added'));
-- Added by the admin, who has no place among the members.
ALTER TABLE room_games ADD COLUMN boss INTEGER NOT NULL DEFAULT 0 CHECK(boss IN (0,1));
ALTER TABLE suggestions ADD COLUMN boss INTEGER NOT NULL DEFAULT 0 CHECK(boss IN (0,1));
