// Weekly and all-time standings, today's lock, and the page itself. Results are made up.
import {chromium,devices} from 'playwright'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex')
const at=n=>new Date(Date.now()+10800000-n*86400000).toISOString().slice(0,10)
const today=at(0), weekday=(new Date(today+'T00:00Z').getUTCDay()+6)%7, monday=at(weekday)
async function post(body,expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({day:today,...body})})
 const r=await res.json();assert.equal(res.status,expected,JSON.stringify([body.action,res.status,r]));return r
}
const room=id(),a=id(),b=id(),c=id()
for(const [token,name] of [[a,'Ada'],[b,'Bora'],[c,'Can']])await post({action:'register',token,name,password:'1'.repeat(64)})
await post({action:'create',room,token:a,title:'Deneme'})
for(const token of [b,c])await post({action:'join',room,token,invite:(await post({action:'invite',room,token:a})).invite})
const save=(token,day,game,score)=>post({action:'save',room,token,day,game,score})
const stats=async token=>{const r=await post({action:'stats',room,token});return {...r,of:n=>r.players.find(p=>p.name===n)}}
await post({action:'stats',room,token:id()},403)
// Two older days: Bora wins one, both win the other. A missed Wordle never wins.
await save(a,at(10),0,'4/6');await save(b,at(10),0,'2/6');await save(c,at(10),0,'X/6')
await save(a,at(9),0,'3/6');await save(b,at(9),0,'3/6')
await save(a,at(9),2,'900 m');await save(b,at(9),2,'2600 m')
await save(c,at(8),1,'X/6')
await save(a,at(9),4,'412 puan');await save(b,at(9),4,'388 puan');await save(a,at(9),5,'87 blok')
// Today: Can beats everyone, but Ada must not learn that before playing.
await save(c,today,0,'1/6');await save(b,today,0,'5/6')
let s=await stats(a)
assert.deepEqual([s.today,s.from,s.since],[today,monday,'2026-01-01'])
assert.deepEqual(s.of('Ada').all[0],{wins:1,played:2,average:3.5})
assert.deepEqual(s.of('Bora').all[0],{wins:2,played:2,average:2.5})
assert.deepEqual(s.of('Can').all[0],{wins:0,played:1,average:7})
assert.deepEqual(s.of('Can').all[1],{wins:0,played:1,average:7})
assert.deepEqual(s.of('Bora').all[2],{wins:1,played:1,average:2600})
assert.deepEqual([4,5].map(i=>s.of('Ada').all[i]),[{wins:1,played:1,average:412},{wins:1,played:1,average:87}])
assert.deepEqual(s.of('Bora').all[4],{wins:0,played:1,average:388})
assert.deepEqual(s.of('Can').week[0],{wins:0,played:0,average:null})
await save(a,today,0,'4/6');s=await stats(a)
assert.deepEqual(s.of('Can').week[0],{wins:1,played:1,average:1})
assert.deepEqual(s.of('Can').all[0],{wins:1,played:2,average:4})
assert.deepEqual(s.of('Ada').week[0],{wins:0,played:1,average:4})
await save(a,today,2,'0 m');assert.equal((await stats(a)).of('Ada').week[2].wins,1)
const chief=id();await post({action:'register',token:chief,name:'Admin',password:'1'.repeat(64)});await post({action:'remove',room,token:chief,boss:true,target:'Can'})
s=await stats(a);assert.equal(s.players.length,2);assert.equal(s.of('Ada').week[0].wins,1)
await post({action:'stats',room,token:c},403)
await post({action:'join',room,token:c,invite:(await post({action:'invite',room,token:a})).invite})
console.log('OK weekly and all-time totals, ties, missed Wordle, today locked, removal')

const browser=await chromium.launch(), errors=[]
try{
 const open=async o=>{
  const x=await browser.newContext(o), p=await x.newPage()
  await x.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message))
  await p.goto(base+'/manifest.webmanifest');await p.evaluate(([t,r])=>Object.assign(localStorage,{login:t,room:r,accountName:'Ada','clubs-v1':JSON.stringify([{room:r,title:'Deneme'}])}),[a,room])
  await p.goto(base);await p.waitForSelector('#tabs:visible');return p
 }
 const p=await open(devices['iPhone 13'])
 const shot=(p,n)=>process.env.SHOTS&&p.screenshot({path:process.env.SHOTS+'/'+n+'.png',fullPage:true})
 assert.equal(await p.isVisible('#stats'),false)
 await p.click('#tabStats');await p.waitForSelector('.board[data-game="3"]')
 assert.equal(await p.isVisible('#cards'),false);assert.equal(await p.isVisible('#whatsapp'),false)
 const first=i=>p.locator('.board .first').nth(i).textContent()
 assert.equal(await first(3),'👑 Haftanın lideri: Ada');await shot(p,'1-hafta')
 await p.click('#all')
 // Ada has five wins in total, Bora three.
 assert.equal(await first(0),'👑 Genel lider: Ada')
 assert.match(await p.locator('.board[data-game="4"]').innerText(),/Ort\. 412 puan/);assert.match(await p.locator('.board[data-game="5"]').innerText(),/Ort\. 87 blok/);assert.equal(await first(1),'👑 Genel lider: Bora');assert.equal(await first(2),'👑 Genel lider: —')
 assert.equal(await p.locator('.board[data-game="0"] .rank').first().innerText().then(t=>t.replace(/\s+/g,' ')),'Bora 2 birincilik Ort. 3,3 3 gün')
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(p,'2-genel')
 // A new score updates the open page, and the back button returns to the games.
 await save(b,today,2,'5000 m');await p.click('#week')
 await p.waitForFunction(()=>document.querySelector('.board[data-game="2"] .first').textContent.includes('Bora'),null,{timeout:15000})
 await p.goBack();await p.waitForSelector('#cards:visible');assert.equal(await p.isVisible('#stats'),false)
 await p.click('#tabStats');await p.waitForSelector('#boards:visible');await p.click('#tabPlay');await p.waitForSelector('#cards:visible');await shot(p,'3-oyunlar')
 // A reload stays on the page, and the games are still one step back.
 await p.click('#tabStats');await p.waitForSelector('.board[data-game="3"]')
 await p.reload();await p.waitForSelector('.board[data-game="3"]');assert.equal(await p.isVisible('#cards'),false)
 await p.click('#tabTable');await p.waitForSelector('#rows td');assert.equal(await p.isVisible('#stats'),false);await p.reload();await p.waitForSelector('#rows td')
 await p.click('#tabIdeas');await p.waitForSelector('#ideas:visible');await p.goBack();await p.waitForSelector('#cards:visible')
 for(const [tab,box] of [['Table','#table'],['Ideas','#ideas'],['Stats','#stats'],['Play','#play']]){
  await p.click('#tab'+tab);await p.waitForSelector(box+':visible')
  assert.deepEqual(await p.evaluate(()=>['play','table','ideas','stats'].filter(i=>!document.getElementById(i).hidden).map(i=>'#'+i)),[box]);assert.equal(await p.locator('#tabs [aria-pressed=true]').count(),1)
 }
 const d=await open({viewport:{width:1280,height:850}});await d.click('#tabStats');await d.click('#all');await d.waitForSelector('.board[data-game="3"]');await shot(d,'4-masaustu')
 assert.deepEqual(errors,[])
 console.log('OK statistics page: tabs, back button, live update')
}finally{await browser.close()}
