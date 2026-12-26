// Game suggestions: who sees, adds and deletes them, bad links, and the section on the page.
import {chromium,devices} from 'playwright'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), day='2026-01-01'
async function post(token,action,p={},expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,action,day,...(action==='suggest'&&p.url?{result:'3/6'}:{}),...p})})
 const r=await res.json();assert.equal(res.status,expected,JSON.stringify([action,p,res.status,r]));return r
}
const room=id(),a=id(),b=id(),c=id(),z=id()
for(const [t,name] of [[a,'Ada'],[b,'Bora'],[c,'Can'],[z,'Zed']])await post(t,'register',{name,password:'1'.repeat(64)})
await post(a,'create',{title:'Deneme'})
for(const t of [b,c])await post(t,'join',{invite:(await post(a,'invite')).invite})
const before=(await post(a,'read')).version
const k=id();await post(k,'register',{name:'Admin',password:'9'.repeat(64)});const boss=(action,p={},code)=>post(k,action,{boss:true,...p},code)
let r=await post(b,'suggest',{url:'https://example.com/oyun?a=1',title:'  Güzel   Oyun '})
assert.deepEqual(r.suggestions.map(({id,...s})=>s),[{title:'Güzel Oyun',url:'https://example.com/oyun?a=1',note:'Site açılamadı, oyun otomatik eklenmedi.',by:'Bora',mine:true}])
assert.notEqual((await post(a,'read',{wait:before})).version,before)
assert.match(await post(a,'suggest',{url:'https://example.com/oyun?a=1'},409),/zaten önerilmiş/)
r=await post(a,'suggest',{url:'http://www.ornek.org/'});assert.deepEqual([r.suggestions[0].title,r.suggestions[0].by],['ornek.org','Ada'])
for(const url of ['javascript:alert(1)','data:text/html,x','oyun','https://yerel/','https://ad:sifre@example.com/','https://example.com/'+'a'.repeat(300),5,undefined])await post(b,'suggest',{url},400)
for(const title of ['a'.repeat(41),'a\u202eb',7])await post(b,'suggest',{url:'https://example.com/x',title},400)
// Outsiders neither read nor write. Members delete their own, the admin any.
await post(z,'suggest',{url:'https://example.com/z'},403);await post(z,'read',{},403)
const of=title=>r.suggestions.find(s=>s.title===title).id
await post(z,'unsuggest',{id:of('ornek.org')},409);await post(b,'unsuggest',{id:of('ornek.org')},409);await post(c,'unsuggest',{id:of('Güzel Oyun')},409)
assert.equal((await post(b,'unsuggest',{id:of('Güzel Oyun')})).suggestions.length,1)
await post(c,'suggest',{url:'https://example.com/can',title:'Can’ın oyunu'});r=await post(a,'read')
await post(a,'unsuggest',{id:of('Can’ın oyunu')},409);r=await boss('unsuggest',{id:of('Can’ın oyunu')});assert.equal(r.suggestions.length,1)
for(let i=0;i<49;i++)await post(c,'suggest',{url:'https://example.com/'+i})
assert.match(await post(c,'suggest',{url:'https://example.com/son'},409),/en fazla 50/)
r=await post(c,'read');await Promise.all(r.suggestions.filter(s=>s.mine).map(s=>post(c,'unsuggest',{id:s.id})))
assert.equal((await post(c,'read')).suggestions.length,1)
console.log('OK suggestions: add, duplicate, bad links, limit, delete rights, outsiders')

const browser=await chromium.launch(), errors=[]
try{
 const open=async(o,token,name)=>{
  const x=await browser.newContext(o), p=await x.newPage()
  await x.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
  await p.goto(base+'/manifest.webmanifest');await p.evaluate(([t,r,n])=>Object.assign(localStorage,{login:t,room:r,accountName:n,'clubs-v1':JSON.stringify([{room:r,title:'Deneme'}])}),[token,room,name])
  await p.goto(base);await p.click('#tabIdeas');await p.waitForSelector('#ideas:visible');return p
 }
 const p=await open(devices['iPhone 13'],b,'Bora')
 await p.waitForSelector('.idea:has-text("Ada önerdi")');assert.equal(await p.locator('.idea button').count(),0)
 const suggest=async(url,title='')=>{await p.click('#suggest');await p.fill('#ideaUrl',url);await p.fill('#ideaTitle',title);if(url)await p.fill('#sample','Skor 4/6');await p.click('form button.dark')}
 await suggest('merhaba');await p.waitForSelector('#error:has-text("Oyunun linkini yapıştır")');await p.click('#close')
 await suggest(base+'/#'+room);await p.waitForSelector('#error:not(:empty)');await p.click('#close')
 await suggest('http://www.ornek.org/');await p.waitForSelector('#error:has-text("zaten önerilmiş")');await p.click('#close')
 await suggest('oyunlar.example.com/gunluk','<img src=x onerror=alert(1)>');await p.waitForSelector('#modal',{state:'hidden'})
 assert.equal(await p.locator('.idea strong').first().textContent(),'<img src=x onerror=alert(1)>');assert.equal(await p.locator('.idea img').count(),0)
 const link=p.locator('.idea a').first();assert.equal(await link.getAttribute('href'),'https://oyunlar.example.com/gunluk');assert.equal(await link.getAttribute('rel'),'noopener noreferrer')
 await p.locator('.idea button').click();await p.waitForFunction(()=>document.querySelectorAll('.idea').length===1)
 await suggest('Bunu denedin mi? https://example.com/cok-guzel-bir-oyun','Uzun adı olan güzel bir günlük kelime oyunu')
 await p.waitForSelector('#error:not(:empty),#modal:not([open])',{state:'attached'});if(await p.isVisible('#modal'))throw Error(await p.textContent('#error'))
 await p.waitForFunction(()=>document.querySelectorAll('.idea').length===2)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 if(process.env.SHOTS){await p.waitForTimeout(3700);await p.screenshot({path:process.env.SHOTS+'/30-oneri.png',fullPage:true});await p.click('#suggest');await p.waitForTimeout(150);await p.screenshot({path:process.env.SHOTS+'/31-oneri-kutu.png'});await p.click('#close')}
 await p.click('#tabStats');assert.equal(await p.isVisible('#ideas'),false)
 // The founder may delete only their own, the admin everyone's.
 const o=await open({viewport:{width:1280,height:850}},a,'Ada');await o.waitForSelector('.idea:has-text("Bora önerdi")');assert.equal(await o.locator('.idea:has-text("Bora önerdi") button:text-is("Sil")').count(),0)
 const chief=await open({viewport:{width:1280,height:850}},k,'Admin');await chief.waitForSelector('.idea:has-text("Bora önerdi")');await chief.waitForFunction(()=>boss);assert.equal(await chief.locator('.idea button:text-is("Sil")').count(),2)
 assert.deepEqual(errors,[])
 console.log('OK suggestion section: add, wrong input, text only, delete, phone width')
}finally{await browser.close()}
