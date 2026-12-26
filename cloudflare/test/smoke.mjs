import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex')
const room=id(),a=id(),b=id(),c=id()
async function post(token,action,p={},expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,token,action,day:'2026-01-01',...p})})
 const r=await res.json()
 assert.equal(res.status,expected,action+' '+res.status)
 return r
}
await post(a,'create',{title:'Test'},401)
const password=()=>randomBytes(32).toString('hex')
await post(a,'register',{name:'Ada',password:password()})
await post(b,'register',{name:'Bora',password:password()})
await post(c,'register',{name:'Can',password:password()})
await post(a,'create',{title:'Test'})
await post(a,'rename',{name:'Can'})
await post(b,'read',{},403)
const {invite}=await post(a,'invite')
await post(c,'join',{invite},409)
await post(a,'rename',{name:'Ada'})
const results=await Promise.allSettled([post(b,'join',{invite}),post(c,'join',{invite})])
assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
const guest=results[0].status==='fulfilled'?b:c
await post(guest,'invite',{},403)
const save={score:'3/6',game:0}
const prev=await post(guest,'save',save)
assert.equal((await post(guest,'save',save)).version,prev.version)
assert.equal((await post(a,'read')).players[1].scores[0],'')
const unlocked=await post(a,'save',{score:'X/6',game:0})
assert.equal(unlocked.players[1].scores[0],'3/6')
assert((await post(a,'read',{wait:unlocked.version})).unchanged)
for(const score of ['','1/6'])assert.match(await post(a,'save',{score,game:0},409),/değiştirilemez/)
assert.equal((await post(a,'read')).players[0].scores[0],'X/6')
const out={target:guest===b?'Bora':'Can'}, k=id()
await post(a,'remove',out,403);await post(k,'register',{name:'Admin',password:password()});await post(k,'remove',{...out,boss:true})
await post(guest,'save',save,403)
console.log('D1: owner, rollback, concurrent join, idempotency, spoiler, delete, revoke passed')
