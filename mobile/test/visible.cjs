const assert = require('node:assert/strict')
const pw = require('playwright')
const reader = require('node:fs').readFileSync('assets/result.js','utf8')
const cases = [
 ['https://wordleturkce.bundle.app/', ['Paylaş','3/6'],'3/6'],
 ['https://www.nytimes.com/games/wordle/index.html',null,'2/6'],
 ['https://krillion.io/', ['DEPTH','300m','DIVE COMPLETE','SCORE','30'],'300 m'],
 ['https://fevkaladle.com/nadidle/', ['DERİNLİK','200 m','SORU 7 / 7','PUAN','20','Sonuçlar'],'200 m']
]
async function run(engine) {
 const browser = await pw[engine].launch(engine==='webkit'&&process.env.WK ? {executablePath:process.env.WK}:{})
 try {
  for (const [url,parts,score] of cases) {
   if(process.env.FOCUS && !/wordleturkce|krillion/.test(url)) continue
   const p = await browser.newPage({...pw.devices[engine==='webkit'?'iPhone 13':'Pixel 5'],serviceWorkers:'block'})
   const html='<meta name="viewport" content="width=device-width"><meta charset="utf-8"><style>body{margin:10px}div{display:block;width:110px;line-height:20px}</style>'+
     (parts?parts.map(t=>'<div>'+t+'</div>').join(''):Array.from({length:30},(_,n)=>'<div data-state="'+(n<5?'absent':n<10?'correct':'empty')+'">A</div>').join(''))
   await p.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort())
   await p.goto(url)
   const script=reader.replace('__PAGE__',url)
   assert.equal(await p.evaluate(script),score,url)
   assert.equal(await p.evaluate(reader.replace('__PAGE__',url+'other')),'')
   await p.evaluate(()=>document.body.style.opacity=0)
   assert.equal(await p.evaluate(script),'')
   await p.evaluate(()=>{document.body.style.opacity=1;document.body.insertAdjacentHTML('beforeend','<aside style="position:fixed;inset:0;background:white"></aside>')})
   assert.equal(await p.evaluate(script),'')
   await p.evaluate(()=>{document.querySelector('aside').remove();document.querySelector('div').remove()})
   assert.equal(await p.evaluate(script),'')
   if (url.includes('wordleturkce')) {
     await p.evaluate(()=>{
       document.body.innerHTML='<game-app></game-app>'
       const shadow=el=>el.attachShadow({mode:'open'})
       const board=shadow(document.querySelector('game-app'))
       for(let r=0;r<6;r++){
         const row=shadow(board.appendChild(document.createElement('game-row')))
         for(let c=0;c<5;c++){
           const tile=shadow(row.appendChild(document.createElement('game-tile')))
           tile.innerHTML='<div class="tile" style="display:inline-block;width:36px;height:36px;background:rgb(120,124,126)">A</div>'
         }
         row.appendChild(document.createElement('br'))
       }
     })
     assert.equal(await p.evaluate(script),'X/6')
     await p.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<aside style="position:fixed;inset:0;background:white"></aside>'))
     assert.equal(await p.evaluate(script),'')
     await p.evaluate(()=>{
       document.querySelector('aside').remove()
       document.querySelector('game-app').shadowRoot.querySelectorAll('game-row')[2].shadowRoot.querySelectorAll('game-tile').forEach(t=>t.shadowRoot.querySelector('.tile').style.background='rgb(61,143,70)')
     })
     assert.equal(await p.evaluate(script),'3/6')
     await p.evaluate(()=>document.querySelector('game-app').shadowRoot.querySelector('game-row').shadowRoot.querySelector('game-tile').shadowRoot.querySelector('.tile').style.background='transparent')
     assert.equal(await p.evaluate(script),'')
   }
   await p.close()
   console.log(engine,url,'OK')
  }
 } finally {await browser.close()}
}
run('chromium').then(()=>run('webkit')).catch(e=>{console.error(e);process.exitCode=1})

