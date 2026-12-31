'use strict'
window.bindDiscover=function({input,go,area,status,kind,reset,card,play,paired=false}){
 let generation=0
 const help=document.createElement('div')
 help.className='titleHelp';help.hidden=true;help.setAttribute('role','status')
 area.before(help)
 function notice(message,label,action){
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.onclick=action
  help.replaceChildren(document.createTextNode(message+' '),b);help.hidden=false
 }
 const videoSearch=r=>query('channelSongs',r.title.slice(0,100),'Music',undefined,r.artist.slice(0,120))
 window.AfoMusic?.setVideoSearch?.(r=>input.dataset.only?Promise.resolve({off:true,reason:'local'}):videoSearch(r))
 const catalog=catalogPlayer(area,paired,query,play)
 const labels={Video:'Video',Movie:'Movie',Series:'TV',Music:'Music',Anime:'Anime',Manga:'Manga'}
 const tasks=new Set()
 const valid=s=>/^\/central\/[a-f0-9]{32}$/.test(s)
 function clear(){
  generation++;catalog.reset();help.hidden=true;help.replaceChildren()
  tasks.forEach(c=>c.abort());tasks.clear()
  area.removeAttribute("aria-busy");area.replaceChildren();status.textContent=''
 }
 input.addEventListener('input',()=>{
  clear()
  const raw=input.value.trim(),spec=AfoTitles.parse(raw,kind())
  if(spec.display&&AfoTitles.compact(raw)!==AfoTitles.compact(spec.display))
   notice('Did you mean',spec.display,()=>search(false))
 })
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go.click()}})
 reset.forEach(el=>el.addEventListener('click',clear))
 async function send(path,options,ms=14000){
  const c=new AbortController();tasks.add(c)
  const timer=setTimeout(()=>c.abort(),ms)
  try{
   const r=await fetch(path,{...options,signal:c.signal})
   if(!r.ok)throw Object.assign(Error('unavailable'),{status:r.status})
   return options.method==='HEAD'?r:await r.json()
  }finally{clearTimeout(timer);tasks.delete(c)}
 }
 function query(provider,term,kind,audioSource,artist){
  const action=provider==='poster'?'art':provider==='episodes'?'episodes':provider==='archive'?'nexus':provider==='peerFile'?'peerFile':'auto'
  const read=()=>send(paired?'/tv/search':'/online',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:provider==='episodes'?'archive':provider==='peerFile'?'peer':provider,action,term,kind,audioSource,artist}),priority:['tmdb','dexFeed','dexPages','itunes'].includes(provider)?'high':'auto'})
  const seq=generation
  return read().catch(async err=>{
   if(!paired||generation!==seq||!['tmdb','dexFeed','dexPages'].includes(provider)||err.status&&![502,504].includes(err.status))throw err
   await new Promise(resolve=>setTimeout(resolve,350))
   if(generation!==seq)throw err
   return read()
  })
 }
 // Resolve only the selected edition. Browsing the shelves requests covers,
 // never chapter pages or audio. The normal search lifecycle cancels stale results.
 function chapterOptions(chapters){
  // Providers often return multiple translations/scans of the same chapter.
  // Keep every distinct choice, including alternatives with the same page count.
  const unique=Array.from(new Map(chapters.map(ch=>[ch.id,ch])).values())
  const counts=new Map(),seen=new Map()
  const key=ch=>String(ch.chapter??'').trim()
  for(const ch of unique)counts.set(key(ch),(counts.get(key(ch))||0)+1)
  return unique.map(ch=>{
   const number=key(ch),version=(seen.get(number)||0)+1
   seen.set(number,version)
   let label=number?'Chapter '+number:'Unnumbered chapter'
   if(counts.get(number)>1){
    label+=' · Version '+version
    if(ch.pages>0)label+=' · '+ch.pages+(ch.pages===1?' page':' pages')
   }
   return {...ch,label}
  })
 }
 window.afoCollection=async (title,category,id,artist)=>{
  clear()
  const seq=generation,isBook=category==='Manga'
  area.setAttribute('aria-busy','true')
  status.textContent=isBook?'Finding chapters…':'Loading tracks…'
  status.scrollIntoView({block:'center'})
  try{
   const result=await query(isBook?'dexFeed':'album',id,category)
   if(seq!==generation)return
   if(result.off){status.textContent=(isBook?'MangaDex':'Internet Archive')+' is disabled on this server.';return}
   const items=result.rows.filter(r=>isBook?/^[a-f0-9-]{36}$/.test(r.id):valid(r.src))
   if(!items.length)throw Error('empty')
   if(isBook){
    status.textContent=paired?title+' · Choose a chapter':''
    play({title,type:'image',kind:category,chapters:chapterOptions(items)})
    return
   }
   status.textContent=title+' · '+artist+' · '+items.length+(items.length===1?' track':' tracks')
   const list=document.createElement('div')
   list.className='trackList'
   area.append(list)
   items.forEach((r,i)=>{
    const button=document.createElement('button')
    button.type='button'
    const number=document.createElement('span')
    number.textContent=String(i+1).padStart(2,'0')
    const text=document.createElement('strong')
    text.textContent=r.title
    const icon=document.createElement('span')
    icon.textContent='▶'
    button.append(number,text,icon)
    button.setAttribute('aria-label','Listen to '+r.title)
    button.onclick=()=>AfoMusic.play(items.map(x=>({...x,artist:x.artist||artist,album:title})),i,paired)
    const row=document.createElement('div')
    row.className='music440 albumChoice440'
    row.append(button);list.append(row)
    AfoMusic.directSource(row,button,{...r,artist:r.artist||artist},'archive')
   })
   list.querySelector('button').focus({preventScroll:true})
  }catch{
   if(seq!==generation)return
   status.textContent=''
   notice(isBook?'Chapters unavailable.':'Tracks unavailable.','Search other sources',()=>search(true))
  }finally{
   if(seq===generation)area.removeAttribute('aria-busy')
  }
 }
 window.afoAdded=async ()=>{
  clear()
  const seq=generation
  status.textContent='Loading discovered videos…'
  try{
   const d=await query('discovered','*','All')
   if(seq!==generation)return
   status.textContent=d.off?'PeerTube is paused in Sources.':d.rows.length?'Discovered videos':'No additions yet. An admin can scan in Source Discovery.'
   for(const row of d.rows)if(valid(row.src))card(row,row.provider).onclick=()=>play(row)
   status.scrollIntoView({block:'center'})
  }catch{if(seq===generation)status.textContent='Discovery is unavailable on this server.'}
 }
 go.onclick=()=>search(false)
 async function search(literal){
  clear()
  const raw=input.value.trim(),spec=AfoTitles.parse(raw,kind(),literal)
  const seq=generation,q=spec.q,k=spec.kind,seen=new Set(),tracks=[]
  if(k==='Music')AfoMusic.addResults([])
  if(spec.display)notice('Showing results for “'+spec.display+'”.','Search “'+raw+'” instead',()=>search(true))
  if(!q){status.textContent='Enter a title.';input.focus();return}
  const current=()=>seq===generation
  const canon=s=>String(s).toLowerCase().replace(/[\s:._-]+/g,'')
  const matches=s=>!!canon(q)&&canon(s).includes(canon(q))
  function relevant(r){
   if(r.type!=='video')return true
   const t=r.title.toLowerCase()
   if(/\b(reactions?|reacts?|review|recap|trailer|teaser|promo|amv|song|ost|soundtrack|audio track|opening|ending|gameplay|highlights?|clips?|shorts?|toonami)\b/.test(t))return false
   const episode=/\b(episode|ep|s\d+e\d+)\b/i.test(t)
   if(k==='Movie'&&episode)return false
   if(k==='All'&&r.kind==='Movie'&&episode)return false
   return true
  }
  const selected=k==='All'?Object.keys(labels).filter(x=>x!=='Video'):[k]
  const jobs=[]
  const only=input.dataset.only
  if(k==='Music'&&!only)AfoMusic.directory(area,q,()=>query('itunes',q,k),async(title,match,source)=>{
   if(source==='local'||source==='auto'){
    const hit=rows.find(r=>r.type==='audio'&&!r.sample&&valid(r.src)&&match(r))
    if(hit||source==='local')return hit
   }
   const fits=r=>valid(r.src)&&['cc0','pdm'].includes(r.license)&&match(r)&&
    (source==='auto'||source===(r.provider==='Internet Archive'?'archive':'open'))
   const found=tracks.find(fits)
   if(found)return found
   const d=await query('audio',title,'Music',source==='auto'?undefined:source)
   if(d.off)return {off:true}
   return d.rows.find(fits)
  },current,paired,{
   known:match=>rows.find(r=>r.type==='audio'&&!r.sample&&valid(r.src)&&match(r))||
    tracks.find(r=>valid(r.src)&&['cc0','pdm'].includes(r.license)&&match(r)),
   channel:videoSearch
  })
  const indexed=only?Promise.resolve():catalog.search(spec,k,current,title=>{
   if(current()&&!literal&&!spec.display)notice('Did you mean',title,()=>{
    input.value=title+(spec.year?' '+spec.year:'');input.dispatchEvent(new Event('input'));search(false)
   })
  }).catch(()=>{})
  let failed=0,disabled=0
  status.textContent='Checking available sources…';area.setAttribute('aria-busy','true')
  async function add(r,source){
   if(!current()||!relevant(r)||!valid(r.src)||!r.title||!matches(r.kind==='Music'?AfoTitles.musicText(r):r.title)||seen.has(r.src))return
   if(r.type==='image'&&(!r.pics?.length||r.pics.some(p=>!valid(p.src))))return
   seen.add(r.src)
   // HEAD on Central can retrieve the first media block. Do not download
   // sound while browsing a catalog. The audio player checks it on selection.
   if(r.type!=='audio'){
    const head=await send((paired?'/tv':'')+r.src,{method:'HEAD'},10000)
    if(!head.headers.get('content-type')?.startsWith(r.type+'/')||head.headers.get('content-length')==='0')throw Error('invalid')
   }
   if(!current())return
   const label=labels[r.kind]+' · '+source
   if(k==='Music'&&r.type==='audio'){
    tracks.push({...r,artist:r.artist||r.creator||source})
    if(AfoMusic.addResults(tracks)){status.textContent='';return}
   }
   catalog.add(r)
   const b=card(r,label)
   if(r.type==='video'&&r.kind==='Movie')b.dataset.warm440=r.src
   b.onclick=()=>r.type==='audio'?AfoMusic.play([r],0,paired):play(r)
   status.textContent=''
  }
  async function group(provider,category,process){
   if(only&&provider!==only&&!(only==='archive'&&provider==='episodes'))return
   const d=await query(provider,q,category)
   if(!current())return
   if(d.off){disabled++;return}
   const jobs=d.rows.filter(x=>matches(category==='Music'?AfoTitles.musicText(x):x.title||x.name)).slice(0,provider==='audio'?24:provider==='peer'||provider==='dex'?3:6).map(process)
   for(const result of await Promise.allSettled(jobs))if(result.status==='rejected')failed++
  }
  for(const category of selected){
   if(category==='Music')jobs.push(group('audio',category,r=>add({...r,type:'audio',kind:category},(r.provider||'Openverse')+' · '+String(r.license||'').toUpperCase())))
   else if(category==='Series'&&k==='All')jobs.push(group('episodes',k,r=>add(r,'Internet Archive')))
   else jobs.push(group('archive',category,r=>add(r,'Internet Archive')))
   if(category==='Manga')jobs.push(group('dex',category,async r=>{
    const feed=await query('dexFeed',r.id,category)
    if(!current()||!feed.rows.length)return
    const first=feed.rows[0],page=await query('dexPages',first.id,category)
    if(!page.pics?.length)return
    await add({kind:category,title:r.title,type:'image',pics:page.pics,src:page.pics[0].src,chapters:chapterOptions(feed.rows)},'MangaDex · '+feed.rows.length+' chapters')
   }))
  }
  if(k==='Anime')jobs.push(group('episodes',k,r=>add(r,'Internet Archive')))
  if(!only&&k==='All')jobs.push(group('discovered','All',r=>add(r,r.provider)))
  if(selected.some(x=>['Movie','Anime','Series'].includes(x)))jobs.push(group('peer',k,async r=>{
   const id=(r.embedPath||'').split('/').pop()
   if(!/^[a-zA-Z0-9-]{10,64}$/.test(id))return
   const data=await query('peerFile',id,k)
   if(data.files?.length)await add({kind:'Video',title:r.name,type:'video',src:data.files[0]},'PeerTube')
  }))
  for(const result of await Promise.allSettled(jobs))if(result.status==='rejected')failed++
  if(!current())return
  await indexed
  if(!current())return
  area.removeAttribute('aria-busy')
  if(catalog.has()||tracks.length||area.querySelector('.directory440'))status.textContent=''
  else if(!area.childElementCount)status.textContent=disabled===jobs.length?'Online sources are disabled.':failed?'No playable match verified. Some sources did not respond.':'No playable online matches for “'+q+'”.'
 }
 return async function chapter(ch){
  const page=await query('dexPages',ch.id,'Manga')
  if(!page.pics?.length||page.pics.some(x=>!valid(x.src)))throw Error('Missing pages')
  return page.pics
 }
}


// Shared viewing screen for Central, the paired client and local videos.
// Keep the media mounted while resizing, including on WebViews without fullscreen.
function makeWatchScreen(el){
 const dialog=el(document.body,'dialog','','watchDialog')
 dialog.setAttribute('aria-labelledby','watchTitle')
 dialog.setAttribute('aria-describedby','watchTag')
 const layout=el(dialog,'div','','watchLayout')
 const top=el(layout,'div','','watchTop')
 function action(parent,label,path,cls=''){
  const button=el(parent,'button','',cls)
  button.type='button'
  button.setAttribute('aria-label',label)
  button.title=label
  button.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
  el(button,'span',label)
  return button
 }
 const back=action(top,'Back','M20 12H4m7-7-7 7 7 7')
 const browseButton=action(top,'Browse','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','watchJump')
 browseButton.setAttribute('aria-controls','watchBrowse')
 const expand=action(top,'Full screen','M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')
 const screen=el(layout,'div','','watchScreen')
 const stage=el(screen,'div','','watchFrame')
 const shrink=action(screen,'Exit full screen','M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4','watchShrink')
 const side=el(layout,'div','','watchSide')
 const info=el(side,'div','','watchInfo')
 const meta=el(info,'div','','watchMeta')
 meta.id='watchTag'
 const heading=el(info,'strong')
 heading.id='watchTitle'
 const picks=el(info,'div','','watchPicks')
 const tools=el(info,'div','','watchTools')
 const label=el(tools,'div','Source','watchLabel')
 const controls=el(tools,'div','','watchSources')
 controls.setAttribute('role','group')
 const note=el(tools,'p')
 note.setAttribute('role','status')
 let dispose=null,previousOverflow=''
 const full=()=>document.fullscreenElement||document.webkitFullscreenElement
 const expanded=()=>dialog.classList.contains('expanded')
 function leave(){
  dialog.classList.remove('expanded')
  if(full()===screen){
   const exit=document.exitFullscreen||document.webkitExitFullscreen
   exit?.call(document)?.catch(()=>{})
  }
  if(dialog.open)expand.focus({preventScroll:true})
 }
 function fullscreen(){
  if(expanded()){leave();return}
  dialog.classList.add('expanded')
  const request=screen.requestFullscreen||screen.webkitRequestFullscreen
  // When the API is unavailable or denied, CSS still fills the visible viewport.
  try{request?.call(screen)?.catch(()=>{})}catch{}
  shrink.focus({preventScroll:true})
 }
 function changed(){
  if(!full()&&expanded())leave()
 }
 function goBack(){
  if(!dialog.open)return false
  if(expanded())leave()
  else if(dialog.classList.contains('showInfo')&&options.offsetWidth)options.click()
  else dialog.close()
  return true
 }
 expand.onclick=fullscreen
 shrink.onclick=leave
 back.onclick=()=>dialog.close()
 const options=action(top,'Options','M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6m6 4v6','watchOptions')
 options.onclick=()=>{
  const open=dialog.classList.toggle('showInfo')
  options.setAttribute('aria-expanded',String(open))
  if(open)info.scrollTop=0
 }
 dialog.oncancel=e=>{e.preventDefault();goBack()}
 dialog.onkeydown=e=>{
  if(e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key.toLowerCase()==='f'&&!e.repeat){e.preventDefault();fullscreen()}
  if(e.key==='GoBack'||e.key==='Backspace'){e.preventDefault();goBack()}
 }
 document.addEventListener('fullscreenchange',changed)
 document.addEventListener('webkitfullscreenchange',changed)
 function release(){
  dispose?.()
  dispose=null
  stage.replaceChildren();controls.replaceChildren();picks.replaceChildren()
  note.textContent=''
 }
 dialog.onclose=()=>{
  leave()
  document.documentElement.style.overflow=previousOverflow
  release()
 }
 function open(title,tag,cleanup){
  heading.textContent=title
  label.hidden=!!stage.querySelector('video')
  controls.setAttribute('aria-label',label.hidden?'Playback options':'Playback source')
  meta.textContent=tag
  dispose=cleanup
  dialog.classList.remove('showInfo')
  options.setAttribute('aria-expanded','false')
  if(!dialog.open){
   previousOverflow=document.documentElement.style.overflow
   document.documentElement.style.overflow='hidden'
   dialog.showModal()
   dialog.scrollTop=layout.scrollTop=side.scrollTop=info.scrollTop=0
  }
  dialog.dispatchEvent(new Event('afo-playing'))
 }
 window.afoWatchBack=goBack
 window.afoVideo=(title,src,cleanup)=>{
  if(dialog.open)release()
  const media=el(stage,'video')
  media.playsInline=media.controls=true
  media.src=src
  media.onerror=()=>note.textContent='This video could not be played.'
  const cast=action(controls,'Cast to TV','M3 18a3 3 0 0 1 3 3M3 13a8 8 0 0 1 8 8M3 9V4h18v15h-6')
  cast.onclick=async()=>{
   note.textContent='To cast a private stream, choose Cast tab in your browser.'
   if(media.remote?.prompt)try{await media.remote.prompt()}catch{}
   else media.webkitShowPlaybackTargetPicker?.()
  }
  open(title,'Video',()=>{
   media.save433?.()
   media.onpause=media.ontimeupdate=media.onseeked=media.onended=null
   media.pause()
   media.removeAttribute('src');media.load()
   cleanup?.()
  })
  media.play().catch(()=>{})
  return media
 }
 return {dialog,stage,controls,note,picks,meta,open,release,side,heading,browseButton}
}

function catalogPlayer(area,paired,query,play){
 const section=document.createElement('div')
 section.className='catalogPanel'
 section.hidden=true
 area.before(section)
 const el=(parent,tag,text,cls)=>{
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(text)n.textContent=text
  parent.appendChild(n)
  return n
 }
 const posterPath=s=>/^\/central\/[0-9a-f]{32}$/.test(s)
 const norm=s=>String(s).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]/gu,'')
 const {dialog,stage,controls,note,picks,meta,open,release,side,heading,browseButton}=makeWatchScreen(el)
 let frame=null,timer,attempt,activeIndex=0
 const sources=['CineSrc','MoonFlix']
 // Render only bounded text labels from the current MoonFlix frame. The helper
 // selects an existing button by index and name, never an arbitrary URL.
 const moonOrigin='https://player.moonflix.website'
 // Browser clients cannot access another origin's controls. Offer the
 // supported public embeds directly. Never accept an origin from a frame.
 const browserMenu=window.afoNativeMenu!==true&&(!paired||location.hash==='#computer')
 const browserServers=['Vidora','Nitno','Hexon','MoonFlix Player','Vidly','Ranger','Filem','Vidbolt']
 let recovery=null
 function browserPlayer(index,id,tv,s,e){
  const path=tv?'/tv/'+id+'/'+s+'/'+e:'/movie/'+id
  switch(index){
   case 0:return 'https://vidora.ac'+path+'?title=true&poster=true&autoplay=true&nextbutton=true'
   case 1:return 'https://vidout.pages.dev'+(tv?'/tv/'+id+'/S'+s+'/E'+e:path)
   case 2:return 'https://nxsha.space/embed'+path
   default:return moonOrigin+path
  }
 }
 const servers=el(controls.parentNode,'div','','watchServers')
 controls.after(servers)
 servers.hidden=true
 servers.setAttribute('role','group')
 servers.setAttribute('aria-label','MoonFlix servers')
 function moonMessage(type,fields={}){
  if(!browserMenu&&activeIndex===1&&frame&&dialog.open)
   frame.contentWindow?.postMessage({type,...fields},moonOrigin)
 }
 function mirrorMenu(){
  moonMessage('afo:moon-mirror',{visible:!servers.hidden&&!dialog.classList.contains('expanded')&&servers.getClientRects().length>0})
 }
 function renderServers(names,select){
  if(!Array.isArray(names)||names.length>32||names.some(x=>typeof x?.name!=='string'||!x.name.trim()||x.name.length>60))return
  const key=JSON.stringify(names.map(x=>x.name))
  if(servers.dataset.key!==key){
   servers.dataset.key=key
   servers.replaceChildren()
   el(servers,'div','Choose server','watchLabel')
   names.forEach(({name},index)=>{
    const b=el(servers,'button',name)
    b.type='button'
    if(select&&names[index].via){
     b.dataset.via='1'
     b.title='Choose '+name+' from the menu inside MoonFlix'
     el(b,'span','In player','serverHint')
     b.setAttribute('aria-label',name+' · In player')
    }
    b.onclick=()=>select?select(index):moonMessage('afo:moon-select',{index,name})
   })
  }
  names.forEach((x,i)=>servers.children[i+1].setAttribute('aria-pressed',String(x.selected===true)))
  servers.hidden=!names.length
  mirrorMenu()
 }
 new MutationObserver(()=>{if(dialog.open)AfoMusic.pause();mirrorMenu()}).observe(dialog,{attributes:true,attributeFilter:['class','open']})
 window.addEventListener('resize',mirrorMenu)
 const clearFrame=()=>{
  servers.hidden=true;servers.replaceChildren();delete servers.dataset.key
  clearTimeout(timer);stage.replaceChildren();frame=null
 }
 window.addEventListener('message',event=>{
  if(!dialog.open||!frame||event.source!==frame.contentWindow)return
  if(recovery){recovery.receive(event);return}
  const type=event.data?.type
  if(!browserMenu&&activeIndex===1&&event.origin===moonOrigin&&type==='afo:moon-list'){
   renderServers(event.data.names)
   return
  }
  if(event.origin!=='https://cinesrc.st'||activeIndex!==0)return
  if(type==='cinesrc:error'&&activeIndex===0)attempt(1)
  if(['cinesrc:play','cinesrc:timeupdate'].includes(type)){clearTimeout(timer);note.textContent=''}
 })
 // Desktop browser failover. A provider's iframe load is not proof that its
 // video is playing. Trust progress only from the current direct frame.
 function browserSession(row,id,episode){
  const tools=el(controls.parentNode,'div','','watchRecovery')
  servers.after(tools)
  const toggle=el(tools,'button')
  toggle.type='button'
  const retry=el(tools,'button','Retry source')
  retry.type='button';retry.onclick=()=>{tried.clear();start(server)}
  const next=el(tools,'button','Next server →')
  next.type='button'
  const time=el(tools,'span','','watchPosition')
  let auto=window.afoSwitchSetting?.()!==false
  const tried=new Set()
  let server=-1,monitored=null,key='',position=0,current=null
  const name=i=>i<0?'CineSrc':browserServers[i]
  const stamp=n=>[Math.floor(n/3600),Math.floor(n/60)%60,Math.floor(n%60)]
   .slice(n>=3600?0:1).map((v,i)=>i?String(v).padStart(2,'0'):v).join(':')
  function updateToggle(){
   toggle.textContent='Auto switch '+(auto?'on':'off')
   toggle.setAttribute('aria-pressed',String(auto))
  }
  updateToggle()
  toggle.onclick=()=>{
   auto=!auto;window.afoSwitchSetting?.(auto);updateToggle()
   if(current)current.since=performance.now()
   if(auto&&current?.failed)advance(false)
  }
  next.onclick=()=>advance(true)
  function checkpoint(value){
   const sec=Math.floor(value)
   if(sec===position)return
   position=sec
   time.textContent=sec?'Last position '+stamp(sec):''
   window.afoCheckpoint?.(key,sec)
  }
  function choose(i){
   if(i===server&&!current?.failed)return
   tried.clear()
   // The last five entries share MoonFlix's own menu. Selecting another
   // label within it should not tear down an already playing iframe.
   if(i>=3&&server>=3&&!current?.failed){
    server=i;drawServers();note.textContent=promptFor(i);return
   }
   start(i)
  }
  function promptFor(i){
   if(i>=3)return 'In the video, open Choose servers and select '+name(i)+'.'
   return position>=3&&i>0?'If needed, seek to '+stamp(position)+' in '+name(i)+'.':''
  }
  function drawServers(){
   renderServers(browserServers.map((name,i)=>({name,selected:i<3&&i===server,via:i>=3})),choose)
   servers.querySelector('.watchLabel').textContent=server>=3?'Choose server · In player':'Choose server'
  }
  function start(i){
   server=i
   attempt(i<0?0:1)
  }
  function advance(manual){
   if(!current||frame!==monitored||!dialog.open)return
   // Prefer players that accept a timestamp. Exclude the provider menu
   // from automatic selection: it could choose a server we already tried.
   const plan=server<0?[0,1,2]:server===0?(position>=3?[-1,1,2]:[1,2,-1]):
     server===1?[0,-1,2]:[0,-1,1]
   tried.add(server)
   const dest=plan.find(n=>!tried.has(n))
   if(dest===undefined){
    if(manual){tried.clear();start(plan[0]);return}
    note.textContent='No more direct servers. Use Next server to retry, or choose an in-player option.'
    return
   }
   start(dest)
  }
  function fail(){
   if(!current||current.failed||current.ended||!dialog.open||frame!==monitored)return
   current.failed=true
   if(auto&&!current.paused&&navigator.onLine!==false)advance(false)
   else note.textContent='Playback stopped. Try Next server.'
  }
  function attach(f,index){
   if(index===0)server=-1
   else if(server===-1)server=0
   const [s,e]=episode()
   const idKey=row.tv?'tv/'+id+'/'+s+'/'+e:'movie/'+id
   if(key!==idKey){
    key=idKey;tried.clear()
    const saved=window.afoCheckpoint?.(key)
    position=Number.isSafeInteger(saved)&&saved>0&&saved<604800?saved:0
    time.textContent=position?'Last position '+stamp(position):''
   }
   const pos=position>=3?position:0
   const t=performance.now()
   current={since:t,tick:t,loaded:false,progress:false,playing:false,paused:false,ended:false,failed:false,
    last:null,target:pos,stable:0,s:Number(s),e:Number(e)}
   monitored=f
   if(index===1)drawServers()
   const url=index===0?
    'https://cinesrc.st/embed/'+(row.tv?'tv/'+id+'?s='+s+'&e='+e+'&':'movie/'+id+'?')+'autoplay=true&autonext=false&quality=720'+(pos?'&t='+pos+'&continueprompt=false':''):
    browserPlayer(server,id,row.tv,s,e)+(pos&&server===0?'&startAt='+pos:'')
   current.origin=new URL(url).origin
   note.textContent='Opening '+name(server)+(pos&&server<=0?' at '+stamp(pos):'')+'…'
   f.onload=()=>{
    if(f!==frame||!current||current.failed||current.loaded)return
    current.loaded=true
    if(!current.playing)note.textContent=promptFor(server)||'Press Play to start. If the player blocks embedded playback, choose Next server.'
   }
   f.onerror=()=>{if(frame===f)fail()}
   f.src=url
  }
  function receive(event){
   const state=current
   if(!state||frame!==monitored||event.source!==frame.contentWindow||event.origin!==state.origin||!dialog.open||state.ended)return
   let msg=event.data
   if(typeof msg==='string'&&msg.length<4096)try{msg=JSON.parse(msg)}catch{return}
   if(!msg||typeof msg!=='object')return
   let action,data=msg
   if(server===-1&&typeof msg.type==='string'&&msg.type.startsWith('cinesrc:')){
    action=msg.type.slice(8)
    if(msg.data&&typeof msg.data==='object')data=msg.data
   }else if(server===0&&msg.type==='PLAYER_EVENT'){
    data=msg.data;action=data?.event
   }else if((server===1||server>=3)&&msg.event==='videoTimeUpdate'){
    action=msg.paused===true?'pause':'timeupdate'
   }else if(server===2&&msg.type==='nxsha:history'&&msg.version===1){
    if(!msg.playback)return
    data={...msg.playback,tmdbId:msg.media?.id,season:msg.media?.season,episode:msg.media?.episode}
    action=msg.event==='progress'?(data.paused?'pause':'timeupdate'):msg.event
   }else return
   if(!action||!data)return
   const mediaId=data.tmdbId??data.contentId
   if(mediaId!=null&&String(mediaId)!==String(id))return
   if(data.mediaType&&data.mediaType!==(row.tv?'tv':'movie'))return
   if(row.tv&&(Number(data.season??data.seasonNumber??state.s)!==state.s||
      Number(data.episode??data.episodeNumber??state.e)!==state.e))return
   if(action==='error'){fail();return}
   if(action==='waiting'||action==='stalled'){
    if(!state.paused&&!state.playing){state.playing=true;state.since=performance.now()}
    return
   }
   if(action==='ended'){
    state.ended=true;checkpoint(0);note.textContent='';return
   }
   if(action==='nextepisode'){state.ended=true;return}
   const now=performance.now()
   if(action==='play'||action==='playing'){
    if(!state.playing)state.since=now
    state.playing=true;state.paused=false;state.failed=false
    note.textContent=promptFor(server)
   }
   if(action==='pause'){state.paused=true;state.playing=false;state.since=now}
   if(action==='seeking'){state.since=now;return}
   if(!['seeked','timeupdate','pause','play','playing'].includes(action))return
   const n=data.currentTime
   if(!Number.isFinite(n)||n<0||n>604800||Number.isFinite(data.duration)&&data.duration>0&&n>data.duration+1)return
   if(action==='timeupdate'&&data.paused===false){state.paused=false;state.playing=true}
   const moved=state.last==null?n>0:Math.abs(n-state.last)>.05
   if(moved||action==='seeked'){
    if(action==='timeupdate'&&!state.paused)state.playing=true
    if(!state.stable)state.stable=now
    if(now-state.stable>45000)tried.clear()
    state.progress=true;state.since=now;state.failed=false
   }
   state.last=n
   // A replacement player can briefly report 0 before it applies a seek.
   if(state.target&&n<state.target-3&&action!=='seeked'){
    if(n>2)note.textContent='Resume at '+stamp(state.target)+' using the player timeline.'
    return
   }
   if(state.target&&n<1&&action==='seeked')return
   state.target=0
   if(server<3&&state.playing&&note.textContent)note.textContent=''
   if(n>0||action==='seeked')checkpoint(n)
  }
  const clock=setInterval(()=>{
   const state=current
   if(!state||!dialog.open||state.failed||state.ended||frame!==monitored)return
   const now=performance.now(),gap=now-state.tick
   state.tick=now
   if(document.hidden||gap>3500||state.paused||navigator.onLine===false){
    state.since=now;return
   }
   const elapsed=now-state.since
   if((!state.loaded&&!state.playing&&elapsed>=14000)||
      (state.playing&&elapsed>=(state.progress?10000:15000)))fail()
  },500)
  return {attach,receive,switchTo:index=>{
   tried.clear()
   start(index?0:-1)
  },stop(){clearInterval(clock);tools.remove();current=null;monitored=null}}
 }
 function launch(row,id,s,e,season,episode,replace=false){
  if(dialog.open&&!replace)return
  if(dialog.open)release()
  const category=row.kind==='Series'?'TV series':row.kind
  const tag=()=>category+' · '+row.year+(row.tv?' · S'+s+' E'+e:'')
  if(row.tv){
   // Reuse the verified season/episode lists from the card, including gaps.
   let syncEpisode
   function picker(label,original){
    const copy=el(el(picks,'label',label),'select')
    copy.setAttribute('aria-label',label)
    function sync(){
     copy.replaceChildren(...Array.from(original.options,x=>new Option(x.text,x.value)))
     copy.value=original.value
    }
    sync()
    copy.onchange=()=>{
     original.value=copy.value
     original.onchange()
     if(original===season)syncEpisode()
     s=Number(season.value);e=Number(episode.value)
     meta.textContent=tag()
     attempt(activeIndex)
    }
    return sync
   }
   picker('Season',season)
   syncEpisode=picker('Episode',episode)
  }
  let retryTools
  open(row.title,tag(),()=>{retryTools?.remove();recovery?.stop();recovery=null;clearFrame();attempt=null})
  if(browserMenu)recovery=browserSession(row,id,()=>[s,e])
  else{
   retryTools=el(controls.parentNode,'div','','watchRecovery');servers.after(retryTools)
   const retry=el(retryTools,'button','Retry source')
   retry.type='button';retry.onclick=()=>attempt(activeIndex)
  }
  attempt=index=>{
   clearFrame()
   activeIndex=index
   Array.from(controls.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
   note.textContent='Checking '+sources[index]+'…'
   const f=frame=el(stage,'iframe')
   f.title=row.title+(row.tv?' · S'+s+' E'+e:' · '+row.year)
   f.referrerPolicy='no-referrer'
   f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   f.setAttribute('allow','autoplay; fullscreen; picture-in-picture')
   f.allowFullscreen=true
   if(recovery){recovery.attach(f,index);return}
   f.src=index===0?'https://cinesrc.st/embed/'+(row.tv?'tv/'+id+'?s='+s+'&e='+e:'movie/'+id+'?')+(row.tv?'&':'')+'autoplay=true&autonext=false&quality=720':browserPlayer(3,id,row.tv,s,e)
   f.onload=()=>{
    if(frame!==f)return
    if(index===1)moonMessage('afo:moon-query')
    if(note.textContent)note.textContent='Tap Play to start. If the player blocks embedded playback, switch sources.'
   }
   f.onerror=()=>{if(frame===f){if(!index)attempt(1);else note.textContent='This player could not load.'}}
   timer=setTimeout(()=>{if(frame===f&&note.textContent.startsWith('Checking')){if(!index)attempt(1);else note.textContent='This player is taking longer than expected.'}},12000)
  }
  sources.forEach((name,i)=>{el(controls,'button',name).onclick=()=>{if(i!==activeIndex){if(recovery)recovery.switchTo(i);else attempt(i)}}})
  attempt(0)
 }
 // The rail has its own search state. Never reset the main page or unload a
 // playing frame when the viewer is only exploring the catalogue.
 const browse=el(side,'section','','watchBrowse')
 browse.id='watchBrowse'
 browse.setAttribute('aria-label','Browse while watching')
 el(browse,'h2','Browse')
 const form=el(browse,'form','','browseSearch')
 form.setAttribute('role','search')
 const input=el(form,'input')
 input.type='search';input.placeholder='Search movies, TV and anime';input.maxLength=90
 input.setAttribute('aria-label','Search while watching')
 browseButton.onclick=()=>{
  browse.scrollIntoView({block:'nearest',inline:'nearest'})
  input.focus({preventScroll:true})
 }
 const submit=el(form,'button')
 submit.setAttribute('aria-label','Search online')
 submit.title='Search online'
 submit.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>'
 const tabs=el(browse,'div','','browseTabs')
 const status=el(browse,'div','','browseStatus')
 status.setAttribute('role','status')
 const results=el(browse,'div','','browseResults')
 const wide=matchMedia('(min-width:1150px) and (min-height:570px) and (min-aspect-ratio:3/2)')
 let revision=0,choice=0,filter='For you'
 const current=n=>n===revision&&dialog.open&&wide.matches
 const thumb=(host,src)=>{
  const image=el(host,'img')
  image.alt='';image.loading='lazy';image.decoding='async'
  image.onerror=()=>image.remove()
  image.src=src
 }
 function announce(text){status.textContent=text}
 function mark(){
  for(const b of results.children){
   const playing=b.item?.title===heading.textContent&&(!b.item.year||meta.textContent.includes(b.item.year))
   b.setAttribute('aria-current',String(playing))
   b.querySelector('.browsePlay').textContent=playing?'Playing':'▶'
  }
 }
 async function selectItem(item,b){
  if(b.getAttribute('aria-current')==='true')return
  const token=++choice
  const valid=()=>token===choice&&dialog.open&&b.isConnected
  b.disabled=true
  announce('Opening '+item.title+'…')
  try{
   if(item.src){
    if(!paired){play(item,true);return}
    const v=window.afoVideo(item.title,'/tv'+item.src,()=>window.exDraw?.())
    v.onloadedmetadata=()=>{const pos=window.viewerPos?.(item.src);if(pos>0&&pos<v.duration)v.currentTime=pos}
    v.save433=v.onpause=v.onseeked=v.onended=()=>window.trackExplorer?.(item.src,v.currentTime,v.duration,true)
    v.ontimeupdate=()=>window.trackExplorer?.(item.src,v.currentTime,v.duration)
    return
   }
   const data=await query('tmdb',item.id,item.tv?'Series':'Movie')
   if(!valid())return
   if(!Number.isSafeInteger(data.tmdb)||data.tmdb<=0)throw Error()
   let season,episode
   if(item.tv){
    season=document.createElement('select')
    episode=document.createElement('select')
    fillEpisodes(data,season,episode,()=>{})
   }
   launch(item,data.tmdb,Number(season?.value||1),Number(episode?.value||1),season,episode,true)
  }catch{if(valid())announce('Could not open this title. Your current video is still playing.')}
  finally{b.disabled=false}
 }
 function display(items,empty,seq){
  results.replaceChildren()
  results.scrollTop=0
  announce(items.length?'':empty)
  const posters=[]
  for(const item of items){
   const b=el(results,'button','','browseCard')
   b.type='button';b.item=item
   b.setAttribute('aria-label','Play '+item.title+(item.year?' ('+item.year+')':''))
   const cover=el(b,'span','','browseCover')
   el(cover,'span',item.title.slice(0,1),'browseInitial')
   if(item.poster)thumb(cover,item.poster)
   else if(item.id)posters.push(async()=>{
    const d=await query('poster',item.id,item.kind)
    if(current(seq)&&posterPath(d.src)&&cover.isConnected)thumb(cover,(paired?'/tv':'')+d.src)
   })
   el(cover,'span','▶','browsePlay')
   const text=el(b,'span','','browseText')
   el(text,'b',item.title)
   el(text,'span',[item.kind==='Series'?'TV':item.kind,item.year].filter(Boolean).join(' · '))
   b.onclick=()=>selectItem(item,b)
  }
  mark()
  async function worker(){
   while(current(seq)&&posters.length)try{await posters.shift()()}catch{}
  }
  worker();worker()
 }
 function labelTabs(){
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===filter))
 }
 function shelf(name){
  choice++;revision++
  filter=name;input.value='';labelTabs()
  if(!wide.matches||!dialog.open||!window.afoShelf)return
  display(window.afoShelf(name),name==='My list'?'Save titles on Home to see them here.':'No videos in this library.',revision)
 }
 for(const name of ['For you','My list','Library']){
  const b=el(tabs,'button',name)
  b.type='button';b.onclick=()=>shelf(name)
 }
 input.oninput=()=>{choice++;revision++;if(!input.value.trim())shelf(filter||'For you')}
 form.onsubmit=async e=>{
  e.preventDefault()
  const raw=input.value.trim()
  if(!raw)return shelf('For you')
  const seq=++revision
  choice++
  filter='';labelTabs()
  const spec=AfoTitles.parse(raw,'All')
  results.replaceChildren()
  announce('Searching…')
  let list=[]
  try{
   if(['Movie','Series','Anime','All'].includes(spec.kind))
    list=await findTitles(spec,spec.kind,()=>current(seq),()=>{})||[]
  }catch{}
  if(!current(seq))return
  const match=AfoTitles.library(raw,'All')
  const local=window.afoShelf('Library').filter(match)
  display([...local,...list.slice(0,10)],'No matching videos. Try another title.',seq)
  if(spec.display&&list.length)announce('Showing results for “'+spec.display+'”')
 }
 const resize=()=>{if(dialog.open)shelf('For you')}
 wide.addListener(resize)
 dialog.addEventListener('close',()=>{
  choice++;revision++;results.replaceChildren();input.value=''
 })
 dialog.addEventListener('afo-playing',()=>{
  choice++;announce('')
  if(!results.childElementCount)shelf('For you')
  else mark()
 })
 let direct=[]
 function reset(){
  section.hidden=true;section.replaceChildren();direct=[]
  if(dialog.open)dialog.close()
 }
 function match(row,s,e){
  const clean=x=>norm(x.replace(/\s*\(.+?\)\s*$/,''))
  return direct.find(x=>{
   if(x.type!=='video')return false
   if(!row.tv)return x.kind==='Movie'&&clean(x.title)===clean(row.title)&&String(x.year)===row.year
   const m=x.title.match(/^(.*?)\s*[-.:]?\s*(?:season\s*|s)(\d+)\s*(?:episode\s*|e)(\d+)\b/i)
   return m&&clean(m[1])===clean(row.title)&&Number(m[2])===s&&Number(m[3])===e
  })
 }
 function fillEpisodes(data,season,episode,refresh){
  const seasons=new Map()
  for(const [s,e] of data.episodes||[]){
   if(!Number.isInteger(s)||!Number.isInteger(e)||s<1||e<1)continue
   if(!seasons.has(s))seasons.set(s,new Set())
   seasons.get(s).add(e)
  }
  if(!seasons.size)throw Error()
  for(const s of [...seasons.keys()].sort((a,b)=>a-b))season.add(new Option(s,s))
  season.onchange=()=>{
   episode.replaceChildren()
   for(const e of [...seasons.get(Number(season.value))].sort((a,b)=>a-b))episode.add(new Option(e,e))
   refresh()
  }
  episode.onchange=refresh;season.onchange()
 }
 async function findTitles(spec,k,current,propose){
  const q=spec.q
  if(!['All','Movie','Anime','Series'].includes(k))return
  const terms=k==='Movie'?['films']:k==='All'?['shows','films','maze']:['shows','maze']
  const requests=terms.map(async provider=>{
   const data=await query(provider,q,provider==='films'?'Movie':'Series')
   return data.off?null:data.rows||[]
  })
  const sets=await Promise.allSettled(requests)
  if(!current())return
  const results=provider=>sets[terms.indexOf(provider)]?.value||[]
  const initial=terms.flatMap(results)
  const variant=AfoTitles.retry(spec,initial)
  if(variant&&current()){
   await Promise.allSettled(terms.map(async provider=>{
    const prev=sets[terms.indexOf(provider)]?.value
    if(!prev||!current())return
    const data=await query(provider,variant,provider==='films'?'Movie':'Series')
    if(current())prev.push(...(data.rows||[]))
   }))
   if(!current())return
  }
  const needle=norm(q)
  const rows=[],ids=new Set()
  const maze=results('maze')
  const extra=maze.filter(x=>x.imdb).map(x=>({...x,id:x.imdb,tv:true}))
  for(const hit of [...results('shows'),...results('films'),...extra]){
   const name=norm(hit.title),year=String(hit.year||'').slice(0,4)
   if(!needle||!/^tt\d{6,12}$/.test(hit.id)||ids.has(hit.id)||!/^\d{4}$/.test(year))continue
   const rank=AfoTitles.score(spec,hit.title,year)
   if(rank===99)continue
   if(/fan(?:dub|film)|abridged|spoof/i.test(hit.title)&&name!==needle)continue
   const info=hit.tv&&(maze.find(r=>r.imdb===hit.id)||maze.find(r=>!r.imdb&&norm(r.title)===name&&(!r.year||String(r.year)===year)))
   const kind=hit.tv?(info?.kind||'Series'):'Movie'
   if(k!=='All'&&kind!==k)continue
   ids.add(hit.id);rows.push({...hit,year,kind,rank,exact:rank===0})
  }
  if(!rows.length)return
  rows.sort((a,b)=>a.rank-b.rank||Number(a.tv)-Number(b.tv))
  if(!rows.some(r=>r.exact)){
   const suggestion=AfoTitles.suggest(q,rows.filter(r=>r.rank===rows[0].rank).map(r=>r.title))
   if(suggestion)propose(suggestion)
   else if(rows[0].rank<4)propose(rows[0].title)
  }
  return rows
 }
 async function search(spec,k,current,propose){
  const rows=await findTitles(spec,k,current,propose)
  if(!rows?.length||!current())return
  section.hidden=false
  el(section,'h2','Playback options')
  el(section,'p','Availability checked on Play. External players receive your IP and the selected title ID.','sourceNotice')
  const grid=el(section,'div','','catalogGrid')
  const queue=[]
  for(const row of rows.slice(0,8)){
   const card=el(grid,'article','','catalogCard')
   const cover=el(card,'div','','catalogPoster')
   el(cover,'span',row.year)
   const body=el(card,'div','','catalogInfo')
   el(body,'small',(row.kind==='Series'?'TV series':row.kind)+' · '+row.year)
   el(body,'strong',row.title)
   let season,episode,index
   const picks=el(body,'div','','catalogPicks')
   const message=el(body,'span','2 players · checked on Play','catalogStatus')
   const start=el(body,'button','▶  Play','primary watchNow')
   start.setAttribute('aria-label','Play '+row.title+' ('+row.year+')')
   const numbers=()=>[Number(season?.value||1),Number(episode?.value||1)]
   const refresh=()=>{
    const directMovie=match(row,...numbers())
    message.textContent=directMovie?'Direct stream available':'2 players · checked on Play'
    if(!row.tv&&directMovie)start.dataset.warm440=directMovie.src
   }
   card.updateDirect=refresh
   function select(label){
    const wrap=el(picks,'label',label)
    return el(wrap,'select')
   }
   async function details(){
    if(!index)index=query('tmdb',row.id,row.tv?'Series':'Movie').then(data=>{
     if(!Number.isSafeInteger(data.tmdb)||data.tmdb<=0)throw Error()
     return data
    }).catch(err=>{index=null;throw err})
    return index
   }
   if(row.tv){
    season=select('Season');episode=select('Episode')
    season.disabled=episode.disabled=start.disabled=true
    message.textContent='Loading episodes…'
    const episodes=async()=>{
     message.textContent='Loading episodes…';start.disabled=true
     try{
      const data=await details()
      if(!current())return
      fillEpisodes(data,season,episode,refresh)
      season.disabled=episode.disabled=start.disabled=false
     }catch{
      if(!current())return
      index=null;message.textContent='Could not load episodes.'
      start.disabled=false;start.textContent='Retry episodes';start.setAttribute('aria-label','Retry episodes for '+row.title)
      start.onclick=async()=>{
       start.onclick=watch;start.textContent='▶  Play';start.setAttribute('aria-label','Play '+row.title+' ('+row.year+')')
       await episodes()
      }
     }
    }
    let watch
    queue.push(()=>{watch=start.onclick;return episodes()})
   }else refresh()
   queue.push(async()=>{
    const d=await query('poster',row.id,row.kind)
    if(!current()||!posterPath(d.src))return
    const img=el(cover,'img')
    img.alt='';img.loading='lazy';img.onerror=()=>img.remove()
    img.src=(paired?'/tv':'')+d.src
   })
   start.onclick=async()=>{
    const [s,e]=numbers()
    const local=match(row,s,e)
    if(local)return play(local)
    start.disabled=true
    if(season)season.disabled=episode.disabled=true
    try{
     const d=await details()
     if(current())launch(row,d.tmdb,s,e,season,episode)
    }catch{message.textContent='Player lookup failed. Retry Play.'}
    finally{start.disabled=false;if(season)season.disabled=episode.disabled=false}
   }
  }
  async function worker(){while(current()&&queue.length)try{await queue.shift()()}catch{}}
  await Promise.all([worker(),worker(),worker()])
  if(current()&&!grid.children.length)section.hidden=true
 }
 return {reset,search,add:r=>{direct.push(r);section.querySelectorAll('.catalogCard').forEach(c=>c.updateDirect())},has:()=>!section.hidden}
}

