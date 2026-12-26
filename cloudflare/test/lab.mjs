// The Advanced statistics: the engine against known answers, the lock on today's results, and the page.
import {chromium,devices} from 'playwright'
import assert from 'node:assert/strict'
import * as L from '../public/lab-math.js'
import {info} from '../public/lab-info.js'
const near=(a,b,e,w='')=>assert(Math.abs(a-b)<=e,w+' '+a+' is not '+b)
// Textbook values.
near(L.phi(1.96),.975,1e-4);for(const p of [.001,.1,.5,.8,.999])near(L.phi(L.probit(p)),p,1e-6);near(L.lgamma(10),Math.log(362880),1e-6)
near(L.wilson(5,10)[0],.2366,1e-3);assert.deepEqual(L.ranks([3,1,3,0]),[3.5,2,3.5,1]);near(L.gini([0,0,1]),2/3,1e-9);near(L.entropy([.25,.25,.25,.25]),2,1e-9)
near(L.bradleyTerry({win:[[0,3],[1,0]],n:[[0,4],[4,0]]},0).table[0][1],.75,1e-6);near(L.eigen([[2,1],[1,2]])[0].value,3,1e-9);near(L.agreement([[1,2,3],[1,2,3]]),1,1e-9);near(L.agreement([[1,2,3],[3,2,1]]),0,1e-9)
assert.deepEqual(L.kemeny({win:[[0,1,5],[4,0,1],[0,3,0]]}),[1,0,2])
assert.deepEqual([L.orient(0,1,0),L.orient(0,1,3),L.orient(100,1,-1,6),L.orient(100,1,300,6),L.orient(101,0,2500)],[-7,-3,-7,-3,25])
// Distance counts: a hair's breadth is not a crushing win, also when only two results exist. The order always stays.
{
 const gap=(a,b)=>{const m=L.prepare({players:[{},{}],games:[{id:2,lower:0}],rows:[[0,2,0,a,null],[1,2,0,b,null]]});return L.margins(m).mean[0][1]}
 assert(gap(5400,5300)<.2&&gap(5400,2100)>2,'distance');near(gap(5400,2100),-gap(2100,5400),1e-9)
 // Every game has its own measure, added ones included, whichever side is better.
 for(const [game,near1,near2,far1,far2,o] of [[{id:0},3,4,2,6],[{id:1},3,4,2,0],[{id:2},5400,5300,5400,2100],[{id:3},3300,3200,4400,1200],[{id:4},280,275,420,150],[{id:5},115,112,170,60],[{id:100,lower:1},300,400,100,-1,6],[{id:101,lower:1},42310,43000,20000,90000],[{id:102,lower:0},3400000,3350000,4600000,1200000,50000],[{id:103,lower:0},400,300,500,0,5]]){
  const by=(a,b)=>L.margins(L.prepare({players:[{},{}],games:[game],rows:[[0,game.id,0,a,o||null],[1,game.id,0,b,o||null]]})).mean[0][1]
  assert(by(near1,near2)>0&&by(near1,near2)<1.4&&by(far1,far2)>1.5&&by(far1,far2)>1.7*by(near1,near2),game.id+' '+by(near1,near2)+' '+by(far1,far2))
 }
 assert(L.margins(L.prepare({players:[{},{}],games:[{id:101,lower:1}],rows:[[0,101,0,0,null],[1,101,0,100,null]]})).mean[0][1]<1.4,'one step in a game of small numbers')
 const u=[-90,-3,-2,-1,0,1,2,2.1,3,90].map(L.soften);assert(u.every((x,i)=>!i||x>u[i-1])&&u.at(-1)<7)
 // Both win half of the days, but Ada by a mile and Bora by a hair.
 const rows=[];for(let d=0;d<20;d++)rows.push([0,2,d,d%2?5400:3000,null],[1,2,d,d%2?2100:3100,null])
 const m=L.prepare({players:[{},{}],games:[{id:2,lower:0}],rows}), g=L.margins(m), s=await L.skills(m);assert.equal(L.duels(m).win[0][1],10);assert(g.players[0].net>.5&&g.players[0].crush===10&&g.players[1].hair===10);assert(s.players[0].best>.9)
}
// The question that started this page: Ada plays everything and wins often, Bora plays rarely and wins nearly always then.
{
 const rows=[];for(let d=0;d<60;d++){rows.push([0,2,d,3000+d,null],[2,2,d,1000+d,null]);if(d%4===0)rows.push([1,2,d,d%16?6000:500,null])}
 const m=L.prepare({players:[{},{},{}],games:[{id:2,lower:0}],rows}), f=L.fairness(m)
 assert(f.rows[0].raw>f.rows[1].raw,'raw');assert(f.rows[1].rate>f.rows[1].chance&&f.rows[1].fair>.5,'fair');near(L.sum(f.rows.map(r=>r.extra)),0,1e-9)
 const s=await L.skills(m), w=L.parallel(m,s);assert(w[1].mean>f.rows[1].raw+15,'the empty places are filled')
}
// A world whose truth is known is found again.
const games=[0,1,2,3,4,5].map(id=>({id,lower:null})).concat([{id:100,lower:1},{id:101,lower:0}])
{
 const ex=L.example(games,120), m=L.prepare(ex), s=await L.skills(m), truth=ex.truth.level.map((l,p)=>l+L.mean(ex.truth.special[p])+(p===3?.55:0))
 const odd=L.surprises(m,s).upsets;assert(odd[0].p<odd[4].p&&odd[4].p<.05);assert(L.pearson(truth,s.players.map(p=>p.mean))>.95);assert(s.players.every(p=>p.rhat<1.05&&p.ess>400));near(L.sum(Object.values(s.shares).map(x=>x.mean)),1,1e-6)
 for(const t of L.tomorrow(m,s))near(L.sum(t),1,1e-6)
 near(L.sum(L.luck(m,s).map(x=>x.luck)),0,1e-6);near(L.sum(L.belief(m,s).at(-1)),1,1e-6);assert(L.shuffle(m).p<.01)
}
// Every game has luck of its own size, and the model finds out which is which. Its 94 % intervals hold about that often.
{
 let inside=0, all=0, order=0
 for(let k=1;k<=30;k++){
  const r=L.random(300+k), level=[0,1,2,3].map(()=>.3*r.normal()), own=level.map(()=>Array.from({length:6},()=>.3*r.normal())), luck=[.4,.6,.8,1,1.2,1.4], rows=[]
  for(let d=0;d<30;d++)for(let g=0;g<6;g++){const hard=.4*r.normal();for(let p=0;p<4;p++)if(r.next()<.7)rows.push([p,200+g,d,Math.round((10+level[p]+own[p][g]-hard+luck[g]*r.normal())*1000),null])}
  const m=L.prepare({players:[{},{},{},{}],games:luck.map((_,g)=>({id:200+g,lower:0})),rows}), s=await L.skills(m,{warm:150,keep:200}), t=level.map((l,p)=>L.mean(luck.map((_,g)=>(l+own[p][g])*10/m.scale[g]))), mid=L.mean(t)
  s.players.forEach((q,p)=>{all++;inside+=t[p]-mid>=q.q[0]&&t[p]-mid<=q.q[4]})
  order+=L.spearman([...s.noise2].map((v,g)=>v*m.scale[g]**2),luck)/30
 }
 assert(inside/all>.86,'intervals '+inside/all);assert(order>.9,'luck by game '+order)
}
assert.deepEqual(L.holm([.01,.04,.03]),[true,false,false]);assert.deepEqual(L.holm([.01,.02,.03]),[true,true,true]);near(L.agreement([[1,2.5,2.5],[1,2.5,2.5]]),1,1e-9);near(L.surprise([5,5,0,0]),1+1/(20*Math.LN2),1e-9)
// Three results of one contest are not three facts: seen as clusters the error may only grow.
{const m=L.prepare(L.example([2,3].map(id=>({id,lower:0})),40)), d=L.duels(m), one=L.bradleyTerry(d), two=L.bradleyTerry(d,1,m.contests);assert.deepEqual(one.power,two.power);assert(L.sum(two.error)>=L.sum(one.error)-1e-9)}
// A week is measured with the yardstick of all days.
{const rows=[[0,2,0,1000,null],[1,2,0,6000,null],[0,2,1,2000,null],[1,2,1,5000,null],[0,2,9,3000,null],[1,2,9,3100,null]], a=L.prepare({players:[{},{}],games:[{id:2,lower:0}],rows:rows.slice(4),history:rows}), b=L.prepare({players:[{},{}],games:[{id:2,lower:0}],rows});near(a.scale[0],b.scale[0],1e-9)}
// Where nobody is better, the test cries wolf in about one of twenty worlds.
let wolf=0
for(let k=1;k<=150;k++){const r=L.random(k), rows=[];for(let d=0;d<10;d++)for(let p=0;p<3;p++)rows.push([p,2,d,Math.round(3000+500*r.normal()),null]);if(L.shuffle(L.prepare({players:[1,2,3],games:[{id:2,lower:0}],rows}),300,k).p<.05)wolf++}
assert(wolf/150<.12,'false alarms '+wolf)
// Young groups of three over two days: the model may not claim more than it keeps.
{
 let said=0, kept=0, worlds=80
 for(let k=1;k<=worlds;k++){
  const r=L.random(500+k), level=[0,1,2].map(()=>.3*r.normal()), own=level.map(()=>Array.from({length:14},()=>.35*r.normal())), rows=[]
  for(let d=0;d<2;d++)for(let g=0;g<14;g++){const hard=.5*r.normal();for(let p=0;p<3;p++)if(r.next()<.45)rows.push([p,200+g,d,Math.round((10+level[p]+own[p][g]-hard+.95*r.normal())*1000),null])}
  const s=await L.skills(L.prepare({players:[{},{},{}],games:Array.from({length:14},(_,g)=>({id:200+g,lower:0})),rows}),{warm:150,keep:200}), chance=s.players.map(p=>p.best), top=chance.indexOf(Math.max(...chance)), truth=level.map((l,p)=>l+L.mean(own[p]))
  said+=chance[top]/worlds;kept+=(truth[top]===Math.max(...truth))/worlds
 }
 assert(said<kept+.1&&said>.4,'says '+said+' keeps '+kept)
}
for(const [k,i] of Object.entries(info))for(const part of 'twrifc')assert(i[part]?.length>2,k+' '+part)
console.log('OK engine: textbook values, known worlds, false alarms, honest confidence')

const base=process.env.BASE||'http://127.0.0.1:8787', hex=c=>c.repeat(32), token=n=>hex(n+'b').slice(0,32), [long,young,alone]=['a','c','d'].map(hex)
const lab=async(room,t,expected=200)=>{const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token:t,action:'lab',day:new Date(Date.now()+10800000).toISOString().slice(0,10)})});assert.equal(res.status,expected);return res.json()}
await lab(long,'9'.repeat(32),403)
const span=r=>Math.round((Date.parse(r.today)-Date.parse(r.since))/86400000), now=(r,g)=>r.rows.filter(x=>x[2]===span(r)&&x[1]===g).map(x=>x[0]).sort()
let r=await lab(long,token('1'));assert.deepEqual([now(r,0),now(r,2)],[[],[0,1]]);assert(r.rows.length>800);assert.deepEqual(r.players.map(p=>p.me),[true,false,false,false]);assert(!JSON.stringify(r).includes(hex('1')))
r=await lab(long,token('2'));assert.deepEqual([now(r,0),now(r,2)],[[1,2],[0,1]])
r=await lab(long,token('4'));assert.deepEqual([now(r,0),now(r,2)],[[],[]])
console.log('OK data: members only, today still locked')

const browser=await chromium.launch(), errors=[]
try{
 const open=async(o,room,n='1')=>{
  const x=await browser.newContext(o), p=await x.newPage()
  await x.route('**/*',q=>new URL(q.request().url()).origin===base?q.continue():q.abort());p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>/Content Security|Refused/.test(m.text())&&errors.push(m.text()))
  await p.goto(base+'/manifest.webmanifest');await p.evaluate(([r,t])=>{localStorage.room=r;localStorage[r]=t;sessionStorage.asked='1'},[room,token(n)])
  await p.goto(base);await p.waitForSelector('#tabs:visible');await p.click('#tabStats');await p.waitForSelector('.board[data-game="3"]');return p
 }
 const still={reducedMotion:'reduce'}, shot=async(p,n)=>{if(!process.env.SHOTS)return;const b=await p.locator('#lab').boundingBox(), top=b.y+await p.evaluate(()=>scrollY), step=2600;for(let i=0;i*step<b.height;i++)await p.screenshot({path:process.env.SHOTS+'/'+n+'-'+i+'.png',fullPage:true,clip:{x:0,y:top+i*step,width:p.viewportSize().width,height:Math.min(step,b.height-i*step)}})}
 const tidy=async p=>{
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page wider than the screen')
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#lab .lab-card')].filter(c=>/NaN|undefined|Infinity|\[object/.test(c.textContent+c.innerHTML)).map(c=>c.id)),[])
 }
 const p=await open({...devices['iPhone 13'],...still},long)
 assert.equal(await p.isVisible('#lab'),false);assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('/lab'))),false)
 await p.click('#advanced');await p.waitForSelector('#lab .lab-end');assert.equal(await p.isVisible('#boards'),false)
 const count=await p.locator('.lab-card').count();assert.equal(count,Object.keys(info).length);await tidy(p);assert.match(await p.textContent('.lab-end'),/sayılmayan: Yönü belirsiz/);assert.equal(await p.locator('.lab-lock').count(),0);await shot(p,'90-telefon')
 // Every card explains itself, formula included.
 for(let i=0;i<count;i++){
  await p.locator('.lab-title button').nth(i).click();await p.waitForSelector('#content .formula math')
  const box=await p.evaluate(()=>({h:document.querySelectorAll('#content .lab-info h3').length,t:document.querySelector('#content').textContent,wide:document.querySelector('#content').scrollWidth>document.querySelector('#content').clientWidth+1}))
  assert(box.h>=4&&!box.wide,i+' '+JSON.stringify(box));assert(!/\\|undefined/.test(box.t),box.t)
  if(i===8&&process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/91-aciklama.png'})
  await p.evaluate(()=>document.querySelector('dialog[open]').close())
 }
 await p.locator('#lab-slider input').evaluate(e=>{e.value=100;e.dispatchEvent(new Event('input'))});assert.match(await p.locator('#lab-slider li').first().innerText(),/1,00$/)
 await p.locator('#lab-skill svg g').first().tap();await p.waitForSelector('.lab-tip.on');assert.match(await p.textContent('.lab-tip'),/aralık/)
 await p.click('.lab-bar button');await p.waitForSelector('.lab-fake');assert.match(await p.textContent('#lab'),/Ramanujan/);assert(!(await p.textContent('#lab')).includes('Bora'));await tidy(p)
 await p.click('.lab-bar button');await p.waitForFunction(()=>!document.querySelector('.lab-fake')&&document.querySelector('.lab-end'))
 await p.reload();await p.waitForSelector('#lab .lab-end');await p.click('#week');await p.waitForFunction(()=>+document.querySelector('.lab-tiles div:nth-child(4) b')?.textContent<=7);await tidy(p)
 await p.click('#basic');await p.waitForSelector('.board[data-game="3"]:visible');assert.equal(await p.isVisible('#lab'),false)
 const y=await open({...devices['iPhone 13'],...still},young);await y.click('#advanced');await y.waitForSelector('#lab .lab-end');await tidy(y);assert(await y.locator('.lab-lock').count()>2);await shot(y,'92-yeni')
 const o=await open({...devices['iPhone 13'],...still},alone);await o.click('#advanced');await o.waitForFunction(()=>/en az iki oyuncu/.test(document.querySelector('#lab').textContent));await o.click('.lab-bar button');await o.waitForSelector('.lab-fake');await o.waitForSelector('.lab-end')
 const d=await open({viewport:{width:1280,height:900},...still},long);await d.click('#advanced');await d.waitForSelector('#lab .lab-end');await tidy(d);await shot(d,'93-masaustu')
 // With motion: whatever is on screen is shown.
 const a=await open({viewport:{width:1280,height:900}},long);await a.click('#advanced');await a.waitForSelector('#lab .lab-end');await a.locator('#lab-tomorrow').scrollIntoViewIfNeeded();await a.waitForFunction(()=>getComputedStyle(document.querySelector('#lab-tomorrow')).opacity==='1')
 assert.deepEqual(errors,[]);console.log('OK page: '+count+' cards with explanations, example data, small group, single player')
}finally{await browser.close()}
