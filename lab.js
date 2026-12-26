// The Advanced statistics page. Numbers come from lab-math.js, texts from lab-info.js, everything is computed in this browser.
import * as S from './lab-math.js'
import {info} from './lab-info.js'
const {sum,mean}=S
const NS='http://www.w3.org/2000/svg', range=n=>Array.from({length:n},(_,i)=>i), clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
// Eight hues checked for colour blindness on this navy. A ninth player is grey, and every player also has a shape.
const hues=['#3987e5','#d95926','#199e70','#c98500','#d55181','#008300','#9085e9','#e66767'], hue=i=>hues[i]||'#8795ab'
const ink='#eef3fb', dim='#a9b8d0', rule='#2b405f', card='#10233f'
const num=(x,d=2)=>(Math.abs(x)<.5*10**-d?0:x).toLocaleString('tr-TR',{minimumFractionDigits:d,maximumFractionDigits:d}).replace('-','−'), sign=(x,d=2)=>(x>=.5*10**-d?'+':'')+num(x,d), whole=x=>Math.round(x).toLocaleString('tr-TR')
const pct=(x,d=0)=>x>0&&x<.005&&!d?'<%1':x>.995&&x<1&&!d?'>%99':'%'+num(100*x,d), pval=p=>p<.001?'<0,001':num(p,3)
const h=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(props))k in e&&k!=='list'?e[k]=v:e.setAttribute(k,v);e.append(...kids.flat().filter(k=>k!==null&&k!==undefined&&k!==false));return e}
const s=(tag,attrs={},...kids)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(v!==undefined)e.setAttribute(k,v);e.append(...kids.flat().filter(Boolean));return e}
const label=(x,y,t,o={})=>s('text',{x,y,fill:dim,'font-size':11,...o},String(t))
const path=points=>points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join('')
const axis=v=>sign(v,Math.abs(v*10-Math.round(v*10))<1e-6?1:2)
const wait=()=>new Promise(r=>setTimeout(r))

let tipBox
const hideTip=()=>tipBox?.classList.remove('on')
function showTip(x,y,title,lines){
  tipBox||=document.body.appendChild(h('div',{className:'lab-tip',role:'status'}))
  tipBox.replaceChildren(h('b',{},title),...lines.map(l=>h('div',{},l)))
  tipBox.classList.add('on')
  const b=tipBox.getBoundingClientRect()
  tipBox.style.left=clamp(x+14,8,innerWidth-b.width-8)+'px'
  tipBox.style.top=(y-b.height-14<8?y+20:y-b.height-14)+'px'
}
addEventListener('scroll',hideTip,{passive:true,capture:true})
// A finger leaves the mark as soon as it is lifted: its tooltip stays until the next touch or scroll.
addEventListener('pointerdown',hideTip,{capture:true})
const left=e=>{if(e.pointerType==='touch')return false;hideTip();return true}
function tip(e,title,...lines){
  const show=x=>showTip(x.clientX,x.clientY,title,lines)
  e.addEventListener('pointerenter',show)
  e.addEventListener('pointermove',show)
  e.addEventListener('pointerdown',show)
  e.addEventListener('pointerleave',left)
  return e
}
// The same shape stands for the same player everywhere.
const shapes=[(r)=>`M${-r} 0a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`,r=>`M${-r} ${-r}h${2*r}v${2*r}h${-2*r}Z`,r=>`M0 ${-1.2*r}L${1.15*r} ${r*.9}H${-1.15*r}Z`,r=>`M0 ${-1.3*r}L${1.3*r} 0 0 ${1.3*r} ${-1.3*r} 0Z`,r=>`M0 ${1.2*r}L${1.15*r} ${-r*.9}H${-1.15*r}Z`,
  r=>`M${-r*.4} ${-r*1.2}h${r*.8}v${r*.8}h${r*.8}v${r*.8}h${-r*.8}v${r*.8}h${-r*.8}v${-r*.8}h${-r*.8}v${-r*.8}h${r*.8}Z`,r=>`M0 ${-1.2*r}L${1.14*r} ${-.37*r} ${.7*r} ${r} ${-.7*r} ${r} ${-1.14*r} ${-.37*r}Z`,r=>`M${-1.1*r} 0L${-.55*r} ${-r}H${.55*r}L${1.1*r} 0 ${.55*r} ${r}H${-.55*r}Z`]
const mark=(i,x,y,r=5,o={})=>s('path',{d:shapes[i%shapes.length](r),transform:`translate(${x} ${y})`,fill:hue(i),stroke:card,'stroke-width':2,...o})
const swatch=i=>s('svg',{class:'swatch',width:13,height:13,viewBox:'-7 -7 14 14','aria-hidden':'true'},mark(i,0,0,5,{stroke:'none'}))
const legend=who=>h('div',{className:'lab-legend'},who.map(p=>h('span',{},swatch(p.at),p.name)))

const ticks=(a,b,n=5)=>{
  const raw=(b-a)/n||1, p=10**Math.floor(Math.log10(raw)), step=[1,2,5,10].map(k=>k*p).find(k=>k>=raw*.999), out=[]
  for(let x=Math.ceil(a/step-1e-9)*step;x<=b+step*1e-9;x+=step)out.push(+x.toFixed(10))
  return out.length<3&&n<12?ticks(a,b,n*2):out
}
function plot(w,H,{x,y,xt=ticks(...x,w<420?4:6),yt=ticks(...y,4),xf=t=>num(t,0),yf=t=>num(t,0),xl,yl,l=38,r=14,t=yl?22:10,b=xl?40:26,name}){
  const X=v=>l+(v-x[0])/(x[1]-x[0]||1)*(w-l-r), Y=v=>H-b-(v-y[0])/(y[1]-y[0]||1)*(H-t-b)
  const g=s('svg',{width:w,height:H,viewBox:`0 0 ${w} ${H}`,role:'img','aria-label':name})
  for(const v of yt)g.append(s('line',{x1:l,x2:w-r,y1:Y(v),y2:Y(v),stroke:rule}),label(l-6,Y(v)+4,yf(v),{'text-anchor':'end'}))
  for(const v of xt)g.append(label(X(v),H-b+16,xf(v),{'text-anchor':'middle'}))
  if(xl)g.append(label((l+w-r)/2,H-4,xl,{'text-anchor':'middle'}))
  if(yl)g.append(label(2,11,yl))
  return {g,X,Y,l,r,t,b,w,H,x,y}
}
const guide=(c,x1,y1,x2,y2)=>s('line',{x1,y1,x2,y2,stroke:dim,'stroke-width':1.5,'stroke-dasharray':'6 4'})
// Lines over days with a crosshair that reads every player at once.
function lines(w,days,series,o){
  const c=plot(w,o.H||230,{x:[0,Math.max(1,days.length-1)],r:o.ends===false?14:74,...o,xt:ticks(0,days.length-1,w<420?3:6).filter(Number.isInteger),xf:i=>days[i]??''})
  o.under?.(c)
  const ends=[]
  for(const q of series){
    c.g.append(s('path',{d:path(q.v.map((v,i)=>[c.X(i),c.Y(v)])),fill:'none',stroke:hue(q.at),'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round',pathLength:1,class:'draw'}))
    const y=c.Y(q.v.at(-1));c.g.append(mark(q.at,c.X(q.v.length-1),y,4.5));ends.push({y,name:q.name})
  }
  if(o.ends!==false){
    ends.sort((a,b)=>a.y-b.y)
    if(ends.every((e,i)=>!i||e.y-ends[i-1].y>12))for(const e of ends)c.g.append(label(w-c.r+9,e.y+4,cut(e.name,10),{fill:ink}))
  }
  const hair=s('line',{y1:c.t,y2:c.H-c.b,stroke:ink,'stroke-opacity':0}), pad=s('rect',{x:c.l,y:c.t,width:w-c.l-c.r,height:c.H-c.t-c.b,fill:'transparent'})
  const move=e=>{
    const box=c.g.getBoundingClientRect(), i=clamp(Math.round((e.clientX-box.left-c.l)/(w-c.l-c.r)*(days.length-1)),0,days.length-1)
    hair.setAttribute('x1',c.X(i));hair.setAttribute('x2',c.X(i));hair.setAttribute('stroke-opacity',.5)
    showTip(e.clientX,e.clientY,days[i],[...series].sort((a,b)=>b.v[i]-a.v[i]).map(q=>q.name+': '+o.tf(q.v[i])))
  }
  pad.addEventListener('pointermove',move);pad.addEventListener('pointerdown',move)
  pad.addEventListener('pointerleave',e=>{if(left(e))hair.setAttribute('stroke-opacity',0)})
  c.g.append(hair,pad)
  return c.g
}
const cut=(t,n)=>[...t].length>n?[...t].slice(0,n-1).join('')+'…':t
const mix=(a,b,t)=>{const p=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)), x=p(a), y=p(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')}
const bright=c=>{const [r,g,b]=[1,3,5].map(i=>(parseInt(c.slice(i,i+2),16)/255)**2.2);return .2126*r+.7152*g+.0722*b}
// Blue above, orange below, grey in the middle. For amounts a single blue that gets lighter.
const two=(v,max)=>mix('#3a465a',v<0?'#e8703a':'#4a9cf2',clamp(Math.abs(v)/max,0,1)), one=t=>mix('#17325a','#9dcbff',clamp(t,0,1)), over=c=>bright(c)>.2?'#0b1a31':'#ffffff'
function heat(corner,cols,rows,cell){
  const grid=h('table',{className:'heat'+(cols.length>4?' many':'')})
  grid.style.minWidth=84+cols.length*(cols.length>6?31:44)+'px'
  grid.append(h('thead',{},h('tr',{},h('th',{},corner),cols.map(c=>h('th',{title:c},cut(c,cols.length>4?8:11))))),
    h('tbody',{},rows.map((r,i)=>h('tr',{},h('td',{},r),cols.map((c,j)=>{
      const q=cell(i,j), td=h('td',{},q?.text??'·',q?.small?h('small',{},q.small):null)
      if(q?.color){td.style.background=q.color;td.style.color=over(q.color)}else td.className='none'
      return q?.tip?tip(td,q.tip[0],...q.tip.slice(1)):td
    })))))
  return h('div',{className:'lab-scroll'},grid)
}
const table=(head,rows)=>h('div',{className:'lab-scroll'},h('table',{},h('thead',{},h('tr',{},head.map(t=>h('th',{},t)))),h('tbody',{},rows.map(r=>h('tr',{},r.map(c=>h('td',{},c)))))))
// One hill for each player on a common axis, with an interval below it.
function hills(w,rows,{x,xf,xl,at=[],name}){
  const H=62, l=Math.min(104,w*.27), r=w<420?48:58, X=v=>l+(clamp(v,...x)-x[0])/(x[1]-x[0])*(w-l-r), g=s('svg',{width:w,height:rows.length*H+40,viewBox:`0 0 ${w} ${rows.length*H+40}`,role:'img','aria-label':name})
  const top=Math.max(...rows.flatMap(q=>q.curve.map(p=>p[1])))
  for(const t of ticks(...x,w<420?3:5))g.append(s('line',{x1:X(t),x2:X(t),y1:6,y2:rows.length*H+6,stroke:rule}),label(X(t),rows.length*H+21,xf(t),{'text-anchor':'middle'}))
  if(xl)g.append(label((l+w-r)/2,rows.length*H+37,xl,{'text-anchor':'middle'}))
  for(const v of at)g.append(guide(g,X(v),6,X(v),rows.length*H+6))
  rows.forEach((q,i)=>{
    const y=i*H+50, line=q.curve.map(([a,b])=>[X(a),y-b/top*42])
    const row=s('g',{},s('rect',{x:0,y:i*H,width:w,height:H,fill:'transparent'}),
      s('path',{d:path(line)+`L${line.at(-1)[0].toFixed(1)} ${y}L${line[0][0].toFixed(1)} ${y}Z`,fill:hue(q.at),'fill-opacity':.22}),
      s('path',{d:path(line),fill:'none',stroke:hue(q.at),'stroke-width':2,'stroke-linejoin':'round',pathLength:1,class:'draw'}),
      s('line',{x1:X(q.low),x2:X(q.high),y1:y+5,y2:y+5,stroke:hue(q.at),'stroke-width':q.inner?2:4,'stroke-linecap':'round'}),
      q.inner&&s('line',{x1:X(q.inner[0]),x2:X(q.inner[1]),y1:y+5,y2:y+5,stroke:hue(q.at),'stroke-width':6,'stroke-linecap':'round'}),
      q.real!==undefined&&s('line',{x1:X(q.real),x2:X(q.real),y1:y-40,y2:y+9,stroke:ink,'stroke-width':2.5}),
      mark(q.at,X(q.mid),y+5,4.5),
      mark(q.at,7,y-12,5,{stroke:'none'}),label(18,y-8,cut(q.name,w<420?9:11),{fill:ink,'font-size':12.5,'font-weight':700}),label(w-2,y-8,q.text,{fill:ink,'font-size':12.5,'font-weight':700,'text-anchor':'end'}))
    g.append(tip(row,q.name,...q.tip))
  })
  return g
}
const smooth=(values,[a,b],n=90,scale=1)=>{
  const sd=Math.sqrt(S.variance(values))||(b-a)/60, bw=Math.max(1.06*sd*values.length**-.2*scale,(b-a)/220), step=Math.max(1,Math.floor(values.length/500)), use=values.filter((_,i)=>i%step===0)
  return range(n).map(i=>{const x=a+(b-a)*i/(n-1);let t=0;for(const v of use){const u=(x-v)/bw;if(u*u<20)t+=Math.exp(-u*u/2)}return [x,t/use.length/bw]})
}
// Bars that leave the middle to the right and to the left, with an optional range of plain chance behind them.
function sides(w,rows,{max,tf,name}){
  const H=40, l=Math.min(104,w*.27), r=8, mid=l+(w-l-r)/2, K=v=>clamp(v/max,-1,1)*(w-l-r)/2*.78, g=s('svg',{width:w,height:rows.length*H+8,viewBox:`0 0 ${w} ${rows.length*H+8}`,role:'img','aria-label':name})
  g.append(s('line',{x1:mid,x2:mid,y1:0,y2:rows.length*H,stroke:dim}))
  rows.forEach((q,i)=>{
    const y=i*H+20, d=K(q.v), a=Math.abs(d), k=Math.min(4,a), dir=d<0?-1:1
    const row=s('g',{},s('rect',{x:0,y:i*H,width:w,height:H,fill:'transparent'}),
      q.range&&s('line',{x1:mid-K(q.range),x2:mid+K(q.range),y1:y+13,y2:y+13,stroke:dim,'stroke-width':2,'stroke-linecap':'round'}),
      s('path',{d:`M${mid} ${y-8}h${dir*(a-k)}q${dir*k} 0 ${dir*k} ${k}v${16-2*k}q0 ${k} ${-dir*k} ${k}h${-dir*(a-k)}Z`,fill:d<0?'#e8703a':'#4a9cf2'}),
      mark(q.at,7,y,5,{stroke:'none'}),label(18,y+4,cut(q.name,w<420?9:11),{fill:ink,'font-size':12.5,'font-weight':700}),label(mid+d+dir*6,y+4,tf(q.v),{fill:ink,'text-anchor':d<0?'end':'start','font-weight':700,'font-size':12}))
    g.append(tip(row,q.name,...q.tip))
  })
  return g
}
function dots(w,rows,o){
  const c=plot(w,o.H||290,o)
  o.under?.(c)
  const spots=[]
  for(const q of rows){
    const x=c.X(q.x), y=c.Y(q.y), side=x>w-90?-1:1
    if(q.low!==undefined)c.g.append(s('line',{x1:x,x2:x,y1:c.Y(q.low),y2:c.Y(q.high),stroke:hue(q.at),'stroke-width':2,'stroke-opacity':.7}))
    const free=!spots.some(p=>Math.abs(p[0]-x)<70&&Math.abs(p[1]-y)<13)
    spots.push([x,y])
    c.g.append(tip(s('g',{},s('circle',{cx:x,cy:y,r:16,fill:'transparent'}),mark(q.at,x,y,6.5)),q.name,...q.tip),free&&label(x+side*11,y-7,cut(q.name,12),{fill:ink,'font-weight':700,'font-size':12,'text-anchor':side<0?'end':'start'}))
  }
  return c.g
}

// Enough of TeX for the formulas in lab-info.js.
function tex(source){
  const names={beta:'β',theta:'θ',gamma:'γ',delta:'δ',sigma:'σ',lambda:'λ',mu:'μ',pi:'π',rho:'ρ',kappa:'κ',eta:'η',epsilon:'ϵ',varepsilon:'ε',Sigma:'Σ'}
  const signs={sum:'∑',int:'∫',mid:'∣',sim:'∼',le:'≤',ge:'≥',in:'∈',ni:'∋',to:'→',propto:'∝',leftarrow:'←',succ:'≻',cdot:'⋅'}, words=['max','min','log','arg']
  const t=source.match(/\\(?:text|mathrm)\{[^}]*\}|\\[a-zA-Z]+|\\[ ,#{}]|[{}^_]|\d+(?:\.\d+)?|\S/g), esc=x=>x.replace(/&/g,'&amp;').replace(/</g,'&lt;')
  let at=0
  const group=()=>{if(t[at]!=='{')return atom();at++;let out='';while(t[at]!=='}')out+=scripts();at++;return '<mrow>'+out+'</mrow>'}
  function atom(){
    const x=t[at++], plain=x.match(/^\\(text|mathrm)\{([^}]*)\}$/)
    if(plain)return '<mtext>'+esc(plain[2])+'</mtext>'
    if(x==='{'){at--;return group()}
    if(x==='\\frac')return '<mfrac>'+group()+group()+'</mfrac>'
    if(x==='\\sqrt')return '<msqrt>'+group()+'</msqrt>'
    if(x==='\\hat'||x==='\\bar')return '<mover accent="true">'+group()+'<mo>'+(x==='\\hat'?'^':'¯')+'</mo></mover>'
    if(x==='\\quad')return '<mspace width="1em"/>'
    if(x==='\\ '||x==='\\,')return '<mspace width=".3em"/>'
    if(x[0]==='\\'){const k=x.slice(1);return names[k]?'<mi>'+names[k]+'</mi>':signs[k]?'<mo>'+signs[k]+'</mo>':words.includes(k)?'<mi>'+k+'</mi>':'<mo>'+esc(k)+'</mo>'}
    return /\d/.test(x)?'<mn>'+x.replace('.',',')+'</mn>':/\p{L}/u.test(x)?'<mi>'+x+'</mi>':(/[()[\]{}|]/.test(x)?'<mo stretchy="false">':'<mo>')+esc(x==='-'?'−':x)+'</mo>'
  }
  function scripts(){
    const big=['\\sum','\\max'].includes(t[at]), base=atom()
    let low, high
    while(t[at]==='_'||t[at]==='^'){if(t[at++]==='_')low=group();else high=group()}
    const k=big?['munder','mover','munderover']:['msub','msup','msubsup']
    return low&&high?`<${k[2]}>${base}${low}${high}</${k[2]}>`:low?`<${k[0]}>${base}${low}</${k[0]}>`:high?`<${k[1]}>${base}${high}</${k[1]}>`:base
  }
  let out=''
  while(at<t.length)out+=scripts()
  return '<math display="block"><mrow>'+out+'</mrow></math>'
}
const badge='<svg viewBox="0 0 92 102" aria-hidden="true"><path d="M46 3 87 27v48L46 99 5 75V27Z" fill="#10233f" stroke="#f2c14e" stroke-width="3" stroke-linejoin="round"/><g fill="#dfe9fb" fill-opacity=".85" stroke="#0b1a31" stroke-width="1.5"><ellipse cx="29" cy="38" rx="16" ry="9.5" transform="rotate(32 29 38)"/><ellipse cx="63" cy="38" rx="16" ry="9.5" transform="rotate(-32 63 38)"/></g><path d="M41 23q-2-8-8-9M51 23q2-8 8-9" fill="none" stroke="#f2c14e" stroke-width="2.2" stroke-linecap="round"/><circle cx="46" cy="29" r="8.5" fill="#f2c14e"/><circle cx="42.6" cy="28" r="1.7" fill="#0b1a31"/><circle cx="49.4" cy="28" r="1.7" fill="#0b1a31"/><path d="M42.5 32.2q3.5 2.6 7 0" fill="none" stroke="#0b1a31" stroke-width="1.5" stroke-linecap="round"/><path d="M46 38c10 0 14 8 13 17-1 10-7 17-13 23-6-6-12-13-13-23-1-9 3-17 13-17Z" fill="#f2c14e"/><path d="M33.6 47.5h24.8M33.4 56h25.2M36.6 64.500h18.8" stroke="#0b1a31" stroke-width="4.6"/><text x="17.500" y="74" font-size="21" font-family="Georgia,serif" font-style="italic" fill="#f2c14e" text-anchor="middle">∫</text><text x="75" y="73" font-size="17" font-family="Georgia,serif" fill="#f2c14e" text-anchor="middle">Σ</text></svg>'

let turn=0, fake=false, lambda=.5, last, box, watch, stopWalk
export async function show(root,data){
  // A score arriving in the group changes nothing in the made-up one.
  const drawn=root.querySelector('.lab-grid')&&!!root.querySelector('.lab-fake')
  last=data;box=root
  if(fake&&drawn)return
  const mine=++turn
  const real=!fake
  const src=fake?example(data):data
  if(!root.childElementCount||!root.querySelector('.lab-grid'))root.replaceChildren(h('div',{className:'lab-wait'},h('p',{},'Laboratuvar ısınıyor…')))
  const say=t=>{const p=root.querySelector('.lab-wait p');if(p)p.textContent=t}
  // A game whose better side is not known yet cannot be judged.
  const judged=new Set(src.games.filter(g=>g.lower!==null).map(g=>g.id)), rows=src.rows.filter(r=>judged.has(r[1])&&(!real||r[2]>=src.from)), used=new Set(rows.map(r=>r[0])), who=src.players.map((p,at)=>({...p,at})).filter(p=>used.has(p.at)), move=new Map(who.map((p,i)=>[p.at,i])), played=new Set(rows.map(r=>r[1]))
  const m=S.prepare({players:who,games:src.games.filter(g=>played.has(g.id)).map(g=>({...g,name:src.names.get(g.id)||'Oyun '+g.id})),rows:rows.map(r=>[move.get(r[0]),...r.slice(1)]),history:src.rows.filter(r=>judged.has(r[1])&&played.has(r[1]))})
  if(m.P<2||!m.contests.some(c=>c.n>1)){paint(root,null,{src,m});return}
  const t0=performance.now()
  say('Skor farkları ortak ölçüye çevriliyor…');await wait()
  const k={m,who,src,fair:S.fairness(m),duel:S.duels(m),gap:S.margins(m)}
  k.bt=S.bradleyTerry(k.duel,1,m.contests);k.elo=S.elo(m)
  say('Dört Markov zinciri yürüyor…');await wait()
  k.skill=await S.skills(m,{tick:wait})
  if(mine!==turn)return
  say('Paralel evrenler oynatılıyor…');await wait()
  k.world=S.parallel(m,k.skill);k.next=S.tomorrow(m,k.skill);k.luck=S.luck(m,k.skill);await wait()
  k.shuffle=S.shuffle(m);k.belief=S.belief(m,k.skill);k.daily=S.daily(m,k.skill);await wait()
  k.form=k.daily.map(d=>S.form(d,m.days));k.rank=S.pagerank(k.duel);k.anatomy=S.anatomy(m,k.skill);k.took=performance.now()-t0
  if(mine!==turn)return
  paint(root,k,{src,m})
}
function example(data){
  const games=data.games.slice(0,10), names=data.names
  return {...S.example(games.map(g=>({...g,lower:g.lower??0}))),games:games.map(g=>({...g,lower:g.lower??0})),names,since:'2026-01-05',from:0}
}

function paint(root,k,{src,m}){
  stopWalk?.();watch?.disconnect()
  const place=scrollY
  const unclear=src.games.filter(g=>g.lower===null&&src.rows.some(r=>r[1]===g.id)), cards=[], parts=[], toggle=h('button',{type:'button',onclick:()=>{fake=!fake;show(box,last).then(()=>box.scrollIntoView({block:'start'}))}},fake?'← Kendi grubuma dön':'🧪 Örnek veriyle dolu halini gör')
  const head=h('div',{className:'lab-head'}), words=h('div',{},h('span',{className:'for'},'İTÜ Matematik Mühendislerine özel'),h('h2',{},'Mağdurs İstatistik Laboratuvarı'))
  head.innerHTML=badge
  head.append(words)
  const chips=h('div',{className:'lab-chips'})
  root.replaceChildren(head,h('div',{className:'lab-bar'},toggle),...(fake?[h('p',{className:'lab-fake'},'ÖRNEK VERİ: Euler, Noether, Gauss ve Ramanujan’ın 70 günlük skorları bilgisayarda uydurulmuştur. Sizin grubunuzla ilgisi yoktur.')]:[]))
  if(!k){
    root.append(h('div',{className:'lab-wait'},h('p',{},'Laboratuvar için en az iki oyuncunun aynı gün aynı oyunu oynamış olması gerekiyor'+(src.week?'. Genel düğmesine de bakabilirsin.':'.'))))
    return
  }
  root.append(chips)
  const {who,fair,duel,bt,elo,skill,world}=k, name=p=>who[p].name, at=p=>who[p].at, game=g=>m.games[g].name, P=range(m.P), stamp=Date.parse(src.since+'T12:00Z')
  const date=(d,o={day:'numeric',month:'short'})=>new Date(stamp+m.days[d]*86400000).toLocaleDateString('tr-TR',{timeZone:'UTC',...o}), days=range(m.D).map(d=>date(d))
  const score=r=>{const id=m.games[r.g].id, n=v=>v.toLocaleString('tr-TR',{maximumFractionDigits:2});return id<2?(r.v||'X')+'/6':id<100?n(r.v)+' '+['m','m','puan','blok'][id-2]:(r.v<0?'X':n(r.v/100))+(r.o&&r.o<100?'/'+r.o:'')}
  const byBest=[...P].sort((a,b)=>skill.players[b].best-skill.players[a].best||skill.players[b].mean-skill.players[a].mean), first=byBest[0], second=byBest[1]
  let grid
  const part=(roman,title)=>{
    const top=h('div',{className:'lab-part'},h('span',{},roman),h('h3',{},title))
    grid=h('div',{className:'lab-grid'});root.append(top,grid);parts.push(top)
    chips.append(h('button',{type:'button',onclick:()=>top.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})},title))
  }
  const add=(id,{sub,wide,need,draw,rows,take})=>{
    const i=info[id], plot=h('div',{className:'lab-plot'}), box=h('section',{className:'lab-card'+(wide?' wide':''),id:'lab-'+id},
      h('div',{className:'lab-title'},h('h4',{},i.t),h('button',{type:'button','aria-label':i.t+' ne anlama geliyor?',onclick:()=>explain(i)},'i')),sub&&h('p',{className:'lab-sub'},sub),plot)
    grid.append(box)
    if(need&&need[0]<need[1]){
      const bar=h('div');bar.style.width=100*need[0]/need[1]+'%'
      plot.append(h('div',{className:'lab-lock'},h('div',{},'Bu kart en az '+need[1]+' '+need[2]+' ile açılıyor. Şu an '+need[0]+'.'),h('div',{className:'lab-meter'},bar)))
    }else{
      cards.push({plot,draw})
      if(take)box.append(h('p',{className:'lab-take'},take))
      if(rows)box.append(h('details',{},h('summary',{},'Sayılar'),table(...rows)))
    }
  }
  const explain=i=>{
    const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;'), say=(t,x)=>x?'<h3>'+t+'</h3><p>'+esc(x)+'</p>':''
    last.openBox(i.t,'<div class="lab-info">'+say('Bu ne?',i.w)+say('Nasıl okunur?',i.r)+say('Nasıl yorumlanır?',i.i)+'<div class="formula">'+tex(i.f)+'</div>'+say('Aklında olsun',i.c)+say('Meraklısına',i.m)+'</div>')
  }

  // I
  part('I','Hüküm')
  const gapP=S.mean(range(skill.total).map(t=>+(skill.S[t*m.P+first]>skill.S[t*m.P+second]))), chance=skill.players[first].best, rawTop=[...fair.rows].sort((a,b)=>b.raw-a.raw)[0]
  add('verdict',{wide:true,draw:()=>{
    const canvas=h('canvas',{role:'img','aria-label':'Olası dünyalar: '+name(first)+' ve '+name(second)}), count=h('p',{className:'lab-note'},'')
    const note=h('p',{className:'lab-note'},'Her nokta olası bir dünya. Köşegenin altında '+name(first)+', üstünde '+name(second)+' daha iyi.')
    const tile=(v,t)=>h('div',{},h('b',{},v),h('span',{},t))
    setTimeout(()=>walk(canvas,count,skill,m,first,second,name))
    return h('div',{},h('div',{className:'lab-hero'},h('div',{},h('p',{className:'lab-who'},swatch(at(first)),' ',name(first)),h('div',{className:'lab-big'},pct(chance)),h('p',{},'olasılıkla grubun gerçekten en iyisi. '+(chance>.95?'Tartışma bitmiştir.':chance>.75?'Güçlü bir aday, ama dosya kapanmadı.':'Yani henüz kimse kimseye hava atmasın.'))),
      h('div',{},canvas,count,note)),
      h('div',{className:'lab-tiles'},tile(whole(m.N),'skor'),tile(m.P,'oyuncu'),tile(m.G,'oyun'),tile(m.D,'gün'),tile(whole(m.contests.filter(c=>c.n>1).length),'gerçek karşılaşma'),tile(pct(m.N/(m.P*m.G*m.D)),'doluluk'),tile(whole(skill.total),'MCMC örneği'),tile(whole(k.took)+' ms','hesap süresi')))
  },take:rawTop.p===first?name(first)+' hem ham birincilikte hem de adil hesapta önde.':'Ham tabloda '+name(rawTop.p)+' önde ('+rawTop.raw+' birincilik), ama katılım ve şans ayıklanınca en güçlü aday '+name(first)+'.'})
  const gap=k.gap, gMax=Math.max(.6,...gap.mean.flat().map(x=>Math.abs(x||0))), dead=gap.wins.at(-1), crush=gap.wins[0], versus=w=>(m.games[w.c.g].id>1&&m.games[w.c.g].id<100?score(w.a).replace(/ .*/,''):score(w.a))+' – '+score(w.b)
  add('margin',{wide:true,sub:'Satırdaki, sütundakinden ortalama kaç standart puan ileride? Küçük sayı düello adedi.',need:[gap.wins.length,1,'kazanılmış düello'],draw:()=>{
    const head=t=>{const e=h('h5',{},t);e.style.margin='14px 0 2px';e.style.fontSize='13px';return e}, line=w=>[h('span',{},name(w.a.p)+' > '+name(w.b.p),h('small',{},game(w.c.g)+' • '+date(w.c.d))),versus(w),num(w.d)], cols=['Kim kimi geçti?','Skor','Fark']
    return h('div',{},heat('Oyuncu',who.map(p=>p.name),who.map(p=>p.name),(i,j)=>i===j||gap.mean[i][j]===null?null:{text:sign(gap.mean[i][j]),small:gap.n[i][j],color:two(gap.mean[i][j],gMax),tip:[name(i)+' ve '+name(j),'Ortalama fark: '+sign(gap.mean[i][j]),'Geçme oranı: '+pct(duel.win[i][j]/duel.n[i][j]),gap.n[i][j]+' düello']}),
      head('En ezici galibiyetler'),table(cols,gap.wins.slice(0,4).map(line)),head('En kıl payı galibiyetler'),table(cols,gap.wins.slice(-4).reverse().map(line)),
      head('Her oyunun kendi ölçüsü'),table(['Oyun','1 puan','Kıl payı (altı)','Ezici (üstü)'],m.games.map((g,i)=>{const u=m.scale[i], n=v=>num(v,v>=20?0:1);return [g.name,n(u)+(g.id<100?[' deneme',' deneme',' m',' m',' puan',' blok'][g.id]:''),n(u*.25),n(u*1.5)]})))
  },rows:[['Oyuncu','Ort. fark','Kazanınca','Kaybedince','Ezici','Kıl payı','Kazandığı'],[...gap.players].sort((a,b)=>b.net-a.net).map(x=>[name(x.p),sign(x.net),x.won?sign(x.up):'·',x.lost?sign(-x.down):'·',x.crush,x.hair,x.won])],take:crush?'En ezici galibiyet: '+name(crush.a.p)+', '+game(crush.c.g)+' ('+versus(crush)+'). En kıl payı: '+name(dead.a.p)+', '+game(dead.c.g)+' ('+versus(dead)+').':''})
  const methods=[['Ham birincilik',fair.rows.map(r=>r.raw)],['Oynadığında kazanma',fair.rows.map(r=>r.rate)],['Adil kazanma oranı',fair.rows.map(r=>r.fair)],['Şans üstü fazla (z)',fair.rows.map(r=>r.score)],['Borda sayımı',S.borda(m)],['Copeland',S.copeland(duel)],['Kemeny',(()=>{const o=S.kemeny(duel);return P.map(p=>-o.indexOf(p))})()],['Bradley ve Terry',bt.power],['Ortalama fark',k.gap.players.map(x=>x.net)],['PageRank',k.rank],['Elo',elo.now],['Bayesçi beceri',skill.players.map(p=>p.mean)],['Paralel evren',world.map(x=>x.first+x.mean*1e-6)]]
  const orders=methods.map(([,v])=>S.order(v)), avg=P.map(p=>mean(orders.map(o=>o[p]))), W=S.agreement(orders), kings=P.map(p=>orders.filter(o=>o[p]===Math.min(...o)).length), condorcet=P.find(i=>P.every(j=>i===j||duel.n[i][j]&&duel.win[i][j]>duel.n[i][j]/2)), top=avg.indexOf(Math.min(...avg))
  add('methods',{wide:true,sub:'On üç yöntem, tek soru: birinci kim?',draw:()=>heat('Yöntem',who.map(p=>p.name),[...methods.map(x=>x[0]),'Ortalama sıra'],(i,j)=>{
    const v=i<methods.length?orders[i][j]:avg[j]
    return {text:num(v,Number.isInteger(v)?0:1),color:one(m.P>1?1-(v-1)/(m.P-1):1),tip:[name(j),(i<methods.length?methods[i][0]:'Ortalama')+': '+num(v,1)+'. sıra']}
  }),take:name(top)+' ortalamada önde, '+kings[top]+' yöntemde birinci. Kendall W = '+num(W)+(W>.8?': yöntemler büyük ölçüde uzlaşıyor.':W>.5?': kısmi uzlaşma var.':': yöntemler birbirine girmiş durumda.')+' '+(condorcet===undefined?'Condorcet birincisi yok.':'Condorcet birincisi: '+name(condorcet)+'.')})

  // II
  part('II','Adalet')
  const rawOrder=S.order(fair.rows.map(r=>r.raw)), fairOrder=S.order(fair.rows.map(r=>r.fair)), most=[...fair.rows].sort((a,b)=>b.score-a.score)[0]
  add('fair',{wide:true,sub:'Çok oynamak, iyi oynamak değildir.',draw:w=>{
    const wideEnough=w>640, W=wideEnough?300:w, H=m.P*34+34, y=r=>30+(r-1)*34, g=s('svg',{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Ham sıradan adil sıraya'})
    g.append(label(W*.36,12,'Ham sıra',{'text-anchor':'end'}),label(W*.64,12,'Adil sıra'))
    P.forEach(p=>g.append(tip(s('g',{},s('line',{x1:W*.38,x2:W*.62,y1:y(rawOrder[p]),y2:y(fairOrder[p]),stroke:hue(at(p)),'stroke-width':2.5}),mark(at(p),W*.38,y(rawOrder[p]),5.5),mark(at(p),W*.62,y(fairOrder[p]),5.5),
      label(W*.34,y(rawOrder[p])+4+(P.filter(q=>q<p&&rawOrder[q]===rawOrder[p]).length)*13,cut(name(p),12),{'text-anchor':'end',fill:ink}),label(W*.66,y(fairOrder[p])+4+(P.filter(q=>q<p&&fairOrder[q]===fairOrder[p]).length)*13,cut(name(p),12),{fill:ink})),name(p),'Ham sıra: '+num(rawOrder[p],0),'Adil sıra: '+num(fairOrder[p],0))))
    const t=table(['Oyuncu','Ham','Gerçek','Beklenen','Fazla','z','Karşılaşma','Rakipsiz'],[...fair.rows].sort((a,b)=>b.score-a.score).map(r=>[name(r.p),r.raw,num(r.win,1),num(r.expected,1),sign(r.extra,1),sign(r.score,1),r.n,r.alone]))
    const both=h('div',{},g,t)
    if(wideEnough){both.style.display='grid';both.style.gridTemplateColumns='300px minmax(0,1fr)';both.style.alignItems='center'}
    return both
  },take:name(most.p)+' şansın üstüne en çok çıkan oyuncu: '+num(most.win,1)+' birincilik aldı, eşit bir dünyada '+num(most.expected,1)+' beklenirdi.'+(fair.rows.some(r=>r.alone)?' Toplam '+sum(fair.rows.map(r=>r.alone))+' birincilik rakipsiz kazanıldı.':'')})
  const rateTop=Math.min(1,Math.max(...fair.rows.map(r=>r.high))+.08), rates=[...fair.rows].sort((a,b)=>b.fair-a.fair)
  add('rate',{sub:'Oynadığında birinci olma olasılığı',draw:w=>hills(w,rates.map(r=>({at:at(r.p),name:name(r.p),curve:fair.at.map((x,i)=>[x,r.curve[i]]).filter(q=>q[0]<=rateTop),low:r.low,high:r.high,mid:r.fair,text:pct(r.fair),tip:['Beklenen oran: '+pct(r.fair,1),'%95 aralık: '+pct(r.low)+' ile '+pct(r.high),'Ham oran: '+pct(r.rate,1)+' ('+r.n+' karşılaşma)','Saf şans: '+pct(r.chance)]})),{x:[0,rateTop],xf:x=>pct(x),at:[mean(fair.rows.map(r=>r.chance))],name:info.rate.t}),
    rows:[['Oyuncu','Oran','Alt','Üst','Ham','Şans'],rates.map(r=>[name(r.p),pct(r.fair,1),pct(r.low,1),pct(r.high,1),pct(r.rate,1),pct(r.chance,1)])],take:rates[0].low>rates[1].high?name(rates[0].p)+' oranda açık ara önde, aralıklar örtüşmüyor.':name(rates[0].p)+' önde görünüyor ama aralıklar örtüşüyor, kesin konuşmak için erken.'})
  const most1=Math.max(...fair.rows.map(r=>r.raw))||1, most2=Math.max(...fair.rows.map(r=>r.fair)), mixOf=(p,l)=>(1-l)*fair.rows[p].raw/most1+l*fair.rows[p].fair/most2, lead=l=>P.reduce((b,p)=>mixOf(p,l)>mixOf(b,l)+1e-9?p:b), flips=range(100).filter(i=>lead(i/100)!==lead((i+1)/100))
  add('slider',{sub:'Kaydırıcıyı oynat, adaletini seç.',draw:w=>{
    const c=plot(w,210,{x:[0,1],y:[0,1],xt:[],yt:[0,.5,1],yf:x=>num(x,1),l:30,b:10,name:info.slider.t}), line=s('line',{y1:c.t,y2:c.H-c.b,stroke:'#f2c14e','stroke-width':2}), list=h('ol',{className:'lab-order'}), marks=P.map(p=>mark(at(p),0,0,5.5))
    P.forEach(p=>c.g.append(s('line',{x1:c.X(0),x2:c.X(1),y1:c.Y(mixOf(p,0)),y2:c.Y(mixOf(p,1)),stroke:hue(at(p)),'stroke-width':2})))
    c.g.append(line,...marks)
    const set=()=>{line.setAttribute('x1',c.X(lambda));line.setAttribute('x2',c.X(lambda));P.forEach(p=>marks[p].setAttribute('transform',`translate(${c.X(lambda)} ${c.Y(mixOf(p,lambda))})`));list.replaceChildren(...[...P].sort((a,b)=>mixOf(b,lambda)-mixOf(a,lambda)).map((p,i)=>h('li',{},swatch(at(p)),(i+1)+'. '+name(p)+' '+num(mixOf(p,lambda)))))}
    const input=h('input',{type:'range',min:0,max:100,value:lambda*100,'aria-label':'Adalet ağırlığı'})
    input.oninput=()=>{lambda=input.value/100;set()}
    set()
    return h('div',{},legend(who),c.g,input,h('div',{className:'lab-ends'},h('span',{},'Sayı: çok kazanan'),h('span',{},'Oran: oynadığında kazanan')),list)
  },rows:[['Oyuncu','λ = 0','λ = 0,5','λ = 1'],P.map(p=>[name(p),...[0,.5,1].map(l=>num(mixOf(p,l)))])],take:flips.length?'Liderlik '+flips.map(i=>'λ = '+num((i+1)/100)).join(' ve ')+' civarında el değiştiriyor: '+[lead(0),...flips.map(i=>lead((i+1)/100))].map(name).join(' → ')+'.':name(lead(0))+' kaydırıcının her yerinde önde. Bahane yok.'})
  const share=P.map(p=>fair.rows[p].played/(m.G*m.D)), eMax=Math.max(.3,...skill.players.flatMap(p=>[-p.q[0],p.q[4]]))*1.1
  add('plane',{wide:true,sub:'Yukarı: beceri. Sağa: katılım.',draw:w=>dots(w,P.map(p=>({at:at(p),name:name(p),x:share[p],y:skill.players[p].mean,low:skill.players[p].q[0],high:skill.players[p].q[4],tip:['Katılım: '+pct(share[p]),'Beceri: '+sign(skill.players[p].mean),'%94 aralık: '+sign(skill.players[p].q[0])+' ile '+sign(skill.players[p].q[4])]})),{x:[0,1],y:[-eMax,eMax],xf:x=>pct(x),yf:axis,xl:'Katılım',yl:'Beceri (standart puan)',name:info.plane.t,under:c=>c.g.append(guide(c.g,c.X(mean(share)),c.t,c.X(mean(share)),c.H-c.b),guide(c.g,c.l,c.Y(0),w-c.r,c.Y(0)))}),
    rows:[['Oyuncu','Katılım','Beceri','Alt','Üst'],P.map(p=>[name(p),pct(share[p]),sign(skill.players[p].mean),sign(skill.players[p].q[0]),sign(skill.players[p].q[4])])],take:(()=>{const hidden=P.filter(p=>share[p]<mean(share)&&skill.players[p].mean>0).sort((a,b)=>skill.players[b].mean-skill.players[a].mean)[0];return hidden===undefined?'Az oynayıp ortalamanın üstünde kalan gizli bir yetenek şu an yok.':name(hidden)+' ortalamadan az oynuyor ama beklenen becerisi grubun üstünde. Ham tablo ona haksızlık ediyor olabilir.'})()})
  const wMax=Math.max(1,...world.map(x=>x.draws.at(-1)),...fair.rows.map(r=>r.total))*1.05, worlds=[...world].sort((a,b)=>b.first-a.first||b.mean-a.mean)
  add('universe',{wide:true,sub:'Boş hücreler modelden çekildi, '+whole(skill.draws.n)+' evren oynatıldı. Dik beyaz işaret gerçek dünya.',draw:w=>hills(w,worlds.map(x=>({at:at(x.p),name:name(x.p),curve:smooth(x.draws,[0,wMax],110,1.3),low:x.low,high:x.high,mid:x.mean,real:fair.rows[x.p].total,text:pct(x.first),tip:['Evrenlerdeki ortalama: '+num(x.mean,1)+' birincilik','%90 aralık: '+num(x.low,1)+' ile '+num(x.high,1),'Gerçek dünya: '+num(fair.rows[x.p].total,1),'Toplamda birinci bitirdiği evrenler: '+pct(x.first)]})),{x:[0,wMax],xf:x=>num(x,0),xl:'Birincilik. Sağda: şampiyonluk',name:info.universe.t}),
    rows:[['Oyuncu','Gerçek','Evren ort.','Alt','Üst','Şampiyonluk'],worlds.map(x=>[name(x.p),num(fair.rows[x.p].total,1),num(x.mean,1),num(x.low,1),num(x.high,1),pct(x.first,1)])],take:(()=>{const x=worlds[0], up=[...world].sort((a,b)=>(b.mean-fair.rows[b.p].total)-(a.mean-fair.rows[a.p].total))[0], g=up.mean-fair.rows[up.p].total;return 'Herkes her şeyi oynasaydı evrenlerin '+pct(x.first)+' kadarında şampiyon '+name(x.p)+' olurdu.'+(g>.5?' Oynamadığı için en çok kaybeden '+name(up.p)+': yaklaşık '+num(g,0)+' birincilik.':'')})()})
  const pickers=S.cherry(m,skill), cMax=Math.max(.1,...pickers.map(x=>Math.abs(x.gain)))
  add('cherry',{sub:'Oyun seçimi ortalamayı ne kadar şişiriyor?',draw:w=>sides(w,[...pickers].sort((a,b)=>b.gain-a.gain).map(x=>({at:at(x.p),name:name(x.p),v:x.gain,tip:['Katsayı: '+sign(x.gain,3),'Oynadığı oyun çeşidi: '+x.games+' / '+m.G]})),{max:cMax,tf:x=>sign(x),name:info.cherry.t}),
    rows:[['Oyuncu','Katsayı','Oyun çeşidi'],pickers.map(x=>[name(x.p),sign(x.gain,3),x.games+'/'+m.G])],take:(()=>{const x=[...pickers].sort((a,b)=>b.gain-a.gain)[0];return x.gain>.1?name(x.p)+' iyi olduğu oyunlara yöneliyor. Kiraz mevsimi.':'Kimse bariz şekilde kolay oyunlara kaçmıyor. Centilmen bir grup.'})()})
  add('patience',{sub:'İlk iki oyuncuyu ayırmak için gereken ortak oyun',draw:()=>{
    const x=S.patience(skill), n=duel.n[x.a][x.b], bar=h('div');bar.style.width=Math.min(100,100*n/x.need)+'%'
    const meter=h('div',{className:'lab-meter'},bar);meter.style.width='100%'
    return h('div',{},h('div',{className:'lab-big'},x.need>99999?'∞':whole(x.need)),h('p',{},name(x.a)+' ile '+name(x.b)+' arasında. Şu ana kadar '+whole(n)+' ortak oyun var.'),h('div',{className:'lab-note'},meter))
  },take:(()=>{const x=S.patience(skill), left=x.need-duel.n[x.a][x.b], pace=duel.n[x.a][x.b]/m.D;return left<=0?'Yeterince oynadınız. Sonuç neyse odur.':pace&&left/pace<3650?'Bu tempoyla yaklaşık '+whole(left/pace)+' gün sonra karar verilebilir.':'Bu ikili pratikte denk. Ömür yetmeyebilir.'})()})

  // III
  part('III','Beceri')
  const bySkill=[...skill.players].sort((a,b)=>b.mean-a.mean), sx=[Math.min(-.2,...skill.players.map(p=>S.quantile(p.sorted,.003))),Math.max(.2,...skill.players.map(p=>S.quantile(p.sorted,.997)))]
  add('skill',{wide:true,sub:'Hiyerarşik Bayes modeli. Skor farkları hesapta, zorluk, uzmanlık ve şans ayıklandı.',draw:w=>hills(w,bySkill.map(p=>({at:at(p.p),name:name(p.p),curve:smooth(p.sorted,sx,120),low:p.q[0],high:p.q[4],inner:[p.q[1],p.q[3]],mid:p.mean,text:sign(p.mean),tip:['Ortalama: '+sign(p.mean),'%50 aralık: '+sign(p.q[1])+' ile '+sign(p.q[3]),'%94 aralık: '+sign(p.q[0])+' ile '+sign(p.q[4]),'En iyi olma: '+pct(p.best)]})),{x:sx,xf:axis,xl:'Standart puan. 0 = grup ortalaması',at:[0],name:info.skill.t}),
    rows:[['Oyuncu','Ortalama','Std. sapma','%3','%97','En iyi'],bySkill.map(p=>[name(p.p),sign(p.mean),num(p.sd),sign(p.q[0]),sign(p.q[4]),pct(p.best,1)])],take:name(first)+', '+name(second)+' karşısında '+pct(gapP)+' olasılıkla daha iyi.'})
  add('places',{sub:'Her oyuncunun her sıradaki olasılığı',draw:()=>heat('Oyuncu',[...P.map(i=>(i+1)+'.'),'SUCRA'],bySkill.map(p=>name(p.p)),(i,j)=>{const p=bySkill[i], v=j<m.P?p.places[j]:p.sucra;return {text:pct(v),color:one(v),tip:[name(p.p),j<m.P?(j+1)+'. olma: '+pct(v,1):'Rakiplerin ortalama '+pct(v)+' kadarının üstünde']}}),take:'Sırası en belli oyuncu: '+(()=>{const x=[...skill.players].sort((a,b)=>Math.max(...b.places)-Math.max(...a.places))[0], i=x.places.indexOf(Math.max(...x.places));return name(x.p)+', '+pct(x.places[i])+' olasılıkla '+(i+1)+'. sırada.'})()})
  const parts4=[['Oyuncunun genel becerisi','player','#3987e5'],['Oyuna özel uzmanlık','special','#199e70'],['Günün zorluğu','day','#c98500'],['Şans','luck','#d55181']]
  add('shares',{sub:'Skorlardaki farkın kaynağı',draw:()=>h('div',{},h('div',{className:'lab-seg',role:'img','aria-label':parts4.map(([t,q])=>t+' '+pct(skill.shares[q].mean)).join(', ')},parts4.map(([t,q,c])=>{const v=skill.shares[q], d=h('div',{},v.mean>.11?pct(v.mean):'');d.style.width=100*v.mean+'%';d.style.background=c;d.style.color=over(c);if(v.mean<=.11)d.style.padding=0;return tip(d,t,'Pay: '+pct(v.mean,1),'%90 aralık: '+pct(v.low)+' ile '+pct(v.high))})),
    (()=>{const l=h('div',{className:'lab-legend'},parts4.map(([t,,c])=>{const b=s('svg',{width:12,height:12},s('rect',{width:12,height:12,rx:3,fill:c}));return h('span',{},b,t)}));l.style.marginTop='10px';return l})()),
    rows:[['Kaynak','Pay','Alt','Üst'],parts4.map(([t,q])=>[t,pct(skill.shares[q].mean,1),pct(skill.shares[q].low,1),pct(skill.shares[q].high,1)])],take:'Tek bir sonucun '+pct(skill.shares.luck.mean)+' kadarı şans. '+(m.N<150?'Bu kadar az skorda paylar daha çok oynar, aralıklara da bak.':skill.shares.luck.mean>.5?'Bir günlük birincilik, karakter analizi yapmaya yetmez.':'Bu grupta sonuçlar şaşırtıcı derecede hak edilmiş.')})
  add('gap',{wide:true,sub:'İsimler '+whole(k.shuffle.draws.length)+' kez karıştırıldı',need:[k.shuffle.n,5,'karşılaşma'],draw:w=>{
    const x=k.shuffle, top=Math.max(x.seen,...x.draws)*1.08||1, n=30, bins=Array(n).fill(0)
    for(const v of x.draws)bins[Math.min(n-1,Math.floor(v/top*n))]++
    const c=plot(w,220,{x:[0,top],y:[0,Math.max(...bins)],xf:v=>num(v,top<10?1:0),yt:[],l:8,xl:'Ayrışma ölçüsü',name:info.gap.t}), bw=(w-c.l-c.r)/n
    bins.forEach((v,i)=>{if(v)c.g.append(tip(s('rect',{x:c.l+i*bw+1,y:c.Y(v),width:Math.max(1,bw-2),height:c.H-c.b-c.Y(v),rx:2,fill:(i+.5)/n*top>=x.seen?'#e8703a':'#4a6a96'}),num(i/n*top,1)+' ile '+num((i+1)/n*top,1)+' arası',v+' karıştırma'))})
    const px=c.X(x.seen);c.g.append(s('line',{x1:px,x2:px,y1:c.t,y2:c.H-c.b,stroke:ink,'stroke-width':2.5}),label(px+(px>w*.6?-6:6),c.t+10,'gerçek: '+num(x.seen,1),{fill:ink,'font-weight':700,'text-anchor':px>w*.6?'end':'start'}))
    return c.g
  },rows:[['Ölçü','Değer'],[['Gerçek ayrışma',num(k.shuffle.seen,2)],['Şansla ortalama',num(mean(k.shuffle.draws),2)],['p',pval(k.shuffle.p)],['Karşılaşma',k.shuffle.n]]],take:'p '+(k.shuffle.p<.001?'':'= ')+pval(k.shuffle.p).replace('<','< ')+'. '+(k.shuffle.p<.01?'Aranızda gerçek bir fark var, şans bunu tek başına açıklayamıyor.':k.shuffle.p<.05?'Fark var gibi, ama şans da masadan kalkmış değil.':k.shuffle.p<.15?'Bir şeyler kıpırdıyor, ama kanıt sayılmaz. Biraz daha oynayın.':'Şu ana kadarki farklar şansla rahatça açıklanabiliyor.')})
  const eff=Math.max(.3,...skill.effect.flat().map(c=>Math.abs(c.mean)))
  add('special',{wide:true,sub:'Beklenen seviye, standart puan. Küçük sayı oynanan gün.',draw:()=>heat('Oyun',who.map(p=>p.name),m.games.map(g=>g.name),(g,p)=>{const c=skill.effect[p][g];return c.n?{text:sign(c.mean),small:c.n+' gün',color:two(c.mean,eff),tip:[name(p)+' • '+game(g),'Beklenen seviye: '+sign(c.mean),'Belirsizlik: ±'+num(c.sd),c.n+' kez oynadı']}:{text:'·',tip:[name(p)+' • '+game(g),'Hiç oynamadı']}}),
    take:(()=>{const all=P.flatMap(p=>range(m.G).map(g=>({p,g,...skill.effect[p][g]}))).filter(c=>c.n).sort((a,b)=>b.mean-a.mean), a=all[0], z=all.at(-1);return 'En parlak uzmanlık: '+name(a.p)+' • '+game(a.g)+'. En acı ilişki: '+name(z.p)+' • '+game(z.g)+'.'})()})
  add('chains',{wide:true,sub:'Dört zincir, dört ayrı başlangıç, tek varış.',draw:w=>{const cols=w<480?1:Math.min(m.P,w<800?2:4), out=h('div',{className:'lab-multi'},P.map(p=>{
    const W=(w-12*(cols-1))/cols, H=84, all=skill.players[p].sorted, lo=S.quantile(all,.001), hi=S.quantile(all,.999), n=skill.keep, step=Math.ceil(n/170), g=s('svg',{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':name(p)+' izi'})
    skill.traces[p].forEach((t,i)=>g.append(s('path',{d:path(t.filter((_,j)=>j%step===0).map((v,j)=>[j*step/n*W,H-4-(clamp(v,lo,hi)-lo)/(hi-lo||1)*(H-8)])),fill:'none',stroke:['#6aabf1','#2f7bd6','#b6d5f8','#4a93ea'][i],'stroke-width':1,'stroke-opacity':.8})))
    return h('div',{},h('h5',{},swatch(at(p)),name(p)),g,h('p',{className:'lab-note'},'R̂ '+num(skill.players[p].rhat,3)+' • ESS '+whole(skill.players[p].ess)))
  }));out.style.gridTemplateColumns=`repeat(${cols},minmax(0,1fr))`;return out},take:Math.max(...skill.players.map(p=>p.rhat))<1.05?'Zincirler buluştu (en kötü R̂ '+num(Math.max(...skill.players.map(p=>p.rhat)),3)+'). Hesaba güvenilir.':'Zincirler tam karışmadı, sonuçları temkinli oku.'})

  // IV
  part('IV','İkili ilişkiler')
  const clash=P.flatMap(i=>P.filter(j=>j>i).map(j=>({i,j,p:bt.table[i][j]}))).sort((a,b)=>Math.abs(b.p-.5)-Math.abs(a.p-.5))
  add('versus',{wide:true,sub:'Satırdaki, sütundakini hangi olasılıkla geçer? Küçük sayı düello adedi.',draw:()=>heat('Oyuncu',[...who.map(p=>p.name),'Güç'],who.map(p=>p.name),(i,j)=>j===m.P?{text:sign(bt.power[i]*173.7,0),small:'±'+num(bt.error[i]*173.7,0),color:'#1c3a63'}:i===j?null:{text:pct(bt.table[i][j]),small:duel.n[i][j],color:two(bt.table[i][j]-.5,.3),tip:[name(i)+' ve '+name(j),'Geçme olasılığı: '+pct(bt.table[i][j],1),'Gerçek skor: '+num(duel.win[i][j],1)+' / '+duel.n[i][j]]}),take:clash.length?'En dengesiz eşleşme '+name(clash[0].p>.5?clash[0].i:clash[0].j)+' lehine: '+pct(Math.max(clash[0].p,1-clash[0].p))+'. En dengeli: '+name(clash.at(-1).i)+' ve '+name(clash.at(-1).j)+'.':''})
  add('network',{sub:'Ok kaybedenden kazanana. Daire PageRank.',draw:w=>{
    const W=Math.min(w,440), H=Math.min(330,W*.86), cx=W/2, cy=H/2, R=Math.min(W,H)/2-46, pos=P.map(i=>m.P===2?[cx+(i?1:-1)*R*.8,cy]:[cx+R*1.12*Math.cos(-Math.PI/2+2*Math.PI*i/m.P),cy+R*Math.sin(-Math.PI/2+2*Math.PI*i/m.P)]), r=p=>9+36*Math.sqrt(k.rank[p]/m.P*1.4), g=s('svg',{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':info.network.t})
    g.style.margin='auto'
    for(const i of P)for(const j of P){
      const n=duel.n[i][j], q=n?duel.win[i][j]/n:.5
      if(i===j||q<=.52)continue
      const [ax,ay]=pos[j], [bx,by]=pos[i], d=Math.hypot(bx-ax,by-ay)||1, ux=(bx-ax)/d, uy=(by-ay)/d, t=1.5+14*(q-.5), e=[bx-ux*(r(i)+5),by-uy*(r(i)+5)], b=[ax+ux*(r(j)+2),ay+uy*(r(j)+2)], z=6+t
      g.append(tip(s('g',{},s('line',{x1:b[0],y1:b[1],x2:e[0]-ux*z,y2:e[1]-uy*z,stroke:'transparent','stroke-width':22}),s('line',{x1:b[0],y1:b[1],x2:e[0]-ux*z,y2:e[1]-uy*z,stroke:hue(at(i)),'stroke-width':t,'stroke-opacity':.75}),s('path',{d:`M${e[0]} ${e[1]}L${e[0]-ux*z*1.5-uy*z*.8} ${e[1]-uy*z*1.5+ux*z*.8}L${e[0]-ux*z*1.5+uy*z*.8} ${e[1]-uy*z*1.5-ux*z*.8}Z`,fill:hue(at(i))})),name(i)+' > '+name(j),num(duel.win[i][j],1)+' / '+n+' düello',pct(q)))
    }
    P.forEach(p=>{const [x,y]=pos[p], up=y<cy-4;g.append(tip(s('g',{},s('circle',{cx:x,cy:y,r:r(p),fill:hue(at(p)),stroke:card,'stroke-width':2}),label(x,y+4,pct(k.rank[p]),{fill:over(hue(at(p))),'text-anchor':'middle','font-weight':700}),label(x,up?y-r(p)-7:y+r(p)+16,cut(name(p),14),{fill:ink,'text-anchor':'middle','font-weight':700,'font-size':12.5})),name(p),'PageRank: '+pct(k.rank[p],1)))})
    return g
  },rows:[['Oyuncu','PageRank','Kazandığı düello','Toplam'],P.map(p=>[name(p),pct(k.rank[p],1),num(sum(duel.win[p]),1),sum(duel.n[p])])],take:(()=>{for(const a of P)for(const b of P)for(const c of P)if(a<b&&a<c&&b!==c&&duel.win[a][b]>duel.win[b][a]&&duel.win[b][c]>duel.win[c][b]&&duel.win[c][a]>duel.win[a][c])return 'Taş kağıt makas bulundu: '+[a,b,c,a].map(name).join(' > ')+'.';return 'Döngü yok: üstünlük sıralaması kendi içinde tutarlı.'})()})
  const near=S.together(m), pairs=P.flatMap(i=>P.filter(j=>j>i&&near[i][j].n>=5).map(j=>({i,j,...near[i][j]}))).sort((a,b)=>b.r-a.r), common=Math.max(0,...P.flatMap(i=>P.map(j=>i===j?0:near[i][j].n)))
  add('together',{sub:'Aynı oyunun aynı gününde birlikte hareket. Küçük sayı ortak oyun adedi.',need:[common,5,'ortak oyun'],draw:()=>heat('Oyuncu',who.map(p=>p.name),who.map(p=>p.name),(i,j)=>i===j?null:near[i][j].n<5?{text:'·',small:near[i][j].n}:{text:sign(near[i][j].r),small:near[i][j].n,color:two(near[i][j].r,.6),tip:[name(i)+' ve '+name(j),'ρ = '+sign(near[i][j].r),'%95 aralık: '+sign(near[i][j].low)+' ile '+sign(near[i][j].high),near[i][j].n+' ortak oyun']}),take:pairs.length?'En çok aynı kaderi paylaşan ikili: '+name(pairs[0].i)+' ve '+name(pairs[0].j)+' (ρ = '+sign(pairs[0].r)+(S.holm(pairs.map(x=>x.p))[0]&&pairs[0].r>0?', şansla açıklanamaz).':', şans da olabilir).'):''})

  // V
  part('V','Zaman')
  const eloOf=P.map(p=>({at:at(p),name:name(p),v:[1500,...elo.path.map(r=>r[p])]})), eloAll=eloOf.flatMap(q=>q.v)
  add('elo',{wide:true,sub:'Her gün sonunda güncellenen reyting',need:[m.D,2,'gün'],draw:w=>h('div',{},legend(who),lines(w,['Başlangıç',...days],eloOf,{y:[Math.min(1460,...eloAll)-8,Math.max(1540,...eloAll)+8],l:44,tf:v=>num(v,0),name:info.elo.t})),rows:[['Oyuncu','Şimdi','En yüksek','En düşük'],[...P].sort((a,b)=>elo.now[b]-elo.now[a]).map(p=>[name(p),num(elo.now[p],0),num(Math.max(...eloOf[p].v),0),num(Math.min(...eloOf[p].v),0)])],take:(()=>{const o=[...P].sort((a,b)=>elo.now[b]-elo.now[a]), g=elo.now[o[0]]-elo.now[o[1]];return name(o[0])+' '+num(elo.now[o[0]],0)+' puanla zirvede. '+name(o[1])+' karşısında yarınki beklentisi '+pct(1/(1+10**(-g/400)))+'.'})()})
  add('belief',{wide:true,sub:'Gün gün: en iyi kim, ne kadar eminiz?',need:[m.D,2,'gün'],draw:w=>h('div',{},legend(who),lines(w,days,P.map(p=>({at:at(p),name:name(p),v:k.belief.map(b=>b[p])})),{y:[0,1],yt:[0,.25,.5,.75,1],yf:x=>pct(x),l:44,tf:v=>pct(v,1),name:info.belief.t})),rows:[['Oyuncu','İlk gün','Ortası','Son gün'],P.map(p=>[name(p),pct(k.belief[0][p],1),pct(k.belief[m.D>>1][p],1),pct(k.belief.at(-1)[p],1)])],take:(()=>{const b=k.belief.map(x=>x.indexOf(Math.max(...x))), n=b.filter((x,i)=>i&&x!==b[i-1]).length;return 'Favori '+(n?n+' kez değişti':'hiç değişmedi')+'. Şu an '+name(b.at(-1))+' '+pct(Math.min(.999,Math.max(...k.belief.at(-1))))+' ile önde.'})()})
  add('form',{wide:true,sub:'Nokta günün performansı, çizgi gerçek form, gölge belirsizlik',need:[m.D,5,'gün'],draw:w=>{
    const n=Math.min(m.P,w<560?1:2), W=(w-12*(n-1))/n, lim=Math.max(.8,...k.daily.flat().filter(Boolean).map(o=>Math.min(1.8,Math.abs(o.v)))), g=h('div',{className:'lab-multi'})
    g.style.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`
    P.forEach(p=>{
      const f=k.form[p].path, c=plot(W,150,{x:[0,m.D-1],y:[-lim,lim],xt:ticks(0,m.D-1,3).filter(Number.isInteger),xf:i=>days[i],yt:[-1,0,1].filter(v=>Math.abs(v)<=lim),yf:v=>sign(v,0),l:26,name:name(p)+' formu'})
      c.g.append(s('path',{d:path([...f.map((q,i)=>[c.X(i),c.Y(clamp(q.high,-lim,lim))]),...f.map((q,i)=>[c.X(i),c.Y(clamp(q.low,-lim,lim))]).reverse()])+'Z',fill:hue(at(p)),'fill-opacity':.16}))
      k.daily[p].forEach((o,d)=>o&&c.g.append(tip(s('circle',{cx:c.X(d),cy:c.Y(clamp(o.v,-lim,lim)),r:2.6,fill:hue(at(p)),'fill-opacity':.6}),date(d),name(p)+': '+sign(o.v),o.n+' oyun')))
      c.g.append(s('path',{d:path(f.map((q,i)=>[c.X(i),c.Y(q.v)])),fill:'none',stroke:hue(at(p)),'stroke-width':2.5,'stroke-linejoin':'round',pathLength:1,class:'draw'}))
      g.append(h('div',{},h('h5',{},swatch(at(p)),name(p)),c.g))
    })
    return g
  },rows:[['Oyuncu','Form şimdi','Alt','Üst','En iyi gün'],P.map(p=>{const f=k.form[p].path, b=f.reduce((x,q,i)=>q.v>f[x].v?i:x,0);return [name(p),sign(f.at(-1).v),sign(f.at(-1).low),sign(f.at(-1).high),date(b)]})],take:(()=>{const p=[...P].sort((a,b)=>k.form[b].path.at(-1).v-k.form[a].path.at(-1).v)[0], f=k.form[p].path.at(-1);return 'Şu an en formda olan '+name(p)+(f.low>0?', gölgesi bile sıfırın üstünde.':', ama belirsizlik gölgesi hâlâ sıfıra değiyor.')})()})
  add('calendar',{wide:true,sub:'Mavi iyi gün, turuncu kötü gün, boş oynanmamış',need:[m.D,2,'gün'],draw:w=>{
    const l=Math.min(104,w*.27), size=clamp((w-l)/m.D,13,34), W=Math.max(w-l,size*m.D), H=m.P*30+22, names=s('svg',{width:l,height:H,viewBox:`0 0 ${l} ${H}`}), g=s('svg',{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':info.calendar.t})
    P.forEach(p=>{names.append(mark(at(p),7,p*30+13,5,{stroke:'none'}),label(18,p*30+17,cut(name(p),w<420?9:11),{fill:ink,'font-weight':700,'font-size':12.5}))
      k.daily[p].forEach((o,d)=>g.append(tip(s('rect',{x:d*size+1,y:p*30,width:size-2,height:26,rx:3,fill:o?two(o.v,1.2):'#152a49'}),name(p)+' • '+date(d),...(o?['Performans: '+sign(o.v),o.n+' oyun, '+num(o.win,1)+' birincilik']:['Oynamadı']))))})
    for(let d=0;d<m.D;d+=Math.max(1,Math.ceil(44/size)))if(d*size+40<W||m.D<3)g.append(label(d*size+1,H-4,days[d]))
    const slide=h('div',{className:'lab-scroll'},g), out=h('div',{className:'lab-days'},names,slide);setTimeout(()=>slide.scrollLeft=1e6);return out
  },take:(()=>{const all=P.flatMap(p=>k.daily[p].map((o,d)=>o&&o.n>1&&{p,d,...o}).filter(Boolean)).sort((a,b)=>b.v-a.v);return all.length?'En parlak gün: '+name(all[0].p)+', '+date(all[0].d)+'. En karanlık gün: '+name(all.at(-1).p)+', '+date(all.at(-1).d)+'.':''})()})
  const moves=P.map(p=>{const t=S.trend(k.daily[p],m.days);return {t,r:S.streak(k.daily[p].map((o,d)=>o&&{...o,v:o.v-t.slope*m.days[d]}))}})
  add('trends',{sub:'Eğilim ve sıcak el testi',need:[m.D,8,'gün'],draw:()=>table(['Oyuncu','30 günde','p','Ardışıklık','p'],P.map(p=>[name(p),sign(moves[p].t.slope*30),pval(moves[p].t.p),moves[p].r.n<8?'az veri':sign(moves[p].r.r),moves[p].r.n<8?'':pval(moves[p].r.p)])),take:(()=>{const real=S.holm(moves.map(x=>x.t.p)), warm=S.holm(moves.map(x=>x.r.p)), up=P.filter(p=>real[p]), hot=P.filter(p=>warm[p]&&moves[p].r.r>0);return (up.length?up.map(p=>name(p)+(moves[p].t.slope>0?' gelişiyor':' geriliyor')).join(', ')+'.':'Kimsede kanıtlanmış bir gelişme veya gerileme yok.')+(hot.length?' Serisi gerçek görünen: '+hot.map(name).join(', ')+'.':' Sıcak el kanıtı da yok.')})()})
  const week=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'], dayNo=d=>(new Date(stamp+m.days[d]*86400000).getUTCDay()+6)%7, byDay=P.map(p=>week.map((_,j)=>{const x=k.daily[p].filter((o,d)=>o&&dayNo(d)===j);return {n:x.length,v:mean(x.map(o=>o.v))}}))
  add('weekday',{sub:'Güne göre ortalama performans',need:[m.D,14,'gün'],draw:()=>heat('Oyuncu',week,who.map(p=>p.name),(p,j)=>byDay[p][j].n?{text:sign(byDay[p][j].v,1),color:two(byDay[p][j].v,.6),tip:[name(p)+' • '+week[j],'Ortalama: '+sign(byDay[p][j].v),byDay[p][j].n+' gün']}:null),take:(()=>{const x=P.flatMap(p=>week.map((_,j)=>({p,j,...byDay[p][j]}))).filter(c=>c.n>1).sort((a,b)=>b.v-a.v);return x.length?'En uğurlu gün: '+name(x[0].p)+' için '+week[x[0].j]+'. En uğursuz: '+name(x.at(-1).p)+' için '+week[x.at(-1).j]+'.':''})()})

  // VI
  part('VI','Oyunların anatomisi')
  const bodies=[...k.anatomy].sort((a,b)=>b.skill-a.skill)
  add('games',{wide:true,sub:'Beceri payı: farkların ne kadarı oyuncudan geliyor?',draw:w=>{
    const l=w<420?w*.33:150, top=Math.max(.3,...bodies.map(x=>x.skill)), g=s('svg',{width:w,height:bodies.length*30+6,viewBox:`0 0 ${w} ${bodies.length*30+6}`,role:'img','aria-label':info.games.t})
    bodies.forEach((x,i)=>{const y=i*30+4, d=Math.max(3,x.skill/top*(w-l-56));g.append(tip(s('g',{},s('rect',{x:0,y:i*30,width:w,height:30,fill:'transparent'}),label(0,y+14,cut(game(x.g),w<420?12:18),{fill:ink,'font-weight':700,'font-size':12.5}),s('path',{d:`M${l} ${y}h${d-3}q3 0 3 3v12q0 3 -3 3h${3-d}Z`,fill:'#3987e5'}),label(l+d+7,y+14,pct(x.skill),{fill:ink,'font-weight':700,'font-size':12})),game(x.g),'Beceri payı: '+pct(x.skill,1),'%90 aralık: '+pct(x.low)+' ile '+pct(x.high),x.n+' skor, '+x.real+' karşılaşma','En iyisi: '+name(x.best)))})
    return h('div',{},g)
  },rows:[['Oyun','Beceri','Alt','Üst','Şans (puan)','Skor','Karşılaşma','Beraberlik','Katılım','Zorluk oynaması','En iyi'],bodies.map(x=>[game(x.g),pct(x.skill,1),pct(x.low),pct(x.high),num(x.luck),x.n,x.real,pct(x.tie),pct(x.crowd),num(x.moody),name(x.best)])],take:bodies.length>1?(bodies[0].low>bodies.at(-1).skill?'':'Aralıklar hâlâ geniş, sıralama değişebilir. ')+'Yeteneği en çok ölçen oyun '+game(bodies[0].g)+'. Zara en yakın olan '+game(bodies.at(-1).g)+'.':''})
  add('map',{sub:'PCA. Şekiller oyuncu, oklar oyun.',need:[m.P>2&&m.G>2?3:Math.min(2,m.P),3,'oyuncu ve oyun'],draw:w=>{
    const a=S.map2d(skill.effect), M=Math.max(1e-6,...a.flatMap(x=>x.player.map(Math.abs)))*1.35, G=Math.max(1e-6,...range(m.G).map(g=>Math.hypot(a[0].game[g],a[1].game[g]))), c=plot(w,310,{x:[-M,M],y:[-M,M],xt:[],yt:[],l:10,r:10,xl:'1. bileşen, farkın '+pct(a[0].part)+' kadarı',yl:'2. bileşen, '+pct(a[1].part),name:info.map.t}), used=P.map(p=>[c.X(a[0].player[p]),c.Y(a[1].player[p])])
    c.g.append(s('line',{x1:c.X(0),x2:c.X(0),y1:c.t,y2:c.H-c.b,stroke:rule}),s('line',{x1:c.l,x2:w-c.r,y1:c.Y(0),y2:c.Y(0),stroke:rule}))
    range(m.G).sort((p,q)=>Math.hypot(a[0].game[q],a[1].game[q])-Math.hypot(a[0].game[p],a[1].game[p])).forEach(g=>{
      const x=c.X(a[0].game[g]/G*M*.8), y=c.Y(a[1].game[g]/G*M*.8), free=used.length<8+m.P&&!used.some(u=>Math.abs(u[0]-x)<74&&Math.abs(u[1]-y)<13)
      if(free)used.push([x,y])
      c.g.append(tip(s('g',{},s('line',{x1:c.X(0),y1:c.Y(0),x2:x,y2:y,stroke:'transparent','stroke-width':14}),s('line',{x1:c.X(0),y1:c.Y(0),x2:x,y2:y,stroke:dim,'stroke-width':1.5,'stroke-opacity':.7}),s('circle',{cx:x,cy:y,r:3,fill:dim})),game(g),'Yön: '+num(a[0].game[g])+' ; '+num(a[1].game[g])),free&&label(clamp(x+(x<c.X(0)?-6:6),4,w-4),y+4,cut(game(g),13),{stroke:card,'stroke-width':3,'paint-order':'stroke','text-anchor':x<c.X(0)?(x<80?'start':'end'):(x>w-80?'end':'start')}))
    })
    P.forEach(p=>c.g.append(tip(s('g',{},s('circle',{cx:c.X(a[0].player[p]),cy:c.Y(a[1].player[p]),r:16,fill:'transparent'}),mark(at(p),c.X(a[0].player[p]),c.Y(a[1].player[p]),7)),name(p))))
    return h('div',{},legend(who),c.g)
  },take:(()=>{const v=skill.effect.map(r=>r.map(c=>c.mean)), x=P.flatMap(i=>P.filter(j=>j>i).map(j=>({i,j,d:Math.hypot(...v[i].map((q,g)=>q-v[j][g]))}))).sort((a,b)=>a.d-b.d);return x.length>1?'Profili en benzeyen ikili: '+name(x[0].i)+' ve '+name(x[0].j)+'. Birbirinden en farklı ikili: '+name(x.at(-1).i)+' ve '+name(x.at(-1).j)+'.':''})()})
  const words2=P.map(p=>{const x=m.list.filter(r=>r.p===p&&m.games[r.g].id<2), c=Array(7).fill(0);for(const r of x)c[r.v?r.v-1:6]++;return {p,n:x.length,c,H:S.surprise(c),mean:x.length?sum(c.map((v,i)=>v*(i+1)))/x.length:0}}).filter(x=>x.n)
  add('wordle',{sub:'TR ve EN birlikte. Son sütun X.',need:[Math.max(0,...words2.map(x=>x.n)),3,'Wordle'],draw:w=>{
    const top=Math.max(...words2.flatMap(x=>x.c.map(v=>v/x.n))), g=h('div',{className:'lab-multi'});g.style.gridTemplateColumns='repeat(2,minmax(0,1fr))'
    const W=(w-12)/2
    for(const x of words2){
      const c=s('svg',{width:W,height:104,viewBox:`0 0 ${W} 104`,role:'img','aria-label':name(x.p)+' dağılımı'}), b=W/7
      x.c.forEach((v,i)=>{const H=v/x.n/top*70;c.append(tip(s('g',{},s('rect',{x:i*b,y:0,width:b,height:104,fill:'transparent'}),v&&s('path',{d:`M${i*b+2} 84v${-Math.max(0,H-3)}q0 -3 3 -3h${Math.max(0,Math.min(20,b-4)-6)}q3 0 3 3v${Math.max(0,H-3)}Z`,fill:hue(at(x.p))}),label(i*b+2+Math.min(20,b-4)/2,99,i===6?'X':i+1,{'text-anchor':'middle'})),(i===6?'Bilinemeyen':(i+1)+' deneme'),name(x.p)+': '+v+' kez, '+pct(v/x.n)))})
      c.append(s('line',{x1:0,x2:W,y1:84.5,y2:84.5,stroke:rule}))
      g.append(h('div',{},h('h5',{},swatch(at(x.p)),name(x.p)),c,h('p',{className:'lab-note'},num(x.H)+' bit • ort. '+num(x.mean,1)+' • '+x.n+' oyun')))
    }
    return g
  },rows:[['Oyuncu',1,2,3,4,5,6,'X','Entropi'],words2.map(x=>[name(x.p),...x.c,num(x.H)+' bit'])],take:(()=>{const x=words2.filter(q=>q.n>2).sort((a,b)=>a.H-b.H);return x.length>1&&x.at(-1).H-x[0].H>.05?'En tahmin edilebilir: '+name(x[0].p)+' ('+num(x[0].H)+' bit). En sürprizli: '+name(x.at(-1).p)+' ('+num(x.at(-1).H)+' bit).':''})()})

  // VII
  part('VII','Şans ve risk')
  const lucky=[...k.luck].sort((a,b)=>b.luck-a.luck), lMax=Math.max(1,...lucky.map(x=>Math.max(Math.abs(x.luck),1.96*x.spread)))
  const odds=S.holm(lucky.map(x=>2*(1-S.phi(Math.abs(x.z))))), odd2=x=>odds[lucky.indexOf(x)]
  add('luck',{sub:'Alınan eksi hak edilen birincilik. İnce çizgi olağan şans.',draw:w=>sides(w,lucky.map(x=>({at:at(x.p),name:name(x.p),v:x.luck,range:1.96*x.spread,tip:['Aldığı: '+num(x.win,1),'Hak ettiği: '+num(x.expected,1),'Fark: '+sign(x.luck,1),'Olağan aralık: ±'+num(1.96*x.spread,1)]})),{max:lMax,tf:x=>sign(x,1),name:info.luck.t}),rows:[['Oyuncu','Aldığı','Hak ettiği','Şans','z'],lucky.map(x=>[name(x.p),num(x.win,1),num(x.expected,1),sign(x.luck,1),sign(x.z,1)])],take:lucky.some(x=>odd2(x))?name(lucky.find(x=>odd2(x)).p)+' olağan şans aralığının dışında. Evren bir şeyler çeviriyor.':'En şanslı '+name(lucky[0].p)+', en şanssız '+name(lucky.at(-1).p)+'. Ama hepsi olağan sınırlar içinde, şikayet reddedildi.'})
  const risk=P.map(p=>{const x=m.list.filter(r=>r.p===p).map(r=>r.fair);return {p,n:x.length,v:mean(x),sd:Math.sqrt(S.variance(x))}}), fewest=Math.min(...risk.map(x=>x.n)), sds=risk.map(x=>x.sd), vMax=Math.max(.2,...risk.map(x=>Math.abs(x.v)))*1.4
  add('risk',{sub:'Yukarı: getiri. Sağa: oynaklık.',need:[fewest,4,'skor (herkes için)'],draw:w=>dots(w,risk.map(x=>({at:at(x.p),name:name(x.p),x:x.sd,y:x.v,tip:['Ortalama: '+sign(x.v),'Oynaklık: '+num(x.sd),'Sharpe: '+sign(x.sd?x.v/x.sd:0)]})),{x:[Math.max(0,Math.min(...sds)-.12),Math.max(...sds)+.12],y:[-vMax,vMax],xf:x=>num(x,1),yf:axis,xl:'Oynaklık (standart sapma)',yl:'Ortalama performans',name:info.risk.t,under:c=>c.g.append(guide(c.g,c.l,c.Y(0),w-c.r,c.Y(0)))}),rows:[['Oyuncu','Ortalama','Oynaklık','Sharpe'],risk.map(x=>[name(x.p),sign(x.v),num(x.sd),sign(x.sd?x.v/x.sd:0)])],take:(()=>{const x=[...risk].sort((a,b)=>b.v/(b.sd||1)-a.v/(a.sd||1))[0], y=[...risk].sort((a,b)=>b.sd-a.sd)[0];return 'Riske göre en iyi getiri '+name(x.p)+'. En çok dalgalanan '+name(y.p)+'.'})()})
  const steps=P.map(p=>m.list.filter(r=>r.p===p).map(r=>r.share).sort((a,b)=>a-b))
  add('ecdf',{sub:'Eğri sağa yattıkça iyi',need:[Math.min(...steps.map(x=>x.length)),5,'skor (herkes için)'],draw:w=>{
    const c=plot(w,260,{x:[0,1],y:[0,1],xf:x=>pct(x),yf:x=>pct(x),yt:[0,.25,.5,.75,1],l:42,xl:'Skorun oyundaki yüzdelik yeri',yl:'Sonuçların payı',name:info.ecdf.t})
    c.g.append(guide(c.g,c.X(0),c.Y(0),c.X(1),c.Y(1)))
    P.forEach(p=>{const pts=[[c.X(0),c.Y(0)]];steps[p].forEach((v,i)=>pts.push([c.X(v),pts.at(-1)[1]],[c.X(v),c.Y((i+1)/steps[p].length)]));pts.push([c.X(1),c.Y(1)]);c.g.append(tip(s('g',{},s('path',{d:path(pts),fill:'none',stroke:'transparent','stroke-width':14}),s('path',{d:path(pts),fill:'none',stroke:hue(at(p)),'stroke-width':2,'stroke-linejoin':'round',pathLength:1,class:'draw'}),mark(at(p),c.X(S.quantile(steps[p],.5)),c.Y(.5),5)),name(p),'Medyan: '+pct(S.quantile(steps[p],.5)),'En iyi çeyreği: '+pct(S.quantile(steps[p],.75))+' üstü'))})
    return h('div',{},legend(who),c.g)
  },rows:[['Oyuncu','%25','Medyan','%75'],P.map(p=>[name(p),...[.25,.5,.75].map(q=>pct(S.quantile(steps[p],q)))])],take:(()=>{const F=(p,x)=>steps[p].filter(v=>v<=x+1e-9).length/steps[p].length, grid=range(41).map(i=>i/40), d=P.find(i=>P.every(j=>i===j||grid.every(x=>F(i,x)<=F(j,x)+.02)));return d===undefined?'Kimse herkese her seviyede üstün değil, eğriler kesişiyor.':name(d)+' herkese karşı stokastik üstün: kötü gününde de iyi gününde de önde.'})()})
  const rawWins=fair.rows.map(r=>r.raw), G1=S.gini(rawWins)
  add('lorenz',{sub:'Birincilikler nasıl paylaşılmış?',need:[sum(rawWins),3,'birincilik'],draw:w=>{
    const c=plot(w,240,{x:[0,1],y:[0,1],xf:x=>pct(x),yf:x=>pct(x),yt:[0,.5,1],l:42,xl:'Oyuncuların payı',yl:'Birinciliklerin payı',name:info.lorenz.t}), v=[...fair.rows].sort((a,b)=>a.raw-b.raw), t=sum(rawWins), pts=[[0,0]]
    v.forEach((r,i)=>pts.push([(i+1)/m.P,pts.at(-1)[1]+r.raw/t]))
    const px=pts.map(([x,y])=>[c.X(x),c.Y(y)])
    c.g.append(s('path',{d:path(px)+'Z',fill:'#f2c14e','fill-opacity':.14}),guide(c.g,c.X(0),c.Y(0),c.X(1),c.Y(1)),s('path',{d:path(px),fill:'none',stroke:'#f2c14e','stroke-width':2.5,'stroke-linejoin':'round',pathLength:1,class:'draw'}))
    v.forEach((r,i)=>c.g.append(tip(s('g',{},s('circle',{cx:px[i+1][0],cy:px[i+1][1],r:15,fill:'transparent'}),mark(at(r.p),...px[i+1],5.5)),name(r.p),r.raw+' birincilik, '+pct(r.raw/t))))
    return h('div',{},legend(who),c.g)
  },rows:[['Oyuncu','Birincilik','Pay'],fair.rows.map(r=>[name(r.p),r.raw,pct(r.raw/(sum(rawWins)||1),1)])],take:'Gini = '+num(G1)+' (bu grupta en fazla '+num(1-1/m.P)+' olabilir). '+(G1<.15?'Neredeyse sosyal devlet.':G1<.35?'Hafif bir zengin yoksul farkı var.':'Birinciliklerde tekelleşme görülüyor.')})

  // VIII
  part('VIII','Gelecek')
  add('tomorrow',{wide:true,sub:'Herkes oynarsa birincilik olasılıkları',draw:()=>heat('Oyun',who.map(p=>p.name),m.games.map(g=>g.name),(g,p)=>({text:pct(k.next[g][p]),color:one((k.next[g][p]-.5/m.P)/Math.max(.3,Math.max(...k.next.flat())-.5/m.P)),tip:[game(g),name(p)+': '+pct(k.next[g][p],1),'Adil kabul edilecek oran: '+num(1/Math.max(.001,k.next[g][p]))]})),take:(()=>{const x=k.next.flatMap((r,g)=>r.map((v,p)=>({g,p,v}))).sort((a,b)=>b.v-a.v)[0], e=k.next.map((r,g)=>({g,H:S.entropy(r)})).sort((a,b)=>b.H-a.H)[0];return 'En net favori: '+game(x.g)+' oyununda '+name(x.p)+' ('+pct(x.v)+'). En belirsiz yarış: '+game(e.g)+'.'})()})
  const own=S.grade(elo.calls)
  add('calibration',{wide:true,sub:'Söylediği olasılık ile olanlar',need:[own.n,40,'tahmin'],draw:w=>{
    const c=plot(w,270,{x:[.5,1],y:[0,1],xf:x=>pct(x),yf:x=>pct(x),yt:[0,.25,.5,.75,1],l:42,xl:'Modelin favoriye verdiği olasılık',yl:'Favorinin gerçek başarısı',name:info.calibration.t})
    c.g.append(guide(c.g,c.X(.5),c.Y(.5),c.X(1),c.Y(1)),label(c.X(.9)+6,c.Y(.9)+16,'kusursuz'))
    for(const b of own.bins)c.g.append(tip(s('g',{},s('line',{x1:c.X(b.said),x2:c.X(b.said),y1:c.Y(b.interval[0]),y2:c.Y(b.interval[1]),stroke:'#3987e5','stroke-width':2}),s('circle',{cx:c.X(b.said),cy:c.Y(b.was),r:clamp(3+Math.sqrt(b.n)/2.5,5,13),fill:'#3987e5',stroke:card,'stroke-width':2})),'Model '+pct(b.said)+' dedi','Gerçek: '+pct(b.was),b.n+' tahmin'))
    return c.g
  },rows:[['Söylenen','Olan','Alt','Üst','Tahmin'],own.bins.map(b=>[pct(b.said,1),pct(b.was,1),pct(b.interval[0]),pct(b.interval[1]),b.n])],take:'Brier '+num(own.brier,3)+', yazı tura '+num(own.coin,3)+'. Beceri puanı '+pct(own.skill,1)+'. '+(own.skill>.01?'Model yazı turayı geçiyor.':'Model henüz yazı turadan iyi değil, bunu saklamıyoruz.')})

  // IX
  part('IX','Kayıtlar')
  const odd=S.surprises(m,skill)
  add('records',{wide:true,sub:'Modelin gözünün açıldığı anlar',draw:()=>{
    const title=t=>{const e=h('h5',{},t);e.style.cssText='';e.style.margin='12px 0 2px';e.style.fontSize='13px';return e}, line=x=>[name(x.r.p),game(x.r.g),date(x.r.d),sign(x.z,1)+' σ']
    return h('div',{},title('🌟 Beklenenin en üstünde'),table(['Oyuncu','Oyun','Gün','Sapma'],odd.best.map(line)),title('💥 Beklenenin en altında'),table(['Oyuncu','Oyun','Gün','Sapma'],odd.worst.map(line)),title('🎲 En büyük sürprizler'),table(['Kim kimi geçti?','Olasılık','Bit'],odd.upsets.map(u=>[h('span',{},name(u.a.p)+' > '+name(u.b.p),h('small',{},game(u.c.g)+' • '+versus(u)+' • '+date(u.c.d))),pct(u.p,1),num(-Math.log2(u.p),1)])))
  },take:odd.best.length?'Şimdiye kadarki en sıra dışı performans: '+name(odd.best[0].r.p)+', '+game(odd.best[0].r.g)+', '+date(odd.best[0].r.d,{day:'numeric',month:'long'})+'.':''})
  root.append(h('div',{className:'lab-end'},h('p',{},h('b',{},'Quod erat demonstrandum ∎')),h('p',{},'Hesapların tamamı bu cihazda yapıldı. Bugün skorunu girmediğin oyunlar burada da kilitli.'),unclear.length&&h('p',{},'Çoğun mu azın mı kazandığı belli olmadığı için sayılmayan: '+unclear.map(g=>src.names.get(g.id)||'Oyun '+g.id).join(', ')+'.')))

  let width=0
  const drawAll=()=>{if(!root.isConnected||!root.clientWidth||root.clientWidth===width)return;width=root.clientWidth;stopWalk?.();hideTip();for(const c of cards){const w=Math.floor(c.plot.clientWidth);if(w)c.plot.replaceChildren(c.draw(w))}}
  drawAll()
  if(scrollY!==place)scrollTo({top:place,behavior:'instant'})
  let later
  const size=new ResizeObserver(()=>{clearTimeout(later);later=setTimeout(drawAll,120)})
  size.observe(root)
  // Cards rise as they come into view. They are never hidden where that cannot be observed.
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches||!window.IntersectionObserver, seen=calm?null:new IntersectionObserver(list=>{for(const e of list)if(e.isIntersecting){e.target.classList.remove('off');seen.unobserve(e.target)}},{rootMargin:'0px 0px -6% 0px'})
  if(seen)for(const c of root.querySelectorAll('.lab-card'))if(c.getBoundingClientRect().top>innerHeight){c.classList.add('off');seen.observe(c)}
  watch={disconnect(){size.disconnect();seen?.disconnect()}}
}
// The sampler's own steps, replayed: a possible world for every point.
function walk(canvas,count,skill,m,a,b,name){
  const box=canvas.getBoundingClientRect(), scale=Math.min(2,devicePixelRatio||1), W=box.width, H=box.height, x=canvas.getContext('2d')
  if(!W)return
  canvas.width=W*scale;canvas.height=H*scale;x.scale(scale,scale)
  const A=t=>skill.S[t*m.P+a], B=t=>skill.S[t*m.P+b], all=range(skill.total).flatMap(t=>[A(t),B(t)]).sort((p,q)=>p-q), lo=S.quantile(all,.002), hi=S.quantile(all,.998), X=v=>16+(v-lo)/(hi-lo||1)*(W-32), Y=v=>H-16-(v-lo)/(hi-lo||1)*(H-32)
  x.strokeStyle='#a9b8d0';x.setLineDash([6,4]);x.beginPath();x.moveTo(X(lo),Y(lo));x.lineTo(X(hi),Y(hi));x.stroke();x.setLineDash([])
  x.fillStyle='#a9b8d0';x.font='11px Arial';x.fillText(cut(name(b),14)+' daha iyi',14,20);x.textAlign='right';x.fillText(cut(name(a),14)+' daha iyi',W-12,H-12);x.textAlign='left'
  let t=0, wins=0, on=true, visible=true
  const colors=['#9dcbff','#f2c14e','#6be0b5','#ff9d76'], calm=matchMedia('(prefers-reduced-motion:reduce)').matches
  const step=n=>{
    for(let i=0;i<n&&t<skill.total;i++,t++){
      // Chains take turns, so all four are seen from the start.
      const c=t%skill.chains, q=c*skill.keep+Math.floor(t/skill.chains), u=A(q), v=B(q)
      if(u>v)wins++
      x.globalAlpha=.55;x.fillStyle=colors[c];x.beginPath();x.arc(X(u),Y(v),1.5,0,7);x.fill()
      if(!calm&&t<160&&t>=skill.chains){x.globalAlpha=.35;x.strokeStyle=colors[c];x.beginPath();x.moveTo(X(A(q-1)),Y(B(q-1)));x.lineTo(X(u),Y(v));x.stroke()}
    }
    count.textContent=whole(t)+' olası dünya • '+name(a)+' önde: '+pct(wins/t,1)
  }
  const eye=window.IntersectionObserver?new IntersectionObserver(e=>{visible=e[0].isIntersecting}):null
  eye?.observe(canvas)
  stopWalk=()=>{on=false;eye?.disconnect()}
  if(calm)return step(skill.total)
  const frame=()=>{if(!on||t>=skill.total||!canvas.isConnected)return;if(visible)step(t<160?1:14);requestAnimationFrame(frame)}
  requestAnimationFrame(frame)
}
