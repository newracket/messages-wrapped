function createRecap({modal, open, name, colors, buildSummary, buildFrames}) {
  const $ = selector => modal.querySelector(selector)
  const {icon, esc} = MessagingUI
  let frames = [], frame = 0, timer, paused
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

async function showSummary(){
  clearTimeout(timer)
  const {rows,title,subtitle,file,badge}=buildSummary()
  open('Summary card','<canvas width="1200" height="1330" role="img"></canvas><div class="save"><small>Preview · Only the stats shown will be saved.</small><button class="primary" id="download" disabled>'+icon('save')+'Save PNG</button></div>','summary')
  const canvas=modal.querySelector('canvas'),c=canvas.getContext('2d')
  canvas.setAttribute('aria-label',rows.flat().map(([label,value])=>label+' '+value).join(', '))
  c.fillStyle='#161421';c.fillRect(0,0,1200,1330)
  const art=new Image()
  art.src=window.sky
  await Promise.all([art.decode(),document.fonts.ready])
  if(!canvas.isConnected||!modal.open)return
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
  write(badge,64,76,27,'#dbcaff')
  write(title,60,177,109,'#fff',630,'Jersey',400)
  write(subtitle,64,233,28,'#ded4ff',635,'DM',550)
  rows.forEach((pair,i)=>pair.forEach(([name,value],j)=>{
    const x=45+j*566,y=318+i*200
    c.beginPath();c.roundRect(x,y,544,178,21)
    c.fillStyle='#222031';c.fill()
    write(name,x+30,y+55,32,colors[i%4],478)
    write(value,x+30,y+135,65,'#faf8ff',478)
  }))
  const btn=modal.querySelector('#download')
  if(!btn)return
  btn.disabled=false
  btn.onclick=()=>{
    const a=document.createElement('a')
    a.download=file;a.href=canvas.toDataURL('image/png');a.click()
  }
}

function start(){
  frames=buildFrames()
  frame=0
  paused=matchMedia('(prefers-reduced-motion: reduce)').matches
  showFrame()
}
function showFrame(){
  clearTimeout(timer)
  const [i,title,v,note]=frames[frame]
  open(name,`<div class="progress">${frames.map((_,j)=>'<span class="'+(j<=frame?'on':'')+'"></span>').join('')}</div>
    <div class="slide">${sprite(i)}<h3>${esc(title)}</h3><strong style="color:${colors[i]}">${esc(v)}</strong><p>${esc(note)}</p></div>
    <div class="playback"><button id="back" aria-label="Previous" ${frame?'':'disabled'}>${icon('left')}</button><button id="pause" aria-label="${paused?'Play':'Pause'}">${icon(paused?'play':'pause')}</button><button id="next" aria-label="Next">${frame===frames.length-1?'Card':icon('right')}</button></div>`,'story')
  $('#back').onclick=()=>{if(frame){frame--;showFrame()}}
  $('#next').onclick=()=>{if(++frame<frames.length)showFrame();else showSummary()}
  $('#pause').onclick=()=>{paused=!paused;showFrame()}
  if(!paused&&frame<frames.length-1)timer=setTimeout(()=>{frame++;showFrame()},5300)
}
modal.onkeydown=e=>{
  if(!modal.classList.contains('story'))return
  if(e.key==='ArrowRight')$('#next').click()
  if(e.key==='ArrowLeft')$('#back').click()
  if(e.code==='Space'){e.preventDefault();$('#pause').click()}
}

modal.addEventListener('close',()=>clearTimeout(timer))
return {start,showSummary}
}
