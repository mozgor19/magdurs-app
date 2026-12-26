// Results of yesterday, which no request can write any more.
import {createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
const secret=readFileSync(process.argv[2],'utf8').match(/INSTANCE_SECRET=(\w+)/)[1], room='a'.repeat(32)
const day=n=>new Date(Date.now()+10800000-n*86400000).toISOString().slice(0,10), hex=c=>c.repeat(32)
const session=t=>createHmac('sha256',secret).update('session:'+room+':'+t).digest('hex')
console.log(`INSERT INTO rooms(id,title,owner) VALUES('${room}','Dün','${hex('1')}');
${[['1','Ada'],['2','Bora'],['3','Can']].map(([n,name])=>`INSERT INTO members(room,id,session,name,slug) VALUES('${room}','${hex(n)}','${session(hex(n+'b').slice(0,32))}','${name}','${name.toLowerCase()}');`).join('\n')}
INSERT INTO games(id,site,url,lang) VALUES(100,'ornek.example.com','https://ornek.example.com/','tr');
INSERT INTO room_games(room,game,member,title,lower) VALUES('${room}',100,'${hex('1')}','Örnek',0);
INSERT INTO scores(room,member,day,game,value,grid) VALUES('${room}','${hex('1')}','${day(1)}',0,3,'⬛🟨⬛⬛⬛
🟨🟩⬛🟩⬛
🟩🟩🟩🟩🟩'),('${room}','${hex('2')}','${day(1)}',0,5,NULL),('${room}','${hex('2')}','${day(1)}',100,125000,NULL),('${room}','${hex('1')}','${day(0)}',0,4,NULL),('${room}','${hex('1')}','${day(0)}',100,90000,NULL);
INSERT INTO voids(room,member,day,game,value,owner) VALUES('${room}','${hex('2')}','${day(1)}',2,7000,'${hex('1')}'),('${room}','${hex('2')}','${day(0)}',2,6000,'${hex('1')}');`)
