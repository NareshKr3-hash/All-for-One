let profile=null,local=false,state={},pending=new Map(),positioning=false,writing=Promise.resolve()
async function api(path,data){
 if(['titles','search','auto','nexus'].includes(path)&&typeof online290==='function'&&online290()){
  if(device270())throw Error('Local search only')
  const action=path==='search'?'titles':path
  const result=await api('central',{op:'online',action,term:data.term,kind:data.kind,provider:data.provider,offset:data.offset})
  if(action==='titles')return result.rows||[]
  if(action==='nexus')return {...result,failed:[],checks:[{name:'Central · Internet Archive',count:result.rows.length,ms:-1}]}
  return result
 }
 const res=await fetch('/'+path,data?{credentials:'same-origin',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:path==='state'}:{credentials:'same-origin'})
 const body=await res.json()
 if(!res.ok)throw Error(body.error||'Service unavailable')
 return body
}
function persistent(e){return !e.src.startsWith('blob:')&&!e.external}
function readValue(k){
 const central=window.profile320?.get(k);if(central!==undefined)return central
 if(window.profile320?.id()){
  try{return JSON.parse(localStorage.getItem('afo32:'+window.profile320.id()+':'+k))}catch{return null}
 }
 if(profile)return state[k]
 try{return JSON.parse(localStorage.getItem('afo:'+k))}catch(err){return null}
}
function progressLabel(e){
 const n=Number(readValue(e.src))
 if(!n||!persistent(e))return ''
 return e.type==='image'?' · Page '+(n+1):' · Resume at '+Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
}
let commitTimer=0
function save(k,value,delay=false){
 if(window.profile320?.record(k,value))return
 if(window.profile320?.id()){
  localStorage.setItem('afo32:'+window.profile320.id()+':'+k,JSON.stringify(value));return
 }
 if(!profile){localStorage.setItem('afo:'+k,JSON.stringify(value));return}
 state[k]=value;pending.set(k,value)
 if(!delay)flush()
 else if(!commitTimer)commitTimer=setTimeout(flush,2000)
}
function flush(){
 clearTimeout(commitTimer);commitTimer=0
 for(const [key,value] of pending){
  writing=writing.then(()=>api('state',{key,value})).catch(()=>$('status').textContent='Sync failed. Check your connection and sign in again.')
 }
 pending.clear()
 return writing
}
window.addEventListener('pagehide',flush)
function refreshHostLinks(){
 if(local&&!document.hidden)window.afoLinks.refresh(document.querySelector('#internet .host-links'))
}
document.addEventListener('visibilitychange',refreshHostLinks)
async function sync(){
 const me=await api('me')
 profile=me.name;state=me.state;local=me.local
 refreshHostLinks()
 $('account').textContent=profile||'Sign in'
 $('register').hidden=!local;$('trust400').hidden=local||location.protocol!=='https:'||me.mode!=='Trusted devices'
}
function route401(){
 if(!local||!shield220||!location.hash)return
 const [action,encoded='']=location.hash.slice(1).split('/')
 history.replaceState(null,'',location.pathname+location.search)
 let q
 try{q=decodeURIComponent(encoded)}catch{return}
 if(action==='watch'&&/^[0-9]$/.test(q)){
  const pick=picks401[Number(q)]
  if(device270()||!$('autoservers').checked||$('pool').value!=='all')return searchAcross(pick.title,pick.kind)
  const last=history260().find(x=>x.id===pick.id)
  return player190({...pick},last?.s||1,last?.e||1)
 }
 if(action==='search'&&q)return searchAcross(q,'All')
 if(action==='category'&&Object.hasOwn(sections,q))document.querySelector('[data-kind="'+q+'"]')?.click()
 if(action==='library')[...document.querySelectorAll('nav button')].find(b=>b.textContent.trim()==='Library')?.click()
 if(action==='options')prefs2.show()
 if(action==='sources'){
  $('advanced').open=$('source400').open=true
  $('source400').scrollIntoView({block:'start'})
 }
}
async function init(){
 await sync()
 if(typeof loadNexus==="function")loadNexus()
 const files=await api('catalog')
 group(files)
 if(filter==='Library')refreshCore()
 $('status').textContent='All for One 4.4.0 · Android   ·   '+(profile?'Signed in as '+profile+'  ·  '+files.length+' shared files':'Guest · Sign in for your library and synced progress')
}
function box(direct=false){
 $('feedback').textContent=''
 $('boxTitle').textContent=direct?'Play a direct HTTPS stream':profile||'Your profile'
 $('direct').hidden=!direct;$('login').hidden=direct||!!profile;$('settings').hidden=direct||!profile
 $('tryStreams').hidden=!direct
 $('managedLabel').hidden=!(local&&profile)
 $('cachePanel').hidden=direct||!local||!profile
 if(!$('cachePanel').hidden)cacheInfo()
 $('box').showModal()
}
$('account').onclick=()=>box()
$('urlBtn').onclick=()=>box(true)
$('dismiss').onclick=()=>$('box').close()
$('direct').onsubmit=e=>{
 e.preventDefault()
 const url=new URL($('link').value)
 if(url.protocol!=='https:')return $('feedback').textContent='Use an HTTPS link to a media file.'
 playLink({type:$('format').value,title:url.hostname,src:url.href,external:true})
}
$('login').onsubmit=async e=>{
 e.preventDefault()
 try{
  await api((e.submitter||document.activeElement||{}).id==='register'?'register':'login',{name:$('username').value,password:$('password').value,remember:$('remember400').checked})
  location.reload()
 }catch(error){$('feedback').textContent=error.message}
}
$('logout').onclick=async()=>{await flush();await api('logout',{});location.reload()}
async function cacheInfo(update={}){
 try{
  const c=await api('cache',update)
  $('usage').textContent=(c.used/1048576).toFixed(2)+' / '+c.limit+' MiB · '+c.hits+' hits · '+c.misses+' misses · '+c.evictions+' evicted'
  $('cacheSize').replaceChildren(...[...new Set([1,2,4,8,16,c.max])].filter(n=>n<=c.max).map(n=>new Option(n+' MiB',n,false,n===c.limit)))
 }catch(e){$('usage').textContent=e.message}
}
$('cacheSize').onchange=e=>cacheInfo({limit:Number(e.target.value)})
$('clear').onclick=()=>cacheInfo({clear:true})
let preparing=false
async function playLink(item){
 if(preparing)return
 try{
  if(!await allowMedia(item.src)){$('feedback').textContent='AdGuard blocked this domain.';return}
 }catch(e){$('feedback').textContent='Could not check this domain.';return}
 const path=new URL(item.src).pathname.toLowerCase()
 const protocol=['HLS','DASH'].includes(item.type)?item.type:path.endsWith('.m3u8')?'HLS':path.endsWith('.mpd')?'DASH':null
 if(protocol){
  $('box').close()
  openItem({...item,type:'video',protocol,mime:protocol==='HLS'?'application/x-mpegurl':'application/dash+xml'})
  return
 }
 if(local&&profile&&$('managed').checked){
  if(!$('box').open){
   box(true)
   $('link').value=item.src
   $('format').value=item.type
  }
  preparing=true
  $('feedback').textContent='Checking stream…'
  try{
   const result=await api('stream',{url:item.src})
   if(!$('box').open||$('direct').hidden||$('link').value!==item.src&&new URL($('link').value).href!==item.src)return
   Object.assign(item,result)
  }catch(e){
   $('feedback').textContent=e.message+' Uncheck “Use rolling cache” for direct playback.'
   return
  }finally{preparing=false}
 }
 $('box').close()
 openItem(item)
}
function list(){return readValue('bookmarks')||[]}
function showResults(rows,saved=false){
 $('results').replaceChildren()
 for(const r of rows){
  const card=make('article'),kind=make('small'),title=make('h3'),desc=make('p'),action=make('button')
  if(r.art&&r.art.startsWith('https://')&&!guardState.enabled){
   const img=make('img');img.src=r.art;img.loading='lazy';img.alt='';img.onerror=()=>img.remove();card.append(img)
  }
  kind.textContent=[r.kind,r.year].filter(Boolean).join(' · ')
  title.textContent=r.title;desc.textContent=r.about
  action.textContent=list().some(x=>x.url===r.url)?'Remove':'+ My list'
  action.onclick=()=>{
   const old=list(),next=old.filter(x=>x.url!==r.url)
   if(next.length===old.length)next.unshift(r)
   if(next.length>24){$('message').textContent='Your list holds 24 titles. Remove one to add another.';return}
   save('bookmarks',next);showResults(saved?next:rows,saved)
  }
  card.append(kind,title,desc,action)
  const hit=items.find(x=>sameEdition(x,r))
  if(hit)editionAction(card,hit)
  else btn(card,'Find in AFO',()=>{
   $('kind').value=broadType(r)
   searchAcross(r.title,broadType(r),true,true)
  },true)
  if(local&&profile&&r.kind!=='Manga'){
   const candidates=items.filter(x=>x.id&&x.kind===r.kind&&normalized(x.title)===normalized(r.title))
   if(candidates.length){
    const apply=make('button')
    apply.textContent='Apply metadata · '+candidates.length+' matching'
    apply.onclick=async()=>{
     if(!confirm('Update artwork, description and year for '+candidates.length+' matching '+r.kind+' files?'))return
     apply.disabled=true
     let count=0
     try{
      for(const x of candidates){
       const fields={title:x.title,kind:x.kind,year:r.year||x.year||'',about:r.about||x.about||''}
       if(episodic(x)){fields.season=x.season;fields.episode=x.episode}
       const art=r.art||x.art||''
       if(art.startsWith('https://'))fields.art=art
       await coreCall('edit',{id:x.id,fields})
       Object.assign(x,fields);count++
      }
      apply.textContent='Updated '+count+' matching'
     }catch(e){apply.disabled=false;$('message').textContent=count+' updated · '+e.message}
    }
    card.append(apply)
   }
  }
  $('results').append(card)
 }
 if(saved)$('message').textContent=rows.length?'My list · '+rows.length+' saved':'Save discoveries here with + My list.'
}
let requestID=0
$('saved').onclick=()=>{requestID++;$('discoverSpelling').hidden=true;$('matches').replaceChildren();showResults(list(),true)}
$('search').onsubmit=e=>{e.preventDefault();searchAcross($('query').value,$('kind').value,true)}
$('message').textContent='Search all categories or choose On this device to stay offline.'
const languages={en:'English'}
function options(el,values){
 el.replaceChildren()
 for(const [code,label] of Object.entries(values))el.add(new Option(label,code))
}
options($('target'),languages)
let bubble=-1
function configureReader(e){
 $('scanner').hidden=!!e.demo
 options($('lang'),e.demo?{en:'English',hi:'हिन्दी'}:languages)
 $('textChoice').hidden=!e.demo;$('lang').disabled=!e.demo
 options($('language'),e.demo?{en:'English',hi:'हिन्दी'}:{translation:'Translated',text:'Original'})
 if(!e.demo){
  e.scans=e.scans||{}
  note.textContent='English OCR runs in this browser. Scan one page at a time.'
 }
}
function showText(){
 if(!current||current.demo)return
 if(useScript(current))return
 options($('lang'),languages)
 bubble=-1
 const scan=current.scans[index]
 $('focus').disabled=!scan||!scan.rows.length;$('talk').disabled=false
 pages.querySelectorAll('.bubble').forEach(b=>b.remove())
 for(const [i,p] of [...pages.children].entries()){
  const cap=p.querySelector('figcaption'),data=current.scans[i]
  cap.hidden=!data||!data.rows.length
  cap.textContent=data&&data.rows.map(r=>r[$('language').value]).join('  ·  ')||''
 }
 if(scan)$('lang').value=scan.lang
}
function highlight(i){
 const row=current.scans[index].rows[i],page=pages.children[index]
 bubble=i
 pages.querySelectorAll('.bubble').forEach(b=>b.remove())
 const el=make('div'),[x,y,x2,y2]=row.box
 el.className='bubble'
 Object.assign(el.style,{left:x/10+'%',top:y/10+'%',width:(x2-x)/10+'%',height:(y2-y)/10+'%'})
 page.querySelector('.frame').append(el)
 positioning=true
 pages.scrollTop+=el.getBoundingClientRect().top-pages.getBoundingClientRect().top-30
 requestAnimationFrame(()=>requestAnimationFrame(()=>positioning=false))
 note.textContent='Panel '+row.panel+' · '+row[$('language').value]
}
$('focus').onclick=()=>{stop();highlight((bubble+1)%current.scans[index].rows.length)}
$('scan').onclick=async()=>{
 stop()
 const entry=current,i=index,lang=$('target').value
 $('scan').disabled=true
 note.textContent='Recognizing English on page '+(i+1)+'…'
 try{
  const img=pages.children[i].querySelector('img')
  await img.decode()
  const scale=Math.min(1,1500/Math.max(img.naturalWidth,img.naturalHeight))
  const canvas=make('canvas');canvas.width=img.naturalWidth*scale;canvas.height=img.naturalHeight*scale
  canvas.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,canvas.width,canvas.height)
  if(!window.Tesseract)await new Promise((resolve,reject)=>{
   const script=make('script');script.src='tesseract.min.js';script.onload=resolve
   script.onerror=()=>reject(Error('OCR unavailable. Check the server.'));document.head.append(script)
  })
  const w=await Tesseract.createWorker('eng',1,{
   workerPath:location.origin+'/worker.min.js',corePath:location.origin+'/tesseract-core-lstm.wasm.js',
   langPath:location.origin,workerBlobURL:false,cacheMethod:'none'
  })
  const rows=[]
  try{
   await w.setParameters({tessedit_pageseg_mode:'11'})
   const result=await w.recognize(canvas,{}, {blocks:true})
   for(const block of result.data.blocks||[])for(const paragraph of block.paragraphs){
    const text=paragraph.text.trim()
    if(!/[a-z]{2}/i.test(text)||paragraph.confidence<55)continue
    const {x0,y0,x1,y1}=paragraph.bbox
    const region=canvas.getContext("2d").getImageData(x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0)).data
    let bright=0
    for(let j=0;j<region.length;j+=16)if(region[j]+region[j+1]+region[j+2]>650)bright++
    if(bright*16/region.length<.16)continue
    const box=[x0/canvas.width,y0/canvas.height,x1/canvas.width,y1/canvas.height].map(v=>Math.round(v*1000))
    rows.push({text,translation:text,box,panel:rows.length+1})
   }
   const dir=$('order').value==='rtl'?-1:1
   rows.sort((a,b)=>Math.abs(a.box[1]-b.box[1])<45?dir*(a.box[0]-b.box[0]):a.box[1]-b.box[1])
   rows.forEach((r,j)=>r.panel=j+1)
  }finally{await w.terminate()}
  const untranslated=false
  entry.scans[i]={rows,lang:untranslated?'en':lang}
  if(current===entry&&index===i){
   showText()
   note.textContent=untranslated?'Translation unavailable. Showing original OCR text.':rows.length?rows.length+' bubbles · '+languages[lang]+' · Review AI text for errors.':'No dialogue detected.'
  }
 }catch(err){if(current===entry)note.textContent=err.message}
 finally{$('scan').disabled=false}
}
function speakScan(){
 const lang=$('lang').value
 if(lang!==current.scans[index].lang&&$('language').value!=='text'){
  note.textContent='Choose Original text to speak the source, or scan into the selected voice language.'
  return
 }
 const voice=synth&&synth.getVoices().find(v=>v.lang.toLowerCase().startsWith(lang))
 if(!voice){note.textContent='No '+languages[lang]+' voice available on this device.';return}
 const token=epoch
 speaking=true;$('talk').textContent='Stop voice'
 function say(i){
  if(token!==epoch)return
  const data=current.scans[index]
  highlight(i)
  const row=data.rows[i]
  const u=new SpeechSynthesisUtterance($('language').value==='text'?row.text:row.translation)
  u.voice=voice;u.lang=voice.lang;u.rate=Number($('pace').value)
  u.onerror=()=>{if(token===epoch){stop();note.textContent='Speech failed. Check your device voice.'}}
  u.onend=()=>{
   if(token!==epoch)return
   if(i+1<data.rows.length)say(i+1)
   else if(current.scans[index+1]&&current.scans[index+1].lang===data.lang&&current.scans[index+1].rows.length){jump(index+1);say(0)}
   else stop()
  }
  synth.speak(u)
 }
 say(0)
}
render()
window.addEventListener("DOMContentLoaded",()=>init().then(route401).catch(()=>$('status').textContent='Could not connect to the local server.'))
window.addEventListener('focus',async()=>{
 if(profile&&!current&&pending.size===0){
  await writing
  const me=await api('me')
  if(me.name!==profile)location.reload()
  else{state=me.state;render()}
 }
})
