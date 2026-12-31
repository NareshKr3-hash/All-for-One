const shield220=location.origin==='http://127.0.0.1:8787'&&navigator.userAgent.includes('AFOShield/3.3')
// Internal recommendations. The launcher and search resolve the same edition.
const picks401=[
 ['Demon Slayer','Anime','2019','tt9335498',85937,101922],
 ['Forrest Gump','Movie','1994','tt0109830',13],
 ['Breaking Bad','Series','2008','tt0903747',1396],
 ['One Piece','Anime','1999','tt0388629',37854,21],
 ['Interstellar','Movie','2014','tt0816692',157336],
 ['Sherlock','Series','2010','tt1475582',19885],
 ['Inception','Movie','2010','tt1375666',27205],
 ['Naruto','Anime','2002','tt0409591',46260,20],
 ['Stranger Things','Series','2016','tt4574334',66732],
 ['The Matrix','Movie','1999','tt0133093',603]
].map(([title,kind,year,id,tmdb,ani])=>({title,kind,year,id,tmdb,ani,tv:kind!=='Movie'}))
// Origin, path, resume and autoplay parameters, setting, startup budget, sandbox.
const choices220=shield220?{
 Cinezo:['https://player.cinezo.live','/embed/','startAt','autoplay','cinezo',8500,true],
 VidLink:['https://vidlink.pro','/','startAt','autoplay','link',10500],
 VidFast:['https://player.vidfast.vc','/','startAt','autoPlay','alternate',11000],
 VidBolt:['https://vidbolt.xyz','/',null,'autoPlay','bolt',13000],
 Vidup:['https://vidup.to','/','startAt','autoPlay','vidup',15500],
 VidCore:['https://vidcore.org','/embed/',null,null,'core',0,true],
 VidRock:['https://vidrock.net','/',null,'autoplay','rock',4800]
}:{}
const enabled220=n=>!!choices220[n]&&(choices220[n][6]||!$('sandbox410').checked)&&$('auto'+choices220[n][4]).checked
function extras220(group){
 const {tv,id,kind,ani}=group
 return Object.keys(choices220).filter(n=>{
  if(!enabled220(n))return false
  if(n==='VidCore')return tv&&(!!ani||kind==='Anime')
  if(n==='VidRock')return !tv
  // A live-action episode was returned for the 1999 anime on this source.
  if(n==='VidBolt'&&id==='tt0388629')return false
  if(id==='tt0409591'&&['VidFast','Vidup'].includes(n))return false
  return true
 })
}
const automatic220=n=>['CineSrc','VidRift'].includes(n)||!!choices220[n]?.[5]
// Only provider statistics and playback seconds are saved. No player URLs or credentials.
const providers190=(()=>{
 const waiting=new Map()
 function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
 function write(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
 const key=(n,kind)=>'afo210.health.'+kind+'.'+n
 function health(n,kind){
  const s=read(key(n,kind))||{}
  const list=(s.list||[]).filter(x=>Date.now()-x.at<30*86400000)
  const wins=list.filter(x=>x.ok)
  const delay=wins.reduce((a,x)=>a+x.ms,0)/(wins.length||1)
  const rate=Math.round(100*(wins.length+2)/(list.length+4))
  const cool=list.length&& !list[list.length-1].ok && Date.now()-list[list.length-1].at<120000
  const bias=n==='Cinezo'?26:n==='VidLink'?19:n==='VidBolt'&&kind==='movie'?11:n==='VidRock'&&!list.length&&kind==='movie'?16:n==='VidRift'&&!list.length?6:n==='VidFast'&&!list.length&&kind!=='series'?4:n==='CineSrc'?3:n==='NetMirror'?-10:0
  return {delay,rate,wins:wins.length,score:rate+bias-Math.min(22,delay/850)-(cool?(wins.length>=4&&rate>=65?18:45):0),
   text:list.length?rate+'/100 · '+wins.length+'/'+list.length+' successful'+(delay?' · '+(delay/1000).toFixed(1)+'s avg':'')+(cool?' · recent failure':''):'Unrated'}
 }
 function record(n,ok,ms,attempt,kind){
  const list=(read(key(n,kind))?.list||[]).filter(x=>x.attempt!==attempt).slice(-19)
  list.push({at:Date.now(),ok,ms,attempt})
  write(key(n,kind),{list})
 }
 function catalog(group){
  const id=group.id,k='afo2.catalog.'+id
  const prior=read(k)
  if(!(typeof online290==='function'&&online290())&&prior?.until>Date.now()&&prior.tmdb>0)return Promise.resolve(prior)
  if(!waiting.has(id))waiting.set(id,api('auto',{provider:'tmdb',term:id,kind:group.tv?'Series':'Movie'}).then(({tmdb,episodes})=>{
   if(!Number.isSafeInteger(tmdb)||tmdb<=0)throw Error()
   const entry={tmdb,until:Date.now()+86400000,episodes:(episodes||[]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])}
   write(k,entry);return entry
  }).finally(()=>waiting.delete(id)))
  return waiting.get(id)
 }
 async function resolve(group){
  const pick=picks401.find(x=>x.id===group.id&&x.tv===group.tv)
  if(pick)return pick.tmdb
  const prior=read('afo190.tmdb.'+group.id)
  if(!(typeof online290==='function'&&online290())&&prior?.until>Date.now()&&Number.isSafeInteger(prior.n)&&prior.n>0)return prior.n
  return (await catalog(group)).tmdb
 }
 function bookmark(group,s,e){
  const k='afo190.progress.'+JSON.stringify([window.profile320?.id()||profile||'',group.tv,searchKey(group.title).replace(/[^\p{L}\p{N}]/gu,''),group.year,group.tv?s:null,group.tv?e:null])
  let time=Number(read(k))||0,stored=time
  function save(){if(stored!==time){write(k,time);stored=time}}
  return {get:()=>time,save,set(t,force=false){
    if(Number.isFinite(t)&&t>=0&&t<86400){time=Math.floor(t);if(force||Math.abs(time-stored)>=4)save()}
  }}
 }
 function priorTitles(query){
  return (read('afo2.titles')||[]).filter(x=>searchKey(x.title)===searchKey(query)&&x.until>Date.now())
 }
 function cacheTitle({title,tv,year,id,ani,total,art}){
  const k='afo2.titles'
  const prev=(read(k)||[]).filter(x=>x.until>Date.now()&&!(x.tv===tv&&x.year===year&&searchKey(x.title)===searchKey(title)))
  prev.push({title,tv,year,id,ani,total,art,until:Date.now()+604800000})
  write(k,prev.slice(-40))
 }
 return {catalog,resolve,record,health,bookmark,cacheTitle,priorTitles}
})()
function connect240(group){
 if(navigator.connection?.saveData)return
 // Warm only enabled players while resolving the selected title.
 for(const host of [group.id&&'https://cinesrc.st',...(group.id?extras220(group).filter(automatic220).map(n=>choices220[n][0]):[]),$('autorift').checked&&riftOrigin]){
  if(!host||document.querySelector('link[rel="preconnect"][href="'+host+'"]'))continue
  const link=document.createElement('link')
  link.rel='preconnect';link.href=host;document.head.append(link)
  setTimeout(()=>link.remove(),30000)
 }
}
// Only the first exact edition on an unmetered phone is eligible.
// Keep its iframe connected when the dialog opens so the browser retains its buffer.
let pending250=null
function discard250(){
 const a=pending250
 if(!a)return
 pending250=null
 clearTimeout(a.start);clearTimeout(a.expire);clearInterval(a.check)
 if(a.listener)window.removeEventListener('message',a.listener)
 if(a.group.info?.isConnected)a.group.info.textContent='Auto source'
 if(a.modal){a.picture.dispose();a.modal.remove()}
}
function cast300(parent){
 if(!shield220)return
 const link=child(parent,'a','Cast to TV','cast300')
 link.href='/cast-tv'
}
if(shield220)document.querySelectorAll('.cast300').forEach(a=>a.hidden=false)
function shell250(){
 const modal=child(document.body,'dialog')
 btn(modal,'Close player',()=>modal.close())
 cast300(modal)
 const heading=child(modal,'h3')
 const screen=child(modal,'div','','serverScreen')
 const picture=picturePanel(screen)
 return {modal,heading,screen,picture}
}
function safe250(){
 if(typeof online290==='function'&&online290())return false
 return shield220&&$('autoprepare')?.checked&&prefs2.get('autoplay')&&!navigator.connection?.saveData&&!document.hidden
}
function plan250(group,s,e,active){
 if(pending250?.group===group&&pending250.s===s&&pending250.e===e&&safe250())return
 discard250()
 if(!safe250()||!group.id||!Number.isInteger(s)||!Number.isInteger(e)||s<1||e<1)return
 const a=pending250={group,s,e}
 const valid=()=>pending250===a&&safe250()&&active()&&group.el.isConnected&&!document.querySelector('dialog[open]')
 a.start=setTimeout(async()=>{
  try{
   if(!valid())return
   const [network,id]=await Promise.all([api('transport',{}),providers190.resolve(group)])
   if(network.metered!==false||network.defer){if(pending250===a)discard250();return}
   if(!valid())return
   const tv=group.tv
   const name='CineSrc'
   const time=providers190.bookmark(group,s,e).get()
   const url=new URL('https://cinesrc.st/embed/'+(tv?'tv/'+id+'?s='+s+'&e='+e:'movie/'+id))
   url.searchParams.set('autoplay','false')
   {
    url.searchParams.set('autonext','false');url.searchParams.set('prioritize','true');url.searchParams.set('quality','720')
    if(time){url.searchParams.set('t',time);url.searchParams.set('continueprompt','false')}
   }
   if(!await allowMedia(url.href)||!valid())return
   Object.assign(a,shell250(),{name});group.info.textContent='Preparing · Auto source'
   const f=a.frame=document.createElement('iframe')
   f.title=group.title+' · '+name
   f.allow='autoplay; fullscreen'+(prefs2.get('pip')?'; picture-in-picture':"; picture-in-picture 'none'")
   f.allowFullscreen=true
   f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   f.referrerPolicy='no-referrer'
   a.listener=ev=>{
    if(ev.source!==f.contentWindow||ev.origin!==url.origin||pending250!==a)return
    if(ev.data?.type==='cinesrc:loadedmetadata'){a.ready=true;group.info.textContent='Ready · Auto source'}
    if(['cinesrc:error','cinesrc:play'].includes(ev.data?.type))discard250()
   }
   window.addEventListener('message',a.listener)
   f.onload=()=>{a.loaded=true;a.loadedAt=performance.now()}
   f.src=url.href;a.screen.append(f)
   let tick=0
   a.check=setInterval(async()=>{
    if(!valid()){if(pending250===a)discard250();return}
    if(++tick%15===0){
     const net=await api('transport',{}).catch(()=>null)
     if(pending250===a&&(!net||net.metered||net.defer))discard250()
    }
   },350)
  }catch{if(pending250===a)discard250()}
 },group.tv?110:0)
 a.expire=setTimeout(()=>{if(pending250===a)discard250()},22000)
}
function take250(group,s,e){
 const a=pending250
 // A paused CineSrc frame can finish buffering without a metadata notification.
 // Only attempt reuse after a grace period. A document load is not proof of playback.
 if(a?.loaded&&!a.ready&&performance.now()-a.loadedAt>=2500)a.tentative=true
 if(!(a?.ready||a?.tentative)||!a.frame||!safe250()||a.group!==group||a.s!==s||a.e!==e){
  discard250();return null
 }
 clearTimeout(a.start);clearTimeout(a.expire);clearInterval(a.check)
 window.removeEventListener('message',a.listener)
 pending250=null
 a.group.info.textContent='Auto source'
 return a
}
window.addEventListener('pagehide',discard250)
document.addEventListener('visibilitychange',()=>{if(document.hidden)discard250()})
navigator.connection?.addEventListener('change',discard250)


function player190(group,s,e){
 const {title,tv,year}=group
 const category=!tv?'movie':(group.ani||group.kind==='Anime')?'anime':'series'
 const health=name=>providers190.health(name,category)
 const historyKey='afo250.recent'
 const edition=JSON.stringify([group.id||group.ani||title,year,tv?s:0,tv?e:0])
 function recent(){
  try{return JSON.parse(localStorage.getItem(historyKey)||'[]').filter(x=>x.at>Date.now()-86400000)}catch{return []}
 }
 const samples=recent().filter(x=>x.edition===edition)
 function remember(name,ok,ms){
  const rows=recent().filter(x=>x.name!==name||x.edition!==edition)
  rows.push({name,ok,ms,edition,at:Date.now()})
  try{localStorage.setItem(historyKey,JSON.stringify(rows.slice(-50)))}catch{}
 }
 function preference(name){
  const hit=samples.find(x=>x.name===name)
  if(!hit)return 0
  if(!hit.ok)return Date.now()-hit.at<600000?-52:0
  return hit.ms<5000?22:hit.ms<8000?5:-10
 }
 let prepared=take250(group,s,e)
 const {modal,screen,heading,picture}=prepared||shell250()
 modal.className='publisherPlayer serverDialog'
 heading.textContent=title+' · '+year+(tv?' · S'+s+' E'+e:'')
 const strip=child(modal,'div','','serverStrip')
 strip.setAttribute('role','group')
 strip.setAttribute('aria-label','Choose playback source')
 const msg=child(modal,'p','','sub')
 msg.setAttribute('role','status')
 const feedback=child(modal,'div','','feedback190')
 const details=child(modal,'details','','health190')
 child(details,'summary','Server reliability')
 const stats=child(details,'div')
 child(details,'p','Last 20 playback results on this browser over 30 days. Scores start at 50 and use playback events or your feedback. Faster servers win close calls.','sub')
 child(modal,'p','External players may show ads and receive your IP. Some require a tap to play.','sub')
 const auto=autoControl(picture.bar)
 btn(picture.bar,'Options',prefs2.show)
 const onEnd=tv?episodePicker2(modal,picture.bar,group,s,e):()=>{}
 function controls(){
  strip.hidden=!prefs2.get('switcher')
  feedback.hidden=strip.hidden
 }
 controls()
 window.addEventListener('options2',controls)
 const mark=providers190.bookmark(group,s,e)
 const servers=new Map(),tried=new Set()
 let replayed270=false,finalTry270=false
 let seq=0,selected='',attempt=0,began=0,result=null,pending=false,initial,skipResume=false
 // A successful opaque HEAD means reachable, not playable. Only player events confirm video.
 const checks=new Map(), abort=new AbortController()
 async function probe(n,entry){
  if(!automatic220(n))return
  checks.set(n,'checking')
  const ctrl=new AbortController(),cancel=()=>ctrl.abort()
  abort.signal.addEventListener('abort',cancel,{once:true})
  let timer
  try{
   const url=await entry.url(mark.get())
   if(abort.signal.aborted)return
   if(!await allowMedia(url)||abort.signal.aborted||selected===n)return
   const start=performance.now()
   timer=setTimeout(cancel,3500)
   await fetch(url,{method:'HEAD',mode:'no-cors',credentials:'omit',redirect:'error',cache:'no-store',signal:ctrl.signal})
   if(!['playing','video ready'].includes(checks.get(n)))checks.set(n,'responded in '+Math.round(performance.now()-start)+' ms')
  }catch{if(checks.get(n)==='checking')checks.set(n,'unconfirmed')}
  finally{
   clearTimeout(timer);abort.signal.removeEventListener('abort',cancel)
   if(modal.open)render()
  }
 }
 const label=child(picture.bar,'label','','autoSwitch')
 const fast=child(label,'input')
 fast.type='checkbox'
 fast.checked=localStorage.getItem('afo230.warm')!=='off'&&!navigator.connection?.saveData
 const caption=child(label,'span','Fast backup · economy')
 const network=()=>api('transport',{}).then(x=>{
  caption.textContent=x.defer?'Backup on demand · reduced load':x.metered||navigator.connection?.saveData?'Backup on demand · data saving':'Fast backup · economy'
  return !!(x.metered||x.defer)
 }).catch(()=>true)
 network()
 const onNetwork=async()=>{if(spare&&(navigator.connection?.saveData||await network()))drop()}
 const heatTimer=setInterval(()=>{if(spare)onNetwork()},6000)
 navigator.connection?.addEventListener('change',onNetwork)
 const hidden=()=>{if(document.hidden)drop()}
 document.addEventListener('visibilitychange',hidden)
 let spare=null,ready=false,firstTick=-1,expiry,started=false,activating=null,preparedAt=0
 const send=(f,command,...args)=>f?.contentWindow?.postMessage({type:'cinesrc:command',command,args},'https://cinesrc.st')
 function drop(){
  clearTimeout(expiry)
  if(spare){checks.set('CineSrc','on demand');spare.remove();render()}
  spare=null;ready=false;firstTick=-1
 }
 const enabled=()=>auto.checked&&fast.checked&&prefs2.get('autoplay')&&!navigator.connection?.saveData
 async function prepare(id,time){
  if(id!==seq||!enabled()||!automatic220(selected)||tried.has('CineSrc')||!servers.has('CineSrc')||spare)return
  try{
   if(document.hidden||await network()||id!==seq)return
   const url=new URL(await servers.get('CineSrc').url(time))
   url.searchParams.set('muted','true')
   url.searchParams.set('quality','480')
   if(!await allowMedia(url.href)||id!==seq||!modal.open||!enabled()||spare||document.hidden)return
   const f=document.createElement('iframe')
   f.title='CineSrc backup';f.tabIndex=-1;f.setAttribute('aria-hidden','true')
   f.style.cssText='opacity:0;pointer-events:none;z-index:-1'
   f.dataset.standby='true'
   f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   f.allow='autoplay; fullscreen';f.allowFullscreen=true;f.referrerPolicy='no-referrer'
   preparedAt=performance.now();f.src=url.href;spare=f;screen.append(f)
   expiry=setTimeout(()=>{if(!ready&&spare===f)drop()},12000)
  }catch{}
 }
 function listen(ev){
  if(activating&&ev.source===activating.frame.contentWindow&&ev.origin==='https://cinesrc.st'){
   const d=ev.data||{}
   if(d.type==='cinesrc:timeupdate'&&Number(d.currentTime)>0){
    const {frame,time}=activating
    activating=null
    if(Math.abs(Number(d.currentTime)-time)>1)send(frame,'seek',time)
    send(frame,'setMuted',false)
    send(frame,'play')
   }
   return
  }
  if(!spare||ev.source!==spare.contentWindow||ev.origin!=='https://cinesrc.st'||!modal.open)return
  const d=ev.data||{}
  if(d.type==='cinesrc:error'||d.type==='cinesrc:ended'){drop();return}
  if(d.type==='cinesrc:play')send(spare,'setMuted',true)
  if(d.type!=='cinesrc:timeupdate'||ready)return
  const t=Number(d.currentTime)
  if(!Number.isFinite(t)||t<0)return
  if(firstTick<0||t<=firstTick||t-firstTick>3){firstTick=t;return}
  ready=true;clearTimeout(expiry)
  send(spare,'pause')
  expiry=setTimeout(drop,45000)
  checks.set('CineSrc','video ready');render()
  if(!started&&enabled()&&watch.waiting()&&!document.hidden)switchTo('CineSrc',true)
 }
 window.addEventListener('message',listen)
 function toggleWarm(){
  if(!enabled())drop()
  else prepare(seq,mark.get())
 }
 fast.onchange=()=>{localStorage.setItem('afo230.warm',fast.checked?'on':'off');toggleWarm()}
 auto.addEventListener('change',toggleWarm)


 const stamp=()=>Math.floor(mark.get()/60)+':'+String(mark.get()%60).padStart(2,'0')
 const render=()=>{
  stats.replaceChildren()
  for(const n of servers.keys())child(stats,'p',n+' · '+health(n).text+(checks.has(n)?' · '+checks.get(n):''),'sub')
 }
 function record(ok){
  if(!selected||result===ok)return
  result=ok
  if(ok)played260(group,s,e)
  remember(selected,ok,performance.now()-began)
  providers190.record(selected,ok,ok?performance.now()-began:0,attempt,category)
  render()
 }
 // Prefer responsive players, but keep recent failures in cooldown.
 const rank=n=>health(n).score+preference(n)+(n==='VidRift'&&shield220&&health(n).wins&&health(n).delay<6000?3:0)-Math.min(18,Math.max(0,(health(n).delay-4000)/175))+(ready&&n==='CineSrc'?150:0)+(checks.get(n)?.startsWith('responded')?3:0)+(automatic220(n)?200:0)
 function best(){
  // A manual player cannot confirm a stall or pause. Only use it by explicit selection.
  return [...servers.keys()].filter(n=>n!=='VidCore'&&!tried.has(n)&&!(n==='VidRock'&&(mark.get()>0||!prefs2.get('autoplay')))).sort((a,b)=>rank(b)-rank(a))[0]
 }
 function fallback(){
  checks.set(selected,'interrupted')
  record(false)
  if(!auto.checked){msg.textContent='Playback interrupted. Choose another server.';return}
  let n=ready&&spare&&enabled()&&!tried.has('CineSrc')?'CineSrc':best()
  // Recover a proven stream in parallel with one muted independent backup.
  // prepare() enforces fast-backup, autoplay, unmetered and data-saver checks.
  if(started&&selected==='VidRift'&&!replayed270&&!spare&&enabled()&&
     servers.has('CineSrc')&&!tried.has('CineSrc')&&health(selected).wins>=2){
   replayed270=true
   switchTo(selected,true,false,true)
   return
  }
  // An unobservable manual player cannot resume a failed automatic session.
  // Retry the strongest resume-capable origin once after exhausting independent choices.
  if(!replayed270&&(!n||!automatic220(n))){
   const recoveryScore=name=>{
    const {rate,wins,delay}=health(name)
    return rate+Math.min(10,wins*2)-Math.min(25,delay/450)
   }
   const retry=[...servers.keys()].filter(x=>automatic220(x)&&x!=='VidRock'&&tried.has(x))
    .sort((a,b)=>recoveryScore(b)-recoveryScore(a))[0]
   if(retry){
    replayed270=true
    switchTo(retry,true,true)
    return
   }
  }
  if(replayed270&&(!n||!automatic220(n))){
   msg.textContent='Could not reconnect at '+stamp()+'. Choose a server or retry playback.'
   if(!feedback.querySelector('.retry270'))btn(feedback,'Retry playback',()=>{tried.clear();const next=best();if(next)switchTo(next)}).className='retry270'
   return
  }
  if(!n){pending=true;msg.textContent='No other server available. Choose one to retry.';return}
  switchTo(n,true)
 }
 const watch=serverWatch(modal,screen,auto,fallback,picture,{
  retry:()=>finalTry270,
  delay:n=>health(n).delay,
  matches:data=>(!tv||((data.season==null||Number(data.season)===s)&&(data.episode==null||Number(data.episode)===e))),
  warm:()=>ready,
  stalled:()=>{if(started&&automatic220(selected)&&!spare)prepare(seq,mark.get())},
  progress(t){if(!started){if(spare&&!ready&&selected==='VidRift'&&replayed270)drop();checks.set(selected,'playing');msg.textContent=selected+' · Playing'}started=true;if(result!==true)record(true);if(!mark.get()||t>=mark.get()-2)mark.set(t)},
  seek(t){if(Number.isFinite(t))mark.set(t,true)},
  end(){mark.set(0,true);onEnd()}
 })
 const save=()=>mark.save()
 window.addEventListener('pagehide',save)
 modal.onclose=()=>{
  seq++;clearInterval(heatTimer);navigator.connection?.removeEventListener('change',onNetwork);document.removeEventListener('visibilitychange',hidden);drop();abort.abort();window.removeEventListener('message',listen);clearTimeout(initial);delete group.refreshServers;window.removeEventListener('options2',controls);watch.stop();picture.dispose();save()
  window.removeEventListener('pagehide',save);modal.replaceChildren();modal.remove()
 }
 modal.showModal()
 async function switchTo(n,automatic=false,retry=false,race=false){
  finalTry270=retry
  if(!modal.open)return
  clearTimeout(initial)
  if(!automatic){tried.clear();replayed270=false}
  if(selected&&checks.get(selected)==='playing')checks.set(selected,'previously played')
  const id=++seq
  selected=n;pending=false;tried.add(n);result=null;attempt=Date.now()+'-'+id
  began=n==='CineSrc'&&spare?preparedAt:performance.now()
  const prefix=race?'Reconnecting · ':retry?'Retrying · ':automatic?'Switched automatically · ':''
  mark.save()
  const time=skipResume?0:mark.get()
  skipResume=false
  watch.start(n,()=>[...servers.keys()].some(x=>x!==n&&!tried.has(x)&&automatic220(x)))
  started=false
  activating=null
  const primed=ready
  const prior=(prepared?.ready||prepared?.tentative&&auto.checked)&&prepared.name===n?prepared:null
  prepared=null
  const promote=n==='CineSrc'&&spare&&(primed||automatic)?spare:null
  if(promote){
   clearTimeout(expiry)
   for(const child of [...screen.children])if(child!==promote)child.remove()
   spare=null;ready=false;firstTick=-1
  }else if(!prior){
   drop();screen.replaceChildren()
  }
  let poster
  if(!prior&&!promote&&prefs2.get('poster')&&group.id){
   poster=child(screen,'img','','loading2')
   poster.alt=title
   poster.onerror=()=>poster.remove()
   const art='https://images.metahub.space/poster/small/'+group.id+'/img'
   media290(art).then(src=>{if(src&&poster.isConnected)poster.src=src}).catch(()=>{})
  }
  if(n==='NetMirror')picture.reset()
  screen.style.height=n==='NetMirror'?'max(460px,56vh)':''
  for(const [key,v] of servers)v.button.setAttribute('aria-pressed',String(key===n))
  msg.textContent=prefix+'Opening '+n+'…'
  if(n==='NetMirror')msg.textContent+=time?' Last position '+stamp()+'. Try Server 6.':' Try Server 6.'
  feedback.replaceChildren()
  if(!automatic220(n))btn(feedback,'Playing',()=>{record(true);msg.textContent='Playback confirmed on '+n})
  btn(feedback,'Try next',()=>{record(false);if(!best()){msg.textContent='All options tried. Select a server to retry.';return}switchTo(best(),true)})
  if(time>0)btn(feedback,'Start over',()=>{mark.set(0,true);skipResume=true;switchTo(n)})
  try{
   if(prior){
    const f=prior.frame
    watch.attach(f);picture.draw()
    const go=()=>{
     if(!modal.open||id!==seq)return
     watch.loaded(f)
     send(f,'play')
     msg.textContent=n+' · Quick start'
     if(prior.tentative)setTimeout(()=>{
      if(modal.open&&id===seq&&!started&&!document.hidden&&auto.checked&&watch.waiting()&&best())fallback()
     },1800)
    }
    f.onload=go
    if(prior.loaded||prior.ready)go()
    return
   }
   if(promote){
    promote.removeAttribute('style');promote.removeAttribute('aria-hidden')
    promote.removeAttribute('tabindex');delete promote.dataset.standby
    promote.title=title+' · '+n
    watch.attach(promote);picture.draw()
    if(!primed){
     // Never leave a promoted muted frame waiting indefinitely for timeupdate.
     const activate=()=>{
      if(seq!==id||!modal.open||!activating||document.hidden)return
      send(promote,'setMuted',false);send(promote,'play')
     }
     promote.addEventListener('load',activate,{once:true})
     setTimeout(activate,350)
     activating={frame:promote,time}
     msg.textContent=prefix+n+' · Finishing loading…'
     return
    }
    watch.loaded(promote)
    send(promote,'seek',time)
    send(promote,'setMuted',false)
    send(promote,'play')
    msg.textContent=prefix+n+' · Resuming at '+stamp()
    return
   }
   if(retry){
    // Release obsolete media requests and decoders before a fresh final attempt.
    msg.textContent='Reconnecting to '+n+' at '+stamp()+'…'
    await new Promise(resolve=>setTimeout(resolve,700))
    if(id!==seq||!modal.open)return
   }
   const address=await servers.get(n).url(time)
   if(id!==seq||!modal.open)return
   if(!await allowMedia(address))throw Error()
   if(id!==seq||!modal.open)return
   const frame=child(screen,'iframe')
   frame.title=title+' · '+n
   const rift=n==='VidRift'&&!$('sandbox410').checked&&new URL(address).origin===riftOrigin&&$('autorift').checked
   if(n==='VidRift'&&(!shield220||!rift))throw Error()
   frame.referrerPolicy=rift||choices220[n]?'strict-origin-when-cross-origin':'no-referrer'
   frame.allow='autoplay; fullscreen'+(prefs2.get('pip')?'; picture-in-picture':"; picture-in-picture 'none'")
   const alternate=shield220&&Object.hasOwn(choices220,n)&&enabled220(n)&&new URL(address).origin===choices220[n][0]
   if(choices220[n]&&!alternate)throw Error()
   if(!rift&&(!alternate||choices220[n][6]))frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   frame.allowFullscreen=true
   watch.attach(frame)
   frame.onload=()=>{
    if(id!==seq)return
    poster?.remove()
    watch.loaded(frame)
    if(rift){
     const send=data=>frame.contentWindow.postMessage(data,riftOrigin)
     if(time)send({type:'vidrift:resume',currentTime:time})
     send({type:'vidrift:get-state'})
     send({type:'vidrift:nextup-info',next:null})
    }
    msg.textContent=prefix+n+(time?(automatic220(n)&&(!choices220[n]||choices220[n][2])?' · Resuming at ':' · Last position ')+Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):'')+(n==='NetMirror'?' · Try its Server 6.':' · Tap play if needed.')
   }
   frame.src=address
   if(!retry&&automatic220(n)&&enabled())setTimeout(()=>{
    if(seq===id&&modal.open&&!started)prepare(id,time)
   },race?0:n==='VidRift'?1550:800)
  }catch{if(id===seq){msg.textContent=n+' unavailable.';watch.failure()}}
 }
 function add(n,url){
  if(servers.has(n))return
  const button=btn(strip,n,()=>{switchTo(n)})
  servers.set(n,{button,url})
  // Live frame events are stronger evidence than duplicate HEAD requests.
  queueMicrotask(()=>{
   if(!modal.open||selected===n)return
   if(n==='CineSrc'&&enabled()&&automatic220(selected))return
   if(n==='VidRock'&&mark.get()>0)return
   probe(n,servers.get(n))
  })
 }
 group.refreshServers=()=>{
  if(!modal.open)return
  if(group.id){
   add('CineSrc',async t=>{
    const id=await providers190.resolve(group)
    const u=new URL('https://cinesrc.st/embed/'+(tv?'tv/'+id+'?s='+s+'&e='+e:'movie/'+id))
    u.searchParams.set('autoplay',String(prefs2.get('autoplay')))
    u.searchParams.set('autonext','false')
    u.searchParams.set('quality','720')
    if(health('CineSrc').score>20)u.searchParams.set('prioritize','true')
    if(t){u.searchParams.set('t',t);u.searchParams.set('continueprompt','false')}
    return u.href
   })
   for(const name of extras220(group)){
    const [origin,base,resume,play]=choices220[name]
    add(name,async time=>{
     const id=await providers190.resolve(group)
     const u=new URL(base+(tv?'tv/'+id+'/'+s+'/'+e:'movie/'+id),origin)
     if(play)u.searchParams.set(play,String(prefs2.get('autoplay')))
     if(time&&resume)u.searchParams.set(resume,Math.floor(time))
     if(tv&&play&&name!=='VidRock'){u.searchParams.set('nextbutton','false');u.searchParams.set('autoNext','false');u.searchParams.set('nextEpisode','false')}
     return u.href
    })
   }
   if($('automoon').checked)add('MoonFlix',async()=>{const id=await providers190.resolve(group);return 'https://player.moonflix.website/'+(tv?'tv/'+id+'/'+s+'/'+e:'movie/'+id)})
  }
  if(shield220&&$('autorift').checked&&(group.id||group.ani))add('VidRift',async()=>{
   if(group.ani&&s===1)return riftURL('anilist/'+group.ani+'/'+e)
   const id=await providers190.resolve(group)
   return riftURL(tv?'tv/'+id+'/'+s+'/'+e:'movie/'+id)
  })
  if(group.mirror)add('NetMirror',()=> 'https://netmirror.film'+group.mirror+(tv?'&se='+s+'&ep='+e:''))
  auto.parentNode.hidden=servers.size<2
  render()
  if(pending&&auto.checked&&watch.canRetry()&&best())fallback()
 }
 connect240(group)
 group.refreshServers()
 if(group.id||group.ani){
  const lead=(prepared?.ready||prepared?.tentative&&auto.checked)&&servers.has(prepared.name)?prepared.name:best()
  switchTo(lead)
 }
 else initial=setTimeout(()=>switchTo(best()),320)
}
function weeb190(list,r,session,query){
 if(!/^[A-Z0-9]{26}$/.test(r.id)||!searchKey(r.title).includes(searchKey(query)))return false
 const el=child(list,'article','','autoHit weebHit')
 child(el,'small','Weeb Central · external reader')
 child(el,'strong',r.title)
 const choices=child(el,'select')
 choices.hidden=true;choices.setAttribute('aria-label','Choose chapter')
 const status=child(el,'p','','sub')
 const go=btn(el,'Find chapters',async()=>{
  try{
   if(!choices.options.length){
    status.textContent='Checking chapters…'
    const data=await api('auto',{term:r.id,kind:'Manga',provider:'weebFeed'})
    for(const x of data.rows.reverse())if(/^[A-Z0-9]{26}$/.test(x.id))choices.add(new Option(x.name,x.id))
    if(!choices.options.length)throw Error()
    status.textContent=choices.options.length+' featured chapters · see MangaDex for more'
    choices.hidden=false;go.textContent='Read chapter'
    return
   }
   const address='https://weebcentral.com/chapters/'+choices.value
   if(!await allowMedia(address))throw Error()
   const modal=child(document.body,'dialog','','publisherPlayer')
   modal.onclose=()=>modal.remove()
   btn(modal,'Close reader',()=>modal.close())
   child(modal,'p',r.title+' · '+choices.selectedOptions[0].text,'sub')
   const frame=child(modal,'iframe')
   frame.title=r.title
   frame.style.height='70vh'
   frame.setAttribute('sandbox','allow-scripts allow-same-origin')
   frame.referrerPolicy='no-referrer'
   frame.src=address
   modal.showModal()
  }catch{status.textContent='Reader unavailable. Try MangaDex.'}
 },true)
 if(searchKey(r.title)===searchKey(query))session.releaseMatches.push({element:el,kinds:['Manga'],embed:true})
 return true
}
