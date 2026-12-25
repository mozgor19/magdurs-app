// Use exactly the same top-level visible-result script as the app.
const fs = require('node:fs')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname,'mobile/assets/result.js'),'utf8')
const urls = Object.freeze({
  tr:'https://wordleturkce.bundle.app/',
  en:'https://www.nytimes.com/games/wordle/index.html',
  krillion:'https://krillion.io/',
  nadidle:'https://fevkaladle.com/nadidle/'
})
async function readScore(page,game) {
  if(!Object.hasOwn(urls,game) || page.url()!==urls[game])return null
  const script=source.replace('__PAGE__',urls[game])
  const score=await page.evaluate(script)
  if(!score || page.url()!==urls[game])return null
  await page.waitForTimeout(1000)
  if(page.url()!==urls[game] || await page.evaluate(script)!==score || page.url()!==urls[game])return null
  const index=Object.keys(urls).indexOf(game)
  if(index<2 ? !/^[1-6X]\/6$/.test(score) : !/^\d{1,4} m$/.test(score)||parseInt(score)>7000)return null
  return {game:index,score}
}
module.exports={readScore,urls}
