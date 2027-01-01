;(function(){
'use strict'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const paths={
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l5-5 4 4 5-6 4 4M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v6M12 7v.3',
  lock:'M6 10h12q2 0 2 2v8q0 2-2 2H6q-2 0-2-2v-8q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 15v2',
  play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  calendar:'M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2M7 3v4m10-4v4M3 10h18',
  down:'m6 9 6 6 6-6',right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',
  filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0M17 17a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  Overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  Messages:'M21 11.5a9 9 0 0 1-13 8L3 21l1.4-5a9 9 0 1 1 16.6-4.5ZM8 10h8M8 14h5',
  Social:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0M16 3a4 4 0 0 1 0 8m1 3q5 1 5 7',
  Voice:'M3 15v-3a9 9 0 0 1 18 0v3M3 14q0-1 2-1h3v8H5q-2 0-2-2zM21 14q0-1-2-1h-3v8h3q2 0 2-2z',
  Gaming:'M8 6h8q4 0 5 5l1 6q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-6q1-5 5-5M6 11h4M8 9v4M15 12h.3M18 10h.3',
  x:'M6 6l12 12M6 18 18 6', chart:'M3 18l6-7 4 4 8-10M16 5h5v5',
  trophy:'M7 3h10v7a5 5 0 0 1-10 0ZM7 5H3q0 6 4 6m10-6h4q0 6-4 6m-5 4v5m-4 1h8',
  up:'M5 17 18 4M5 4h13v13',fall:'M5 5l13 13M5 18h13V5',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  arrow:'M3 12h18m-6-6 6 6-6 6',pause:'M7 5h3v14H7zM15 5h3v14h-3z'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${k==='play'||k==='pause'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const num=v=>Math.round(v).toLocaleString('en-US')
const pct=(v,t)=>t?Math.round(v/t*100)+'%':'—'
const range=n=>Array.from({length:n},(_,i)=>i)
const D=86400
const iso=t=>new Date(t*1000).toISOString().slice(0,10)
const day=s=>Math.floor(Date.parse(s)/86400000)
const format=(t,year=false)=>new Date(t*1000).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:year?'numeric':undefined})
const clock=h=>(h%12||12)+(h<12?' AM':' PM')
const dateLabel=t=>format(t,true)+' · '+new Date(t*1000).toLocaleTimeString('en-US',{timeZone:'UTC',hour:'numeric',minute:'2-digit'})
const week=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const peak=a=>a.indexOf(Math.max(...a))
const archive=window.archive
const modal=$('#modal')
const fail=()=>{$('#status').hidden=false;$('#status').textContent='Could not read the local archive. Open index.html in a recent browser and make sure the private folder is beside it. Run python3 build.py to rebuild the files.'}
if(!archive) {fail();throw Error('Archive missing')}
const years=Object.keys(archive.ranges).reverse()
const lastYear=years[0]
const lo=Math.floor(archive.ranges[years.at(-1)][0]/D),hi=Math.floor(archive.ranges[lastYear][1]/D)
const bounds=y=>y==='all'?[lo,hi]:[Math.max(lo,day(y+'-01-01')),Math.min(hi,day(y+'-12-31'))]
const defaults=()=>({kind:'',servers:[],chats:[],query:'',has:'',week:range(7),min:0,max:23})
let year=lastYear, tab='Overview', filter={...defaults(),start:bounds(year)[0],end:bounds(year)[1]}
let stats, seq=0, metric='m', interval='auto', ranks=[], frames=[], frame=0, timer, paused
const worker=new Worker(URL.createObjectURL(new Blob([createPhraseCounter.toString(),'\n',createMonthlyLeaders.toString(),'\n('+statsWorker.toString()+')()'],{type:'text/javascript'})))
worker.postMessage({meta:archive})
const jobs={}
window.loadYear=(year,payload)=>worker.postMessage({year,payload})
function load(y){
  if(!jobs[y])jobs[y]=new Promise((resolve,reject)=>{
    const tag=document.createElement('script')
    tag.src='private/'+y+'.js'
    tag.onerror=reject
    tag.ready=resolve
    tag.id='y'+y
    document.head.append(tag)
  })
  return jobs[y]
}
worker.onerror=fail
worker.onmessage=({data})=>{
  if(data.error){console.error(data.error);fail();return}
  if(data.ready){$('#y'+data.ready).ready();return}
  if(data.seq!==seq)return
  stats=data.stats
  $('#status').hidden=true
  $('#output').hidden=false
  $('#summary').disabled=$('#play').disabled=false
  render()
}
const opt=(val,name,sel)=>`<option value="${esc(val)}" ${String(sel)===String(val)?'selected':''}>${esc(name)}</option>`
$('#year').innerHTML=years.map(y=>opt(y,y,year)).join('')+opt('all','All time')+opt('custom','Custom dates')
$('#user').textContent=archive.user
const avatarImage=$('#avatar-image')
avatarImage.addEventListener('load',()=>{avatarImage.parentElement.hidden=false})
if(avatarImage.complete&&avatarImage.naturalWidth)avatarImage.parentElement.hidden=false
$('#year').onchange=e=>{
  if(e.target.value==='custom'){$('#year').value=year;openFilters(true);return}
  year=e.target.value;interval='auto'
  ;[filter.start,filter.end]=bounds(year)
  refresh()
}
function refresh(){
  const id=++seq
  $('#summary').disabled=$('#play').disabled=true
  $('#output').hidden=true
  $('#status').hidden=false
  $('#status').textContent='Reading your archive…'
  const label=year==='all'?'All time':year==='custom'?'Custom':year
  $('#yearText').textContent=label
  $('#year').value=year
  $('#coverage').textContent=format(filter.start*D,true)+' – '+format(filter.end*D,true)
  chips()
  const prev=years.includes(String(+year-1))?{...filter,start:bounds(+year-1)[0],end:Math.min(day((+year-1)+iso(filter.end*D).slice(4)),bounds(+year-1)[1])}:null
  const needed=years.filter(y=>[filter,prev].some(f=>f&&archive.ranges[y][0]<(f.end+1)*D&&archive.ranges[y][1]>=f.start*D))
  Promise.all(needed.map(load)).then(()=>{if(seq===id)worker.postMessage({seq,filter,prev})}).catch(fail)
}
const content=()=>!!(filter.query||filter.has)
const scoped=()=>!!(filter.servers.length||filter.chats.length||filter.kind)
const names={dm:'DMs',group:'Group chats',server:'Servers',files:'Attachments',mentions:'Mentions',emoji:'Emoji',links:'Links'}
const guild=id=>archive.guilds[id]||'Server · '+id.slice(-5)
function chips(){
  const list=[]
  const add=(s,keys)=>list.push([s,keys])
  const f=filter
  if(year==='custom')add(format(f.start*D,true)+' – '+format(f.end*D,true),['dates'])
  if(f.kind)add(names[f.kind],['kind'])
  if(f.query)add('“'+f.query+'”',['query'])
  if(f.has)add(names[f.has],['has'])
  if(f.servers.length)add(f.servers.length>1?f.servers.length+' servers':guild(f.servers[0]),['servers'])
  if(f.chats.length)add(f.chats.length>1?f.chats.length+' chats':archive.channels[f.chats[0]][1],['chats'])
  if(f.week.length!==7)add(f.week.map(i=>week[i]).join(', '),['week'])
  if(f.min||f.max!==23)add(clock(f.min)+' – '+clock(f.max).replace(' ',':59 '),['min','max'])
  $('#badge').textContent=list.length||''
  $('#chips').innerHTML=list.length?list.map(([s],i)=>`<button data-chip="${i}"><span>${esc(s)}</span>${icon('x')}</button>`).join('')+'<button id="clear">Clear all</button>':''
  $$('[data-chip]').forEach(el=>el.onclick=()=>{
    for(const key of list[el.dataset.chip][1]){
      if(key==='dates'){year=lastYear;[filter.start,filter.end]=bounds(year)}
      else filter[key]=defaults()[key]
    }
    refresh()
  })
  if($('#clear'))$('#clear').onclick=()=>{
    if(year==='custom')year=lastYear
    filter={...defaults(),start:bounds(year)[0],end:bounds(year)[1]}
    refresh()
  }
}
const tabs=['Overview','Messages','Monthly','Social','Voice','Gaming']
$('#tabs').innerHTML=WrappedUI.tabs(tabs)
const dashboardHistory=createDashboardHistory(previous=>{
  ;({tab,metric,interval,year,filter}=previous)
  refresh()
})
function rememberView(){
  dashboardHistory.push({tab,metric,interval,year,filter:structuredClone(filter)})
}
const leaderCharts=createLeaderCharts((kind,id,month)=>{
  rememberView()
  const [start,end]=monthDayBounds(month)
  filter.start=Math.max(filter.start,start)
  filter.end=Math.min(filter.end,end)
  year='custom'
  filter.kind=''
  filter.chats=kind==='server'?[]:[id]
  filter.servers=kind==='server'?[id]:[]
  tab='Messages'
  metric='m'
  refresh()
})
function setTab(t){
  if(t===tab)return
  rememberView()
  tab=t;metric=({Voice:'v',Gaming:'g'})[tab]||'m';interval='auto'
  render()
}
$$('[data-tab]').forEach(b=>b.onclick=()=>{if(stats)setTab(b.dataset.tab)})
const colors=['#aa91ff','#55dfce','#ff92bd','#ffc36b']
const sprites=[
 ['   aaaaaaaa   ',' aahhhhhhhhaa ',' ahhhhhhhhhha ','ahhhhaaaaaaaha','ahaaaaaaaaaaha','aaaawawawaaaaa','aaaawawawaaaaa','aaaaaaaaaaaaaa','aaaaaaaaaaaaaa',' aaaaaaaaaaaa ','  aaaaaaaaab  ','  aaabbbbb    ','  ab          '],
 ['     aaaa     ','   aahhhhaa   ','  ahhaaaahha  ',' ahha    ahha ',' aha      aha ','aha        aha','ahaa      aaha','ahhaa    aahha','ahhaa    aahha','ahhaa    aahha','aaaab    baaaa',' aaa      aaa ','  bb      bb  '],
 ['    aaaaaa    ','  aahhhhhhaa  ',' ahhaaaaaaaha ',' ahaaaaaaaaha ','ahaaaaaaaaaaha','ahaddaaaaddaha','aaaddaaaaddaaa','aaaaaaaaaaaaaa','aahdaaaaaadahh',' aaaaddddaaaa ',' aaaaaaaaaaaa ','  aabbbbbbaa  ','    bbbbbb    '],
 ['      aa      ','      aha     ','     ahha     ','    ahhhaa a  ','  a ahhhha aa ','  aahhhhahhaa ',' ahhhhhhhhhhaa',' ahhhhhwhhhhaa','ahhhhhwwahhhaa','ahhhawwwwhhhaa',' ahhawwwwwhaa ','  aahwwwwhaa  ','    aaaaaa    ']
]
function sprite(i){
  const pal={a:colors[i],h:['#d4c5ff','#b1fff1','#ffc6de','#ff914a'][i],b:['#8464e1','#38aeaa','#d75c9b','#eb6935'][i],w:['#332657','white','white','#fff297'][i],d:'#411d49'}
  return '<svg class="pixel" aria-hidden="true" viewBox="0 0 14 14" shape-rendering="crispEdges">'+sprites[i].map((row,y)=>[...row].map((v,x)=>v===' '?'':`<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[v]}"/>`).join('')).join('')+'</svg>'
}
const labels={m:'Messages',v:'Voice minutes',e:'Emojis',a:'Active days',w:'Words',g:'Game minutes',r:'Reactions',l:'Launches',f:'Attachments',s:'Minutes speaking',c:'Connections',b:'Minutes listening',o:'Chat opens'}
function series(key,n){
  const span=filter.end-filter.start+1
  const points=range(Math.min(n,span)).fill(0)
  for(const [d,row] of Object.entries(stats.days))points[Math.floor((+d-filter.start)*points.length/span)]+=row[key]
  return points
}
function curve(points){
  let path='M'+points[0]
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i], [px,py]=points[i-1], h=(x-px)*.4
    path+=' C'+(px+h)+','+py+' '+(x-h)+','+y+' '+x+','+y
  }
  return path
}
function spark(key,i){
  const data=series(key,21),max=Math.max(1,...data)
  const path=curve(data.map((v,j)=>[j*90/Math.max(1,data.length-1),31-26*v/max]))
  return `<svg class="sparkline" viewBox="0 0 90 38" aria-hidden="true" preserveAspectRatio="none"><defs><linearGradient id="g${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${colors[i]}" stop-opacity=".36"/><stop offset="1" stop-color="${colors[i]}" stop-opacity="0"/></linearGradient></defs><path d="${path} L90,38 H0Z" fill="url(#g${i})"/><path d="${path}" fill="none" stroke="${colors[i]}" stroke-width="2.1" stroke-linecap="round"/></svg>`
}
function cards(items){
  return '<div class="cards">'+items.map(([title,key,override,detail],i)=>{
    const value=override??stats.totals[key],p=stats.prev?.[key],delta=p?Math.round((value-p)*100/p):null
    const comparison=delta!==null&&override==null?`<span class="delta ${delta<0?'negative':''}">${delta?icon(delta>0?'up':'fall'):''}${Math.abs(delta)}%</span> vs ${+year-1}`:detail
    return WrappedUI.card({title,value:num(value),detail:comparison||labels[key],accent:'#87aef7',chart:spark(key,i)})
  }).join('')+'</div>'
}
const panel=(title,body,action='',cls='',symbol='')=>WrappedUI.panel(title,body,{actions:action,className:cls,icon:symbol?icon(symbol):''})
const select=(id,items,sel)=>`<label class="select small"><select aria-label="${id}" id="${id}">${items.map(([v,t])=>opt(v,t,sel)).join('')}</select>${icon('down')}</label>`
const tip=(s)=>`data-tip="${esc(s)}"`
const empty=s=>`<div class="empty">${esc(s)}</div>`
function activity(){
  const span=filter.end-filter.start+1
  const size=interval==='auto'?(span>800?'month':span>75?'week':'day'):interval
  const groups=[]
  for(let i=filter.start;i<=filter.end;i++){
    const month=iso(i*D).slice(0,7)
    if(!groups.length || size==='day' || (size==='week'&&(i-filter.start)%7===0) ||
      (size==='month'&&groups.at(-1).month!==month)) groups.push({start:i,end:i,month,v:0})
    groups.at(-1).v+=stats.days[i]?.[metric]||0
    groups.at(-1).end=i
  }
  const data=groups.map(d=>d.v)
  const raw=Math.max(...data,4)/4,unit=10**Math.floor(Math.log10(raw))
  const step=Math.ceil(raw/unit)*unit
  const max=step*4
  const x=i=>groups.length===1?300:i*600/(groups.length-1)
  const y=v=>174*(1-v/max)
  const p=curve(data.map((v,i)=>[x(i),y(v)]))
  const idx=peak(data)
  const items=tab==='Voice'?['v','s','c','b']:tab==='Gaming'?['g','l']:['m','e','w','f',...(content()?[]:['v','r','o'])]
  const id='area'
  const axis=range(5).map(i=>`<div class="gridline" style="top:${i*25}%"><span>${num((4-i)*step)}</span></div>`).join('')
  const svg=`<svg viewBox="0 0 600 174" preserveAspectRatio="none" class="plot"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#9671ff" stop-opacity=".55"/><stop offset="1" stop-color="#9671ff" stop-opacity=".01"/></linearGradient></defs><path d="${p} V174H0Z" fill="url(#${id})"/><path d="${p}" fill="none" stroke="#ac92ff" stroke-width="2.8" vector-effect="non-scaling-stroke"/></svg>`
  const wholeYear=span>300&&span<367&&iso(filter.start*D).endsWith('-01-01')
  const ticks=range(wholeYear?new Date(filter.end*D*1000).getUTCMonth()+1:Math.min(groups.length,7)).map((v,i,a)=>{
    const j=Math.round(v*(groups.length-1)/Math.max(a.length-1,1))
    const t=new Date(groups[j].start*D*1000)
    if(wholeYear)return '<span style="left:'+i*100/(a.length-1)+'%">'+months[i]+'</span>'
    return `<span style="left:${x(j)/6}%">${span>730?months[t.getUTCMonth()]+" ’"+String(t.getUTCFullYear()).slice(2):span>280?months[t.getUTCMonth()]:format(groups[j].start*D)}</span>`
  }).join('')
  const hotspots=groups.map(({start,end,v},i)=>{
    const label=(format(start*D,span>366)+(start!==end?' – '+format(end*D,span>366):''))
    return `<button class="spot ${i===idx?'best':''}" ${tip(label+' · '+num(v)+' '+labels[metric].toLowerCase())} aria-label="Filter to ${label}" data-start="${start}" data-end="${end}" style="left:${x(i)/6}%;width:${100/Math.max(1,groups.length-1)}%;--level:${y(v)/1.74}%"></button>`
  }).join('')
  const actions=select('Metric',items.map(k=>[k,labels[k]]),metric)+select('Interval',[['day','Daily'],['week','Weekly'],['month','Monthly']],size)
  return panel('Activity',`<div class="graph">${axis}${svg}${hotspots}<div class="ticks">${ticks}</div></div>`,`<div class="options">${actions}</div>`,'activity','chart')
}
const initials=name=>(name.match(/[\p{L}\p{N}]+/gu)||['?']).slice(0,2).map(s=>[...s][0]).join('').toUpperCase()
function rows(items,large=false){
  return items.map(([name,value,type,sub,action],i)=>{
    const a=action?`data-${action[0]}="${esc(action[1])}"`:''
    const tag=action?'button':'div'
    const badge=type==='emoji'&&!name.startsWith(':')?`<span class="emoji">${esc(name)}</span>`:type&&type!=='emoji'?`<span class="circle ${type}" style="--h:${[263,175,335,214,39,280][i%6]}">${esc(initials(name))}</span>`:''
    return `<${tag} class="rank" ${a}><span class="pos">${i+1}</span>${badge}<span class="rname" title="${esc(name)}">${type==='emoji'&&badge?'<span class="bar" style="width:'+Math.max(3,100*parseInt(value.replaceAll(',',''))/parseInt(items[0][1].replaceAll(',','')))+'%"></span>':esc(name)}${sub?'<small>'+esc(sub)+'</small>':''}</span><span class="rval">${esc(value)}</span></${tag}>`
  }).join('')
}
function ranking(title,items,description='',symbol='',limit=5){
  const index=ranks.push({title,items,description})-1
  const view=items.length>limit?`<button class="text-btn" data-rank="${index}">View all ${icon('right')}</button>`:''
  return panel(title,(description?`<p class="caption">${esc(description)}</p>`:'')+(items.length?'<div class="list">'+rows(items.slice(0,limit))+'</div>':empty('No records in this selection.')),view,'ranking',symbol)
}
function servers(key='days'){
  const title=key==='days'?'Top servers':key==='v'?'Voice by server':'Servers by messages'
  return ranking(title,stats.servers.filter(s=>s[key]).sort((a,b)=>b[key]-a[key]||b.m-a.m).map(s=>
    [s.name,num(s[key])+({v:' min',m:'',days:' days'})[key],'server',null,['guild',s.id]]),'',key==='days'?'trophy':'')
}
function conversationRanking(key='m'){
  const voice=key==='v'
  return ranking(voice?'Voice destinations':'Top conversations',stats.chats.filter(c=>c[key]).sort((a,b)=>b[key]-a[key]).map(c=>[
    (c.kind==='server'?'# ':'')+c.name,voice?duration(c.v):num(c.m)+' msgs','chat',
    [c.gid?guild(c.gid):'',voice?'':conversationKinds[c.kind],voice?'':num(c.w)+' words'].filter(Boolean).join(' · '),['chat',c.id]
  ]))
}
// Keep sorting local to this list. Rows always use the dashboard's current filters.
const conversationMetrics={w:'Words',m:'Messages',average:'Words / msg',o:'Opens',v:'Voice time'}
const conversationKinds={dm:'DM',group:'Group chat',server:'Server channel',other:'Other'}
function duration(minutes){
  if(!minutes)return '—'
  if(minutes<1)return Math.max(1,Math.round(minutes*60))+'s'
  const n=Math.round(minutes)
  return n>=60?Math.floor(n/60)+'h '+n%60+'m':n+'m'
}
let chatOrder='w'
function conversationPanel(){
  const metrics=Object.entries(conversationMetrics).filter(([k])=>!content()||['w','m','average'].includes(k))
  if(!metrics.some(([k])=>k===chatOrder))chatOrder='w'
  const kinds=[['','All chats'],['dm','DMs'],['group','Group chats'],['server','Channels'],['other','Other']]
  const tools=`<div class="chat-tools">
    <input id="chat-search" type="search" aria-label="Search conversations" placeholder="Find a conversation…">
    ${select('chat-kind',kinds.filter(([k])=>!k||stats.chats.some(c=>c.kind===k)),'')}
    ${select('chat-sort',metrics.map(([k,v])=>[k,'Sort by '+v.toLowerCase()]),chatOrder)}
  </div>`
  const help=content()?'Counts include only matching messages you sent. Clear message filters to see voice time and opens.':
    'Word counts cover your sent messages. A dash means no voice time was recorded.'
  const body=`<div class="chat-intro">${help} Select a conversation to explore its top words.</div>
    <div id="conversation-list"></div>
    <div class="chat-foot"><span id="chat-count" aria-live="polite"></span><div>
    <button id="chat-prev" aria-label="Previous conversations">${icon('left')}</button>
    <button id="chat-next" aria-label="Next conversations">${icon('right')}</button></div></div>`
  return panel('Conversations',body,tools,'conversations','Messages')
}
function bindConversations(){
  const search=$('#chat-search'),kind=$('#chat-kind'),order=$('#chat-sort')
  kind.setAttribute('aria-label','Conversation type')
  order.setAttribute('aria-label','Sort conversations by')
  const chats=stats.chats.map(c=>{
    const sub=c.gid?guild(c.gid):conversationKinds[c.kind]
    return {...c,sub,average:c.m?c.w/c.m:0,search:(c.name+' '+sub).toLowerCase()}
  })
  const pageSize=8
  let page=0
  function draw(){
    const needle=search.value.trim().toLowerCase().replace(/^#\s*/,'')
    const list=chats.filter(c=>(!kind.value||c.kind===kind.value)&&c.search.includes(needle))
      .sort((a,b)=>b[chatOrder]-a[chatOrder]||b.w-a.w||b.m-a.m||a.name.localeCompare(b.name))
    const start=page*pageSize, end=Math.min(start+pageSize,list.length)
    const keys=[...order.options].map(o=>o.value)
    const values=(c,k)=>{
      if(k==='v')return duration(c[k])
      if(k==='average')return c.m?c.average.toFixed(1):'—'
      return num(c[k])
    }
    const headings=keys.map(k=>`<th scope="col" ${k===chatOrder?'aria-sort="descending"':''}>${conversationMetrics[k]}</th>`).join('')
    const body=list.slice(start,end).map((c,i)=>{
      const title=(c.kind==='server'?'# ':'')+c.name
      const cells=keys.map(k=>`<td data-label="${conversationMetrics[k]}" class="${chatOrder===k?'accent':''}">${values(c,k)}</td>`).join('')
      return `<tr><th scope="row"><button data-chat="${c.id}" title="${esc(title)} · ${esc(c.sub)}">
        <span class="circle ${c.kind==='server'?'server':'chat'}" style="--h:${[263,175,335,214,39,280][i%6]}">${esc(initials(c.name))}</span>
        <span class="rname">${esc(title)}<small>${esc(c.sub)}</small></span></button></th>${cells}</tr>`
    }).join('')
    $('#conversation-list').innerHTML=list.length?`<table aria-label="Conversation statistics"><thead><tr><th scope="col">Conversation</th>${headings}</tr></thead><tbody>${body}</tbody></table>`:empty('No conversations match this selection.')
    $('#chat-count').textContent=list.length?`${num(start+1)}–${num(end)} of ${num(list.length)}`:'0 conversations'
    $('#chat-prev').disabled=!page
    $('#chat-next').disabled=end>=list.length
  }
  search.oninput=kind.onchange=order.onchange=()=>{page=0;chatOrder=order.value;draw()}
  function move(step){
    page+=step
    draw()
    if($('.conversations').getBoundingClientRect().top<0) $('.conversations').scrollIntoView()
  }
  $('#chat-prev').onclick=()=>move(-1)
  $('#chat-next').onclick=()=>move(1)
  draw()
}

function top(title,key,desc='',emoji=false){
  return ranking(title,stats[key].map(([n,v])=>[n,num(v),emoji?'emoji':'']),desc)
}
function facts(title,list){
  return panel(title,list.map(([k,v])=>`<div class="fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join(''))
}
function bars(title,key,hours){
  const data=(hours?stats.hours:stats.week).map(s=>s[key])
  const value=Math.max(...data)
  return panel(title,`<div class="bars">${data.map((n,i)=>`<button ${tip((hours?clock(i):week[i])+' · '+num(n)+' '+labels[key].toLowerCase())} data-${hours?'hour':'weekday'}="${i}" aria-label="Filter to ${hours?clock(i):week[i]}" style="--height:${value?n/value*100:0}%;--tone:${n===value?'#c3afff':'#7156be'}"><span>${hours?(i%4?'':clock(i).replace(' ','')):week[i]}</span></button>`).join('')}</div>`,`<b class="accent">${value?(hours?clock(peak(data)):week[peak(data)]):'—'}</b>`)
}
function heat(key){
  const start=filter.start,span=filter.end-start+1
  const years=span>420
  const size=years?30:1
  const cells=range(Math.ceil(span/size)).map(i=>{
    const d=start+i*size
    let n=0
    for(let j=0;j<size;j++)n+=stats.days[d+j]?.[key]||0
    return [d,n]
  })
  const max=Math.max(1,...cells.map(x=>x[1]))
  const blocks=cells.map(([d,n])=>{
    const end=Math.min(filter.end,d+size-1)
    const label=format(d*D,true)+(years?' – '+format(end*D,true):'')+' · '+num(n)+' '+labels[key].toLowerCase()
    return `<button data-start="${d}" data-end="${end}" aria-label="${esc(label)}" ${tip(label)} style="--level:${n?.16+.84*Math.sqrt(n/max):0}"></button>`
  }).join('')
  return panel(years?'30-day activity':'Daily activity',`<div class="heat" style="--columns:${Math.ceil((cells.length+(years?0:(start+4)%7))/7)}">${years?'':'<span></span>'.repeat((start+4)%7)}${blocks}</div>`,`<span class="caption">${labels[key]} · ${format(start*D,true)} – ${format(filter.end*D,true)}</span>`,'calendar')
}
const split=WrappedUI.split
function render(){
  const s=stats,t=s.totals
  ranks=[]
  leaderCharts.clear()
  WrappedUI.selectTab($('#tabs'),tab)
  if(content()&&!['m','w','e','f'].includes(metric)&&tab!=='Voice'&&tab!=='Gaming')metric='m'
  let html=''
  const visits=!content()&&!filter.chats.length&&(!filter.kind||filter.kind==='server')
  const messaging=()=>cards([['Messages sent','m',null,'Total sent'],['Words typed','w',null,'Across messages'],['Emojis used','e',null,'In messages'],['Active days','a',null,'Days you sent messages']])
  const streak=s.streak.n?num(s.streak.n)+' days':'—'
  const habits=()=>facts('Chat habits',[
    ['Longest streak',streak],['Most messages in an hour',num(s.burst)],
    ['Busiest day',t.m?format(+Object.keys(s.days).sort((a,b)=>s.days[b].m-s.days[a].m)[0]*D,true):'—'],
    ['Messages per active day',t.a?num(t.m/t.a):'—'],['After midnight (12–6 AM)',pct(s.night,t.m)]])
  if(content()&&tab!=='Gaming')html+='<p class="notice">Message filters exclude reactions, server visits, opens and voice activity.</p>'
  if(tab==='Overview'){
    html+=content()?messaging():cards([['Messages sent','m',null,'Total sent'],['Voice minutes','v',null,num(t.v/60)+' hours connected'],['Emojis used','e',null,'Including reactions'],['Active days','a',null,'Days you sent messages']])
    const showServerDays=visits&&s.servers.some(x=>x.days)
    const showServers=s.servers.some(x=>x.m)
    html+=split(activity(),showServerDays?servers():showServers?servers('m'):conversationRanking(),true)
    html+=split(habits(),top('Favorite emojis','emojis','',true))
    html+=heat('m')+split(bars('Peak hours','m',true),bars('Busiest weekdays','m',false))
    if(showServerDays||showServers)html+=conversationRanking()
  }
  if(tab==='Messages'){
    const words=split(phraseGroupsPanel(s.phrases),top('Top words','words','Common filler words excluded'))
    html+=messaging()
    if(filter.chats.length===1)html+=conversationPanel()+words+split(activity(),habits(),true)
    else html+=split(activity(),habits(),true)+conversationPanel()+words
    html+=split(top('Favorite emojis','emojis','',true),top('Top reactions','reacts','',true))
    html+=split(facts('Your writing',[
      ['Characters typed',num(s.chars)],['Words per message',t.m?(t.w/t.m).toFixed(1):'—'],
      ['Questions',num(s.questions)],['ALL CAPS messages',num(s.caps)],['Messages with mentions',num(s.mentions)],
      ['Attachments',num(t.f)],['Links shared',num(s.urls)]
    ]),top('Most linked sites','links'))
    html+=heat('m')+split(bars('Peak hours','m',true),bars('Busiest weekdays','m',false))
    if(t.m)html+=panel('Time capsule',['first','longest','last'].map(k=>{
      const [ts,id,text]=s[k]||[]
      return ts?`<details><summary>${k[0].toUpperCase()+k.slice(1)} message <small>${dateLabel(ts)}</small></summary><p>${esc(text||'[Attachment]')}</p><small>${esc(archive.channels[id][1])}</small></details>`:''
    }).join(''))
  }
  if(tab==='Monthly'){
    html+=leaderCharts.markup('people','Top person by month','Direct messages you sent to each person.',s.monthlyPeople,id=>archive.channels[id][1],'person')
    html+=leaderCharts.markup('servers','Top server by month','Messages you sent in each server.',s.monthlySecondary,guild,'server')
  }
  if(tab==='Social'){
    html+=conversationPanel()
    const by=k=>s.chats.filter(c=>c.kind===k&&c.m),total=k=>by(k).reduce((n,c)=>n+c.m,0)
    html+=split(facts('Your circles',[['DM conversations',by('dm').length],['Group chats',by('group').length],['Servers posted in',s.servers.filter(x=>x.m).length],['Channels posted in',by('server').length],['Reactions added',num(t.r)]]),
      facts('Where you posted',['dm','group','server'].map(k=>[names[k],num(total(k))+' · '+pct(total(k),t.m)]).concat([['Most active DM',by('dm').sort((a,b)=>b.posted-a.posted)[0]?.name||'—'],['Servers visited',visits?s.servers.filter(x=>x.days).length:'—']])))
    html+=split(conversationRanking(),servers('m'))
    if(visits)html+=split(servers(),servers('v'))
    html+=ranking('Days posting in each server',s.servers.filter(x=>x.posted).sort((a,b)=>b.posted-a.posted).map(x=>[x.name,x.posted+' days','server',null,['guild',x.id]]))
  }
  if(tab==='Voice'&&!content()){
    html+=cards([['Voice minutes','v',null,'Connected'],['Connections','c',null,'Recorded sessions'],['Speaking','s',null,'Minutes speaking'],['Voice days','v',s.voiceDays,'Days connected']])
    html+=split(activity(),facts('Voice highlights',[
      ['Longest connection',t.c?num(s.calls[0].v)+' min':'—'],['Average connection',t.c?num(t.v/t.c)+' min':'—'],['Listening time',num(t.b)+' min'],
      ['Longest streak',s.voiceStreak.n+' days'],['Peak hour',t.v?clock(peak(s.hours.map(x=>x.v))):'—']]),true)
    html+=split(servers('v'),conversationRanking('v'))+split(bars('Minutes by hour','v',true),bars('Minutes by weekday','v',false))+heat('v')
    html+=ranking('Longest voice connections',s.calls.map(c=>[dateLabel(c.t),num(c.v)+' min','',archive.channels[c.id][1]]))
  }
  if(tab==='Gaming'&&!scoped()&&!content()){
    html+=cards([['Game days','g',s.gameDays,'Days with game activity'],['Game minutes','g',null,'Counter increases'],['Launches','l',null,'Detections'],['Titles','l',s.games.length,'Identified games']])
    const by=(k,title,unit)=>ranking(title,s.games.filter(x=>x[k]).sort((a,b)=>b[k]-a[k]).map(x=>[x.name,num(x[k])+unit,'game']))
    html+=split(activity(),by('g','Most played',' min'),true)+split(by('l','Most launches',' launches'),by('days','Days by game',' days'))
    html+=split(bars('Minutes by update hour','g',true),bars('Minutes by weekday','g',false))+heat('g')
    html+=facts('Game log',[['Longest streak',s.gameStreak.n+' days'],['Unnamed launches',num(s.unnamed)],['App closes',num(s.games.reduce((n,x)=>n+x.sessions,0))]])
    html+='<p class="notice">Estimated minutes reflect increases in Discord’s playtime counters. Each increase is assigned to its update time and may include earlier play. Launch detections can repeat or have no title.</p>'
  }
  if(!html||tab==='Voice'&&content())html=panel(tab+' activity',empty('These records cannot be matched to the selected chat or message filters.')+'<button class="outline" id="removeScope">Keep only date and time filters</button>')
  $('#output').innerHTML=html
  leaderCharts.mount($('#output'))
  if($('#conversation-list'))bindConversations()
  if($('#removeScope'))$('#removeScope').onclick=()=>{
    const {start,end,min,max,week}=filter
    filter={...defaults(),start,end,min,max,week};refresh()
  }
  if($('#Metric'))$('#Metric').onchange=e=>{metric=e.target.value;render()}
  if($('#Interval'))$('#Interval').onchange=e=>{interval=e.target.value;render()}
}
function open(title,body,cls=''){
  modal.className=cls
  modal.innerHTML=`<div class="modal-head"><h2>${esc(title)}</h2><button aria-label="Back" class="close">${icon('left')}</button></div>`+body
  $('.close').onclick=()=>modal.close()
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
modal.addEventListener('click',e=>{
  const r=modal.getBoundingClientRect()
  if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
})
modal.onclose=()=>{clearTimeout(timer);$('#tip').hidden=true}
$('#info').onclick=()=>open('About your data',`<div class="prose">
<p>This unofficial recap runs on your device. The generated private folder contains message text. Keep it with your export and out of public repositories.</p>
<h3>Coverage and comparisons</h3><p>${format(lo*D,true)} – ${format(hi*D,true)} · America/Los_Angeles. Annual changes use the same calendar span of the previous year where available. Some logs start later, have gaps or end before the archive cutoff. Zero means no matching records.</p>
<h3>Messages and emoji</h3><p>Counts come from your sent message files. Deleted messages may be missing. Active days and streaks count local dates with messages. Peak bursts use a rolling hour. Emoji include Unicode sequences, custom emoji and recorded reaction additions. Unreadable reactions only count toward totals. Word rankings skip common words, URLs and Discord tags. Lists of words, phrases, emoji and links show up to 250 entries.</p>
<h3>Servers and friends</h3><p>Top servers rank by unique days with a server view. Chat rankings use messages you sent. Opening a name filters to that conversation. Some old names are missing, so a partial ID may appear.</p>
<h3>Chat opens</h3><p>Open counts exclude events marked as background, inactive or unfocused. Early years have few recorded opens.</p>
<h3>Voice and games</h3><p>Voice minutes combine overlapping connections and exclude stream connections. Speaking and listening depend on available client records. Game days include launches and logged game time. Most played uses increases in cumulative playtime counters at app close, plus any remaining increase at the last played date. Time filters use the observation time. Earlier play can appear on a later date. A launch may be detected more than once.</p>
<h3>How to explore</h3><p>Choose a date, chart point, weekday, hour or name to filter. Combine filters with the Filters button. A time window can cross midnight. Game records have no reliable chat association. Message searches exclude other event types.</p>
<p>References · <a href="https://support.discord.com/hc/en-us/articles/36415877391511-Discord-Checkpoint-2026" target="_blank" rel="noreferrer">Discord Checkpoint</a> and <a href="https://support.discord.com/hc/en-us/articles/360004957991-Your-Discord-Data-Package" target="_blank" rel="noreferrer">Discord Data Package</a></p></div>`)
function openFilters(dates=false){
  const f=structuredClone(filter)
  let period=year
  const datesInput=(label,id,v)=>`<label>${label}<input id="${id}" type="date" min="${iso(lo*D)}" max="${iso(hi*D)}" value="${iso(v*D)}" required></label>`
  const dropdown=(label,key,opts)=>`<label>${label}<select id="${key}">${opts.map(([v,t])=>opt(v,t,f[key])).join('')}</select></label>`
  const hours=range(24).map(i=>[i,clock(i)])
  open('Filters',`<form id="filters">
    <div class="pair">${datesInput('From','start',f.start)}${datesInput('Through','end',f.end)}</div>
    <div class="days">${week.map((w,i)=>`<button type="button" data-week="${i}" aria-pressed="${f.week.includes(i)}">${w}</button>`).join('')}</div>
    <div class="pair">${dropdown('Starting hour','min',hours)}${dropdown('Through hour','max',hours.map(([i,n])=>[i,n.replace(' ',':59 ')]))}</div>
    <div class="pair">${dropdown('Conversation type','kind',[['','All chats'],['dm','DMs'],['group','Group chats'],['server','Servers']])}
    ${dropdown('Message contains','has',[['','Anything'],['emoji','Emoji'],['links','Link'],['files','Attachment'],['mentions','Mention']])}</div>
    <label>Search messages<input id="query" type="search" placeholder="Word or phrase" value="${esc(f.query)}"></label>
    <label>Servers and conversations<input id="finder" type="search" placeholder="Find a server, channel, group or DM"></label>
    <div id="picked"></div><div id="matches"></div>
    <p class="caption">Times are Pacific. You can select an overnight range. Text and attachment filters apply to messages only.</p>
    <div class="modal-actions"><button type="button" id="reset">Reset</button><button class="primary">Apply filters</button></div>
    </form>`,'filters')
  const servers=[...new Set([...Object.keys(archive.guilds),...f.servers,...archive.channels.map(c=>c[2]).filter(Boolean)])].map(id=>['servers',id,guild(id),'Server'])
  const chats=archive.channels.map(([kind,title,gid],i)=>['chats',i,title,gid?guild(gid):names[kind]||'Other'])
  const all=[...servers,...chats].sort((a,b)=>a[2].localeCompare(b[2]))
  function update(){
    const q=$('#finder').value.toLowerCase()
    const kind=$('#kind').value
    const hits=all.filter(([k,id,n,sub])=>!f[k].includes(id)&&
      (k==='servers'?(!kind||kind==='server'):(!kind||archive.channels[id][0]===kind)&&(!f.servers.length||f.servers.includes(archive.channels[id][2])))&&
      (n+' '+sub).toLowerCase().includes(q))
    const selected=all.filter(([k,id])=>f[k].includes(id))
    $('#picked').innerHTML=selected.map(([,id,n],i)=>`<button type="button" data-remove="${i}">${esc(n)} ${icon('x')}</button>`).join('')
    $('#matches').innerHTML=hits.slice(0,80).map(([,id,n,sub],i)=>`<button type="button" data-pick="${i}"><span>${esc(n)}</span><small>${esc(sub)}</small></button>`).join('')||'<small>No matches</small>'
    $$('[data-remove]').forEach(el=>el.onclick=()=>{
      const [k,id]=selected[el.dataset.remove]
      f[k]=f[k].filter(x=>x!==id);update()
    })
    $$('[data-pick]').forEach(el=>el.onclick=()=>{
      const [k,id]=hits[el.dataset.pick]
      f[k].push(id)
      if(k==='servers')f.chats=f.chats.filter(i=>f.servers.includes(archive.channels[i][2]))
      $('#finder').value='';update()
    })
  }
  $('#finder').oninput=update
  $('#kind').onchange=()=>{f.chats=[];f.servers=[];update()}
  update()
  $$('[data-week]').forEach(el=>el.onclick=()=>{
    const i=+el.dataset.week
    if(f.week.length===1&&f.week.includes(i))return
    f.week=f.week.includes(i)?f.week.filter(x=>x!==i):[...f.week,i].sort()
    el.setAttribute('aria-pressed',f.week.includes(i))
  })
  $('#reset').onclick=()=>{
    year=year==='custom'?lastYear:year
    filter={...defaults(),start:bounds(year)[0],end:bounds(year)[1]}
    modal.close();refresh()
  }
  $('#end').oninput=$('#start').oninput=()=>{$('#end').setCustomValidity('');period='custom'}
  $('#filters').onsubmit=e=>{
    e.preventDefault()
    f.start=day($('#start').value);f.end=day($('#end').value)
    if(f.end<f.start){$('#end').setCustomValidity('Choose an end date on or after the start date.');$('#end').reportValidity();return}
    for(const k of ['min','max','kind','has','query'])f[k]=['min','max'].includes(k)?+$('#'+k).value:$('#'+k).value.trim()
    filter=f;year=period
    modal.close();refresh()
  }
  if(dates)$('#start').focus()
}
$('#filter').onclick=()=>openFilters()
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if('rank' in d){
    const {title,items,description}=ranks[d.rank]
    open(title,`<input type="search" id="searchList" placeholder="Search rankings" aria-label="Search rankings"><div class="list" id="allRows">${rows(items)}</div>`)
    $('#searchList').oninput=e=>$('#allRows').innerHTML=rows(items.filter(([n,,t,s])=>(n+' '+(s||'')).toLowerCase().includes(e.target.value.toLowerCase())))||empty('No matches')
    return
  }
  if(!['start','hour','weekday','guild','chat'].some(key=>key in d))return
  rememberView()
  if('start' in d){filter.start=+d.start;filter.end=+d.end;year='custom';interval='auto'}
  else if('hour'in d)filter.min=filter.max=+d.hour
  else if('weekday'in d)filter.week=[+d.weekday]
  else if('guild'in d){filter.servers=[d.guild];filter.chats=[];filter.kind=''}
  else if('chat'in d){
    filter.chats=[+d.chat];filter.servers=[];filter.kind=''
    if(b.closest('.conversations')){tab='Messages';metric='w'}
  }
  else return
  if(modal.open)modal.close()
  $('#tip').hidden=true
  refresh()
  $('.toolbar').scrollIntoView({block:'start'})
})
document.addEventListener('pointermove',e=>{
  const target=e.target.closest('[data-tip]'),tip=$('#tip')
  if(!target){tip.hidden=true;return}
  tip.textContent=target.dataset.tip;tip.hidden=false
  tip.style.left=Math.min(innerWidth-tip.offsetWidth-10,Math.max(10,e.clientX-tip.offsetWidth/2))+'px'
  tip.style.top=Math.max(8,e.clientY-47)+'px'
})
window.addEventListener('scroll',()=>$('#tip').hidden=true)
async function summary(){
  const s=stats,t=s.totals
  const server=[...s.servers].sort((a,b)=>b.days-a.days||b.m-a.m)[0]
  const game=[...s.games].sort((a,b)=>b.g-a.g)[0]
  const rows=[
    [['Messages sent',num(t.m)],['Voice minutes',content()?'—':num(t.v)]],
    [['Top server days',server?.days?num(server.days):'—'],['Top server',server?.days?server.name:'—']],
    [['Emojis used',num(t.e)],['Favorite emoji',s.emojis[0]?.[0]||'—']],
    [['Game days',content()||scoped()?'—':num(s.gameDays)],['Most played',game?.g?game.name:'—']],
    [['Active days',num(t.a)],['Longest streak',num(s.streak.n)+' days']]
  ]
  const title=$('#title').textContent
  const dateRange=$('#coverage').textContent
  const subtitle=(scoped()||content()||filter.week.length!==7||filter.min||filter.max!==23?'Filtered · ':'')+dateRange
  const file='discord-wrapped-'+iso(filter.start*D)+'-to-'+iso(filter.end*D)+'.png'
  open('Summary card','<canvas width="1200" height="1330" role="img"></canvas><div class="save"><small>Preview · Only the stats shown will be saved.</small><button class="primary" id="download" disabled>'+icon('save')+'Save PNG</button></div>','summary')
  const canvas=$('canvas'),c=canvas.getContext('2d')
  canvas.setAttribute('aria-label',rows.flat().map(([label,value])=>label+' '+value).join(', '))
  c.fillStyle='#161421';c.fillRect(0,0,1200,1330)
  const art=new Image()
  art.src=window.sky
  await Promise.all([art.decode(),document.fonts.ready])
  c.imageSmoothingEnabled=false
  c.drawImage(art,0,0,1200,280)
  function write(text,x,y,size,color,w=510,font='DM',weight=750){
    c.fillStyle=color
    do{c.font=weight+' '+size--+'px '+font}while(c.measureText(text).width>w&&size>30)
    if(c.measureText(text).width>w){
      while(c.measureText(text+'…').width>w)text=text.slice(0,-1)
      text+='…'
    }
    c.fillText(text,x,y)
  }
  write('✦  DISCORD WRAPPED',64,76,27,'#dbcaff')
  write(title,60,177,109,'#fff',630,'Jersey',400)
  write(subtitle,64,233,28,'#ded4ff',635,'DM',550)
  rows.forEach((pair,i)=>pair.forEach(([name,value],j)=>{
    const x=45+j*566,y=318+i*200
    c.beginPath();c.roundRect(x,y,544,178,21)
    c.fillStyle='#222031';c.fill()
    write(name,x+30,y+55,32,colors[i%4],478)
    write(value,x+30,y+135,65,'#faf8ff',478)
  }))
  const btn=$('#download')
  if(!btn)return
  btn.disabled=false
  btn.onclick=()=>{
    const a=document.createElement('a')
    a.download=file;a.href=canvas.toDataURL('image/png');a.click()
  }
}
$('#summary').onclick=summary

function recap(){
  const s=stats,t=s.totals
  const bestDM=s.chats.filter(c=>c.kind==='dm').sort((a,b)=>b.m-a.m)[0]
  const bestServer=s.servers.sort((a,b)=>b.days-a.days)[0]
  const bestGame=s.games.sort((a,b)=>b.g-a.g)[0]
  frames=[]
  const add=(i,title,number,note)=>frames.push([i,title,number,note])
  if(t.m){
    add(0,'Messages sent',num(t.m),num(t.w)+' words across '+num(t.a)+' active days.')
    add(3,'Longest streak',s.streak.n+' days','You kept the chat going through '+format(s.streak.end*D,true)+'.')
    add(0,'Your busiest hour',clock(peak(s.hours.map(h=>h.m))),num(Math.max(...s.hours.map(h=>h.m)))+' messages during this hour of the day.')
    if(bestDM)add(2,'Your top DM',bestDM.name,num(bestDM.m)+' messages on '+num(bestDM.posted)+' days.')
  }
  if(bestServer?.days)add(3,'Your top server',bestServer.name,num(bestServer.days)+' days visited · '+num(bestServer.m)+' messages sent')
  if(t.v)add(1,'Voice minutes',num(t.v),'Your longest connection lasted '+num(s.calls[0].v)+' minutes.')
  if(s.emojis.length)add(2,'Your favorite emoji',s.emojis[0][0],num(s.emojis[0][1])+' uses out of '+num(t.e)+' emoji.')
  if(bestGame?.g)add(1,'Most played',bestGame.name,num(bestGame.g)+' estimated minutes · '+s.gameDays+' total game days')
  add(3,$('#title').textContent,'That’s a wrap!',format(filter.start*D,true)+' – '+format(filter.end*D,true))
  frame=0;paused=matchMedia('(prefers-reduced-motion: reduce)').matches
  showFrame()
}
function showFrame(){
  clearTimeout(timer)
  const [i,title,v,note]=frames[frame]
  open('Discord Wrapped',`<div class="progress">${frames.map((_,j)=>'<span class="'+(j<=frame?'on':'')+'"></span>').join('')}</div>
    <div class="slide">${sprite(i)}<h3>${esc(title)}</h3><strong style="color:${colors[i]}">${esc(v)}</strong><p>${esc(note)}</p></div>
    <div class="playback"><button id="back" aria-label="Previous" ${frame?'':'disabled'}>${icon('left')}</button><button id="pause" aria-label="${paused?'Play':'Pause'}">${icon(paused?'play':'pause')}</button><button id="next" aria-label="Next">${frame===frames.length-1?'Card':icon('right')}</button></div>`,'story')
  $('#back').onclick=()=>{if(frame){frame--;showFrame()}}
  $('#next').onclick=()=>{if(++frame<frames.length)showFrame();else summary()}
  $('#pause').onclick=()=>{paused=!paused;showFrame()}
  if(!paused&&frame<frames.length-1)timer=setTimeout(()=>{frame++;showFrame()},5300)
}
modal.onkeydown=e=>{
  if(!modal.classList.contains('story'))return
  if(e.key==='ArrowRight')$('#next').click()
  if(e.key==='ArrowLeft')$('#back').click()
  if(e.code==='Space'){e.preventDefault();$('#pause').click()}
}
$('#play').onclick=recap
refresh()

})()
