import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const b=await chromium.launch()
try {
 const p=await b.newPage({viewport:{width:360,height:800},serviceWorkers:'block'})
 await p.clock.install({time:new Date('2026-01-01T13:00:00Z')})
 await p.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
 let requests=0
 p.on('request',r=>{if(r.url()===base+'/api')requests++})
 await p.goto(base)
 await p.click('#pasteLink')
 await p.fill('#user','Test')
 await p.fill('#pass','deneme123')
 await p.click('form button.dark')
 await p.waitForSelector('#setup:text-is("Grup oluştur")')
 await p.click('#setup')
 await p.click('form button.dark')
 await p.waitForSelector('#club:visible')
 const hidden=async value=>p.evaluate(value=>{
   Object.defineProperty(document,'hidden',{value,configurable:true})
   document.dispatchEvent(new Event('visibilitychange'))
 },value)
 const seen=requests
 await hidden(true)
 await p.clock.fastForward(360000)
 assert.equal(requests,seen)
 const tick=async f=>{
   const done=p.waitForResponse(base+'/api',{timeout:3000})
   await f()
   const r=await done
   await r.finished()
   await p.waitForTimeout(100)
   return r.json()
 }
 assert.equal((await tick(()=>hidden(false))).poll,true)
 assert.equal((await tick(()=>p.clock.fastForward(8100))).unchanged,true)
 const before=requests
 await p.clock.fastForward(8500)
 assert.equal(requests,before)
 assert.equal((await tick(()=>p.clock.fastForward(8500))).unchanged,true)
 await tick(()=>p.clock.fastForward(310000))
 const idle=requests
 await p.clock.fastForward(240000)
 assert.equal(requests,idle)
 await tick(()=>p.evaluate(()=>document.dispatchEvent(new Event('pointerdown'))))
 console.log('OK simulated hidden, resume, backoff, idle stop and wake')
}finally{await b.close()}
