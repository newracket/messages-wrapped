const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),zlib=require('node:zlib')
const cx=vm.createContext({Blob,URL,Response,DecompressionStream,atob,postMessage:d=>cx.last=d})
vm.runInContext(fs.readFileSync('../shared/message-similarity.js','utf8')+'\n'+fs.readFileSync('stats.js','utf8')+'\nstatsWorker()',cx)
async function send(data){
  await cx.onmessage({data})
  if(cx.last?.error)throw Error(cx.last.error)
  return cx.last?.stats
}
async function test(){
  const t=20000*86400
  const records=[[t,0,'hey',0,1,'imessage','',t],[t+30,0,'what?',0,0,'imessage','',t+30],
    [t+31,0,'',0,1,'imessage','❤️',t+31],[t+60,0,'hi there 🎈',0,1,'imessage','',t+60,true],
    [t+200,1,'hi there 🎈',2,0,'imessage','',t+200],[t+86400,0,'a',0,0,'rcs','',t+86400]]
  await send({meta:{channels:[['dm','One'],['group','Many']],ranges:{2024:[t,t+86400]}}})
  await send({year:2024,payload:zlib.gzipSync(JSON.stringify(records)).toString('base64')})
  const run=f=>send({filter:{start:20000,end:20001,query:'',week:[0,1,2,3,4,5,6],min:0,max:23,service:'imessage',...f}})
  const a=await run({})
  assert.equal(a.totals.m,4)
  assert.equal(a.totals.sent,2)
  assert.equal(a.totals.got,2)
  assert.equal(a.totals.r,1)
  assert.equal(a.totals.w,6)
  assert.equal(a.totals.reply,1)
  assert.equal(a.ourGap,30)
  assert.equal(a.theirGap,30)
  assert.equal(a.totals.e,2)
  assert.equal((await run({direction:'sent'})).totals.w,3)
  assert.equal((await run({service:'carrier'})).totals.m,1)
  assert.equal((await run({service:''})).streak.n,2)
  assert.equal((await run({kind:'group'})).totals.f,2)
  assert.equal((await run({chats:[0]})).totals.m,3)
  assert.equal((await run({query:'HI'})).totals.m,2)
  assert.equal((await run({has:'tap'})).totals.m,0)
  const sample=[
    [t,0,'On my way',0,1,'imessage','',t],
    [t+1,0,'omw',0,0,'imessage','',t+1],
    [t+2,1,'heading over',0,1,'imessage','',t+2],
    [t+3,0,'be there soon',0,1,'rcs','',t+3],
    [t+4,0,'',0,1,'imessage','❤️',t+4]
  ]
  await send({year:2024,payload:zlib.gzipSync(JSON.stringify(sample)).toString('base64')})
  async function compare(filter){
    await send({similarity:{query:'on my way',seq:1},filter:{
      start:20000,end:20001,query:'',week:[0,1,2,3,4,5,6],min:0,max:23,service:'imessage',...filter
    }})
    return cx.last.similarity.result
  }
  const similar=await compare({})
  assert.equal(similar.examined,2)
  assert.equal(similar.matches,2)
  assert.equal(similar.exact,1)
  assert.equal((await compare({service:''})).matches,3)
  assert.equal((await compare({direction:'received'})).matches,0)
  console.log('Worker checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
