// Optional live check. Play manually in an isolated browser context.
const pw = require('playwright')
const {readScore,urls}=require('./score-reader.js')
async function check() {
  const [, , game, engine='chromium'] = process.argv
  if (!Object.hasOwn(urls,game) || !['webkit','chromium'].includes(engine)) {
    throw Error('node check-game.js tr|en|krillion|nadidle chromium|webkit')
  }
  const browser = await pw[engine].launch({headless:false})
  try {
    const page = await browser.newPage({
      ...pw.devices[engine==='webkit'?'iPhone 13':'Pixel 5'],
      timezoneId:'Europe/Istanbul'
    })
    await page.goto(urls[game],{waitUntil:'domcontentloaded'})
    console.log('Oyunu tamamla. Skor sadece terminalde gösterilecek.')
    let result
    while(!page.isClosed() && page.url()===urls[game]){
      result=await readScore(page,game)
      if(result)break
      await page.waitForTimeout(900)
    }
    if(!result)return
    console.log(engine,game,result)
    console.log('Test tamamlandı. Pencereyi kapatabilirsin.')
    await page.waitForEvent('close',{timeout:0}).catch(()=>{})
  } finally {
    await browser.close()
  }
}
check().catch(e=>{console.error(e.message);process.exitCode=1})
