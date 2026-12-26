// Opens a suggested link and decides from the page's own words whether a game lives there and what it is called.
const plain=s=>s.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]/gu,'')
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',middot:'·',bull:'•',hellip:'…',rsquo:'’',lsquo:'‘',ouml:'ö',uuml:'ü',ccedil:'ç',Ouml:'Ö',Uuml:'Ü',Ccedil:'Ç'}
const text=s=>s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi,(all,d,h,n)=>{
  const code=d?Number(d):h?parseInt(h,16):0
  return code?code<0x110000?String.fromCodePoint(code):'':entities[n]??all
}).replace(/\p{C}/gu,' ').replace(/\s+/g,' ').trim()

// Pages about games, not games: videos, shops, encyclopedias, chats.
const elsewhere=/(^|\.)(youtube\.com|youtu\.be|wikipedia\.org|instagram\.com|tiktok\.com|twitter\.com|x\.com|facebook\.com|reddit\.com|discord\.com|discord\.gg|whatsapp\.com|t\.me|twitch\.tv|github\.com|apps\.apple\.com|play\.google\.com|steampowered\.com|steamcommunity\.com|epicgames\.com|amazon\.[a-z.]+|google\.[a-z.]+|medium\.com)$/
const strong=/(?<!\p{L})(?:games?|oyunu?|oyunları?|oyunudur|puzzles?|bulmacas?ı?|wordle|trivia|quiz(?:zes)?|crosswords?|sudoku|solitaire|jeux?|juegos?|spiele?|jogos?|gioco|giochi)(?!\p{L})/giu
const weak=/(?<!\p{L})(?:guess\p{L}*|tahmin\p{L}*|play\p{L}*|oyna\p{L}*|solve\p{L}*|daily|günlük|level|score|skor|puan|streak|challenge|tries|attempts|deneme\p{L}*)(?!\p{L})/giu

export function look(html,url){
  const attr=(tag,name)=>{
    const m=tag.match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'))
    return m?text(m[1]??m[2]??m[3]):''
  }
  const meta={}
  for(const [tag] of html.matchAll(/<meta\b[^>]*>/gi)){
    const key=(attr(tag,'property')||attr(tag,'name')).toLowerCase()
    if(key&&!(key in meta))meta[key]=attr(tag,'content')
  }
  const title=text(html.match(/<title\b[^>]*>([^<]*)/i)?.[1]||'')
  const lang=attr(html.match(/<html\b[^>]*>/i)?.[0]||'','lang').slice(0,2).toLowerCase()
  const host=url.hostname.replace(/^www\./,'')
  const labels=[...url.pathname.split('/').reverse(),...host.split('.').slice(0,-1)].map(s=>{try{return plain(decodeURIComponent(s))}catch{return ''}}).filter(s=>s.length>2)
  const parts=[meta['og:title'],title,meta['og:site_name'],meta['application-name']].filter(Boolean)
    .flatMap(s=>s.split(/\s+[-–—|·•]\s+|\s*[|·•—]\s*|:\s+/)).map(s=>s.trim()).filter(s=>plain(s))
  // "Daily Map Puzzle | Eradle" on eradle.com is Eradle: the part that also stands in the address is the name.
  const found=labels.flatMap(l=>parts.filter(p=>plain(p)===l))[0]
    ||labels.flatMap(l=>parts.filter(p=>plain(p).length>3&&l.startsWith(plain(p))))[0]||parts[0]||host
  const name=found===found.toLowerCase()&&!found.includes('.')?found[0].toLocaleUpperCase(lang==='tr'?'tr-TR':'en-US')+found.slice(1):found
  const words=[title,meta['og:title'],meta.description,meta['og:description'],meta['og:site_name'],meta.keywords,(url.hostname+url.pathname).replace(/[.\/_-]/g,' ')].filter(Boolean).join(' \n ')
  const hits=(re,s)=>new Set((s.match(re)||[]).map(w=>w.toLowerCase())).size
  let game=/"@type"\s*:\s*\[?\s*"(?:VideoGame|Game)"|"applicationCategory"\s*:\s*"[^"]*Game/i.test(html)||hits(strong,words)>0||hits(weak,words)>1
  // Without a description the visible text decides. Otherwise a newspaper with a puzzle corner would count.
  if(!game&&!meta.description&&!meta['og:description']){
    const body=text(html.replace(/<(script|style|svg|template)\b[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ')).slice(0,3000)
    game=hits(strong,body)>0&&hits(weak,body)>1
  }
  if(elsewhere.test(host)||/^(?:article|video|profile|music|book|product)/i.test(meta['og:type']||''))game=false
  const starts=[...parts,...labels].map(plain)
  return {game,lang:/^[a-z]{2}$/.test(lang)?lang:'',name:[...name].slice(0,40).join('').trim(),
    // A name given by a person must be the one the page or its address uses. "Wordle" is not "Worldle".
    fits:given=>{const g=plain(given);return g.length>1&&(starts.some(s=>s.startsWith(g)||s.length>3&&g.startsWith(s))||plain(host).includes(g))}}
}

export async function inspect(url,pages){
  try{
    const res=await fetch(pages?pages+'/'+url.host+url.pathname:url.href,{redirect:'follow',signal:AbortSignal.timeout(6000),
      headers:{'User-Agent':'Mozilla/5.0 (compatible; LinkPreview/1.0)',Accept:'text/html','Accept-Language':'tr,en;q=0.8'}})
    if(!res.ok||!/html/i.test(res.headers.get('Content-Type')||'')||!res.body){await res.body?.cancel();return null}
    const charset=res.headers.get('Content-Type').match(/charset=["']?([\w-]+)/i)?.[1]
    let decoder
    try{decoder=new TextDecoder(charset||'utf-8')}catch{decoder=new TextDecoder()}
    const reader=res.body.getReader()
    let html='', size=0
    while(size<500000){
      const {done,value}=await reader.read()
      if(done)break
      size+=value.byteLength
      html+=decoder.decode(value,{stream:true})
    }
    await reader.cancel().catch(()=>{})
    return look(html,url)
  }catch{return null}
}
