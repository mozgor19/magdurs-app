const companion=!!document.querySelector('meta[name=companion]')
const $ = id => document.getElementById(id)
const games = [
  ['Wordle TR','https://wordleturkce.bundle.app/','Türkçe'],
  ['Wordle EN','https://www.nytimes.com/games/wordle/index.html','İngilizce'],
  ['Krillion','https://krillion.io/','İngilizce'],
  ['Nadidle','https://fevkaladle.com/nadidle/','Türkçe'],
  ['Size It Up','https://magnitudle.com/size-it-up','İngilizce'],
  ['Minellion','https://minellion.io/','İngilizce']
]
// The local Python server only knows the first four.
if(!companion)games.length=4
games.forEach((g,i)=>g.id=i)
const builtin=games.length
// After the built-in games come the ones the group added by link: same shape, plus how their result is ranked.
function setGames(list=[]){
  games.length=builtin
  for(const g of list){
    if(!/^https?:\/\//.test(g.url))continue
    let lang=''
    try{if(g.lang)lang=new Intl.DisplayNames('tr',{type:'language'}).of(g.lang)}catch{}
    games.push(Object.assign([g.title,g.url,lang],{id:g.id,lower:g.lower,by:g.by,mine:g.mine,site:new URL(g.url).hostname.replace(/^www\./,'')}))
  }
}
const units=['','','m','m','puan','blok']
// These two sites allow being shown inside another page.
const framed=[0,4]
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b=>b.toString(16).padStart(2,'0')).join('')
// The service worker supplies text only after a user invokes the OS share target.
if(location.port==='8766'){
  const banner=document.createElement('div')
  banner.id='demo'
  banner.textContent='Yerel ağ denemesi · Yalnızca yapay isim ve skor kullan.'
  document.body.prepend(banner)
}
const payload=document.querySelector('meta[name="incoming-result"]')
let pendingText=payload?decodeURIComponent(payload.content):''
payload?.remove()
if(location.pathname==='/receive')history.replaceState(null,'','/')
function handleIncoming(){
  if(!pendingText||!me||$('modal').open)return
  const text=pendingText
  pendingText=''
  review(text)
}
// Taken from the games' own share code: "Wordle Türkçe 1234 4/6", "Wordle 1,643 4/6*", "Krillion #163 🦐", "Nadidle #7 · 440 puan · 4.400 m",
// "Size It Up #58 … Score: 412/500" with five rows, "Minellion #49 … 87 blocks · Y -23 (Deepslate)" with one.
const labels=[/wordle[\s-]*(?:tr\b|türkçe|turkce)|wordleturkce\.bundle/i,/wordle[\s-]*en\b|nytimes\.com|wordle\s+[\d.,]+\s+[1-6X]\s*\/\s*6/i,/\bkrillion\b/i,/\bnadidle\b/i,/\bsize it up\b|magnitudle\.com/i,/\bminellion\b/i].slice(0,games.length)
function gamesIn(raw){
  const text=raw.normalize('NFC'), low=text.toLocaleLowerCase('tr-TR')
  const word=t=>new RegExp('(?<![\\p{L}\\p{N}])'+t.toLocaleLowerCase('tr-TR').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','u')
  const own=games.map((g,i)=>i).slice(builtin).filter(i=>word(games[i][0]).test(low)||low.includes(games[i].site))
  // "Wordle Deutsch 12 4/6" is that game, not the Wordle its name contains.
  const all=[...labels.map((re,i)=>re.test(text)?i:-1).filter(i=>i>=0&&!own.some(o=>/wordle/i.test(games[o][0])&&i<2||games[o][0].toLowerCase().includes(games[i][0].toLowerCase()))),...own]
  if(all.length<2||!own.length)return all
  // A text may mention another game further down. The one in its first line counts.
  const top=low.trim().split('\n')[0], first=all.filter(i=>word(games[i][0]).test(top))
  return first.length===1?first:all
}
function saved(){
  const text=signedIn&&known().length>1?'Sonuç bütün gruplarına kaydedildi.':'Sonuç kaydedildi.'
  if(companion&&page!=='table')notice(text,'Tabloyu gör',()=>goPage('table'))
  else notice(text)
}
// The same sites have extra puzzles that are not the daily one everybody plays.
const extraPuzzle=text=>/\b(?:minellion|size it up)\s+unlimited\b|\bsize it up:/i.test(text)
// Vexle has two daily games: the flag drawing in percent and the guessing in tries. A group's card holds one of them.
const otherVexle=(i,text)=>i>=builtin&&/^vexle$/i.test(games[i][0])&&games[i].lower!==null&&/\bvexle\s+(?:#|daily draw)/i.test(text)&&games[i].lower!==(/\bvexle\s+#/i.test(text)?1:0)
function unread(text){
  const vexle=games.findIndex((g,i)=>otherVexle(i,text))
  if(vexle>=0)return 'Bu, Vexle’ın diğer oyunu. Grubunuz '+(games[vexle].lower?'bayrak tahmin etme oyununu (3/6 gibi)':'Daily Draw oyununu (yüzde)')+' oynuyor.'
  if(extraPuzzle(text))return 'Bu, günün oyunu değil. Günlük oyunun sonucunu yapıştır.'
  const seen=text.trim().replace(/\s+/g,' ')
  return seen?'Bu metinde skor bulamadım: “'+seen.slice(0,60)+(seen.length>60?'…':'')+'”. Skoru elle girebilirsin.':'Panoda metin yok. Oyunda önce sonucu kopyala.'
}
// Arrows and check marks are drawn as text without this sign.
const pretty=grid=>grid.replace(/[↔-↙☑✔✖❤⬅-⬇➡]/gu,'$&\uFE0F')
// Every tile gets the same width and the numbers a column of their own, so the rows stand exactly under each other.
function drawGrid(box,grid){
  box.classList.add('grid')
  box.replaceChildren()
  grid.split('\n').forEach((line,n)=>{
    if(n)box.append('\n')
    const [,cells,rest]=line.match(/^(\S*)(.*)$/)
    for(const c of cells)box.append(Object.assign(document.createElement('span'),{textContent:pretty(c)}))
    if(rest)box.append(Object.assign(document.createElement('em'),{textContent:rest}))
  })
  return box
}
// The emoji rows of a share text, or '' when they are missing or do not fit the score.
const tiles=['🟩🟨⬛⬜🟧🟦','🟩🟨⬛⬜🟧🟦','🫧🤡🐟🦑🏮🌟⬛','⬜🟫🟦🟥🟪🧿⬛','🟥⬜','🟧🟪🟦🟨⬜🟫⬛']
function gridIn(i,text,score){
  if(i>=builtin){
    const rows=text.replace(/[\uFE0F\u20E3]/g,'').split(/\r?\n/).map(line=>line.trim().replace(/(?<=\p{Extended_Pictographic})\s+(?=\p{Extended_Pictographic})/gu,''))
      .filter(line=>/^\p{Extended_Pictographic}{1,12}(?: \d{1,3}%?)?$/u.test(line))
    return score?rows.slice(0,10).join('\n'):''
  }
  const rows=text.replace(/\uFE0F/g,'').match(new RegExp('['+tiles[i]+']{'+(i<2||i===4?5:7)+'}'+(i===4?' (?:100|[1-9]?\\d)(?!\\d)':''),'gu'))||[]
  return score&&rows.length===(i<2?Number(score[0])||6:i===4?5:1)?rows.join('\n'):''
}
const finalNote='Kaydettikten sonra değiştiremez ve silemezsin. Arkadaşlarının skorları açılır.'
function review(raw){
  const text=raw.trim()
  if(!text||text.length>4096){
    pasteBox(unread(text))
    return
  }
  if(text.startsWith('Mağdurs •')){
    importBox(text)
    return
  }
  const matches=gamesIn(text)
  const chosen=matches.length===1?matches[0]:-1
  // Added games read almost any number, so they only take part when the text names them.
  const candidates=games.map((_,i)=>i<builtin||i===chosen?cleanScore(i,parse(i,text)):'')
  if(matches.length>1||!candidates.some(Boolean)||chosen>=0&&!candidates[chosen]){
    pasteBox(matches.length>1?'Bu metinde birden fazla oyun var. Tek tek yapıştır.':unread(text))
    return
  }
  const rows=candidates.map((score,i)=>gridIn(i,text,score))
  openBox('Emin misin?','<form><p id="where"></p><label>Oyun<select id="which" required><option value="">Oyun seç</option></select></label><label>Skor<input id="suggestion" readonly required></label><pre class="grid"></pre><p id="replace"></p><button class="dark" id="accept" disabled>Eminim, kaydet</button> <button type="button" id="again">Yeniden yapıştır</button></form>')
  $('where').textContent=title+' • '+label()+' • '+me.name
  const select=$('which')
  for(const [i,score] of candidates.entries()){
    if(score&&(chosen<0||chosen===i))select.add(new Option(games[i][0],String(i)))
  }
  select.onchange=()=>{
    const i=select.value
    $('suggestion').value=candidates[i]||''
    $('accept').disabled=!candidates[i]||!!me.scores[i]
    drawGrid($('content').querySelector('.grid'),rows[i]||'')
    $('replace').textContent=me.scores[i]?'Bu oyunun skorunu zaten girdin: '+nice(i,me.scores[i])+'. Kaydedilen skor değiştirilemez.':candidates[i]?finalNote:''
  }
  if(chosen>=0)select.value=String(chosen)
  select.onchange()
  $('again').onclick=()=>pasteBox()
  $('content').querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const i=select.value
    if(i!==''&&candidates[i]&&await sync({game:games[i].id,score:candidates[i],grid:rows[i]})){
      $('modal').close()
      saved()
    }
  }
}
function pasteBox(error=''){
  openBox('Sonucu yapıştır','<label>Oyunun paylaşım metni<textarea id="quickText" '+(error?'':'autofocus ')+'rows="3" placeholder="Buraya yapıştır"></textarea></label><button class="dark" id="inspect">Kontrol et</button>')
  $('error').textContent=error
  $('quickText').onpaste=e=>{
    if(!e.clipboardData)return
    e.preventDefault()
    review(e.clipboardData.getData('text/plain'))
  }
  $('inspect').onclick=()=>review($('quickText').value)
}
$('quick').onclick=async()=>{
  if(!me)return
  try{
    const text=await navigator.clipboard.readText()
    if(!me)return
    review(text)
  }catch{pasteBox()}
}


const route=location.hash.match(/^#([a-f0-9]{32})(?:\.([a-f0-9]{48}))?$/)
const fresh=location.hash==='#new'
const room=route?.[1]||(!fresh&&localStorage.room)||uid()
let invitation=route?.[2]||''
// Signed in browsers use one key for every group. Others keep a key per group.
const signedIn=companion&&!!localStorage.login
const token=signedIn?localStorage.login:localStorage[room] ||=uid()
const known=()=>JSON.parse(localStorage.getItem('clubs-v1')||'[]')
let member=false, admin=false, title='', version='', live, retry, writing=false, ready=false
window.onhashchange=()=>location.reload()
const dates=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'})
const today=()=>dates.format(new Date())
// The server says when its calendar starts.
let since='2000-01-01'
let current=today(),day=current,players=[],ideas=[],voids=[],me,seq=0,timer,outcome,returning=null
const label=()=>new Date(day+'T12:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Istanbul'})
function notice(message,label,action){
  $('toast').textContent=message
  if(label)$('toast').append(Object.assign(document.createElement('button'),{textContent:label,onclick(){$('toast').textContent='';action()}}))
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').textContent='',label?7000:3500)
}
function remember(){
  const list=known().filter(c=>c.room!==room)
  localStorage.setItem('clubs-v1',JSON.stringify([{room,title},...list]))
  localStorage.room=room
  invitation=''
  history.replaceState(history.state,'','#'+room)
}
async function accountCall(action,extra={}){
  const key=localStorage.login||uid()
  let res,data
  try{
    res=await fetch('/api',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,token:key,...extra})})
    data=await res.json()
  }catch{throw Error('Sunucuya ulaşılamadı. Yeniden dene.')}
  if(!res.ok)throw Object.assign(Error(data),{code:res.status})
  if(data.rooms){
    localStorage.login=key
    localStorage.accountName=data.name
    localStorage.accountAdmin=data.admin?'1':''
    localStorage.setItem('clubs-v1',JSON.stringify(data.rooms))
  }
  return data
}
// The password never leaves the browser, only a slow one-way key made from it does.
async function passwordKey(name,password){
  const slug=name.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('tr-TR').replace(/ı/g,'i')
  const text=s=>new TextEncoder().encode(s)
  const base=await crypto.subtle.importKey('raw',text(password.normalize('NFC')),'PBKDF2',false,['deriveBits'])
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:text('magdurs:v1:'+slug),iterations:600000},base,256)
  return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('')
}
function forgetAccount(){
  for(const c of known())localStorage.removeItem(c.room)
  for(const k of ['login','accountName','accountAdmin','clubs-v1','room'])localStorage.removeItem(k)
}
function authBox(register=false){
  openBox(register?'Hesap oluştur':'Giriş yap','<form><label>Kullanıcı adı<input id="user" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="24" required autofocus></label><label>Şifre<input id="pass" type="password" autocomplete="'+(register?'new':'current')+'-password" minlength="6" maxlength="100" required></label>'+(register?'<p>Arkadaşların seni kullanıcı adınla görür. Şifreyi telefonuna kaydet.</p>':'')+'<button class="dark">'+(register?'Hesap oluştur':'Giriş yap')+'</button> <button type="button" id="swap">'+(register?'Hesabım var':'Hesap oluştur')+'</button></form>')
  const old=$('user')
  $('swap').onclick=()=>{
    const name=old.value
    authBox(!register)
    $('user').value=name
  }
  const button=$('content').querySelector('form button.dark')
  $('content').querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const name=$('user').value.trim().replace(/\s+/g,' ')
    if(!validName(name)){$('error').textContent='Kullanıcı adı harf veya rakamla başlamalı, en fazla 24 karakter olmalı.';return}
    button.disabled=true
    $('error').textContent=''
    try{
      const before=known().filter(c=>localStorage[c.room]).slice(0,30).map(c=>({room:c.room,token:localStorage[c.room]}))
      const {rooms}=await accountCall(register?'register':'login',{name,password:await passwordKey(name,$('pass').value),links:before})
      for(const c of before){
        const prefix='friends-v1/'+c.room+'/'
        for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix+c.token+'/'))){
          localStorage[k.replace(c.token,localStorage.login)]=localStorage[k]
          localStorage.removeItem(k)
        }
        localStorage.removeItem(c.room)
      }
      if(!rooms.some(c=>c.room===localStorage.room)){
        if(rooms.length)localStorage.room=rooms[0].room
        else localStorage.removeItem('room')
      }
      location.reload()
    }catch(e){
      $('error').textContent=e.message
      button.disabled=false
    }
  }
}
async function refreshAccount(){
  if(!signedIn)return
  try{
    const {rooms}=await accountCall('account')
    if(!route&&!fresh&&!member&&!writing&&rooms.length&&!rooms.some(c=>c.room===localStorage.room))go('#'+rooms[0].room)
  }catch(e){
    if(e.code===401){forgetAccount();location.reload()}
  }
}
let shortPoll=false, quiet=0, lastTouch=Date.now()
function touch(){
  if(!shortPoll)return
  const stale=Date.now()-lastTouch>60000
  lastTouch=Date.now()
  if(stale&&!writing&&!document.hidden)sync({},true)
}
for(const event of ['pointerdown','keydown'])document.addEventListener(event,touch,{passive:true})
function stopLive(){
  clearTimeout(retry)
  if(live)seq++
  live?.abort()
  live=null
}
function status(text,ok=false){
  $('status').textContent=text
  $('status').classList.toggle('online',ok)
}
async function sync(change={},wait=false){
  if(writing||(wait&&document.hidden))return false
  stopLive()
  const request=++seq
  const action=change.action||('game' in change?'save':'name' in change?'rename':'read')
  writing=action!=='read'
  const controller=new AbortController()
  if(!writing)live=controller
  const timeout=setTimeout(()=>controller.abort(),wait&&!shortPoll?27000:action==='suggest'||action==='adopt'?20000:10000)
  let again=0
  try{
    const res=await fetch('/api',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({room,token,day,action,...change,...(wait?{wait:version}:{})})})
    const data=await res.json()
    if(request!==seq)return false
    if(res.status===403){
      const was=member
      member=false;me=null;admin=false;players=[];ideas=[];voids=[];setGames();version='';ready=true
      if(was)$('modal').close()
      render()
      if(action!=='read'||was)throw Error(data)
      return false
    }
    if(!res.ok)throw Error(data)
    shortPoll=data.poll===true
    outcome=data.outcome
    quiet=wait&&data.unchanged?Math.min(4,quiet+1):0
    if(!wait)lastTouch=Date.now()
    const redraw=!wait||data.version!==version
    ready=member=true
    version=data.version;since=data.since||since;admin=data.admin;title=data.title
    if(redraw){
      ideas=data.suggestions||[]
      voids=data.voids||[]
      setGames(data.games)
      players=data.players.map(p=>{
        const added=games.slice(builtin).map(g=>p.extra?.[g.id]||{score:'',grid:'',played:false})
        return {...p,scores:[...p.scores,...added.map(x=>x.score)].map((v,i)=>cleanScore(i,v)),grids:[...p.grids||[],...added.map(x=>x.grid)],
          played:p.played&&[...p.played,...added.map(x=>x.played)]}
      })
      me=players.find(p=>p.me)
      remember()
      render()
    }
    status(shortPoll?'Eşitlendi':'Canlı',true)
    handleIncoming()
    if(returning!==null&&me&&!$('modal').open){
      const i=games.findIndex(g=>g.id===returning)
      returning=null
      if(i>=0)edit(i)
    }
    // Members from before accounts are asked once per visit. Their group keeps working meanwhile.
    if(companion&&!signedIn&&!$('modal').open&&!sessionStorage.asked){
      sessionStorage.asked='1'
      authBox(true)
      $('content').querySelector('form').insertAdjacentHTML('afterbegin','<p>Bir kez hesap oluştur, grupların her telefonda ve bilgisayarda açılsın.</p>')
    }
    if(data.invite)shareBox('Tek kullanımlık davet',location.origin+'/#'+room+'.'+data.invite,
      'Bağlantı 24 saat geçerli. Yeni bağlantı öncekini iptal eder.'+
      (['localhost','127.0.0.1'].includes(location.hostname)?' Bu adres yalnızca bu bilgisayarda çalışır. Telefon için önce ortak sunucu adresini aç.':''))
    return true
  }catch(e){
    if(request!==seq)return false
    const network=e instanceof TypeError||e.name==='AbortError'||e instanceof SyntaxError
    if(network||wait){
      status('Bağlantı yok')
      again=shortPoll?60000:4000
      if(!member){ready=true;render()}
    }
    const msg=network?'Sunucuya ulaşılamadı. Kayıt onaylanmadı.':e.message
    if(!wait){
      if($('modal').open)$('error').textContent=msg
      else notice(msg)
    }
    return false
  }finally{
    clearTimeout(timeout)
    if(request===seq){
      writing=false
      const idle=Date.now()-lastTouch
      const delay=shortPoll?Math.min(120000,8000*2**quiet):150
      if(!document.hidden&&(member||again)&&(!shortPoll||idle<300000)){
        retry=setTimeout(()=>sync({},!again),again||delay)
      }
    }
  }
}
function go(hash){
  if(location.hash===hash)location.reload()
  else location.hash=hash
}
function linkBox(){
  openBox('Davetle katıl','<form><label>Davet bağlantısı<input id="link" type="url" autofocus required></label><button class="dark">Devam et</button></form>')
  $('content').querySelector('form').onsubmit=e=>{
    e.preventDefault()
    try{
      const url=new URL($('link').value)
      if(url.origin!==location.origin||!/^#[a-f0-9]{32}\.[a-f0-9]{48}$/.test(url.hash))throw Error()
      go(url.hash)
    }catch{$('error').textContent='Bu sunucuya ait tam davet bağlantısını yapıştır.'}
  }
}
function groups(){
  openBox('Gruplar','<div id="clubs"></div><button id="newClub">Yeni grup</button> <button id="joinClub">Davetle katıl</button>')
  for(const c of known()){
    const b=document.createElement('button')
    b.textContent=c.title+(c.room===room?' ✓':'')
    b.onclick=()=>go('#'+c.room)
    $('clubs').append(b)
  }
  $('newClub').onclick=()=>go('#new')
  $('joinClub').onclick=linkBox
  if(!admin)return
  const box=document.createElement('div')
  box.innerHTML='<h3>Üyelik yönetimi</h3><button id="cancelInvite">Açık daveti iptal et</button>'
  $('content').append(box)
  $('cancelInvite').onclick=async()=>{
    if(await sync({action:'cancel'})){$('modal').close();notice('Davet iptal edildi.')}
  }
  for(const p of players.filter(x=>!x.me)){
    const b=document.createElement('button')
    b.textContent=p.name+' · Erişimi kaldır'
    b.onclick=async()=>{
      if(confirm(p.name+' gruba erişimini kaybedecek ve açık davet iptal edilecek. Devam edilsin mi?')&&await sync({action:'remove',target:p.name}))$('modal').close()
    }
    box.append(b)
  }
}
$('group').onclick=$('roomName').onclick=groups
for(const e of document.querySelectorAll('p.cloud'))e.hidden=!companion

// Games, table, statistics and suggestions are pages of their own. The phone's back button returns to the games.
// The local Python server has neither statistics nor suggestions and keeps its one long page.
const tabs={play:'tabPlay',table:'tabTable',stats:'tabStats',ideas:'tabIdeas'}
let page=companion&&history.state?.page in tabs?history.state.page:'play', stats=null, range='week'
function showPage(next){
  next=next in tabs?next:'play'
  // An offer to go somewhere is over once the page changes.
  if(next!==page&&$('toast').querySelector('button'))$('toast').textContent=''
  page=next
  if(!companion){$('stats').hidden=$('ideas').hidden=true;return}
  // Without a group there is nothing to show on the other pages. A reload waits for the group on its own page.
  const seen=member||!ready?page:'play'
  $('dayBar').hidden=seen==='stats'||seen==='ideas'
  $('play').hidden=$('help').hidden=seen!=='play'
  $('table').hidden=seen!=='table'
  $('stats').hidden=seen!=='stats'
  $('ideas').hidden=seen!=='ideas'
  $('tableTitle').hidden=true
  $('title').textContent=seen==='table'?'Grup tablosu':day===today()?'Günün oyunları':'Geçmiş sonuçlar'
  for(const [name,tab] of Object.entries(tabs))$(tab).setAttribute('aria-pressed',name===seen)
  if(seen==='stats'&&member)loadStats()
}
function goPage(next){
  if(next===page)return scrollTo(0,0)
  // One step back is always the games, however many pages were visited in between.
  if(next==='play'&&history.state?.page)return history.back()
  if(next!=='play')history[page==='play'?'pushState':'replaceState']({page:next},'')
  showPage(next)
  scrollTo(0,0)
}
for(const [name,tab] of Object.entries(tabs))$(tab).onclick=()=>goPage(name)
window.addEventListener('popstate',()=>showPage(history.state?.page))
$('week').onclick=()=>{range='week';drawStats()}
$('all').onclick=()=>{range='all';drawStats()}
async function loadStats(){
  drawStats()
  try{
    const res=await fetch('/api',{method:'POST',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,day:today(),action:'stats'})})
    const data=await res.json()
    if(!res.ok)throw Error(data)
    stats=data
    drawStats()
  }catch{if(!stats)$('period').textContent='İstatistikler yüklenemedi. Yenilemek için sekmeye tekrar gir.'}
}
// Most days won first, then the better average. Equal on both means a shared place.
function ranking(rows,lowerIsBetter){
  const side=r=>r.average===null?-Infinity:lowerIsBetter?-r.average:r.average
  const sorted=rows.filter(r=>r.played).sort((a,b)=>b.wins-a.wins||side(b)-side(a)||a.name.localeCompare(b.name,'tr'))
  const top=sorted[0]
  return {sorted,first:top?.wins?sorted.filter(r=>r.wins===top.wins&&side(r)===side(top)):[]}
}
function drawStats(){
  $('week').setAttribute('aria-pressed',range==='week')
  $('all').setAttribute('aria-pressed',range==='all')
  $('boards').replaceChildren()
  if(!stats){$('period').textContent='Yükleniyor…';return}
  const nice=d=>new Date(d+'T12:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'long',timeZone:'Europe/Istanbul'})
  const from=range==='week'?stats.from:stats.since
  $('period').textContent=from===stats.today?nice(from):nice(from)+' – '+nice(stats.today)
  const add=(parent,tag,cls,text)=>{
    const e=document.createElement(tag)
    if(cls)e.className=cls
    if(text!==undefined)e.textContent=text
    parent.append(e)
    return e
  }
  function board(name,rows,i){
    const {sorted,first}=ranking(rows,i!==undefined&&lowWins(i))
    if(i>=builtin&&!sorted.length)return
    const box=add($('boards'),'section','board')
    if(i!==undefined)box.dataset.game=i<6?i:'x'+i%6
    add(box,'h2','',name)
    add(box,'p','first','👑 '+(range==='week'?'Haftanın lideri: ':'Genel lider: ')+(first.map(r=>r.name).join(', ')||'—'))
    if(!sorted.length){add(box,'p','','Henüz sonuç yok.');return}
    for(const r of sorted){
      const row=add(box,'div','rank'+(r.me?' self':''))
      add(row,'strong','',r.name+(r.me?' (sen)':''))
      add(row,'span','',r.wins+' birincilik')
      if(i!==undefined&&r.average!==null)add(row,'span','','Ort. '+r.average.toLocaleString('tr-TR',{maximumFractionDigits:i<2||i>=builtin&&r.average<1000?1:0})+(units[i]?' '+units[i]:''))
      add(row,'span','',r.played+(i===undefined?' oyun':' gün'))
    }
  }
  const sum=(list,k)=>list.reduce((n,x)=>n+x[k],0)
  const none={wins:0,played:0,average:null}
  const of=p=>games.map((g,i)=>(i<builtin?p[range][i]:p.extra?.[g.id]?.[range])||none)
  board('Bütün oyunlar',stats.players.map(p=>({name:p.name,me:p.me,wins:sum(of(p),'wins'),played:sum(of(p),'played'),average:null})))
  games.forEach(([name],i)=>board(name,stats.players.map(p=>({name:p.name,me:p.me,...of(p)[i]})),i))
  add($('boards'),'p','','Lider, en çok gün birinci olandır. Oyunlarda eşitlik olursa ortalamaya bakılır. Bilinemeyen Wordle 7 deneme sayılır. Bugün skorunu girmediğin oyun, sen girene kadar hesaba katılmaz.')
}

// Drawings for added games, by the site they live on. Any other game gets a tile with its first letter.
const drawings={
  'worldle.teuteuf.fr':'<circle cx="75" cy="66" r="42" fill="#6db9ee"/><path fill="#6fc35a" d="M41 50q8-15 25-20 9 4 4 12t-9 9q2 9-6 11-8-3-14-12Zm39 0q14-9 30-2 9 11 6 24-8 14-17 24-9-5-8-17-15-5-11-29Zm-33 26q12-2 18 8-1 11-7 16-10-8-11-24Z"/>',
  'travle.earth':'<path d="M38 92q4-26 30-24t24-14q-2-18 20-20" stroke-dasharray="1 9" stroke-width="5"/><circle cx="36" cy="96" r="10" fill="#6be3a4"/><circle cx="70" cy="68" r="7" fill="#fffdf4"/><path fill="#ff865d" d="M112 62q-19-20-19-33a19 19 0 0 1 38 0q0 13-19 33Z"/><circle cx="112" cy="29" r="7" fill="#fffdf4"/>',
  'geogridgame.com':'<g transform="rotate(-6 75 66)"><rect x="34" y="25" width="82" height="82" rx="10" fill="#fffdf4"/><path stroke="none" fill="#6be3a4" d="M36 36q0-9 9-9h15v25H36Zm53 16h25v27H89Z"/><path stroke="none" fill="#ffb541" d="M62 52h26v27H62Z"/><path stroke="none" fill="#ff8b84" d="M36 81h25v24H45q-9 0-9-9Z"/><path d="M61.5 25v82m27-82v82M34 52h82M34 80h82"/><rect x="34" y="25" width="82" height="82" rx="10"/></g>',
  'vexle.org':'<path d="M42 22v90" stroke-width="5"/><path fill="#ff7b6b" d="M42 27q20-11 38 0t38 0v19q-20 11-38 0t-38 0Z"/><path fill="#fffdf4" d="M42 46q20-11 38 0t38 0v18q-20 11-38 0t-38 0Z"/><path fill="#55b9ef" d="M42 64q20-11 38 0t38 0v18q-20 11-38 0t-38 0Z"/>',
  'angle.wtf':'<path fill="#ffce51" d="M36 98h48q0-23-15-37Z"/><path d="M122 98H36l56-66" stroke-width="5"/><path d="M84 98q0-23-15-37"/><circle cx="36" cy="98" r="7" fill="#ff7b6b"/>',
  'timeguessr.com':'<g transform="rotate(-7 66 62)"><rect x="24" y="28" width="76" height="72" rx="6" fill="#fffdf4"/><path fill="#8fd0f5" d="M32 36h60v42H32Z"/><path fill="#6fc35a" d="m32 78 18-24 14 15 9-9 19 18Z"/><circle cx="78" cy="47" r="5" fill="#ffce51"/></g><circle cx="104" cy="82" r="25" fill="#ffce51"/><path d="M104 67v15l11 7"/>',
  'eradle.com':'<path fill="#f6d79b" d="m28 38 31-10 32 10 31-10v66l-31 10-32-10-31 10Z"/><path d="M59 28v66m32-56v66" stroke-width="2.4"/><path d="M38 78q12-20 27-12t18-14" stroke="#c0563f" stroke-dasharray="6 6"/><path d="m92 47 12 12m0-12L92 59" stroke="#c0563f" stroke-width="5"/>'
}
function letterArt(name){
  const letter=[...name.toLocaleUpperCase('tr-TR')].find(c=>/[\p{L}\p{N}]/u.test(c))||'?'
  return '<g transform="translate(43 30) rotate(-8 32 32)"><rect y="5" width="66" height="66" rx="13" fill="#242322"/><rect width="66" height="66" rx="13" fill="#fffdf4"/><text x="33" y="49" font-size="45" text-anchor="middle" stroke="none" fill="#242322">'+letter+'</text></g><circle cx="114" cy="88" r="13" fill="#ff865d"/><path fill="#fffdf4" stroke-width="2.4" d="m110 81 11 7-11 7Z"/>'
}
function art(i){
  const stars='<path d="M23 22v18m-9-9h18M131 87v14m-7-7h14" stroke-width="3"/><circle cx="116" cy="16" r="3" fill="#222"/>'
  const tile=(x,y,r,c,l)=>`<g transform="translate(${x} ${y}) rotate(${r} 28 28)"><rect y="4" width="56" height="56" rx="10" fill="#242322"/><rect width="56" height="56" rx="10" fill="${c}"/><text x="28" y="41" font-size="37" text-anchor="middle" stroke="none" fill="#242322">${l}</text></g>`
  return `<svg aria-hidden="true" viewBox="0 0 150 125" fill="none" stroke="#242322" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${stars}${i>=builtin?drawings[games[i].site]||letterArt(games[i][0]):i<2?tile(29,47,-13,'#fffdf4',i?'W':'T')+tile(72,26,12,i?'#ffb541':'#6be3a4',i?'E':'Ş'):i===4?
  '<path fill="#fffdf4" d="M22 104V36h24v68Z"/><path d="M22 53h10M22 70h14M22 87h10" stroke-width="3"/><path fill="#ff7b6b" d="M62 104V74h26v30Z"/><path fill="#ffce51" d="M98 104V52q0-14 14-14t14 14v52Z"/><path d="M12 104h124"/><path d="M75 62V44m-6 7 6-7 6 7" stroke-width="3.6"/>':i===5?
  '<g transform="rotate(-8 75 68)"><path fill="#8a5a3c" d="M36 42h74v66H36Z"/><path fill="#6fc35a" d="M36 42h74v21h-9v8H88v-8H75v11H62V63H49v8H36Z"/><path fill="#b98560" stroke="none" d="M47 82h11v11H47zm36 6h11v11H83z"/></g><path fill="#c98d4f" d="m64 92 44-52 9 8-44 52Z"/><path fill="#5fd6e0" d="M80 24q34-2 50 36l-10 5Q105 40 77 36Z"/>':i===2?
  '<g transform="rotate(-12 75 65)"><path d="M62 48V24h22v10H73v14M45 61 20 46v40l25-13" fill="#ff865d"/><rect x="33" y="41" width="100" height="55" rx="28" fill="#ffce51"/><circle cx="98" cy="68" r="21" fill="#fff"/><circle cx="98" cy="68" r="14" fill="#55b9ef"/><path d="m93 66 5-5" stroke="white"/><path d="M48 63h12m-12 9h12"/></g><circle cx="134" cy="31" r="6" fill="white"/>':
  '<path fill="#ff8b84" d="M38 66Q32 20 75 20T112 66Q126 82 135 67Q143 90 115 91Q124 113 99 101L87 90Q76 121 64 92Q33 119 37 90Q9 93 15 70Q28 82 38 66Z"/><path d="M57 50v9m34-9v9" stroke-width="6"/><path d="M67 63q7 10 14 0"/><path d="M51 40q5-8 16-9" stroke="#ffe9d4" stroke-width="5"/>'}</svg>`
}
const lowWins=i=>i<2||i>=builtin&&games[i].lower===1
const number=n=>Number(n).toLocaleString('tr-TR',{maximumFractionDigits:2})
// "38123/50000" is easier to read as "38.123/50.000".
const nice=(i,v)=>i<builtin?v:v.split('/').map(x=>x==='X'?x:number(x)).join('/')
// In the table the unit stands once, under the game's name.
const brief=(i,v)=>i<2?v:i<builtin?number(parseInt(v,10)):/\/\d{3,}$/.test(v)?nice(i,v.split('/')[0]):nice(i,v)
function unitOf(i,list){
  if(i<builtin)return ['deneme','deneme','metre','metre','puan','blok'][i]
  const outof=list.map(p=>p.scores[i]?.match(/\/(\d{3,})$/)?.[1]).find(Boolean)
  return outof?number(outof)+' üzerinden':games[i].lower===1?'az olan kazanır':games[i].lower===0?'çok olan kazanır':''
}
// Fewest tries in Wordle, deepest dive in the others. A missed Wordle never leads. Ties share the lead.
function leaders(i,everyone){
  const rank=v=>!v||v[0]==='X'?null:lowWins(i)?-parseFloat(v):parseFloat(v)
  const ranks=everyone.map(p=>rank(p.scores[i])), best=Math.max(...ranks.filter(n=>n!==null))
  return everyone.filter((p,n)=>ranks[n]===best).map(p=>p.name)
}
function render(){
  $('quick').hidden=!me
  $('welcome').hidden=member||!ready
  $('club').hidden=!member
  $('tabs').hidden=!companion||!member
  showPage(page)
  $('suggestHere').hidden=!companion||!member
  $('roomName').textContent=title
  $('invite').hidden=!admin
  $('intro').textContent=invitation?(companion?'Gruba davet edildin':'Gruba katıl'):route?'Bu grup özel':companion&&!signedIn?'Mağdurs’a giriş yap':'Kendi grubunu oluştur'
  const guest=companion&&!signedIn
  $('info').textContent=guest?(invitation?'Katılmak için giriş yap veya hesap oluştur.':'Grupların hesabında durur. Hangi cihazdan girersen gir karşına gelir.'):invitation?(companion?localStorage.accountName+' olarak katılacaksın.':'Adını seçip katılımını onayla.'):route?'Üyeliğin yoksa yöneticiden yeni bir davet iste.':'Birlikte oynayın. Kendi skorunu kaydettiğinde arkadaşlarının sonucu açılır.'
  $('setup').textContent=guest?'Giriş yap':invitation?'Katıl':route?'Yeni grup':'Grup oluştur'
  $('setup').onclick=()=>guest?authBox():route&&!invitation?go('#new'):companion&&invitation?sync({action:'join',invite:invitation}):profile()
  $('pasteLink').textContent=guest?'Hesap oluştur':'Davetle katıl'
  $('pasteLink').onclick=()=>guest?authBox(true):linkBox()
  $('share').disabled=!me?.scores.some(Boolean)
  $('import').disabled=!member
  $('prev').disabled=!member||day<=since


  $('day').textContent=label()
  $('next').disabled=day>=today()
  if(!companion)$('title').textContent=day===today()?'Günün oyunları':'Geçmiş sonuçlar'
  $('profile').textContent=me?.name||(guest?'Giriş yap':signedIn?localStorage.accountName:'Başla')
  const count=me?.scores.filter(Boolean).length||0
  $('progress').innerHTML='<span>'+games.map((_,i)=>'<i class="'+(i<count?'done':'')+'"></i>').join('')+'</span>'+count+' / '+games.length+' sonuç kaydedildi'
  $('cards').replaceChildren()
  const local=me?friends(day).filter(f=>!players.some(p=>keyName(p.name)===keyName(f.name))):[]
  games.forEach(([name,url,lang],i)=>{
    const card=document.createElement('article')
    const score=me?.scores[i]
    const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
    const target=standalone?'':' target="_blank"'
    const open=framed.includes(i)?'<button class="dark">Oyna</button>':'<a'+target+' rel="noopener noreferrer">Oyna ↗</a>'
    if(i>=builtin)card.style.background=['#ffe298','#b8dffa','#dbccff','#ffcbc0','#d6e3a5','#bce8cd'][i%6]
    card.innerHTML=art(i)+'<small></small><h2></h2><b></b><p class="leader"></p><div>'+(day===today()?open:'')+'<button>'+(score?'Sonucum':'＋ Sonuç ekle')+'</button></div>'
    card.querySelector('small').textContent=lang
    card.querySelector('h2').textContent=card.querySelector('h2').title=name
    card.classList.toggle('long',[...name].length>11)
    card.querySelector('b').textContent=score?nice(i,score):''
    // Without your own score the leader would give the others' results away.
    const names=score?leaders(i,[...players,...local]):[]
    card.querySelector('.leader').textContent=!member?'':!score?'👑 Lider: 🔒':names.length?'👑 Lider: '+names.join(', '):'👑 Lider: —'
    card.querySelector('.leader').title=names.join(', ')
    if(day===today()){
      if(framed.includes(i)) card.querySelector('button').onclick=()=>play(i)
      else{
        card.querySelector('a').href=url
        card.querySelector('a').onclick=()=>{
          if(me?.scores[i])return
          edit(i)
          if(standalone)sessionStorage.setItem('returnGame',JSON.stringify({i:games[i].id,day,hash:location.hash}))
        }
      }
    }
    card.querySelector('button:last-child').onclick=()=>me?edit(i):profile(()=>edit(i))
    $('cards').append(card)
  })
  drawTable(local)
  drawIdeas()
  // Only this player's own scores, never a friend's.
  $('whatsapp').hidden=!me?.scores.some(Boolean)
  // Not wa.me: its redirect turns every emoji into U+FFFD.
  if(me)$('whatsapp').href='https://api.whatsapp.com/send?text='+encodeURIComponent(ownMessage())
  if(!(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches))$('whatsapp').target='_blank'
  $('hint').textContent='🔒 Kendi sonucunu girince arkadaşlarının skoru açılır. Kareleri görmek için oyunun adına dokun. Sarı olan günün lideri.'+(companion&&admin?' Yanlış girilmiş bir skoru da orada silebilirsin.':'')
}
// One row per game and one column per player, so new games only make the table longer. A tap on a game opens its emoji rows.
const opened=new Set()
const removed=(i,p)=>voids.some(x=>x.game===games[i].id&&x.name===p.name)
let allOpen=localStorage.tableOpen==='1'
function drawTable(local){
  const list=[...(players.length?players:[{name:'Sen',me:true,scores:[]}]),...local]
  const make=(tag,cls,text)=>Object.assign(document.createElement(tag),{className:cls||'',textContent:text??''})
  $('heads').replaceChildren(make('th','','Oyun'),...list.map(p=>{
    const th=make('th',p.me?'self':''), name=make('span','who',p.me&&players.length?'Sen':p.name)
    th.scope='col'
    th.title=p.name
    th.append(name)
    if(p.played)th.append(make('small','',p.played.filter(Boolean).length+'/'+games.length))
    else if(local.includes(p))th.append(make('small','','yerel'))
    return th
  }))
  $('rows').replaceChildren()
  games.forEach(([name],i)=>{
    const locked=p=>!p.me&&!me?.scores[i]
    const best=me?.scores[i]?leaders(i,list):[]
    const row=$('rows').insertRow(), head=make('th'), button=make('button','',name), open=allOpen?list.some(p=>p.grids?.[i]&&!locked(p)):opened.has(games[i].id)
    row.dataset.game=name
    head.scope='row'
    button.type='button'
    button.setAttribute('aria-expanded',open)
    const unit=unitOf(i,list)
    if(unit)button.append(make('small','',unit))
    button.onclick=()=>{
      if(allOpen){
        // Closing one of all: the others stay open.
        allOpen=false
        localStorage.tableOpen='0'
        for(const b of $('rows').querySelectorAll('[aria-expanded=true]'))opened.add(games.find(g=>g[0]===b.closest('tr').dataset.game).id)
      }
      if(open)opened.delete(games[i].id)
      else opened.add(games[i].id)
      drawTable(local)
      $('rows').querySelector('tr[data-game="'+CSS.escape(name)+'"] button')?.focus({preventScroll:true})
    }
    head.append(button)
    row.append(head)
    for(const p of list){
      const v=p.scores[i]||'', cell=row.insertCell()
      cell.dataset.player=p.name
      if(p.me)cell.className='self'
      if(!locked(p)){
        if(v)cell.append(make('span',best.includes(p.name)?'best':'',brief(i,v)))
        else cell.append(make('span','none','—'))
        if(removed(i,p))cell.append(make('small','',v?'yeniden girdi':'silindi'))
        continue
      }
      // Before your own score only this much is known: played or not.
      const played=local.includes(p)?!!v:p.played?.[i]
      cell.classList.add(played===false?'waiting':'locked')
      if(played!==false)cell.append(make('span','','🔒'))
      if(played!==undefined)cell.append(make('small','',played?'oynadı':removed(i,p)?'silindi':'oynamadı'))
    }
    if(!open)return
    const detail=$('rows').insertRow(), wide=detail.insertCell(), box=make('div','details')
    detail.className='open'
    wide.colSpan=list.length+1
    wide.append(box)
    for(const p of list){
      const v=p.scores[i]
      if(!v||locked(p))continue
      const one=make('div'), title=make('strong','',p.me&&players.length?'Sen':p.name)
      one.append(title,make('span','',(best.includes(p.name)?'👑 ':'')+nice(i,v)))
      if(p.grids?.[i])one.append(drawGrid(document.createElement('pre'),p.grids[i]))
      if(companion&&admin&&!local.includes(p)){
        const button=make('button','','Skoru sil')
        button.setAttribute('aria-label',p.name+', '+name+' skorunu sil')
        button.onclick=async()=>{
          if(confirm(p.name+' • '+name+' • '+nice(i,v)+'\n\nBu skor silinsin mi? Sildiğin tabloda herkese görünür. '+(p.me?'Sonra':'Arkadaşın')+' doğrusunu yeniden girebilir'+(p.me?'sin.':'.'))&&await sync({action:'void',target:p.name,game:games[i].id}))notice('Skor silindi.')
        }
        one.append(button)
      }
      box.append(one)
    }
    if(!me?.scores[i])box.append(make('p','','Arkadaşlarının skorunu görmek için önce kendi sonucunu gir.'))
  })
  // What the owner removed, for everyone to see.
  $('voids').replaceChildren(...voids.flatMap(x=>{
    const i=games.findIndex(g=>g.id===x.game)
    return i<0?[]:[make('p','','🗑 '+x.name+', '+games[i][0]+(x.score?': '+nice(i,x.score):'')+' skorunu yönetici '+x.by+' sildi.')]
  }))
  $('unfold').textContent=allOpen?'Kareler ▴':'Kareler ▾'
  $('unfold').setAttribute('aria-pressed',allOpen)
  $('unfold').onclick=()=>{
    allOpen=!allOpen
    opened.clear()
    localStorage.tableOpen=allOpen?'1':'0'
    drawTable(local)
  }
}
// Games suggested by the group. Names and links come from members, so they are only ever set as text.
function drawIdeas(){
  $('ideaCount').textContent=ideas.length||''
  $('ideaList').replaceChildren()
  if(!ideas.length)$('ideaList').append(Object.assign(document.createElement('p'),{textContent:'Bekleyen öneri yok. Linkini bıraktığın oyun otomatik olarak Oyunlar sayfasına eklenir.'}))
  for(const idea of ideas){
    if(idea.url&&!/^https?:\/\//.test(idea.url))continue
    const row=document.createElement('div'), about=document.createElement('div'), open=document.createElement(idea.url?'a':'button')
    row.className='idea'
    about.append(Object.assign(document.createElement('strong'),{textContent:idea.title}),
      Object.assign(document.createElement('small'),{textContent:(idea.url?new URL(idea.url).hostname.replace(/^www\./,'')+' · ':'')+(idea.mine?'sen önerdin':idea.by+' önerdi')+(idea.note?'. '+idea.note:'')}))
    if(idea.url)Object.assign(open,{textContent:'Aç ↗',href:idea.url,target:'_blank',rel:'noopener noreferrer'})
    else{
      open.textContent='Link ekle'
      open.onclick=()=>suggestBox(idea.title)
    }
    row.append(about,open)
    if(idea.url&&admin){
      const adopt=Object.assign(document.createElement('button'),{textContent:'Yine de ekle'})
      adopt.setAttribute('aria-label',idea.title+' oyununu gruba ekle')
      adopt.onclick=async()=>{
        adopt.disabled=true
        if(await sync({action:'adopt',id:idea.id}))notice(outcome.added+' oyunlara eklendi.','Oyunlara git',()=>goPage('play'))
        else adopt.disabled=false
      }
      row.append(adopt)
    }
    if(idea.mine||admin){
      const remove=Object.assign(document.createElement('button'),{textContent:'Sil'})
      remove.setAttribute('aria-label',idea.title+' önerisini sil')
      remove.onclick=async()=>{
        if(confirm('“'+idea.title+'” önerisi silinsin mi?')&&await sync({action:'unsuggest',id:idea.id}))notice('Öneri silindi.')
      }
      row.append(remove)
    }
    $('ideaList').append(row)
  }
}
$('suggest').onclick=$('suggestHere').onclick=()=>suggestBox()
function suggestBox(name=''){
  openBox('Oyun öner','<form novalidate><p>Linkini verirsen oyun kontrol edilip hemen gruba eklenir. Sadece adını yazarsan öneri olarak bekler.</p><label>Oyunun linki<input id="ideaUrl" type="url" inputmode="url" autocomplete="off" autocapitalize="none" maxlength="300" placeholder="https://…" autofocus></label><label>Oyunun adı (link varsa şart değil)<input id="ideaTitle" maxlength="40" autocomplete="off"></label><button class="dark">Gruba öner</button></form>')
  $('ideaTitle').value=name
  const button=$('content').querySelector('form button.dark')
  $('content').querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    if(button.disabled)return
    $('error').textContent=''
    // A game's share text works too, the link is picked out of it. So does an address without https.
    const raw=$('ideaUrl').value.trim(), title=$('ideaTitle').value.trim(), found=raw.match(/https?:\/\/\S+/i)?.[0]||(/^[^\s:\/]+\.[^\s]+$/.test(raw)?'https://'+raw:'')
    if(raw||!title){
      if(!found||!URL.canParse(found)||!new URL(found).hostname.includes('.')){$('error').textContent=raw?'Oyunun linkini yapıştır. Örneğin https://minellion.io':'Oyunun linkini veya adını yaz.';return}
      if(new URL(found).origin===location.origin){$('error').textContent='Bu Mağdurs’un kendi linki. Oyunun linkini yapıştır.';return}
    }
    button.disabled=true
    button.textContent=found?'Linke bakılıyor…':'Kaydediliyor…'
    if(await sync({action:'suggest',url:found,title})){
      $('modal').close()
      if(!outcome?.added)notice(outcome?.note||'Öneri kaydedildi.',...page==='ideas'?[]:['Önerileri gör',()=>goPage('ideas')])
      else notice(outcome.added+' oyunlara eklendi 🎉',...page==='play'?[]:['Oyunlara git',()=>goPage('play')])
    }else if(button.isConnected){
      button.disabled=false
      button.textContent='Gruba öner'
    }
  }
}
function openBox(title,html){
  $('error').textContent=''
  $('content').innerHTML='<h2></h2>'+html
  $('content').querySelector('h2').textContent=title
  for(const input of $('content').querySelectorAll('input[autocomplete$="-password"]')){
    const box=document.createElement('span'), eye=document.createElement('button')
    box.className='secret'
    eye.type='button'
    input.setAttribute('aria-label',input.parentElement.textContent)
    input.replaceWith(box)
    box.append(input,eye)
    const show=on=>{
      input.type=on?'text':'password'
      eye.textContent=on?'Gizle':'Göster'
      eye.setAttribute('aria-label',on?'Şifreyi gizle':'Şifreyi göster')
    }
    show(false)
    eye.onclick=()=>show(input.type==='password')
    // Hidden again on submit, so the phone still offers to save it as a password.
    input.form.addEventListener('submit',()=>show(false))
  }
  $('content').scrollTop=0
  if(!$('modal').open) $('modal').showModal()
}
$('close').onclick=()=>$('modal').close()
// The phone's keyboard covers the page without making it smaller. The dialog stays in the part that can be seen.
function fitDialog(){
  const v=window.visualViewport, zoomed=!v||v.scale>1.01, all=document.documentElement.clientHeight
  $('modal').style.setProperty('--top',zoomed?'0px':Math.max(0,v.offsetTop)+'px')
  $('modal').style.setProperty('--low',zoomed?'0px':Math.max(0,all-v.offsetTop-v.height)+'px')
}
window.visualViewport?.addEventListener('resize',fitDialog)
window.visualViewport?.addEventListener('scroll',fitDialog)
fitDialog()
$('modal').onclose=()=>{
  if(!$('modal').open){sessionStorage.removeItem('returnGame');$('content').replaceChildren();handleIncoming()}
}
function play(i){
  const [name,url]=games[i]
  openBox(name,'<a href="'+url+'" target="_blank" rel="noopener noreferrer">Kendi sitesinde aç ↗</a> <button id="add">Sonuç ekle</button><iframe sandbox="allow-scripts allow-same-origin allow-forms" title="'+name+'" allow="clipboard-write; web-share" src="'+url+'"></iframe>')
  $('add').onclick=()=>me?edit(i):profile(()=>edit(i))
}
const signOutHtml='<p id="who"></p><button id="signOut">Çıkış yap</button> <button id="newPass">Şifre değiştir</button> <button id="resetPass" hidden>Arkadaşının şifresini sıfırla</button>'
function accountButtons(){
  $('who').textContent='Kullanıcı adın: '+localStorage.accountName
  $('signOut').onclick=signOut
  $('newPass').onclick=passwordBox
  $('resetPass').hidden=!localStorage.accountAdmin
  $('resetPass').onclick=resetBox
}
function accountForm(work){
  const button=$('content').querySelector('form button.dark')
  $('content').querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    button.disabled=true
    $('error').textContent=''
    try{await work()}
    catch(e){$('error').textContent=e.message;button.disabled=false}
  }
}
function passwordBox(){
  openBox('Şifre değiştir','<form><input id="user" autocomplete="username" hidden><label>Şu anki şifren<input id="oldPass" type="password" autocomplete="current-password" required autofocus></label><label>Yeni şifren<input id="pass" type="password" autocomplete="new-password" minlength="6" maxlength="100" required></label><button class="dark">Kaydet</button></form>')
  const name=$('user').value=localStorage.accountName
  accountForm(async()=>{
    await accountCall('password',{current:await passwordKey(name,$('oldPass').value),password:await passwordKey(name,$('pass').value)})
    $('modal').close()
    notice('Şifren değişti. Diğer cihazlarda yeniden giriş yap.')
  })
}
function resetBox(){
  openBox('Şifre sıfırla','<form><p>Arkadaşına geçici bir şifre verirsin. Açık olduğu bütün cihazlardan çıkar.</p><label>Kullanıcı adı<input id="target" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="24" required autofocus></label><button class="dark">Şifreyi sıfırla</button></form>')
  accountForm(async()=>{
    const name=$('target').value.trim()
    const temporary=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>'abcdefghjkmnpqrstuvwxyz234567892'[b%32]).join('')
    const {changed}=await accountCall('reset',{name,password:await passwordKey(name,temporary)})
    shareBox('Geçici şifre','Mağdurs kullanıcı adın: '+changed+'\nGeçici şifren: '+temporary,'Bunu yalnızca arkadaşına gönder. Girdikten sonra adına dokunup şifresini değiştirsin.')
  })
}
async function signOut(){
  $('signOut').disabled=true
  await accountCall('signout').catch(()=>{})
  forgetAccount()
  history.replaceState(null,'','/')
  location.reload()
}
// Signed in, but not in the open group.
function clubBox(after){
  if(invitation)return sync({action:'join',invite:invitation}).then(ok=>ok&&after?.())
  openBox('Grup oluştur','<form><label>Grup adı<input id="groupTitle" value="Arkadaşlar" required maxlength="24" autofocus></label><button class="dark">Oluştur</button></form>'+signOutHtml)
  accountButtons()
  $('content').querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const title=$('groupTitle').value.trim()
    if(!validName(title)){$('error').textContent='Grup adı harf veya rakamla başlamalı.';return}
    if(route)return go('#new')
    if(await sync({action:'create',title}))after?after():$('modal').close()
  }
}
function profile(after){
  if(companion&&!signedIn)return authBox()
  if(companion&&!member)return clubBox(after)
  if(!member&&route&&!invitation)return groups()
  const creating=!member&&!invitation
  openBox(member?'Oyuncu adı':creating?'Grup oluştur':'Gruba katıl','<form>'+
   (creating?'<label>Grup adı<input id="groupTitle" value="Arkadaşlar" required maxlength="24"></label><small>Aynı IP adresinden günde en fazla 3 grup kurulabilir.</small>':'')+
   '<label>Grupta görünen adın<input id="name" autocomplete="nickname" maxlength="24" required autofocus></label>'+
   (companion?'':'<p>Üyelik bu tarayıcıda saklanır. Tarayıcı verilerini temizlersen yeniden davet gerekir.</p>')+'<button class="dark">'+(member?'Kaydet':creating?'Oluştur':'Katıl')+'</button></form>'+(signedIn?signOutHtml:''))
  if(signedIn)accountButtons()
  $('name').value=me?.name||''
  $('content').querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const name=$('name').value.trim()
    if(!validName(name)){ $('error').textContent='En fazla 24 karakterlik bir oyuncu adı gir.';return }
    const extra=member?{}:creating?{action:'create',title:$('groupTitle').value.trim()}:{action:'join',invite:invitation}
    if(await sync({name,...extra}))after?after():$('modal').close()
  }
}
$('profile').onclick=()=>profile()

// Reads the result out of any game's share text: "#Worldle #1234 (26.12.2026) 3/6 (100%)", "TimeGuessr #900 — 38,123/50,000",
// "Score: 134.6 | Rank: 1,234/5,678", "#travle #741 +2 (1 hint)", "in 45 guesses", "0:45". A leading + means the smallest wins.
function anyScore(value){
  const text=value.slice(0,4096).replace(/https?:\/\/\S+/g,' ').replace(/\d\uFE0F?\u20E3/g,' ').replace(/(?<!\d)\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}(?!\d)/g,' ')
    .replace(/#\s*\d[\d.,]*/g,' ').replace(/\d+(?:[.,]\d+)?\s*%/g,' ')
  const n='\\d(?:[\\d.,]*\\d)?', hit=re=>text.match(new RegExp(re,'iu'))
  let m=hit('(?<!\\p{L})(?:score|skor\\p{L}*|puan\\p{L}*|total|toplam|sonuç)\\s*[:=]?\\s*('+n+'(?:\\s*/\\s*'+n+')?)')
  if(m)return m[1]
  m=hit('(?<![\\p{L}\\d.,])(X|'+n+')\\s*/\\s*('+n+')(?!\\d)')
  if(m)return m[1]+'/'+m[2]
  m=hit('(?<!\\S)\\+\\s?('+n+')(?!\\d)')
  if(m)return '+'+m[1]
  if(hit('\\(\\d+ away\\)'))return 'X'
  m=hit('('+n+')\\s*(?:guess|tries|attempt|move|mistake|tahmin|deneme|hamle)')
  if(m)return '+'+m[1]
  m=hit('('+n+')\\s*(?:points?|pts?|puan)(?!\\p{L})')
  if(m)return m[1]
  m=hit('(?<!\\d)\\d{1,2}(?::\\d\\d){1,2}(?!\\d)')
  if(m)return m[0]
  const rest=text.match(new RegExp(n,'g'))||[]
  if(rest.length)return rest.length===1?rest[0]:''
  // "Vexle Daily Draw #196 / F 20%": the percentage is the result when there is no other number.
  const percent=[...value.slice(0,4096).replace(/https?:\/\/\S+/g,' ').matchAll(/(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?)\s*%/g)]
  return percent.length===1&&parseFloat(percent[0][1])<=100?percent[0][1]+'/100':''
}
function parse(i,value){
  if(value.includes('Mağdurs •'))return ''
  if(otherVexle(i,value))return ''
  if(i>=builtin)return cleanScore(i,value)||anyScore(value)
  if(i>3){
    if(extraPuzzle(value))return ''
    const hits=[...value.matchAll(i===4?/(?:^|\s)(\d{1,3})\s*\/\s*500(?!\d)/g:/(?:^|\s)(\d{1,3})\s*(?:blocks?|blok)\b/ig)]
    return hits.length===1?Number(hits[0][1])+' '+units[i]:''
  }
  if(i===0||i===2){
    if(value.length>4096||/\b(nadidle|wordle en)\b/i.test(value))return ''
    value=value.replace(/[:()]/g,' ')
    if(i===0){
      if(/krillion/i.test(value))return ''
      const hits=[...value.matchAll(/(?:^|\s)([1-6X])\s*\/\s*6(?=\s|$|\*)/ig)]
      return hits.length===1?hits[0][1].toUpperCase()+'/6':''
    }
    if(/wordle/i.test(value))return ''
    const hits=[...value.matchAll(/(?:^|\s)(\d{1,4}|\d[.,]\d{3})\s*(?:m|metre|meters?)\b/ig)]
    const pts=[...value.matchAll(/(?:^|\s)(\d{1,3})\s*(?:pts?|points?|puan)\b/ig)]
    // The real share text has no unit: "Krillion #163 🦐 375 🐟…". That number is points, 700 at most.
    const bare=!hits.length&&!pts.length&&value.match(/krillion\s*#\d+\D{1,12}(\d{1,3})(?![\d.,])/i)
    if(bare)return Number(bare[1])<=700?Number(bare[1])*10+' m':''
    if(hits.length!==1||pts.length>1)return ''
    const n=Number(hits[0][1].replace(/[.,]/g,''))
    return n<=7000&&(!pts.length||n===10*Number(pts[0][1]))?n+' m':''
  }
  if(i<2){
    const hits=[...value.matchAll(/(?:^|\s)([1-6xX])\s*\/\s*6(?=\s|$|\*)/g)]
    return hits.length===1?hits[0][1].toUpperCase()+'/6':''
  }
  const depths=[...value.matchAll(/(?:^|\s)(\d{1,4}|\d[.,]\d{3})\s*(?:metre|meters?|m)\b/ig)]
  if(depths.length>1)return ''
  const depth=depths[0]
  return depth?depth[0].trim():/^\d+(?:[.,]\d+)*(?:\s*(?:puan|points?))?$/i.test(value.trim())?value.trim():''
}
// Who wins and removing the game, for whoever added it and the group's owner.
const settingsHtml=i=>i>=builtin&&(games[i].mine||admin)?'<details><summary>Oyun ayarları</summary><label>Kim kazanır?<select id="lower"><option value="" hidden>İlk sonuçla belli olur</option><option value="1">En az olan (deneme, hamle, süre)</option><option value="0">En çok olan (puan)</option></select></label><button type="button" id="drop">Oyunu gruptan çıkar</button></details>':''
function bindSettings(i){
  if(!$('lower'))return
  const id=games[i].id
  $('lower').value=games[i].lower===null?'':String(games[i].lower)
  $('lower').onchange=async()=>{if(await sync({action:'tune',game:id,lower:Number($('lower').value)}))notice('Kaydedildi.')}
  $('drop').onclick=async()=>{
    if(confirm('Oyun bu gruptan çıkarılsın mı? Aynı linkle geri eklersen sonuçları da geri gelir.')&&await sync({action:'drop',game:id})){$('modal').close();notice('Oyun gruptan çıkarıldı.')}
  }
}
// A saved result can be looked at, not changed: it has already opened the friends' results.
function ownResult(i){
  openBox(games[i][0]+' sonucun','<p class="result"></p><pre class="grid"></pre><p>🔒 Kaydedilen skor değiştirilemez.</p>'+(companion?'<button class="dark" id="toTable">Tabloyu gör</button>':'')+settingsHtml(i))
  $('content').querySelector('.result').textContent=nice(i,me.scores[i])
  drawGrid($('content').querySelector('.grid'),me.grids?.[i]||'')
  if($('toTable'))$('toTable').onclick=()=>{$('modal').close();goPage('table')}
  bindSettings(i)
}
// The last question before a result is saved for good.
function sure(i,score,grid){
  const id=games[i].id
  openBox('Emin misin?','<p id="where"></p><p class="result"></p><pre class="grid"></pre><p>'+finalNote+'</p><button class="dark" id="sure">Eminim, kaydet</button> <button id="back">Geri dön</button>')
  $('where').textContent=games[i][0]+' • '+label()
  $('content').querySelector('.result').textContent=nice(i,score).replace(/^\+/,'')
  drawGrid($('content').querySelector('.grid'),grid)
  $('back').onclick=()=>edit(i,score,grid)
  $('sure').onclick=async()=>{
    if(await sync({game:id,score,grid})){
      $('modal').close()
      saved()
    }
  }
}
function edit(i,pending='',rows=''){
  if(me?.scores[i])return ownResult(i)
  const custom=i>=builtin
  // Nadidle only shares straight to WhatsApp, there is no text to copy.
  const depthOnly=i===3
  // Rows belong to one exact score. Changing the score by hand drops them.
  let grid=rows, gridScore=pending
  function keep(text){
    gridScore=cleanScore(i,parse(i,text))
    grid=gridIn(i,text,gridScore)
    preview()
  }
  function preview(){
    drawGrid($('content').querySelector('.grid'),grid&&cleanScore(i,$('score').value+(depthOnly?' m':''))===gridScore?grid:'')
  }
  openBox(games[i][0]+' sonucu','<form>'+(depthOnly?'':'<label>Paylaşım metnini yapıştır<textarea id="paste" rows="3" placeholder="Oyundan kopyaladığın metin"></textarea></label>')+'<label>'+(depthOnly?'Kaç metre?':'Sonuç')+(i<2?'<select id="score" required><option value="">Deneme sayısı</option>'+[1,2,3,4,5,6,'X'].map(n=>'<option>'+n+'/6</option>').join('')+'</select>':depthOnly?'<input id="score" required maxlength="8" inputmode="numeric" autocomplete="off" placeholder="350" autofocus>':'<input id="score" required  '+(i>3&&!custom?'inputmode="numeric" ':'')+'placeholder="Örneğin '+(custom?'4/6 veya 1250':i===4?412:i===5?87:375)+'">')+'</label><p>'+(depthOnly?'Oyun sonunda indiğin derinliği yaz. 1 puan = 10 m. WhatsApp’a gönderdiğin Nadidle mesajını da buraya yapıştırabilirsin.':i===4?'Beş turun toplam puanını yaz (en fazla 500) veya metni yapıştır. Metinle renkli kareler de görünür.':i===5?'Kaç blok kazdığını yaz veya metni yapıştır. Metinle renkli kareler de görünür.':i===2?'Oyundaki puanını yaz veya metni yapıştır. Tabloda metre olarak görünür: 1 puan = 10 m.':custom?'Metni yapıştır, sonuç kendiliğinden okunur. Okunmazsa elle yaz: 4/6, X/6, 1250 gibi.':'Metni yapıştırırsan renkli kareler de tabloda görünür.')+'</p><pre class="grid"></pre><button class="dark">Kaydet</button></form>'+settingsHtml(i))
  const wrong=me&&voids.findLast(x=>x.game===games[i].id&&x.name===me.name)
  if(wrong)$('content').querySelector('form').prepend(Object.assign(document.createElement('p'),{textContent:'Yönetici önceki skorunu ('+nice(i,wrong.score)+') sildi. Doğrusunu gir.'}))
  bindSettings(i)
  $('score').value=depthOnly?pending.replace(/ m$/,''):pending
  $('score').oninput=preview
  preview()
  function extract(text){
    // Another game's result pasted here opens the confirmation for that game.
    const found=gamesIn(text)
    if(found.length===1&&found[0]!==i&&cleanScore(found[0],parse(found[0],text))){
      if(me)review(text)
      else $('error').textContent='Bu metin '+games[found[0]][0]+' sonucu.'
      return
    }
    $('score').value=cleanScore(i,parse(i,text))
    keep(text)
    $('error').textContent=$('score').value?'':unread(text)
    // Without a result the keyboard goes away, so the message and the buttons are in sight.
    if(!$('score').value)$('paste').blur()
  }
  // The whole share text pasted into the result box works too.
  if(i>1)$('score').onpaste=e=>{
    const v=cleanScore(i,parse(i,e.clipboardData?.getData('text/plain')||''))
    if(!v)return
    e.preventDefault()
    $('score').value=depthOnly?v.replace(/ m$/,''):v
    keep(e.clipboardData.getData('text/plain'))
    $('error').textContent=''
  }
  if(!depthOnly)$('paste').oninput=()=>extract($('paste').value)
  if(!depthOnly&&navigator.clipboard?.readText){
    const button=document.createElement('button')
    button.type='button'
    button.id='fromClipboard'
    button.textContent='Panodan al'
    $('paste').parentElement.before(button)
    button.onclick=async()=>{
      try{
        const text=await navigator.clipboard.readText()
        if(!button.isConnected)return
        $('paste').value=text
        extract(text)
      }catch{$('error').textContent='Metni kutuya elle yapıştır.'}
    }
  }

  function save(score){
    if(depthOnly&&/^\d+$/.test(score)&&score%10){$('error').textContent=score<=700?'Derinlik 10’un katı olur. '+score+' puansa '+score*10+' yaz.':'Geçerli bir derinlik gir. 10’un katı ve en fazla 7000.';return}
    if(score&&!cleanScore(i,score)&&parse(i,score)){
      keep(score)
      score=gridScore
    }
    if(score&&!cleanScore(i,score)){ $('error').textContent=i===4?'Puanını yaz. Örneğin 412 (en fazla 500).':i===5?'Kazdığın blok sayısını yaz. Örneğin 87 (en fazla 210).':custom?'Sonucu 4/6, X/6 veya 1250 gibi yaz.':i===2?'Puanını yaz. Örneğin 375 (en fazla 700).':'Geçerli bir sonuç gir. Örneğin 350.';return }
    if(!me)return profile(()=>edit(i,score))
    const value=cleanScore(i,score)
    sure(i,value,value===gridScore?grid:'')
  }
  $('content').querySelector('form').onsubmit=e=>{
    e.preventDefault()
    if($('score').value.trim()) save($('score').value.trim())
  }
}
function shareBox(title,message,note){
  openBox(title,'<p id="note"></p><textarea id="message" rows="6" readonly></textarea><button id="copy" class="dark">Kopyala</button> '+(navigator.share?'<button id="send">Paylaş ↗</button>':''))
  $('note').textContent=note
  $('message').value=message
  $('copy').onclick=async()=>{
    $('message').select()
    try{await navigator.clipboard.writeText(message);$('copy').textContent='Kopyalandı ✓'}
    catch{$('error').textContent='Seçili metni cihazından kopyala.'}
  }
  if($('send')) $('send').onclick=()=>navigator.share({text:message}).catch(()=>{})
}
$('invite').onclick=()=>{
  if(!admin)return
  openBox('Arkadaşını davet et','<p>Tek kullanımlık bağlantı 24 saat geçerlidir. Önceki açık bağlantı iptal edilir.</p><button class="dark" id="issue">Bağlantı oluştur</button>')
  $('issue').onclick=()=>sync({action:'invite'})
}
$('share').onclick=()=>{
  if(!me?.scores.some(Boolean)) return notice('Önce bir oyun sonucu ekle.')
  if(!validName(me.name))return profile(()=>$('share').click())
  shareBox('Sonuçları paylaş',ownMessage(),'Bütün oyunlar tek mesajda')
}
// The built-in games always stand in the message. Of the added ones only those played, or it would be mostly dashes.
const ownMessage=()=>('Mağdurs • '+day+'\n'+me.name+'\n\n'+games.map(([name],i)=>me.scores[i]||i<builtin?name+'  '+(nice(i,me.scores[i]||'')||'—')+(me.scores[i]&&me.grids?.[i]?'\n'+pretty(me.grids[i])+'\n':''):null).filter(x=>x!==null).join('\n')).trimEnd()
function move(n){
  if(writing)return
  const d=new Date(day+'T12:00Z')
  d.setUTCDate(d.getUTCDate()+n)
  day=dates.format(d)
  players=[]
  voids=[]
  me=null
  render()
  sync()
}
$('prev').onclick=()=>move(-1)
$('next').onclick=()=>move(1)
$('refresh').onclick=()=>sync()

function cleanScore(i,raw){
  const text=String(raw??'').trim()
  if(i<2) return /^[1-6X]\/6$/.test(text)?text:''
  if(i>=builtin){
    const clock=text.match(/^\+?(?:(\d{1,2}):)?(\d{1,2}):(\d\d)$/)
    if(clock)return '+'+((Number(clock[1]||0)*60+Number(clock[2]))*60+Number(clock[3]))
    const m=text.match(/^(?:(x)|(\+)?(\d(?:[\d.,]*\d)?))(?:\s*\/\s*(\d(?:[\d.,]*\d)?))?(?:\s*(?:puan|points?|pts?))?$/i)
    // 38,123 and 38.123 are thousands, 134.6 and 134,6 are not.
    const plain=v=>{const n=/^\d{1,3}(?:[.,]\d{3})+$/.test(v)?v.replace(/[.,]/g,''):v.replace(',','.');return /^\d{1,7}(?:\.\d{1,2})?$/.test(n)?String(Number(n)):''}
    if(!m)return ''
    const won=m[1]?'X':plain(m[3]), outof=m[4]?plain(m[4]):''
    return won&&(!m[4]||/^[1-9]\d*$/.test(outof))?(m[2]||'')+won+(outof?'/'+outof:''):''
  }
  if(i>3){
    const n=text.match(i===4?/^(\d{1,3})\s*(?:\/\s*500|puan|points?)?$/i:/^(\d{1,3})\s*(?:blok|blocks?)?$/i)
    return n&&Number(n[1])<=(i===4?500:210)?Number(n[1])+' '+units[i]:''
  }
  const m=text.match(/^(\d{1,4}|\d[.,]\d{3})\s*(m|metre|meters?|puan|points?)?$/i)
  if(!m)return ''
  // Krillion shows points, so a number without a unit is points there. One point is 10 metres.
  const depth=Number(m[1].replace(/[.,]/g,''))*(/^p/i.test(m[2]||'')||i===2&&!m[2]?10:1)
  return depth<=7000?depth+' m':''
}
const keyName=s=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase('tr-TR')
const validName=s=>/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,23}$/u.test(s)
const friendsKey=d=>'friends-v1/'+room+'/'+token+'/'+d
function friends(d){
  return JSON.parse(localStorage.getItem(friendsKey(d))||'[]')
}
function decodeGroup(raw){
  // Emoji rows are for people, the import reads the score lines.
  // Added games follow the built-in ones and differ between groups, so they stay out.
  const lines=raw.trim().split(/\r?\n/).filter(s=>s.trim()&&!/^[\p{Extended_Pictographic}\uFE0F\s]+(?: \d{1,3})?$/u.test(s))
  if(raw.length>4096)throw Error()
  const date=lines[0]?.match(/^Mağdurs • (\d{4}-\d\d-\d\d)$/)?.[1]
  const name=lines[1]?.trim()
  if(!date||date>today()||date<since||dates.format(new Date(date+'T12:00Z'))!==date||
    !name||!validName(name)||!(lines.length===6||lines.length===2+builtin||builtin===6&&lines.length>8)||keyName(name)===keyName(me.name))throw Error()
  const scores=games.slice(0,builtin).map(([title],i)=>{
    const line=lines[i+2]
    // Messages from before the last two games end at the fourth.
    if(line===undefined)return ''
    if(!line.startsWith(title+' '))throw Error()
    const raw=line.slice(title.length).trim()
    if(raw==='—')return ''
    const score=cleanScore(i,raw)
    if(!score||score!==raw)throw Error()
    return score
  })
  if(!scores.some(Boolean))throw Error()
  return {name,date,scores}
}
function importBox(initial=''){
  if(!me)return profile(importBox)
  openBox('Arkadaş sonucu','<p>Mağdurs mesajını yapıştır. Skorları kendi oyununu tamamlayınca göreceksin.</p><input type="password" id="incoming" autocomplete="off" placeholder="Buraya yapıştır" autofocus><p id="summary"></p><button id="confirm" class="dark" disabled>İçe aktarmayı onayla</button>')
  function inspectFriend(text){
    $('confirm').disabled=true
    $('summary').textContent=''
    try{
      const {name,date,scores}=decodeGroup(text)
      const match=p=>keyName(p.name)===keyName(name)
      if(players.some(match))throw Error()
      const count=scores.filter(Boolean).length
      $('error').textContent=''
      $('summary').textContent=name+' • '+date+' • '+count+' oyun'+(friends(date).some(match)?' · Mevcut sonuçlar güncellenecek.':'')
      $('confirm').disabled=false
      $('confirm').onclick=async()=>{
        const all=friends(date)
        let player=all.find(match)
        if(!player){player={name,scores:games.slice(0,builtin).map(()=>'')};all.push(player)}
        scores.forEach((s,i)=>{if(s)player.scores[i]=s})
        try{localStorage.setItem(friendsKey(date),JSON.stringify(all))}
        catch{$('error').textContent='Tarayıcıya kaydedilemedi.';return}
        $('modal').close()
        day=date
        players=[];voids=[];me=null;render()
        await sync()
        notice('Arkadaş sonucu bu tarayıcıya kaydedildi.')
      }
    }catch{$('error').textContent='Geçerli bir Mağdurs mesajı ve odada kullanılmayan farklı bir isim gerekli.'}
  }
  $('incoming').onpaste=e=>{
    e.preventDefault()
    inspectFriend(e.clipboardData.getData('text/plain'))
  }
  if(initial)inspectFriend(initial)
}
$('import').onclick=()=>importBox()
function updateDay(){
  if(document.hidden){if(!writing)stopLive();return}
  if(writing)return
  const now=today()
  if(current!==now&&day===current){
    if($('modal').open)return
    day=now;me=null;players=[];voids=[];render()
  }
  current=now
  sync()
}
document.addEventListener('visibilitychange',updateDay)
window.addEventListener('online',updateDay)
window.addEventListener('offline',()=>status('Bağlantı yok'))
window.addEventListener('pageshow',e=>{if(e.persisted)updateDay()})
setInterval(()=>{if(today()!==current)updateDay()},10000)
$('day').onclick=()=>{if(day!==today()&&!writing){day=today();move(0)}}
if('serviceWorker' in navigator && window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(()=>{})
render()
if(route||(!fresh&&localStorage.room))sync()
else {ready=true;render()}
refreshAccount()


window.addEventListener('pageshow',()=>{
  const saved=sessionStorage.getItem('returnGame')
  if(!saved)return
  sessionStorage.removeItem('returnGame')
  const back=JSON.parse(saved)
  if(back.hash!==location.hash||back.day!==today()||$('modal').open)return
  const i=games.findIndex(g=>g.id===back.i)
  if(i>=0)edit(i)
  // Added games are only known after the first answer of the server.
  else returning=back.i
})
