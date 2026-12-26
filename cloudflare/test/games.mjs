// Games added by link: page check, results, spoiler lock, statistics, rights and the table with many games.
import {chromium,devices} from 'playwright'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), day=new Date(Date.now()+10800000).toISOString().slice(0,10)
// The worker opens these made-up pages instead of the internet (TEST_PAGES).
const game=(title,about='A daily puzzle game. Guess it in six tries.')=>`<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="${about}"></head><body></body></html>`
const pages={
 'worldle.example.com/':game('Worldle - Guess the Country'),'travle.earth/':game('travle'),'www.geogridgame.com/':game('GeoGrid - Test Your Geography'),
 'timeguessr.example.com/':game('TimeGuessr'),'eradle.example.com/daily/':game('Daily Map Puzzle | Eradle'),'angle.example.com/':game('Angle','Guess the angle in 4 tries or less!'),
 'www.satranc.example.com/daily':game('Satranc.example.com Günlük Bulmaca'),'www.satranc.example.com/hizli':game('Satranc.example.com Hızlı Bulmaca'),
 'gazete.example.com/':'<html lang="tr"><title>Gazete - Haberler</title><meta name="description" content="Son dakika haberleri"></html>',
 'kotu.example.com/':game('&lt;img src=x&gt; - Oyun'),'www.youtube.com/watch':game('Best games'),
 ...Object.fromEntries(Array.from({length:32},(_,i)=>['oyun'+i+'.example.com/',game('Oyun'+i)]))
}
const site=createServer((q,s)=>{const p=pages[q.url.slice(1)];s.writeHead(p?200:404,{'Content-Type':'text/html; charset=utf-8'});s.end(p||'yok')}).listen(8899,'127.0.0.1')
const room=id(),room2=id(),a=id(),b=id(),c=id(),z=id()
async function post(token,action,p={},expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,action,day,...(action==='suggest'&&p.url?{result:'3/6'}:{}),...p})})
 const r=await res.json();assert.equal(res.status,expected,JSON.stringify([action,p,res.status,r]));return r
}
const browser=await chromium.launch(), errors=[]
try{
 for(const [t,name] of [[a,'Ada'],[b,'Bora'],[c,'Can'],[z,'Zed']])await post(t,'register',{name,password:'1'.repeat(64)})
 const k=id();await post(k,'register',{name:'Admin',password:'9'.repeat(64)});const boss=(action,p={},code)=>post(k,action,{boss:true,...p},code);await post(a,'create',{title:'Deneme'});await post(b,'create',{room:room2,title:'İkinci'})
 for(const t of [b,c])await post(t,'join',{invite:(await post(a,'invite')).invite})
 // A link with a game joins at once, under its own name or the given one.
 const old=(await post(a,'read')).version
 let r=await post(b,'suggest',{url:'https://worldle.example.com/?utm_source=x'})
 assert.deepEqual(r.outcome,{added:'Worldle'});assert.equal(r.suggestions.length,0)
 const {id:worldle,...rest}=r.games[0];assert.deepEqual(rest,{title:'Worldle',url:'https://worldle.example.com/?utm_source=x',lang:'en',topic:'map',lower:null,rule:null,by:'Bora',mine:true})
 assert(worldle>=100);assert.notEqual((await post(a,'read',{wait:old})).version,old)
 for(const p of [{url:'https://www.worldle.example.com/'},{url:'https://worldle.example.com/',title:'Başka'},{url:'https://krillion.io/'},{url:'https://www.nytimes.com/games/wordle/index.html'},{title:'worldle'},{title:'MINELLION'}])
  assert.match(await post(a,'suggest',p,409),/zaten ekli/)
 // Anything else waits as a suggestion and says why.
 const note=async(p,re)=>{const x=await post(c,'suggest',p);assert.match(x.outcome.note,re);assert.equal(x.games.length,1);return x}
 await note({url:'https://gazete.example.com/'},/Linkte oyun bulunamadı/);await note({url:'https://yok.example.com/'},/açılamadı/)
 await note({url:'https://www.youtube.com/watch?v=1'},/oyun bulunamadı/);await note({url:'https://travle.earth/',title:'Worldl'},/adı “Travle” görünüyor/)
 r=await note({title:'  Travle '},/^$/);assert.deepEqual([r.suggestions[0].title,r.suggestions[0].url],['Travle',''])
 assert.match(await post(a,'suggest',{title:'TRAVLE'},409),/zaten önerilmiş/)
 await post(a,'suggest',{},400);await post(z,'suggest',{url:'https://angle.example.com/'},403);await post(a,'suggest',{url:'http://10.0.0.1/'},400)
 // The name alone is replaced by the game once somebody brings the link.
 await post(c,'unsuggest',{id:r.suggestions.find(s=>s.title==='Worldl').id})
 r=await post(b,'suggest',{url:'https://travle.earth/',title:'Travle'});assert.deepEqual(r.outcome,{added:'Travle'});assert(!r.suggestions.some(s=>s.title==='Travle'))
 const travle=r.games[1].id;assert.equal(r.games[1].lower,1)
 // Only the owner overrules the check.
 const held=r.suggestions.find(s=>s.url.includes('yok.example')).id;for(const t of [a,c])await post(t,'adopt',{id:held},409)
 r=await boss('adopt',{id:held});assert.deepEqual([r.games[2].title,r.games[2].by],['yok.example.com','Can']);const forced=r.games[2].id
 console.log('OK link check: game, not a game, closed, wrong name, name only, duplicates, owner')

 // Results: lock, first result settles the direction, all groups of the account.
 const save=(t,game,score,grid,code)=>post(t,'save',{game,score,grid},code)
 await post(b,'suggest',{room:room2,url:'https://worldle.example.com/'})
 await save(b,worldle,'3/6','🟩🟩🟩🟨⬛↗\n🟩🟩🟩🟩🟩🎉')
 r=await post(a,'read');let bora=r.players.find(p=>p.name==='Bora');assert.deepEqual(bora.extra[worldle],{score:'',grid:'',played:true});assert.equal(r.games[0].lower,1)
 r=await save(a,worldle,'X/6');bora=r.players.find(p=>p.name==='Bora');assert.deepEqual(bora.extra[worldle],{score:'3/6',grid:'🟩🟩🟩🟨⬛↗\n🟩🟩🟩🟩🟩🎉',played:true})
 assert.equal((await post(b,'read',{room:room2})).players[0].extra[worldle].score,'3/6')
 await save(a,travle,'+2');await save(b,travle,'0');await save(a,forced,'38123/50000');await save(b,forced,'128.5')
 r=await post(a,'read');assert.deepEqual(r.games.map(g=>g.lower),[1,1,0]);assert.deepEqual(r.players[0].extra[forced].score,'38123/50000');assert.equal(r.players.find(p=>p.name==='Bora').extra[forced].score,'128.5')
 for(const [score,grid] of [['7'],['4/6','cevap'],['4/6','🟩ev'],['4/6',('🟩'.repeat(5)+'\n').repeat(11).trim()],['4/6','🟩\n'],['4/0'],['12345678'],['1.234'],['']].slice(1,-1))await save(a,worldle,score,grid,400)
 await save(a,99,'1',undefined,400);await save(a,5000,'1',undefined,409);await save(z,worldle,'1/6',undefined,403)
 const s=await post(a,'stats'), of=n=>s.players.find(p=>p.name===n).extra
 assert.deepEqual(of('Bora')[worldle].all,{wins:1,played:1,average:3});assert.deepEqual(of('Ada')[worldle].all,{wins:0,played:1,average:7})
 assert.deepEqual(of('Bora')[travle].week,{wins:1,played:1,average:0});assert.deepEqual(of('Ada')[forced].all,{wins:1,played:1,average:38123})
 // Direction and removal: the one who added it or the owner. Results return with the game.
 await post(c,'tune',{game:worldle,lower:0},409);for(const t of [a,c])await post(t,'drop',{game:worldle},409);await post(b,'tune',{game:worldle,lower:2},400)
 assert.equal((await post(b,'tune',{game:worldle,lower:0})).games[0].lower,0);await boss('tune',{game:worldle,lower:1})
 r=await boss('drop',{game:forced});assert.equal(r.games.length,2);assert.equal(r.players[0].extra[forced],undefined);assert.equal((await post(a,'stats')).players[0].extra[forced],undefined)
 // A new group brings the day's results along.
 const room3=id();await post(a,'create',{room:room3,title:'Üç'});r=await post(a,'suggest',{room:room3,url:'https://travle.earth/'});assert.equal(r.players[0].extra[travle].score,'2')
 for(const u of ['timeguessr.example.com/','eradle.example.com/daily/','angle.example.com/','www.geogridgame.com/'])await post(c,'suggest',{url:'https://'+u})
 r=await post(c,'suggest',{url:'https://kotu.example.com/'});assert.equal(r.outcome.added,'<img src=x>')
 for(let i=0;i<24;i++)await post(a,'suggest',{room:room3,url:'https://oyun'+i+'.example.com/'})
 // A headline is cut to the site's name. The site's second game keeps the whole of it.
 for(const [path,name] of [['daily','Satranc'],['hizli','Satranc.example.com Hızlı Bulmaca']])assert.deepEqual((await post(a,'suggest',{room:room3,url:'https://www.satranc.example.com/'+path})).outcome,{added:name})
 console.log('OK results, lock, direction, statistics, rights, removal, other groups')

 const open=async(o,token,name)=>{
  const x=await browser.newContext(o), p=await x.newPage()
  await x.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
  await p.goto(base+'/manifest.webmanifest');await p.evaluate(([t,r,n])=>Object.assign(localStorage,{login:t,room:r,accountName:n,'clubs-v1':JSON.stringify([{room:r,title:'Deneme'}])}),[token,room,name])
  await p.goto(base);await p.waitForSelector('#tabs:visible');await p.waitForSelector('article:nth-child(7)');return p
 }
 const p=await open(devices['iPhone 13'],a,'Ada'), shot=(p,n,o={fullPage:true})=>process.env.SHOTS&&p.screenshot({path:process.env.SHOTS+'/'+n+'.png',...o})
 // Every topic has its own drawing, a page that does not tell gets one of the general ones. Never an empty or a plain letter tile.
 assert.deepEqual(await p.evaluate(()=>{const of=(topic,id=1)=>artOf({site:'x.example.com',topic,id}),kinds=Object.keys(topicArt).map(t=>of(t)),rest=[0,1,2,3,4,5,6].map(n=>of('',100+n));return [new Set(kinds).size===kinds.length,new Set(rest).size,[...kinds,...rest].every(x=>x.length>100&&!x.includes('<text'))]}),[true,6,true])
 assert.equal(await p.locator('article').count(),13);assert.equal(await p.locator('article>svg').count(),13)
 const cards=async p=>{
  // One size and one place for everything, for every game.
  const all=await p.evaluate(()=>[...document.querySelectorAll('article')].map(a=>{const o=a.getBoundingClientRect();return [o.width,o.height,...[...a.querySelectorAll('svg,h2,b,.leader,div>*')].map(e=>e.getBoundingClientRect().top-o.top)].map(Math.round).join()}))
  assert.equal(new Set(all).size,1,all.join('\n'))
 }
 await cards(p)
 assert.equal(await p.locator('#rows img,#cards img').count(),0)
 const row=(p,name)=>p.locator('#rows tr[data-game="'+name+'"]')
 // Real share texts of the games, as their own code builds them.
 const texts=[
  ['Worldle','#Worldle #1234 (26.12.2026) 4/6 (100%)\n🟩🟩🟩🟩⬛↗️\n🟩🟩🟩🟩🟩🎉\nhttps://worldle.example.com/share','4/6'],
  ['Travle','#travle #741 +2 (1 hint)\n✅✅🟩🟧✅\nhttps://travle.earth','+2'],['Travle','#travle #741 (3 away)\n✅🟥⬛\nhttps://travle.earth','X'],
  ['TimeGuessr','TimeGuessr #900 — 38,123/50,000\n\n1️⃣ 🏆4950 - 📅0y - 🌍12 km\n\nhttps://timeguessr.example.com','38123/50000'],
  ['TimeGuessr','TimeGuessr #900 9512/50,000\n🌎🟩🟩🟩 📅🟩🟨⬛','9512/50000'],
  ['Eradle','Eradle #12 X/6 · hints: 2\n🟨⬆️ 🟧⬇️ 🟥⬆️\nBonus ✅❌⬜\nhttps://eradle.example.com/daily','X/6'],
  ['Angle','#Angle #1500 3/4 · made it in 2\n⬆️ 🟧🟧⬜⬜⬜\n🎉 🟩🟩🟩🟩🟩\nhttps://www.angle.example.com','3/4'],
  ['GeoGrid','🌎Game Summary🌎\nScore: 134.6 | Rank: 1,234/5,678\n🥇 Explorer\nBoard #900 | ♾️ Mode: Off\nhttps://geogridgame.com','134.6']]
 for(const [name,text,score] of texts){
  await p.evaluate(t=>review(t),text)
  assert.deepEqual([await p.locator('#which option:checked').textContent(),await p.inputValue('#suggestion')],[name,score],text);await p.click('#close')
 }
 assert.deepEqual(await p.evaluate(()=>[['45 guesses'],['Mini 0:45'],['Skor: 1.250'],['412 puan'],['merhaba'],['a 1 b 2']].map(([t])=>cleanScore(6,parse(6,t)))),['+45','+45','1250','412','',''])
 // The text of a game lands on that game, with its rows, also when typed by hand.
 await p.evaluate(t=>review(t),texts[5][1].replace('X/6','4/6'));await p.click('#accept');await p.waitForSelector('#modal',{state:'hidden'})
 // Saving offers the table, where the friends' results are.
 await p.click('#toast button:text-is("Tabloyu gör")');assert.equal(await p.isVisible('#cards'),false);assert.equal(await p.textContent('#title'),'Grup tablosu');assert.equal(await p.textContent('#toast'),'')
 assert.equal(await p.evaluate(()=>new Set([...document.querySelectorAll('#tabs button')].map(b=>Math.round(b.offsetHeight))).size),1)
 await row(p,'Eradle').locator('td[data-player=Ada] span:text-is("4/6")').waitFor()
 await row(p,'Eradle').locator('button').click();assert.equal(await p.locator('.details .grid').first().textContent(),'🟨⬆\uFE0F🟧⬇\uFE0F🟥⬆\uFE0F')
 await p.click('#tabPlay');await p.locator('article:has(h2:text-is("TimeGuessr")) button:last-child').click();await p.fill('#score','abc');await p.click('form button.dark');await p.waitForSelector('#error:has-text("4/6, X/6")')
 await p.fill('#score','38.123/50.000');await p.click('form button.dark');await p.click('#sure');await p.waitForSelector('#modal',{state:'hidden'});await p.waitForTimeout(100);await shot(p,'39-kaydedildi',{});await p.click('#tabTable');assert.equal(await p.textContent('#toast'),'');await row(p,'TimeGuessr').locator('span:text-is("38.123")').waitFor();assert.match(await row(p,'TimeGuessr').innerText(),/50\.000 üzerinden/)
 const wa=new URL(await p.getAttribute('#whatsapp','href')).searchParams.get('text')
 assert(wa.includes('Minellion  —\nWorldle  X/6\nTravle  2\n')&&wa.includes('Eradle  4/6\n🟨⬆\uFE0F🟧⬇\uFE0F🟥⬆\uFE0F')&&wa.includes('TimeGuessr  38.123/50.000')&&!wa.includes('Angle'))
 // Size It Up: the squares and the numbers of every row stand under each other.
 await post(a,'save',{game:4,score:'226 puan',grid:'⬜⬜⬜⬜⬜ 0\n🟥🟥🟥🟥🟥 93\n⬜⬜⬜⬜⬜ 0\n🟥🟥🟥🟥⬜ 100\n🟥🟥🟥⬜⬜ 33'})
 await post(b,'save',{game:4,score:'270 puan',grid:'🟥⬜⬜⬜⬜ 19\n🟥🟥🟥🟥🟥 91\n🟥🟥⬜⬜⬜ 30\n🟥🟥🟥🟥🟥 100\n🟥🟥🟥⬜⬜ 30'})
 for(const [game,x,y] of [[0,'4/6','3/6'],[2,'2600 m','4400 m'],[3,'4400 m','350 m'],[5,'87 blok','187 blok']]){await post(a,'save',{game,score:x});await post(b,'save',{game,score:y});if(game!==3)await post(c,'save',{game,score:x})}
 await p.click('#refresh');await row(p,'Size It Up').locator('span:text-is("226")').waitFor();await p.click('#unfold')
 const xs=await p.evaluate(()=>[...document.querySelectorAll('.details .grid')].filter(g=>g.querySelector('em')).map(g=>{
  const at=(s,k)=>[...g.querySelectorAll(s)].map(e=>Math.round(e.getBoundingClientRect()[k]*10)/10), l=at('span','left')
  return [g.querySelectorAll('em').length,new Set(l).size,new Set(at('em','right')).size]}))
 assert.deepEqual(xs,[[5,5,1],[5,5,1]])
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.waitForTimeout(3700);await shot(p,'40-telefon-acik')
 await p.click('#unfold');assert.equal(await p.locator('.details').count(),0);await shot(p,'41-telefon',{})
 if(process.env.SHOTS){await p.click('#tabPlay');await p.waitForTimeout(200);await shot(p,'42-oyunlar')}
 // The section on the page.
 await p.click('#tabPlay');await p.click('#suggestHere');await p.fill('#ideaTitle','Öteki Oyun');await p.click('form button.dark');await p.click('#toast button:text-is("Önerileri gör")');await p.locator('.idea:has-text("Öteki")').waitFor()
 const suggest=async(url,title='')=>{await p.click('#suggest');await p.fill('#ideaUrl',url);await p.fill('#ideaTitle',title);if(url)await p.fill('#sample','Skor 4/6');await p.click('form button.dark')}
 await suggest('');await p.waitForSelector('#error:has-text("linkini veya adını")');await p.click('#close')
 await suggest('','Hayalimdeki Oyun');await p.locator('.idea:has-text("Hayalimdeki")').waitFor()
 await p.locator('.idea:has-text("Hayalimdeki") button:text-is("Link ekle")').click();assert.equal(await p.inputValue('#ideaTitle'),'Hayalimdeki Oyun');await p.click('#close')
 await suggest('Şunu dene https://oyun31.example.com/');await p.click('#toast:has-text("Oyun31 oyunlara eklendi") button');await p.waitForSelector('#cards:visible');await p.click('#tabIdeas');assert.equal(await p.locator('article').count(),14)
 await shot(p,'43-oneriler',{});assert.equal(await p.locator('.idea button:text-is("Yine de ekle")').count(),0)
 const chief=await open(devices['iPhone 13'],k,'Admin');await chief.click('#tabIdeas');await chief.locator('.idea:has-text("gazete.example.com") button:text-is("Yine de ekle")').click();await chief.waitForFunction(()=>games.length===15);await p.click('#tabTable');await p.click('#refresh');await p.click('#tabPlay');await p.locator('article:has(h2:text-is("gazete.example.com"))').waitFor()
 await p.locator('article:has(h2:text-is("gazete.example.com")) button:last-child').click();assert.equal(await p.locator('#drop').count(),0);await p.click('#close');await chief.click('#tabPlay');await chief.locator('article:has(h2:text-is("gazete.example.com")) button:last-child').click();await chief.click('summary:text-is("Oyun ayarları")');await chief.click('#drop');await chief.waitForFunction(()=>document.querySelectorAll('article').length===14)
 await p.click('#tabTable');await p.click('#refresh');await p.click('#tabPlay');await p.waitForFunction(()=>document.querySelectorAll('article').length===14)
 await p.click('#tabStats');await p.waitForSelector('.board:has-text("Worldle")');assert.equal(await p.locator('.board:has-text("Oyun31")').count(),0);await shot(p,'44-istatistik')
 // Reopening in the app on an added game still finds it.
 const small=await open({...devices['iPhone SE']},c,'Can');assert(await small.evaluate(()=>[...document.querySelectorAll('#tabs button')].every(b=>b.scrollWidth<=b.clientWidth)));await small.click('#tabTable');await small.waitForSelector('#rows td');assert(await small.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(small,'45-kucuk')
 await small.click('#tabPlay');await cards(small);await small.evaluate(()=>sessionStorage.setItem('returnGame',JSON.stringify({i:games[6].id,day:today(),hash:location.hash})));await small.reload();await small.waitForSelector('#content h2:text-is("Worldle sonucu")')
 const d=await open({viewport:{width:1280,height:850}},b,'Bora');await cards(d);await shot(d,'47-masaustu-oyunlar');await d.click('#tabTable');await d.waitForSelector('#rows td');await row(d,'Size It Up').locator('button').click();await shot(d,'46-masaustu')
 assert.deepEqual(errors,[])
 console.log('OK page: share texts, table, aligned rows, suggestions, settings, small phone')
}finally{await browser.close();site.close()}
