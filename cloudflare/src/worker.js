const hex = a => [...new Uint8Array(a)].map(n=>n.toString(16).padStart(2,'0')).join('')
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const enc = new TextEncoder()
const validId = s => typeof s==='string' && /^[0-9a-f]{32}$/.test(s)
const reply = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const denied=()=>reply('Üyelik veya geçerli davet gerekli.',403)
const invalid=()=>reply('Girilen değerleri kontrol et.',400)
function requireInput(ok){if(!ok)throw new RangeError()}
function nameOf(s){
  requireInput(typeof s==='string')
  const value=s.normalize('NFC').trim().replace(/\s+/gu,' ')
  requireInput(/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,23}$/u.test(value))
  return value
}
// Wordle TR, Wordle EN, Krillion, Nadidle, Size It Up, Minellion
const units=['','','m','m','puan','blok'], most=[6,6,7000,7000,500,210]
// A suggested game: a web address and a short name, the site's name when none is given.
function linkOf(raw){
  requireInput(typeof raw==='string'&&raw.length<=300&&URL.canParse(raw))
  const url=new URL(raw)
  requireInput(/^https?:$/.test(url.protocol)&&!url.username&&!url.password&&url.hostname.includes('.')&&url.href.length<=300)
  return url
}
function titleOf(raw,url){
  requireInput(raw===undefined||typeof raw==='string')
  const title=(raw||'').normalize('NFC').trim().replace(/\s+/gu,' ')||url.hostname.replace(/^www\./,'').slice(0,40)
  requireInput([...title].length<=40&&!/\p{C}/u.test(title))
  return title
}
function valueOf(game,score){
  requireInput(typeof score==='string' && (game<2?/^[1-6X]\/6$/:new RegExp('^(0|[1-9]\\d{0,3}) '+units[game]+'$')).test(score))
  const n=score==='X/6'?0:parseInt(score,10)
  requireInput(n<=most[game])
  return n
}
// Only the games' own tiles, so a grid can never carry an answer or a message.
const tiles=['🟩🟨⬛⬜🟧🟦','🟩🟨⬛⬜🟧🟦','🫧🤡🐟🦑🏮🌟⬛','⬜🟫🟦🟥🟪🧿⬛','🟥⬜','🟧🟪🟦🟨⬜🟫⬛']
function gridOf(game,score,grid){
  if(grid===undefined||grid==='')return null
  requireInput(typeof grid==='string'&&grid.length<=80)
  if(game===4){
    // Five rounds, each with its own points: "🟥🟥🟥🟥⬜ 82".
    requireInput(/^(?:[🟥⬜]{5} (?:100|[1-9]?\d)(?:\n(?!$)|$)){5}$/u.test(grid))
    return grid
  }
  const rows=grid.split('\n').map(r=>[...r]), wide=game<2?5:7
  requireInput(rows.every(r=>r.length===wide&&r.every(t=>tiles[game].includes(t)))
    &&rows.length===(game<2?Number(score[0])||6:1))
  return grid
}
const format=(game,n)=>game<2?(n||'X')+'/6':n+' '+units[game]
const signer=async env=>{
  const key=await crypto.subtle.importKey('raw',enc.encode(env.INSTANCE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return async text=>hex(await crypto.subtle.sign('HMAC',key,enc.encode(text)))
}
// Phone keyboards disagree on I and İ, so a login ignores the difference. app.js derives with the same rule.
const loginName=name=>name.toLocaleLowerCase('tr-TR').replace(/ı/g,'i')
// The calendar starts here. Tests override it.
const firstDay=env=>env.FIRST_DAY||'2026-12-25'
const istanbulDay=()=>new Date(Date.now()+10800000).toISOString().slice(0,10)
const signIn=()=>reply('Önce giriş yap.',401)
// token is this browser's login key, password is the derived key. The password itself never arrives.
async function accountRequest(data,env,ip){
  const {token,action,links=[]}=data
  requireInput(validId(token))
  const sign=await signer(env)
  const q=(sql,...args)=>env.DB.prepare(sql).bind(...args)
  const login=await sign('login:'+token)
  if(action==='signout'){
    await q('DELETE FROM logins WHERE hash=?',login).run()
    return reply({signedOut:true})
  }
  if(action==='register'||action==='login'){
    requireInput(typeof data.password==='string'&&/^[0-9a-f]{64}$/.test(data.password))
    requireInput(Array.isArray(links)&&links.length<=30&&links.every(l=>validId(l?.room)&&validId(l?.token)))
    if(!ip)return reply('Bağlantı adresi doğrulanamadı.',503)
    const name=nameOf(data.name), slug=loginName(name), today=istanbulDay()
    const secret=await sign('password:'+slug+':'+data.password)
    const limit=action==='register'?20:30
    const mark=await sign(action+'-limit:'+today+':'+ip+(action==='login'?':'+slug:''))
    const tried=await q('SELECT total FROM attempts WHERE day=? AND fingerprint=?',today,mark).first('total')
    if(tried>=limit)return reply('Bugün çok fazla deneme yapıldı. Yarın tekrar dene.',429)
    const count=q(`INSERT INTO attempts(day,fingerprint,total) VALUES(?,?,1)
      ON CONFLICT(day,fingerprint) DO UPDATE SET total=total+1`,today,mark)
    let account
    if(action==='register'){
      account=random(16)
      const made=await q('INSERT INTO accounts(id,name,slug,secret) VALUES(?,?,?,?) ON CONFLICT(slug) DO NOTHING RETURNING id',account,name,slug,secret).first()
      if(!made)return reply('Bu kullanıcı adı alınmış. Seninse giriş yap.',409)
      await env.DB.batch([q('DELETE FROM attempts WHERE day<?',today),count])
    }else{
      account=await q('SELECT id FROM accounts WHERE slug=? AND secret=?',slug,secret).first('id')
      if(!account){
        await count.run()
        return reply('Kullanıcı adı veya şifre yanlış.',401)
      }
    }
    const batch=[q('INSERT INTO logins(hash,account) VALUES(?,?) ON CONFLICT(hash) DO UPDATE SET account=excluded.account',login,account)]
    // Groups joined in this browser before signing in move into the account.
    for(const l of links)batch.push(q(`UPDATE members SET account=? WHERE room=? AND session=? AND revoked=0 AND account IS NULL
      AND NOT EXISTS (SELECT 1 FROM members WHERE room=? AND account=? AND revoked=0)`,
      account,l.room,await sign('session:'+l.room+':'+l.token),l.room,account))
    await env.DB.batch(batch)
  }
  const me=await q(`SELECT a.id,a.name,a.slug,a.secret,EXISTS(SELECT 1 FROM admins WHERE slug=a.slug) AS admin
    FROM logins l JOIN accounts a ON a.id=l.account WHERE l.hash=?`,login).first()
  if(!me)return signIn()
  if(action==='password'||action==='reset'){
    const good=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)
    requireInput(good(data.password)&&(action==='reset'||good(data.current)))
    const slug=action==='reset'?loginName(nameOf(data.name)):me.slug
    if(action==='reset'){
      if(!me.admin)return reply('Bu işlem için yetkin yok.',403)
      if(slug===me.slug)return reply('Kendi şifren için Şifre değiştir’i kullan.',400)
    }else if(await sign('password:'+slug+':'+data.current)!==me.secret)return reply('Şu anki şifren yanlış.',403)
    const target=await q('SELECT id,name FROM accounts WHERE slug=?',slug).first()
    if(!target)return reply('Bu kullanıcı adı bulunamadı.',404)
    // Every other browser of that account has to sign in again.
    await env.DB.batch([
      q('UPDATE accounts SET secret=? WHERE id=?',await sign('password:'+slug+':'+data.password),target.id),
      q('DELETE FROM logins WHERE account=? AND hash<>?',target.id,login)
    ])
    return reply({changed:target.name})
  }
  const {results}=await q('SELECT r.id AS room,r.title FROM members m JOIN rooms r ON r.id=m.room WHERE m.account=? AND m.revoked=0 ORDER BY r.title',me.id).all()
  return reply({name:me.name,rooms:results,admin:!!me.admin})
}
async function processRequest(data,env,ip){
  if(['register','login','signout','account','password','reset'].includes(data.action))return accountRequest(data,env,ip)
  const {room,token,day,action='read'}=data
  requireInput(validId(room)&&validId(token)&&token!==room&&typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)
    &&day>=firstDay(env)&&day<=new Date(Date.now()+10800000).toISOString().slice(0,10)
    &&new Date(day+'T00:00Z').toISOString().slice(0,10)===day)
  const sign=await signer(env)
  const session=await sign('session:'+room+':'+token)
  const q=(sql,...args)=>env.DB.prepare(sql).bind(...args)
  // session: members from before accounts. The third value finds the signed in account.
  const actor='SELECT id FROM members WHERE room=? AND revoked=0 AND (session=? OR account=(SELECT account FROM logins WHERE hash=?))'
  const owner='SELECT owner FROM rooms WHERE id=?'
  const auth=[room,session,await sign('login:'+token)]
  // The sender's place in this group plus, with an account, in all their other groups.
  const everywhere=`SELECT room,id FROM members WHERE revoked=0 AND ((room=? AND id=(${actor}))
    OR account=(SELECT account FROM members WHERE room=? AND id=(${actor})))`
  const everywhereArgs=[room,...auth,room,...auth]
  // The day's results follow the player into a new group.
  const carry=(id,account)=>q(`INSERT OR IGNORE INTO scores(room,member,day,game,value,grid)
    SELECT ?,?,s.day,s.game,s.value,s.grid FROM scores s JOIN members m ON m.room=s.room AND m.id=s.member
    WHERE m.account=? AND m.revoked=0 AND m.room<>? AND s.day=?`,room,id,account,room,day)
  let extra={}
  if(action==='stats'){
    const me=await q(actor,...auth).first('id')
    if(!me)return denied()
    const today=istanbulDay(), date=new Date(today+'T00:00Z')
    date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7)
    const monday=date.toISOString().slice(0,10), from=monday<firstDay(env)?firstDay(env):monday
    // A day is won with the best value of that day. A missed Wordle (0) wins nothing and averages as 7 tries.
    // Today's games the reader has not entered stay out, so the totals cannot give them away.
    const [names,totals]=await env.DB.batch([
      q('SELECT id,name FROM members WHERE room=? AND revoked=0 ORDER BY slug',room),
      q(`WITH v AS (SELECT s.member,s.day,s.game,
          CASE WHEN s.game>1 THEN s.value WHEN s.value>0 THEN -s.value END AS rank,
          CASE WHEN s.game<2 AND s.value=0 THEN 7 ELSE s.value END AS amount
        FROM scores s JOIN members m ON m.room=s.room AND m.id=s.member AND m.revoked=0
        WHERE s.room=? AND s.day BETWEEN ? AND ? AND (s.day<? OR EXISTS
          (SELECT 1 FROM scores own WHERE own.room=s.room AND own.member=? AND own.day=s.day AND own.game=s.game))),
        b AS (SELECT *,MAX(rank) OVER (PARTITION BY day,game) AS best FROM v)
        SELECT member,game,COUNT(*) AS played,COALESCE(SUM(rank=best),0) AS wins,AVG(amount) AS average,
          SUM(day>=?) AS weekPlayed,COALESCE(SUM(day>=? AND rank=best),0) AS weekWins,AVG(CASE WHEN day>=? THEN amount END) AS weekAverage
        FROM b GROUP BY member,game`,room,firstDay(env),today,today,me,monday,monday,monday)
    ])
    const none=()=>units.map(()=>({wins:0,played:0,average:null}))
    const list=new Map(names.results.map(m=>[m.id,{name:m.name,me:m.id===me,week:none(),all:none()}]))
    for(const t of totals.results){
      const p=list.get(t.member)
      p.all[t.game]={wins:t.wins,played:t.played,average:t.average}
      p.week[t.game]={wins:t.weekWins,played:t.weekPlayed,average:t.weekAverage}
    }
    return reply({from,since:firstDay(env),today,players:[...list.values()]})
  }
  let entering=action==='create'||action==='join', account
  if(entering){
    account=await q('SELECT a.id,a.name FROM logins l JOIN accounts a ON a.id=l.account WHERE l.hash=?',auth[2]).first()
    if(!account)return signIn()
    // Opening an invitation to a group you are already in must not use it up.
    if(action==='join'&&await q(actor,...auth).first())entering=false
  }
  if(entering||action==='rename'){
    const name=entering?account.name:nameOf(data.name), slug=name.toLocaleLowerCase('tr-TR'), id=random(16)
    if(action==='create'){
      if(!ip)return reply('Bağlantı adresi doğrulanamadı.',503)
      const today=istanbulDay()
      const fingerprint=await sign('group-limit:'+today+':'+ip)
      const quota=q(`INSERT INTO group_limits(day,fingerprint,total) VALUES(?,?,1)
        ON CONFLICT(day,fingerprint) DO UPDATE SET total=total+1`,today,fingerprint)
      await env.DB.batch([
        q('DELETE FROM group_limits WHERE day<?',today),
        quota,
        q('INSERT INTO rooms(id,title,owner) VALUES(?,?,?)',room,nameOf(data.title),id),
        q('INSERT INTO members(room,id,session,name,slug,account) VALUES(?,?,?,?,?,?)',room,id,random(32),name,slug,account.id),
        carry(id,account.id)
      ])
    }else if(action==='join'){
      requireInput(typeof data.invite==='string'&&/^[0-9a-f]{48}$/.test(data.invite))
      const digest=await sign('invite:'+room+':'+data.invite)
      const joined=await q(`INSERT INTO members(room,id,session,name,slug,account)
        SELECT id,?,?,?,?,? FROM rooms WHERE id=? AND invite=? AND expires>unixepoch() RETURNING id`,
        id,random(32),name,slug,account.id,room,digest).first()
      if(!joined)return denied()
      await carry(id,account.id).run()
    }else{
      await q('UPDATE members SET name=?,slug=? WHERE room=? AND id=('+actor+') AND name<>?',name,slug,room,...auth,name).run()
    }
  }else if(action==='join'){
    // Already a member, fall through to the current table.
  }else if(action==='invite'||action==='cancel'){
    const code=action==='invite'?random(24):null
    const digest=code?await sign('invite:'+room+':'+code):null
    const ok=await q(`UPDATE rooms SET invite=?,expires=? WHERE id=? AND owner=(${actor}) RETURNING id`,
      digest,code?Math.floor(Date.now()/1000)+86400:null,room,...auth).first()
    if(!ok)return denied()
    if(code)extra.invite=code
  }else if(action==='remove'){
    const ok=await q(`UPDATE members SET revoked=1 WHERE room=? AND name=? AND revoked=0
       AND id<>(${owner}) AND (${actor})=(${owner}) RETURNING id`,room,nameOf(data.target),room,...auth,room).first()
    if(!ok)return denied()
  }else if(action==='logout'){
    const ok=await q(`UPDATE members SET revoked=1 WHERE room=? AND id=(${actor}) AND id<>(${owner}) RETURNING id`,room,...auth,room).first()
    return ok?reply({signedOut:true}):denied()
  }else if(action==='rotate'){
    requireInput(validId(data.nextToken)&&data.nextToken!==token&&data.nextToken!==room)
    const next=await sign('session:'+room+':'+data.nextToken)
    const ok=await q('UPDATE members SET session=? WHERE room=? AND session=? AND revoked=0 RETURNING id',next,room,session).first()
    return ok?reply({rotated:true}):denied()
  }else if(action==='save'){
    const {game,score}=data
    requireInput(Number.isInteger(game)&&game>=0&&game<units.length)
    if(score===''){
      await q(`DELETE FROM scores WHERE day=? AND game=? AND (room,member) IN (${everywhere})`,day,game,...everywhereArgs).run()
    }else{
      await q(`INSERT INTO scores(room,member,day,game,value,grid)
        SELECT room,id,?,?,?,? FROM (${everywhere}) WHERE true
        ON CONFLICT(room,member,day,game) DO UPDATE SET value=excluded.value,grid=excluded.grid
        WHERE scores.value<>excluded.value OR scores.grid IS NOT excluded.grid`,day,game,valueOf(game,score),gridOf(game,score,data.grid),...everywhereArgs).run()
    }
  }else if(action==='suggest'){
    const url=linkOf(data.url), title=titleOf(data.title,url)
    const me=await q(actor,...auth).first('id')
    if(!me)return denied()
    const made=await q(`INSERT INTO suggestions(id,room,member,title,url) SELECT ?,?,?,?,?
      WHERE (SELECT COUNT(*) FROM suggestions WHERE room=?)<50 ON CONFLICT(room,url) DO NOTHING RETURNING id`,
      random(16),room,me,title,url.href,room).first()
    if(!made){
      const known=await q('SELECT 1 FROM suggestions WHERE room=? AND url=?',room,url.href).first()
      return reply(known?'Bu oyun zaten önerilmiş.':'Grupta en fazla 50 öneri olabilir. Önce eskilerden sil.',409)
    }
  }else if(action==='unsuggest'){
    requireInput(validId(data.id))
    // Your own suggestion, or any of them for the group's owner.
    const gone=await q(`DELETE FROM suggestions WHERE id=? AND room=? AND (member=(${actor}) OR (${actor})=(${owner})) RETURNING id`,
      data.id,room,...auth,...auth,room).first()
    if(!gone)return reply('Bu öneri silinemedi. Sayfayı yenile.',409)
  }else if(action!=='read')return invalid()

  const ver=v=>day+'.'+v
  if(action==='read'&&typeof data.wait==='string'){
    const meta=await q(`SELECT version FROM rooms WHERE id=? AND EXISTS (${actor})`,room,...auth).first()
    if(!meta)return denied()
    if(data.wait===ver(meta.version))return reply({unchanged:true,version:data.wait,poll:true})
  }
  // One consistent snapshot. For a game the reader has not entered, others show only that they played.
  const [{results},{results:ideas}]=await env.DB.batch([q(`SELECT r.title,r.version,r.owner=a.id AS admin,m.id,m.name,
      m.id=a.id AS me,s.game,
      CASE WHEN own.game IS NOT NULL THEN s.value END AS value,CASE WHEN own.game IS NOT NULL THEN s.grid END AS grid
    FROM members a JOIN rooms r ON r.id=a.room
    JOIN members m ON m.room=a.room AND m.revoked=0
    LEFT JOIN scores s ON s.room=m.room AND s.member=m.id AND s.day=?
    LEFT JOIN scores own ON own.room=a.room AND own.member=a.id AND own.day=s.day AND own.game=s.game
    WHERE a.room=? AND a.id=(${actor})
    ORDER BY me DESC,m.slug,s.game`,day,room,...auth),
    q(`SELECT s.id,s.title,s.url,m.name,s.member=(${actor}) AS mine FROM suggestions s
      JOIN members m ON m.room=s.room AND m.id=s.member WHERE s.room=? ORDER BY s.created DESC,s.rowid DESC`,...auth,room)
  ])
  if(!results.length)return denied()
  const players=new Map()
  for(const row of results){
    if(!players.has(row.id))players.set(row.id,{name:row.name,me:!!row.me,scores:units.map(()=>''),grids:units.map(()=>''),played:units.map(()=>false)})
    if(row.game===null)continue
    players.get(row.id).played[row.game]=true
    if(row.value===null)continue
    players.get(row.id).scores[row.game]=format(row.game,row.value)
    players.get(row.id).grids[row.game]=row.grid||''
  }
  const {title,version,admin}=results[0]
  return reply({title,version:ver(version),admin:!!admin,players:[...players.values()],suggestions:ideas.map(s=>({id:s.id,title:s.title,url:s.url,by:s.name,mine:!!s.mine})),poll:true,since:firstDay(env),...extra})
}

export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname!=='/api')return reply('Bulunamadı.',404)
    if(request.method!=='POST')return reply('POST gerekli.',405)
    const origin=request.headers.get('Origin')
    if(origin!==null&&origin!==url.origin)return denied()
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return invalid()
    if(!env.DB||!env.INSTANCE_SECRET?.match(/^[a-f0-9]{64}$/))return reply('Sunucu yapılandırması eksik.',503)
    try{
      if(Number(request.headers.get('Content-Length'))>8192||!request.body)return invalid()
      const reader=request.body.getReader(), decoder=new TextDecoder()
      let raw='',size=0
      while(true){
        const {done,value}=await reader.read()
        if(done)break
        size+=value.byteLength
        if(size>8192){await reader.cancel();return invalid()}
        raw+=decoder.decode(value,{stream:true})
      }
      const data=JSON.parse(raw+decoder.decode())
      requireInput(data&&typeof data==='object'&&!Array.isArray(data))
      return await processRequest(data,env,request.headers.get('CF-Connecting-IP'))
    }catch(e){
      if(e instanceof RangeError||e instanceof SyntaxError)return invalid()
      if(/CHECK constraint failed: daily_group_limit/i.test(e.message))return reply('Aynı IP adresinden günde en fazla 3 grup kurulabilir. İstanbul saatiyle gece yarısından sonra tekrar dene.',429)
      if(/UNIQUE constraint/.test(e.message))return reply('Bu grupta aynı adlı biri var.',409)
      return reply('İşlem doğrulanamadı. Yeniden dene.',503)
    }
  }
}

