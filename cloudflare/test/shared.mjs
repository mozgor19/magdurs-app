import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const p1='1'.repeat(64)
const base=process.env.BASE||'http://127.0.0.1:8787'
const id=()=>randomBytes(16).toString('hex'), day='2026-01-01'
async function post(body,expected=200){
 const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({day,...body})})
 const r=await res.json()
 assert.equal(res.status,expected,JSON.stringify([body.action,res.status,r]))
 return r
}
// One entry reaches every group of the account, and nobody else's.
const u=id(),w=id(),g1=id(),g2=id(),g3=id()
await post({action:'register',token:u,name:'Gezgin',password:p1})
await post({action:'register',token:w,name:'Komşu',password:p1})
await post({action:'create',room:g1,token:u,title:'Bir'});await post({action:'create',room:g2,token:w,title:'İki'})
await post({action:'join',room:g2,token:u,invite:(await post({action:'invite',room:g2,token:w})).invite})
const mine=async(room,token=u)=>{const p=(await post({action:'read',room,token})).players.find(p=>p.me);return [p.scores[0],p.grids[0],p.scores[2]]}
const rows='⬛🟨⬛⬛⬛\n🟩🟩🟩🟩🟩'
const old=(await post({action:'read',room:g2,token:w})).version
await post({action:'save',room:g1,token:u,game:0,score:'2/6',grid:rows});await post({action:'save',room:g1,token:u,game:2,score:'500 m'})
assert.deepEqual(await mine(g1),['2/6',rows,'500 m']);assert.deepEqual(await mine(g2),['2/6',rows,'500 m'])
assert.deepEqual(await mine(g2,w),['','',''])
assert.notEqual((await post({action:'read',room:g2,token:w})).version,old)
assert.equal((await post({action:'read',room:g2,token:w})).players.find(p=>!p.me).scores[0],'')
// Final everywhere: another group is no way around it.
for(const score of ['3/6',''])await post({action:'save',room:g2,token:u,game:0,score},409)
assert.deepEqual(await mine(g1),['2/6',rows,'500 m'])
await post({action:'create',room:g3,token:u,title:'Üç'});assert.deepEqual(await mine(g3),['2/6',rows,'500 m'])
// After removal from a group nothing more is written there.
const chief=id();await post({action:'register',token:chief,name:'Admin',password:p1});await post({action:'remove',room:g2,token:chief,boss:true,target:'Gezgin'})
await post({action:'save',room:g2,token:u,game:1,score:'4/6'},403)
await post({action:'save',room:g1,token:u,game:1,score:'5/6'})
assert.equal((await post({action:'read',room:g3,token:u})).players[0].scores[1],'5/6')
// Leaving and coming back is no way around it either: the old result returns.
const v=id();await post({action:'register',token:v,name:'Kaçak',password:p1});const enter=async()=>post({action:'join',room:g2,token:v,invite:(await post({action:'invite',room:g2,token:w})).invite})
await enter();await post({action:'save',room:g2,token:v,game:0,score:'6/6'});await post({action:'logout',room:g2,token:v});await enter()
assert.equal((await mine(g2,v))[0],'6/6');await post({action:'save',room:g2,token:v,game:0,score:'1/6'},409)
console.log('OK one entry reaches every group of the account only, edits, deletes, joining, removal')
