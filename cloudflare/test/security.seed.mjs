// Sign-ins of different age and a membership from before accounts, which no request can create.
import {createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
const key=readFileSync(process.argv[2],'utf8').match(/INSTANCE_SECRET=(\w+)/)[1], sign=t=>createHmac('sha256',key).update(t).digest('hex')
const h=c=>c.repeat(32), password=sign('password:admin:'+'9'.repeat(64))
console.log(`INSERT INTO accounts(id,name,slug,secret) VALUES('${h('1')}','admin','admin','${password}'),('${h('2')}','Eskiden','eskiden','${sign('password:eskiden:'+'1'.repeat(64))}');
INSERT INTO rooms(id,title,owner) VALUES('${h('a')}','Eski','${h('c')}');
INSERT INTO members(room,id,session,name,slug) VALUES('${h('a')}','${h('c')}','${sign('session:'+h('a')+':'+h('b'))}','Eski','eski');
${[['3','1',11,0],['4','1',13,0],['5','2',24*89,24*89],['6','2',24*200,24*91]].map(([t,a,made,seen])=>`INSERT INTO logins(hash,account,created,seen) VALUES('${sign('login:'+h(t))}','${h(a)}',unixepoch()-${made*3600},unixepoch()-${seen*3600});`).join('\n')}`)
