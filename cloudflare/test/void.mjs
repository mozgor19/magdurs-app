// The owner removes a wrong result: rights, trace, lock, one group only, and the page.
import {chromium,devices} from 'playwright'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), day=new Date(Date.now()+10800000).toISOString().slice(0,10)
const room=id(),own=id(),a=id(),b=id(),c=id(),z=id()
async function post(token,action,p={},expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,action,day,...p})})
 const r=await res.json();assert.equal(res.status,expected,JSON.stringify([action,p,res.status,r]));return r
}
for(const [t,name] of [[a,'Ada'],[b,'Bora'],[c,'Can'],[z,'Zed']])await post(t,'register',{name,password:'1'.repeat(64)})
await post(a,'create',{title:'Deneme'});const enter=async t=>post(t,'join',{invite:(await post(a,'invite')).invite});await enter(b);await enter(c)
await post(b,'create',{room:own,title:'Kendi'})
const save=(t,game,score,code,where=room)=>post(t,'save',{room:where,game,score},code)
const of=(r,name,game=0)=>r.players.find(p=>p.name===name).scores[game]
await save(b,0,'5/6');await save(a,0,'4/6')
// Bora owns a group too. Removing there does not touch this one, and the friends' table stays as it was.
await post(b,'void',{room:own,target:'Bora',game:0});await save(b,0,'1/6',200,own)
assert.equal(of(await post(a,'read'),'Bora'),'5/6');assert.deepEqual((await post(a,'read')).voids,[]);await save(b,0,'1/6',409)
assert.equal(of(await post(b,'read',{room:own}),'Bora'),'1/6')
// Only the owner of this group, only an existing result, only a member.
for(const t of [b,c])await post(t,'void',{target:'Ada',game:0},409);await post(z,'void',{target:'Bora',game:0},409)
await post(a,'void',{target:'Can',game:0},409);await post(a,'void',{target:'Yok',game:0},409);await post(a,'void',{target:'Bora',game:7},400)
const before=(await post(c,'read')).version
let r=await post(a,'void',{target:'Bora',game:0});assert.deepEqual(r.voids,[{game:0,name:'Bora',by:'Ada',score:'5/6'}]);assert.equal(of(r,'Bora'),'');assert.notEqual(r.version,before)
await post(a,'void',{target:'Bora',game:0},409)
// Can has not played: he learns that it happened, not the value. Bora is locked out of the others again.
assert.deepEqual((await post(c,'read',{wait:before})).voids,[{game:0,name:'Bora',by:'Ada',score:''}])
r=await post(b,'read');assert.equal(r.voids[0].score,'5/6');assert.equal(of(r,'Ada'),'')
// One new entry, final again, and it does not reach the other group.
await save(b,0,'4/6');await save(b,0,'3/6',409);await save(b,0,'',409);assert.equal(of(await post(b,'read',{room:own}),'Bora'),'1/6')
assert.equal((await post(a,'stats')).players.find(p=>p.name==='Bora').all[0].average,4)
// Leaving and returning brings back this group's own result.
await post(b,'logout');await enter(b);assert.equal(of(await post(b,'read'),'Bora'),'4/6');await save(b,0,'2/6',409)
console.log('OK remove: owner only, this group only, trace, lock, one new entry')

const browser=await chromium.launch(), errors=[]
try{
 const open=async(o,token,name)=>{
  const x=await browser.newContext(o), p=await x.newPage()
  await x.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>{p.asked=d.message();d.accept()})
  await p.goto(base+'/manifest.webmanifest');await p.evaluate(([t,r,n])=>Object.assign(localStorage,{login:t,room:r,accountName:n,'clubs-v1':JSON.stringify([{room:r,title:'Deneme'}])}),[token,room,name])
  await p.goto(base);await p.waitForSelector('#tabs:visible');return p
 }
 await post(a,'save',{game:2,score:'900 m',grid:'🐟🦑🏮⬛🦑🤡🫧'});await post(b,'save',{game:2,score:'7000 m',grid:'🐟🦑🏮⬛🦑🤡🫧'})
 const o=await open(devices['iPhone 13'],a,'Ada');await o.click('#tabTable');const row=(p,name)=>p.locator('#rows tr[data-game="'+name+'"]')
 await row(o,'Krillion').locator('button').click();assert.equal(await o.locator('.details button').count(),2)
 await o.click('.details button[aria-label="Bora, Krillion skorunu sil"]');await o.waitForSelector('#voids:has-text("Bora, Krillion: 7000 m skorunu yönetici Ada sildi")')
 assert.match(o.asked,/Bora • Krillion • 7000 m/);assert.match(await row(o,'Krillion').locator('td[data-player=Bora]').innerText(),/silindi/)
 assert(await o.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 if(process.env.SHOTS){await o.waitForTimeout(3700);await o.screenshot({path:process.env.SHOTS+'/60-silindi.png',fullPage:true})}
 // Bora is told and enters the right one. No button for him.
 const p=await open(devices['iPhone 13'],b,'Bora');await p.locator('article button:last-child').nth(2).click();await p.waitForSelector('#content form p:has-text("önceki skorunu (7000 m) sildi")')
 if(process.env.SHOTS){await p.waitForTimeout(200);await p.screenshot({path:process.env.SHOTS+'/61-yeniden.png'})}
 await p.fill('#score','70');await p.click('form button.dark');await p.click('#sure');await p.waitForSelector('#modal',{state:'hidden'});await p.click('#tabTable')
 await row(p,'Krillion').locator('button').click();await p.waitForSelector('.details');assert.equal(await p.locator('.details button').count(),0);assert.match(await row(p,'Krillion').locator('td.self').innerText(),/700\s+yeniden girdi/)
 const v=await open(devices['iPhone 13'],c,'Can');await v.click('#tabTable');await v.waitForSelector('#voids:has-text("Bora, Krillion skorunu yönetici Ada sildi")');assert(!(await v.textContent('#table')).includes('7000'))
 // Yesterday can be looked at, not filled in: not by the page, not by a text, not past the page.
 await p.click('#tabPlay');await p.click('#prev');await p.waitForFunction(()=>day!==today()&&me);const yesterday=await p.evaluate(()=>day)
 assert.equal(await p.locator('article button:last-child:disabled:text-is("Girilmedi")').count(),6);assert.equal(await p.isVisible('#quick'),false);assert.match(await p.textContent('#quickBar'),/Geçmiş günlere/)
 for(const f of ["edit(0)","review('Wordle Türkçe 1 4/6')"]){await p.evaluate(f);await p.waitForSelector('#toast:has-text("yalnızca bugüne")');assert.equal(await p.isVisible('#modal'),false)}
 if(process.env.SHOTS){await p.waitForTimeout(3700);await p.screenshot({path:process.env.SHOTS+'/80-dun.png'})}
 for(const score of ['4/6',''])assert.match(await post(b,'save',{day:yesterday,game:1,score},409),/yalnızca bugüne/)
 assert.equal(of(await post(b,'read',{day:yesterday}),'Bora',1),'');await post(z,'save',{day:yesterday,game:1,score:'4/6'},403)
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.leader')].map(x=>x.textContent)),Array(6).fill('👑 Lider: —'))
 await p.click('#next');await p.waitForFunction(()=>day===today()&&me);assert.match(await p.locator('.leader').nth(1).textContent(),/🔒/);await p.locator('article button:last-child').nth(1).click();await p.waitForSelector('#score');await p.click('#close')
 assert.deepEqual(errors,[])
 console.log('OK past days: look only, on the page and on the server')
 console.log('OK page: remove, trace, told, entered again, no value for who has not played')
}finally{await browser.close()}
