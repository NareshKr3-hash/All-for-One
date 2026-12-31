// The outer viewport owns zoom. No access to cross-origin player DOM is needed.
function picturePanel(stage,video=null){
 const box=document.createElement('div')
 box.className='pictureBox'
 stage.before(box);box.append(stage)
 stage.classList.add('pictureStage')
 const bar=child(box,'div','','pictureBar')
 const tools=child(box,'div','','zoomTools')
 tools.hidden=true
 let position=0
 function transport(action){
  const target=stage.querySelector('iframe:not([data-standby])')
  if(video){
   if(action==='play')return video.play()
   if(action==='pause')return video.pause()
   video.currentTime=Math.max(0,video.currentTime+action)
  }else if(target?.src.startsWith(riftOrigin+'/')){
   target.contentWindow.postMessage(typeof action==='number'?{type:'vidrift:skip',seconds:action}:{type:'vidrift:'+action},riftOrigin)
  }else if(target?.src.startsWith('https://cinesrc.st/')){
   const seek=typeof action==='number'
   target.contentWindow.postMessage({type:'cinesrc:command',command:seek?'seek':action,args:seek?[Math.max(0,position+action)]:[]},'https://cinesrc.st')
  }
 }
 for(const [name,action] of [['−10s',-10],['Play','play'],['Pause','pause'],['+10s',10]])btn(tools,name,()=>transport(action))
 const panel=child(box,'div','','picturePanel')
 panel.hidden=true
 const toggle=btn(bar,'Picture',()=>{
  panel.hidden=!panel.hidden
  toggle.setAttribute('aria-expanded',String(!panel.hidden))
 })
 toggle.setAttribute('aria-expanded','false')
 // The same video surface stays attached on rotation, including prebuffered players.
 const owner=box.closest('dialog')
 owner?.classList.add('videoView')
 function fit(){
  box.classList.remove('cinema')
  if(document.fullscreenElement===box)document.exitFullscreen().catch(()=>{})
 }
 function changed(){if(!document.fullscreenElement)fit()}
 document.addEventListener('fullscreenchange',changed)
 const full=btn(bar,'Full screen',async()=>{
  box.classList.add('cinema')
  try{await box.requestFullscreen?.()}catch{} // Keep the viewport fallback.
 })
 const leave=btn(box,'⤢',fit)
 leave.className='leaveVideo'
 leave.setAttribute('aria-label','Exit full screen')
 const menu=btn(box,'☰',()=>{
  const shown=box.classList.toggle('videoMenu')
  menu.setAttribute('aria-expanded',String(shown))
  menu.textContent=shown?'Back to video':'☰'
  if(owner)owner.scrollTop=0
 })
 menu.className='videoMenuToggle'
 menu.setAttribute('aria-label','Player controls')
 menu.setAttribute('aria-expanded','false')
 function cancel(ev){
  if(box.classList.contains('cinema')){ev.preventDefault();fit()}
  else if(menu.offsetWidth&&box.classList.contains('videoMenu')){ev.preventDefault();menu.click()}
 }
 owner?.addEventListener('cancel',cancel)
 const line=child(panel,'div','Aspect ratio','pictureLine')
 const value=child(line,'strong','Original')
 const row=child(panel,'div','','pictureRatios')
 let ratio='Original'
 const ratios={'16:9':16/9,'4:3':4/3,'16:10':1.6,'2.35:1':2.35,'Fit':0,'Original':0}
 const opts=Object.keys(ratios).map(label=>btn(row,label,()=>{ratio=label;draw()}))
 const label=child(panel,'label','','zoomLine')
 const top=child(label,'span','Zoom','pictureLine')
 const percent=child(top,'strong','100%')
 const range=child(label,'input')
 range.type='range';range.min=50;range.max=250;range.step=5;range.value=100
 range.setAttribute('aria-label','Zoom')
 const caption=child(label,'span','Smaller','pictureLine')
 child(caption,'span','Larger')
 const reset=btn(panel,'↺  Reset zoom',()=>{range.value=100;draw()})
 reset.className='zoomReset'
 range.oninput=draw
 if(!video)child(panel,'small','Zoom also enlarges the embedded controls. Reset zoom to see the edges.')
 function draw(){
  const target=video||stage.querySelector('iframe:not([data-standby])')
  value.textContent=ratio
  opts.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===ratio)))
  percent.textContent=range.value+'%'
  range.setAttribute('aria-valuetext',percent.textContent)
  tools.hidden=!target||(!video&&!target.src.startsWith('https://cinesrc.st/')&&!target.src.startsWith(riftOrigin+'/'))||Number(range.value)<=100
  if(!target)return
  const natural=video?.videoWidth/video?.videoHeight||16/9
  const wide=ratios[ratio]||natural
  if(video){
   stage.style.aspectRatio=String(wide)
   target.style.objectFit=ratios[ratio]?'fill':'contain'
  }
  const w=stage.clientWidth,h=stage.clientHeight
  if(!w||!h)return
  const zoom=Number(range.value)/100
  const force=!!ratios[ratio]
  let x=1,y=1
  if(force){x=Math.min(1,h*wide/w);y=Math.min(1,w/wide/h)}
  if(ratio==='Fit'&&!video){x=Math.min(1,h*natural/w);y=Math.min(1,w/natural/h)}
  target.style.transform='scale('+(zoom*x)+','+(zoom*y)+')'
  box.classList.toggle('pictureFit',ratio==='Fit')
 }
 const resize=window.ResizeObserver?new ResizeObserver(draw):null
 resize?.observe(stage)
 video?.addEventListener('loadedmetadata',draw)
 const observer=new MutationObserver(draw)
 observer.observe(stage,{childList:true})
 draw()
 return {bar,draw,position(t){position=t},reset(){range.value=100;ratio='Original';draw()},dispose(){
  document.removeEventListener('fullscreenchange',changed)
  owner?.removeEventListener('cancel',cancel)
  owner?.classList.remove('videoView')
  if(stage.parentElement===box)box.replaceWith(stage)
  resize?.disconnect();observer.disconnect();video?.removeEventListener('loadedmetadata',draw)}}
}

function autoControl(parent){
 const label=child(parent,'label','','autoSwitch')
 const check=child(label,'input')
 check.type='checkbox'
 check.checked=localStorage.getItem('afo-auto-switch')!=='off'
 check.onchange=()=>localStorage.setItem('afo-auto-switch',check.checked?'on':'off')
 child(label,'span','Auto switch')
 return check
}

// Missing progress only counts while playback has been confirmed or a frame is loading.
function serverWatch(modal,stage,check,fail,picture,events){
 let source='',backup=()=>false,born=0,frame=null,phase='idle',changed=0,last=-1,episodeChanged=false
 let queried=0,stationary=0,requested270=false
 function state(next){phase=next;changed=performance.now();stationary=0;requested270=false}
 function failure(){
  if(!modal.open||episodeChanged||document.hidden||!navigator.onLine||['pause','ended','idle','seeking'].includes(phase))return
  state('idle');fail(last)
 }
 function onMessage(ev){
  if(!frame||ev.source!==frame.contentWindow||!modal.open||ev.origin!==new URL(frame.src,location.href).origin)return
  let d=ev.data||{}
  if(choices220[source]){
   if(ev.origin!==choices220[source][0])return
   if(typeof d==='string'){
    if(d.length>8192)return
    try{d=JSON.parse(d)}catch{return}
   }
   if(source==='VidBolt'&&typeof d?.type==='string')d={type:'PLAYER_EVENT',data:{event:d.type,currentTime:d.time}}
   if(d?.type!=='PLAYER_EVENT'||!d.data||!events.matches(d.data))return
   const {event,currentTime}=d.data
   const t=Number(currentTime)
   if(event==='error'||event==='failed'){failure();return}
   if(event==='ended'){state('ended');events.end();return}
   if(event==='pause'){if(last>0||phase==='playing'||!prefs2.get('autoplay'))state('pause');return}
   if(event==='play'||event==='playing'){
    if(phase!=='playing')state('playing')
    if(source==='VidRock'&&Number.isFinite(t)&&t>0&&t<86400&&t!==last){
     last=t;state('playing');events.progress(t);picture.position(t)
    }
    return
   }
   if(!Number.isFinite(t)||t<0||t>=86400)return
   if(event==='seeked'){last=t;events.seek(t);picture.position(t);if(phase!=='pause')state('playing')}
   if(event==='timeupdate'&&t>0&&t!==last){
    if(phase!=='pause')state('playing')
    last=t;events.progress(t);picture.position(t)
   }
   return
  }
  if(ev.origin===riftOrigin){
   if(d.type==='vidrift:paused'&&phase!=='ended'&&(last>0||phase==='playing'||!prefs2.get('autoplay'))){
    state('pause')
    if(!episodeChanged&&Number(d.currentTime)>0)events.seek(Number(d.currentTime))
   }
   if(d.type==='vidrift:unpaused')state('playing')
   if(d.type==='vidrift:wont-play'||d.type==='vidrift:unreleased')failure()
   if(d.type==='vidrift:episode'){episodeChanged=true;state('idle')}
   if(d.type==='vidrift:ended'&&!episodeChanged){state('ended');events.end()}
   if(d.type==='vidrift:state'&&typeof d.paused==='boolean'){
    if(d.paused){
     if(last>0||phase==='playing'||!prefs2.get('autoplay'))state('pause')
    }else{
     const pos=Number(d.currentTime)
     if(phase!=='playing')state('playing')
     if(Number.isFinite(pos)&&pos>=0&&pos<86400&&pos!==last){
      if(pos>0){events.progress(pos);picture.position(pos)}
      last=pos;state('playing')
     }else if(pos===last)stationary++
    }
   }
   if(d.type==='vidrift:progress'&&!episodeChanged){
    const t=Number(d.currentTime)
    if(Number.isFinite(t)&&t>0&&last!==t){
     if(phase!=='pause')state('playing')
     last=t;events.progress(t);picture.position(t)
    }
   }
   return
  }
  if(ev.origin!=='https://cinesrc.st')return
  switch(d.type){
   case 'cinesrc:ready':if(phase==='loading')state('ready');break
   case 'cinesrc:play':state('playing');break
   case 'cinesrc:pause':state('pause');break
   case 'cinesrc:ended':state('ended');if(!episodeChanged)events.end();break
   case 'cinesrc:seeking':state('seeking');break
   case 'cinesrc:seeked':state(last>0?'playing':'ready');if(!episodeChanged)events.seek(d.currentTime);break
   case 'cinesrc:nextepisode':episodeChanged=true;state('idle');break
   case 'cinesrc:error':failure();break
   case 'cinesrc:timeupdate':{
    const t=Number(d.currentTime)
    if(Number.isFinite(t)&&t>=0&&t!==last){
     if(t>last&&last>=0&&phase!=='seeking'&&phase!=='pause'&&phase!=='ended'){state('playing');if(!episodeChanged)events.progress(t)}
     last=t;picture.position(t)
    }
   }
  }
 }
 function resetClock(){born=changed=performance.now()}
 document.addEventListener('visibilitychange',resetClock)
 window.addEventListener('online',resetClock)
 window.addEventListener('message',onMessage)
 const timer=setInterval(()=>{
  const age=performance.now()-changed
  const budget=choices220[source]?.[5]||Math.min(4850,Math.max(3750,(events.delay(source)||4050)*1.08))
  const slowStart=automatic220(source)&&!events.retry?.()&&backup()&&prefs2.get('autoplay')&&last<=0&&['ready','loading'].includes(phase)&&performance.now()-born>budget
  // Sparse progress events are normal on VidRift. Confirm a frozen clock before early failover.
  const rift=source==='VidRift'
  if(rift&&phase==='playing'&&frame&&!document.hidden&&performance.now()-queried>=850){
   queried=performance.now()
   frame.contentWindow?.postMessage({type:'vidrift:get-state'},riftOrigin)
  }
  if(phase==='playing'&&last>0&&age>1800&&!requested270&&backup()&&check.checked&&!document.hidden&&navigator.onLine&&(!rift||stationary>=2)){
   requested270=true;events.stalled?.()
  }
  const stalled=rift?(stationary>=3&&age>2500||age>6000):age>(events.warm()?2400:backup()?3900:12000)
  if(events.retry?.()&&phase==='playing'&&last<=0&&age<10000)return
  const frozenStart=phase==='playing'&&last<=0&&automatic220(source)&&!events.retry?.()&&backup()&&prefs2.get('autoplay')&&performance.now()-born>Math.max(5100,budget)
  if(slowStart||frozenStart||phase==='loading'&&age>18000||phase==='ready'&&last<=0&&age>Math.max(12000,budget)&&prefs2.get('autoplay')&&automatic220(source)||phase==='playing'&&stalled&&(last>0||age>Math.max(12000,budget)))failure()
 },350)
 return {
  start(name,hasBackup){source=name;backup=hasBackup;born=performance.now();frame=null;last=-1;picture.position(0);episodeChanged=false;state('loading')},
  attach(f){frame=f;f.onerror=()=>{if(frame===f)failure()}},
  loaded(f){if(frame===f&&phase==='loading')state('ready')},
  waiting(){return ['loading','ready'].includes(phase)&&last<=0},
  canRetry(){return phase==='idle'&&!episodeChanged&&!document.hidden&&navigator.onLine},
  failure,
  stop(){clearInterval(timer);window.removeEventListener('message',onMessage);window.removeEventListener('online',resetClock);document.removeEventListener('visibilitychange',resetClock);frame=null}
 }
}
