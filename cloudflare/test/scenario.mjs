import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const base=process.env.BASE||'http://127.0.0.1:8787'
const b=await chromium.launch()
 const errors=[]
 const day='2026-01-01'
 try{
 async function device(mobile,day='2026-01-01'){
  const p=await b.newPage({viewport:mobile?{width:375,height:812}:{width:1280,height:850},isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Istanbul'})
  await p.clock.install({time:new Date(day+'T20:54:00Z')})
  p.setDefaultTimeout(22000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.context().route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  await p.addInitScript(()=>{window.sent=[];Object.defineProperty(navigator,'share',{value:async({text})=>window.sent.push(text)})})
  return p
 }
 const a=await device(true),c=await device(false)
 async function enroll(p,name){
  await p.click('#pasteLink');await p.fill('#user',name);await p.fill('#pass','deneme123')
  await p.click('form button.dark')
  await p.waitForSelector('#profile:text-is("'+name+'")')
  await p.click('#setup')
  if(name!=='Bora')await p.click('form button.dark')
  await p.waitForSelector('#club:visible')
  await p.waitForSelector('#modal',{state:'hidden'})
 }
 async function score(p,i,v,paste=false){
  await p.locator('article button:last-child').nth(i).click()
  if(paste)await p.fill('#paste',v)
  else if(i<2)await p.selectOption('#score',v)
  else await p.fill('#score',v)
  await p.click('form button.dark');await agree(p)
 }
 const agree=async p=>{await p.click('#sure');await p.waitForSelector('#modal',{state:'hidden'})}
 async function api(p,changes){
  return p.evaluate(async ({changes,day})=>{
    const room=location.hash.slice(1,33)
    const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({room,token:localStorage.login||localStorage[room],day,...changes})})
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
 
 assert.equal(await a.isDisabled('#prev'),true)
 assert.equal((await api(a,{day:'2025-12-31'}))[0],400)
 await a.click('#invite');await a.click('#issue')
 const invite=await a.inputValue('#message')
 await a.click('#close')
 await c.goto(invite)
 await c.waitForSelector('#intro:text-is("Gruba davet edildin")')
 await enroll(c,'Bora')
 assert.equal(c.url(),roomUrl)
 assert.equal((await api(c,{action:'invite'}))[0],403)
 assert.equal((await api(c,{action:'join',invite:invite.split('.').at(-1),token:'f'.repeat(32)}))[0],401)
 await a.waitForSelector('#heads .who:text-is("Bora")',{state:'attached'})
 console.log('OK membership, group authorization, one-use link, PWA')
 await score(c,0,'Wordle Türkçe 123 5/6\n🟩',true)
 await score(c,2,'Krillion #52 600m',true)
 assert(!(await a.innerText('#rows')).includes('600'))
 const hidden=(await api(a,{}))[1].players.find(x=>!x.me)
 assert.deepEqual(hidden.scores,['','','','','',''])
 // Only the fact that Bora played is known, in the answer and in the table.
 assert.deepEqual(hidden.played,[true,false,true,false,false,false])
 const states=(p,row)=>p.locator('#rows tr[data-game]').evaluateAll((rows,n)=>rows.map(r=>r.cells[n+1].textContent),row)
 await a.click('#tabTable');await a.click('#refresh');await a.click('#tabPlay');await a.waitForFunction(()=>[...document.querySelectorAll('#rows .locked')].length===2)
 assert.deepEqual(await states(a,1),['🔒oynadı','oynamadı','🔒oynadı','oynamadı','oynamadı','oynamadı'])
 assert.deepEqual(await states(a,0),['—','—','—','—','—','—'])
 await score(a,0,'4/6')
 await a.waitForSelector('tbody span:text-is("5/6")',{state:'attached'})
 assert.match(await a.getAttribute('#whatsapp','href'),/^https:\/\/api\.whatsapp\.com\/send\?text=/)
 const message=async p=>new URL(await p.getAttribute('#whatsapp','href')).searchParams.get('text')
 assert.equal(await message(a),'Mağdurs • 2026-01-01\nAda\n\nWordle TR  4/6\nWordle EN  —\nKrillion  —\nNadidle  —\nSize It Up  —\nMinellion  —')
 if(process.env.SHOTS){await a.waitForTimeout(150);await a.screenshot({path:process.env.SHOTS+'/20-whatsapp.png'})}
 assert.equal(await a.locator('#heads .who').count(),2);assert.equal(await a.locator('#rows tr').count(),6)
 assert(!(await a.innerText('#rows')).includes('600'))
 await score(a,2,'Krillion 500 m',true)
 await a.waitForSelector('tbody span:text-is("600")',{state:'attached'})
 assert.equal(await a.evaluate(()=>document.body.scrollWidth),375)
 assert.equal(await c.evaluate(()=>document.body.scrollWidth),1280)
 const real='Krillion #100 🦐\n260\n\n🐟🦑🏮⬛🦑🤡🫧'
 const tr='Wordle Türkçe 1234 4/6\n\n⬛🟨⬛⬛🟩\n🟩🟩🟩🟩🟩\n\nhttps://wordleturkce.bundle.app/?force_refresh=3'
 const en='Wordle 1,643 X/6*\n\n⬛🟨⬛⬛🟩\n⬛🟨⬛⬛🟩'
 const nad='Nadidle #7 · 440 puan · 4.400 m\n🟦🟪🟪🟦🟪🟪🟥\nBen 4.400 metreye daldım, bugün dalanların %91’inden derine. Sen daha derine inebilir misin?\nhttps://fevkaladle.com/nadidle/k/7-440-91-mnnknns?s=wa'
 const size='Size It Up #58\n\nScore: 412/500\n\n🟥🟥🟥🟥🟥 97\n🟥🟥🟥🟥⬜ 82\n🟥🟥🟥🟥🟥 100\n🟥🟥🟥⬜⬜ 60\n🟥🟥🟥🟥⬜ 73\n\nhttps://magnitudle.com/size-it-up'
 const mine='Minellion #50\n87 blocks · Y -23 (Deepslate)\n🟫⬜🟨🟦🟪🟧⬛\nhttps://minellion.io/d/abc123'
 await c.context().grantPermissions(['clipboard-read','clipboard-write'])
 const pasteInto=async(p,sel,text)=>{await p.evaluate(t=>navigator.clipboard.writeText(t),text);await p.focus(sel);await p.keyboard.press('Control+V')}

 // Nadidle takes only metres. The question before saving can still be turned down.
 await a.locator('article button:last-child').nth(3).click()
 assert.equal(await a.locator('#paste,#fromClipboard').count(),0)
 await a.fill('#score','9999');await a.click('form button.dark');await a.waitForSelector('#error:has-text("Geçerli")')
 await a.fill('#score','350');await a.click('form button.dark')
 await a.waitForSelector('#content h2:text-is("Emin misin?")');assert.match(await a.textContent('#content'),/Nadidle • 1 Ocak 2026.*350 m.*değiştiremez/s)
 if(process.env.SHOTS){await a.waitForTimeout(150);await a.screenshot({path:process.env.SHOTS+'/50-emin-misin.png'})}
 await a.click('#back');assert.equal(await a.inputValue('#score'),'350');await a.click('#close')
 assert.equal((await api(a,{}))[1].players[0].scores[3],'')
 await score(a,3,'350');await a.waitForSelector('article:nth-child(4) b:text-is("350 m")')
 // A saved result is final: the card only shows it, pasting it again is refused, and so does the server.
 const card=a.locator('article').nth(3);assert.equal(await card.locator('button:last-child').textContent(),'Sonucum');await card.locator('button:last-child').click()
 await a.waitForSelector('#content h2:text-is("Nadidle sonucun")');assert.equal(await a.locator('#content input,#content textarea,#content form,#remove').count(),0);assert.match(await a.textContent('#content'),/350 m.*değiştirilemez/s)
 if(process.env.SHOTS){await a.waitForTimeout(150);await a.screenshot({path:process.env.SHOTS+'/51-sonucum.png'})}
 await a.click('#close');await a.evaluate(t=>review(t),nad);assert.equal(await a.isDisabled('#accept'),true);assert.match(await a.textContent('#replace'),/zaten girdin: 350 m/);await a.click('#close')
 const kept=(await api(a,{}))[1].version
 for(const change of ['360 m',''])assert.match((await api(a,{action:'save',game:3,score:change})).join(),/^409,.*zaten girdin: 350 m\. Kaydedilen skor değiştirilemez/)
 assert.deepEqual([(await api(a,{action:'save',game:3,score:'350 m'}))[0],(await api(a,{}))[1].version],[200,kept])
 // Two different results at the same moment: one of them stays, for good.
 const race=await Promise.all(['4400 m','4410 m'].map(score=>api(c,{action:'save',game:3,score})));assert(race.some(([s])=>s===200))
 const stays=(await api(c,{}))[1].players[0].scores[3];assert.match(stays,/^44[01]0 m$/);assert.equal((await api(c,{action:'save',game:3,score:stays==='4400 m'?'4410 m':'4400 m'}))[0],409)
 await a.waitForFunction(()=>document.querySelector('#rows tr[data-game=Nadidle] td:nth-child(3)').textContent.startsWith('4.4'),null,{timeout:22000})
 const lead=(p,i)=>p.locator('article .leader').nth(i).textContent()
 assert.deepEqual(await Promise.all([0,1,2,3].map(i=>lead(a,i))),['👑 Lider: Ada','👑 Lider: 🔒','👑 Lider: Bora','👑 Lider: Bora'])
 assert.deepEqual(await a.evaluate(()=>{const p=(name,...scores)=>({name,scores});return [
  leaders(0,[p('A','4/6'),p('B','2/6'),p('C','X/6'),p('D','2/6'),p('E','')]),leaders(0,[p('A','X/6'),p('B','')]),
  leaders(2,[p('A','','','0 m'),p('B','','','')]),leaders(2,[p('A','','','900 m'),p('B','','','2600 m')])]}),[['B','D'],[],['A'],['B']])
 await a.click('#tabTable');await a.click('#share');assert.deepEqual(await a.evaluate(()=>sent),[])
 await a.click('#send')
 assert.deepEqual(await a.evaluate(()=>sent),['Mağdurs • 2026-01-01\nAda\n\nWordle TR  4/6\nWordle EN  —\nKrillion  500 m\nNadidle  350 m\nSize It Up  —\nMinellion  —'])
 await a.click('#close');await a.click('#tabPlay')

 assert.equal(await a.locator('article a').count(),4)
 await a.locator('article:first-child button.dark').click()
 assert.equal(await a.locator('iframe').getAttribute('src'),'https://wordleturkce.bundle.app/')
 assert.equal(await a.locator('#modal a').getAttribute('href'),'https://wordleturkce.bundle.app/')
 await a.click('#close')
 // Size It Up is playable inside the page too, and the page is allowed to load it.
 await a.locator('article:nth-child(5) button.dark').click();assert.equal(await a.locator('iframe').getAttribute('src'),'https://magnitudle.com/size-it-up');await a.click('#close')
 assert.match((await a.request.get(base+'/')).headers()['content-security-policy'],/frame-src https:\/\/wordleturkce\.bundle\.app https:\/\/magnitudle\.com;/)
 await a.clock.fastForward('07:00')
 await a.waitForSelector('#day:text-is("2 Ocak 2026")')
 await a.waitForSelector('#progress:has-text("0 / 6")')
 await a.waitForSelector('#whatsapp',{state:'hidden'})
 assert.equal(await a.isDisabled('#prev'),false);await a.click('#prev');await a.waitForSelector('#day:text-is("1 Ocak 2026")');await a.waitForSelector('#prev:disabled')
 // The next day, so every game is open again.
 await a.click('#next');await a.waitForSelector('#day:text-is("2 Ocak 2026")');await c.clock.fastForward('07:00');await c.waitForSelector('#day:text-is("2 Ocak 2026")')
 const next={day:'2026-01-02'}
 await score(a,0,'4/6');await score(a,2,'500');await score(a,3,'350')
 // Emoji rows: saved with the pasted score, shown in the table and the message, locked for friends, dropped when edited by hand.
 const made='Wordle Türkçe 1 3/6\n\n⬛🟨⬛⬛⬛\n🟨🟩⬛🟩⬛\n🟩🟩🟩🟩🟩\n\nhttps://wordleturkce.bundle.app/?force_refresh=3'
 const wide='⬛🟨⬛⬛⬛\n🟨🟩⬛🟩⬛\n🟩🟩🟩🟩🟩'
 const putGame=async(p,i,sel,text)=>{await p.locator('article button:last-child').nth(i).click();await pasteInto(p,sel,text);await p.waitForFunction(()=>document.querySelector('#content .grid').textContent);await p.click('form button.dark');await agree(p)}
 await putGame(c,0,'#paste',made);await putGame(c,2,'#score',real);await putGame(c,3,'#score',nad)
 // The rows open with one button and hold every player's tiles.
 for(const p of [a,c]){await p.click('#tabTable');await p.click('#unfold');await p.click('#tabPlay')}
 const names=['Wordle TR','Wordle EN','Krillion','Nadidle','Size It Up','Minellion']
 const cell=(p,row,col)=>p.locator('#rows tr[data-game="'+names[col-1]+'"] + tr.open .details>div').filter({has:p.locator('strong:text-is("'+(row?'Bora':'Sen')+'")')}).locator('.grid')
 assert.equal(await cell(c,0,1).textContent(),wide)
 assert.equal(await cell(c,0,3).textContent(),'🐟🦑🏮⬛🦑🤡🫧');assert.equal(await cell(c,0,4).textContent(),'🟦🟪🟪🟦🟪🟪🟥')
 await a.waitForFunction(()=>document.querySelectorAll('#rows .grid').length===3)
 assert.equal(await cell(a,1,1).textContent(),wide)
 const text=await message(c)
 assert.equal(text,'Mağdurs • 2026-01-02\nBora\n\nWordle TR  3/6\n'+wide+'\n\nWordle EN  —\nKrillion  2600 m\n🐟🦑🏮⬛🦑🤡🫧\n\nNadidle  4400 m\n🟦🟪🟪🟦🟪🟪🟥\n\nSize It Up  —\nMinellion  —')
 assert.deepEqual(await a.evaluate(t=>decodeGroup(t).scores,text),['3/6','','2600 m','4400 m','',''])
 // Messages written before the two new games still import.
 assert.deepEqual(await a.evaluate(t=>decodeGroup(t).scores,text.split('\nSize It Up')[0]),['3/6','','2600 m','4400 m','',''])
 // Size It Up and Minellion: pasted, typed, out of range, other puzzles of the same sites.
 await putGame(c,4,'#paste',size);await putGame(c,5,'#score',mine)
 const rounds='🟥🟥🟥🟥🟥 97\n🟥🟥🟥🟥⬜ 82\n🟥🟥🟥🟥🟥 100\n🟥🟥🟥⬜⬜ 60\n🟥🟥🟥🟥⬜ 73'
 assert.equal(await cell(c,0,5).textContent(),rounds);assert.equal(await cell(c,0,6).textContent(),'🟫⬜🟨🟦🟪🟧⬛')
 await a.click('#tabTable');await a.click('#refresh');await a.click('#tabPlay');await a.waitForFunction(()=>document.querySelectorAll('#rows .locked').length===2)
 assert.deepEqual((await states(a,1)).slice(4),['🔒oynadı','🔒oynadı'])
 const both=await message(c);assert(both.endsWith('Size It Up  412 puan\n'+rounds+'\n\nMinellion  87 blok\n🟫⬜🟨🟦🟪🟧⬛'))
 assert.deepEqual(await a.evaluate(t=>decodeGroup(t).scores,both),['3/6','','2600 m','4400 m','412 puan','87 blok'])
 for(const [game,score,grid] of [[4,'501 puan'],[4,'412 m'],[5,'211 blok'],[6,'1 m'],[4,'412 puan',rounds.replace('97','101')],[4,'412 puan',rounds+'\n'],[4,'412 puan',rounds.split('\n').slice(1).join('\n')],[4,'412 puan',rounds.replace('97','ev')],[5,'87 blok','🟫⬜🟨']])
  assert.equal((await api(c,{...next,action:'save',game,score,grid}))[0],400,score+' '+grid)
 await api(c,{...next,action:'save',game:1,score:'2/6',grid:'⬛🟨⬛⬛⬛\n🟩🟩🟩🟩🟩'})
 const locked=(await api(a,next))[1].players.find(x=>!x.me);assert.equal(locked.scores[1],'');assert.equal(locked.grids[1],'');assert.equal(locked.played[1],true)
 for(const grid of ['cevap','⬛🟨⬛⬛⬛','⬛🟨⬛⬛⬛\nKALEM',5])assert.equal((await api(c,{...next,action:'save',game:1,score:'2/6',grid}))[0],400)
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 // Ada 4/6, 500 m and 350 m against Bora 3/6, 2600 m and 4400 m. Wordle EN is not played by Ada.
 // Typing and pasting, on a phone of its own with many empty days: a saved day is left for the one before.
 const e=await device(false,'2026-01-20');await e.goto(base);await enroll(e,'Ece');await e.context().grantPermissions(['clipboard-read','clipboard-write'])
 const fresh=async()=>{const was=await e.textContent('#day');await e.clock.fastForward(86400000);await e.waitForFunction(w=>document.getElementById('day').textContent!==w&&me&&!me.scores.some(Boolean),was)}
 // Krillion's real share text, in either box and in the quick paste, plus plain points.
 await e.locator('article button:last-child').nth(2).click()
 for(const box of ['#paste','#score']){
  await e.fill('#paste','');await e.fill('#score','');await pasteInto(e,box,real);assert.equal(await e.inputValue('#score'),'2600 m')
 }
 await e.fill('#score','');await e.click('#fromClipboard');await e.waitForFunction(()=>document.getElementById('score').value==='2600 m')
 await e.fill('#score',real.replaceAll('\n',' '));await e.click('form button.dark');await agree(e);await e.waitForTimeout(0)
 await e.waitForSelector('article:nth-child(3) b:text-is("2600 m")')
 for(const [text,out] of [['412','4120 m'],['0','0 m'],['600 m','600 m']])await (async()=>{
  await fresh()
  await e.locator('article button:last-child').nth(2).click();await e.fill('#score',text);await e.click('form button.dark');await agree(e);await e.waitForSelector('article:nth-child(3) b:text-is("'+out+'")')
 })()
 await fresh();await e.locator('article button:last-child').nth(2).click();await e.fill('#score','701');await e.click('form button.dark');await e.waitForSelector('#error:has-text("en fazla 700")');await e.click('#close')
 await e.evaluate(t=>review(t),real+'\n\nhttps://krillion.io');assert.equal(await e.inputValue('#suggestion'),'2600 m');await e.click('#close')
 for(const [text,game,value] of [[tr,'0','4/6'],[tr.normalize('NFD').replaceAll('\n','\r\n'),'0','4/6'],[en,'1','X/6'],[real,'2','2600 m'],[nad,'3','4400 m'],[size,'4','412 puan'],[mine,'5','87 blok']]){
  await e.evaluate(t=>review(t),text)
  assert.deepEqual([await e.inputValue('#which'),await e.inputValue('#suggestion')],[game,value]);await e.click('#close')
 }
 // Wrong box: the right game opens. Unreadable text is quoted back.
 await e.locator('article button:last-child').nth(0).click();await pasteInto(e,'#paste',real)
 assert.deepEqual([await e.inputValue('#which'),await e.inputValue('#suggestion')],['2','2600 m']);await e.click('#close')
 await e.locator('article button:last-child').nth(0).click();await e.fill('#paste',tr);assert.equal(await e.inputValue('#score'),'4/6')
 await e.fill('#paste','merhaba nasılsın');await e.waitForSelector('#error:has-text("“merhaba nasılsın”")');await e.click('#close')
 await e.locator('article button:last-child').nth(3).click();await pasteInto(e,'#score',nad);assert.equal(await e.inputValue('#score'),'4400')
 await e.fill('#score','345');await e.click('form button.dark');await e.waitForSelector('#error:has-text("3450 yaz")');await e.click('#close')
 for(const text of [size.replace('Up #58','Up: Pop Culture #9'),size.replace('Up #58','Up\nUnlimited'),mine.replace('Minellion','Minellion Unlimited')]){
  await e.evaluate(t=>review(t),text);await e.waitForSelector('#error:has-text("günün oyunu değil")');await e.click('#close')
 }
 for(const [i,bad,hint,good,out] of [[4,'501','en fazla 500','500','500 puan'],[5,'211','en fazla 210','0','0 blok']]){
  await e.locator('article button:last-child').nth(i).click();await e.fill('#score',bad);await e.click('form button.dark')
  await e.waitForSelector('#error:has-text("'+hint+'")');await e.fill('#score',good);await e.click('form button.dark');await agree(e)
  await e.waitForSelector('article:nth-child('+(i+1)+') b:text-is("'+out+'")')
 }
 // Rows of a pasted text go when the number is changed by hand, and stay after a look back.
 await fresh();await e.locator('article button:last-child').nth(0).click();await pasteInto(e,'#paste',made);await e.click('form button.dark');assert.equal(await e.textContent('#content .grid'),wide)
 await e.click('#back');assert.equal(await e.textContent('#content .grid'),wide);await e.selectOption('#score','4/6');await e.click('form button.dark');assert.equal(await e.textContent('#content .grid'),'');await agree(e)
 assert.deepEqual(await e.evaluate(()=>[me.scores[0],me.grids[0]]),['4/6',''])
 assert.deepEqual(errors,[])
 console.log('OK scores, spoiler, edit, preview and simulated share, Istanbul rollover')
 if(process.env.AVD_TEST){
   await a.click('#invite');await a.click('#issue')
   writeFileSync('.local/avd.url',(await a.inputValue('#message')).replace('127.0.0.1','10.0.2.2'),{mode:0o600})
 }
 }finally{await b.close()}
