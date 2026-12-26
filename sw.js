const cacheName='magdurs-shell-28'
const shell=['/','/style.css','/app.js','/manifest.webmanifest','/icon-180.png','/icon-192.png','/icon-512.png']
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting())
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys()
  await Promise.all(names.filter(n=>n.startsWith('magdurs-shell-')&&n!==cacheName).map(n=>caches.delete(n)))
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url)
  if(u.origin===location.origin && u.pathname==='/receive' && event.request.method==='POST'){
    event.respondWith(receive(event.request))
    return
  }
  if(event.request.method!=='GET'||u.origin!==location.origin||!shell.includes(u.pathname)||u.search)return
  event.respondWith(fetch(event.request).catch(()=>caches.match(u.pathname)))
})
// No query parameters, server upload or persistent share inbox.
async function receive(request){
  try{
    const fields=await request.formData()
    const title=fields.get('title')||''
    const text=fields.get('text')||''
    const url=fields.get('url')||''
    const value=[text.includes(title)?'':title,text,url].filter(Boolean).join('\n').trim()
    if(!value||value.length>4096)throw Error()
    const cached=await (await caches.open(cacheName)).match('/')
    if(!cached)throw Error()
    const html=await cached.text()
    const headers=new Headers(cached.headers)
    headers.delete('content-length')
    headers.delete('content-encoding')
    headers.set('Cache-Control','no-store')
    return new Response(html.replace('<head>','<head><meta name="incoming-result" content="'+encodeURIComponent(value)+'">'),{headers})
  }catch{
    return Response.redirect(new URL('/#paste',self.location.origin),303)
  }
}

