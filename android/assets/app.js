if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(...children){this.textContent='';this.append(...children)}
if(!HTMLImageElement.prototype.decode)HTMLImageElement.prototype.decode=function(){
 return this.complete?Promise.resolve():new Promise((done,fail)=>{this.onload=done;this.onerror=fail})
}
const $=id=>document.getElementById(id), make=t=>document.createElement(t)
const lines={
 es:['Al atardecer, el último tren salió de la ciudad. Yo era su único pasajero.','Al otro lado de la bahía, las luces se apagaron una a una.','Una luna roja se alzó y el tren se detuvo lentamente.','Alguien había escrito en el cristal: «Mira atrás».','En el mar despertaba una segunda ciudad.'],
 ja:['夕暮れに、最終列車が街を出た。乗客は私一人だった。','湾の向こうで、明かりが一つずつ消えていった。','赤い月が昇り、列車はゆっくりと止まった。','窓ガラスに誰かが「振り返って」と書いていた。','海の中で、もう一つの街が目を覚ましつつあった。'],
 en:['At sunset, the last train left the city. I was its only passenger.','Across the bay, the lights went out one by one.','A red moon rose, and the train slowed to a stop.','On the glass, someone had written, “Look back.”','In the sea, a second city was waking up.'],
 hi:['सूरज ढलते ही आखिरी ट्रेन शहर से निकली। उसमें मैं अकेला यात्री था।','खाड़ी के उस पार एक-एक करके बत्तियाँ बुझने लगीं।','लाल चाँद निकला और ट्रेन धीरे-धीरे रुक गई।','शीशे पर किसी ने लिखा था, “पीछे देखो।”','समुद्र में एक और शहर जाग रहा था।']
}
const modes={video:'Watch',image:'Read',audio:'Listen'}
const demo=['video','image','audio'].map((type,i)=>({type,title:'The Last Train',art:[0,2,1][i]+'.png',desc:['Animated short','Five-panel comic','Audio story'][i],src:['story.mp4','comic','story.mp3'][i],demo:true}))
let items=[],filter='Home',current,media,index=0,raf=0,epoch=0,speaking=false
const pages=$('pages'),note=$('note'),synth=window.speechSynthesis
function group(list){
 const pics=list.filter(e=>e.type==='image').sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}))
 const volumes=new Map()
 for(const pic of pics){
  const folder=pic.folder||''
  if(!volumes.has(folder))volumes.set(folder,[])
  volumes.get(folder).push(pic)
 }
 for(const [folder,book] of volumes)items.push({type:'image',title:folder||book[0].title,art:book[0].src,src:book[0].src,pics:book,desc:book.length+' pages · Manga'})
 items.push(...list.filter(e=>e.type in modes && e.type!=='image'))
 render()
}
function render(){
 if(typeof nexusView==='function')nexusView()
 if(typeof continueShelf==='function')continueShelf()
 $('grid').replaceChildren()
 const library=filter==='Library',browsing=filter==='Discover'||library
 $('core').hidden=!library
 $('discover').hidden=filter!=='Discover';$('libraryBar').hidden=browsing;$('grid').hidden=browsing
 document.querySelector('.hero').hidden=true
 $('title').textContent=filter==='Home'?'Your library':filter
 for(const entry of items){
  if(entry.lab||entry.demo)continue
  const mode=modes[entry.type]
  if(filter!=='Home'&&mode!==filter)continue
  const card=make('button'),cover=make('span'),tag=make('span'),sub=make('span')
  card.className='card';cover.className='cover';tag.className='tag';sub.className='sub'
  if(entry.art)cover.style.backgroundImage='url("'+entry.art+'")'
  tag.textContent=mode;sub.textContent=(entry.desc||'Personal media')+progressLabel(entry)
  cover.append(tag);card.append(cover,entry.title,sub);card.onclick=()=>openItem(entry)
  $('grid').append(card)
 }
}
function select(btn){
 filter=btn.textContent
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b===btn))
 render()
 if(filter==='Library')refreshCore()
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>select(b))
$('open').onclick=()=>$('files').click()
$('files').onchange=e=>{
 select(document.querySelector('nav button'))
 group([...e.target.files].map(f=>({type:f.type.split('/')[0],title:f.name,src:URL.createObjectURL(f)})))
 e.target.value=''
 $('grid').lastElementChild.scrollIntoView({block:'nearest'})
}
$('play').onclick=()=>openItem(demo[0])
$('read').onclick=()=>openItem(demo[1])
function remember(v){
 if(current&&window.profile320?.record(current.src,v))return
 if(current && persistent(current))save(current.src,v,true)
}
function openItem(e){
 if(e.feedMedia){playLink({...e,feedMedia:false});return}
 if(e.key&&!e.resolved)return prepareEdition(e)
 tv310.setup(e)
 current=e
 const saved=e.resumeAt??(Number(readValue(e.src))||0)
 $('heading').textContent=e.title
 $('reader').hidden=e.type!=='image'
 note.textContent=''
 $('modal').showModal()
 if(e.type==='image'){
  pages.replaceChildren()
  for(const [i,p] of (e.pics||lines.en).entries()){
   const panel=make('figure'),img=make('img')
   if(e.key)img.className='archivePage'
   else img.src=e.demo?i+'.png':p.src
   img.alt='Panel '+(i+1)
   if(e.demo)img.style.aspectRatio='2'
   const frame=make('div');frame.className='frame';frame.append(img);panel.append(frame)
   panel.append(make('figcaption'))
   pages.append(panel)
  }
  $('retryPages').hidden=!e.key;configureReader(e);readerSetup(e)
  captions();jump(Math.min(saved,pages.children.length-1))
  if(!e.demo&&!e.key)Promise.all([...pages.querySelectorAll('img')].map(img=>img.decode().catch(()=>{}))).then(()=>{if(current===e&&$('modal').open)jump(index)})
 }else{
  const el=media=make(e.type)
  if(e.type==='audio'&&e.art){const img=make('img');img.src=e.art;$('player').append(img)}
  el.controls=true;el.playsInline=true

  el.ontimeupdate=()=>{if(current===e)remember(el.ended?0:el.currentTime)}

  if(e.type==='video')child($('player'),'div','','localPicture').append(el)
  else $('player').append(el)
  attachTracks(el,e);mountPlayback(el,e,saved);setupSeries(el,e)
 }
}
function captions(){
 if(!current.demo)return showText()
 pages.querySelectorAll('figcaption').forEach((c,i)=>c.textContent=lines[$('language').value][i])
}
$('language').onchange=()=>{captions();jump(index)}
function mark(i){
 index=i;remember(i);nearbyPages();if(!current.demo)showText()
 $('counter').textContent=(i+1)+' / '+pages.children.length
 $('prev').disabled=i===0;$('next').disabled=i===pages.children.length-1
}
function jump(i){
 positioning=true;requestAnimationFrame(()=>requestAnimationFrame(()=>positioning=false))
 mark(i)
 pages.scrollTop+=pages.children[i].getBoundingClientRect().top-pages.getBoundingClientRect().top
}
pages.onscroll=()=>{
 if(!$('modal').open||!pages.clientHeight||positioning||speaking||!current||current.type!=='image')return
 const edge=pages.getBoundingClientRect().top+pages.clientHeight*.35
 let i=0
 for(const p of pages.children)if(p.getBoundingClientRect().top<=edge)i++
 if(pages.scrollTop+pages.clientHeight>=pages.scrollHeight-1&&pages.scrollTop>0)i=pages.children.length
 if(i&&i-1!==index)mark(i-1)
}
function stop(){
 window.AfoReader?.cancel()
 epoch++
 if(speaking)synth&&synth.cancel()
 speaking=false;cancelAnimationFrame(raf);raf=0
 $('talk').textContent='Narrate';$('auto').textContent='Auto-scroll'
}
for(const event of ['wheel','touchstart','pointerdown','keydown'])pages.addEventListener(event,stop,{passive:true})
$('prev').onclick=()=>{stop();jump(index-1)}
$('next').onclick=()=>{stop();jump(index+1)}
$('reset').onclick=()=>{stop();jump(0)}
$('auto').onclick=()=>{
 if(raf)return stop()
 stop()
 if(pages.scrollTop+pages.clientHeight>=pages.scrollHeight-1)jump(0)
 let pos=pages.scrollTop,last=performance.now()
 $('auto').textContent='Pause scroll'
 function tick(now){
  pos+=Math.min(100,now-last)*$('speed').value/1000;last=now;pages.scrollTop=pos
  if(pages.scrollTop+pages.clientHeight>=pages.scrollHeight-1)return stop()
  raf=requestAnimationFrame(tick)
 }
 raf=requestAnimationFrame(tick)
}
$('lang').onchange=()=>{stop();note.textContent=''}
$('talk').onclick=()=>{
 if(speaking)return stop()
 stop()
 if(current.scripts)return readScript()
 if(!current.demo){
  if(current.scans?.[index]?.rows?.length&&synth?.getVoices().some(v=>v.lang.toLowerCase().startsWith($('lang').value)))return speakScan()
  speaking=true;$('talk').textContent='Stop voice'
  return AfoReader.narrate(pages.children[index].querySelector('img'),Number($('pace').value),note,()=>{speaking=false;$('talk').textContent='Narrate'})
 }
 const lang=$('lang').value,voice=synth&&synth.getVoices().find(v=>v.lang.toLowerCase().startsWith(lang))
 if(!synth||(!voice&&synth.getVoices().length)){
  note.textContent='No '+readerLanguages[lang]+' voice available. Install a matching speech voice or try another browser.'
  return
 }
 note.textContent='';speaking=true;$('talk').textContent='Stop voice'
 const token=epoch
 function say(i){
  if(token!==epoch)return
  jump(i)
  const u=new SpeechSynthesisUtterance(lines[lang][i])
  u.lang=lang;u.rate=Number($('pace').value)
  if(voice)u.voice=voice
  u.onend=()=>{if(token===epoch){if(i===4)stop();else setTimeout(()=>say(i+1),350)}}
  u.onerror=()=>{if(token===epoch){stop();note.textContent='Speech unavailable. Check your device voices.'}}
  synth.speak(u)
 }
 say(index)
}
synth&&synth.getVoices()
$('close').onclick=()=>$('modal').close()
$('modal').onclose=()=>{
 endSeries();disposePlayback();stop();media&&media.pause();flush();media=null;current=null;render();$('player').replaceChildren();pages.replaceChildren()
 if(filter==='Library')drawLibrary()
}
