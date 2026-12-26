import {inspect,topicOf} from './inspect.js'
const hex = a => [...new Uint8Array(a)].map(n=>n.toString(16).padStart(2,'0')).join('')
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const enc = new TextEncoder()
const validId = s => typeof s==='string' && /^[0-9a-f]{32}$/.test(s)
const reply = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Strict-Transport-Security':'max-age=31536000'}})
const denied=()=>reply('Üyelik veya geçerli davet gerekli.',403)
const invalid=()=>reply('Girilen değerleri kontrol et.',400)
function requireInput(ok){if(!ok)throw new RangeError()}
function nameOf(s){
  requireInput(typeof s==='string')
  const value=s.normalize('NFC').trim().replace(/\s+/gu,' ')
  requireInput(/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,23}$/u.test(value))
  return value
}
// Players carry names in Latin letters, so that no Cyrillic "А" can pass for an "A".
function personOf(s){
  const name=nameOf(s)
  requireInput(/^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+$/u.test(name))
  return name
}
// Wordle TR, Wordle EN, Krillion, Nadidle, Size It Up, Minellion
const units=['','','m','m','puan','blok'], most=[6,6,7000,7000,500,210]
// A suggested game: a web address and a short name, the site's name when none is given.
function linkOf(raw){
  requireInput(typeof raw==='string'&&raw.length<=300&&URL.canParse(raw))
  const url=new URL(raw)
  requireInput(/^https?:$/.test(url.protocol)&&!url.username&&!url.password&&url.hostname.includes('.')&&!/^[\d.]+$/.test(url.hostname)&&!url.port&&!/\.(?:local|localhost|internal|intranet|lan|home|corp|arpa|test|invalid)\.?$/.test(url.hostname)&&url.href.length<=300)
  return url
}
function titleOf(raw,url){
  requireInput(raw===undefined||typeof raw==='string')
  const title=(raw||'').normalize('NFC').trim().replace(/\s+/gu,' ')||url?.hostname.replace(/^www\./,'').slice(0,40)
  requireInput(title&&[...title].length<=40&&!/\p{C}/u.test(title))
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
// Games added by link start at 100. Their results come as "4/6", "X/6", "X", "128.5", "38123/50000" or "+2" (smaller wins).
const added=game=>Number.isInteger(game)&&game>=100
function resultOf(score){
  const m=typeof score==='string'&&score.match(/^(?:(X)|(\+)?(\d{1,7}(?:\.\d{1,2})?))(?:\/([1-9]\d{0,6}))?$/)
  requireInput(m)
  const outof=m[4]?Number(m[4]):null
  // Few tries mean the fewest wins, many points mean the most wins. Kept only when the group has not decided yet.
  return {value:m[1]?-1:Math.round(Number(m[3])*100),outof,lower:m[2]||outof&&outof<=12||m[1]?1:0}
}
function rowsOf(grid){
  if(grid===undefined||grid==='')return null
  requireInput(typeof grid==='string'&&grid.length<=400&&/^(?:\p{Extended_Pictographic}{1,12}(?: \d{1,3}%?)?(?:\n(?!$)|$)){1,10}$/u.test(grid))
  return grid
}
// What a page learned from an example text: the words around the result, its place, or the emoji to count.
function ruleOf(rule){
  if(rule===undefined||rule===null)return null
  requireInput(typeof rule==='object'&&['ratio','clock','percent','num','rows','count'].includes(rule.k))
  const word=x=>{requireInput(x===undefined||typeof x==='string'&&x.length<=20&&!/\p{C}/u.test(x));return x||undefined}
  const n=x=>{requireInput(x===undefined||Number.isInteger(x)&&x>=0&&x<=9999999);return x}
  return JSON.stringify({k:rule.k,b:word(rule.b),a:word(rule.a),e:word(rule.e),l:n(rule.l),n:n(rule.n),o:n(rule.o),c:rule.c?1:undefined})
}
const written=(value,outof)=>(value<0?'X':String(value/100))+(outof?'/'+outof:'')
// Where the six built-in games live.
const home=[/^wordleturkce\.bundle\.app/,/^nytimes\.com\/games\/wordle/,/^krillion\.io/,/^fevkaladle\.com\/nadidle/,/^magnitudle\.com\/size-it-up/,/^minellion\.io/]
const names=['wordle tr','wordle en','krillion','nadidle','size it up','minellion']
// One address for one game, whatever was stuck to the shared link.
function siteOf(url){
  const query=[...url.searchParams].filter(([k])=>!/^(utm_|fbclid|gclid|ref|igsh|si$|s$)/.test(k)).map(p=>p.join('=')).join('&')
  return url.hostname.replace(/^www\./,'')+url.pathname.replace(/\/(?:index\.html?)?$/,'')+(query?'?'+query:'')
}
// Shares that show a plain number where less is better.
const smallest=/^(?:geogridgame\.com|travle\.earth)/
const format=(game,n)=>game<2?(n||'X')+'/6':n+' '+units[game]
const signer=async env=>{
  const key=await crypto.subtle.importKey('raw',enc.encode(env.INSTANCE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return async text=>hex(await crypto.subtle.sign('HMAC',key,enc.encode(text)))
}
// Phone keyboards disagree on I and İ, so a login ignores the difference. app.js derives with the same rule.
const loginName=name=>name.toLocaleLowerCase('tr-TR').replace(/ı/g,'i')
// What is left of a name without accents, dots and spaces, to notice one that only looks like the admin's.
const bare=name=>loginName(name).normalize('NFKD').replace(/[^\p{L}\p{N}]/gu,'')
// One home or phone owns a whole IPv6 /64, so its addresses count as one.
function placeOf(ip){
  if(!ip?.includes(':'))return ip
  const [head,tail]=ip.split('::'), left=head.split(':'), right=tail===undefined?[]:tail.split(':')
  return [...left,...Array(Math.max(0,8-left.length-right.length)).fill('0'),...right].slice(0,4).map(x=>parseInt(x||'0',16).toString(16)).join(':')
}
// Takes one try out of a daily allowance in a single statement, so requests sent at the same moment cannot slip past it.
const allowance=q=>({
  take:async(mark,limit)=>!!await q(`INSERT INTO attempts(day,fingerprint,total) VALUES(?,?,1)
    ON CONFLICT(day,fingerprint) DO UPDATE SET total=total+1 WHERE total<? RETURNING total`,istanbulDay(),mark,limit).first(),
  back:mark=>q('UPDATE attempts SET total=total-1 WHERE day=? AND fingerprint=? AND total>0',istanbulDay(),mark)
})
const tooMany=()=>reply('Bugün çok fazla deneme yapıldı. Yarın tekrar dene.',429)
const isAdmin=(q,slug)=>q('SELECT 1 FROM admins WHERE slug=?',slug).first()
// The admin's record of what was done with the admin account. Half a year is kept.
const record=(q,action,note='')=>[q('DELETE FROM audit WHERE at<unixepoch()-15552000'),q('INSERT INTO audit(at,action,note) VALUES(unixepoch(),?,?)',action,[...note].slice(0,200).join(''))]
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
    const register=action==='register', name=register?personOf(data.name):nameOf(data.name), slug=loginName(name), today=istanbulDay(), place=placeOf(ip)
    if(register&&(await q('SELECT slug FROM admins').all()).results.some(x=>x.slug!==slug&&bare(x.slug)===bare(name)))return reply('Bu ad kullanılamaz.',409)
    const secret=await sign('password:'+slug+':'+data.password), {take,back}=allowance(q)
    // Three allowances: this place, this name from this place, and this name from everywhere.
    // A place where the account has signed in before is spared the last one, so nobody can lock a player out from afar.
    const known=await sign('known:'+place+':'+slug)
    const limits=[[await sign('ip-limit:'+today+':'+place),100]]
    if(register)limits.push([await sign('register-limit:'+today+':'+place),20])
    else{
      limits.push([await sign('login-limit:'+today+':'+place+':'+slug),30])
      if(!await q('SELECT 1 FROM attempts WHERE day>? AND fingerprint=?',today,known).first())limits.push([await sign('name-limit:'+today+':'+slug),100])
    }
    for(const [mark,limit] of limits)if(!await take(mark,limit))return tooMany()
    let account
    if(register){
      account=random(16)
      const made=await q('INSERT INTO accounts(id,name,slug,secret) VALUES(?,?,?,?) ON CONFLICT(slug) DO NOTHING RETURNING id',account,name,slug,secret).first()
      if(!made){
        await back(limits[1][0]).run()
        return reply('Bu kullanıcı adı alınmış. Seninse giriş yap.',409)
      }
      await back(limits[0][0]).run()
    }else{
      account=await q('SELECT id FROM accounts WHERE slug=? AND secret=?',slug,secret).first('id')
      if(!account){
        if(await isAdmin(q,slug))await env.DB.batch(record(q,'wrong'))
        return reply('Kullanıcı adı veya şifre yanlış.',401)
      }
      await env.DB.batch(limits.map(([mark])=>back(mark)))
      if(await isAdmin(q,slug))await env.DB.batch(record(q,'login'))
    }
    const later=new Date(Date.now()+30*86400000).toISOString().slice(0,10)
    const batch=[
      q('DELETE FROM attempts WHERE day<?',today),q('DELETE FROM logins WHERE seen<unixepoch()-7776000'),
      q('INSERT INTO attempts(day,fingerprint,total) VALUES(?,?,1) ON CONFLICT(day,fingerprint) DO NOTHING',later,known),
      q(`INSERT INTO logins(hash,account,created,seen) VALUES(?,?,unixepoch(),unixepoch())
        ON CONFLICT(hash) DO UPDATE SET account=excluded.account,created=excluded.created,seen=excluded.seen`,login,account)
    ]
    // Groups joined in this browser before signing in move into the account. The browser's old key ends there.
    for(const l of links)batch.push(q(`UPDATE members SET account=?,session=? WHERE room=? AND session=? AND revoked=0 AND account IS NULL
      AND NOT EXISTS (SELECT 1 FROM members WHERE room=? AND account=? AND revoked=0)`,
      account,random(32),l.room,await sign('session:'+l.room+':'+l.token),l.room,account))
    await env.DB.batch(batch)
  }
  const me=await q(`SELECT a.id,a.name,a.slug,a.secret,EXISTS(SELECT 1 FROM admins WHERE slug=a.slug) AS admin
    ,l.seen FROM live_logins l JOIN accounts a ON a.id=l.account WHERE l.hash=?`,login).first()
  if(!me)return signIn()
  if(me.seen<Date.now()/1000-86400)await q('UPDATE logins SET seen=unixepoch() WHERE hash=?',login).run()
  if(action==='password'||action==='reset'){
    const good=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)
    requireInput(good(data.password)&&(action==='reset'||good(data.current)))
    const slug=action==='reset'?loginName(nameOf(data.name)):me.slug
    if(action==='reset'){
      if(!me.admin)return reply('Bu işlem için yetkin yok.',403)
      if(slug===me.slug)return reply('Kendi şifren için Şifre değiştir’i kullan.',400)
    }else{
      // Someone at an open phone cannot guess the password here either.
      const mark=await sign('password-limit:'+istanbulDay()+':'+me.id), {take,back}=allowance(q)
      if(!await take(mark,20))return tooMany()
      if(await sign('password:'+slug+':'+data.current)!==me.secret)return reply('Şu anki şifren yanlış.',403)
      await back(mark).run()
    }
    const target=await q('SELECT id,name FROM accounts WHERE slug=?',slug).first()
    if(!target)return reply('Bu kullanıcı adı bulunamadı.',404)
    // Every other browser of that account has to sign in again.
    await env.DB.batch([
      q('UPDATE accounts SET secret=? WHERE id=?',await sign('password:'+slug+':'+data.password),target.id),
      q('DELETE FROM logins WHERE account=? AND hash<>?',target.id,login),
      ...me.admin?record(q,action,target.name):[]
    ])
    return reply({changed:target.name})
  }
  if(action==='overview'||action==='deletegroup'||action==='deleteaccount'){
    if(!me.admin)return reply('Bu işlem için yetkin yok.',403)
    if(action==='deletegroup'){
      requireInput(validId(data.room))
      const gone=await q('DELETE FROM rooms WHERE id=? RETURNING title',data.room).first('title')
      if(!gone)return reply('Bu grup bulunamadı.',404)
      await env.DB.batch(record(q,action,gone))
    }
    if(action==='deleteaccount'){
      const target=await q('SELECT id FROM accounts WHERE slug=? AND slug NOT IN (SELECT slug FROM admins)',loginName(nameOf(data.name))).first('id')
      if(!target)return reply('Bu kullanıcı bulunamadı.',404)
      // The results stay stored with the closed membership, the login is gone.
      await env.DB.batch([q('UPDATE members SET revoked=1 WHERE account=? AND revoked=0',target),q('DELETE FROM accounts WHERE id=?',target),...record(q,action,nameOf(data.name))])
    }
    const [rooms,accounts,past]=await env.DB.batch([
      q('SELECT r.id AS room,r.title,COUNT(m.id) AS members FROM rooms r LEFT JOIN members m ON m.room=r.id AND m.revoked=0 GROUP BY r.id ORDER BY r.title'),
      q(`SELECT a.name,group_concat(r.title,', ') AS rooms FROM accounts a LEFT JOIN members m ON m.account=a.id AND m.revoked=0 LEFT JOIN rooms r ON r.id=m.room
        WHERE a.slug NOT IN (SELECT slug FROM admins) GROUP BY a.id ORDER BY a.slug`),
      q('SELECT at,action,note FROM audit ORDER BY id DESC LIMIT 40')
    ])
    return reply({groups:rooms.results,accounts:accounts.results.map(a=>({name:a.name,rooms:a.rooms||''})),log:past.results})
  }
  // The admin opens every group.
  const {results}=me.admin?await q('SELECT id AS room,title FROM rooms ORDER BY title').all():await q('SELECT r.id AS room,r.title FROM members m JOIN rooms r ON r.id=m.room WHERE m.account=? AND m.revoked=0 ORDER BY r.title',me.id).all()
  return reply({name:me.name,rooms:results,admin:!!me.admin})
}
async function processRequest(data,env,ip){
  if(['register','login','signout','account','password','reset','overview','deletegroup','deleteaccount'].includes(data.action))return accountRequest(data,env,ip)
  const {room,token,day,action='read'}=data
  requireInput(validId(room)&&validId(token)&&token!==room&&typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)
    &&day>=firstDay(env)&&day<=new Date(Date.now()+10800000).toISOString().slice(0,10)
    &&new Date(day+'T00:00Z').toISOString().slice(0,10)===day)
  const sign=await signer(env)
  const session=await sign('session:'+room+':'+token)
  const q=(sql,...args)=>env.DB.prepare(sql).bind(...args)
  const auth=[room,session,await sign('login:'+token)]
  // The admin stands in for the group's founder in every query, without any lock, but never plays: see the list below.
  const boss=data.boss===true&&!!await q('SELECT 1 FROM live_logins l JOIN accounts a ON a.id=l.account JOIN admins d ON d.slug=a.slug WHERE l.hash=?',auth[2]).first(), any=boss?'1':'0'
  if(boss&&!['read','stats','lab','invite','cancel','remove','void','set','group','tune','drop','suggest','adopt','unsuggest'].includes(action))return reply('Admin hesabı oyuncu değildir, yalnızca yönetir.',403)
  // session: members from before accounts. The third value finds the signed in account.
  const actor=boss?"SELECT owner AS id FROM rooms WHERE id=? AND ?<>'' AND ?<>''":'SELECT id FROM members WHERE room=? AND revoked=0 AND (session=? OR account=(SELECT account FROM live_logins WHERE hash=?))'
  const founder='SELECT owner FROM rooms WHERE id=?'
  // The sender's place in this group plus, with an account, in all their other groups.
  const everywhere=`SELECT room,id FROM members WHERE revoked=0 AND ((room=? AND id=(${actor}))
    OR account=(SELECT account FROM members WHERE room=? AND id=(${actor})))`
  const everywhereArgs=[room,...auth,room,...auth]
  // The day's results follow the player into a new group, and back into one they had left.
  const carry=(id,account)=>q(`INSERT OR IGNORE INTO scores(room,member,day,game,value,grid,outof)
    SELECT ?,?,s.day,s.game,s.value,s.grid,s.outof FROM scores s JOIN members m ON m.room=s.room AND m.id=s.member
    WHERE m.account=? AND s.day=? ORDER BY m.room=? DESC,m.revoked,m.rowid DESC`,room,id,account,day,room)
  let extra={}
  if(action==='lab'){
    // Single results for the Advanced page, under the same lock: today's only where the reader has played.
    const me=await q(actor,...auth).first('id')
    if(!me)return denied()
    const today=istanbulDay(), start=firstDay(env)
    const [members,games,scores]=await env.DB.batch([
      q('SELECT id,name FROM members WHERE room=? AND revoked=0 ORDER BY slug',room),
      q('SELECT game,lower FROM room_games WHERE room=?',room),
      q(`SELECT s.member,s.game,CAST(julianday(s.day)-julianday(?) AS INTEGER) AS day,s.value,s.outof FROM scores s
        JOIN members m ON m.room=s.room AND m.id=s.member AND m.revoked=0 LEFT JOIN room_games g ON g.room=s.room AND g.game=s.game
        WHERE s.room=? AND (s.game<100 OR g.game IS NOT NULL) AND s.day BETWEEN ? AND ? AND (s.day<? OR EXISTS
          (SELECT 1 FROM scores own WHERE own.room=s.room AND own.member=? AND own.day=s.day AND own.game=s.game) OR ${any})
        ORDER BY s.day DESC LIMIT 20000`,start,room,start,today,today,me)
    ])
    const at=new Map(members.results.map((m,i)=>[m.id,i]))
    return reply({since:start,today,players:members.results.map(m=>({name:m.name,me:!boss&&m.id===me})),
      games:[...units.map((_,id)=>({id,lower:id<2?1:0})),...games.results.map(g=>({id:g.game,lower:g.lower}))],
      rows:scores.results.map(s=>[at.get(s.member),s.game,s.day,s.value,s.outof])})
  }
  if(action==='stats'){
    const me=await q(actor,...auth).first('id')
    if(!me)return denied()
    const today=istanbulDay(), date=new Date(today+'T00:00Z')
    date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7)
    const monday=date.toISOString().slice(0,10), from=monday<firstDay(env)?firstDay(env):monday
    // A day is won with the best value of that day. A missed Wordle (0) wins nothing and averages as 7 tries.
    // Today's games the reader has not entered stay out, so the totals cannot give them away.
    const [members,totals,extras]=await env.DB.batch([
      q('SELECT id,name FROM members WHERE room=? AND revoked=0 ORDER BY slug',room),
      q(`WITH v AS (SELECT s.member,s.day,s.game,
          CASE WHEN s.game>=100 THEN CASE WHEN s.value>=0 THEN CASE WHEN g.lower=1 THEN -s.value ELSE s.value END END
            WHEN s.game>1 THEN s.value WHEN s.value>0 THEN -s.value END AS rank,
          CASE WHEN s.game>=100 AND s.value<0 THEN CASE WHEN g.lower=1 THEN (s.outof+1)*100 ELSE 0 END
            WHEN s.game<2 AND s.value=0 THEN 7 ELSE s.value END AS amount
        FROM scores s JOIN members m ON m.room=s.room AND m.id=s.member AND m.revoked=0
        LEFT JOIN room_games g ON g.room=s.room AND g.game=s.game
        WHERE s.room=? AND (s.game<100 OR g.game IS NOT NULL) AND s.day BETWEEN ? AND ? AND (s.day<? OR EXISTS
          (SELECT 1 FROM scores own WHERE own.room=s.room AND own.member=? AND own.day=s.day AND own.game=s.game) OR ${any})),
        b AS (SELECT *,MAX(rank) OVER (PARTITION BY day,game) AS best FROM v)
        SELECT member,game,COUNT(*) AS played,COALESCE(SUM(rank=best),0) AS wins,AVG(amount) AS average,
          SUM(day>=?) AS weekPlayed,COALESCE(SUM(day>=? AND rank=best),0) AS weekWins,AVG(CASE WHEN day>=? THEN amount END) AS weekAverage
        FROM b GROUP BY member,game`,room,firstDay(env),today,today,me,monday,monday,monday),
      q('SELECT game FROM room_games WHERE room=?',room)
    ])
    const empty=()=>({wins:0,played:0,average:null}), none=()=>units.map(empty)
    const list=new Map(members.results.map(m=>[m.id,{name:m.name,me:!boss&&m.id===me,week:none(),all:none(),
      extra:Object.fromEntries(extras.results.map(g=>[g.game,{week:empty(),all:empty()}]))}]))
    for(const t of totals.results){
      const p=list.get(t.member), all={wins:t.wins,played:t.played,average:t.average}, week={wins:t.weekWins,played:t.weekPlayed,average:t.weekAverage}
      if(added(t.game)){
        for(const x of [all,week])if(x.average!==null)x.average/=100
        p.extra[t.game]={week,all}
      }else{p.all[t.game]=all;p.week[t.game]=week}
    }
    return reply({from,since:firstDay(env),today,players:[...list.values()]})
  }
  let entering=action==='create'||action==='join', account
  if(entering){
    account=await q('SELECT a.id,a.name FROM live_logins l JOIN accounts a ON a.id=l.account WHERE l.hash=?',auth[2]).first()
    if(!account)return signIn()
    if(await q('SELECT 1 FROM admins d JOIN accounts a ON a.slug=d.slug WHERE a.id=?',account.id).first())return reply('Admin hesabı oyuncu değildir. Bütün grupları üye olmadan açar.',409)
    // Opening an invitation to a group you are already in must not use it up.
    if(action==='join'&&await q(actor,...auth).first())entering=false
  }
  if(entering||action==='rename'){
    const name=entering?account.name:personOf(data.name), slug=name.toLocaleLowerCase('tr-TR'), id=random(16)
    // The shown name gives no rights, but nobody should pass for the admin either.
    if((await q('SELECT slug FROM admins').all()).results.some(x=>bare(x.slug)===bare(name)))return reply('Bu ad kullanılamaz.',409)
    if(action==='create'){
      if(!ip)return reply('Bağlantı adresi doğrulanamadı.',503)
      const today=istanbulDay()
      const fingerprint=await sign('group-limit:'+today+':'+placeOf(ip))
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
       AND ${any} RETURNING id`,room,nameOf(data.target)).first()
    if(!ok)return reply(boss?'Bu oyuncu grupta yok.':'Bunu yalnızca admin yapabilir.',boss?409:403)
  }else if(action==='logout'){
    const ok=await q(`UPDATE members SET revoked=1 WHERE room=? AND id=(${actor}) AND id<>(${founder}) RETURNING id`,room,...auth,room).first()
    return ok?reply({signedOut:true}):denied()
  }else if(action==='rotate'){
    requireInput(validId(data.nextToken)&&data.nextToken!==token&&data.nextToken!==room)
    const next=await sign('session:'+room+':'+data.nextToken)
    const ok=await q('UPDATE members SET session=? WHERE room=? AND session=? AND revoked=0 RETURNING id',next,room,session).first()
    return ok?reply({rotated:true}):denied()
  }else if(action==='save'){
    const {game,score}=data
    // Only the day that is running in Istanbul takes results. The tests with a fixed calendar open the others.
    if(day!==istanbulDay()&&!env.OPEN_DAYS)return await q(actor,...auth).first()?reply('Skor yalnızca bugüne girilebilir. Geçmiş günler kapalı.',409):denied()
    requireInput(added(game)||Number.isInteger(game)&&game>=0&&game<units.length)
    if(added(game)&&!await q(`SELECT 1 FROM room_games WHERE room=? AND game=? AND EXISTS (${actor})`,room,game,...auth).first())
      return await q(actor,...auth).first()?reply('Bu oyun artık grupta yok. Sayfayı yenile.',409):denied()
    // A result opens the friends' results, so it is final: no change, no deletion, not even through another group or after leaving one.
    // Only where this group's owner removed it may a new one be entered, and then for this group alone.
    const {value,outof,lower}=score===''?{}:added(game)?resultOf(score):{value:valueOf(game,score),outof:null}
    const grid=score===''?null:added(game)?rowsOf(data.grid):gridOf(game,score,data.grid)
    const held=await q(`SELECT s.value,s.outof FROM scores s JOIN members m ON m.room=s.room AND m.id=s.member
      WHERE s.day=? AND s.game=? AND ((m.room=? AND m.id=(${actor})) OR m.account=(SELECT account FROM members WHERE room=? AND id=(${actor}))
        AND NOT EXISTS (SELECT 1 FROM voids v JOIN members was ON was.room=v.room AND was.id=v.member
          WHERE v.room=? AND v.day=s.day AND v.game=s.game AND was.account=m.account))
      ORDER BY m.room=? DESC,m.revoked LIMIT 1`,day,game,...everywhereArgs,room,room).first()
    if(held&&(held.value!==value||held.outof!==outof))
      return reply('Bu oyunun skorunu zaten girdin: '+(added(game)?written(held.value,held.outof):format(game,held.value))+'. Kaydedilen skor değiştirilemez.',409)
    if(score!==''){
      const batch=[q(`INSERT INTO scores(room,member,day,game,value,grid,outof)
        SELECT room,id,?,?,?,?,? FROM (${everywhere}) WHERE true ON CONFLICT(room,member,day,game) DO NOTHING`,day,game,value,grid,outof,...everywhereArgs)]
      // The first result settles who wins in every group that has not decided.
      if(added(game))batch.push(q(`UPDATE room_games SET lower=? WHERE game=? AND lower IS NULL AND room IN (SELECT room FROM (${everywhere}))`,lower,game,...everywhereArgs))
      await env.DB.batch(batch)
    }
  }else if(action==='group'){
    if(!boss)return denied()
    await q('UPDATE rooms SET title=?,version=version+1 WHERE id=?',nameOf(data.title),room).run()
  }else if(action==='void'||action==='set'){
    // Only the admin takes a result away, corrects it or adds a missing one, on any day. Everybody sees that it happened.
    const {game}=data, target=nameOf(data.target)
    requireInput(added(game)||Number.isInteger(game)&&game>=0&&game<units.length)
    if(!boss)return reply('Bunu yalnızca admin yapabilir.',409)
    if(!await q('SELECT 1 FROM members WHERE room=? AND name=? AND revoked=0',room,target).first())return reply('Bu oyuncu grupta yok.',409)
    // Results count in every group of the player, so the correction does too.
    const all=live=>`SELECT room,id FROM members WHERE (${live?'revoked=0':'1'}) AND (room=? AND name=? AND revoked=0 OR account=(SELECT account FROM members WHERE room=? AND name=? AND revoked=0))`
    const whose=[room,target,room,target]
    if(action==='void'){
      const [gone]=await env.DB.batch([
        q(`INSERT INTO voids(room,member,day,game,value,outof,owner) SELECT room,member,day,game,value,outof,'admin' FROM scores WHERE day=? AND game=? AND (room,member) IN (${all()}) RETURNING id`,day,game,...whose),
        q(`DELETE FROM scores WHERE day=? AND game=? AND (room,member) IN (${all()})`,day,game,...whose)
      ])
      if(!gone.results.length)return reply('Bu skor zaten yok.',409)
    }else{
      const {value,outof,lower}=added(game)?resultOf(data.score):{value:valueOf(game,data.score),outof:null}
      const grid=added(game)?rowsOf(data.grid):gridOf(game,data.score,data.grid)
      const where=all(true)+(added(game)?' AND room IN (SELECT room FROM room_games WHERE game=?)':''), args=added(game)?[...whose,game]:whose
      if(added(game)&&!await q('SELECT 1 FROM room_games WHERE room=? AND game=?',room,game).first())return reply('Bu oyun artık grupta yok. Sayfayı yenile.',409)
      const batch=[
        q(`INSERT INTO voids(room,member,day,game,value,outof,owner,kind) SELECT room,member,day,game,value,outof,'admin','changed' FROM scores
          WHERE day=? AND game=? AND (value<>? OR outof IS NOT ?) AND (room,member) IN (${where})`,day,game,value,outof,...args),
        q(`INSERT INTO voids(room,member,day,game,value,outof,owner,kind) SELECT t.room,t.id,?,?,?,?,'admin','added' FROM (${where}) t
          WHERE NOT EXISTS (SELECT 1 FROM scores s WHERE s.room=t.room AND s.member=t.id AND s.day=? AND s.game=?)`,day,game,value,outof,...args,day,game),
        q(`INSERT INTO scores(room,member,day,game,value,grid,outof) SELECT room,id,?,?,?,?,? FROM (${where}) WHERE true
          ON CONFLICT(room,member,day,game) DO UPDATE SET value=excluded.value,grid=excluded.grid,outof=excluded.outof`,day,game,value,grid,outof,...args)
      ]
      if(added(game))batch.push(q(`UPDATE room_games SET lower=? WHERE game=? AND lower IS NULL AND room IN (SELECT room FROM (${where}))`,lower,game,...args))
      await env.DB.batch(batch)
    }
  }else if(action==='suggest'||action==='adopt'){
    const me=await q(actor,...auth).first('id')
    if(!me)return denied()
    // A link is opened and, when a game lives there, the game joins the group at once. A name alone stays a suggestion.
    let raw=data, from=null
    if(action==='adopt'){
      // The admin overrules the check for a suggestion that is already on the list.
      requireInput(validId(data.id))
      if(!boss)return reply('Bunu yalnızca admin yapabilir.',409)
      from=await q(`SELECT id,title,url,member,rule,lower,boss FROM suggestions WHERE id=? AND room=?`,data.id,room).first()
      if(!from?.url)return reply('Bu öneri eklenemedi. Sayfayı yenile.',409)
      raw=from
    }
    const url=raw.url===undefined||raw.url===''?null:linkOf(raw.url), given=titleOf(raw.title||undefined,url), site=url&&siteOf(url)
    const known=async title=>names.includes(title.toLocaleLowerCase('tr-TR'))||names.includes(title.toLowerCase())
      ||(await q('SELECT title FROM room_games WHERE room=?',room).all()).results.some(g=>g.title.toLocaleLowerCase('tr-TR')===title.toLocaleLowerCase('tr-TR'))
    if(url&&(home.some(h=>h.test(site))||await q('SELECT 1 FROM room_games r JOIN games g ON g.id=r.game WHERE r.room=? AND g.site=?',room,site).first())
      ||raw.title&&await known(given))return reply('Bu oyun zaten ekli.',409)
    let title=given, note=null, page=null, address=url?.href
    if(url&&!from&&data.result===undefined)return reply('Oyunun örnek bir sonucu da gerekli. Sayfayı kapatıp yeniden aç.',409)
    if(url&&!from)resultOf(data.result)
    const lower=from?from.lower:data.lower??null, rule=from?from.rule:url?ruleOf(data.rule):null
    requireInput(lower===null||lower===0||lower===1)
    if(url){
      if(!from&&await q('SELECT 1 FROM suggestions WHERE room=? AND url=?',room,url.href).first())return reply('Bu oyun zaten önerilmiş.',409)
      const today=istanbulDay(), who=await q('SELECT account FROM members WHERE room=? AND id=?',room,me).first('account')
      const mark=await sign('look:'+today+':'+(who||room+':'+me))
      if(!await allowance(q).take(mark,60))return reply('Bugün çok fazla link denedin. Yarın tekrar dene.',429)
      // An address without encryption is only kept when the site has no other.
      if(url.protocol==='http:'){
        const safe=new URL(url.href.replace(/^http:/,'https:'))
        page=await inspect(safe,env.TEST_PAGES)
        if(page)address=safe.href
      }
      page||=await inspect(url,env.TEST_PAGES)
      if(!from){
        if(!page)note='Site açılamadı, oyun otomatik eklenmedi.'
        else if(!page.game)note='Linkte oyun bulunamadı, otomatik eklenmedi.'
        else if(raw.title&&!page.fits(given))note='Linkteki oyunun adı “'+page.name+'” görünüyor, otomatik eklenmedi.'
        else if(!raw.title){
          title=titleOf(page.name,url)
          // A second game of the same site keeps its full name.
          if(page.long!==page.name&&await known(title))title=titleOf(page.long,url)
          if(await known(title))return reply('Bu oyun zaten ekli.',409)
        }
      }
    }
    if(url&&!note){
      const [,made]=await env.DB.batch([
        q(`INSERT INTO games(id,site,url,lang,topic) SELECT COALESCE(MAX(id),99)+1,?,?,?,? FROM games WHERE true
          ON CONFLICT(site) DO UPDATE SET topic=excluded.topic WHERE games.topic=''`,site,address,page?.lang||'',page?.topic||topicOf(title)),
        q(`INSERT INTO room_games(room,game,member,title,lower,rule,boss,url) SELECT ?,id,?,?,?,?,?,? FROM games
          WHERE site=? AND (SELECT COUNT(*) FROM room_games WHERE room=?)<30 ON CONFLICT(room,game) DO NOTHING RETURNING game`,
          room,from?.member||me,title,lower??(smallest.test(site)?1:null),rule,from?from.boss:+boss,address,site,room),
        // The wish it fulfils leaves the list.
        q(`DELETE FROM suggestions WHERE room=? AND (id=? OR url=? OR url IS NULL AND lower(title)=lower(?))
          AND EXISTS (SELECT 1 FROM room_games r JOIN games g ON g.id=r.game WHERE r.room=? AND g.site=?)`,room,from?.id||'',url.href,title,room,site)
      ])
      if(!made.results.length)return reply('Grupta linkle eklenmiş en fazla 30 oyun olabilir. Önce birini çıkar.',409)
      extra.outcome={added:title}
    }else{
      if(!url&&(await q('SELECT title FROM suggestions WHERE room=?',room).all()).results.some(x=>x.title.toLocaleLowerCase('tr-TR')===title.toLocaleLowerCase('tr-TR')))
        return reply('Bu oyun zaten önerilmiş.',409)
      const made=await q(`INSERT INTO suggestions(id,room,member,title,url,note,rule,lower,boss) SELECT ?,?,?,?,?,?,?,?,?
        WHERE (SELECT COUNT(*) FROM suggestions WHERE room=?)<50 ON CONFLICT(room,url) DO NOTHING RETURNING id`,
        random(16),room,me,title,url?.href||null,note,rule,lower,+boss,room).first()
      if(!made)return reply('Grupta en fazla 50 öneri olabilir. Önce eskilerden sil.',409)
      extra.outcome={note:note||''}
    }
  }else if(action==='tune'||action==='drop'){
    // Whoever added the game, or the admin. Dropped results stay stored and return with the game.
    requireInput(added(data.game)&&(action==='drop'||data.lower===0||data.lower===1||data.lower===undefined&&data.rule!==undefined))
    const allowed=`room=? AND game=? AND (member=(${actor}) AND boss=0 OR ${any})`, args=[room,data.game,...auth]
    const done=action==='drop'?await q(`DELETE FROM room_games WHERE ${allowed} RETURNING game`,...args).first()
      :await q(`UPDATE room_games SET lower=COALESCE(?,lower),rule=CASE WHEN ? THEN ? ELSE rule END WHERE ${allowed} RETURNING game`,data.lower??null,data.rule===undefined?0:1,ruleOf(data.rule),...args).first()
    if(!done)return reply('Bunu yalnızca oyunu ekleyen veya admin yapabilir.',409)
  }else if(action==='unsuggest'){
    requireInput(validId(data.id))
    // Your own suggestion, or any of them for the admin.
    const gone=await q(`DELETE FROM suggestions WHERE id=? AND room=? AND (member=(${actor}) AND boss=0 OR ${any}) RETURNING id`,
      data.id,room,...auth).first()
    if(!gone)return reply('Bu öneri silinemedi. Sayfayı yenile.',409)
  }else if(action!=='read')return invalid()
  if(boss&&action!=='read'){
    const {game}=data, shown=added(game)?await q('SELECT site FROM games WHERE id=?',game).first('site'):names[game]
    const parts=[await q('SELECT title FROM rooms WHERE id=?',room).first('title'),data.target,shown,action==='set'&&data.score,'game' in data&&action!=='drop'&&action!=='tune'&&day]
    await env.DB.batch(record(q,action,parts.filter(x=>typeof x==='string'&&x).join(' • ')))
  }

  const ver=v=>day+'.'+v
  if(action==='read'&&typeof data.wait==='string'){
    const meta=await q(`SELECT version FROM rooms WHERE id=? AND EXISTS (${actor})`,room,...auth).first()
    if(!meta)return denied()
    if(data.wait===ver(meta.version))return reply({unchanged:true,version:data.wait,poll:true})
  }
  // One consistent snapshot. For a game the reader has not entered, others show only that they played.
  // Today a friend's result shows after your own. A past day takes no results any more, so there is nothing left to give away.
  const shown=boss||day<istanbulDay()&&!env.OPEN_DAYS?'1':'own.game IS NOT NULL'
  const [{results},{results:ideas},{results:own},{results:removed}]=await env.DB.batch([q(`SELECT r.title,r.version,r.owner=a.id AS admin,(SELECT name FROM members WHERE room=r.id AND id=r.owner) AS founder,m.id,m.name,
      m.id=a.id AS me,s.game,
      CASE WHEN ${shown} THEN s.value END AS value,CASE WHEN ${shown} THEN s.grid END AS grid,
      CASE WHEN ${shown} THEN s.outof END AS outof
    FROM members a JOIN rooms r ON r.id=a.room
    JOIN members m ON m.room=a.room AND m.revoked=0
    LEFT JOIN scores s ON s.room=m.room AND s.member=m.id AND s.day=?
    LEFT JOIN scores own ON own.room=a.room AND own.member=a.id AND own.day=s.day AND own.game=s.game
    WHERE a.room=? AND a.id=(${actor})
    ORDER BY me DESC,m.slug,s.game`,day,room,...auth),
    q(`SELECT s.id,s.title,s.url,s.note,s.boss,m.name,s.member=(${actor}) AS mine FROM suggestions s
      JOIN members m ON m.room=s.room AND m.id=s.member WHERE s.room=? ORDER BY s.created DESC,s.rowid DESC`,...auth,room),
    q(`SELECT r.game,r.title,r.lower,r.rule,COALESCE(r.url,g.url) AS url,g.lang,g.topic,r.boss,m.name,r.member=(${actor}) AS mine FROM room_games r JOIN games g ON g.id=r.game
      JOIN members m ON m.room=r.room AND m.id=r.member WHERE r.room=? ORDER BY r.created,r.rowid`,...auth,room),
    // The removed value follows the same lock as the results.
    q(`SELECT v.game,v.kind,m.name,o.name AS by,CASE WHEN v.member=a.id OR ${shown} THEN v.value END AS value,v.outof
      FROM members a JOIN voids v ON v.room=a.room AND v.day=?
      JOIN members m ON m.room=v.room AND m.id=v.member AND m.revoked=0 LEFT JOIN members o ON o.room=v.room AND o.id=v.owner
      LEFT JOIN scores own ON own.room=a.room AND own.member=a.id AND own.day=v.day AND own.game=v.game
      WHERE a.room=? AND a.id=(${actor}) ORDER BY v.id`,day,room,...auth)
  ])
  if(!results.length){
    // A group whose last member is gone still opens for the admin.
    const left=boss&&await q('SELECT title,version FROM rooms WHERE id=?',room).first()
    if(!left)return denied()
    return reply({title:left.title,version:ver(left.version),admin:true,boss:true,founder:'',players:[],games:[],suggestions:[],poll:true,since:firstDay(env),voids:[],...extra})
  }
  const isMine=x=>!boss&&!x.boss&&!!x.mine, by=x=>x.boss?'admin':x.name
  const players=new Map(), blank=()=>Object.fromEntries(own.map(g=>[g.game,{score:'',grid:'',played:false}]))
  for(const row of results){
    if(!players.has(row.id))players.set(row.id,{name:row.name,me:!boss&&!!row.me,scores:units.map(()=>''),grids:units.map(()=>''),played:units.map(()=>false),extra:blank()})
    if(row.game===null)continue
    if(added(row.game)){
      const x=players.get(row.id).extra[row.game]
      if(x)Object.assign(x,{played:true},row.value===null?{}:{score:written(row.value,row.outof),grid:row.grid||''})
      continue
    }
    players.get(row.id).played[row.game]=true
    if(row.value===null)continue
    players.get(row.id).scores[row.game]=format(row.game,row.value)
    players.get(row.id).grids[row.game]=row.grid||''
  }
  const {title,version,admin,founder:started}=results[0]
  return reply({title,version:ver(version),admin:boss||!!admin,founder:started,...(boss?{boss}:{}),players:[...players.values()],games:own.map(g=>({id:g.game,title:g.title,url:g.url,lang:g.lang,topic:g.topic,lower:g.lower,rule:g.rule?JSON.parse(g.rule):null,by:by(g),mine:isMine(g)})),
    suggestions:ideas.map(s=>({id:s.id,title:s.title,url:s.url||'',note:s.note||'',by:by(s),mine:isMine(s)})),poll:true,since:firstDay(env),
    voids:removed.map(v=>({game:v.game,name:v.name,by:v.by||'',kind:v.kind,score:v.value===null?'':added(v.game)?written(v.value,v.outof):format(v.game,v.value)})),...extra})
}

export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname!=='/api')return reply('Bulunamadı.',404)
    if(request.method!=='POST')return reply('POST gerekli.',405)
    const origin=request.headers.get('Origin')
    if(origin!==null&&origin!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return denied()
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return invalid()
    if(!env.DB||!env.INSTANCE_SECRET?.match(/^[a-f0-9]{64}$/))return reply('Sunucu yapılandırması eksik.',503)
    try{
      // Not in the tests' configuration. Keeps one address from using up the day's database allowance.
      const place=placeOf(request.headers.get('CF-Connecting-IP'))
      if(env.LIMITER&&place&&!(await env.LIMITER.limit({key:place})).success)return reply('Çok fazla istek geldi. Bir dakika sonra yeniden dene.',429)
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
      console.error('api',e.message)
      return reply('İşlem doğrulanamadı. Yeniden dene.',503)
    }
  }
}

