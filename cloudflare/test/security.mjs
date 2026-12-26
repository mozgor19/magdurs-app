// What a stranger, a member and a hostile page must not be able to do. One line for each hole that was closed.
import {chromium,devices} from 'playwright'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {look} from '../src/inspect.js'
const base=process.env.BASE||'http://127.0.0.1:8787', id=()=>randomBytes(16).toString('hex'), h=c=>c.repeat(32), pw=c=>String(c).repeat(64)
const day=new Date(Date.now()+10800000).toISOString().slice(0,10)
const raw=async(body,headers={})=>{const r=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify({day,...body})});return [r.status,await r.json(),r.headers]}
const post=async(body,code=200)=>{const [status,r]=await raw(body);assert.equal(status,code,JSON.stringify([body.action,status,r]));return r}
const count=async jobs=>(await Promise.all(jobs)).reduce((o,[c])=>(o[c]=(o[c]||0)+1,o),{})
const reg=async name=>{const token=id();await post({action:'register',token,name,password:pw(1)});return token}
// Sessions end by themselves.
assert.equal((await post({action:'account',token:h('3')})).admin,true);await post({action:'account',token:h('4')},401)
await post({room:h('a'),token:h('4'),boss:true},403);await post({action:'overview',token:h('4')},401)
await post({action:'account',token:h('5')});await post({action:'account',token:h('6')},401)
// The browser key from before accounts ends when the membership moves into the account.
const o=h('a'), old=h('b');await post({room:o,token:old})
const moved=id();await post({action:'register',token:moved,name:'Eskici',password:pw(1),links:[{room:o,token:old}]});await post({room:o,token:moved});await post({room:o,token:old},403)
// Guessing: the limit holds for requests sent together, and a right password does not use it up.
const a=await reg('Ada'), b=await reg('Bora')
for(let i=0;i<35;i++)await post({action:'login',token:id(),name:'Ada',password:pw(1)})
assert.deepEqual(await count(Array.from({length:80},()=>raw({action:'login',token:id(),name:'Bora',password:pw(2)}))),{401:30,429:50})
await post({action:'login',token:id(),name:'Bora',password:pw(1)},429);await post({action:'account',token:b})
assert.deepEqual(await count(Array.from({length:40},()=>raw({action:'password',token:a,current:pw(3),password:pw(4)}))),{403:20,429:20})
// Names: none that looks like the admin's, none in other alphabets.
const g=id(), g2=id();await post({action:'create',room:g,token:a,title:'Bir'});await post({action:'create',room:g2,token:b,title:'İki'})
for(const [name,code] of [['Admin.',409],['Àdmin',409],['a d m i n',409],['Ａdmin',409],['Аdmin',400],['Çağrı Öz-1',200],['Ada',200]])await post({action:'rename',room:g,token:a,name},code)
for(const name of ['Admin.','ádmin'])await post({action:'register',token:id(),name,password:pw(1)},409)
// Every made-up name from one place counts together. Last sign-ins of this suite over the API, the place is used up.
const spray=await count(Array.from({length:120},(_,i)=>raw({action:'login',token:id(),name:'yok'+i,password:pw(2)})));assert(spray[429]>=50&&spray[401]<=70,JSON.stringify(spray))
// Links: another group's address never reaches this one, no odd ports or inner names, encryption where there is some.
const site=createServer((q,s)=>{s.writeHead(200,{'Content-Type':'text/html'});s.end('<title>Hedef - daily puzzle game</title><meta name="description" content="Guess the daily puzzle game">')}).listen(8898,'127.0.0.1')
const link=(room,token,url,code)=>post({action:'suggest',room,token,url,result:'4/6'},code)
assert.equal((await link(g,a,'http://hedef.example.com/?ref=baskasi#x')).games[0].url,'https://hedef.example.com/?ref=baskasi#x')
assert.equal((await link(g2,b,'https://hedef.example.com/')).games[0].url,'https://hedef.example.com/')
for(const url of ['https://hedef.example.com:8443/','https://a.internal/','https://kutu.local/','http://169.254.169.254/','https://[::ffff:10.0.0.1]/','https://u:p@x.example.com/','javascript:alert(1)','file:///etc/passwd','https://localhost/'])await link(g,a,url,400)
site.close()
// Hostile pages are read in no time.
for(const piece of ['<script ','<meta ','<title ','<html ','<','<a','&a','"applicationCategory":"','"@type":'+' '.repeat(50),'<style></','\n']){
 const t=performance.now();look(piece.repeat(500000/piece.length|0),new URL('https://a.example.com/x'));assert(performance.now()-t<1500,piece+' '+(performance.now()-t))
}
assert.equal(look('<title>Hedef</title><script>if(a<b)x</script><p>a daily puzzle, guess and play</p>',new URL('https://hedef.example.com/')).game,true)
// Other sites, other formats, no rights by claim.
for(const [headers,code] of [[{Origin:'https://kotu.example'},403],[{Origin:'null'},403],[{'Sec-Fetch-Site':'cross-site'},403],[{'Content-Type':'text/plain'},400]])assert.equal((await raw({room:g,token:a},headers))[0],code)
for(const body of ['[]','null','{','"x"','{"room":{"$ne":1}}','{"__proto__":{"admin":1}}'])assert.equal((await raw(body))[0],400)
assert.equal((await raw({room:g,token:a,x:'a'.repeat(9000)}))[0],400)
for(const boss of [true,1,'true'])await post({room:g2,token:a,boss},403)
for(const action of ['overview','reset','deletegroup','deleteaccount'])await post({action,token:a,name:'Bora',password:pw(5),room:g2},403)
const [,,api]=await raw({room:g,token:a});assert.match(api.get('content-security-policy'),/default-src 'none'/);assert.equal(api.get('cache-control'),'no-store')
const top=(await fetch(base+'/')).headers;for(const [k,v] of [['content-security-policy',/default-src 'none'; script-src 'self';.*frame-ancestors 'none'/],['strict-transport-security',/max-age/],['cross-origin-opener-policy',/same-origin/],['permissions-policy',/camera=\(\)/],['x-content-type-options',/nosniff/],['referrer-policy',/no-referrer/]])assert.match(top.get(k)||'',v,k)
// The admin's record holds what was done, for the admin only.
await post({action:'set',room:g,token:h('3'),boss:true,target:'Ada',game:0,score:'3/6'});await post({action:'reset',token:h('3'),name:'Eskiden',password:pw(6)});await post({action:'account',token:h('5')},401)
const log=(await post({action:'overview',token:h('3')})).log;assert.deepEqual(log.slice(0,2).map(x=>[x.action,x.note]),[['reset','Eskiden'],['set','Bir • Ada • wordle tr • 3/6 • '+day]])
console.log('OK guessing, sessions, old keys, names, links, hostile pages, requests, headers, record')

const browser=await chromium.launch(), errors=[]
try{
 const open=async(token,name,room)=>{
  const x=await browser.newContext(devices['iPhone 13']), p=await x.newPage();p.setDefaultTimeout(8000)
  await x.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.fulfill({body:'x'}))
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>/Content Security Policy|Refused/i.test(m.text())&&errors.push(m.text()))
  await p.goto(base+'/manifest.webmanifest');if(token)await p.evaluate(([t,n,r])=>Object.assign(localStorage,{login:t,accountName:n,room:r}),[token,name,room])
  await p.goto(base);return p
 }
 // The strict headers leave the page whole: drawings, colours, the framed game, the offline worker.
 const p=await open(a,'Ada',g);await p.waitForSelector('#tabs:visible');assert.equal(await p.locator('article svg').count(),7)
 await p.locator('article button:text-is("Oyna")').first().click();assert.equal(await p.getAttribute('iframe','src'),'https://wordleturkce.bundle.app/');assert.equal(await p.getAttribute('iframe','title'),'Wordle TR');await p.click('#close')
 assert.equal(await p.evaluate(()=>navigator.serviceWorker.ready.then(r=>!!r.active)),true)
 assert.equal(await p.evaluate(()=>{const s=document.createElement('script');s.textContent='window.kotu=1';document.body.append(s);document.body.insertAdjacentHTML('beforeend','<img src=x onerror="window.kotu=1">');return new Promise(r=>setTimeout(()=>r(window.kotu),300))}),undefined);errors.length=0
 // Guessable passwords are refused before anything is sent.
 const n=await open();await n.click('#pasteLink');await n.fill('#user','Yeni');for(const word of ['12345678','aaaaaaaa','yeni1234','qwerty123','galatasaray1905']){await n.fill('#pass',word);await n.click('form button.dark');await n.waitForSelector('#error:has-text("kolay tahmin")')}
 // An admin whose twelve hours are over is asked to sign in again.
 const k=await open(h('4'),'admin',g);await k.waitForSelector('#setup:text-is("Giriş yap")');assert.equal(await k.evaluate(()=>localStorage.login),undefined)
 const m=await open(h('3'),'admin',g);await m.waitForFunction(()=>boss);await m.click('#profile');await m.waitForSelector('#log div:has-text("Şifre sıfırlandı"):has-text("Eskiden")')
 if(process.env.SHOTS){await m.locator('#log').scrollIntoViewIfNeeded();await m.waitForTimeout(200);await m.screenshot({path:process.env.SHOTS+'/97-kayit.png'})}
 assert.deepEqual(errors,[])
 console.log('OK page: strict headers, no foreign script, weak passwords, ended admin session, record')
}finally{await browser.close()}
