'use strict'
const $=id=>document.getElementById(id), labels={All:'All',Movie:'Movies',Series:'TV',Anime:'Anime',Manga:'Manga',Music:'Music'}
let paired=false,ack=0,rows=[],v=null,book=null,page=0,mode='',title='',timeout,stopped=false
const handheld=/iPhone|iPad|Android.*Mobile/i.test(navigator.userAgent)&&!/SmartTV|Android TV|Tizen/i.test(navigator.userAgent)
const screenMode=location.hash==='#phone'||(!location.hash&&handheld)?'Phone or tablet':location.hash==='#computer'?'Computer':'TV'
$('screenLabel').textContent=screenMode.toUpperCase()
const post=(path,d)=>fetch('/tv/'+path,{keepalive:path==='viewer',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
function notice(t){$('warning').textContent=t}
function button(parent,t,fn){const b=document.createElement('button');b.textContent=t;b.onclick=fn;parent.appendChild(b);return b}
let selectedKind='All'
function filter(k){
 selectedKind=k
 const g=$('grid');g.textContent=''
 for(const b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.textContent===labels[k])
 const q=$('findTV').value.trim().toLowerCase()
 const matches=AfoTitles.library(q,k)
 const visible=rows.filter(x=>(k==='All'||x.kind===k)&&matches(x))
 for(const r of visible){
  const b=button(g,r.title,()=>load({title:r.title,type:r.type,paths:(r.pics||[r]).map(p=>'/tv'+p.src)}))
  const tag=document.createElement('small');tag.textContent=labels[r.kind].toUpperCase()+(r.sample?'   /   SAMPLE':'');b.insertBefore(tag,b.firstChild);cover330(b,r.kind)
 }
 window.exDraw?.()
 if(!g.children.length)g.textContent=q?'No local matches.':'No local titles in this category.'
}
async function library(){
 const r=await fetch('/tv/library')
 if(!r.ok)throw Error()
 rows=await r.json()
 filter('All')
}
const stage=$('stage'),bar431=$('bar'),scrub=$('scrub'),volume=$('volume'),rate=$('playRate')
const tool=op=>bar431.querySelector('[data-op="'+op+'"]')
const glyphs={
 stop:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 3.8q0-1.4 1.3-.7l13.1 8.1q1.2.8 0 1.6L7.3 21q-1.3.7-1.3-.8z"/>',
 pause:'<rect fill="currentColor" stroke="none" x="5" y="3" width="5" height="18" rx="1.4"/><rect fill="currentColor" stroke="none" x="14" y="3" width="5" height="18" rx="1.4"/>',
 replay:'<path d="M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6"/>',
 back:'<path d="M9 2 5 5.5 9 9M5 5.5h7a8 8 0 1 1-8 8"/>',
 forward:'<path d="m15 2 4 3.5L15 9M19 5.5h-7a8 8 0 1 0 8 8"/>',
 previous:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
 mute:'<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 unmute:'<path d="m16 9 6 6m0-6-6 6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 exit:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>'
}
for(const key of ['back','forward'])glyphs[key]+='<text x="12" y="16.2" text-anchor="middle" style="font:700 7px Arial;stroke:none;fill:currentColor">10</text>'
for(const key of ['mute','unmute'])glyphs[key]+='<path d="M3 9h4l5-4v14l-5-4H3z"/>'
function playerIcon(op,icon,label){
 const b=tool(op)
 if(b.dataset.icon===icon)return
 b.dataset.icon=icon;b.title=label;b.setAttribute('aria-label',label)
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+glyphs[icon]+'</svg>'
}
playerIcon('stop','stop','Back to library')
let dragging=false,priorFocus=null
function clock431(t){
 const n=Math.max(0,Math.floor(t||0)),h=Math.floor(n/3600),m=Math.floor(n/60)%60
 const pad=x=>String(x).padStart(2,'0')
 return (h?h+':'+pad(m):m)+':'+pad(n%60)
}
function progress431(){
 if(!v)return
 const t=Number.isFinite(v.duration)?v.duration:0
 scrub.disabled=!t
 scrub.max=t||1
 if(!dragging)scrub.value=v.currentTime||0
 const pos=dragging?Number(scrub.value):v.currentTime||0
 $('elapsed').textContent=clock431(pos)
 $('duration').textContent=t?clock431(t):v.duration===Infinity?'LIVE':'–:––'
 scrub.setAttribute('aria-valuetext',clock431(pos)+' of '+$('duration').textContent)
 const track=$('p-track'),ranges=v.buffered
 let end=0
 for(let i=0;i<ranges.length;i++)if(ranges.start(i)<=v.currentTime+.1&&ranges.end(i)>=v.currentTime)end=ranges.end(i)
 track.firstElementChild.style.width=(t?Math.min(100,end/t*100):0)+'%'
 track.lastElementChild.style.width=(t?Math.min(100,pos/t*100):0)+'%'
}
function sync431(){
 if(v){
  const muted=v.muted||v.volume===0
  playerIcon('toggle',v.ended?'replay':v.paused?'play':'pause',v.ended?'Replay':v.paused?'Play':'Pause')
  playerIcon('mute',muted?'unmute':'mute',muted?'Unmute':'Mute')
  volume.value=muted?0:v.volume
  progress431()
 }
 const full=!!document.fullscreenElement
 playerIcon('full',full?'exit':'full',full?'Exit full screen':'Full screen')
}
window.addEventListener('pagehide',()=>v?.save433?.())
document.addEventListener('visibilitychange',()=>{if(document.hidden)v?.save433?.()})
let stopReader440
function stop(){
 window.AfoReader?.close();stopReader440=null
 clearTimeout(timeout);dragging=false
 const old=v;old?.save433?.();v=book=null
 if(old){old.pause();old.removeAttribute('src');old.load()}
 if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{})
 $('library').inert=false
 document.body.classList.remove('playing431')
 stage.className='';stage.hidden=true
 page=0;mode=title='';$('screen').textContent='';notice('')
 if(paired)window.exDraw?.()
 if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true})
 priorFocus=null
}
function hide431(){
 if(book||dragging||!book&&(!v||v.paused||v.ended||v.tagName==='AUDIO'))return
 bar431.hidden=true;stage.classList.add('quiet')
}
function controls(){
 if(stage.hidden)return
 clearTimeout(timeout);bar431.hidden=false;stage.classList.remove('quiet')
 timeout=setTimeout(hide431,3600)
}
stage.addEventListener('click',e=>{
 if(bar431.contains(e.target))return
 if(bar431.hidden)controls()
 else hide431()
})
stage.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')controls()})
bar431.addEventListener('focusin',controls)
bar431.addEventListener('pointerdown',controls)
scrub.oninput=()=>{dragging=true;progress431()}
scrub.onchange=()=>{
 if(v&&Number.isFinite(v.duration))v.currentTime=Number(scrub.value)
 dragging=false;controls();progress431()
}
function cancelDrag(){dragging=false;progress431();controls()}
scrub.onpointercancel=scrub.onblur=cancelDrag
volume.oninput=()=>{if(v){v.muted=false;v.volume=Number(volume.value);controls()}}
rate.onchange=()=>{if(v)v.playbackRate=Number(rate.value);controls()}
document.addEventListener('fullscreenchange',()=>{sync431();controls()})
function turn(n){
 page=Math.max(0,Math.min(book.length-1,n))
 $('page').src=book[page];$('pageCount').textContent=(page+1)+' / '+book.length
 if(book[page+1]){const img=new Image();img.src=book[page+1]}
}
function play(){
 const el=v
 if(!el)return
 if(el.ended)el.currentTime=0
 const promise=el.play()
 if(promise)promise.catch(e=>{if(v===el&&e.name==='NotAllowedError'){notice(screenMode==='TV'?'Press OK to play.':'Tap Play to start.');controls();sync431()}})
}
function load(c){
 if(!c.pos)c.pos=window.viewerPos?.(c.paths[0].slice(3))||0
 const focus=stage.hidden?document.activeElement:priorFocus
 stop();priorFocus=focus;stage.hidden=false;title=c.title;$('name').textContent=title
 $('library').inert=true
 document.body.classList.add('playing431')
 const reading=c.type==='image'
 stage.classList.toggle('reading',reading)
 $('music').hidden=c.type!=='audio';$('music').textContent=title
 tool('toggle').hidden=reading;$('pageCount').hidden=!reading
 playerIcon('back',reading?'previous':'back',reading?'Previous page':'Back 10 seconds')
 playerIcon('forward',reading?'next':'forward',reading?'Next page':'Forward 10 seconds')
 if(reading){
  book=c.paths;mode='Reading';const img=document.createElement('img');img.id='page';img.alt=title
  img.onerror=()=>{if(img.isConnected)notice('Page unavailable')};img.onload=()=>{if(img.isConnected)notice('')}
  $('screen').appendChild(img);turn(c.pos||0)
  stopReader440=window.AfoReader?.mount($('screen'),null,()=>img,()=>{
   if(page>=book.length-1)return false
   turn(page+1);return true
  })
 }else{
  const el=v=document.createElement(c.type);mode='Loading'
  el.playsInline=true;el.preload='auto';rate.value='1'
  el.onloadedmetadata=()=>{if(v!==el)return;if(c.pos>0&&c.pos<el.duration)el.currentTime=c.pos;sync431()}
  el.onplaying=()=>{if(v===el){mode='Playing';notice('');sync431();controls()}}
  el.save433=()=>{if(v===el)window.trackExplorer?.(c.paths[0].slice(3),el.currentTime,el.duration,true)}
  el.onseeked=el.save433
  el.onpause=()=>{if(v===el){el.save433();mode='Paused';sync431();controls()}}
  el.onended=()=>{if(v===el){el.save433();mode='Ended';sync431();controls()}}
  el.onerror=()=>{if(v===el){mode='Unavailable';notice('Cannot play this title. Try another result.');controls()}}
  el.onvolumechange=sync431;el.onprogress=el.ondurationchange=progress431
  $('screen').appendChild(el);let last=-1
  el.ontimeupdate=()=>{if(v===el){progress431();const now=Math.floor(el.currentTime/5);if(now!==last||el.ended){last=now;window.trackExplorer?.(c.paths[0].slice(3),el.currentTime,el.duration)}}}
  el.src=c.paths[0];play()
 }
 sync431();controls();tool(book?'forward':'toggle').focus({preventScroll:true})
}
function fullscreen431(){
 const request=stage.requestFullscreen||stage.webkitRequestFullscreen
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>notice('Exit full screen using Back.'))
 else if(request){
  try{request.call(stage)?.catch(()=>notice('Full screen is unavailable on this device.'))}
  catch{notice('Full screen is unavailable on this device.')}
 }else if(v?.webkitEnterFullscreen)v.webkitEnterFullscreen()
 else notice('Full screen is unavailable on this device.')
}
function action(op){
 controls()
 if(op==='stop'){stop();return}
 if(op==='full'){fullscreen431();return}
 if(book){stopReader440?.();$('screen').scrollTop=0;if(['previous','back','next','forward'].includes(op))turn(page+(['previous','back'].includes(op)?-1:1));return}
 if(!v)return
 if(op==='toggle')op=v.paused||v.ended?'play':'pause'
 if(op==='pause')v.pause()
 if(op==='play')play()
 if(op==='mute'){if(!v.volume){v.volume=1;v.muted=false}else v.muted=!v.muted}
 if(['louder','quieter'].includes(op)){v.muted=false;v.volume=Math.max(0,Math.min(1,v.volume+(op==='louder' ? 0.1 : -0.1)))}
 if(['back','forward'].includes(op)&&Number.isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+(op==='back'?-10:10)))
}
for(const b of bar431.querySelectorAll('[data-op]'))b.onclick=()=>action(b.dataset.op)
window.afoBack431=()=>{if(window.AfoMusic?.back()||window.afoWatchBack?.())return true;if(stage.hidden)return false;stop();return true}
for(const k of Object.keys(labels))button(document.querySelector('nav'),labels[k],()=>filter(k))
$('leave').onclick=async()=>{stopped=true;stop();try{await post('sync',{leave:true})}finally{location.reload()}}
document.onkeydown=e=>{
 if(!paired||document.querySelector('dialog[open]'))return
 if(!stage.hidden){
  if(['Escape','Backspace','GoBack'].includes(e.key)){e.preventDefault();stop();return}
  if(e.target.closest('.reader440')&&!e.key.startsWith('Arrow')||e.target.tagName==='SELECT')return
  if((e.target===rate||e.target===scrub||e.target===volume)&&!bar431.hidden){controls();return}
  const tv=screenMode==='TV'
  if(e.key===' '||e.key==='MediaPlayPause'||e.key==='Enter'&&bar431.hidden){
   e.preventDefault();action(book?'next':'toggle');return
  }
  if(['ArrowLeft','ArrowRight'].includes(e.key)&&(bar431.hidden||!tv)){
   e.preventDefault();action(e.key==='ArrowLeft'?'back':'forward');return
  }
  if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&['m','f','k'].includes(e.key.toLowerCase())){
   e.preventDefault();action(({m:'mute',f:'full',k:'toggle'})[e.key.toLowerCase()]);return
  }
  if(e.key.startsWith('Arrow')){
   e.preventDefault();controls()
   const buttons=Array.from(stage.querySelectorAll('.reader440 button,.reader440 select,#bar button')).filter(b=>b.getClientRects().length)
   const next=buttons.indexOf(document.activeElement)+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)
   buttons[Math.max(0,Math.min(buttons.length-1,next))]?.focus()
  }
  return
 }
 if(e.defaultPrevented||e.target.tagName==='SELECT'||e.target.type==='range')return
 if(!paired||!e.key.startsWith('Arrow'))return
 if(e.target===$('findTV')&&['ArrowRight','ArrowLeft'].includes(e.key))return
 e.preventDefault()
 const buttons=[...document.querySelectorAll($('stage').hidden?'#rail button,.music440 button,.music440 select,.dock440 button,#library [data-x],#leave,#lookButton,#findTV,#searchTV,.titleHelp button,.catalogCard select,.catalogCard button,#resultsTV button,nav button,#feature331,#grid button':'#bar button')].filter(b=>!b.hidden&&b.getClientRects().length)
 const i=buttons.indexOf(document.activeElement),cols=getComputedStyle($('grid')).gridTemplateColumns.split(' ').length
 const first=buttons.findIndex(b=>b.parentElement===$('grid'))
 const side=document.body.dataset.look==='Midnight'&&innerWidth>960
 const horiz=e.key==='ArrowLeft'||e.key==='ArrowRight'
 const step=first>=0&&i>=first&&!horiz?cols:1
 let j=i+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-step:step)
 const inNav=document.activeElement.parentElement===document.querySelector('nav')
 if(first>=0){
  if(inNav&&e.key===(side?'ArrowRight':'ArrowDown'))j=first-1
  if(i>=first&&j<first&&e.key==='ArrowUp')j=first-1
  if(side&&i===first-1&&e.key==='ArrowLeft')j=buttons.indexOf(document.querySelector('nav button.active'))
 }
 if(buttons[j])buttons[j].focus()
}
$('pcJoin').onsubmit=async e=>{
 e.preventDefault()
 $('connect').disabled=true
 try{
  const res=await post('connect',{remember:$('trust').checked,code:$('pcPin').value})
  $('feedback').textContent=res.ok?'Connected':'That code is incorrect, expired or already used. On the PC, open Server console → Devices and create a new code.'
 }catch{$('feedback').textContent='Connection interrupted.'}
 finally{$('pcPin').value='';$('connect').disabled=false}
}
$('tryJoin').onclick=()=>location.reload()
async function start(){
 const r=await post('new',{})
 if(r.status===403){
  $('status').textContent='Waiting for setup'
  $('joinHeading').textContent='Finish setup on the PC'
  $('ownerPending').hidden=false
  return
 }
 if(!r.ok)throw Error()
 const data=await r.json()
 $('joinGuide').hidden=!!data.paired
 $('trustLabel').hidden=data.mode!=='Trusted devices'
 if(screenMode==='TV'&&data.pin){
  $('remoteChoice').hidden=false
  $('pin').textContent=data.pin
  $('qr').src='/tv/qr'
 }
 $('status').textContent=data.paired?'Connecting…':'Ready to pair'
 while(!stopped){
  try{
   const res=await post('sync',{paired,ack,title,mode,pos:book?page+1:v?Math.floor(v.currentTime):0,duration:book?book.length:v?Math.floor(v.duration)||0:0,notice:$('warning').textContent})
   if(res.status===401){stop();location.reload();return}
   if(!res.ok)throw Error()
   const d=await res.json()
   if(!paired&&d.paired){
    await library();paired=true;$('setup').hidden=true;$('library').hidden=$('leave').hidden=false
    document.querySelector('nav button').focus()
   }
   if(paired)$('status').textContent='Connected to Central'
   for(const c of d.commands)if(c.seq>ack){ack=c.seq;if(c.op==='load')load(c);else action(c.op)}
  }catch(e){$('status').textContent='Reconnecting…';await new Promise(r=>setTimeout(r,1800))}
 }
}
start().catch(()=>{$('status').textContent='Central unavailable. Retrying…';setTimeout(()=>location.reload(),6000)})
function cover330(button,kind){
 const [a,b,shape]=({
 Movie:['#597aff','#ff8ca3','M32 17v30l24-15z'],
 Series:['#2c87ff','#58efe4','M16 19h34v24H16zM26 49h14M26 12l6 6 6-6'],
 Anime:['#ac57ff','#ffbb67','M32 10Q34 29 53 32Q34 35 32 54Q29 35 11 32Q29 29 32 10Z'],
 Manga:['#ff53ad','#997bff','M32 22Q23 16 13 18V45Q23 43 32 49Q41 43 51 45V18Q41 16 32 22V49'],
 Music:['#ff5e82','#ffc452','M15 29v6M22 22v20M29 13v38M36 25v14M43 18v28M50 27v10']
 })[kind]||['#597aff','#ff8ca3','M23 17v30l24-15z']
 button.dataset.category=kind
 const art=document.createElement('span')
 art.className='art330'
 art.setAttribute('aria-hidden','true')
 art.style.setProperty('--sky',a)
 art.style.setProperty('--sun',b)
 art.innerHTML='<svg viewBox="0 0 64 64"><path d="'+shape+'" stroke="white" stroke-width="3.4" fill="'+(kind==='Movie'?'white':'none')+'" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 button.insertBefore(art,button.firstChild)
}
const tvChapters=bindDiscover({
 paired:true,input:$('findTV'),go:$('searchTV'),area:$('resultsTV'),status:$('msgTV'),kind:()=>selectedKind,
 reset:[document.querySelector('nav')],card:(r,label)=>{
  const b=button($('resultsTV'),'',null)
  const tag=document.createElement('small');tag.textContent=label
  b.appendChild(tag);b.appendChild(document.createTextNode(r.title));const op=document.createElement('small');op.textContent=r.type==='image'?'Read':r.type==='audio'?'Listen':'▶ Play';b.appendChild(op)
  cover330(b,r.kind)
  return b
 },
 play:r=>{
  if(!r.chapters)return load({title:r.title,type:r.type,paths:(r.pics||[r]).map(p=>'/tv'+p.src)})
  const g=$('resultsTV');g.textContent=''
  for(const ch of r.chapters){
   const b=button(g,ch.label,async()=>{
    try{
     b.disabled=true
     const pics=await tvChapters(ch)
     if(b.isConnected)load({title:r.title+' · '+ch.label,type:'image',paths:pics.map(p=>'/tv'+p.src)})
    }catch{$('msgTV').textContent='Chapter unavailable. Try another chapter.'}
    finally{b.disabled=false}
   })
  }
  g.firstElementChild?.focus()
 }
})
$('findTV').oninput=()=>filter(selectedKind)
