// Accounts over the API, then the same account on two phones, sign out, and a group from before accounts.
import {chromium,webkit,devices} from 'playwright'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), day='2026-01-01'
async function post(body,expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({day,...body})})
 const r=await res.json()
 assert.equal(res.status,expected,JSON.stringify([body.action,res.status,r]))
 return r
}
const p1='1'.repeat(64), p2='2'.repeat(64), a=id(), b=id(), room=id()
await post({action:'account',token:a},401)
await post({action:'register',token:a,name:'Irmak',password:'kisa'},400)
await post({action:'register',token:a,name:'Irmak',password:p1})
await post({action:'register',token:b,name:'İRMAK',password:p2},409)
await post({action:'login',token:b,name:'Irmak',password:p2},401)
await post({action:'login',token:b,name:'Yok',password:p2},401)
await post({action:'create',room,token:a,title:'Bir'})
assert.equal((await post({action:'login',token:b,name:'irmak',password:p1})).rooms[0].title,'Bir')
await post({action:'save',room,token:b,game:0,score:'3/6'})
const seen=await post({action:'read',room,token:a})
assert.deepEqual(seen.players,[{name:'Irmak',me:true,scores:['3/6','','','','',''],grids:['','','','','',''],played:[true,false,false,false,false,false],extra:{}}])
// Opening an invitation again as a member must not consume it.
const {invite}=await post({action:'invite',room,token:b}), g=id()
await post({action:'join',room,token:a,invite})
await post({action:'register',token:g,name:'Bora',password:p2})
await post({action:'join',room,token:g,invite})
await post({action:'invite',room,token:g},403)
// Someone else's group key or a made-up one attaches nothing.
assert.equal((await post({action:'login',token:id(),name:'Bora',password:p2,links:[{room:'a'.repeat(32),token:id()}]})).rooms.length,1)
const chief=id();await post({action:'register',token:chief,name:'Admin',password:p2})
await post({action:'remove',room,token:a,target:'Bora'},403);await post({action:'remove',room,token:chief,target:'Bora'},403)
await post({action:'remove',room,token:chief,boss:true,target:'Bora'})
await post({action:'read',room,token:g},403)
assert.equal((await post({action:'account',token:g})).rooms.length,0)
const again=(await post({action:'invite',room,token:a})).invite
await post({action:'join',room,token:g,invite:again})
await post({action:'signout',token:b})
await post({action:'read',room,token:b},403)
await post({action:'read',room,token:a})
for(let i=0;i<30;i++)await post({action:'login',token:id(),name:'Bora',password:p1},401)
await post({action:'login',token:id(),name:'Bora',password:p2},429)
const boss=id(), victim=id(), other=id()
await post({action:'register',token:boss,name:'Patron',password:p1})
await post({action:'register',token:victim,name:'Unutkan',password:p1})
await post({action:'login',token:other,name:'Unutkan',password:p1})
await post({action:'reset',token:victim,name:'Patron',password:p2},403)
await post({action:'reset',token:boss,name:'Olmayan',password:p2},404)
await post({action:'password',token:victim,current:p2,password:p2},403)
await post({action:'password',token:victim,current:p1,password:p2})
await post({action:'account',token:victim})
await post({action:'account',token:other},401)
assert.equal((await post({action:'reset',token:boss,name:'unutkan',password:p1})).changed,'Unutkan')
await post({action:'account',token:victim},401)
await post({action:'login',token:victim,name:'Unutkan',password:p2},401)
await post({action:'login',token:victim,name:'Unutkan',password:p1})
console.log('OK register, login, two devices, invites, removal, sign out, guess limit')

const browser=await (process.env.ENGINE==='webkit'?webkit:chromium).launch(), errors=[]
try{
 const phone=async(kind,store)=>{
  const c=await browser.newContext({...devices[kind]})
  await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message))
  if(store){await p.goto(base+'/manifest.webmanifest');await p.evaluate(s=>Object.assign(localStorage,s),store)}
  await p.goto(base)
  return p
 }
 const shot=async(p,n)=>{if(process.env.SHOTS){await p.waitForTimeout(150);await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})}}
 const fill=async(p,n,s)=>{await p.fill('#user',n);await p.fill('#pass',s);await p.click('form button.dark')}
 const iphone=await phone('iPhone 13'), android=await phone('Pixel 7')
 await iphone.waitForSelector('#welcome:visible');await shot(iphone,'1-ilk')
 await iphone.click('#pasteLink');await shot(iphone,'2-kayit')
 await fill(iphone,'Cem','deneme123')
 await iphone.waitForSelector('#profile:text-is("Cem")');await shot(iphone,'3-girdi')
 await iphone.click('#setup');await shot(iphone,'4-grup');await iphone.click('form button.dark')
 await iphone.waitForSelector('#club:visible');await iphone.waitForSelector('#modal',{state:'hidden'})
 await android.click('#setup');await fill(android,'cem','yanlis123')
 await android.waitForSelector('#error:has-text("yanlış")');await shot(android,'5-yanlis')
 await android.fill('#pass','deneme123');await android.click('.secret button')
 assert.equal(await android.getAttribute('#pass','type'),'text');await shot(android,'14-goster')
 await android.click('.secret button');assert.equal(await android.getAttribute('#pass','type'),'password')
 await android.click('.secret button');await fill(android,'cem','deneme123')
 await android.waitForSelector('#club:visible');await shot(android,'6-android')
 assert.equal(await android.innerText('#roomName'),'Arkadaşlar')
 assert.equal(await android.locator('#heads .who').count(),1)
 // Password must not be stored in the browser.
 assert(!(await android.evaluate(()=>JSON.stringify(localStorage))).includes('deneme123'))
 // Invitation opened by someone without an account.
 await iphone.click('#invite');await iphone.click('#issue')
 const link=await iphone.inputValue('#message');await iphone.click('#close')
 const guest=await phone('iPhone 13');await guest.goto('about:blank');await guest.goto(link)
 await guest.waitForSelector('#intro:text-is("Gruba davet edildin")');await shot(guest,'7-davet')
 await guest.click('#pasteLink');await fill(guest,'Deniz','deneme123')
 await guest.waitForSelector('#setup:text-is("Katıl")');await shot(guest,'8-katil');await guest.click('#setup')
 await guest.waitForSelector('#club:visible')
 assert.equal(await guest.locator('#heads .who').count(),2)
 // Sign out leaves nothing behind, signing in brings the group back.
 await android.click('#profile');await shot(android,'9-profil');await android.click('#signOut')
 await android.waitForSelector('#setup:text-is("Giriş yap")')
 assert.deepEqual(await android.evaluate(()=>Object.keys(localStorage).filter(k=>!/^[0-9a-f]{32}$/.test(k))),[])
 await android.click('#setup');await fill(android,'Cem','deneme123');await android.waitForSelector('#club:visible')
 // A group from before accounts moves into the new account with its score.
 const o='a'.repeat(32)
 const before=await phone('iPhone 13',{room:o,[o]:'b'.repeat(32),'clubs-v1':JSON.stringify([{room:o,title:'Eski'}])})
 await before.waitForSelector('#modal:has-text("Bir kez hesap oluştur")');await shot(before,'10-eski')
 await fill(before,'Mustafa','deneme123')
 await before.waitForSelector('#profile:text-is("Mustafa")');await before.waitForSelector('#invite:visible')
 const second=await phone('Pixel 7');await second.click('#setup');await fill(second,'mustafa','deneme123')
 await second.waitForSelector('#roomName:text-is("Eski")')
 const old=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:o,day,token:await second.evaluate(()=>localStorage.login)})}).then(r=>r.json())
 assert.equal(old.players[0].scores[0],'3/6');assert.equal(old.admin,true)
 // The site admin resets a friend's password in the page.
 const boss2=await phone('iPhone 13')
 await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'signout',token:boss})})
 await boss2.evaluate(t=>Object.assign(localStorage,{login:t,accountName:'Patron'}),await (async()=>{const t=id();await post({action:'login',token:t,name:'Patron',password:p1});return t})())
 await boss2.reload();await boss2.waitForFunction(()=>localStorage.accountAdmin==='1')
 await boss2.click('#profile');await boss2.click('button[aria-label="Deniz: Şifre"]');assert.equal(await boss2.inputValue('#target'),'Deniz');await boss2.click('form button.dark')
 const temporary=(await boss2.inputValue('#message')).match(/şifren: (\w{8})/)[1];await shot(boss2,'12-gecici')
 await guest.reload();await guest.waitForSelector('#setup:text-is("Giriş yap")')
 await guest.click('#setup');await fill(guest,'Deniz',temporary);await guest.waitForSelector('#club:visible')
 await guest.click('#profile');assert.equal(await guest.locator('#resetPass').isVisible(),false)
 await guest.click('#newPass');await guest.fill('#oldPass',temporary);await guest.fill('#pass','yeni12345');assert.equal(await guest.locator('.secret button').count(),2);await shot(guest,'13-degistir');await guest.click('form button.dark')
 await guest.waitForSelector('#toast:has-text("Şifren değişti")')
 for(const p of [iphone,android,guest,second,boss2])assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('OK browser: iPhone and Android share an account, invite, sign out, old group kept')
}finally{await browser.close()}
