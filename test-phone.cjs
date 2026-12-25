// LAN-only test. The OS share target is simulated using the actual SW handler.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs'), vm=require('node:vm')
const base=process.argv[2]
assert(/^http:\/\/(?:192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+):8766$/.test(base))
async function receive(text){
 let handler
 const self={location:new URL(base),addEventListener:(type,fn)=>{if(type==='fetch')handler=fn}}
 const shell=new Response(fs.readFileSync('index.html'),{headers:{'Content-Type':'text/html; charset=utf-8'}})
 const caches={open:async()=>({match:async()=>shell})}
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,location:self.location,URL,Headers,Response,caches})
 const form=new FormData()
 form.set('text',text)
 let response
 handler({request:new Request(base+'/receive',{method:'POST',body:form}),respondWith:v=>response=v})
 return (await response).text()
}
async function main(){
 const browser=await chromium.launch()
 try{
 const errors=[]
 async function phone(width,height){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,timezoneId:'Europe/Istanbul'})
   p.setDefaultTimeout(5000)
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
   await p.goto(base)
   await p.waitForSelector('#demo')
   return p
 }
 const a=await phone(375,812),b=await phone(412,915)
 const enroll=async(p,name)=>{
   await p.tap('#setup');await p.fill('#name',name);await p.tap('form button.dark')
   await p.waitForSelector('#club:visible')
 }
 await enroll(a,'Demo Ada')
 await a.tap('#invite');await a.tap('#issue')
 const url=await a.inputValue('#message')
 await a.tap('#close')
 await b.goto(url)
 await b.waitForSelector('#intro:text-is("Gruba katıl")')
 await enroll(b,'Demo Bora')
 await a.waitForSelector('td:text-is("Demo Bora")')
 const paste=async(p,s)=>{
   await p.tap('#quick')
   await p.locator('#quickText').evaluate((el,text)=>{
     const d=new DataTransfer();d.setData('text/plain',text)
     el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,cancelable:true}))
   },s)
 }
 await paste(a,'Wordle Türkçe 150 4/6\n⬜⬜')
 assert.equal(await a.inputValue('#suggestion'),'4/6')
 assert.equal(await a.inputValue('#which'),'0')
 assert.match(await a.innerText('#progress'),/0 \/ 4/)
 await a.tap('#accept')
 await a.waitForSelector('#progress:has-text("1 / 4")')
 await paste(b,'Wordle Türkçe 150 2/6')
 await b.tap('#accept')
 await a.waitForSelector('td:text-is("2/6")')
 await paste(b,'Krillion 340m 55 pts')
 await b.waitForSelector('#error:has-text("Tek bir")')
 await b.tap('#close')
 const raw='Krillion #64 500 m 50 pts\n"><img src=x onerror=alert(1)>'
 const html=await receive(raw)
 assert(!html.includes('<img src=x'))
 // Simulate delivery of the handler's encoded meta element in the actual LAN app.
 const encoded=html.match(/name="incoming-result" content="([^"]+)"/)[1]
 assert.equal(decodeURIComponent(encoded).replaceAll('\r',''),raw)
 await b.addInitScript(encoded=>{
   if(location.hash)return
   const observer=new MutationObserver(()=>{
     if(!document.head)return
     observer.disconnect()
     const m=document.createElement('meta')
     m.name='incoming-result'
     m.content=encoded
     document.head.append(m)
   })
   observer.observe(document,{childList:true,subtree:true})
 },encoded)
 await b.goto(base)
 await b.waitForSelector('#accept')
 assert.equal(await b.inputValue('#suggestion'),'500 m')
 assert.equal(await b.inputValue('#which'),'2')
 assert(!b.url().includes('500'))
 assert.match(await b.innerText('#progress'),/1 \/ 4/)
 await b.tap('#accept')
 await b.waitForSelector('#progress:has-text("2 / 4")')
 assert(!(await a.innerText('#rows')).includes('500 m'))
 await paste(a,'Krillion 400 m')
 await a.tap('#accept')
 await a.waitForSelector('td:text-is("500 m")')
 for(const p of [a,b]){
   await p.reload();await p.waitForSelector('#progress:has-text("2 / 4")')
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),p.viewportSize().width)
 }
 assert.deepEqual(errors,[])
 console.log('PASS 375x812 + 412x915, private LAN, paste, approval, live, spoiler, reload, simulated share POST')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
