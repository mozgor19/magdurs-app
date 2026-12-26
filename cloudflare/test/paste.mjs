// Vexle's percentage, and a dialog that can always be closed, also above the keyboard.
import {chromium,devices} from 'playwright'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), day=new Date(Date.now()+10800000).toISOString().slice(0,10), room=id(),a=id(),b=id(),k=id()
async function post(token,action,p={}){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,action,day,...(token===k?{boss:true}:{}),...(action==='suggest'&&p.url?{result:'3/6'}:{}),...p})})
 const r=await res.json();assert.equal(res.status,200,JSON.stringify([action,r]));return r
}
for(const [t,name] of [[a,'Ada'],[b,'Bora'],[k,'Admin']])await post(t,'register',{name,password:'1'.repeat(64)})
await post(a,'create',{title:'Deneme'});await post(b,'join',{invite:(await post(a,'invite')).invite})
let r=await post(a,'suggest',{url:'https://vexle.org/',title:'Vexle'});if(r.suggestions.length)r=await post(k,'adopt',{id:r.suggestions[0].id})
const vexle=r.games[0].id;assert.equal(r.games[0].title,'Vexle')
const rows='🟥🟥🟥🟥\n🟩🟨🟨🟩\n🟥🟥🟥🟥', draw='Vexle Daily Draw #196\nF 20%\n'+rows+'\nhttps://vexle.org', guess='Vexle #196 · 12 Aralık 3/6\n🟩⬛🟨⬛\n🟩🟩🟨⬛\n🟩🟩🟩🟩\nvexle.org'
const browser=await chromium.launch(), errors=[]
try{
 const x=await browser.newContext(devices['iPhone 13']), p=await x.newPage()
 await x.route('**/*',q=>new URL(q.request().url()).origin===base?q.continue():q.abort())
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(base+'/manifest.webmanifest');await p.evaluate(([t,r])=>Object.assign(localStorage,{login:t,room:r,accountName:'Bora','clubs-v1':JSON.stringify([{room:r,title:'Deneme'}])}),[b,room])
 await p.goto(base);await p.waitForSelector('#tabs:visible');await p.waitForFunction(()=>games.length===7)
 const read=t=>p.evaluate(t=>cleanScore(6,parse(6,t)),t)
 for(const [t,out] of [[draw,'20/100'],[draw.replace('F 20%','S+* 97%'),'97/100'],[draw.replace('F 20%','S+ 100%'),'100/100'],[draw.replace('F 20%','F 0%'),'0/100'],['F 20%','20/100'],['20%','20/100'],
  ['Vexle Daily Draw #196: 20% from memory. Can you beat it? https://vexle.org','20/100'],[guess,'3/6'],['Vexle 120%',''],['Vexle 20% 30%',''],['Vexle 4/6 (95%)','4/6']])assert.equal(await read(t),out,t)
 // A result that cannot be read: message and cross in sight and working, whatever the height and however far it is scrolled.
 const card=p.locator('article button:last-child').nth(6), bad='Vexle ne güzel oyun'
 const seen=()=>p.evaluate(()=>['close','error'].map(k=>{const e=document.getElementById(k),q=e.getBoundingClientRect(),h=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return q.top>=0&&q.bottom<=innerHeight&&(h===e||e.contains(h))}))
 for(const height of [664,330,260])for(const way of ['kart','hızlı','uzun']){
  await p.setViewportSize({width:390,height})
  if(way==='hızlı')await p.evaluate(t=>review(t),bad);else{await card.click();if(way==='kart')await p.fill('#paste',bad);else{await p.fill('#score','abc');await p.locator('form button.dark').tap()}}
  assert.notEqual(await p.textContent('#error'),'');if(way!=='uzun')assert.notEqual(await p.evaluate(()=>document.activeElement.tagName),'TEXTAREA')
  await p.evaluate(()=>document.getElementById('content').scrollTop=1e6);assert.deepEqual(await seen(),[true,true],height+' '+way)
  if(process.env.SHOTS&&height===330&&way==='kart')await p.screenshot({path:process.env.SHOTS+'/70-klavye.png'})
  await p.locator('#close').tap();await p.waitForSelector('#modal',{state:'hidden'})
 }
 await p.setViewportSize({width:390,height:664})
 // The keyboard covers the lower part without changing the page's height.
 await card.click();await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:330});visualViewport.dispatchEvent(new Event('resize'))})
 const box=await p.locator('#modal').boundingBox();assert(box.y>=0&&box.y+box.height<=330,JSON.stringify(box))
 await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'))})
 // The real text, saved, in the table.
 await p.fill('#paste',draw);assert.equal(await p.inputValue('#score'),'20/100');assert.equal(await p.textContent('#content .grid'),rows);await p.click('form button.dark');await p.click('#sure');await p.waitForSelector('#modal',{state:'hidden'})
 await p.click('#tabTable');await p.waitForSelector('#rows tr[data-game=Vexle] td.self:has-text("20")')
 r=await post(b,'read');assert.deepEqual([r.games[0].lower,r.players.find(q=>q.me).extra[vexle].score,r.players.find(q=>q.me).extra[vexle].grid],[0,'20/100',rows])
 // From now on the card is for the drawing. The other game's 3/6 stays out and says why.
 assert.equal(await read(guess),'');await p.evaluate(t=>review(t),guess);assert.match(await p.textContent('#error'),/diğer oyunu.*Daily Draw/);await p.click('#close')

 // A new game needs an example. What is read wrongly is corrected once and read right from then on.
 const chess=(hearts,title='Slow Your Roll')=>title+'\nhttps://www.chess.com/daily/2026-12-26\n\n'+hearts+'\n\n🟡🟩⬜👑🟡🟩🟡🟡\n🟡⬜🟩🟡🟩⬜🟡🟡\n⬜🟡🟡🟩⬜🟩⬜🟩\n🟩⚫🟡🟡⚫🟡🟩⬜\n⬜🟩⬜🟩🟡🟩⬜🟩\n🟩⚫🟩⬜⚫⬜🟩⬜\n⚫⚫⚫🟩⬜🟩⚫⚫\n⚫⚫🟩👑⚫⬜🟩⚫'
 await p.click('#tabIdeas');await p.click('#suggest');assert.equal(await p.isVisible('#sample'),false)
 await p.fill('#ideaUrl','https://ornek.example.com/');await p.click('form button.dark');await p.waitForSelector('#error:has-text("örnek bir sonuç")')
 await p.fill('#sample',chess('💚💚💚💚🖤 Awesome!'));assert.match(await p.textContent('#learnedNote'),/bulamadım/)
 await p.fill('#answer','9/9');await p.click('form button.dark');await p.waitForSelector('#error:has-text("geçmiyor")')
 await p.fill('#answer','4/5');await p.selectOption('#wins','0')
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/71-ornek.png'})
 await p.click('form button.dark');await p.waitForSelector('#modal',{state:'hidden'})
 r=await post(a,'read');const idea=r.suggestions.find(x=>x.url.includes('ornek'));r=await post(k,'adopt',{id:idea.id});const made=r.games[1]
 assert.deepEqual([made.lower,made.rule],[0,{k:'count',e:'💚',n:0,c:1}]);assert(!JSON.stringify(r.games).includes('4/5'))
 await p.reload();await p.waitForFunction(()=>games.length===8);for(const [text,out] of [[chess('💚💚🖤🖤🖤 Nice'),'2/5'],[chess('💚💚💚💚💚 Perfect! 🎉','Queen 7 Trap'),'5/5'],[chess('🖤🖤🖤🖤🖤'),'0/5'],['Chess bugün güzeldi 12','']])assert.equal(await p.evaluate(t=>cleanScore(7,parse(7,t)),text),out)
 assert.equal(await p.evaluate(t=>gridIn(7,t,'4/5').split('\n').length,chess('💚💚💚💚🖤 Awesome!')),8)
 assert.deepEqual(await p.evaluate(t=>learn(t,'4'),chess('💚💚💚💚🖤 Awesome!')),{k:'count',e:'💚',n:0})
 // The same lesson for a game that is already there. Only who may change the game sees it.
 await p.evaluate(()=>edit(7));assert.equal(await p.locator('#teach').count(),1);await p.click('#close')
 const plain='Günün oyunu 26\nSeviye 7 • 1,250 xp • sıra 88'
 await p.evaluate(()=>teachBox(7));await p.fill('#sample',plain);await p.fill('#answer','1250');await p.click('form button.dark')
 await p.waitForFunction(()=>document.querySelector('#score')?.value==='1250');await p.click('#close')
 assert.equal(await p.evaluate(()=>cleanScore(7,parse(7,'Günün oyunu 27\nSeviye 9 • 980 xp • sıra 3'))),'980')
 // The server insists too, and takes no odd lessons.
 const raw=async(action,p)=>(await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token:a,action,day,...p})})).status
 assert.deepEqual([await raw('suggest',{url:'https://baska.example.com/'}),await raw('suggest',{url:'https://baska.example.com/',result:'çok iyi'}),await raw('tune',{game:made.id,rule:{k:'eval'}}),await raw('tune',{game:made.id,rule:{k:'num',b:'x'.repeat(30)}}),await raw('tune',{game:made.id})],[409,400,400,400,400])
 console.log('OK lesson: example required, corrected, learned, for old games too')
 assert.deepEqual(errors,[])
 console.log('OK Vexle: percentage, rows, the other game kept out\nOK dialog: cross and message always in sight, closes, stays above the keyboard')
}finally{await browser.close()}
