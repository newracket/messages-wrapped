function statsWorker(){
  let meta
  const store=new Map(), D=86400
  const emojiRE=/\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*/gu
  const stop=new Set("of have it had an at i in my we our up out no is am was so are im i'm just for will you your you're that thats that's they how this it's like dont don't but what on can he his she if or do with all me and the to be from not as would were yeah its there".split(' '))
  const series=()=>({m:0,sent:0,got:0,w:0,f:0,e:0,r:0,a:0,links:0,reply:0})
  const count=(m,k)=>m.set(k,(m.get(k)||0)+1)
  const rank=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,250)
  function median(a){
    a.sort((a,b)=>a-b)
    return a.length?(a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2:null
  }
  function compute(f,summary=false,similarity=null){
    const totals=series(), days={}, hours=Array.from({length:24},series),week=Array.from({length:7},series)
    const chats=new Map(), selected=new Set(f.chats), words=new Map(),phrases=new Map(),emojis=new Map(),links=new Map(),reacts=new Map()
    const ours=[],theirs=[], previous=new Map(), active=new Set()
    const needle=f.query.trim().toLowerCase()
    let late=0,questions=0,caps=0,missing=0,maxLength=0
    const eligible=meta.channels.map(([kind],id)=>(!f.kind||kind===f.kind)&&(!selected.size||selected.has(id)))
    for(const [y,[lo,hi]] of Object.entries(meta.ranges)){
      if(lo>=(f.end+1)*D||hi<f.start*D)continue
      for(const [t,id,text,files,mine,service,tap,real,reply] of store.get(+y)){
        if(!eligible[id])continue
        const day=Math.floor(t/D), h=Math.floor(t/3600)%24, wd=(day+4)%7
        const valid=day>=f.start&&day<=f.end&&f.week.includes(wd)&&
          (f.min<=f.max?h>=f.min&&h<=f.max:h>=f.min||h<=f.max)&&
          (!f.service||(f.service==='carrier'?service!=='imessage':service===f.service))
        const [kind,name]=meta.channels[id]
        const turns=!summary&&!f.direction&&!needle&&!f.has&&kind==='dm'&&!tap
        if(!valid){if(turns)previous.delete(id);continue}
        if(f.direction&&(f.direction==='sent')!==!!mine)continue
        if(needle&&!text.toLowerCase().includes(needle))continue
        const em=text.match(emojiRE)||[]
        if((tap&&f.has&&f.has!=='tap')||(!tap&&f.has==='tap')||
          (f.has==='emoji'&&!em.length)||(f.has==='links'&&!/https?:\/\//i.test(text))||
          (f.has==='files'&&!files)||(f.has==='reply'&&!reply))continue
        if(similarity){if(mine&&!tap)similarity.add(text,id);continue}
        if(!chats.has(id))chats.set(id,{id,name,kind,...series(),dates:new Set(),ours:[],theirs:[]})
        const c=chats.get(id)
        function add(k,n=1){
          totals[k]+=n;c[k]+=n
          if(!summary){
            const d=days[day]??=series()
            d[k]+=n;hours[h][k]+=n;week[wd][k]+=n
          }
        }
        if(tap){add('r');count(reacts,tap);continue}
        add('m');add(mine?'sent':'got')
        c.dates.add(day);active.add(day)
        if(turns){
          const prev=previous.get(id)
          if(prev&&prev.mine!==mine&&real>=prev.real){
            const delta=real-prev.real
            if(mine){ours.push(delta);c.ours.push(delta)}
            else{theirs.push(delta);c.theirs.push(delta)}
          }
          previous.set(id,{real,mine})
        }
        if(files)add('f',files)
        if(reply)add('reply')
        if(!files&&!text)missing++
        if(h<6)late++
        if(text.includes('?'))questions++
        if(/[A-Z].*[A-Z].*[A-Z]/.test(text)&&!/[a-z]/.test(text))caps++
        maxLength=Math.max(maxLength,text.length)
        if(em.length)add('e',em.length)
        for(const e of em)count(emojis,e)
        const clean=text.replace(/https?:\/\/[^\s<>]+/gi,url=>{
          try{count(links,new URL(url).hostname.replace(/^www\./,''));add('links')}catch{}
          return ' '
        }).replace(emojiRE,' ').trim().toLowerCase()
        const tokens=clean.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[]
        add('w',tokens.length)
        if(summary)continue
        for(const word of tokens)if(word.length>1&&!stop.has(word)&&!/^\d+$/.test(word))count(words,word)
        if(tokens.length>=2&&tokens.length<=6&&clean.length<48)count(phrases,clean)
      }
    }
    if(similarity)return similarity.result()
    totals.a=active.size
    if(summary)return totals
    let prev=-1,n=0,streak=0,end
    for(const d of [...active].sort((a,b)=>a-b)){
      days[d].a=1
      n=d===prev+1?n+1:1;prev=d
      if(n>streak){streak=n;end=d}
    }
    const rows=[...chats.values()].map(({dates,ours,theirs,...c})=>({...c,days:dates.size,average:c.m?c.w/c.m:0,ourGap:median(ours),theirGap:median(theirs),samples:ours.length+theirs.length}))
    return {totals,days,hours,week,chats:rows,late,questions,caps,missing,maxLength,streak:{n:streak,end},
      ourGap:median(ours),theirGap:median(theirs),ourN:ours.length,theirN:theirs.length,
      words:rank(words),phrases:rank(phrases),links:rank(links),emojis:rank(emojis),reacts:rank(reacts)}
  }
  onmessage=async({data})=>{
    try{
      if(data.meta)meta=data.meta
      else if(data.payload){
        const bytes=Uint8Array.from(atob(data.payload),v=>v.charCodeAt(0))
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
        store.set(data.year,await new Response(stream).json())
        postMessage({ready:data.year})
      }else if(data.similarity){
        const {query,seq}=data.similarity
        try{
          const result=compute(data.filter,false,createMessageSimilarity(query))
          postMessage({similarity:{seq,result}})
        }catch{
          postMessage({similarity:{seq,result:{error:true}}})
        }
      }else{
        const stats=compute(data.filter)
        if(data.prev)stats.prev=compute(data.prev,true)
        postMessage({stats,seq:data.seq})
      }
    }catch(e){postMessage({error:String(e)})}
  }
}
