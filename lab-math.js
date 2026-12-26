// The statistics behind the Advanced page. Pure functions, no page, so the tests can check them against known answers.
export function random(seed){
  let a=seed>>>0, spare=null
  const next=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
  const normal=()=>{
    if(spare!==null){const x=spare;spare=null;return x}
    let u,v,s
    do{u=2*next()-1;v=2*next()-1;s=u*u+v*v}while(s>=1||s===0)
    const f=Math.sqrt(-2*Math.log(s)/s)
    spare=v*f
    return u*f
  }
  // Marsaglia and Tsang, shape 1 or more.
  const gamma=k=>{
    if(k<1)return gamma(k+1)*Math.pow(next()||1e-12,1/k)
    const d=k-1/3, c=1/Math.sqrt(9*d)
    while(true){
      const x=normal(), v=(1+c*x)**3
      if(v>0&&Math.log(next()||1e-12)<.5*x*x+d-d*v+d*Math.log(v))return d*v
    }
  }
  return {next,normal,gamma,below:n=>Math.floor(next()*n)}
}
export const sum=a=>{let s=0;for(const x of a)s+=x;return s}
export const mean=a=>a.length?sum(a)/a.length:0
export const variance=a=>{if(a.length<2)return 0;const m=mean(a);let s=0;for(const x of a)s+=(x-m)**2;return s/(a.length-1)}
export const quantile=(sorted,q)=>{
  if(!sorted.length)return NaN
  const at=(sorted.length-1)*q, i=Math.floor(at)
  return sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(at-i)
}
const clip=(x,a,b)=>Math.max(a,Math.min(b,x)), zeros=n=>new Float64Array(n), square=n=>Array.from({length:n},()=>Array(n).fill(0)), range=n=>Array.from({length:n},(_,i)=>i)
// The normal distribution after Abramowitz and Stegun, good to 1e-7.
export function phi(x){
  const t=1/(1+.2316419*Math.abs(x)), d=Math.exp(-x*x/2)/2.5066282746310002
  const p=d*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))))
  return x>0?1-p:p
}
// Acklam's inverse of the normal distribution.
export function probit(p){
  const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.357751867269,-30.66479806614716,2.506628277459239], b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572],
    c=[-.007784894002430293,-.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783], d=[.007784695709041462,.3224671290700398,2.445134137142996,3.754408661907416]
  if(p<=0)return -Infinity
  if(p>=1)return Infinity
  if(p<.02425){const q=Math.sqrt(-2*Math.log(p));return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}
  if(p>.97575)return -probit(1-p)
  const q=p-.5, r=q*q
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1)
}
export function lgamma(x){
  const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,.001208650973866179,-.000005395239384953]
  let y=x, t=x+5.5, s=1.000000000190015
  t-=(x+.5)*Math.log(t)
  for(const k of c)s+=k/++y
  return -t+Math.log(2.5066282746310005*s/x)
}
// Ranks from 1, equal values share the average of their places.
export function ranks(values){
  const order=range(values.length).sort((a,b)=>values[a]-values[b]), out=Array(values.length)
  for(let i=0;i<order.length;){
    let j=i
    while(j+1<order.length&&values[order[j+1]]===values[order[i]])j++
    for(let k=i;k<=j;k++)out[order[k]]=(i+j)/2+1
    i=j+1
  }
  return out
}
export const pearson=(x,y)=>{
  const a=mean(x), b=mean(y)
  let p=0, q=0, r=0
  x.forEach((v,i)=>{p+=(v-a)*(y[i]-b);q+=(v-a)**2;r+=(y[i]-b)**2})
  return q&&r?p/Math.sqrt(q*r):0
}
export const spearman=(x,y)=>pearson(ranks(x),ranks(y))

// The higher the better, in the game's own unit. A missed Wordle is one try more than allowed, as on the Basic page.
export function orient(id,lower,value,outof){
  if(id<2)return -(value||7)
  if(id<100)return value
  if(value<0)return lower?-((outof||6)+1):0
  return (lower?-1:1)*value/100
}
// Up to two spreads a distance counts in full, beyond that ever less. The order never changes, so the winner stays the winner.
export const soften=u=>Math.abs(u)<=2?u:Math.sign(u)*(2+Math.log(Math.abs(u)-1))
// What is an ordinary difference in this game? A guess made beforehand weighs as much as four results: with two results alone,
// 5400 against 5300 would look the same as 5400 against 2100.
const usual=[1.2,1.2,900,900,55,20]
export function spread(game,mine){
  const y=mine.map(r=>r.y), n=y.length, outof=mine.find(r=>r.o)?.o
  // Where whole numbers are counted, one more or less is an ordinary difference, however small the results are.
  const least=y.every(Number.isInteger)?1:0, guess=usual[game.id]??((outof?(game.lower?.2:.15)*outof:Math.max(least,.3*mean(y.map(Math.abs))))||1)
  const middle=quantile([...y].sort((a,b)=>a-b),.5), off=quantile(y.map(v=>Math.abs(v-middle)).sort((a,b)=>a-b),.5)*1.4826||Math.sqrt(variance(y))
  // One crazy result may not make all the others look alike.
  const own=variance(y.map(v=>clip(v,middle-2.5*off,middle+2.5*off)))
  return Math.sqrt((4*guess**2+Math.max(0,n-1)*own)/(4+Math.max(0,n-1)))
}
// rows: [player, game id, day number, stored value, out of]. Days, games and contests get running numbers.
export function prepare({players,games,rows,history=rows}){
  const where=new Map(games.map((g,i)=>[g.id,i])), days=[...new Set(rows.map(r=>r[2]))].sort((a,b)=>a-b), dayOf=new Map(days.map((d,i)=>[d,i]))
  const read=([p,id,d,v,o])=>({p,g:where.get(id),d:dayOf.get(d),v,o,y:orient(id,games[where.get(id)].lower,v,o),missed:id<2?v===0:id>=100&&v<0})
  const past=history.filter(r=>where.has(r[1])).map(read), list=rows.filter(r=>where.has(r[1])).map(read)
    .sort((a,b)=>a.d-b.d||a.g-b.g||a.p-b.p)
  // Real distances, in units of the game's own spread: 3300 m apart is not 100 m apart. Every game speaks the same language that way.
  // Ranks are only kept for the distribution card.
  const scale=[...games.keys()].map(g=>{
    const mine=list.filter(r=>r.g===g), y=mine.map(r=>r.y), known=past.filter(r=>r.g===g), one=spread(games[g],known), middle=quantile(known.map(r=>r.y).sort((a,b)=>a-b),.5), place=ranks(y)
    mine.forEach((r,i)=>{r.z=soften((r.y-middle)/one);r.share=mine.length>1?(place[i]-1)/(mine.length-1):.5})
    return one
  })
  const contests=[]
  for(const r of list){
    const last=contests.at(-1)
    if(last&&last.g===r.g&&last.d===r.d)last.rows.push(r)
    else contests.push({g:r.g,d:r.d,rows:[r]})
    r.c=contests.length-1
  }
  for(const c of contests){
    c.n=c.rows.length
    const top=Math.max(...c.rows.map(r=>r.y)), first=c.rows.filter(r=>r.y===top)
    for(const r of c.rows){
      // The Basic page's win, and the share of a contested one: two equal firsts get a half each.
      r.raw=!r.missed&&r.y===Math.max(...c.rows.filter(x=>!x.missed).map(x=>x.y))?1:0
      r.win=r.y===top?1/first.length:0
      r.place=1+c.rows.filter(x=>x.y>r.y).length
    }
  }
  return {players,games,days,list,contests,scale,P:players.length,G:games.length,D:days.length,C:contests.length,N:list.length}
}

export const wilson=(x,n,z=1.96)=>{
  if(!n)return [0,1]
  const p=x/n, d=1+z*z/n, m=p+z*z/(2*n), s=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))
  return [(m-s)/d,(m+s)/d]
}
// Wins, seen fairly. The prior is centred on what pure chance would give, its weight is learned from the group itself.
export function fairness(m){
  const rows=range(m.P).map(p=>{
    const mine=m.list.filter(r=>r.p===p), real=mine.filter(r=>m.contests[r.c].n>1)
    const chance=real.map(r=>1/m.contests[r.c].n), win=sum(real.map(r=>r.win)), expected=sum(chance), spread=Math.sqrt(sum(chance.map(q=>q*(1-q))))
    return {p,played:mine.length,raw:sum(mine.map(r=>r.raw)),total:sum(mine.filter(r=>!r.missed).map(r=>r.win)),alone:sum(mine.filter(r=>m.contests[r.c].n===1).map(r=>r.raw)),n:real.length,win,expected,extra:win-expected,score:spread?(win-expected)/spread:0,
      rate:real.length?win/real.length:0,interval:wilson(win,real.length),chance:real.length?expected/real.length:1/Math.max(2,m.P)}
  })
  const steps=241, at=range(steps).map(i=>(i+.5)/steps), weights=[2,3,4,6,9,14,20,30,45,70,110]
  const beta=(x,a,b)=>(a-1)*Math.log(x)+(b-1)*Math.log(1-x)-lgamma(a)-lgamma(b)+lgamma(a+b)
  const evidence=weights.map(k=>sum(rows.map(r=>{const a=k*r.chance, b=k-a;return lgamma(a+r.win)+lgamma(b+r.n-r.win)-lgamma(k+r.n)-lgamma(a)-lgamma(b)+lgamma(k)})))
  const top=Math.max(...evidence), belief=evidence.map(e=>Math.exp(e-top)), all=sum(belief)
  for(const r of rows){
    const curve=at.map(x=>sum(weights.map((k,i)=>belief[i]/all*Math.exp(beta(x,k*r.chance+r.win,k*(1-r.chance)+r.n-r.win)))))
    const total=sum(curve)
    let run=0, low=0, high=1
    curve.forEach((c,i)=>{const before=run/total;run+=c;if(before<.025&&run/total>=.025)low=at[i];if(before<.975&&run/total>=.975)high=at[i]})
    Object.assign(r,{curve:curve.map(c=>c/total*steps),fair:sum(curve.map((c,i)=>c*at[i]))/total,low,high})
  }
  return {rows,at,weight:sum(weights.map((k,i)=>k*belief[i]))/all}
}

// Who finished ahead of whom, a tie is half a win for both.
export function duels(m){
  const win=square(m.P), n=square(m.P)
  for(const c of m.contests)for(const a of c.rows)for(const b of c.rows)if(a!==b){n[a.p][b.p]++;win[a.p][b.p]+=a.y>b.y?1:a.y===b.y?.5:0}
  return {win,n}
}
// By how much? Every duel with its distance, in spreads of its game.
export function margins(m){
  const total=square(m.P), n=square(m.P), wins=[]
  for(const c of m.contests)for(const a of c.rows)for(const b of c.rows)if(a!==b){
    n[a.p][b.p]++;total[a.p][b.p]+=a.z-b.z
    if(a.y>b.y)wins.push({a,b,c,d:a.z-b.z})
  }
  const players=range(m.P).map(p=>{
    const won=wins.filter(w=>w.a.p===p).map(w=>w.d), lost=wins.filter(w=>w.b.p===p).map(w=>w.d), all=sum(n[p])
    return {p,won:won.length,lost:lost.length,up:mean(won),down:mean(lost),crush:won.filter(d=>d>=1.5).length,hair:won.filter(d=>d<.25).length,net:all?sum(total[p])/all:0}
  })
  return {mean:total.map((row,i)=>row.map((x,j)=>n[i][j]?x/n[i][j]:null)),n,wins:wins.sort((x,y)=>y.d-x.d),players}
}
export function invert(a){
  const n=a.length, m=a.map((r,i)=>[...r,...range(n).map(j=>+(i===j))])
  for(let i=0;i<n;i++){
    let best=i
    for(let r=i+1;r<n;r++)if(Math.abs(m[r][i])>Math.abs(m[best][i]))best=r
    ;[m[i],m[best]]=[m[best],m[i]]
    const d=m[i][i]
    for(let j=0;j<2*n;j++)m[i][j]/=d
    for(let r=0;r<n;r++)if(r!==i){const f=m[r][i];if(f)for(let j=0;j<2*n;j++)m[r][j]-=f*m[i][j]}
  }
  return m.map(r=>r.slice(n))
}
// Bradley and Terry by minorization. Everybody also plays one drawn round against an average ghost, so nobody runs off to infinity.
export function bradleyTerry({win,n},ghost=1,contests=null){
  const P=win.length, s=Array(P).fill(1)
  for(let t=0;t<2000;t++){
    let move=0
    for(let i=0;i<P;i++){
      let below=ghost/(s[i]+1)
      for(let j=0;j<P;j++)if(j!==i)below+=n[i][j]/(s[i]+s[j])
      const next=(sum(win[i])+ghost/2)/below
      move=Math.max(move,Math.abs(Math.log(next/s[i])))
      s[i]=next
    }
    if(move<1e-10)break
  }
  const power=s.map(Math.log), info=square(P)
  for(let i=0;i<P;i++){
    const g=s[i]/(1+s[i]);info[i][i]+=ghost*g*(1-g)
    for(let j=0;j<P;j++)if(j!==i){const p=s[i]/(s[i]+s[j]), w=n[i][j]*p*(1-p);info[i][i]+=w;info[i][j]-=w}
  }
  // Only differences mean something, so the error is that of the distance to the group's middle.
  let full=invert(info)
  if(contests){
    // Three results of one contest make three duels, which are not three independent facts: the errors are taken by contest.
    // The larger of the two answers stands, because with few contests this one can come out too small.
    const J=square(P), used=contests.filter(c=>c.n>1), fix=used.length>1?used.length/(used.length-1):1
    for(const c of used){
      const u=Array(P).fill(0)
      for(const a of c.rows)for(const b of c.rows)if(a!==b)u[a.p]+=(a.y>b.y?1:a.y===b.y?.5:0)-s[a.p]/(s[a.p]+s[b.p])
      for(let i=0;i<P;i++)for(let j=0;j<P;j++)J[i][j]+=fix*u[i]*u[j]
    }
    const mul=(A,B)=>A.map(row=>B[0].map((_,j)=>sum(row.map((v,k)=>v*B[k][j])))), by=mul(mul(full,J),full)
    const spreadOf=M=>sum(M.map((row,i)=>row[i]))-sum(M.map(sum))/P
    if(spreadOf(by)>spreadOf(full))full=by
  }
  const middle=mean(power), side=full.map(mean), all=mean(side), cover=full.map((r,i)=>r.map((v,j)=>v-side[i]-side[j]+all)), chance=(i,j)=>1/(1+Math.exp(power[j]-power[i]))
  return {power:power.map(x=>x-middle),error:cover.map((r,i)=>Math.sqrt(Math.max(0,r[i]))),chance,table:range(P).map(i=>range(P).map(j=>i===j?null:chance(i,j)))}
}
// Ratings move once a day. The forecasts made before each day are kept, to grade the model afterwards.
export function elo(m,k=28){
  const now=Array(m.P).fill(1500), path=[], calls=[]
  for(let d=0;d<m.D;d++){
    const move=Array(m.P).fill(0), start=[...now]
    for(const c of m.contests)if(c.d===d&&c.n>1)for(let i=0;i<c.n;i++)for(let j=i+1;j<c.n;j++){
      const a=c.rows[i], b=c.rows[j], p=1/(1+10**((start[b.p]-start[a.p])/400)), y=a.y>b.y?1:a.y===b.y?.5:0
      calls.push({p,y,d})
      move[a.p]+=k*(y-p)/(c.n-1);move[b.p]-=k*(y-p)/(c.n-1)
    }
    move.forEach((x,i)=>now[i]+=x)
    path.push([...now])
  }
  return {now,path,calls}
}
export function grade(calls){
  if(!calls.length)return {n:0,brier:0,coin:.25,skill:0,bins:[]}
  // Seen from the favourite, otherwise the order of the names would decide the bin.
  const seen=calls.map(c=>c.p>=.5?c:{...c,p:1-c.p,y:1-c.y}), brier=mean(seen.map(c=>(c.p-c.y)**2)), coin=mean(seen.map(c=>(.5-c.y)**2))
  const bins=[[.5,.55],[.55,.6],[.6,.65],[.65,.7],[.7,.8],[.8,1.01]].map(([from,to])=>{const x=seen.filter(c=>c.p>=from&&c.p<to);return {from,to,n:x.length,said:mean(x.map(c=>c.p)),was:mean(x.map(c=>c.y)),interval:wilson(sum(x.map(c=>c.y)),x.length)}}).filter(b=>b.n)
  return {n:calls.length,brier,coin,skill:coin?1-brier/coin:0,bins,loss:-mean(seen.map(c=>c.y*Math.log2(c.p)+(1-c.y)*Math.log2(1-c.p)))}
}

// score = day's difficulty + player + player in this game + luck. Four Gibbs chains, started far apart on purpose.
// Every game has luck of its own size: some games measure skill, others throw dice.
export async function skills(m,{chains=4,warm=300,keep=600,seed=1773,tick}={}){
  const {P,G,C,N}=m, rp=new Int32Array(N), rg=new Int32Array(N), rx=new Int32Array(N), rc=new Int32Array(N), z=zeros(N), nE=zeros(P*G), nC=zeros(C), nG=zeros(G), gc=new Int32Array(C)
  m.list.forEach((r,i)=>{rp[i]=r.p;rx[i]=r.g;rg[i]=r.p*G+r.g;rc[i]=r.c;z[i]=r.z;nE[r.p*G+r.g]++;nC[r.c]++;nG[r.g]++;gc[r.c]=r.g})
  const total=chains*keep, S=new Float32Array(total*P), every=Math.ceil(total/Math.max(100,Math.min(400,Math.floor(8e6/(C*P+1))))), thin=Math.floor(total/every)
  const E=new Float32Array(thin*P*G), D=new Float32Array(thin*C), noise=new Float32Array(thin*G), shares=[], traces=[], fitE=zeros(P*G), fitD=zeros(C), sqE=zeros(P*G), noise2=zeros(G)
  // Scales of the inverse gamma priors. Luck starts near .8: on made-up groups of a few days
  // the model was otherwise surer of the best player than it was right.
  const prior={player:.12,special:.12,day:.25}, bond=6
  let sigma2=0, tau2=0, special2=0
  for(let k=0;k<chains;k++){
    const r=random(seed+k*7919), a=zeros(P), e=zeros(P*G), d=zeros(C), w=zeros(G).fill(1.6)
    for(let i=0;i<P;i++)a[i]=2*r.normal()
    let vP=1, vE=.3, vD=.3, v0=.6
    const draw=(n,s,b)=>(b+s/2)/r.gamma(2+n/2)
    for(let t=0;t<warm+keep;t++){
      const sD=zeros(C), sP=zeros(P), nP=zeros(P), sE=zeros(P*G)
      for(let i=0;i<N;i++)sD[rc[i]]+=z[i]-a[rp[i]]-e[rg[i]]
      for(let c=0;c<C;c++){const q=nC[c]*w[gc[c]]+1/vD;d[c]=sD[c]*w[gc[c]]/q+r.normal()/Math.sqrt(q)}
      for(let i=0;i<N;i++){sP[rp[i]]+=w[rx[i]]*(z[i]-d[rc[i]]-e[rg[i]]);nP[rp[i]]+=w[rx[i]]}
      for(let p=0;p<P;p++){const q=nP[p]+1/vP;a[p]=sP[p]/q+r.normal()/Math.sqrt(q)}
      for(let i=0;i<N;i++)sE[rg[i]]+=z[i]-d[rc[i]]-a[rp[i]]
      for(let x=0;x<P*G;x++){const u=w[x%G], q=nE[x]*u+1/vE;e[x]=sE[x]*u/q+r.normal()/Math.sqrt(q)}
      // Two shifts that leave the fit alone but let the chains walk freely between the levels.
      for(let p=0;p<P;p++){let s=0;for(let g=0;g<G;g++)s+=e[p*G+g];const q=G/vE+1/vP, x=(s/vE-a[p]/vP)/q+r.normal()/Math.sqrt(q);a[p]+=x;for(let g=0;g<G;g++)e[p*G+g]-=x}
      {let s=0,u=0;for(const x of d)s+=x;for(const x of a)u+=x;const q=C/vD+P/vP, x=(s/vD-u/vP)/q+r.normal()/Math.sqrt(q);for(let p=0;p<P;p++)a[p]+=x;for(let c=0;c<C;c++)d[c]-=x}
      let qP=0,qE=0,qD=0
      const qL=zeros(G)
      for(const x of a)qP+=x*x
      for(const x of e)qE+=x*x
      for(const x of d)qD+=x*x
      for(let i=0;i<N;i++){const x=z[i]-d[rc[i]]-a[rp[i]]-e[rg[i]];qL[rx[i]]+=x*x}
      vP=draw(P,qP,prior.player);vE=draw(P*G,qE,prior.special);vD=draw(C,qD,prior.day)
      // The games' luck is tied to a common size, which is learned too. A game with few results borrows it.
      for(let g=0;g<G;g++)w[g]=r.gamma(bond+nG[g]/2)/(bond*v0+qL[g]/2)
      v0=r.gamma(10+G*bond)/(12.5+bond*sum(w))
      if(t<warm)continue
      // A player's level is the average over this group's games, measured from the group's middle.
      const at=k*keep+t-warm, level=range(P).map(p=>{let s=0;for(let g=0;g<G;g++)s+=e[p*G+g];return a[p]+s/G}), middle=mean(level)
      for(let p=0;p<P;p++)S[at*P+p]=level[p]-middle
      // What part of the results' variance comes from where, among these very players, games and days.
      let own=0, special=0, day=0, luck=0, n=0
      for(const x of level)own+=(x-middle)**2/P
      for(let g=0;g<G;g++){let u=0;for(let p=0;p<P;p++)u+=(a[p]+e[p*G+g]-level[p])/P;for(let p=0;p<P;p++)special+=(a[p]+e[p*G+g]-level[p]-u)**2/(P*G);luck+=nG[g]/w[g];n+=nG[g]}
      const md=mean(d);for(const x of d)day+=(x-md)**2/Math.max(1,C)
      luck/=Math.max(1,n)
      const all=own+special+day+luck
      shares.push([own/all,special/all,day/all,luck/all])
      sigma2+=luck/total;tau2+=(vP+vE/G)/total;special2+=vE/total
      for(let g=0;g<G;g++)noise2[g]+=1/w[g]/total
      for(let x=0;x<P*G;x++){const v=a[x/G|0]+e[x]-middle;fitE[x]+=v/total;sqE[x]+=v*v/total}
      for(let c=0;c<C;c++)fitD[c]+=(d[c]+middle)/total
      if(at%every===0&&at/every<thin){
        const s=at/every
        for(let x=0;x<P*G;x++)E[s*P*G+x]=a[x/G|0]+e[x]-middle
        for(let c=0;c<C;c++)D[s*C+c]=d[c]+middle
        for(let g=0;g<G;g++)noise[s*G+g]=1/Math.sqrt(w[g])
      }
      if(t%300===299)await tick?.(k,t)
    }
    await tick?.(k,warm+keep)
  }
  const players=range(P).map(p=>{
    const draws=range(chains).map(k=>Array.from({length:keep},(_,t)=>S[(k*keep+t)*P+p])), flat=draws.flat(), sorted=[...flat].sort((x,y)=>x-y)
    traces.push(draws)
    return {p,mean:mean(flat),sd:Math.sqrt(variance(flat)),q:[.03,.25,.5,.75,.97].map(q=>quantile(sorted,q)),sorted,...diagnose(draws)}
  })
  const place=range(P).map(()=>Array(P).fill(0))
  for(let s=0;s<total;s++){
    const order=range(P).sort((x,y)=>S[s*P+y]-S[s*P+x])
    order.forEach((p,i)=>place[p][i]+=1/total)
  }
  players.forEach((x,p)=>{x.places=place[p];x.best=place[p][0];x.sucra=P>1?sum(range(P-1).map(i=>sum(place[p].slice(0,i+1))))/(P-1):1})
  const part=i=>{const x=shares.map(s=>s[i]).sort((a,b)=>a-b);return {mean:mean(x),low:quantile(x,.05),high:quantile(x,.95)}}
  const effect=range(P).map(p=>range(G).map(g=>({mean:fitE[p*G+g],sd:Math.sqrt(Math.max(0,sqE[p*G+g]-fitE[p*G+g]**2)),n:nE[p*G+g]})))
  for(const r of m.list){r.day=fitD[r.c];r.fair=r.z-r.day;r.left=r.fair-effect[r.p][r.g].mean}
  return {players,effect,shares:{player:part(0),special:part(1),day:part(2),luck:part(3)},sigma2,tau2,special2,noise2,day:fitD,draws:{E,D,noise,n:thin},traces,total,chains,keep,S}
}
// Split R-hat and effective sample size after Gelman and Geyer.
export function diagnose(chains){
  const halves=chains.flatMap(c=>[c.slice(0,c.length>>1),c.slice(c.length>>1)]), n=halves[0].length, k=halves.length
  const means=halves.map(mean), W=mean(halves.map(variance)), B=n*variance(means), pooled=(n-1)/n*W+B/n
  if(!W)return {rhat:1,ess:n*k}
  let tau=1
  for(let lag=1;lag<n-2;lag+=2){
    const rho=l=>1-mean(halves.map(h=>{let s=0;for(let i=l;i<n;i++)s+=(h[i]-h[i-l])**2;return s/(n-l)}))/(2*pooled)
    const pair=rho(lag)+rho(lag+1)
    if(pair<0||lag>250)break
    tau+=2*pair
  }
  return {rhat:Math.sqrt(pooled/W),ess:Math.min(n*k,n*k/tau)}
}
const pick=(row,off,n,noise,r,out)=>{let best=-Infinity, at=0;for(let i=0;i<n;i++){const v=row[off+i]+noise*r.normal();out[i]=v;if(v>best){best=v;at=i}}return at}
// Everybody plays everything: real results stay, the empty places are drawn from the model.
export function parallel(m,s,seed=42){
  const {P,G,C}=m, {E,D,noise,n}=s.draws, r=random(seed), wins=range(P).map(()=>[]), first=Array(P).fill(0), known=m.contests.map(c=>{const x=Array(P).fill(null);for(const q of c.rows)x[q.p]=q.z;return x})
  for(let t=0;t<n;t++){
    const got=Array(P).fill(0)
    for(let c=0;c<C;c++){
      const g=m.contests[c].g
      let best=-Infinity, who=[]
      for(let p=0;p<P;p++){
        const v=known[c][p]??D[t*C+c]+E[t*P*G+p*G+g]+noise[t*G+g]*r.normal()
        if(v>best){best=v;who=[p]}else if(v===best)who.push(p)
      }
      for(const p of who)got[p]+=1/who.length
    }
    const top=Math.max(...got), lead=got.filter(x=>x===top).length
    got.forEach((x,p)=>{wins[p].push(x);if(x===top)first[p]+=1/lead/n})
  }
  return range(P).map(p=>{const x=[...wins[p]].sort((a,b)=>a-b);return {p,mean:mean(x),low:quantile(x,.05),high:quantile(x,.95),first:first[p],draws:x}})
}
// The chance of every player to win each game when all of them play, on a new day.
export function tomorrow(m,s,seed=77){
  const {P,G}=m, {E,noise,n}=s.draws, r=random(seed), again=Math.ceil(2400/n), out=new Float64Array(P)
  return range(G).map(g=>{
    const win=Array(P).fill(0), row=new Float64Array(P)
    for(let t=0;t<n;t++){
      for(let p=0;p<P;p++)row[p]=E[t*P*G+p*G+g]
      for(let k=0;k<again;k++)win[pick(row,0,P,noise[t*G+g],r,out)]+=1/(n*again)
    }
    return win
  })
}
// Wins against what the model expected of these players against these opponents.
export function luck(m,s,seed=99){
  const {P,G}=m, {E,noise,n}=s.draws, r=random(seed), step=Math.max(1,Math.floor(n/120)), res=range(P).map(p=>({p,win:0,expected:0,spread:0,n:0}))
  for(const c of m.contests){
    if(c.n<2)continue
    const got=Array(c.n).fill(0), row=new Float64Array(c.n), out=new Float64Array(c.n)
    let k=0
    for(let t=0;t<n;t+=step){k++;c.rows.forEach((x,i)=>row[i]=E[t*P*G+x.p*G+c.g]);got[pick(row,0,c.n,noise[t*G+c.g],r,out)]++}
    c.rows.forEach((x,i)=>{const q=got[i]/k, o=res[x.p];o.win+=x.win;o.expected+=q;o.spread+=q*(1-q);o.n++})
  }
  return res.map(o=>({...o,luck:o.win-o.expected,spread:Math.sqrt(o.spread),z:o.spread?(o.win-o.expected)/Math.sqrt(o.spread):0}))
}
// Is there any difference at all? The names are shuffled inside each contest and the gap is measured again.
export function shuffle(m,times=2000,seed=5){
  const groups=m.contests.filter(c=>c.n>1).map(c=>{const a=mean(c.rows.map(r=>r.z));return {p:c.rows.map(r=>r.p),v:c.rows.map(r=>r.z-a)}}), n=Array(m.P).fill(0)
  for(const g of groups)for(const p of g.p)n[p]++
  const gap=s=>sum(s.map((x,p)=>n[p]?x*x/n[p]:0)), r=random(seed), first=Array(m.P).fill(0)
  for(const g of groups)g.p.forEach((p,i)=>first[p]+=g.v[i])
  const seen=gap(first), draws=[]
  times=Math.max(300,Math.min(times,Math.floor(3e7/(m.N+1))))
  for(let t=0;t<times;t++){
    const s=Array(m.P).fill(0)
    for(const g of groups){for(let i=g.v.length-1;i>0;i--){const j=r.below(i+1), x=g.v[i];g.v[i]=g.v[j];g.v[j]=x}g.p.forEach((p,i)=>s[p]+=g.v[i])}
    draws.push(gap(s))
  }
  return {seen,draws,p:(1+draws.filter(x=>x>=seen-1e-9).length)/(times+1),n:groups.length}
}
// Each player's day: the mean of the results after the day's difficulty is taken out, and how far it can be trusted.
export function daily(m,s){
  return range(m.P).map(p=>range(m.D).map(d=>{const x=m.list.filter(r=>r.p===p&&r.d===d);return x.length?{d,n:x.length,e:sum(x.map(r=>s.noise2[r.g]+s.special2))/x.length**2,v:mean(x.map(r=>r.fair)),win:sum(x.map(r=>r.win))}:null}))
}
// Kalman filter with a local level and the Rauch, Tung and Striebel smoother. The drift is chosen by likelihood.
export function form(points,times){
  const run=q=>{
    let a=0, v=1, like=0
    const steps=points.map((o,i)=>{
      const gap=i?times[i]-times[i-1]:0, pa=a, pv=v+q*gap
      if(o){const s=pv+o.e, e=o.v-pa, k=pv/s;like-=.5*(Math.log(s)+e*e/s);a=pa+k*e;v=pv*(1-k)}else{a=pa;v=pv}
      return {pa,pv,a,v}
    })
    return {like,steps}
  }
  const tries=[.0002,.001,.003,.01,.03,.08,.2], q=tries.reduce((b,x)=>run(x).like>run(b).like?x:b), {steps}=run(q), out=Array(steps.length)
  for(let i=steps.length-1;i>=0;i--){
    const s=steps[i]
    if(i===steps.length-1)out[i]={a:s.a,v:s.v}
    else{const j=s.v/steps[i+1].pv;out[i]={a:s.a+j*(out[i+1].a-steps[i+1].pa),v:s.v+j*j*(out[i+1].v-steps[i+1].pv)}}
  }
  return {drift:q,path:out.map(x=>({v:x.a,low:x.a-1.96*Math.sqrt(x.v),high:x.a+1.96*Math.sqrt(x.v)}))}
}
// How the belief in the best player grew, day by day. A contest only says who was better than the others in it,
// so its middle is projected out: every day adds (I - 11'/n) to the precision.
export function belief(m,s,seed=11){
  const {P}=m, r=random(seed), T=1500, dice=range(T).map(()=>range(P).map(()=>r.normal())), A=range(P).map(i=>range(P).map(j=>i===j?1/s.tau2:0)), b=Array(P).fill(0)
  return range(m.D).map(d=>{
    for(const c of m.contests)if(c.d===d&&c.n>1){
      const a=mean(c.rows.map(q=>q.z)), noise=s.noise2[c.g]+s.special2
      for(const q of c.rows){b[q.p]+=(q.z-a)/noise;for(const o of c.rows)A[q.p][o.p]+=((q===o)-1/c.n)/noise}
    }
    const V=invert(A), at=V.map(row=>sum(row.map((v,i)=>v*b[i]))), L=cholesky(V), best=Array(P).fill(0)
    for(const z of dice){let top=-Infinity, who=0;for(let p=0;p<P;p++){let v=at[p];for(let k=0;k<=p;k++)v+=L[p][k]*z[k];if(v>top){top=v;who=p}}best[who]+=1/T}
    return best
  })
}
export function cholesky(a){
  const n=a.length, L=square(n)
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=a[i][j];for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];L[i][j]=i===j?Math.sqrt(Math.max(s,1e-12)):s/L[j][j]}
  return L
}
// Theil and Sen's slope with the Mann and Kendall test.
export function trend(points,times){
  const x=points.map((o,i)=>o&&[times[i],o.v]).filter(Boolean), n=x.length, slopes=[]
  let s=0
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){slopes.push((x[j][1]-x[i][1])/(x[j][0]-x[i][0]));s+=Math.sign(x[j][1]-x[i][1])}
  slopes.sort((a,b)=>a-b)
  const v=n*(n-1)*(2*n+5)/18
  return {n,slope:n>1?quantile(slopes,.5):0,s,p:n>3?2*(1-phi(Math.max(0,Math.abs(s)-1)/Math.sqrt(v))):1}
}
// Does a good day follow a good day? Compared with the same days in random order.
export function streak(points,seed=3){
  const x=points.filter(Boolean).map(o=>o.v), n=x.length, r=random(seed)
  if(n<8)return {n,r:0,p:1}
  const m=mean(x), low=sum(x.map(v=>(v-m)**2)), lag=y=>{let s=0;for(let i=1;i<n;i++)s+=(y[i]-m)*(y[i-1]-m);return low?s/low:0}, seen=lag(x), y=[...x]
  let more=0
  for(let t=0;t<1000;t++){for(let i=n-1;i>0;i--){const j=r.below(i+1);[y[i],y[j]]=[y[j],y[i]]}if(Math.abs(lag(y)+1/n)>=Math.abs(seen+1/n))more++}
  return {n,r:seen,p:(more+1)/1001}
}
export function together(m){
  const of=m.contests.map(c=>new Map(c.rows.map(r=>[r.p,r.z])))
  return range(m.P).map(i=>range(m.P).map(j=>{
    if(i===j)return null
    const both=of.filter(x=>x.has(i)&&x.has(j)), n=both.length, r=n>2?spearman(both.map(x=>x.get(i)),both.map(x=>x.get(j))):0, f=Math.atanh(Math.max(-.999,Math.min(.999,r))), e=n>3?1.06/Math.sqrt(n-3):9
    return {n,r,p:2*(1-phi(Math.abs(f)/e)),low:Math.tanh(f-1.96*e),high:Math.tanh(f+1.96*e)}
  }))
}
// Random walk that always moves on to someone who beat you. Shares of the duels, not their number: playing often is no merit.
export function pagerank({win:won,n},damping=.85){
  const win=won.map((row,i)=>row.map((w,j)=>n[i][j]?w/n[i][j]:0)), P=win.length, out=range(P).map(j=>sum(range(P).map(i=>win[i][j])))
  let v=Array(P).fill(1/P)
  for(let t=0;t<200;t++)v=range(P).map(i=>(1-damping)/P+damping*sum(range(P).map(j=>out[j]?v[j]*win[i][j]/out[j]:v[j]/P)))
  return v
}
// Kemeny's order: the one that contradicts the fewest duels. Exact, over all subsets.
export function kemeny({win}){
  const P=win.length
  if(P>13)return range(P).sort((a,b)=>sum(win[b])-sum(win[a]))
  const best=new Float64Array(1<<P).fill(-1), from=new Int8Array(1<<P)
  best[0]=0
  for(let s=0;s<1<<P;s++)for(let i=0;i<P;i++)if(!(s>>i&1)){
    let gain=0
    for(let j=0;j<P;j++)if(j!==i&&!(s>>j&1))gain+=win[i][j]
    const t=s|1<<i
    if(best[s]+gain>best[t]+1e-12){best[t]=best[s]+gain;from[t]=i}
  }
  const order=[]
  for(let s=(1<<P)-1;s;s^=1<<from[s])order.unshift(from[s])
  return order
}
export const borda=m=>range(m.P).map(p=>{const x=m.list.filter(r=>r.p===p&&m.contests[r.c].n>1);return mean(x.map(r=>{const c=m.contests[r.c];return (c.rows.filter(o=>o.y<r.y).length+.5*(c.rows.filter(o=>o.y===r.y).length-1))/(c.n-1)}))})
export const copeland=({win,n})=>win.map((row,i)=>sum(row.map((w,j)=>i===j||!n[i][j]?0:w>n[i][j]/2?1:w===n[i][j]/2?.5:0)))
// 1 for the highest value, equal values share the average place.
export const order=v=>ranks(v.map(x=>-Math.round(x*1e9)/1e9))
export function agreement(table){
  const k=table.length, n=table[0].length, s=range(n).map(p=>sum(table.map(r=>r[p]))), m=mean(s)
  // Tied places leave less room for agreement, which the usual formula forgets.
  const ties=sum(table.map(row=>{const c=new Map();for(const x of row)c.set(x,(c.get(x)||0)+1);return sum([...c.values()].map(t=>t**3-t))})), room=k*k*(n**3-n)-k*ties
  return n>1&&room>0?Math.min(1,12*sum(s.map(x=>(x-m)**2))/room):1
}
// Jacobi rotations for a symmetric matrix, largest value first.
export function eigen(a){
  const n=a.length, m=a.map(r=>[...r]), v=range(n).map(i=>range(n).map(j=>+(i===j)))
  for(let sweep=0;sweep<60;sweep++){
    let off=0
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){
      off+=m[p][q]**2
      if(Math.abs(m[p][q])<1e-14)continue
      const t=(m[q][q]-m[p][p])/(2*m[p][q]), u=(t<0?-1:1)/(Math.abs(t)+Math.sqrt(t*t+1)), c=1/Math.sqrt(u*u+1), s=u*c
      for(let k=0;k<n;k++){const x=m[k][p], y=m[k][q];m[k][p]=c*x-s*y;m[k][q]=s*x+c*y}
      for(let k=0;k<n;k++){const x=m[p][k], y=m[q][k];m[p][k]=c*x-s*y;m[q][k]=s*x+c*y}
      for(let k=0;k<n;k++){const x=v[k][p], y=v[k][q];v[k][p]=c*x-s*y;v[k][q]=s*x+c*y}
    }
    if(off<1e-20)break
  }
  return range(n).map(i=>({value:m[i][i],vector:v.map(r=>r[i])})).sort((x,y)=>y.value-x.value)
}
// Principal components of the players by their level in each game.
export function map2d(effect){
  const P=effect.length, G=effect[0].length, x=effect.map(r=>r.map(c=>c.mean))
  for(let g=0;g<G;g++){const m=mean(x.map(r=>r[g]));for(const r of x)r[g]-=m}
  const gram=range(P).map(i=>range(P).map(j=>sum(x[i].map((v,g)=>v*x[j][g])))), e=eigen(gram), all=sum(e.map(k=>Math.max(0,k.value)))
  const axes=range(2).map(k=>{const s=Math.sqrt(Math.max(0,e[k]?.value||0));
    // The sign of an axis is free: more of the games' strength should point to the positive side.
    if(s>1e-9&&sum(range(G).map(g=>sum(range(P).map(p=>x[p][g]*e[k].vector[p]))))<0)e[k].vector=e[k].vector.map(v=>-v)
    return {part:all?Math.max(0,e[k]?.value||0)/all:0,player:range(P).map(p=>(e[k]?.vector[p]||0)*s),game:range(G).map(g=>s>1e-9?sum(range(P).map(p=>x[p][g]*e[k].vector[p]))/s:0)}})
  return axes
}
export const gini=v=>{const x=[...v].sort((a,b)=>a-b), t=sum(x);return t?sum(x.map((y,i)=>(2*(i+1)-x.length-1)*y))/(x.length*t):0}
export const entropy=p=>-sum(p.map(x=>x>0?x*Math.log2(x):0))
// From counts, with Miller and Madow's correction: few results make anybody look more predictable than they are.
export const surprise=counts=>{const n=sum(counts), k=counts.filter(Boolean).length;return n?Math.min(Math.log2(counts.length),entropy(counts.map(c=>c/n))+(k-1)/(2*n*Math.LN2)):0}
// Looking at many at once, somebody always stands out by chance. Holm's method: which of these p values still hold?
export function holm(ps,level=.05){
  const order=range(ps.length).sort((a,b)=>ps[a]-ps[b]), out=Array(ps.length).fill(false)
  for(const [i,k] of order.entries()){if(ps[k]>level/(ps.length-i))break;out[k]=true}
  return out
}
// Leaving out the games one is bad at lifts the average. This is by how much.
export const cherry=(m,s)=>range(m.P).map(p=>{const row=s.effect[p], n=sum(row.map(c=>c.n));return {p,gain:n?sum(row.map(c=>c.n/n*c.mean))-mean(row.map(c=>c.mean)):0,games:row.filter(c=>c.n).length}})
export function anatomy(m,s){
  const {E,noise,n:T}=s.draws, {P,G}=m
  return range(m.G).map(g=>{
    const mine=m.contests.filter(c=>c.g===g), real=mine.filter(c=>c.n>1), level=s.effect.map(r=>r[g].mean), parts=range(T).map(t=>{const x=range(P).map(p=>E[t*P*G+p*G+g]), v=variance(x)*(P-1)/P;return v/(v+noise[t*G+g]**2)}).sort((a,b)=>a-b), days=mine.map(c=>c.rows[0].day)
    return {g,n:sum(mine.map(c=>c.n)),contests:mine.length,real:real.length,skill:mean(parts),low:quantile(parts,.05),high:quantile(parts,.95),luck:Math.sqrt(s.noise2[g]),tie:real.length?real.filter(c=>c.rows.filter(r=>r.win>0).length>1).length/real.length:0,crowd:mine.length?mean(mine.map(c=>c.n))/m.P:0,moody:Math.sqrt(variance(days)),best:level.indexOf(Math.max(...level))}
  })
}
// Results needed until the first two are told apart with 95 % certainty in 8 of 10 worlds.
export function patience(s){
  const [a,b]=[...s.players].sort((x,y)=>y.mean-x.mean)
  if(!b)return null
  const gap=a.mean-b.mean
  return {a:a.p,b:b.p,gap,need:Math.ceil(2*s.sigma2*(1.96+.84)**2/Math.max(gap,.02)**2)}
}
// An upset is a win by at least this much, seen from what both can do in this game.
export function surprises(m,s){
  const size=r=>r.left/Math.sqrt(s.noise2[r.g]), upsets=[]
  for(const c of m.contests)for(const a of c.rows)for(const b of c.rows)if(a.y>b.y){const x=s.effect[a.p][c.g], y=s.effect[b.p][c.g];upsets.push({a,b,c,p:Math.max(1e-6,1-phi((a.z-b.z-x.mean+y.mean)/Math.sqrt(2*s.noise2[c.g]+x.sd**2+y.sd**2)))})}
  return {best:[...m.list].sort((a,b)=>size(b)-size(a)).slice(0,5).map(r=>({r,z:size(r)})),worst:[...m.list].sort((a,b)=>size(a)-size(b)).slice(0,5).map(r=>({r,z:size(r)})),upsets:upsets.sort((a,b)=>a.p-b.p).slice(0,5)}
}
// Made-up results of four famous mathematicians with a known truth, for the example view and for the tests.
export function example(games,days=70,seed=1773){
  const r=random(seed), players=['Euler','Noether','Gauss','Ramanujan'].map(name=>({name})), level=[.35,.55,-.1,-.75], often=[.97,.52,.8,.72], rows=[]
  const special=players.map(()=>games.map(()=>.45*r.normal()))
  for(let d=0;d<days;d++)games.forEach((g,i)=>{
    const hard=.5*r.normal()
    players.forEach((_,p)=>{
      if(r.next()>often[p]*(i<4?1:.8))return
      const drift=p===3?1.1*d/days:p===2?.5*Math.sin(d/8):0, z=level[p]+special[p][i]+drift-hard+.95*r.normal()
      const tries=Math.max(1,Math.min(7,Math.round(4.1-1.05*z)))
      const v=g.id<2?tries%7:g.id===2||g.id===3?Math.max(0,Math.min(7000,Math.round((3400+900*z)/10)*10)):g.id===4?Math.max(0,Math.min(500,Math.round(330+55*z))):g.id===5?Math.max(5,Math.min(210,Math.round(100+24*z)))
        :g.lower?(tries>6?-1:tries*100):Math.max(0,Math.round(60+14*z))*100
      rows.push([p,g.id,d,v,g.id>=100&&g.lower?6:null])
    })
  })
  return {players,games,rows,truth:{level,special}}
}
