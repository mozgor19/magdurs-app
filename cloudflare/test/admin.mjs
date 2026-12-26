// The admin account: every group, every score, every day, without being a player. A founder only invites.
import {chromium,devices} from 'playwright'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), at=n=>new Date(Date.now()+10800000-n*86400000).toISOString().slice(0,10), day=at(0)
const [one,two,a,b,c,k]=Array.from({length:6},id)
async function post(token,action,p={},expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:one,token,action,day,...p})})
 const r=await res.json();assert.equal(res.status,expected,JSON.stringify([action,res.status,r]));return r
}
const boss=(action,p={},code)=>post(k,action,{boss:true,...p},code)
const of=(r,name,i=0)=>r.players.find(p=>p.name===name).scores[i]
for(const [t,name] of [[a,'Ada'],[b,'Bora'],[c,'Can'],[k,'Admin']])await post(t,'register',{name,password:'1'.repeat(64)})
await post(a,'create',{title:'Bir'});await post(b,'create',{room:two,title:'İki'})
const enter=async(who,by,room)=>post(who,'join',{room,invite:(await post(by,'invite',{room})).invite})
await enter(b,a,one);await enter(c,b,two)
// Founders invite to their own group and nothing else.
await post(b,'invite',{},403);await post(a,'invite',{room:two},403);await post(b,'cancel',{},403);await post(a,'cancel')
for(const claim of [{},{boss:true}]){
 await post(a,'remove',{target:'Bora',...claim},403);await post(a,'group',{title:'Olmaz',...claim},403)
 for(const action of ['void','set'])await post(a,action,{target:'Bora',game:0,score:'1/6',...claim},409)
 await post(a,'read',{room:two,...claim},403);await post(a,'stats',{room:two,...claim},403)
}
for(const action of ['overview','deletegroup','deleteaccount','reset'])await post(a,action,{room:two,name:'Can',password:'2'.repeat(64)},403)
let r=await post(b,'read');assert.deepEqual([r.founder,r.admin,r.boss],['Ada',false,undefined]);assert.deepEqual([(await post(a,'read')).admin,(await post(b,'read',{room:two})).founder],[true,'Bora'])
// The admin opens every group, sees today without having played, and is no player.
const all=await post(k,'account');assert.deepEqual([all.admin,all.rooms.map(g=>g.title).sort()],[true,['Bir','İki']])
await post(k,'read',{},403)
await post(b,'save',{game:0,score:'5/6',grid:''});r=await boss('read');assert.deepEqual([r.boss,r.admin,r.players.map(p=>[p.name,p.me]),of(r,'Bora')],[true,true,[['Ada',false],['Bora',false]],'5/6'])
assert.equal((await boss('stats')).players.find(p=>p.name==='Bora').all[0].played,1);assert.equal(of(await post(a,'read'),'Bora'),'')
for(const action of ['save','create','join','rename','logout'])await boss(action,{game:0,score:'1/6',title:'X',name:'X',invite:'0'.repeat(48)},403)
await post(k,'join',{invite:(await post(a,'invite')).invite},409);await boss('invite');await boss('cancel')
// Correct and add: any day, every group of the player, a trace for everybody.
r=await boss('set',{target:'Bora',game:0,score:'2/6'});assert.equal(of(r,'Bora'),'2/6');assert.deepEqual(r.voids,[{game:0,name:'Bora',by:'',kind:'changed',score:'5/6'}])
assert.equal(of(await post(b,'read',{room:two}),'Bora'),'2/6');assert.deepEqual((await post(a,'read')).voids,[{game:0,name:'Bora',by:'',kind:'changed',score:''}])
await post(b,'save',{game:0,score:'1/6',grid:''},409);assert.equal((await boss('set',{target:'Bora',game:0,score:'2/6'})).voids.length,1)
const past=at(3);r=await boss('set',{day:past,target:'Ada',game:2,score:'900 m'});assert.deepEqual([of(r,'Ada',2),r.voids[0].kind],['900 m','added'])
assert.equal(of(await post(b,'read',{day:past}),'Ada',2),'900 m');r=await boss('void',{day:past,target:'Ada',game:2});assert.equal(of(r,'Ada',2),'');await boss('set',{target:'Yok',game:0,score:'1/6'},409);await boss('set',{target:'Ada',game:0,score:'9/6'},400)
// Games and suggestions of others. What the admin adds belongs to no player.
r=await post(b,'suggest',{url:'https://deneme.example.com/',title:'Deneme',result:'4/6'})
if(r.suggestions.length)r=await boss('adopt',{id:r.suggestions[0].id});const game=r.games[0].id
r=await boss('set',{target:'Ada',game,score:'3/6'});assert.equal(r.players.find(p=>p.name==='Ada').extra[game]?.score??r.players.find(p=>p.name==='Ada').extra[game]?.[0],'3/6')
await post(a,'drop',{game},409);await boss('tune',{game,lower:0});r=await boss('drop',{game});assert.equal(r.games.length,0)
r=await boss('suggest',{title:'Adminin önerisi'});assert.deepEqual([r.suggestions[0].by,r.suggestions[0].mine],['admin',false]);r=await post(a,'read');assert.deepEqual([r.suggestions[0].by,r.suggestions[0].mine],['admin',false])
await post(a,'unsuggest',{id:r.suggestions[0].id},409);await boss('unsuggest',{id:r.suggestions[0].id})
assert.equal((await boss('group',{title:'Yeni ad'})).title,'Yeni ad')
// A name is only what the table shows: no rights with it, and nobody may be called like the admin.
for(const name of ['admin','Admin','ADMIN','Admın',' admin '])await post(b,'rename',{name},409)
await post(id(),'register',{name:'ADMIN',password:'3'.repeat(64)},409)
await post(b,'rename',{name:'Admin Bora'});await post(b,'read',{boss:true});await post(b,'void',{target:'Ada',game:0,boss:true},409);await post(b,'overview',{},403);assert.equal((await post(b,'account')).admin,false);await post(b,'rename',{name:'Bora'})
console.log('OK admin: rights, no lock, not a player, correct, add, any day; founders only invite')

const browser=await chromium.launch(), errors=[]
try{
 const open=async(token,name)=>{
  const x=await browser.newContext(devices['iPhone 13']), p=await x.newPage()
  await x.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept(d.type()==='prompt'?p.answer:undefined))
  await p.goto(base+'/manifest.webmanifest');await p.evaluate(([t,n,r])=>Object.assign(localStorage,{login:t,accountName:n,...(r?{room:r}:{})}),[token,name,token===k?'':one])
  await p.goto(base);return p
 }
 const shot=async(p,n)=>{if(process.env.SHOTS){await p.waitForTimeout(200);await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})}}
 const p=await open(k,'Admin');await p.waitForFunction(()=>localStorage.accountAdmin==='1');await p.click('#profile')
 await p.waitForSelector('#allUsers div:has-text("Bora"):has-text("İki")');assert.equal(await p.locator('#allGroups>div').count(),2);assert.equal(await p.locator('#allUsers>div').count(),3);await shot(p,'90-admin')
 await p.click('button[aria-label="Yeni ad: Aç"]');await p.waitForSelector('#tabs:visible');await p.waitForFunction(()=>boss);await shot(p,'91-admin-oyunlar')
 assert.equal(await p.locator('article button:text-is("Skorlar")').count(),6);await p.locator('article button:text-is("Skorlar")').first().click();await shot(p,'92-admin-skorlar')
 await p.click('button[aria-label="Ada: Ekle"]');await p.fill('#right','olmadı');await p.click('form button.dark');await p.waitForSelector('#error:has-text("skor bulamadım")')
 await p.fill('#right','Wordle Türkçe 1 4/6');await shot(p,'93-admin-ekle');await p.click('form button.dark');await p.waitForSelector('#allScores div:has-text("Ada"):has-text("4/6")');await p.click('#close')
 await p.click('#tabTable');await p.waitForSelector('#voids:has-text("Ada, Wordle TR skorunu admin ekledi")');await p.waitForSelector('#voids:has-text("skorunu admin düzeltti. Eskisi: 5/6")');await p.waitForTimeout(3700);await shot(p,'94-admin-tablo')
 await p.click('#prev');await p.waitForFunction(()=>day!==today()&&players.length);await p.click('#tabPlay');assert.equal(await p.locator('article button:text-is("Skorlar"):enabled').count(),6)
 await p.click('#group');await p.waitForSelector('#founder:has-text("kurucusu: Ada")');await shot(p,'95-admin-grup')
 await p.getByText('Bora · Erişimi kaldır').click();await p.waitForFunction(()=>players.length===1);if(await p.isVisible('#modal'))await p.click('#close')
 // The founder's page: name of the founder, the invitation, no management.
 const f=await open(a,'Ada');await f.waitForSelector('#tabs:visible');await f.click('#roomName');assert.match(await f.textContent('#founder'),/Ada/);await shot(f,'96-kurucu');assert.equal(await f.locator('#content :text("Erişimi kaldır"),#content :text("tamamen sil"),#content :text("adını değiştir")').count(),0);assert.equal(await f.locator('#cancelInvite').count(),1);await f.click('#close')
 assert.equal(await f.isVisible('#invite'),true);await f.click('#profile');assert.equal(await f.isVisible('#resetPass'),false);assert.equal(await f.locator('.manage').count(),0)
 for(const x of [p,f])assert(await x.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 // Deleting asks for the group's name. A deleted account can no longer sign in, its group stays for the admin.
 await p.click('#profile');await p.waitForSelector('#allGroups>div');p.answer='yanlış';await p.click('button[aria-label="Yeni ad: Sil"]');await p.waitForTimeout(300);assert.equal((await post(k,'overview')).groups.length,2)
 await p.click('button[aria-label="Can: Sil"]');await p.waitForFunction(()=>document.querySelectorAll('#allUsers>div').length===2);await post(c,'account',{},401)
 // If it was the open one, the page goes straight on to the next group.
 const was=await p.evaluate(()=>localStorage.room);p.answer='Yeni ad';await p.click('button[aria-label="Yeni ad: Sil"]');await p.waitForFunction(r=>localStorage.room!==r||document.querySelectorAll('#allGroups>div').length===1,was);await p.waitForTimeout(500)
 assert.deepEqual((await post(k,'overview')).groups.map(g=>g.title),['İki']);await post(a,'read',{},403)
 await post(k,'deleteaccount',{name:'Admin'},404);await post(k,'deleteaccount',{name:'Bora'});r=await boss('read',{room:two});assert.deepEqual([r.boss,r.players],[true,[]])
 assert.deepEqual(errors,[])
 console.log('OK admin page: overview, scores, past day, group, accounts; founder page')
}finally{await browser.close()}
