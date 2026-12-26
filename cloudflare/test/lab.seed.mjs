// Three groups with made-up results: a long one, one two days old and one with a single player.
import {createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {example} from '../public/lab-math.js'
const secret=readFileSync(process.argv[2],'utf8').match(/INSTANCE_SECRET=(\w+)/)[1], hex=c=>c.repeat(32)
const day=n=>new Date(Date.now()+10800000-n*86400000).toISOString().slice(0,10)
const session=(room,t)=>createHmac('sha256',secret).update('session:'+room+':'+t).digest('hex')
const people=[['1','Ada Uzunisimli'],['2','Bora'],['3','Can'],['4','Defne']], games=[0,1,2,3,4,5].map(id=>({id,lower:null})).concat([{id:100,lower:1},{id:101,lower:0},{id:102,lower:0}])
const out=["INSERT INTO games(id,site,url,lang) VALUES(100,'bir.example.com','https://bir.example.com/','tr'),(101,'iki.example.com','https://iki.example.com/','tr'),(102,'uc.example.com','https://uc.example.com/','tr');"]
const group=(room,title,who,days)=>{
 out.push(`INSERT INTO rooms(id,title,owner) VALUES('${room}','${title}','${hex('1')}');`)
 for(const [n,name] of who)out.push(`INSERT INTO members(room,id,session,name,slug) VALUES('${room}','${hex(n)}','${session(room,hex(n+'b').slice(0,32))}','${name}','${name.toLowerCase()}');`)
 out.push(`INSERT INTO room_games(room,game,member,title,lower) VALUES('${room}',100,'${hex('1')}','Satranç Bulmacası',1),('${room}',101,'${hex('1')}','Vexle Daily',0),('${room}',102,'${hex('1')}','Yönü belirsiz',NULL);`)
 const rows=days?example(games,days,7).rows.filter(r=>r[0]<who.length).map(r=>[r[0],days-r[2],r[1],r[3],r[4]]):[]
 // Today: Bora and Can have played Wordle TR, Ada has played only Krillion.
 if(who.length>2)rows.push([1,0,0,2,null],[2,0,0,3,null],[1,0,2,5000,null],[0,0,2,6000,null])
 for(let i=0;i<rows.length;i+=200)out.push('INSERT INTO scores(room,member,game,day,value,outof) VALUES'+rows.slice(i,i+200).map(([p,d,g,v,o])=>`('${room}','${hex(who[p][0])}',${g},'${day(d)}',${v},${o??'NULL'})`).join(',')+';')
}
group(hex('a'),'Uzun',people,45);group(hex('c'),'Yeni',people.slice(0,3),2);group(hex('d'),'Tek',people.slice(0,1),3)
console.log(out.join('\n'))
