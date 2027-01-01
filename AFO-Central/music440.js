'use strict';
(()=>{
 function skyline(id){
   let seed=35;
   const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
   const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
   const tower=(x,w,h,y,color)=>'<g transform="translate('+x+' '+(y-h)+')"><path fill="'+color+'" d="M0 0h'+w+'v'+h+'H0Z"/><path fill="'+color+'" d="M3 0v-4h'+(w*.5)+'v4 M6 0v-9h.8v9"/>'+rep(Math.round(w*h/55),()=>'<rect x="'+Math.ceil(random()*(w-3))+'" y="'+Math.ceil(random()*h)+'" width="1.4" height="1" fill="#ffcb90" opacity="'+(random()*.85+.12)+'"/>')+'</g>';
   const bridge=(x,y,w,h)=>'<g transform="translate('+x+' '+y+') scale('+w+' '+h+')" fill="#1c1230"><path d="M-15 13-3-87h6L15 13H9L0-60-9 13Z"/><path d="M-2-92h4v9h-4z"/><path fill="none" stroke="#281431" stroke-width=".85" d="'+rep(17,i=>'M-1 '+(-84+i*.93)+'L'+(-150+i*8)+' 0M1 '+(-84+i*.93)+'L'+(150-i*8)+' 0')+'"/><path stroke="#ff9880" stroke-width="1" d="M0-87-14 10"/><circle cx="0" cy="-93" r="1.5" fill="#ffebc2"/></g>';
   return '<svg class="am-art" viewBox="0 0 820 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs>'+
   '<linearGradient id="'+id+'sky" x2="0" y2="1"><stop stop-color="#472169"/><stop offset=".26" stop-color="#ca446f"/><stop offset=".56" stop-color="#ff865a"/><stop offset=".78" stop-color="#ffc26a"/><stop offset="1" stop-color="#ff6282"/></linearGradient>'+
   '<radialGradient id="'+id+'light"><stop stop-color="#ffdb79"/><stop offset="1" stop-color="#ffa561" stop-opacity="0"/></radialGradient>'+
   '<linearGradient id="'+id+'wave" x2="0" y2="1"><stop stop-color="#f99a6a"/><stop offset=".27" stop-color="#bb455e"/><stop offset="1" stop-color="#321749"/></linearGradient>'+
   '<linearGradient id="'+id+'sun" x2="0" y2="1"><stop stop-color="#fffbd6"/><stop offset="1" stop-color="#ffc47c"/></linearGradient></defs>'+
   '<rect width="820" height="240" fill="url(#'+id+'sky)"/><circle cx="582" cy="123" r="164" fill="url(#'+id+'light)"/>'+
   rep(70,i=>'<circle cx="'+(random()*820)+'" cy="'+(random()*80)+'" r="'+(random()*.8)+'" fill="#fffbcd" opacity=".75"/>')+
   '<circle cx="582" cy="123" r="67" fill="url(#'+id+'sun)"/>'+
   rep(27,i=>'<path d="M'+(215+random()*605)+' '+(10+random()*134)+'l'+(50+random()*135)+' -6 -77 6Z" fill="'+(i%3?'#ffe194':'#fc559b')+'" opacity=".35"/>')+
   '<path fill="#a33e6e" opacity=".55" d="M215 170 294 70 414 156 516 139 548 158 625 137 662 142 744 100 820 107V210H215Z"/>'+
   rep(65,i=>tower(245+i*9,9+random()*13,13+random()*33+(i>51?random()*33:0),183,'#883655'))+
   rep(38,i=>tower(267+i*15,10+random()*14,8+random()*23+(i>31?random()*46:0),183,'#4b264f'))+
   '<rect y="182" width="820" height="58" fill="url(#'+id+'wave)"/>'+
   rep(175,i=>'<rect x="'+(328+random()*490)+'" y="'+(182+random()*58)+'" width="'+(random()*45)+'" height=".8" fill="'+(i%2?'#281037':'#feb482')+'" opacity=".35"/>')+
   rep(65,i=>'<rect x="'+(530+random()*65)+'" y="'+(182+random()*56)+'" width="'+(4+random()*46)+'" height="1.1" fill="#ffdd91" opacity=".71"/>')+
   '<path fill="#2a1738" d="M282 162 825 170 825 175 282 168Z"/>'+
   rep(10,i=>'<path fill="#311534" d="M'+(318+i*56)+' '+(164+i*.8)+'h6l-1 25h-4Z"/>')+
   bridge(465,165,.64,.66)+bridge(663,168,1.09,1.13)+
   '<path stroke="#160d25" stroke-width="2" fill="none" d="M380 161 830 167"/>'+
   rep(55,i=>'<circle fill="'+(i%2?'#ffec9a':'#ff8297')+'" cx="'+(390+random()*437)+'" cy="'+(160+random()*6)+'" r=".9"/>')+
   '<path fill="#171127" d="M136 227Q210 199 320 208T519 230T710 213L749 191 820 181V240H136Z"/>'+
   rep(7,i=>'<path d="M'+(440+random()*320)+' '+(22+random()*52)+'q4 -1 6 2 1 -4 6 -5 -5 2 -6 7 -2 -4 -6 -4" fill="#32152e"/>')+
   rep(3,i=>'<g transform="translate('+(820-i*40)+' '+(222+i*6)+') scale('+(1.2-i*.25)+')"><path fill="#1a1025" d="M-4 0Q-7-66-28-110-2-74 6 0Z"/><g transform="translate(-27 -106)">'+rep(11,n=>'<path transform="rotate('+(n*33)+')" fill="#1a1025" d="M-2 2Q-10-27 31-45L22-37 22-41 19-34 18-38 14-29 13-34 11-25 10-28 8-21 7-26 4-15 3-21 3-10 0-14Z"/>')+'</g></g>')+'</svg>';
 }

 const saveLocal=(src,pos)=>{if(typeof save==='function')save(src,pos,true)}
 const el=(tag,parent,label,cls)=>{
  const n=document.createElement(tag)
  if(label!=null)n.textContent=label
  if(cls)n.className=cls
  parent.append(n);return n
 }
 function button(p,title,act,cls){
  const b=el('button',p,title,cls);b.type='button';b.onclick=act;return b
 }
 const collections=[
 {
  "title": "Lo-Fi Ambient Songs",
  "artist": "Loyalty Freak Music",
  "id": "loyalty-freak-music-lofi-ambient-songs",
  "genre": "Ambient"
 },
 {
  "title": "The Open Goldberg Variations",
  "artist": "Kimiko Ishizaka",
  "id": "OpenGoldbergVariations",
  "genre": "Classical"
 },
 {
  "title": "Poupi’s Incredible Adventures",
  "artist": "Komiku",
  "id": "Komiku-Poupis_incredible_adventures",
  "genre": "Instrumental"
 },
 {
  "title": "Roller Disco Dance Dance",
  "artist": "Loyalty Freak Music",
  "id": "LoyaltyFreakMusic-ROLLERDISCODANCEDANCE",
  "genre": "Electronic"
 },
 {
  "title": "The Complete Chopin Collection",
  "artist": "Musopen",
  "id": "musopen-chopin",
  "genre": "Classical"
 },
 {
  "title": "Tale on the Late",
  "artist": "Komiku",
  "id": "Komiku-TaleOnTheLate",
  "genre": "Instrumental"
 },
 {
  "title": "Melodies With a Beat",
  "artist": "Loyalty Freak Music",
  "id": "LoyaltyFreakMusicMELODIESWITHABEAT2018030251947223",
  "genre": "Electronic"
 },
 {
  "title": "The Well-Tempered Clavier, Book 1",
  "artist": "Kimiko Ishizaka",
  "id": "bach-well-tempered-clavier-book-1",
  "genre": "Classical"
 },
 {
  "title": "Animal Summer Music Camp",
  "artist": "Komiku",
  "id": "komiku-animal-summer-music-camp",
  "genre": "Instrumental"
 },
 {
  "title": "Chill for Real",
  "artist": "Loyalty Freak Music",
  "id": "loyalty-freak-music-chill-for-real",
  "genre": "Ambient"
 },
 {
  "title": "The Art of the Fugue",
  "artist": "Kimiko Ishizaka",
  "id": "pandacd-715-js-bach-the-art-of-the-fugue-kunst-der-fuge-bwv-1080",
  "genre": "Classical"
 },
 {
  "title": "It’s Time for Adventure! Vol. 2",
  "artist": "Komiku",
  "id": "Komiku-ItsTimeForAdventureVol2",
  "genre": "Instrumental"
 }
]
 let scope='',dock,audio,playlist=[],idx=0,paired=false,redraw,updates
 const key=r=>JSON.stringify([r.artist||r.creator||'',r.title,r.album||''])
 const get=(id,d)=>{try{return JSON.parse(localStorage.getItem(scope+'-music440-'+id))??d}catch{return d}}
 const put=(id,val)=>{try{localStorage.setItem(scope+'-music440-'+id,JSON.stringify(val))}catch{}}
 // A file is available only in the tab and profile that selected it.
 const deviceTracks=new Map()
 let refreshDeviceRows
 const canPickAudio=()=>!/(;\s*wv\)|AFOShield\/)/i.test(navigator.userAgent)
 function forgetDeviceFiles(){
  for(const track of deviceTracks.values())URL.revokeObjectURL(track.src)
  deviceTracks.clear()
 }
 function addDeviceFiles(files){
  const tracks=[]
  for(const file of files){
   if(!file.size||!/\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|weba)$/i.test(file.name))continue
   const id=JSON.stringify([file.name,file.size,file.lastModified])
   if(!deviceTracks.has(id)){
    const title=file.name.replace(/\.[^.]+$/,'')
    deviceTracks.set(id,{title,src:URL.createObjectURL(file),type:'audio',kind:'Music',deviceFile:true})
   }
   tracks.push(deviceTracks.get(id))
  }
  if(tracks.length){redraw?.();refreshDeviceRows?.()}
  return tracks
 }
 function pickAudio(note,valid,multiple=false){
  const input=document.createElement('input')
  input.type='file';input.multiple=multiple
  input.accept='.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac,.opus,.weba'
  const owner=scope
  input.onchange=()=>{
   if(owner!==scope||!valid()||!input.files.length)return
   const tracks=addDeviceFiles(input.files)
   if(!tracks.length){note.textContent='Choose a nonempty audio file such as MP3, WAV or M4A.';return}
   note.textContent='Files stay on this device until you refresh the page or switch profiles.'
   play(tracks)
  }
  input.click()
 }
 function like(b,r){
  b.hidden=!!r.deviceFile
  if(r.deviceFile){b.onclick=null;return}
  const list=get('liked',[]),fav=list.includes(key(r))
  b.textContent=fav?'♥':'♡';b.setAttribute('aria-label',(fav?'Unlike ':'Like ')+r.title);b.setAttribute('aria-pressed',String(fav))
  b.onclick=()=>{const ids=get('liked',[]);put('liked',fav?ids.filter(v=>v!==key(r)):[key(r),...ids].slice(0,500));like(b,r);redraw?.();if(dock)sync()}
 }
 // A distinct cross-origin browsing context. AFO never reads the site or its player.
 const musicSites=[['Freefy','freefy.app'],['ListenFree','listenfree.in']]
 let miniBrowser
 function stopMusicSite(){miniBrowser?.dispose()}
 function musicSiteLaunchers(bar,allowed){
  if(!allowed())return
  const group=el('div',bar,null,'musicSites440')
  for(const [name,host] of musicSites){
   const launch=button(group,name,()=>openMusicSite(name,host,allowed),'siteLaunch440')
   launch.setAttribute('aria-label','Open '+name+' mini browser')
   launch.title='Browse '+host+' inside AFO'
   launch.dataset.site=name
  }
 }
 function openMusicSite(name,host,allowed){
   if(!allowed()||document.hidden)return
   if(miniBrowser?.name===name){miniBrowser.focus();return}
   const home='https://'+host+'/'
   close()
   document.querySelectorAll('audio,video').forEach(media=>media.pause())
   // The host page uses a multi-column grid for section elements.
   const box=el('div',document.body,null,'musicBrowser440')
   box.setAttribute('role','region')
   box.setAttribute('aria-label',name+' mini browser')
   box.dataset.site=name
   const top=el('div',box,null,'ffHead440')
   const handle=el('div',top,null,'ffMove440')
   handle.title='Drag to move. Drag edges to resize. Double-click to reset.'
   handle.tabIndex=0
   handle.setAttribute('aria-label',name+'. Arrow keys move, Shift and arrows resize, Home resets the window.')
   el('b',handle,name)
   el('small',handle,host)
   function tool(label,path,click){
    const b=button(top,'',click)
    b.title=label;b.setAttribute('aria-label',label)
    b.innerHTML='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
    return b
   }
   const modes=el('div',top,null,'ffModes440')
   modes.setAttribute('role','group');modes.setAttribute('aria-label','Player size')
   const sizes=[
    ['Bar','Compact view for the website’s playback bar'],
    ['Player','Floating player and song details'],
    ['Full','Browse the entire website']
   ]
   const choices=sizes.map(([label,hint])=>{
    const b=button(modes,label,()=>setLayout(label))
    b.title=hint
    return b
   })
   let floating='Player'
   const sizeKey=()=>'window-'+name+'-'+floating
   function rememberSize(){
    const {width,height}=box.getBoundingClientRect()
    put(sizeKey(),{width,height})
    reset.hidden=false
   }
   function resetSize(){
    if(box.dataset.view==='Full')return
    put(sizeKey(),null)
    box.style.top=box.style.left=''
    setLayout(floating)
   }
   const reset=tool('Reset window size','M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5M9 9h6v6H9z',resetSize)
   function setLayout(mode){
    const full=mode==='Full'
    if(!full&&mode!==floating){
     floating=mode
     box.style.top=box.style.left=''
    }
    box.dataset.view=mode
    const size=full?null:get(sizeKey(),null)
    const custom=Number.isFinite(size?.width)&&Number.isFinite(size?.height)
    box.style.width=custom?size.width+'px':''
    box.style.height=custom?size.height+'px':''
    reset.hidden=!custom
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(sizes[i][0]===mode)))
    clampPosition()
   }
   const reload=tool('Reload '+name+' home','M20 11a8 8 0 1 0-2 6M20 4v7h-7',()=>{frame.src=home})
   if(!/(;\s*wv\)|AFOShield\/)/i.test(navigator.userAgent)){
    tool('Open '+name+' separately','M14 4h6v6M20 4l-9 9M10 5H4v15h15v-6',()=>{
     window.open(home,'_blank','popup,noopener,noreferrer,width=1280,height=760')
    })
   }
   function dismiss(){
    stopMusicSite()
    document.querySelector('.siteLaunch440[data-site="'+name+'"]')?.focus({preventScroll:true})
   }
   tool('Close '+name,'M6 6l12 12M6 18L18 6',dismiss)
   const viewport=el('div',box,null,'ffViewport440')
   const frame=el('iframe',viewport)
   frame.title=name+' music website'
   frame.referrerPolicy='no-referrer'
   frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   frame.allow='fullscreen; encrypted-media; autoplay'
   frame.allowFullscreen=true
   // Fit the entire desktop layout inside the floating window. The site
   // controls playback. Changing size never replaces or navigates the frame.
   function fitSite(){
    const {width,height}=viewport.getBoundingClientRect()
    if(!width||!height)return
    const desktop=innerWidth>=850&&width>=700&&box.dataset.view!=='Player'
    const scale=desktop?Math.min(1,width/1280):1
    frame.style.width=width/scale+'px'
    frame.style.height=height/scale+'px'
    frame.style.transform='scale('+scale+')'
   }
   const observer=window.ResizeObserver?new ResizeObserver(fitSite):null
   observer?.observe(viewport)
   setLayout('Player')
   frame.src=home
   let drag
   function move(x,y){
    if(box.dataset.view==='Full')return
    const {width,height}=box.getBoundingClientRect()
    box.style.left=Math.max(0,Math.min(innerWidth-width,x))+'px'
    box.style.top=Math.max(0,Math.min(innerHeight-height,y))+'px'
   }
   function clampPosition(){
    fitSite()
    const r=box.getBoundingClientRect()
    if(box.style.left||r.left<0||r.top<0)move(r.left,r.top)
   }
   // Capture on the handle so dragging over the embedded site never navigates it.
   function bindDrag(target,edge){
    target.onpointerdown=e=>{
     if(drag||e.button!==0||!e.isPrimary||box.dataset.view==='Full')return
     target.setPointerCapture(e.pointerId)
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,rect:box.getBoundingClientRect()}
     box.classList.add('ffDragging440')
    }
    target.onpointermove=e=>{
     if(drag?.id!==e.pointerId)return
     const {rect}=drag,dx=e.clientX-drag.x,dy=e.clientY-drag.y
     if(!edge){move(rect.left+dx,rect.top+dy);return}
     const west=edge.includes('w'),north=edge.includes('n')
     if(west||edge.includes('e')){
      const width=Math.min(west?rect.right:innerWidth-rect.left,rect.width+(west?-dx:dx))
      box.style.width=Math.max(0,width)+'px'
     }
     if(north||edge.includes('s')){
      const height=Math.min(north?rect.bottom:innerHeight-rect.top,rect.height+(north?-dy:dy))
      box.style.height=Math.max(0,height)+'px'
     }
     // Use actual dimensions after CSS minimum sizes and the toolbar have been applied.
     const bounds=box.getBoundingClientRect()
     move(west?rect.right-bounds.width:rect.left,north?rect.bottom-bounds.height:rect.top)
     drag.changed=true
     if(!observer)fitSite()
    }
    target.onlostpointercapture=e=>{
     if(drag?.id!==e.pointerId)return
     if(drag.changed)rememberSize()
     drag=null
     box.classList.remove('ffDragging440')
    }
   }
   bindDrag(handle,'')
   handle.ondblclick=resetSize
   for(const edge of ['n','e','s','w','nw','ne','sw','se']){
    const grip=el('div',box,null,'ffResize440')
    grip.dataset.edge=edge
    grip.style.cursor=edge+'-resize'
    grip.title='Drag to resize'
    bindDrag(grip,edge)
   }
   handle.onkeydown=e=>{
    if(box.dataset.view==='Full')return
    if(e.key==='Home'){e.preventDefault();resetSize();return}
    const step={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key]
    if(!step)return
    e.preventDefault()
    if(e.shiftKey){
     const {left,top,width,height}=box.getBoundingClientRect()
     box.style.width=width+step[0]+'px'
     box.style.height=height+step[1]+'px'
     move(left,top)
     rememberSize()
     fitSite()
    }else move(box.offsetLeft+step[0],box.offsetTop+step[1])
   }
   box.onkeydown=e=>{
    if(e.key!=='Escape')return
    e.stopPropagation()
    if(box.dataset.view==='Full')setLayout(floating)
    else dismiss()
   }
   window.addEventListener('resize',clampPosition)
   miniBrowser={
    name,
    focus:()=>reload.focus({preventScroll:true}),
    dispose:()=>{
     window.removeEventListener('resize',clampPosition)
     observer?.disconnect()
     frame.remove();box.remove();miniBrowser=null
    }
   }
   miniBrowser.focus()
 }
 function close(){
  stopMusicSite()
  attempt440++
  dismissVideo()
  if(!dock)return
  audio.onpause=audio.onended=audio.ontimeupdate=audio.onerror=audio.onloadedmetadata=null;audio.pause();save(true);audio.removeAttribute('src');audio.load()
  dock.remove();dock=audio=null;playlist=[];document.body.classList.remove('playingMusic440')
 }
 function context(id){
  if(scope!==id){close();forgetDeviceFiles();redraw=updates=refreshDeviceRows=null;scope=id}
 }
 function save(force){
  const r=playlist[idx]
  if(!r||r.deviceFile||!audio||!Number.isFinite(audio.duration))return
  window.trackExplorer?.(r.src,audio.currentTime,audio.duration,force)
  if(force&&window.profile320&&!window.profile320.record(r.src,audio.ended?0:audio.currentTime)&&r.src.startsWith('/library/'))saveLocal(r.src,audio.ended?0:audio.currentTime)
 }
 function sync(){
  const r=playlist[idx]
  dock.querySelector('strong').textContent=r.title
  dock.querySelector('small').textContent=[r.deviceFile?'This device':r.artist||r.creator||r.album, (idx+1)+' / '+playlist.length].filter(Boolean).join(' · ')
  like(dock.querySelector('.fav440'),r)
  const list=dock.querySelector('ol');list.replaceChildren()
  if(window.afoFullMusic&&r.src?.startsWith('/central/'))button(list,'Open full player',()=>{
   const pos=audio.currentTime;close();window.afoFullMusic(r,pos)
  })
  if(audio.remote?.prompt||audio.webkitShowPlaybackTargetPicker){
   button(list,'Cast to TV',async()=>{
    try{if(audio.remote?.prompt)await audio.remote.prompt();else audio.webkitShowPlaybackTargetPicker()}catch{}
   })
  }
  playlist.forEach((v,i)=>{const b=button(el('li',list),v.title,()=>start(i));b.setAttribute('aria-current',String(idx===i))})
 }
 function start(i){
  save(true);idx=(i+playlist.length)%playlist.length;sync()
  const r=playlist[idx],player=audio
  const src=(paired&&r.src.startsWith('/central/')?'/tv':'')+r.src
  const info=dock.querySelector('small')
  const recover=()=>{
   if(player!==audio||r!==playlist[idx]||player.readyState>=2||document.hidden)return
   if(paired&&window.afoFullMusic&&r.src.startsWith('/central/')){
    const pos=player.currentTime||0
    close();window.afoFullMusic(r,pos)
   }else info.textContent='Track unavailable. Try another track.'
  }
  const timer=setTimeout(()=>{if(!player.paused&&!document.hidden)recover()},8500)
  player.oncanplay=()=>clearTimeout(timer)
  player.onerror=()=>{clearTimeout(timer);recover()}
  player.src=src
  player.onloadedmetadata=()=>{
   if(r.deviceFile)return
   const pos=window.viewerPos?.(r.src)||window.profile320?.get(r.src)||(typeof readValue==='function'&&Number(readValue(r.src)))||0
   if(pos>0&&pos<player.duration-1)player.currentTime=pos
  }
  player.play().catch(error=>{
   if(player!==audio||r!==playlist[idx]||error.name==='AbortError')return
   if(error.name==='NotAllowedError')info.textContent='Press Play below to start audio.'
   else if(!player.error)recover()
  })
 }
 function play(tracks,i=0,viaTV=false){
  if(!tracks.length)return
  close();paired=viaTV;playlist=tracks.slice()
  document.body.classList.add('playingMusic440')
  dock=el('section',document.body,null,'dock440');dock.setAttribute('aria-label','Now playing')
  const info=el('div',dock);el('strong',info);el('small',info)
  button(dock,'♡',null,'fav440')
  const prev=button(dock,'❮',()=>start(idx-1));prev.setAttribute('aria-label','Previous track')
  audio=el('audio',dock);audio.controls=true;audio.preload='auto';audio.playsInline=true;audio.onended=()=>{if(idx+1<playlist.length)start(idx+1)}
  audio.ontimeupdate=()=>save(false);audio.onpause=()=>save(true)
  const next=button(dock,'❯',()=>start(idx+1));next.setAttribute('aria-label','Next track')
  const toggle=button(dock,'Queue',()=>{queue.hidden=!queue.hidden;toggle.setAttribute('aria-expanded',String(!queue.hidden))})
  button(dock,'×',close).setAttribute('aria-label','Close music player')
  const queue=el('ol',dock);queue.hidden=true
  start(i)
 }
 document.addEventListener('play',e=>{if(e.target.matches('audio,video'))stopMusicSite();if(audio&&e.target!==audio)audio.pause()},true)
 window.addEventListener('pagehide',()=>{close();forgetDeviceFiles();redraw?.();refreshDeviceRows?.()})
 function mount(root,{songs,albums,search,paired=false,term='',choose,canLink=()=>true}){
  songs=songs.map(song=>({...song,language:AfoTitles.language(song.language)}))
  const bar=el('div',root,null,'bar440')
  el('h2',bar,'Music')
  const thumbs=button(bar,'▦  Covers',()=>display('covers')),list=button(bar,'☰  List',()=>display('list'))
  if(canPickAudio()){
   const note=el('small',root,null,'fileNote440')
   note.setAttribute('role','status')
   button(bar,'Open audio files',()=>pickAudio(note,()=>root.isConnected,true),'openFiles440')
  }
  musicSiteLaunchers(bar,canLink)
  const filters=el('div',root,null,'filters440')
  const all=button(filters,'All',()=>{fav=false;genre.value=lang.value='';render()})
  let fav=false
  const liked=button(filters,'♥  Liked',()=>{fav=!fav;render()})
  function select(label,field){
   const node=el('select',filters);node.setAttribute('aria-label',label)
   el('option',node,label).value=''
   for(const s of [...new Set([...songs,...albums].map(x=>x[field]).filter(Boolean))].sort())el('option',node,s)
   node.onchange=()=>render()
   node.disabled=node.length===1
   return node
  }
  const genre=select('Genre','genre'),lang=select('Language','language')
  const more=el('div',root,null,'filters440')
  for(const label of ['Hindi','English','Tamil','Punjabi','Telugu','Jazz','Classical','Indie'])button(more,label,()=>search(label))
  const panel=el('div',root)
  function display(mode){
   put('view',mode);root.classList.toggle('list440',mode==='list')
   thumbs.setAttribute('aria-pressed',String(mode!=='list'));list.setAttribute('aria-pressed',String(mode==='list'))
  }
  function render(){
   if(!root.isConnected)return
   const ids=get('liked',[]),q=term.trim().toLocaleLowerCase()
   const keep=r=>(!genre.value||r.genre===genre.value)&&(!lang.value||r.language===lang.value)&&(!fav||ids.includes(key(r)))&&(!q||r.online440||AfoTitles.musicText(r).toLocaleLowerCase().includes(q))
   const tracks=songs.filter(keep),recs=albums.filter(keep)
   all.setAttribute('aria-pressed',String(!fav&&!genre.value&&!lang.value));liked.setAttribute('aria-pressed',String(fav))
   panel.replaceChildren()
   function collection(caption,rows,isAlbum){
    if(!rows.length)return
    const header=el('div',panel,null,'bar440');el('h3',header,caption)
    if(!isAlbum&&rows.length>1)button(header,'▶  Play all',()=>play(rows,0,paired),'primary')
    const shelf=el('div',panel,null,'tiles440')
    rows.forEach((r,i)=>{
     const tile=el('div',shelf)
     const pick=button(tile,'',()=>isAlbum?choose(r):play(rows,i,paired),'track440')
     const art=el('span',pick,'♫','cover440')
     if(r.cover||r.art){
      const img=el('img',art);img.loading='lazy';img.fetchPriority='low';img.alt='';img.onerror=()=>img.remove();img.referrerPolicy='no-referrer';img.src=r.cover||r.art
     }
     el('b',pick,r.title);el('small',pick,[r.artist||r.creator||r.album,r.genre,r.language].filter(Boolean).join(' · ')||(isAlbum?'View tracks':'Local track'))
     if(!isAlbum&&!r.deviceFile&&canLink())directSource(tile,pick,r,r.online440?(r.provider==='Internet Archive'?'archive':'open'):'local',canLink)
     if(!r.deviceFile)like(button(tile,'♡',null,'fav440'),r)
    })
   }
   collection('This device',Array.from(deviceTracks.values()).filter(keep),false)
   collection(term?'Audio results':'Your tracks',tracks,false);collection('Albums',recs,true)
   if(!panel.childElementCount&&(!term||fav))el('p',panel,fav?'Like a track or album to keep it here.':'No matches in this selection. Search by song, artist or album above.')
  }
  updates=tracks=>{
   if(!root.isConnected)return false
   songs=songs.filter(x=>!x.online440).concat(tracks.map(r=>({...r,online440:true,language:AfoTitles.language(r.language)})))
   for(const [node,field] of [[genre,'genre'],[lang,'language']]){
    for(const x of songs)if(x[field]&&![...node.options].some(o=>o.value===x[field]))el('option',node,x[field])
    node.disabled=node.length===1
   }
   render();return true
  }
  display(get('view','covers'));redraw=render;render()
 }
 // Store identifiers, preview URLs and artwork never reach the player.
 function catalogRows(rows,term){
  const norm=AfoTitles.compact,needle=norm(term),tokens=term.toLowerCase().split(/\s+/).map(norm).filter(Boolean)
  const unique=new Map()
  for(const r of rows){
   if(!r.title||!r.artist)continue
   const a=norm(r.artist),t=norm(r.title),album=norm(r.album)
   const id=t+'|'+a
   if(unique.has(id))continue
   const rank=a===needle||t===needle?0:a.includes(needle)||t.includes(needle)?1:
     album.includes(needle)||tokens.every(w=>(a+' '+t+' '+album+' '+norm(r.genre||'')).includes(w))?2:3
   unique.set(id,{...r,rank})
  }
  const ranked=[...unique.values()].sort((a,b)=>a.rank-b.rank)
  const matches=ranked.filter(r=>r.rank<3)
  return {rows:matches.length?matches:ranked.slice(0,12),related:!matches.length}
 }
 function plainTitle440(s){return String(s||'').replace(/\s+\((?:From |feat\. |featuring ).+?\)$/i,'').trim()}
 function match440(expected,candidate){
  const norm=AfoTitles.compact
  const t=norm(plainTitle440(expected.title)),name=norm(plainTitle440(candidate.title))
  const artists=s=>String(s||'').split(/\s+(?:feat\.?|featuring|&|x|and)\s+|,\s*/i).map(norm).filter(Boolean)
  const credit=artists(expected.artist),source=artists(candidate.artist||candidate.creator)
  if(!t||!credit.length||!candidate.src)return false
  if(t===name&&source.some(a=>credit.includes(a)))return true
  // A filename can carry both fields when ID3 tags are absent.
  return credit.some(a=>name===t+a||name===a+t)
 }
 // Only store a user-linked video ID. No external request until Open video.
 const sourceNames={auto:'Auto',local:'Local library',archive:'Internet Archive',open:'Openverse',online:'Online audio',youtube:'YouTube'}
 const mediaKey=r=>JSON.stringify([r.artist||r.creator||'',r.title])
 const goodId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{11}$/.test(s)
 function videoId(raw){
  try{
   const u=new URL(raw.trim())
   if(u.protocol!=='https:'||u.username||u.password||u.port)return
   const host=u.hostname
   let id
   if(host==='youtu.be')id=u.pathname.slice(1)
   else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com'].includes(host)){
    if(u.pathname==='/watch'&&u.searchParams.getAll('v').length===1)id=u.searchParams.get('v')
    else id=u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/)?.[1]
   }
   if(goodId(id))return id
  }catch{}
 }
 function preferences(){
  const stored=get('sources',[])
  return Array.isArray(stored)?stored.filter(x=>x&&typeof x.key==='string'):[]
 }
 function preference(r){
  const found=preferences().find(x=>x.key===mediaKey(r))
  return {source:found?.source||'auto',id:goodId(found?.id)?found.id:''}
 }
 function remember(r,source,id=preference(r).id){
  const k=mediaKey(r),saved=preferences().filter(x=>x.key!==k)
  if(source!=='auto'||id)saved.unshift({key:k,source,id})
  put('sources',saved.slice(0,300))
 }
 let musicDialog
 function dismissVideo(){
  if(!musicDialog)return
  const old=musicDialog
  musicDialog=null
  old.querySelector('iframe')?.remove()
  old.close();old.remove()
 }
 function videoPanel(r,edit,changed,canLink,resolved){
  if(!canLink()||document.hidden)return
  stopMusicSite();dismissVideo()
  const dialog=musicDialog=el('dialog',document.body,null,'videoSource440 music440')
  dialog.setAttribute('aria-label','YouTube source for '+r.title)
  const top=el('div',dialog,null,'bar440')
  el('small',top,'YouTube')
  button(top,'Close',dismissVideo)
  el('h2',dialog,r.title)
  el('p',dialog,r.artist||r.creator||'')
  const box=el('div',dialog)
  const active=()=>musicDialog===dialog&&canLink()
  function watch(id){
   if(!active()||!goodId(id))return
   audio?.pause()
   document.querySelectorAll('audio,video').forEach(m=>m.pause())
   box.replaceChildren()
   const frame=el('iframe',box)
   frame.title='YouTube · '+r.title
   frame.referrerPolicy='strict-origin'
   frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   frame.allow='fullscreen; encrypted-media; autoplay'
   frame.allowFullscreen=true
   frame.src='https://www.youtube-nocookie.com/embed/'+id+(resolved?'?autoplay=1':'')
   const bottom=el('div',box,null,'bar440')
   button(bottom,'Edit link',link)
   button(bottom,'Change source',()=>{dismissVideo();changed('auto')})
   el('small',box,'If playback doesn’t start, press Play in YouTube or change the source.')
  }
  function link(){
   box.replaceChildren()
   const previous=preference(r).id
   const label=el('label',box,'Link a YouTube video you own or have permission to use.')
   const field=el('input',label)
   field.type='url';field.placeholder='https://www.youtube.com/watch?v=…';field.autocomplete='off'
   field.maxLength=2048;field.value=previous?'https://youtu.be/'+previous:''
   const note=el('small',box,'Only the video ID is saved with this song on this device. Opening the player connects to YouTube.')
   note.setAttribute('role','status')
   const controls=el('div',box,null,'bar440')
   const saveLink=()=>{
    if(!active())return
    const id=videoId(field.value)
    if(!id){note.textContent='Enter a valid HTTPS link to one YouTube video.';field.focus();return}
    remember(r,'youtube',id)
    if(preference(r).id!==id){note.textContent='Allow local storage to save this link.';return}
    changed('youtube')
    watch(id)
   }
   button(controls,'Save & open video',saveLink,'primary')
   field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveLink()}}
   if(previous)button(controls,'Remove link',()=>{
    if(!active())return
    remember(r,'auto','');dismissVideo();changed('auto')
   })
   field.focus()
  }
  dialog.oncancel=e=>{e.preventDefault();dismissVideo()}
  dialog.onclose=()=>{if(musicDialog===dialog)dismissVideo()}
  dialog.showModal()
  const id=resolved||preference(r).id
  if(edit||!id)link()
  else watch(id)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){attempt440++;dismissVideo()}})
 function sourceMenu(parent,r,providers,canLink,onChange){
  const owner=scope
  const select=el('select',parent,null,'source440')
  select.setAttribute('aria-label','Source for '+r.title+(r.artist?' by '+r.artist:''))
  function options(){
   const saved=preference(r)
   select.replaceChildren()
   const choices=['auto',...providers]
   if(canLink())choices.push('youtube')
   for(const c of choices)el('option',select,sourceNames[c]).value=c
   if(canLink())el('option',select,saved.id?'Edit video link…':'Add video link…').value='edit'
   select.value=choices.includes(saved.source)?saved.source:'auto'
   select.title=sourceNames[select.value]
  }
  function apply(value){
   if(owner!==scope||!parent.isConnected)return
   remember(r,value)
   options();onChange(select.value)
  }
  function video(edit=false,id){if(owner===scope&&parent.isConnected){attempt440++;videoPanel(r,edit,apply,canLink,id)}}
  select.onchange=()=>{
   if(select.value==='edit'){options();video(true);return}
   apply(select.value)
  }
  options()
  return {select,video}
 }
 let videoSearch
 function directSource(parent,pick,r,own,canLink=()=>true){
  const direct=pick.onclick,owner=scope
  const linkedId=()=>preference(r).id||collectionIndex().get(collectionKey(r))
  const menu=sourceMenu(parent,r,[own],canLink,refresh)
  let note
  function refresh(){
   if(note)note.remove()
   const linked=menu.select.value==='youtube'
   const label=linked?'Play on YouTube · ':'Play '
   pick.setAttribute('aria-label',label+r.title)
   pick.onclick=linked?async()=>{
    const current=++attempt440
    const valid=()=>scope===owner&&current===attempt440&&parent.isConnected&&menu.select.value==='youtube'&&canLink()&&!document.hidden
    if(!valid())return
    if(note)note.remove()
    const id=linkedId()
    if(id)return menu.video(false,id)
    note=el('small',parent,'Looking for this song on YouTube…','sourceNote440')
    note.setAttribute('role','status')
    const hit=await resolveVideo(r,videoSearch)
    if(!valid())return
    if(hit.id){note.remove();menu.video(false,hit.id)}
    else note.textContent=hit.message
   }:direct
   parent.classList.toggle('link440',linked)
  }
  refresh()
 }
 // Local metadata only. Never interpret playlist entries as arbitrary player URLs.
 function collectionKey(r){
  return AfoTitles.compact(plainTitle440(r.title))+'|'+AfoTitles.compact(r.artist)
 }
 function collectionIndex(){
  const rows=get('videos',[])
  return new Map(Array.isArray(rows)?rows.filter(v=>Array.isArray(v)&&typeof v[0]==='string'&&goodId(v[1])):[])
 }
 function importCollection(text){
  if(text.length>1048576)throw Error()
  const list=text.trim().startsWith('[')?JSON.parse(text):text.trim().split(/\r?\n/).filter(x=>x.trim()).map(line=>{
   const [title,artist,url]=line.split('\t')
   return {title,artist,url}
  })
  if(!Array.isArray(list)||!list.length||list.length>2500)throw Error()
  const index=new Map()
  for(const r of list){
   const id=goodId(r?.videoId)?r.videoId:videoId(r?.url)
   if(!id||typeof r.artist!=='string'||typeof r.title!=='string'||r.artist.length>180||r.title.length>220||
      !AfoTitles.compact(r.artist)||!AfoTitles.compact(plainTitle440(r.title)))throw Error()
   const k=collectionKey(r)
   if(index.has(k)&&index.get(k)!==id)throw Error()
   index.set(k,id)
  }
  return index
 }
 function setupCollection(parent,options,draw){
  const owner=scope
  let index=collectionIndex()
  options.linked=r=>owner===scope&&(preference(r).id||index.get(collectionKey(r)))
  const panel=el('details',parent,null,'collection440')
  const title=el('summary',panel)
  options.showSetup=()=>{
   panel.open=true
   const help=panel.querySelector('details')
   if(help)help.open=true
   title.focus();title.scrollIntoView({block:'start'})
  }
  const label=()=>{title.textContent=index.size?'YouTube library · '+index.size:'Connect a YouTube library'}
  label()
  if(options.channel){
   const help=el('details',panel)
   el('summary',help,'Set up search for the household')
   el('p',help,'The Windows owner sets AFO_YOUTUBE_API_KEY for YouTube Data API v3 and restarts AFO Central. For a shared collection, set AFO_YOUTUBE_PLAYLIST_ID to a playlist of videos you have permission to share. No channel is required.')
   el('p',help,'Without a connected collection, public search checks the videos you imported. The first 500 playlist entries are checked when using a shared playlist.')
  }
  el('p',panel,'Or import a list of videos you own or have permission to use. Matching uses song and artist together. Only this profile on this device sees the list.')
  const text=el('textarea',panel)
  text.rows=3;text.placeholder='Paste spreadsheet columns here (title, artist, YouTube URL) or a JSON array.'
  text.setAttribute('aria-label','Authorized video list')
  const bar=el('div',panel,null,'bar440')
  const note=el('small',panel);note.setAttribute('role','status')
  const file=el('input',bar)
  file.type='file';file.accept='.json,.tsv,.txt';file.setAttribute('aria-label','Select a JSON or tab-separated video list')
  file.onchange=async()=>{
   const entry=file.files[0]
   if(!entry)return
   if(entry.size>1048576){note.textContent='Select a list under 1 MB.';return}
   try{text.value=await entry.text();note.textContent='Ready to import.'}catch{note.textContent='Cannot read that file.'}
  }
  const save=next=>{
   if(owner!==scope||!parent.isConnected)return
   put('videos',[...next]);index=collectionIndex()
   if(index.size!==next.size||[...next].some(([k,v])=>index.get(k)!==v)){
    note.textContent='Storage is full or unavailable. Try a smaller list.';return
   }
   file.value=text.value=''
   label();draw();note.textContent=index.size+(index.size===1?' video':' videos')+' saved on this device.'
  }
  button(bar,'Import',()=>{
   try{
    const loaded=new Map([...index,...importCollection(text.value)])
    if(loaded.size>2500)throw Error()
    save(loaded)
   }catch{note.textContent='Check the list. Each row needs a song, artist and one valid YouTube link. Up to 2,500 videos.'}
  },'primary')
  button(bar,'Clear list',()=>{if(index.size&&confirm('Remove this profile’s imported videos on this device?'))save(new Map())})
 }
 function videoMatches(track,results){
  const clean=s=>String(s||'').replace(/[\[(](?:official\s+)?(?:music\s+)?(?:video|audio|lyrics?|visualizer|hd|4k)[\])]/gi,'')
     .replace(/\b(?:official\s+(?:music\s+)?(?:video|audio)|official\s+lyric\s+video)\b/gi,'').trim()
  const seen=new Set()
  return results.filter(x=>{
   if(!goodId(x.id)||seen.has(x.id))return false
   const artist=clean(x.artist).replace(/\s*-\s*Topic$/i,'')
   if(!match440(track,{title:clean(x.title),artist,src:'channel'}))return false
   seen.add(x.id)
   return true
  })
 }
 let attempt440=0
 async function resolveVideo(track,search){
  const fail=message=>({message})
  if(!search)return fail('Import a video list or connect to a Windows server with YouTube search enabled.')
  const r={...track,title:plainTitle440(track.title),artist:track.artist||track.creator||''}
  if(!r.title||!r.artist)return fail('This track is missing a song title or artist.')
  try{
   const results=await search(r)
   if(results?.busy)return fail('YouTube search limit reached. Try again later.')
   if(results?.reason==='local')return fail('Local search only is on. Online search is off.')
   if(results?.reason==='channel')return fail('Check the playlist or channel ID on the server.')
   if(results?.off)return fail('YouTube search needs an API key on the server. No channel is required.')
   if(Array.isArray(results?.publicMatches)){
    const hits=videoMatches(r,results.publicMatches)
    const library=new Set(collectionIndex().values())
    const available=hits.filter(x=>library.has(x.id))
    if(available.length===1)return available[0]
    if(!hits.length)return fail('No close YouTube match for this song and artist. Try another source.')
    const byArtist=hits.filter(x=>AfoTitles.compact(x.artist.replace(/\s*-\s*Topic$/i,''))===AfoTitles.compact(r.artist))
    if(available.length>1)return fail('Multiple versions in your library. Choose one using Add video link.')
    if(byArtist.length!==1)return fail('No unique artist match on YouTube. Try another source.')
    return fail('YouTube found “'+byArtist[0].title+'” by '+byArtist[0].artist+'. No playable copy in this library.')
   }
   const matches=videoMatches(r,results.rows||[])
   if(matches.length===1)return matches[0]
   if(matches.length>1)return fail('Multiple versions match. Choose one using Add video link.')
   if(results.truncated)return fail('No match in the first 500 playlist entries. Try a smaller playlist.')
   return fail('No matching title and artist in the connected '+(results.playlist?'playlist.':'channel.'))
  }catch{
   return fail('YouTube search is unavailable. Check the server connection or switch sources.')
  }
 }
 function catalogAction(row,r,find,viaTV,current,options){
  const {providers=['archive','open'],canLink=()=>true,known,linked,channel}=options
  const area=el('div',row,null,'actions440')
  const aria=r.title+' by '+r.artist
  const btn=button(area,'',null)
  const title=row.querySelector('b')
  title.setAttribute('role','button');title.tabIndex=0
  title.setAttribute('aria-label','Select '+aria)
  title.onclick=()=>btn.click()
  title.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();btn.click()}}
  const feedback=el('small',row,null,'songNote440')
  feedback.setAttribute('role','status')
  const owner=scope
  let revision=0
  const matches=x=>match440(r,x)
  const menu=sourceMenu(area,r,['local',...providers],canLink,reset)
  const live=()=>current()&&btn.isConnected&&owner===scope
  function action(label,run,description=label+' '+aria){
   btn.textContent=label;btn.setAttribute('aria-label',description)
   btn.onclick=()=>{if(live())run()}
   btn.disabled=!run
  }
  const preferVideo=()=>menu.select.value==='auto'&&options.videoFirst&&canLink()
  const onDevice=()=>Array.from(deviceTracks.values()).find(matches)
  function offerFile(message){
   feedback.textContent=message
   if(!canPickAudio()){
    feedback.textContent+=' Add the recording to Music on the server, then refresh.'
    return action('Check again',check)
   }
   feedback.textContent+=' Choose an audio file on this device to play it here.'
   action('Open file',()=>{
    const pending=revision
    pickAudio(feedback,()=>live()&&pending===revision)
   })
  }
  function reset(){
   revision++
   feedback.textContent=''
   const choice=menu.select.value
   const cached=choice==='local'?onDevice():choice==='auto'&&!preferVideo()&&(onDevice()||known?.(matches))
   if(cached)return action('▶ Play',()=>{attempt440++;play([cached],0,viaTV)},'Play '+aria)
   if(choice==='youtube'&&linked?.(r))return action('Open video',check)
   action(choice==='youtube'?'Search video':preferVideo()?'▶ Play':'Check & play',check)
  }
  function issue(message){
   action('Retry',check)
   feedback.textContent=message
  }
  async function check(){
   const request=++revision,latest=++attempt440,choice=menu.select.value
   const valid=()=>live()&&request===revision&&attempt440===latest&&!document.hidden
   feedback.textContent=''
   let failed=false,videoError=''
   const tryVideo=async()=>{
    if(!canLink())return false
    const id=linked?.(r)
    if(id){menu.video(false,id);return true}
    if(options.videoOff){videoError='YouTube search needs an API key on the server. No channel is required.';return false}
    action('Searching…',null)
    const hit=await resolveVideo(r,channel)
    if(!valid()||!canLink())return true
    if(hit.id){menu.video(false,hit.id);return true}
    videoError=hit.message
    return false
   }
   try{
    const first=preferVideo()||choice==='youtube'
    if(first&&await tryVideo())return
    if(!valid())return
    if(choice==='youtube'){
     if(options.videoOff&&options.showSetup){
      feedback.textContent=videoError
      return action('Set up',options.showSetup)
     }
     return issue(videoError||'YouTube is unavailable.')
    }
    action('Checking…',null)
    let hit
    try{hit=((choice==='auto'||choice==='local')&&onDevice())||await find(plainTitle440(r.title).slice(0,80),matches,choice)}catch{failed=true}
    if(!valid())return
    if(hit&&!hit.off&&matches(hit)){
     const start=()=>{attempt440++;play([hit],0,viaTV)}
     action('▶ Play',start,'Play '+aria)
     start();return
    }
    if(choice==='local'&&!failed)return offerFile('No matching song and artist in your library.')
    if(choice!=='auto')return issue(hit?.off?'This source is disabled on the server.':failed?'Source unavailable. Try Auto.':'No matching song and artist in '+sourceNames[choice]+'. Try Auto.')
    if(!first&&await tryVideo())return
    if(!valid())return
    if(failed)return issue('Audio sources did not respond. Retry or choose a different source.')
    offerFile('No recording found.'+(videoError&&!options.videoOff?' '+videoError:''))
   }finally{
    if(live()&&request===revision&&btn.disabled)reset()
   }
  }
  reset()
 }
 function directory(parent,term,request,find,valid,viaTV=false,options={}){
  if(term.length<2)return
  const owner=scope
  const root=el('section',parent,null,'music440 directory440')
  const header=el('div',root,null,'bar440'),caption=el('h3',header,'Song catalog')
  if(!document.querySelector('.siteLaunch440'))musicSiteLaunchers(header,options.canLink||(()=>true))
  const notice=el('small',root,'Searching Apple’s India catalog…')
  const current=()=>root.isConnected&&scope===owner&&valid()
  request().then(data=>{
   if(!current())return
   if(data.off){root.remove();return}
   const {rows,related}=catalogRows(data.rows,term)
   if(!rows.length){root.remove();return}
   caption.textContent=(related?'Related songs':'Song catalog')+' · '+rows.length
   const mode=data.youtubeMode
   options.videoOff=mode==='off'
   notice.textContent='Apple Music · India lists song details only. Check & play looks for a recording in your library and enabled sources.'
   if(!options.canLink||options.canLink()){
    const bar=el('div',root,null,'videoOrder440')
    const state=el('span',bar)
    const info={playlist:'YouTube · Home playlist',channel:'YouTube · Connected channel',public:'YouTube · Public search and library matching',off:'YouTube search needs a server API key',invalid:'Check the server’s YouTube settings'}
    state.textContent=info[mode]||(options.channel?'YouTube':'YouTube · Imported videos')
    options.videoFirst=get('videoFirst',mode==='playlist'||mode==='channel')===true
    const toggle=button(bar,'YouTube first',()=>{
     if(!current())return
     options.videoFirst=!options.videoFirst
     put('videoFirst',options.videoFirst)
     syncOrder();draw()
    })
    function syncOrder(){
     toggle.setAttribute('aria-pressed',String(options.videoFirst))
     toggle.textContent=(options.videoFirst?'✓ ':'')+'YouTube first'
     toggle.title='For Auto, try YouTube before audio. Individual source choices always take priority.'
    }
    syncOrder()
    setupCollection(root,options,draw)
   }
   const genres=el('select',header);genres.setAttribute('aria-label','Filter song catalog by genre')
   el('option',genres,'All genres').value=''
   for(const genre of new Set(rows.map(r=>r.genre).filter(Boolean)))el('option',genres,genre)
   genres.hidden=genres.length<3
   const list=el('div',root,null,'songs440')
   const more=button(root,'Show more',()=>{limit+=12;draw()})
   let limit=12
   function draw(){
    const filtered=rows.filter(r=>!genres.value||genres.value===r.genre)
    list.replaceChildren()
    for(const [i,r] of filtered.slice(0,limit).entries()){
     const row=el('div',list)
     el('span',row,String(i+1).padStart(2,'0'))
     const main=el('div',row)
     el('b',main,r.title)
     el('small',main,r.artist)
     const meta=el('div',row,null,'album440')
     el('span',meta,r.album)
     el('small',meta,[r.genre,r.year].filter(Boolean).join(' · '))
     const secs=Math.floor(r.ms/1000)
     el('span',row,secs>0?Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'):'','time440')
     catalogAction(row,r,find,viaTV,current,options)
    }
    more.hidden=limit>=filtered.length
    more.textContent='Show more · '+Math.max(0,filtered.length-limit)
   }
   refreshDeviceRows=()=>{if(current())draw()}
   genres.onchange=()=>{limit=12;draw()};draw()
  }).catch(()=>{if(current())notice.textContent='Song catalog unavailable. Your library and other sources are still searchable.'})
 }
 window.AfoMusic={addDeviceFiles,setVideoSearch:fn=>{videoSearch=fn},back:()=>{if(miniBrowser){stopMusicSite();return true}if(!musicDialog)return false;dismissVideo();return true},directSource,directory,catalogRows,addResults:tracks=>updates?.(tracks),collections,play,close,context,mount,skyline,pause:()=>{audio?.pause();dismissVideo();stopMusicSite()}}
})()
