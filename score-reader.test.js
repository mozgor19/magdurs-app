const {readScore,urls}=require('./score-reader')
const assert=require('node:assert/strict')
;(async()=>{
 for(const [game,url] of Object.entries(urls)){
  const score=['tr','en'].includes(game)?'X/6':'300 m'
  const page={url:()=>url,evaluate:async script=>{
    assert(script.includes(url))
    assert(!/localStorage|sessionStorage|indexedDB/.test(script))
    return score
  },waitForTimeout:async()=>{}}
  assert.equal((await readScore(page,game)).score,score)
  assert.equal(await readScore({...page,url:()=>url+'?archive'},game),null)
  assert.equal(await readScore({...page,evaluate:async()=>'cevap'},game),null)
  let counter=0
  assert.equal(await readScore({...page,evaluate:async()=>counter++?'':score},game),null)
 }
 console.log('Reader OK')
})()
