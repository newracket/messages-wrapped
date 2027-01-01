// This function runs in a worker so large years never block the controls.
function statsWorker() {
  const store = new Map()
  let meta
  const day = 86400
  const emojiRE = /<a?:(\w+):\d+>|(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)/gu
  const urlRE = /https?:\/\/[^\s<>]+/gi
  const stop = new Set(("i i'm im u ur just so this at are like that you my the what is me to but a an for we they them and or if it would was have as do of were in some there be he his her she then from not its it's can cant can't don't dont on out no yes that all ya yeah oh when how where now your you're more get up gonna got with will about why who which has had also only very really any been should their than our did does am idk one thats that's too still into by here gonna could there those would whos much even might these need i'll ill say so see think go want well cause i've i've i've ive").split(' '))
  const count = (map, key, n=1) => map.set(key,(map.get(key)||0)+n)
  const rank = (map, limit=250) => [...map].sort((a,b)=>b[1]-a[1]).slice(0,limit)
  const date = t => Math.floor(t/day)
  const hour = t => Math.floor(t/3600)%24
  const weekday = t => (date(t)+4)%7
  const normalizeEmoji = s => /^\w+$/.test(s) ? ':'+s+':' : s.replace(/\ufe0f/g,'')
  const series = () => ({m:0,v:0,e:0,a:0,w:0,f:0,r:0,g:0,l:0,s:0,c:0,b:0,o:0})
  function streak(days) {
    let prev=-2, run=0, max=0, end
    for (const i of [...days].sort((a,b)=>a-b)) {
      run = prev===i-1 ? run+1 : 1
      if(run>max){ max=run; end=i }
      prev=i
    }
    return {n:max,end}
  }
  function compute(f, summary=false, similarity=null){
    const from=f.start*day, until=(f.end+1)*day
    const ids=new Set(f.chats), gids=new Set(f.servers)
    const needle=f.query.trim().toLowerCase()
    const content=!!needle || !!f.has
    const hasScope=ids.size || gids.size || f.kind
    const eligible=meta.channels.map(([kind,title,gid],i)=>
      (!f.kind || f.kind===kind) && (!ids.size || ids.has(i)) && (!gids.size || gids.has(gid)))
    const valid=t=>t>=from && t<until && f.week.includes(weekday(t)) &&
      (f.min<=f.max ? hour(t)>=f.min && hour(t)<=f.max : hour(t)>=f.min || hour(t)<=f.max)
    const totals=series()
    const days={}, hours=Array.from({length:24},series), week=Array.from({length:7},series)
    const messages=new Set(), voiceDays=new Set(), gameDays=new Set()
    const servers=new Map(), chats=new Map(), calls=new Map(), games=new Map()
    const words=new Map(), phrases=new Map(), links=new Map(), emojis=new Map(), reacts=new Map()
    let first,last,longest, night=0, caps=0, questions=0, mentions=0, urls=0, chars=0, unknown=0, unnamed=0
    let burst=0, window=[], ptr=0, peakTime=0
    function add(t,k,n=1){
      totals[k]+=n
      if(summary)return
      const d=days[date(t)]??=series()
      d[k]+=n
      hours[hour(t)][k]+=n
      week[weekday(t)][k]+=n
    }
    function server(gid){
      if(!servers.has(gid))servers.set(gid,{id:gid,name:meta.guilds[gid]||'Server · '+gid.slice(-5),m:0,v:0,visits:new Set(),posted:new Set()})
      return servers.get(gid)
    }
    function chat(id){
      const [kind,name,gid]=meta.channels[id]
      if(!chats.has(id))chats.set(id,{id,name,gid,kind,m:0,w:0,v:0,o:0,posted:new Set()})
      return chats.get(id)
    }
    function game(name){
      if(!games.has(name))games.set(name,{name,g:0,l:0,sessions:new Set(),days:new Set()})
      return games.get(name)
    }
    for(const [year,range] of Object.entries(meta.ranges)){
      if(range[1]<from||range[0]>=until)continue
      const data=store.get(+year)
      for(const [t,id,text,files] of data.m){
        if(!valid(t)||!eligible[id]||(needle&&!text.toLowerCase().includes(needle)))continue
        const em=text.match(emojiRE)||[]
        if(f.has==='files'&&!files || f.has==='links'&&!/https?:\/\//i.test(text)||
          f.has==='emoji'&&!em.length||f.has==='mentions'&&!/<@[!&]?\d+>/.test(text))continue
        if(similarity){similarity.add(text,id);continue}
        add(t,'m');messages.add(date(t))
        add(t,'e',em.length)
        if(summary) continue
        const ch=chat(id)
        ch.m++; ch.posted.add(date(t))
        if(ch.gid){
          const s=server(ch.gid)
          s.m++;s.posted.add(date(t))
        }
        if(hour(t)<6)night++
        if(files)add(t,'f',files)
        if(text.includes('?'))questions++
        if(/<@[!&]?\d+>/.test(text))mentions++
        if(/[A-Z].*[A-Z].*[A-Z]/.test(text)&&!/[a-z]/.test(text))caps++
        chars+=[...text].length
        if(text || files){
          if(!first)first=[t,id,text]
          last=[t,id,text]
          if(!longest||text.length>longest[2].length)longest=last
        }
        window.push(t)
        while(window[ptr]<=t-3600)ptr++
        if(window.length-ptr>burst){burst=window.length-ptr;peakTime=t}
        for(const e of em)count(emojis,normalizeEmoji(e.replace(/^<a?:(\w+):\d+>$/, '$1')))
        const clean=text.replace(urlRE,url=>{
          try{count(links,new URL(url).hostname.replace(/^www\./,''));urls++}catch{}
          return ' '
        }).replace(/<[^<>]*\d+>/g,' ').replace(emojiRE,' ').trim().toLowerCase()
        const tokens=clean.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[]
        ch.w+=tokens.length
        add(t,'w',tokens.length)
        for(const word of tokens)if(word.length>1&&!stop.has(word)&&!/^\d+$/.test(word))count(words,word)
        if(tokens.length>=2&&tokens.length<=6&&clean.length<48)count(phrases,clean)
      }
      if(similarity)continue
      if(!content)for(const [t,id,e] of data.r){
        if(!valid(t)||!eligible[id])continue
        add(t,'r');add(t,'e')
        if(!e){unknown++;continue}
        count(emojis,normalizeEmoji(e));count(reacts,normalizeEmoji(e))
      }
      if(!content)for(const [t,id,index,sec,speak,listen] of data.v){
        if(!valid(t)||!eligible[id])continue
        add(t,'v',sec/60)
        if(summary)continue
        add(t,'s',speak/60);add(t,'b',listen/60)
        voiceDays.add(date(t))
        if(!calls.has(index)){
          calls.set(index,{t,id,v:0})
          add(t,'c')
        }
        calls.get(index).v+=sec/60
        const ch=chat(id)
        ch.v+=sec/60
        if(ch.gid)server(ch.gid).v+=sec/60
      }
      if(summary)continue
      if(!content)for(const [t,id,opens] of data.h||[]){
        if(!opens||!valid(t)||!eligible[id])continue
        chat(id).o+=opens
        add(t,'o',opens)
      }
      if(!content&&!ids.size&&(!f.kind||f.kind==='server'))for(const [t,gid] of data.a){
        if(valid(t)&&(!gids.size||gids.has(gid)))server(gid).visits.add(date(t))
      }
      if(!content&&!hasScope){
        for(const [t,name,index,seconds] of data.g){
          if(!valid(t))continue
          gameDays.add(date(t))
          const item=game(name)
          if(index!==-1)item.sessions.add(index)
          item.days.add(date(t));item.g+=seconds/60
          add(t,'g',seconds/60)
        }
        for(const [t,name] of data.l){
          if(!valid(t))continue
          gameDays.add(date(t));add(t,'l')
          if(!name){unnamed++;continue}
          const item=game(name)
          item.days.add(date(t));item.l++
        }
      }
    }
    if(similarity)return similarity.result()
    totals.a=messages.size
    if(summary)return totals
    for(const d of messages) days[d].a=1
    const entries=map=>[...map.values()].map(({visits,posted,...x})=>({...x,days:visits?.size||0,posted:posted.size}))
    return {totals,days,hours,week,first,last,longest,night,caps,questions,mentions,urls,chars,unknown,unnamed,
      burst,peakTime,streak:streak(messages),voiceDays:voiceDays.size,gameDays:gameDays.size,
      gameStreak:streak(gameDays),voiceStreak:streak(voiceDays),
      words:rank(words),phrases:rank(phrases),links:rank(links),emojis:rank(emojis),reacts:rank(reacts),
      chats:entries(chats),servers:entries(servers),calls:[...calls.values()].sort((a,b)=>b.v-a.v),
      games:[...games.values()].map(x=>({...x,days:x.days.size,sessions:x.sessions.size}))}
  }
  onmessage=async ({data})=>{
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
