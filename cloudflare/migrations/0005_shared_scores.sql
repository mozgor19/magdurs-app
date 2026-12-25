-- A score counts in every group of the account. Fill in the ones entered before that rule.
INSERT OR IGNORE INTO scores(room,member,day,game,value,grid)
 SELECT t.room,t.id,s.day,s.game,s.value,s.grid FROM scores s
 JOIN members f ON f.room=s.room AND f.id=s.member AND f.revoked=0
 JOIN members t ON t.account=f.account AND t.revoked=0 AND t.room<>f.room;
