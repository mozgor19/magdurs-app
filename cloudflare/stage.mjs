import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
const files=['index.html','app.js','style.css','lab.js','lab-math.js','lab-info.js','lab.css','sw.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
await mkdir('public',{recursive:true})
for(const name of await readdir('public'))if(![...files,'_headers'].includes(name))throw Error('Unexpected public file: '+name)
for(const name of files){
 let data=await readFile('../'+name)
 if(name==='index.html')data=data.toString().replace('<head>','<head><meta name="companion" content="true">').replace('Telefona ekle ve oyna','Web sürümünü kullan').replace('Oyunu bitirince','Wordle TR ve Size It Up bu sayfada, diğer oyunlar kendi sitelerinde açılır. Dönüşte sonucu kendin yapıştır. Skor otomatik okunmaz. Oyunu bitirince')
 await writeFile('public/'+name,data)
}
await writeFile('public/_headers',`/*
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-src https://wordleturkce.bundle.app https://magnitudle.com; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'
/sw.js
  Cache-Control: no-cache
`)
