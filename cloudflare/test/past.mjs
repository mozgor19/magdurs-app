// Yesterday is open to everybody, today still waits for one's own result.
import {chromium,devices} from 'playwright'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787', room='a'.repeat(32), can='3b'.repeat(16)
const day=n=>new Date(Date.now()+10800000-n*86400000).toISOString().slice(0,10)
const read=async(token,n)=>{const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,action:'read',day:day(n)})});return [res.status,await res.json()]}
const of=(r,name)=>r.players.find(p=>p.name===name)
let [,r]=await read(can,1)
assert.deepEqual([of(r,'Ada').scores[0],of(r,'Bora').scores[0],of(r,'Bora').extra[100].score,r.voids[0].score],['3/6','5/6','1250','7000 m']);assert.equal(of(r,'Ada').grids[0].split('\n').length,3)
;[,r]=await read(can,0);assert.deepEqual([of(r,'Ada').scores[0],of(r,'Ada').played[0],of(r,'Ada').extra[100],r.voids[0].score],['',true,{score:'',grid:'',played:true},''])
assert.equal((await read('9'.repeat(32),1))[0],403)
const browser=await chromium.launch(), errors=[]
try{
 const x=await browser.newContext(devices['iPhone 13']), p=await x.newPage()
 await x.route('**/*',q=>new URL(q.request().url()).origin===base?q.continue():q.abort());p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(base+'/manifest.webmanifest');await p.evaluate(([r,t])=>{localStorage.room=r;localStorage[r]=t;sessionStorage.asked='1'},[room,can])
 await p.goto(base);await p.waitForFunction(()=>me&&games.length===7)
 const leaders=()=>p.locator('.leader').allTextContents(), cell=(game,name)=>p.locator('#rows tr[data-game="'+game+'"] td[data-player='+name+']')
 assert((await leaders()).every(t=>t.includes('🔒')));await p.click('#tabTable');assert.match(await cell('Wordle TR','Ada').innerText(),/oynadı/);assert(!(await p.textContent('#table')).includes('4/6'))
 await p.click('#prev');await p.waitForFunction(()=>day!==today()&&me);assert.equal(await cell('Wordle TR','Ada').innerText(),'3/6');assert.equal(await cell('Wordle TR','Can').innerText(),'—')
 assert.equal(await cell('Örnek','Bora').innerText(),'1.250');assert.equal(await p.locator('#rows .best').count(),2);assert.match(await p.textContent('#hint'),/herkese açık/)
 await p.locator('#rows tr[data-game="Wordle TR"] button').click();assert.equal(await p.locator('.details .grid').count(),1);assert(!(await p.textContent('.details')).includes('önce kendi'))
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/81-dun-tablo.png'})
 await p.click('#tabPlay');assert.deepEqual((await leaders()).filter(t=>!t.endsWith('—')),['👑 Lider: Ada','👑 Lider: Bora'])
 await p.click('#next');await p.waitForFunction(()=>day===today()&&me);assert((await leaders()).every(t=>t.includes('🔒')))
 assert.deepEqual(errors,[]);console.log('OK past days open to everybody, today still hidden')
}finally{await browser.close()}
