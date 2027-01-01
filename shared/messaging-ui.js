// Common presentation for the two message archives.
const MessagingUI = (() => {
const $ = selector => document.querySelector(selector)
const esc = WrappedUI.escape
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
  Rhythm:'M2 12h4l4-9 4 18 4-9h4',
  Gaming:'M8 6h8q4 0 5 5l1 6q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-6q1-5 5-5M6 11h4M8 9v4M15 12h.3M18 10h.3',
  x:'M6 6l12 12M6 18 18 6', chart:'M3 18l6-7 4 4 8-10M16 5h5v5',
  trophy:'M7 3h10v7a5 5 0 0 1-10 0ZM7 5H3q0 6 4 6m10-6h4q0 6-4 6m-5 4v5m-4 1h8',
  up:'M5 17 18 4M5 4h13v13',fall:'M5 5l13 13M5 18h13V5',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  arrow:'M3 12h18m-6-6 6 6-6 6',pause:'M7 5h3v14H7zM15 5h3v14h-3z'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${k==='play'||k==='pause'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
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
const opt=(val,name,sel)=>`<option value="${esc(val)}" ${String(sel)===String(val)?'selected':''}>${esc(name)}</option>`
const panel=(title,body,action='',cls='',symbol='')=>WrappedUI.panel(title,body,{actions:action,className:cls,icon:symbol?icon(symbol):''})
const select=(id,items,sel)=>`<label class="select small"><select aria-label="${id}" id="${id}">${items.map(([v,t])=>opt(v,t,sel)).join('')}</select>${icon('down')}</label>`
const tip=(s)=>`data-tip="${esc(s)}"`
const empty=s=>`<div class="empty">${esc(s)}</div>`
const initials=name=>(name.match(/[\p{L}\p{N}]+/gu)||['?']).slice(0,2).map(s=>[...s][0]).join('').toUpperCase()
function createCharts({getView, labels, colors, activityMetrics}) {
function series(key,n){
  const {stats,filter}=getView()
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
  const {stats,year}=getView()
  return '<div class="cards">'+items.map(([title,key,override,detail],i)=>{
    const value=override??stats.totals[key],p=stats.prev?.[key],delta=p?Math.round((value-p)*100/p):null
    const comparison=delta!==null&&override==null?`<span class="delta ${delta<0?'negative':''}">${delta?icon(delta>0?'up':'fall'):''}${Math.abs(delta)}%</span> vs ${+year-1}`:detail
    return WrappedUI.card({title,value:num(value),detail:comparison||labels[key],accent:'#87aef7',chart:spark(key,i)})
  }).join('')+'</div>'
}
function activity(){
  const {stats,filter,tab,metric,interval}=getView()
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
  const items=activityMetrics(tab)
  const id='area'
  const axis=range(5).map(i=>`<div class="gridline" style="top:${i*25}%"><span>${num((4-i)*step)}</span></div>`).join('')
  const svg=`<svg viewBox="0 0 600 174" preserveAspectRatio="none" class="plot"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#9671ff" stop-opacity=".55"/><stop offset="1" stop-color="#9671ff" stop-opacity=".01"/></linearGradient></defs><path d="${p} V174H0Z" fill="url(#${id})"/><path d="${p}" fill="none" stroke="#ac92ff" stroke-width="2.8" vector-effect="non-scaling-stroke"/></svg>`
  const wholeYear=span>300&&span<367&&iso(filter.start*D).endsWith('-01-01')
  const ticks=range(wholeYear?new Date(filter.end*D*1000).getUTCMonth()+1:Math.min(groups.length,7)).map((v,i,a)=>{
    const j=Math.round(v*(groups.length-1)/Math.max(a.length-1,1))
    const t=new Date(groups[j].start*D*1000)
    if(wholeYear)return '<span style="left:'+i*100/Math.max(a.length-1,1)+'%">'+months[i]+'</span>'
    return `<span style="left:${x(j)/6}%">${span>730?months[t.getUTCMonth()]+" ’"+String(t.getUTCFullYear()).slice(2):span>280?months[t.getUTCMonth()]:format(groups[j].start*D)}</span>`
  }).join('')
  const hotspots=groups.map(({start,end,v},i)=>{
    const label=(format(start*D,span>366)+(start!==end?' – '+format(end*D,span>366):''))
    return `<button class="spot ${i===idx?'best':''}" ${tip(label+' · '+num(v)+' '+labels[metric].toLowerCase())} aria-label="Filter to ${label}" data-start="${start}" data-end="${end}" style="left:${x(i)/6}%;width:${100/Math.max(1,groups.length-1)}%;--level:${y(v)/1.74}%"></button>`
  }).join('')
  const actions=select('Metric',items.map(k=>[k,labels[k]]),metric)+select('Interval',[['day','Daily'],['week','Weekly'],['month','Monthly']],size)
  return panel('Activity',`<div class="graph">${axis}${svg}${hotspots}<div class="ticks">${ticks}</div></div>`,`<div class="options">${actions}</div>`,'activity','chart')
}
function rows(items){
  return items.map(([name,value,type,sub,action],i)=>{
    const a=action?`data-${action[0]}="${esc(action[1])}"`:''
    const tag=action?'button':'div'
    const badge=type==='emoji'&&!name.startsWith(':')?`<span class="emoji">${esc(name)}</span>`:type&&type!=='emoji'?`<span class="circle ${type}" style="--h:${[263,175,335,214,39,280][i%6]}">${esc(initials(name))}</span>`:''
    return `<${tag} class="rank" ${a}><span class="pos">${i+1}</span>${badge}<span class="rname" title="${esc(name)}">${type==='emoji'&&badge?'<span class="bar" style="width:'+Math.max(3,100*parseInt(value.replaceAll(',',''))/parseInt(items[0][1].replaceAll(',','')))+'%"></span>':esc(name)}${sub?'<small>'+esc(sub)+'</small>':''}</span><span class="rval">${esc(value)}</span></${tag}>`
  }).join('')
}
function ranking(title,items,description='',symbol='',limit=5){
  const {ranks}=getView()
  const index=ranks.push({title,items,description})-1
  const view=items.length>limit?`<button class="text-btn" data-rank="${index}">View all ${icon('right')}</button>`:''
  return panel(title,(description?`<p class="caption">${esc(description)}</p>`:'')+(items.length?'<div class="list">'+rows(items.slice(0,limit))+'</div>':empty('No records in this selection.')),view,'ranking',symbol)
}
function top(title,key,desc='',emoji=false){
  const {stats}=getView()
  return ranking(title,stats[key].map(([n,v])=>[n,num(v),emoji?'emoji':'']),desc)
}
function facts(title,list){
  return panel(title,list.map(([k,v])=>`<div class="fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join(''))
}
function bars(title,key,hours){
  const {stats}=getView()
  const data=(hours?stats.hours:stats.week).map(s=>s[key])
  const value=Math.max(...data)
  return panel(title,`<div class="bars">${data.map((n,i)=>`<button ${tip((hours?clock(i):week[i])+' · '+num(n)+' '+labels[key].toLowerCase())} data-${hours?'hour':'weekday'}="${i}" aria-label="Filter to ${hours?clock(i):week[i]}" style="--height:${value?n/value*100:0}%;--tone:${n===value?'#c3afff':'#7156be'}"><span>${hours?(i%4?'':clock(i).replace(' ','')):week[i]}</span></button>`).join('')}</div>`,`<b class="accent">${value?(hours?clock(peak(data)):week[peak(data)]):'—'}</b>`)
}
function heat(key){
  const {filter,stats}=getView()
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

return {cards, activity, rows, ranking, top, facts, bars, heat}
}
function createConversations({getChats, metricOptions, conversationMetrics, kinds, help,
  subtitle, conversationTitle, defaultSort, formatVoice}) {
let chatOrder=defaultSort
function conversationPanel(){
  const metrics=Object.entries(metricOptions())
  if(!metrics.some(([k])=>k===chatOrder))chatOrder=defaultSort
  const chats=getChats()
  const tools=`<div class="chat-tools">
    <input id="chat-search" type="search" aria-label="Search conversations" placeholder="Find a conversation…">
    ${select('chat-kind',kinds.filter(([k])=>!k||chats.some(c=>c.kind===k)),'')}
    ${select('chat-sort',metrics.map(([k,v])=>[k,'Sort by '+v.toLowerCase()]),chatOrder)}
  </div>`
  const body=`<div class="chat-intro">${esc(help())} Select a conversation to explore its top words.</div>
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
  const chats=getChats().map(c=>{
    const sub=subtitle(c)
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
      if(k==='v')return formatVoice(c[k])
      if(k==='average')return c.m?c.average.toFixed(1):'—'
      return num(c[k])
    }
    const headings=keys.map(k=>`<th scope="col" ${k===chatOrder?'aria-sort="descending"':''}>${conversationMetrics[k]}</th>`).join('')
    const body=list.slice(start,end).map((c,i)=>{
      const title=conversationTitle(c)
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

return {conversationPanel, bindConversations}
}

// Message archives share one hierarchy while retaining their own extra panels.
function messageLayout({metrics, activity, phrases, conversations, writing, reactions, extra = ''}) {
  return metrics + activity + phrases + conversations + writing + reactions + extra
}

function openMessagingDialog(dialog, title, body, className = '') {
  dialog.className = className
  dialog.innerHTML = `<div class="modal-head"><h2 id="modal-heading">${esc(title)}</h2>
    <button type="button" aria-label="Back" class="close">${icon('left')}</button></div>` + body
  dialog.querySelector('.close').onclick = () => dialog.close()
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}

return {icon, esc, num, pct, range, D, iso, day, format, clock, dateLabel, week, months,
  peak, opt, panel, select, tip, empty, createCharts, createConversations, messageLayout, openMessagingDialog}
})()
