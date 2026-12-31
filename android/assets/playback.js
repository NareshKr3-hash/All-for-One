// Per-player state. Closing a title cancels recovery and releases the media pipeline.
let disposePlayback=()=>{},adaptiveLibrary
function loadAdaptive(){
 if(!adaptiveLibrary)adaptiveLibrary=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='adaptive.js'
  script.onload=()=>{shaka.polyfill.installAll();resolve()}
  script.onerror=()=>{adaptiveLibrary=null;script.remove();reject(Error('Player unavailable'))}
  document.head.append(script)
 })
 return adaptiveLibrary
}
// Budget in bytes, not just seconds. A 4K representation can use several
// times as much memory as a 1080p one for the same playback duration.
function videoBudget430(height,bits,estimate,buffered,compact){
 const uhd=height>=2160,hd=height>=1080
 const rate=Number.isFinite(bits)&&bits>0?bits:uhd?16000000:hd?6000000:3000000
 const ratio=estimate>0?estimate/rate:1.5
 const budget=(compact?16:32)*1024*1024*8
 const desired=buffered<3||ratio<1.4?20:ratio>3?(uhd?12:hd?10:8):14
 const ahead=Math.max(4,Math.min(desired,Math.floor(budget/rate)))
 const behind=Math.max(2,Math.min(10,Math.floor(budget*.4/rate)))
 return {ahead,behind}
}
function mountPlayback(el,item,saved){
 disposePlayback()
 const picture=el.tagName==='VIDEO'?picturePanel(el.parentElement,el):null
 if(picture){videoControls2(el,picture.bar);if(prefs2.get('poster')&&item.art)el.poster=item.art}
 const auto=autoControl(picture?.bar||$('playStats'))
 const backups=[...(item.backups||[])]
 auto.parentNode.hidden=!(item.count>1||backups.length)
 let changing=false
 async function nextSource(){
  if(!auto.checked||done||changing||pausedByUser||!navigator.onLine)return false
  if(item.key&&alternative+1<item.count){swapEdition();return true}
  if(!backups.length)return false
  changing=true;clearTimeout(timer)
  const origin=el.currentTime
  while(backups.length){
   const candidate=backups.shift()
   status('Checking another source')
   try{
    const info=candidate.resolved?candidate:await editionInfo(candidate)
    if(done||current!==item)return true
    if(!auto.checked||pausedByUser||el.ended||el.currentTime>origin+0.25){backups.unshift(candidate);changing=false;return true}
    const next={...candidate,...info,resolved:true,resumeAt:last,backups}
    endSeries();disposePlayback();flush();$('player').replaceChildren()
    openItem(next)
    note.textContent='Switched to '+(next.provider||'another source')
    return true
   }catch{}
  }
  changing=false
  return false
 }
 const panel=$('playStats'),quality=$('quality'),retry=$('retryStream')
 let player=null,done=false,timer,attempt=0,retries=0,stalls=0,last=saved||0,started=false
 let state='Starting',target=8,behind=6,stable=0,recovering=false,pausedByUser=false
 const adaptive=!!item.protocol
 panel.hidden=false
 quality.hidden=true
 quality.replaceChildren(new Option('Auto','auto'))
 retry.hidden=true
 $('transport').textContent=item.nativeId?'Native stream':item.protocol|| (item.key?(item.quality||'Archive'):item.src.startsWith('/stream/')?'Rolling cache':'Direct')
 function metrics(){
  if(done)return
  let buffered=0
  for(let i=0;i<el.buffered.length;i++){
   if(el.buffered.start(i)<=el.currentTime+.05&&el.buffered.end(i)>=el.currentTime)buffered=el.buffered.end(i)-el.currentTime
  }
  const stats=player&&player.getStats()
  const video=el.getVideoPlaybackQuality?el.getVideoPlaybackQuality():null
  const rate=stats&&stats.estimatedBandwidth
  $('pulse').textContent=state+(el.videoHeight>=2160?' · 4K UHD':el.videoHeight?' · '+el.videoHeight+'p':'')+' · '+buffered.toFixed(1)+' s ahead'
  $('numbers').textContent=(rate>0?'Estimated '+(rate/1000000).toFixed(2)+' Mbps · ':'')+
   (player?'Buffer goal '+target+' s · ':'')+stalls+' stalls · '+retries+' retries'+
   (video?' · '+video.droppedVideoFrames+' dropped frames':'')
  if(player&&state==='Playing'&&++stable%5===0){
   const next=videoBudget430(el.videoHeight,stats.streamBandwidth,rate,buffered,navigator.deviceMemory<=4||navigator.connection?.saveData)
   if(next.ahead!==target||next.behind!==behind){
    target=next.ahead;behind=next.behind
    player.configure({streaming:{bufferingGoal:target,bufferBehind:behind}})
   }
  }
 }
 function status(s){state=s;metrics()}
 function play(){
  if(done||pausedByUser)return
  el.play().catch(e=>{if(!done&&e.name==='NotAllowedError')status('Press play')})
 }
 function recover(){
  if(done||recovering||changing||el.ended||pausedByUser)return
  clearTimeout(timer)
  if(!navigator.onLine&&item.external){status('Offline');retry.hidden=false;return}
  if(attempt>=3){status('Interrupted');retry.hidden=false;note.textContent='Check the connection and retry, or reopen the link.';return}
  status('Reconnecting')
  timer=setTimeout(async()=>{
   if(done)return
   attempt++;retries++;recovering=true
   try{
    if(player){
     if(!player.getVariantTracks().length||!player.retryStreaming())await player.load(item.src,last||null,item.mime)
    }else{lastAdvance=performance.now();el.src=alternative?item.src+'/1/'+alternative:item.src;el.load()}
    play()
   }catch(e){recovering=false;recover();return}
   setTimeout(()=>{recovering=false;if(!done&&el.error)recover()},300)
  },500*2**attempt)
 }
 function online(){if(state==='Offline'||state==='Interrupted'||state==='Reconnecting'){attempt=0;recover()}}
 window.addEventListener('online',online)
 retry.onclick=()=>{attempt=0;pausedByUser=false;note.textContent='';recover()}
 el.onloadedmetadata=()=>{if(!adaptive&&item===current&&last>0&&last<el.duration-1)el.currentTime=last}
 el.addEventListener('timeupdate',()=>{if(el.currentTime>0&&!el.seeking)last=el.currentTime})
 el.onplaying=()=>{lastAdvance=performance.now();clearTimeout(timer);started=true;attempt=0;retry.hidden=true;note.textContent='';status('Playing')}
 el.onwaiting=()=>{if(started&&!el.seeking&&state!=='Buffering'){stalls++;stable=0}status('Buffering')}
 el.onplay=()=>{pausedByUser=false;lastAdvance=performance.now()}
 el.onpause=()=>{if(!el.error&&!el.ended&&!recovering){pausedByUser=true;status('Paused')}}
 el.addEventListener('ended',()=>status('Finished'))
 let alternative=0, lastAdvance=performance.now()
 let previous=0
 const resetClock=()=>{lastAdvance=performance.now()}
 document.addEventListener('visibilitychange',resetClock)
 el.addEventListener('seeked',resetClock)
 el.addEventListener('timeupdate',()=>{if(!el.paused&&el.currentTime!==previous){previous=el.currentTime;lastAdvance=performance.now()}})
 const guard=setInterval(()=>{
  if(!done&&!document.hidden&&!changing&&navigator.onLine&&item.key&&!el.paused&&!el.ended&&!el.seeking&&!recovering&&performance.now()-lastAdvance>(started?18000:30000)){
   lastAdvance=performance.now()
   nextSource().then(switched=>{if(!switched)recover()})
  }
 },3000)
 function swapEdition(){
  clearTimeout(timer);alternative++;retries++;recovering=true
  status('Switching edition');el.src=item.src+'/1/'+alternative;el.load();play()
  lastAdvance=performance.now()
  setTimeout(()=>{recovering=false},500)
 }
 el.onerror=async()=>{
  if(done||player)return
  if(await nextSource()||done)return
  if(item.key||el.error&&el.error.code===2)recover()
  else{status('Unavailable');retry.hidden=false;note.textContent=item.key?'Archive busy or unavailable. Wait and retry, or choose another result.':'Check the media format and link.'}
 }
 const interval=setInterval(metrics,1000)
 disposePlayback=()=>{
  if(item.nativeId)api('native',{stop:item.nativeId}).catch(()=>{})
  done=true;picture?.dispose();auto.parentNode.remove();document.removeEventListener('visibilitychange',resetClock);clearInterval(guard);clearTimeout(timer);clearInterval(interval)
  window.removeEventListener('online',online)
  panel.hidden=true;quality.onchange=retry.onclick=null
  if(player)player.destroy().catch(()=>{})
  else{el.removeAttribute('src');el.load()}
  disposePlayback=()=>{}
 }
 metrics()
 if(!adaptive){el.src=item.src;if(prefs2.get('autoplay')||item.resumeAt!==undefined)play();else status('Press play');return}
 async function start(){
  await loadAdaptive()
  if(done)return
  if(!shaka.Player.isBrowserSupported())throw Error('Unsupported browser')
  player=new shaka.Player()
  await player.attach(el)
  if(done)return
  const retryParameters={maxAttempts:3,baseDelay:400,backoffFactor:2,timeout:15000}
  player.configure({abr:{enabled:true,switchInterval:4},streaming:{bufferingGoal:target,rebufferingGoal:2,bufferBehind:behind,retryParameters},manifest:{retryParameters}})
  player.getNetworkingEngine().addEventListener('retry',()=>{retries++})
  player.getNetworkingEngine().registerRequestFilter(async(type,req)=>{
   for(const uri of req.uris){
    const url=new URL(uri,location.href)
    if(item.external&&!await allowMedia(uri))throw Error("Domain blocked by AdGuard")
    if(item.external?url.protocol!=='https:':url.origin!==location.origin)throw Error('Invalid stream address')
   }
  })
  function options(){
   if(done)return
   const seen=new Set(),prior=quality.value
   quality.replaceChildren(new Option('Auto','auto'))
   for(const track of player.getVariantTracks().sort((a,b)=>b.height-a.height)){
    if(!track.height||seen.has(track.height))continue
    seen.add(track.height);quality.add(new Option(track.height+'p',track.height))
   }
   if(seen.has(Number(prior)))quality.value=prior
   quality.hidden=seen.size<2
  }
  quality.onchange=()=>{
   const auto=quality.value==='auto'
   player.configure({abr:{enabled:auto}})
   const track=player.getVariantTracks().find(t=>t.height===Number(quality.value))
   if(!auto&&track)player.selectVariantTrack(track,true,0)
  }
  player.addEventListener('trackschanged',options)
  player.addEventListener('error',event=>{
   if(done||event.detail.severity!==2)return
   if(event.detail.category===1)recover()
   else{status('Unavailable');note.textContent='Check the playlist, browser codec support and cross-origin access.'}
  })
  await player.load(item.src,saved||null,item.mime)
  if(!done){options();if(prefs2.get('autoplay'))play();else status('Press play')}
 }
 start().catch(e=>{
  if(done)return
  if(e.category===1){recover();return}
  status('Unavailable');note.textContent='Adaptive playback needs a supported browser, media format and accessible playlist.'
 })
}
function sampleStream(protocol){
 $('box').close()
 openItem({title:'The Last Train · '+protocol,type:'video',protocol,external:false,
  src:protocol==='HLS'?'sample.m3u8':'sample.mpd',mime:protocol==='HLS'?'application/x-mpegurl':'application/dash+xml'})
}
$('sampleHls').onclick=()=>sampleStream('HLS')
$('sampleDash').onclick=()=>sampleStream('DASH')
$('checkMovie').onclick=()=>openItem(demo[0])
$('checkManga').onclick=()=>openItem(demo[1])
$('checkMusic').onclick=()=>openItem(demo[2])
$('checkSeries').onclick=()=>sampleStream('HLS')
$('checkAnime').onclick=()=>sampleStream('DASH')
