const $=s=>document.querySelector(s)
let rows=[],tab='All'
function item(parent,tag,name){const el=document.createElement(tag);el.textContent=name;parent.append(el);return el}
const labels={All:'All',Movie:'Movies',Series:'TV',Anime:'Anime',Manga:'Manga',Music:'Music'}
const modal=$('dialog'),content=$('dialog div')
$('#close').onclick=()=>modal.close()
function flush433(){(document.querySelector('.watchFrame video')||content.querySelector('audio'))?.save433?.()}
window.addEventListener('pagehide',flush433)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush433()})
modal.onclose=()=>{window.AfoReader?.close();flush433();content.replaceChildren();modal.classList.remove('bookReader');window.exDraw?.()}
function showPages(title,pages){
 modal.classList.add('bookReader')
 $('dialog h2').textContent=title
 content.replaceChildren()
 pages.forEach((p,i)=>{
  const img=item(content,'img','')
  img.loading='lazy';img.src=p.src;img.alt=title+' · Page '+(i+1)
 })
 window.AfoReader?.mount(modal,content)
 modal.scrollTop=0
 $('#close').focus({preventScroll:true})
}
function trackMedia(el,r){
  el.onloadedmetadata=()=>{const n=Number(r.resume440||window.viewerPos?.(r.src)||0);if(n>0&&n<el.duration)el.currentTime=n}
  el.save433=el.onpause=el.onended=el.onseeked=()=>{if(el.isConnected)window.trackExplorer?.(r.src,el.currentTime,el.duration,true)}
  el.ontimeupdate=()=>{window.trackExplorer?.(r.src,el.currentTime,el.duration)}
}
function show(r,replace=false){
 if(r.type==='video'){
  if(!replace&&document.querySelector('.watchDialog[open]'))return
  trackMedia(window.afoVideo(r.title,r.src,()=>window.exDraw?.()),r)
  return
 }
 $('dialog h2').textContent=r.title
 modal.showModal()
 if(r.type==='image'){
  showPages(r.title,r.pics)
 }else{
  const el=item(content,r.type,'');el.controls=true;el.src=r.src
  trackMedia(el,r)
  const cast=item(content,'button','Cast to TV')
  const note=item(content,'p','')
  cast.onclick=async()=>{
   note.textContent='For private local streams, use your browser’s Cast tab option. Keep this tab open.'
   if(el.remote?.prompt)try{await el.remote.prompt()}catch{}
   else if(el.webkitShowPlaybackTargetPicker)el.webkitShowPlaybackTargetPicker()
  }
  el.onerror=()=>note.textContent='This source could not be played.'
  el.play().catch(()=>{})
 }
}
function render(){
 const grid=$('#library29');grid.replaceChildren()
 for(const b of $('nav').children)b.setAttribute('aria-pressed',b.dataset.kind===tab)
 const matches=AfoTitles.library($('#query').value,tab)
 for(const r of rows.filter(x=>(tab==='All'||x.kind===tab)&&matches(x))){
  const b=mediaCard(grid,r,labels[r.kind]+(r.sample?' · Sample':''),r.kind)
  b.onclick=()=>show(r)
 }
 window.exDraw?.();$('#state').textContent=grid.childElementCount+' local titles · Search online sends the query to enabled providers'
}
for(const [k,v] of Object.entries(labels)){const b=item($('nav'),'button',v);b.dataset.kind=k;b.onclick=()=>{tab=k;render()}}
async function refresh(){try{const data=await (await fetch('/catalog')).json();rows=data.rows;$('#host').textContent=data.name;render()}catch{$('#state').textContent='Server unavailable. Check AFO Central and refresh.'}}
$('#refresh').onclick=refresh;$('#query').oninput=render;refresh()
async function settings29(data){
 const msg=$('#report')
 try{
  const r=await fetch('/settings',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!r.ok)throw Error()
  const s=await r.json()
  $('#choices').replaceChildren()
  for(const [key,label] of Object.entries(s.providers)){
   const l=item($('#choices'),'label','')
   const c=item(l,'input','');c.type='checkbox';c.checked=s.enabled[key];c.value=key
   l.append(' '+label)
  }
  $('#budget').value=s.limit
  $('#disk').value=s.disk.limit
  msg.textContent=(data?'Updated · ':'')+(s.used/1048576).toFixed(1)+' / '+s.limit+' MiB · '+(s.stats.hits||0)+' cache hits · '+(s.stats.misses||0)+' misses · '+(s.stats.errors||0)+' errors'
  const d=s.disk
  msg.textContent+=' · Disk '+(d.size/1048576).toFixed(1)+' MiB · '+d.hits+' disk hits · '+((d.raw-d.stored)/1048576).toFixed(2)+' MiB saved · '+d.errors+' disk errors · '+(s.stats.failovers||0)+' failovers · '+(s.stats.retries||0)+' retries'
 }catch{msg.textContent='Could not read or update settings.'}
}
$('#policy').onsubmit=e=>{e.preventDefault();settings29({enabled:Object.fromEntries([...document.querySelectorAll('#choices input')].map(c=>[c.value,c.checked])),disk:Number($('#disk').value),limit:Number($('#budget').value)})}
$('#purge').onclick=()=>settings29({clear:true})
$('#metrics').onclick=()=>settings29()

const chapterPages=bindDiscover({
 input:$('#query'),go:$('#lookup29'),area:$('#internet29'),status:$('#message29'),kind:()=>tab,
 reset:[$('nav'),$('#refresh')],card:(r,label)=>mediaCard($('#internet29'),r,label,r.kind),
 play:(r,replace=false)=>{
  if(!r.chapters)return show(r,replace)
  $('dialog h2').textContent=r.title
  modal.showModal()
  for(const ch of r.chapters){
   const b=item(content,'button',ch.label)
   b.onclick=async()=>{
    try{
     b.disabled=true
     const pics=await chapterPages(ch)
     if(!modal.open||!b.isConnected)return
     showPages(r.title+' · '+ch.label,pics)
    }catch{b.disabled=false;b.textContent='Retry '+ch.label}
   }
  }
 }
})
async function connection(){
 try{
  const d=await (await fetch('/connection')).json()
  for(const [id,url] of [['#joinAddress',d.ip],['#joinName',d.name]]){
   const host=$(id);host.replaceChildren()
   const link=item(host,'a',url);link.href=url;link.target='_blank';link.rel='noopener'
  }
  $('#joinName').append(' · '+d.discovery)
  const proof=$('#proof');proof.replaceChildren()
  for(const [name,value] of Object.entries({'IP certificate':d.ipfp,'Name certificate':d.namefp,...d.clients})){
   item(proof,'p',name+' · '+value.toUpperCase())
  }
  if(d.discovery==='Starting')setTimeout(connection,2000)
 }catch{$('#joinAddress').textContent='Start Central to get your connection addresses.'}
}
connection()
async function devices32(cmd,id){
 const host=$('#list32')
 try{
  const res=await fetch('/devices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd,id})})
  if(!res.ok)throw Error()
  const d=await res.json()
  $('#code32').textContent=d.code
  clearTimeout(devices32.timer);if(d.code)devices32.timer=setTimeout(()=>devices32('list'),180000)
  host.replaceChildren()
  for(const tv of d.devices){
   const row=item(host,'p',tv.name+' · '+new Date(tv.date*1000).toLocaleString()+' ')
   item(row,'button','Revoke').onclick=()=>{if(confirm('Revoke this TV’s access?'))devices32('revoke',tv.id)}
  }
 }catch{host.textContent='Device list unavailable.'}
}
$('#devices32').ontoggle=()=>{if($('#devices32').open)devices32('list')}
$('#issue32').onclick=()=>devices32('issue')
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
function mediaCard(parent,r,label,kind){
 const b=item(parent,'button','')
 b.type='button'
 b.className='mediaCard'
 cover330(b,kind)
 item(b,'span',label).className='mediaKind'
 item(b,'strong',r.title)
 const [action,d]=({
  audio:['Listen','M3 17v-5a9 9 0 0 1 18 0v5M3 13h4v7H5a2 2 0 0 1-2-2zM21 13h-4v7h2a2 2 0 0 0 2-2z'],
  image:['Read','M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14']
 })[r.type]||['Play','M6 4L20 12L6 20Z']
 const line=item(b,'span','')
 line.className='mediaLine'
 const pill=item(line,'span','')
 pill.className='mediaAction'
 pill.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'" fill="'+(action==='Play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 pill.append(action)
 if(r.pics?.length)item(line,'span',r.pics.length+(r.pics.length===1?' page':' pages'))
 b.setAttribute('aria-label',action+' '+r.title+' · '+label)
 return b
}
$('#openDevices').onclick=()=>{
 $('#connectInfo').open=$('#devices32').open=true
 $('#manage').scrollIntoView({block:'start'})
 $('#issue32').focus({preventScroll:true})
}
