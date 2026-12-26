// Two isolated clients, one disposable loopback service. No system clipboard or external requests.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const temp=fs.mkdtempSync(path.resolve('web-test-'))
const db=path.join(temp,'test.db')
async function start(port=0,open='1'){
 const child=spawn('python3',['-u','-c',`import server
s=server.ThreadingHTTPServer(('127.0.0.1',${port}),server.Handler)
print(s.server_port)
s.serve_forever()`],{env:{...process.env,DB:db,OPEN_DAYS:open},stdio:['ignore','pipe','inherit']})
 const [out]=await once(child.stdout,'data')
 return {child,port:Number(out)}
}
async function stop(server){
 const closed=once(server.child,'exit')
 server.child.kill()
 await closed
}
async function run(){
 const b=await chromium.launch()
 let server=await start()
 const base='http://127.0.0.1:'+server.port
 const errors=[]
 const day='2026-01-01'
 try{
 async function device(mobile){
  const p=await b.newPage({viewport:mobile?{width:375,height:812}:{width:1280,height:850},isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Istanbul'})
  await p.clock.install({time:new Date(day+'T20:54:00Z')})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.context().route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  await p.addInitScript(()=>{window.sent=[];Object.defineProperty(navigator,'share',{value:async({text})=>window.sent.push(text)})})
  return p
 }
 const a=await device(true),c=await device(false)
 async function enroll(p,name){
  await p.click('#setup');await p.fill('#name',name)
  await p.click('form button.dark')
  await p.waitForSelector('#club:visible')
  await p.waitForSelector('#modal',{state:'hidden'})
 }
 async function score(p,i,v,paste=false){
  await p.locator('article button:last-child').nth(i).click()
  if(paste)await p.fill('#paste',v)
  else if(i<2)await p.selectOption('#score',v)
  else await p.fill('#score',v)
  await p.click('form button.dark');await p.click('#sure')
  await p.waitForSelector('#modal',{state:'hidden'})
 }
 async function api(p,changes){
  return p.evaluate(async ({changes,day})=>{
    const room=location.hash.slice(1,33)
    const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({room,token:localStorage[room],day,...changes})})
    return [res.status,await res.json()]
  },{changes,day})
 }
 await a.goto(base)
 await enroll(a,'Ada')
 const roomUrl=a.url(), room=roomUrl.split('#')[1]
 await a.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 assert.equal((await a.request.get(base+'/manifest.webmanifest')).status(),200)
 await a.reload()
 await a.waitForSelector('#club:visible')
 assert.equal(await a.evaluate(()=>!!navigator.serviceWorker.controller),true)
 await c.goto(roomUrl)
 await c.waitForSelector('#intro:text-is("Bu grup özel")')
 assert.equal((await api(c,{action:'save',game:0,score:'1/6'}))[0],403)
 assert.equal((await api(c,{action:'create',title:'Test',name:'Bora'}))[0],403)
 await a.click('#invite');await a.click('#issue')
 const invite=await a.inputValue('#message')
 await a.click('#close')
 await c.goto(invite)
 await c.waitForSelector('#intro:text-is("Gruba katıl")')
 await enroll(c,'Bora')
 assert.equal(c.url(),roomUrl)
 assert.equal((await api(c,{action:'invite'}))[0],403)
 assert.equal((await api(c,{action:'join',name:'Test',invite:invite.split('.').at(-1),token:'f'.repeat(32)}))[0],403)
 await a.waitForSelector('#heads .who:text-is("Bora")')
 console.log('OK membership, group authorization, one-use link, PWA')
 await score(c,0,'Wordle Türkçe 123 5/6\n🟩',true)
 await score(c,2,'Krillion #52 600m',true)
 assert(!(await a.innerText('#rows')).includes('600'))
 const hidden=(await api(a,{}))[1].players.find(x=>!x.me)
 assert.deepEqual(hidden.scores,['','','',''])
 await score(a,0,'4/6')
 await a.waitForSelector('tbody span:text-is("5/6")')
 assert.equal((await api(c,{action:'save',game:0,score:'3/6'}))[0],409);assert.equal((await api(c,{action:'save',game:0,score:''}))[0],409);assert.equal((await api(c,{action:'save',game:0,score:'5/6'}))[0],200)
 assert.equal(await a.locator('#heads .who').count(),2)
 assert(!(await a.innerText('#rows')).includes('600'))
 await score(a,2,'Krillion 500 m',true)
 await a.waitForSelector('tbody span:text-is("600")')
 assert.equal(await a.evaluate(()=>document.body.scrollWidth),375)
 assert.equal(await c.evaluate(()=>document.body.scrollWidth),1280)
 await a.click('#share');assert.deepEqual(await a.evaluate(()=>sent),[])
 await a.click('#send')
 assert.deepEqual(await a.evaluate(()=>sent),['Mağdurs • 2026-01-01\nAda\n\nWordle TR  4/6\nWordle EN  —\nKrillion  500 m\nNadidle  —'])
 await a.click('#close')
 await a.locator('article:first-child button.dark').click()
 assert.equal(await a.locator('iframe').getAttribute('src'),'https://wordleturkce.bundle.app/')
 await a.click('#close')
 assert.deepEqual(await a.locator('article a').evaluateAll(a=>a.map(e=>e.href)),['https://www.nytimes.com/games/wordle/index.html','https://krillion.io/','https://fevkaladle.com/nadidle/'])
 console.log('OK two-way live scores, final once saved, hidden API, sharing stub, game routing')
 await a.clock.fastForward('07:00')
 await a.waitForSelector('#day:text-is("2 Ocak 2026")')
 await a.waitForSelector('#progress:has-text("0 / 4")')
 await a.click('#prev')
 await a.waitForSelector('tbody span:text-is("600")')
 assert.equal(await a.isVisible('#quick'),false);assert.equal(await a.locator('article button:last-child:disabled').count(),await a.evaluate(()=>me.scores.filter(x=>!x).length))
 await stop(server)
 server=await start(server.port,'')
 const [closed,why]=await api(c,{action:'save',game:1,score:'5/6'});assert.equal(closed,409);assert.match(why,/yalnızca bugüne/)
 // Without the tests' permission that day is over, so both see everything of it.
 for(const q of [a,c]){const [,d]=await api(q,{});assert.deepEqual(d.players.map(x=>x.scores.filter(Boolean).length>0),[true,true])}
 await c.reload()
 await c.waitForSelector('tbody span:text-is("500")')
 await c.click('#group');await c.click('#newClub')
 await c.waitForSelector('#intro:text-is("Kendi grubunu oluştur")')
 await enroll(c,'Bora')
 assert.equal(await c.locator('#heads .who').count(),1)
 assert(!(await c.innerText('#heads')).includes('Ada'))
 assert.equal((await api(c,{room}))[0],403)
 await c.goto(roomUrl)
 await c.waitForSelector('tbody span:text-is("500")')
 await a.click('#group')
 a.once('dialog',d=>d.accept())
 await a.getByText('Bora · Erişimi kaldır').click()
 await c.waitForSelector('#intro:text-is("Bu grup özel")')
 assert.equal((await api(c,{action:'save',game:0,score:'1/6'}))[0],403)
 assert.deepEqual(errors,[])
 console.log('OK midnight, history, restart, separate rooms, revoked access')
 }finally{
 await b.close()
 if(server.child.exitCode===null&&!server.child.killed)await stop(server)
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
