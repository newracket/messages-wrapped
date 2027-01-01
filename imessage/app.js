;(function(){
'use strict'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const {icon,esc,num,pct,range,D,iso,day,format,clock,dateLabel,week,months,peak,
  opt,panel,select,tip,empty,createCharts,createConversations,messageLayout,openMessagingDialog}=MessagingUI
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const archive=window.archive
const modal=$('#modal')
const fail=()=>{$('#status').hidden=false;$('#status').textContent='Could not read the local archive. Open index.html in a recent browser and make sure the private folder is beside it. Reopen Import Messages.app to refresh.'}
if(!archive) {fail();throw Error('Archive missing')}
const years=Object.keys(archive.ranges).reverse()
const lastYear=years[0]
let service=archive.hasIMessage===false?'':'imessage'
const lo=Math.floor(archive.ranges[years.at(-1)][0]/D),hi=Math.floor(archive.ranges[lastYear][1]/D)
const bounds=y=>y==='all'?[lo,hi]:[Math.max(lo,day(y+'-01-01')),Math.min(hi,day(y+'-12-31'))]
const defaults=()=>({kind:'',direction:'',chats:[],query:'',has:'',week:range(7),min:0,max:23})
let year=lastYear, tab='Overview', filter={...defaults(),start:bounds(year)[0],end:bounds(year)[1]}
let stats, metric='m', interval='auto', ranks=[]
const reader=createMessagingArchive(archive,{
  onError:fail,
  onStats(result){
    stats=result
    $('#status').hidden=true
    $('#output').hidden=false
    $('#summary').disabled=$('#play').disabled=false
    render()
  }
})
$('#year').innerHTML=years.map(y=>opt(y,y,year)).join('')+opt('all','All time')+opt('custom','Custom dates')
$('.controls').insertAdjacentHTML('afterbegin','<label class="select small service"><select aria-label="Message service" id="service">'+[['imessage','iMessage'],['','All services'],['carrier','SMS / RCS']].map(([v,n])=>opt(v,n,service)).join('')+icon('down')+'</label>')
$('#service').onchange=e=>{service=e.target.value;refresh()}
$('#year').onchange=e=>{
  if(e.target.value==='custom'){$('#year').value=year;openFilters(true);return}
  year=e.target.value;interval='auto'
  ;[filter.start,filter.end]=bounds(year)
  refresh()
}
function refresh(){
  filter.service=service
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
  reader.read(filter,prev)
}
const content=()=>!!(filter.query||filter.has)
const scoped=()=>!!(filter.direction||filter.chats.length||filter.kind)
const names={dm:'Direct',group:'Group chats',sent:'Sent by me',received:'Received',files:'Attachments',emoji:'Emoji',links:'Links',tap:'Tapbacks',reply:'Inline replies'}
function chips(){
  const list=[]
  const add=(s,keys)=>list.push([s,keys])
  const f=filter
  if(year==='custom')add(format(f.start*D,true)+' – '+format(f.end*D,true),['dates'])
  if(f.kind)add(names[f.kind],['kind'])
  if(f.query)add('“'+f.query+'”',['query'])
  if(f.has)add(names[f.has],['has'])
  if(f.direction)add(names[f.direction],['direction'])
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
const tabs=['Overview','Messages','Monthly','Social','Rhythm']
$('#tabs').innerHTML=WrappedUI.tabs(tabs)
const dashboardHistory=createDashboardHistory(previous=>{
  ;({tab,metric,interval,year,filter}=previous)
  if(previous.service!==undefined){service=previous.service;$('#service').value=service}
  WrappedUI.selectTab($('#tabs'),tab)
  refresh()
})
function rememberView(){
  dashboardHistory.push({tab,metric,interval,year,filter:structuredClone(filter),service})
}
const leaderCharts=createLeaderCharts((kind,id,month)=>{
  rememberView()
  const [start,end]=monthDayBounds(month)
  filter.start=Math.max(filter.start,start)
  filter.end=Math.min(filter.end,end)
  year='custom'
  filter.kind=''
  filter.chats=[id]
  tab='Messages'
  metric='m'
  refresh()
})
function setTab(t){
  if(t===tab)return
  rememberView()
  tab=t;metric='m';interval='auto'
  render()
}
$$('[data-tab]').forEach(b=>b.onclick=()=>{if(stats)setTab(b.dataset.tab)})
const colors=['#88baff','#55dfce','#ff92bd','#ffc36b']
const labels={m:'Messages',sent:'Sent',got:'Received',w:'Words',e:'Emoji',r:'Tapbacks',a:'Active days',f:'Attachments',links:'Links',reply:'Inline replies'}
const {cards,activity,rows,ranking,top,facts,bars,heat}=createCharts({
  getView:()=>({stats,filter,tab,metric,interval,year,ranks}),labels,colors,
  activityMetrics:()=>['m','sent','got','w','e','f','r','links','reply']
})
function topConversations(groupOnly=false){
  const chats=stats.chats.filter(c=>c.m&&(!groupOnly||c.kind==='group'))
    .sort((a,b)=>b.m-a.m)
  return ranking(groupOnly?'Top group chats':'Top conversations',chats.map(c=>[
    c.name,num(c.m),'chat',conversationKinds[c.kind]+' · '+num(c.sent)+' sent · '+num(c.got)+' received',['chat',c.id]
  ]),'','Social')
}
const conversationMetrics={m:'Messages',sent:'Sent',got:'Received',w:'Words',average:'Words / msg',r:'Tapbacks',days:'Active days'}
const conversationKinds={dm:'Direct',group:'Group chat'}
const {conversationPanel,bindConversations}=createConversations({
  getChats:()=>stats.chats,conversationMetrics,
  metricOptions:()=>conversationMetrics,
  kinds:[['','All chats'],['dm','Direct'],['group','Group chats']],
  help:()=> 'Counts follow the current service and direction filters.',
  subtitle:chat=>conversationKinds[chat.kind],
  conversationTitle:chat=>chat.name,
  defaultSort:'m'
})
const split=WrappedUI.split
function gap(secs){
  if(secs===null)return '—'
  if(secs<60)return num(secs)+' sec'
  if(secs<3600)return num(secs/60)+' min'
  if(secs<86400)return (secs/3600).toFixed(1)+' hr'
  return (secs/86400).toFixed(1)+' days'
}
function render(){
  const s=stats,t=s.totals
  ranks=[]
  leaderCharts.clear()
  WrappedUI.selectTab($('#tabs'),tab)
  const total=()=>cards([['Messages sent','sent',null,'From you'],['Received','got',null,'To you'],['Words','w',null,'In messages'],['Active days','a',null,'With messages']])
  const habits=()=>facts('Conversation habits',[
    ['Longest streak',s.streak.n?num(s.streak.n)+' days':'—'],
    ['Busiest date',t.m?format(+Object.keys(s.days).sort((a,b)=>s.days[b].m-s.days[a].m)[0]*D,true):'—'],
    ['Peak hour',t.m?clock(peak(s.hours.map(x=>x.m))):'—'],
    ['Messages per active day',t.a?num(t.m/t.a):'—'],
    ['Midnight to 6 AM',pct(s.late,t.m)]
  ])
  const hasBothChatTypes=s.chats.some(c=>c.kind==='dm'&&c.m)&&s.chats.some(c=>c.kind==='group'&&c.m)
  const balance=()=>panel('Who sent what',`<div class="balance"><span style="width:${t.m?100*t.sent/t.m:0}%"></span></div>
    <div class="fact"><span>You</span><b>${num(t.sent)} · ${pct(t.sent,t.m)}</b></div>
    <div class="fact"><span>Others</span><b>${num(t.got)} · ${pct(t.got,t.m)}</b></div>
    <div class="fact"><span>Direct conversations</span><b>${num(s.chats.filter(c=>c.kind==='dm').length)}</b></div>
    <div class="fact"><span>Group chats</span><b>${num(s.chats.filter(c=>c.kind==='group').length)}</b></div>`)
  let html=''
  if(!t.m&&!t.r&&tab!=='Monthly')html=panel('No matches',empty('Try a different year, service or conversation.')+'<button id="restore" class="outline">Show all messages</button>')
  else if(tab==='Overview'){
    html+=total()+split(activity(),topConversations(),true)
    html+=split(balance(),habits())+heat('m')+split(top('Favorite emoji','emojis','',true),top('Tapbacks','reacts','',true))
  }else if(tab==='Messages'){
    html+=messageLayout({
      metrics:cards([['Messages','m',null,'In selection'],['Words','w',null,'In messages'],['Emoji','e',null,'In messages'],['Tapbacks','r',null,'Reactions added']]),
      activity:split(activity(),habits(),true),
      phrases:split(phraseGroupsPanel(s.phrases),top('Top words','words','Common filler words excluded')),
      conversations:conversationPanel(),
      writing:split(facts('Writing style',[
        ['Words per message',t.m?(t.w/t.m).toFixed(1):'—'],['Questions',num(s.questions)],['ALL CAPS',num(s.caps)],
        ['Inline replies',num(t.reply)],['Attachments',num(t.f)],['Links',num(t.links)]
      ]),top('Most linked sites','links')),
      reactions:split(top('Favorite emoji','emojis','',true),top('Tapbacks','reacts','',true))
    })
  }else if(tab==='Monthly'){
    html+=leaderCharts.markup('people','Top person by month','Messages exchanged in direct conversations.',s.monthlyPeople,id=>archive.channels[id][1],'person')
    html+=leaderCharts.markup('groups','Top group chat by month','Messages exchanged in group conversations.',s.monthlySecondary,id=>archive.channels[id][1],'group')
  }else if(tab==='Social'){
    const rankings=hasBothChatTypes?split(topConversations(),topConversations(true)):topConversations()
    html+=conversationPanel()+rankings+split(balance(),ranking('Most days in touch',s.chats.filter(c=>c.days).sort((a,b)=>b.days-a.days).map(c=>[c.name,c.days+' days','chat',null,['chat',c.id]])))
  }else{
    html+=split(bars('Messages by hour','m',true),bars('Messages by weekday','m',false))+heat('m')
    const gapInfo='Median time between consecutive messages when the sender changes in a direct chat. Includes overnight breaks. A sender change may start a new topic.'
    if(filter.direction||content()||filter.kind==='group'||!s.ourN&&!s.theirN){
      html+=split(habits(),panel('Turn gaps',empty('Choose direct chats and both directions, then clear message filters to compare gaps between turns.')))
    }else{
      html+=split(habits(),facts('Time between turns',[
        ['Your median gap',gap(s.ourGap)],['Your turns',num(s.ourN)],['Their median gap',gap(s.theirGap)],['Their turns',num(s.theirN)]
      ]))
      html+='<p class="notice">'+gapInfo+'</p>'
      html+=ranking('Direct chat gaps',s.chats.filter(c=>c.samples).sort((a,b)=>b.samples-a.samples).map(c=>[c.name,gap(c.ourGap)+' / '+gap(c.theirGap),'chat',num(c.samples)+' turns',['chat',c.id]]),'Your median / their median')
    }
  }
  $('#play').disabled=$('#summary').disabled=!(t.m||t.r)
  if(s.missing)html+='<p class="notice">'+num(s.missing)+' message rows have no readable text or linked attachment. They count toward message totals only for activity and frequency statistics.</p>'
  $('#output').innerHTML=html
  leaderCharts.mount($('#output'))
  if($('#conversation-list'))bindConversations()
  if($('#restore'))$('#restore').onclick=()=>{
    service='';$('#service').value='';year='all';interval='auto'
    filter={...defaults(),start:lo,end:hi};refresh()
  }
  if($('#Metric'))$('#Metric').onchange=e=>{metric=e.target.value;render()}
  if($('#Interval'))$('#Interval').onchange=e=>{interval=e.target.value;render()}
}
const open=(title,body,cls)=>openMessagingDialog(modal,title,body,cls)
modal.addEventListener('click',e=>{
  const r=modal.getBoundingClientRect()
  if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
})
modal.addEventListener('close',()=>{$('#tip').hidden=true})
$('#info').onclick=()=>open('About your data',`<div class="prose">
<p>${archive.demo?'Preview with fictional messages.':num(archive.matched)+' phone numbers or email addresses matched to Contacts.'} Dates run from ${format(lo*D,true)} through ${format(hi*D,true)} in Pacific time.</p>
<h3>Coverage</h3><p>This is a snapshot of Messages on this Mac. iMessage is selected by default when available. Switch to All services to include SMS, MMS and RCS. Sync gaps, deletions, and unsupported message formats can affect totals. Contact names do not merge separate threads.</p>
<h3>Counting messages</h3><p>Messages include both directions unless filtered. Tapback additions have separate counts. Removals and system notices are excluded. Attachments count database links. Words exclude emoji and URLs. Word rankings also skip common words. Active days and streaks require messages. Comparisons use the same calendar span in the prior year where available.</p>
<h3>Turn gaps</h3><p>In direct chats, the gap runs from the last message by one sender to the next message by the other. Gaps include pauses and sleep. Filtered-out messages break a sequence. These are gaps between messages, with no claim about time spent in a conversation.</p>
<h3>Privacy</h3><p>The dashboard runs locally. Keep the private and import folders secure. Share only a summary image after previewing its contents. Run Import Messages.app again to refresh your snapshot.</p></div>`)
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
    <div class="pair">${dropdown('Conversation type','kind',[['','All chats'],['dm','Direct'],['group','Group chats']])}
    ${dropdown('Message contains','has',[['','Anything'],['emoji','Emoji'],['links','Link'],['files','Attachment'],['reply','Inline reply'],['tap','Tapback']])}</div>
    <label>Direction<select id="direction">${[['','Both directions'],['sent','Sent by me'],['received','Received']].map(([v,t])=>opt(v,t,f.direction)).join('')}</select></label>
    <label>Search messages<input id="query" type="search" placeholder="Word or phrase" value="${esc(f.query)}"></label>
    <label>Conversations<input id="finder" type="search" placeholder="Find a name or group"></label>
    <div id="picked"></div><div id="matches"></div>
    <p class="caption">Times are Pacific. You can select an overnight range. Text searches skip Tapbacks. Turn gaps require both directions and no message filters.</p>
    <div class="modal-actions"><button type="button" id="reset">Reset</button><button class="primary">Apply filters</button></div>
    </form>`,'filters')
  const all=archive.channels.map(([kind,title],i)=>['chats',i,title,names[kind]]).sort((a,b)=>a[2].localeCompare(b[2]))
  function update(){
    const q=$('#finder').value.toLowerCase(),kind=$('#kind').value
    const hits=all.filter(([k,id,n,sub])=>!f.chats.includes(id)&&(!kind||archive.channels[id][0]===kind)&&(n+' '+sub).toLowerCase().includes(q))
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
      $('#finder').value='';update()
    })
  }
  $('#finder').oninput=update
  $('#kind').onchange=()=>{f.chats=[];update()}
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
    for(const k of ['min','max','kind','has','query','direction'])f[k]=['min','max'].includes(k)?+$('#'+k).value:$('#'+k).value.trim()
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
  else if('chat'in d){
    filter.chats=[+d.chat];filter.kind=''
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
function buildSummary(){
  const s=stats,t=s.totals
  const rows=[
    [['Sent',num(t.sent)],['Received',num(t.got)]],
    [['Words',num(t.w)],['Attachments',num(t.f)]],
    [['Emoji used',num(t.e)],['Favorite emoji',s.emojis[0]?.[0]||'—']],
    [['Tapbacks',num(t.r)],['Conversations',num(s.chats.length)]],
    [['Active days',num(t.a)],['Longest streak',num(s.streak.n)+' days']]
  ]
  const title=$('#title').textContent
  const dateRange=(archive.demo?'DEMO · ':'')+$('#service').selectedOptions[0].text+' · '+$('#coverage').textContent
  const subtitle=(scoped()||content()||filter.week.length!==7||filter.min||filter.max!==23?'Filtered · ':'')+dateRange
  const file='imessage-wrapped-'+iso(filter.start*D)+'-to-'+iso(filter.end*D)+'.png'
  return {rows,title,subtitle,file,badge:'✦  IMESSAGE WRAPPED'}
}

function buildFrames(){
  const s=stats,t=s.totals
  const topChat=[...s.chats].sort((a,b)=>b.m-a.m)[0]
  const frames=[]
  const add=(i,title,number,note)=>frames.push([i,title,number,note])
  if(t.m){
    add(0,'Messages',num(t.m),num(t.sent)+' sent · '+num(t.got)+' received')
    add(1,'Words exchanged',num(t.w),num(t.f)+' attachments and '+num(t.links)+' links.')
    add(3,'Longest streak',s.streak.n+' days','Through '+format(s.streak.end*D,true))
    add(0,'Peak hour',clock(peak(s.hours.map(h=>h.m))),num(Math.max(...s.hours.map(h=>h.m)))+' messages during this hour of the day.')
    add(2,'Your top chat',topChat.name,num(topChat.m)+' messages across '+num(topChat.days)+' days.')
  }
  if(s.emojis.length)add(2,'Favorite emoji',s.emojis[0][0],num(s.emojis[0][1])+' uses in messages.')
  if(t.r)add(1,'Tapbacks',num(t.r),'Most common reaction · '+s.reacts[0][0])
  add(3,$('#title').textContent,'That’s a wrap!',format(filter.start*D,true)+' – '+format(filter.end*D,true))
  return frames
}
const recap=createRecap({modal,open,name:'iMessage Wrapped',colors,buildSummary,buildFrames})
$('#summary').onclick=recap.showSummary
$('#play').onclick=recap.start
refresh()

})()
