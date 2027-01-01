// Exercise the browser worker with a tiny synthetic archive, without private files.
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const zlib=require('node:zlib')
const context={Blob,Response,DecompressionStream,atob,URL,postMessage:data=>{context.last=data}}
vm.createContext(context)
vm.runInContext(['phrase-groups','monthly-leaders'].map(name=>fs.readFileSync('../shared/'+name+'.js','utf8')).join('\n')+'\n'+fs.readFileSync('stats.js','utf8')+'\nstatsWorker()',context)
const send=async data=>{
  await context.onmessage({data})
  if(context.last?.error)throw Error(context.last.error)
  return context.last
}
async function test(){
  const t=86400*20000
  const meta={ranges:{2024:[t,t+3*86400]},channels:[['dm','Name',''],['server','general','id']],guilds:{id:'Group'}}
  await send({meta})
  const data={m:[[t,0,'hello 👩🏽‍💻 🇨🇦 <:abc:123>',0],[t+3599,1,'HELLO https://example.com',1],
    [t+86400,0,'hi',0],[t+3*86400,0,'hi',0]],r:[[t,1,'abc']],v:[[t,1,12,120,4,10],[t+3600,1,12,60,2,0]],
    a:[[t,'id'],[t+3600,'id']],g:[[t,'Game',100,3600]],l:[[t+86400,'Game']],
    h:[[t,0,3],[t,1,1],[t+3600,1,1]]}
  await send({year:2024,payload:zlib.gzipSync(JSON.stringify(data)).toString('base64')})
  const base={start:20000,end:20003,query:'',has:'',servers:[],chats:[],week:[0,1,2,3,4,5,6],min:0,max:23}
  const run=async extra=>(await send({filter:{...base,...extra}})).stats
  const all=await run({})
  assert.equal(all.totals.m,4)
  assert.equal(all.totals.e,4)
  assert.equal(all.emojis[0][1],2)
  assert.equal(all.streak.n,2)
  assert.equal(all.burst,2)
  assert.equal(all.servers[0].days,1)
  assert.equal(all.calls[0].v,3)
  assert.equal(all.totals.c,1)
  assert.equal(all.gameDays,2)
  assert.equal(all.totals.g,60)
  assert.equal(all.chats.find(c=>c.kind==='dm').w,3)
  assert.equal(all.chats.find(c=>c.kind==='server').w,1)
  assert.equal(all.chats.reduce((n,c)=>n+c.w,0),all.totals.w)
  assert.equal(all.chats.find(c=>c.kind==='dm').o,3)
  assert.equal(all.totals.o,5)
  assert.equal((await run({chats:[1]})).totals.o,2)
  assert.equal((await run({servers:['id']})).totals.o,2)
  assert.equal((await run({min:22,max:0})).totals.o,4)
  assert.equal((await run({query:'hello'})).totals.o,0)
  assert.equal((await run({has:'files'})).totals.o,0)
  assert.equal((await run({query:'hi'})).chats[0].w,2)
  assert.equal((await run({kind:'dm'})).totals.m,3)
  assert.equal((await run({servers:['id']})).totals.m,1)
  assert.equal((await run({has:'files'})).totals.m,1)
  assert.equal((await run({query:'HELLO'})).totals.r,0)
  assert.equal((await run({query:'HELLO'})).totals.m,2)
  assert.equal((await run({min:22,max:0})).totals.v,2)
  assert.equal((await run({start:20001,end:20001})).totals.m,1)
  const messages=[[t,0,"I'm down!",0],[t+1,1,'count me in',0],[t+2,0,'I am dwn',0],
    [t+3,0,'I am not down',0],[t+4,1,'I am down with the flu',0],[t+5,0,'I am down?',0]]
  await send({year:2024,payload:zlib.gzipSync(JSON.stringify({...data,m:messages})).toString('base64')})
  const grouped=await run({})
  const down=grouped.phrases.find(group=>group.label==="I'm down")
  assert.equal(down.count,3)
  assert.equal(down.variantCount,3)
  assert.equal(grouped.monthlyPeople[0][1],0)
  assert.equal(grouped.monthlySecondary[0][1],'id')
  assert.equal((await run({kind:'server'})).phrases.find(group=>group.label==="I'm down").count,1)
  console.log('Worker checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
