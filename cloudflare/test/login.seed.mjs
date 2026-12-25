// A group from before accounts existed, with an owner known only by browser key.
import {createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
const secret=readFileSync(process.argv[2],'utf8').match(/INSTANCE_SECRET=(\w+)/)[1]
const room='a'.repeat(32), token='b'.repeat(32), owner='c'.repeat(32)
const session=createHmac('sha256',secret).update('session:'+room+':'+token).digest('hex')
console.log(`INSERT INTO admins(slug) VALUES('patron');
INSERT INTO rooms(id,title,owner) VALUES('${room}','Eski','${owner}');
INSERT INTO members(room,id,session,name,slug) VALUES('${room}','${owner}','${session}','Mustafa','mustafa');
INSERT INTO scores(room,member,day,game,value) VALUES('${room}','${owner}','2026-01-01',0,3);`)
