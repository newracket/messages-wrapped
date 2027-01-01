;(function(){
'use strict'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const {icon,esc,num,pct,range,D,iso,day,format,clock,dateLabel,week,months,peak,
  opt,panel,select,tip,empty,createCharts,createConversations,messageLayout,openMessagingDialog}=MessagingUI
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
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
  WrappedUI.selectTab($('#tabs'),tab)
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
const labels={m:'Messages',v:'Voice minutes',e:'Emojis',a:'Active days',w:'Words',g:'Game minutes',r:'Reactions',l:'Launches',f:'Attachments',s:'Minutes speaking',c:'Connections',b:'Minutes listening',o:'Chat opens'}
const {cards,activity,rows,ranking,top,facts,bars,heat}=createCharts({
  getView:()=>({stats,filter,tab,metric,interval,year,ranks}),labels,colors,
  activityMetrics:tab=>tab==='Voice'?['v','s','c','b']:tab==='Gaming'?['g','l']:['m','e','w','f',...(content()?[]:['v','r','o'])]
})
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
const {conversationPanel,bindConversations}=createConversations({
  getChats:()=>stats.chats,conversationMetrics,
  metricOptions:()=>Object.fromEntries(Object.entries(conversationMetrics).filter(([key])=>!content()||['w','m','average'].includes(key))),
  kinds:[['','All chats'],['dm','DMs'],['group','Group chats'],['server','Channels'],['other','Other']],
  help:()=>content()?'Counts include matching messages you sent.':'Word counts cover your sent messages.',
  subtitle:chat=>chat.gid?guild(chat.gid):conversationKinds[chat.kind],
  conversationTitle:chat=>(chat.kind==='server'?'# ':'')+chat.name,
  defaultSort:'w',formatVoice:duration
})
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
    html+=messageLayout({
      metrics:messaging(),
      activity:split(activity(),habits(),true),
      phrases:split(phraseGroupsPanel(s.phrases),top('Top words','words','Common filler words excluded')),
      conversations:conversationPanel(),
      writing:split(facts('Writing style',[
        ['Characters typed',num(s.chars)],['Words per message',t.m?(t.w/t.m).toFixed(1):'—'],
        ['Questions',num(s.questions)],['ALL CAPS messages',num(s.caps)],['Messages with mentions',num(s.mentions)],
        ['Attachments',num(t.f)],['Links shared',num(s.urls)]
      ]),top('Most linked sites','links')),
      reactions:split(top('Favorite emoji','emojis','',true),top('Reactions','reacts','',true)),
      extra:heat('m')+split(bars('Peak hours','m',true),bars('Busiest weekdays','m',false))
    })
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
const open=(title,body,cls)=>openMessagingDialog(modal,title,body,cls)
modal.addEventListener('click',e=>{
  const r=modal.getBoundingClientRect()
  if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
})
modal.addEventListener('close',()=>{$('#tip').hidden=true})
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
function buildSummary(){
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
  return {rows,title,subtitle,file,badge:'✦  DISCORD WRAPPED'}
}

function buildFrames(){
  const s=stats,t=s.totals
  const bestDM=s.chats.filter(c=>c.kind==='dm').sort((a,b)=>b.m-a.m)[0]
  const bestServer=[...s.servers].sort((a,b)=>b.days-a.days)[0]
  const bestGame=[...s.games].sort((a,b)=>b.g-a.g)[0]
  const frames=[]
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
  return frames
}
const recap=createRecap({modal,open,name:'Discord Wrapped',colors,buildSummary,buildFrames})
$('#summary').onclick=recap.showSummary
$('#play').onclick=recap.start
refresh()

})()
