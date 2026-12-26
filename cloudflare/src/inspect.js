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

// What a game is about, in its page's words. The page's own title counts most. app.js has a drawing for each of these.
const topics=Object.entries({
  chess:'chess|satranç|checkmate',
  flag:'flags?|bayra(?:k|ğı)\\p{L}*|vexillolog\\p{L}*',
  map:'geograph\\p{L}*|geo\\p{L}*|coğrafya|countr(?:y|ies)|ülke\\p{L}*|maps?|harita\\p{L}*|globle|globe|world|dünya|cit(?:y|ies)|şehir\\p{L}*|capitals?|streets?',
  music:'music\\p{L}*|müzi\\p{L}*|songs?|şarkı\\p{L}*|heardle|bands?|bandle|melod\\p{L}*|lyrics?|albums?|artists?|tunes?',
  film:'movies?|films?|filmi|cinema|sinema|actors?|actress\\p{L}*|oyuncular|tv|dizi\\p{L}*|framed|series',
  number:'sudoku|numbers?|sayı\\p{L}*|math\\p{L}*|matematik|nerdle|digits?|rakam\\p{L}*|equations?|calculat\\p{L}*|denklem',
  word:'words?|kelime\\p{L}*|sözcük\\p{L}*|letters?|harf\\p{L}*|spell\\p{L}*|crosswords?|vocabulary|anagrams?|bulmaca kelime',
  animal:'animals?|hayvan\\p{L}*|birds?|kuş\\p{L}*|dogs?|cats?|kedi\\p{L}*|köpek\\p{L}*|fish|species|zoo\\p{L}*|dinosaurs?|insects?',
  food:'foods?|yemek\\p{L}*|recipes?|tarif\\p{L}*|dish(?:es)?|cuisines?|mutfak|restaurants?|cook\\p{L}*|fruits?|calories?',
  picture:'pictures?|images?|photos?|fotoğraf\\p{L}*|resim\\p{L}*|paintings?|artworks?|drawings?|pixels?|çizim\\p{L}*',
  sport:'football\\p{L}*|soccer|futbol\\p{L}*|basketball|basketbol|nba|nfl|baseball|tennis|tenis|athletes?|players?|sports?|spor|formula',
  game:'video games?|gamedle|pok[eé]mon|pokedle|league of legends|loldle|minecraft|champions?|video oyun\\p{L}*|characters?|anime',
  price:'prices?|fiyat\\p{L}*|costco|costs?|trade|exports?|products?|ürün\\p{L}*|money|econom\\p{L}*',
  time:'histor\\p{L}*|tarih\\p{L}*|years?|dates?|timeline|kronoloji|events?',
  people:'celebrit\\p{L}*|famous|ünlü\\p{L}*|persons?|faces?|who am i|ben kimim|biograph\\p{L}*',
  color:'colou?rs?|renk\\p{L}*|hex codes?|palette'
}).map(([topic,words])=>[topic,new RegExp('(?<!\\p{L})(?:'+words+')(?!\\p{L})','giu')])
export function topicOf(title,about=''){
  const kinds=(re,s)=>new Set((s.replace(/([a-zçğıöşü])([A-ZÇĞİÖŞÜ])/g,'$1 $2').match(re)||[]).map(w=>w.toLowerCase())).size
  const best=topics.map(([topic,re])=>[topic,3*kinds(re,title)+kinds(re,about)]).reduce((a,b)=>b[1]>a[1]?b:a)
  return best[1]?best[0]:''
}

// Every pattern below stops at the next "<" or has a bound, so a hostile page cannot keep the server busy.
function visible(html){
  const lower=html.toLowerCase(), open=/<(script|style|svg|template)\b/g
  let out='', at=0, m
  while(m=open.exec(lower)){
    out+=html.slice(at,m.index)+' '
    const end=lower.indexOf('</'+m[1],m.index)
    if(end<0){at=html.length;break}
    at=open.lastIndex=end
  }
  return (out+html.slice(at)).replace(/<[^<>]*>/g,' ')
}
export function look(html,url){
  const attr=(tag,name)=>{
    const m=tag.match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'))
    return m?text(m[1]??m[2]??m[3]):''
  }
  const meta=Object.create(null)
  for(const [tag] of html.matchAll(/<meta\b[^<>]{0,4000}>/gi)){
    const key=(attr(tag,'property')||attr(tag,'name')).toLowerCase()
    if(key&&!(key in meta))meta[key]=attr(tag,'content').slice(0,1000)
  }
  const title=text(html.match(/<title\b[^<>]{0,500}>([^<]{0,500})/i)?.[1]||'')
  const lang=attr(html.match(/<html\b[^<>]{0,2000}>/i)?.[0]||'','lang').slice(0,2).toLowerCase()
  const host=url.hostname.replace(/^www\./,'')
  const labels=[...url.pathname.split('/').reverse(),...host.split('.').slice(0,-1)].map(s=>{try{return plain(decodeURIComponent(s))}catch{return ''}}).filter(s=>s.length>2)
  const parts=[meta['og:title'],title,meta['og:site_name'],meta['application-name']].filter(Boolean)
    .flatMap(s=>s.split(/\s+[-–—|·•]\s+|\s*[|·•—]\s*|:\s+/)).map(s=>s.trim()).filter(s=>plain(s))
  // "Daily Map Puzzle | Eradle" on eradle.com is Eradle: the part that also stands in the address is the name.
  let found=labels.flatMap(l=>parts.filter(p=>plain(p)===l))[0]
    ||labels.flatMap(l=>parts.filter(p=>plain(p).length>3&&l.startsWith(plain(p))))[0]||parts[0]||host
  // "Chess.com Günlük Bulmaca" on chess.com is Chess: a card has room for a name, not for a headline.
  // Without the site's name in it, the last word of the address or the site itself gives the name.
  const long=found, hosts=host.split('.').slice(0,-1), wide=n=>[...n].length>16
  if(wide(found)||plain(found).startsWith(plain(host))){
    const brand=hosts.map(plain).find(l=>l.length>2&&plain(found).startsWith(l))
    const end=brand?[...found].findIndex((_,n,all)=>plain(all.slice(0,n+1).join(''))===brand):-1
    if(end>=0)found=[...found].slice(0,end+1).join('')
    else{
      const own=url.pathname.split('/').filter(p=>/^[a-z][a-z-]{2,15}$/.test(p)&&!/^(?:games?|play|daily|today|index|home|oyun\p{L}*|gunluk|puzzles?|app|web|www|[a-z]{2}-[a-z]{2})$/u.test(p)).pop()
      const short=parts.filter(p=>!wide(p)&&hosts.some(l=>plain(p).includes(plain(l)))||own&&plain(p)===plain(own))[0]
      found=short||(own||hosts[0]||host).split('-').map(w=>w&&w[0].toUpperCase()+w.slice(1)).join(' ')
    }
  }
  const name=found===found.toLowerCase()&&!found.includes('.')?found[0].toLocaleUpperCase(lang==='tr'?'tr-TR':'en-US')+found.slice(1):found
  const words=[title,meta['og:title'],meta.description,meta['og:description'],meta['og:site_name'],meta.keywords,(url.hostname+url.pathname).replace(/[.\/_-]/g,' ')].filter(Boolean).join(' \n ')
  const hits=(re,s)=>new Set((s.match(re)||[]).map(w=>w.toLowerCase())).size
  let game=/"@type"\s{0,9}:\s{0,9}\[?\s{0,9}"(?:VideoGame|Game)"|"applicationCategory"\s{0,9}:\s{0,9}"[^"]{0,99}Game/i.test(html)||hits(strong,words)>0||hits(weak,words)>1
  // Without a description the visible text decides. Otherwise a newspaper with a puzzle corner would count.
  if(!game&&!meta.description&&!meta['og:description']){
    const body=text(visible(html).slice(0,60000)).slice(0,3000)
    game=hits(strong,body)>0&&hits(weak,body)>1
  }
  if(elsewhere.test(host)||/^(?:article|video|profile|music|book|product)/i.test(meta['og:type']||''))game=false
  const starts=[...parts,...labels].map(plain)
  return {game,topic:topicOf([title,meta['og:title'],url.hostname.replace(/[.-]/g,' ')].filter(Boolean).join(' \n '),[meta.description,meta['og:description'],meta.keywords].filter(Boolean).join(' \n ')),lang:/^[a-z]{2}$/.test(lang)?lang:'',name:[...name].slice(0,40).join('').trim(),long:[...long].slice(0,40).join('').trim(),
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
