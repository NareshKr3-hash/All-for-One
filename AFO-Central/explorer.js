'use strict';
(()=>{
const by=id=>document.getElementById(id),q=s=>document.querySelector(s)
const guest=!!by('grid'),tv=guest&&screenMode==='TV',phone=guest&&screenMode==='Phone or tablet'
const input=by(guest?'findTV':'query'),go=by(guest?'searchTV':'lookup29'),grid=by(guest?'grid':'library29'),nav=q('nav')
const labels=['All','Movie','Series','Anime','Manga','Music']
const picks=[['Demon Slayer','Anime',2019],['Forrest Gump','Movie',1994],['Breaking Bad','Series',2008],['One Piece','Anime',1999],['Interstellar','Movie',2014],['Sherlock','Series',2010],['Inception','Movie',2010],['Naruto','Anime',2002],['Stranger Things','Series',2016],['The Matrix','Movie',1999]]
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
picks.push(
 ["The Dark Knight","Movie",2008],
 ["Dark","Series",2017],
 ["Attack on Titan","Anime",2013],
 ["Arrival","Movie",2016],
 ["Better Call Saul","Series",2015],
 ["Death Note","Anime",2006],
 ["The Prestige","Movie",2006],
 ["Severance","Series",2022],
 ["Cowboy Bebop","Anime",1998],
 ["Spirited Away","Movie",2001],
 ["The Last of Us","Series",2023],
 ["Jujutsu Kaisen","Anime",2020],
 ["Jurassic Park","Movie",1993],
 ["Chernobyl","Series",2019],
 ["Fullmetal Alchemist: Brotherhood","Anime",2009],
 ["Parasite","Movie",2019],
 ["The Office","Series",2005],
 ["Spy x Family","Anime",2022],
 ["Dune","Movie",2021],
 ["The Shawshank Redemption","Movie",1994]
)
const covers=["tt9335498","tt0109830","tt0903747","tt0388629","tt0816692","tt1475582","tt1375666","tt0409591","tt4574334","tt0133093","tt0468569","tt5753856","tt2560140","tt2543164","tt3032476","tt0877057","tt0482571","tt11280740","tt0213338","tt0245429","tt3581920","tt12343534","tt0107290","tt7366338","tt1355642","tt6751668","tt0386676","tt13706018","tt1160419","tt0111161"]
// Append only. Saved lists use the original numeric IDs.
const videoCount=picks.length
picks.push(
 ["One Piece (Official Colored)","Manga",2012,"a2c1d849-af05-4bbc-b2a7-866ebb10331f"],
 ["Slam Dunk!","Manga",1990,"319df2e2-e6a6-4e3a-a31c-68539c140a84"],
 ["Kimi ni Todoke","Manga",2005,"b3b6fa42-08df-4663-b827-caaa49c7ccbf"],
 ["Naruto (Official Colored)","Manga",2012,"a787b10a-02d0-46c0-8236-0d01d69ad4a3"],
 ["Yotsuba to!","Manga",2003,"58be6aa6-06cb-4ca5-bd20-f1392ce451fb"],
 ["Fullmetal Alchemist","Manga",2001,"dd8a907a-3850-4f95-ba03-ba201a8399e3"],
 ["March Comes in Like a Lion","Manga",2007,"0ca1627e-95dd-4118-892a-f144adf02256"],
 ["Cross Game","Manga",2005,"8bd288e6-7c5a-403a-b5b6-a845a70ca376"],
 ["Golden Kamuy (Official Colored)","Manga",2021,"738c875c-1a67-4365-862f-50ade14f8133"],
 ["Fruits Basket Another","Manga",2015,"895d0c24-9903-43bf-b18c-768d694a09e0"],
 ["Silver Spoon","Manga",2010,"84d60997-65fc-49e1-b1a4-3fcf0390c6cb"],
 ["Detective Conan: Magician of the Silver Sky","Manga",2024,"f4cc7c21-8753-448c-9542-cecb6bb0634c"],
 ["Lo-Fi Ambient Songs","Music","Loyalty Freak Music","loyalty-freak-music-lofi-ambient-songs"],
 ["The Open Goldberg Variations","Music","Kimiko Ishizaka","OpenGoldbergVariations"],
 ["Poupi’s Incredible Adventures","Music","Komiku","Komiku-Poupis_incredible_adventures"],
 ["Roller Disco Dance Dance","Music","Loyalty Freak Music","LoyaltyFreakMusic-ROLLERDISCODANCEDANCE"],
 ["The Complete Chopin Collection","Music","Musopen","musopen-chopin"],
 ["Tale on the Late","Music","Komiku","Komiku-TaleOnTheLate"],
 ["Melodies With a Beat","Music","Loyalty Freak Music","LoyaltyFreakMusicMELODIESWITHABEAT2018030251947223"],
 ["The Well-Tempered Clavier, Book 1","Music","Kimiko Ishizaka","bach-well-tempered-clavier-book-1"],
 ["Animal Summer Music Camp","Music","Komiku","komiku-animal-summer-music-camp"],
 ["Chill for Real","Music","Loyalty Freak Music","loyalty-freak-music-chill-for-real"],
 ["The Art of the Fugue","Music","Kimiko Ishizaka","pandacd-715-js-bach-the-art-of-the-fugue-kunst-der-fuge-bwv-1080"],
 ["It’s Time for Adventure! Vol. 2","Music","Komiku","Komiku-ItsTimeForAdventureVol2"]
)
let revision433=0
function art(i,large=false){
 if(!picks[i])return ''
 const [,kind,,id]=picks[i]
 const type=id?(kind==='Manga'?'manga':'album'):(large?'backdrop':'poster')
 const path=(guest?'/tv':'')+'/covers/'+type+'/'+(id||covers[i])+'?v='+revision433
 return '<span class="illustration actual '+type+'"><img decoding="async" fetchpriority="low" loading="'+(large?'eager':'lazy')+'" alt="" src="'+path+'"></span>'
}
document.addEventListener('error',e=>{if(e.target.matches?.('.actual img'))e.target.remove()},true)
const B=(k,t,cl='')=>'<button data-x="'+k+'" class="x '+cl+'">'+t+'</button>'
const brand='<div class="brand"><img src="/helmet.png">All for One</div>'
const root=guest?by('library'):q('main')
const home=document.createElement('section'),rail=document.createElement('aside'),dialog=document.createElement('dialog'),tabs=document.createElement('div')
rail.id='rail';tabs.id='tabs';dialog.id='sheet';home.className='shelf'
const bar=input.parentNode,head=q('header')
if(!guest){by('manage').hidden=true;by('openDevices').hidden=true;q('main>h1').hidden=true;q('main>p:last-child').hidden=true;by('refresh').textContent='↻';by('mediaArea').before(nav)}
else{q('#library h1').hidden=true;head.querySelector('b').hidden=true;by('leave').textContent='Disconnect'}
const libraryTitle=document.createElement('h2');libraryTitle.textContent='Your library'
grid.before(libraryTitle);root.prepend(head);head.prepend(bar)
head.insertAdjacentHTML('beforeend',B('profile','Profiles'))
go.textContent='Search';input.placeholder='Search all titles'
root.insertBefore(home,head.nextSibling)
const connectionCard=document.createElement('div')
if(!guest){
 connectionCard.className='host-links';connectionCard.hidden=true;connectionCard.dataset.pairLink='1'
 root.insertBefore(connectionCard,home)
 window.afoLinks.refresh(connectionCard)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.afoLinks.refresh(connectionCard)})
}
document.body.append(dialog)
root.prepend(rail,tabs)
const api=async data=>guest?post('viewer',data):fetch('/viewer',{keepalive:true,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,provider:viewer.session||''})})
const userKey=()=>location.origin+'-afo-'+(viewer.id||'guest')
let viewer={},area='Home',pos=0,localFiles=[],activeKind='All',featured=0
function get(k,def=[]){try{return JSON.parse(localStorage.getItem(userKey()+k))??def}catch{return def}}
function save(k,v){try{localStorage.setItem(userKey()+k,JSON.stringify(v))}catch{}}
// Keep the original numeric pick IDs stable for saved lists and hero buttons.
// Keep the original numeric IDs for saved lists and the mixed player sidebar.
const allPicks=picks.map((_,i)=>i)
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const video={ids:allPicks.slice(0,videoCount)}
const sections=[
 ['Movie','Movies','rotatingPicks','autoRotate'],
 ['Series','TV Shows','tvPicks','rotateTV'],
 ['Anime','Anime','animePicks','rotateAnime'],
 ['Manga','Manga','mangaPicks','rotateManga'],
 ['Music','Music','musicPicks','rotateMusic']
].map(([kind,label,id,setting])=>({
 kind,id,setting,label:label+' recommendations',title:'Recommended '+label,
 ids:allPicks.filter(i=>picks[i][1]===kind),offset:0,hold:0
}))
function deck(ids,limit,offset=0){
 if(!ids.length)return []
 const start=offset%ids.length
 return ids.slice(start).concat(ids.slice(0,start)).slice(0,limit)
}
const recommended=section=>section.ids.filter(i=>i!==featured&&(activeKind==='All'||picks[i][1]===activeKind))
function pickContents(i){
 const [title,kind,subtitle]=picks[i]
 return art(i,document.body.dataset.view==='Immersive'&&['Movie','Series','Anime'].includes(kind))+'<b>'+esc(title)+'</b>'+(kind==='Music'?'<small>'+esc(subtitle)+'</small>':'')
}
const pickClass=i=>'ocard pick433'+(picks[i][1]==='Music'?' albumPick':'')
function showRotation(section){
 const actions=section.row.previousElementSibling.querySelector('.rotateActions')
 const pause=actions.querySelector('.togglePicks'),on=section.on
 pause.textContent=on?'Pause':'Rotate'
 pause.setAttribute('aria-label',(on?'Pause ':'Rotate ')+section.label)
 pause.setAttribute('aria-pressed',String(on))
 actions.hidden=section.track.childElementCount<2
}
function paintPicks(section){
 const row=by(section.id)
 if(!row)return
 const ids=recommended(section)
 const track=row.firstElementChild
 track.innerHTML=deck(ids,ids.length,section.offset).map(i=>B('pick'+i,pickContents(i),pickClass(i))).join('')
 // Keep a spare card just outside the viewport, even on ultrawide monitors.
 track.style.setProperty('--slots',Math.max(1,Math.min(9,ids.length-1)))
 track.style.transform=''
 row.scrollLeft=0
 Object.assign(section,{row,track,shift:0,stride:0,on:!motion.matches&&get(section.setting,true)})
 showRotation(section)
}
function appendShelf(section){
 home.insertAdjacentHTML('beforeend','<div class="pickHeader"><h2>'+section.title+'</h2><div class="rotateActions" data-row="'+section.id+'">'+
  '<button type="button" data-x="backPicks" aria-label="Previous '+section.label+'">‹</button>'+
  '<button class="togglePicks" type="button" data-x="togglePicks"></button>'+
  '<button type="button" data-x="nextPicks" aria-label="Next '+section.label+'">›</button></div></div>'+
  '<div role="group" aria-label="'+section.title+'" class="ogrid pickRow" id="'+section.id+'"><div class="pickTrack"></div></div>')
 paintPicks(section)
 visibility?.observe(section.row)
 sizes?.observe(section.row)
}
const sectionFor=row=>sections.find(s=>s.row===row)
const visibility=window.IntersectionObserver&&new IntersectionObserver(entries=>{
 for(const entry of entries){
  const section=sectionFor(entry.target)
  if(section)section.visible=entry.isIntersecting
 }
 wakeShelves()
})
const sizes=window.ResizeObserver&&new ResizeObserver(entries=>{
 for(const entry of entries){
  const section=sectionFor(entry.target)
  if(section)section.stride=0
 }
})
function measure(section){
 if(section.stride)return section.stride
 const track=section.track
 if(track.childElementCount<2)return 0
 return section.stride=track.children[1].getBoundingClientRect().left-track.children[0].getBoundingClientRect().left
}
// Recycle the actual card only after it leaves the row. No cloned buttons,
// new artwork requests or focus changes are needed for the loop.
function advance(section,direction){
 const {track}=section,n=track.childElementCount
 if(direction>0)track.append(track.firstElementChild)
 else track.prepend(track.lastElementChild)
 section.offset=(section.offset+direction+n)%n
}
function glide(section,delta){
 const {track,row}=section,stride=measure(section)
 if(!(stride>0))return
 section.shift+=delta+Math.max(0,row.scrollLeft)
 if(row.scrollLeft)row.scrollLeft=0
 while(section.shift>=stride){
  section.shift-=stride
  advance(section,1)
 }
 track.style.transform='translate3d('+-section.shift+'px,0,0)'
}
function rotatePicks(section,step){
 const {track}=section,stride=measure(section)
 if(!(stride>0))return
 glide(section,0)
 const shift=section.shift
 if(step>0||shift<1)advance(section,step)
 section.shift=0
 track.style.transform=''
 if(!motion.matches&&track.animate){
  const from=step<0&&shift>=1?-shift:step*stride-shift
  track.getAnimations().forEach(a=>a.cancel())
  track.animate([{transform:'translateX('+from+'px)'},{transform:'translateX(0)'}],{duration:260,easing:'ease-out'})
 }
 section.hold=performance.now()+2500
}
function pauseBrowsing(e){
 const row=e.target.closest('.pickRow')
 const section=row&&sectionFor(row)
 if(section&&(e.type!=='scroll'||row.scrollLeft))section.hold=performance.now()+4000
}
home.addEventListener('scroll',pauseBrowsing,true)
home.addEventListener('pointerdown',pauseBrowsing)
function resetShelves(){
 visibility?.disconnect()
 sizes?.disconnect()
 for(const section of sections)Object.assign(section,{row:null,track:null,visible:false})
}
let frame=0,previous=0
function wakeShelves(){
 if(!frame&&!document.hidden)frame=requestAnimationFrame(moveShelves)
}
function moveShelves(now){
 frame=0
 const elapsed=Math.max(0,Math.min(64,now-previous))
 previous=now
 if(document.hidden)return
 const blocked=root.inert||document.querySelector('dialog[open]')
 let active=false
 for(const section of sections){
  const {row}=section
  if(!row||!section.on||(visibility&&!section.visible))continue
  active=true
  if(blocked||now<section.hold||row.matches(':focus-within')||
    (hoverDevice.matches&&row.matches(':hover')))continue
  glide(section,elapsed*.025)
 }
 if(active)wakeShelves()
}
const hoverDevice=matchMedia('(hover: hover)')
document.addEventListener('visibilitychange',wakeShelves)
window.addEventListener('resize',()=>{for(const section of sections)section.stride=0})
motion.addEventListener?.('change',()=>{
 for(const section of sections)if(section.row){
  section.on=!motion.matches&&get(section.setting,true)
  showRotation(section)
 }
 wakeShelves()
})
// Per-tab checkpoints for external players. No URL, credential or provider
// metadata is persisted. Server, viewer, title, season and episode stay separate.
window.afoCheckpoint=(id,value)=>{
 try{
  const key=userKey()+'-watch'
  const entries=JSON.parse(sessionStorage.getItem(key)||'[]')
  const previous=entries.find(r=>r[0]===id)
  if(value===undefined)return previous?.[1]||0
  const next=entries.filter(r=>r[0]!==id)
  if(value>0)next.unshift([id,value])
  sessionStorage.setItem(key,JSON.stringify(next.slice(0,60)))
 }catch{}
 return 0
}
window.afoSwitchSetting=v=>{if(typeof v==='boolean')save('autoSwitch',v);return get('autoSwitch',true)}
function style(){document.body.classList.add('ex');document.body.dataset.view=get('layout',tv?'Immersive':phone?'Cinema':'Explorer')}
function popup(s){dialog.innerHTML=s+(s.includes('id=pass')?'':' '+B('dismiss','Close'));if(!dialog.open)dialog.showModal()}
function sources(){
 let s=get('sources')
 rail.innerHTML=brand+['Home','Discover','My List','Watch History'].map((x,i)=>B('area'+i,'<i>'+['⌂','⌕','♡','◷','▤'][i]+'</i>'+x,area===x?'sel':'')).join('')+'<small>My sources</small>'+B('area4','<i>▰</i>Local Library')+B('archive','<i>▥</i>Internet Archive')+B('dex','<i>▱</i>MangaDex')+B('added','<i>✧</i>Discovered')+s.map((r,i)=>B('site'+i,'<i>↗</i>'+esc(r.name))).join('')+B('add','＋ Add Source','add')+B('sources','Manage sources')+B('layout','Layout · '+document.body.dataset.view,'last')+B('admin','Server console')
 tabs.innerHTML='<span class="compactBrand"><img alt="All for One" src="/helmet.png"></span>'+['Home','Library','Discover','Sources','Profile','Layout'].map((x,i)=>B(['area0','area4','area1','sources','profile','layout'][i],'<i aria-hidden="true">'+['⌂','▤','⌕','▰','♙','◫'][i]+'</i>'+x,area===['Home','Local library','Discover'][i]?'sel':'')).join('')
}
// The playback rail uses the active viewer's saved titles and local videos.
window.afoShelf=name=>{
 const poster=i=>(guest?'/tv':'')+'/covers/poster/'+covers[i]+'?v='+revision433
 if(name==='Library')return rows.filter(r=>r.type==='video'&&!r.sample).map(r=>{
  const i=picks.findIndex(([title,kind])=>r.title===title&&r.kind===kind)
  return {...r,poster:i<0?'':poster(i)}
 })
 const saved=get('list')
 const indices=name==='My list'?video.ids.filter(i=>saved.includes(i)):deck(video.ids,10)
 return indices.map(i=>{
  const [title,kind,year]=picks[i]
  return {title,kind,year:String(year),tv:kind!=='Movie',id:covers[i],poster:poster(i)}
 })
}
// One focus target per viewer. Never load a third-party frame speculatively.
let smartTimer440,smartTask440,smartLast440='',smartAt440=0
function smartAllowed440(){
 const c=navigator.connection
 if(document.hidden||c?.saveData||!get('smart440',true)||root.inert||q('.watchDialog[open]')||
   Array.from(document.querySelectorAll('audio,video')).some(v=>!v.paused&&!v.ended))return false
 if(!guest)return true // Central checks its own Wi-Fi and Windows cost profile.
 return window.afoUnmeteredUntil440>Date.now()&&paired
}
function smartReset440(){
 clearTimeout(smartTimer440)
 smartTask440?.abort()
 smartLast440=''
}
function smartPost440(term){
 if(!smartAllowed440()||smartTask440||!term)return
 const key=userKey()+'|'+term
 if(smartLast440===key&&Date.now()-smartAt440<20000)return
 const task=smartTask440=new AbortController()
 const timeout=setTimeout(()=>task.abort(),10000)
 fetch(guest?'/tv/search':'/online',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action:'smart440',provider:'movie',term}),signal:task.signal})
 .then(r=>r.ok?r.json():null).then(r=>{
  if(r?.prepared&&!task.signal.aborted){smartLast440=key;smartAt440=Date.now()}
 }).catch(()=>{}).finally(()=>{clearTimeout(timeout);if(smartTask440===task)smartTask440=null})
}
function smartTarget440(node){
 const n=node.dataset.x?.match(/^(?:pick|play)(\d+)$/)?.[1]
 if(n===undefined)return node.dataset.warm440
 const [name,kind]=picks[n]||[]
 if(kind!=='Movie')return
 const local=rows.find(r=>!r.sample&&r.type==='video'&&r.kind===kind&&r.title.toLowerCase()===name.toLowerCase())
 return local?.src||covers[n]
}
for(const event of ['pointerover','focusin','pointerdown']){
 document.addEventListener(event,e=>{
  const b=e.target.closest('[data-x],[data-warm440]')
  if(!b||b.contains(e.relatedTarget)||!smartAllowed440())return
  const term=smartTarget440(b)
  if(!term)return
  clearTimeout(smartTimer440)
  // Touch scroll is not a selection. A tap is handled by the click below.
  if(e.pointerType==='touch')return
  smartTimer440=setTimeout(()=>{
   if(b.isConnected&&(b.matches(':hover')||b.contains(document.activeElement)))smartPost440(term)
  },event==='pointerdown'?0:420)
 })
}
for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{
 const b=e.target.closest('[data-x],[data-warm440]')
 if(b&&!b.contains(e.relatedTarget))clearTimeout(smartTimer440)
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)smartReset440()})
window.addEventListener('pagehide',smartReset440)
navigator.connection?.addEventListener('change',smartReset440)


function lookup(i){
 const [title,k,detail,id]=picks[i]
 area='Discover'
 input.value=title
 nav.children[labels.indexOf(k)].click()
 input.dispatchEvent(new Event('input'))
 if(id){window.afoCollection(title,k,id,detail);return}
 go.click();input.focus()
}
const heroIds=()=>activeKind==='All'?video.ids:allPicks.filter(i=>picks[i][1]===activeKind)
function hero(i){
 const h=by('banner');if(!h)return
 const [t,k,y]=picks[i],r=rows.find(x=>!x.sample&&x.title.toLowerCase()===t.toLowerCase()&&x.kind===k)
 featured=i
 const action=k==='Manga'?(r?'Read':'View chapters'):k==='Music'?(r?'Listen':'View tracks'):r?'▶ Play':'⌕ Find title'
 h.innerHTML=(k==='Music'?AfoMusic.skyline('station440'):art(i,true))+'<small>'+k.toUpperCase()+'　•　'+esc(y)+'</small><strong>'+esc(t)+'</strong><div class="orow">'+B('play'+i,action,'primary')+B('like'+i,get('list').includes(i)?'✓ Saved':'＋ My List')+B('prev','‹','push')+B('next','›')+'</div>'
}
const musicAlbums=allPicks.filter(i=>picks[i][1]==='Music').map(i=>{
  const [title,,artist,id]=picks[i]
  return {title,artist,index:i,genre:AfoMusic.collections.find(x=>x.id===id)?.genre,cover:(guest?'/tv':'')+'/covers/album/'+id+'?v='+revision433}
 })
 bar.classList.add('suggest440')
 AfoTitles.tips(input,()=>guest?selectedKind:tab,k=>[
  ...picks.filter(p=>k==='All'||p[1]===k).flatMap(p=>p[1]==='Music'?[p[0],p[2]]:[p[0]]),
  ...rows.filter(r=>!r.sample&&(k==='All'||r.kind===k)).flatMap(r=>[r.title,r.artist,r.album,r.genre,r.language])
 ],()=>{input.dispatchEvent(new Event('input'));go.click()})
 function draw(){
 if(guest&&root.hidden){AfoMusic.close();return}
 style();sources()
 if(activeKind!==(guest?selectedKind:tab)){pos=0;for(const section of sections)section.offset=0}
 activeKind=guest?selectedKind:tab
 const list=get('list'),term=input.value.trim(),cat=activeKind
 AfoMusic.context(userKey())
 if(!input.dataset.only)input.placeholder=cat==='Music'?(innerWidth<600?'Song, artist or genre':'Song, artist, album, genre or language'):cat==='All'?'Search all titles':'Search '+(cat==='Series'?'TV':cat)
 const rec=area==='My List'?allPicks.filter(i=>list.includes(i)&&(cat==='All'||picks[i][1]===cat)):heroIds()
 const past=get('history').filter(v=>(area==='Watch History'||v.pos>0)&&rows.some(x=>x.src===v.src))
 const browse=!term&&area!=='Local library'
 if(!guest)connectionCard.style.display=area==='Home'&&!term?'':'none'
 const shelf=browse&&area!=='Watch History'&&area!=='My List'&&rec.length
 resetShelves()
 home.innerHTML=(shelf?'<div class="ohero" id="banner"></div>':'')+'<div id="navSlot"></div>'
 by('navSlot').append(nav)
 if(shelf)hero(rec[pos%rec.length])
 if(cat==='Music'&&['Home','Discover'].includes(area)){
  const node=document.createElement('div');node.className='music440';home.append(node)
  AfoMusic.mount(node,{term,songs:rows.filter(r=>!r.sample&&r.kind==='Music'),albums:musicAlbums,paired:guest,choose:r=>lookup(r.index),
   search:t=>{input.value=t;input.dispatchEvent(new Event('input'));go.click()}})
 }
 if(browse&&(cat!=='Music'||area==='Watch History')&&past.length&&['Home','Watch History'].includes(area)){
 home.insertAdjacentHTML('beforeend','<h2>'+(area==='Home'?'Continue Watching':'Watch History')+'</h2><div class="ogrid">'+past.map((v,i)=>B('resume'+get('history').findIndex(x=>x.src===v.src),art(picks.findIndex(x=>x[0]===v.title),true)+'<b>'+esc(v.title)+'</b><span class="meter"><i style="width:'+v.percent+'%"></i></span>','ocard')).join('')+'</div>')
 }
 if(shelf&&cat!=='Music'){
  for(const section of sections)if(recommended(section).length)appendShelf(section)
  wakeShelves()
 }else if(browse&&area==='My List'){
  home.insertAdjacentHTML('beforeend','<h2>My List</h2><div class="ogrid">'+rec.map(i=>B('pick'+i,pickContents(i),pickClass(i))).join('')+'</div>')
 }
 if(browse&&area==='My List'&&!rec.length)home.insertAdjacentHTML('beforeend','<p>Use + My List to save a title.</p>')
 if(browse&&area==='Watch History'&&!past.length)home.insertAdjacentHTML('beforeend','<p>Your library playback history will appear here.</p>')
 const matches=AfoTitles.library(term,cat)
 const visible=rows.filter(x=>(cat==='All'||cat===x.kind)&&matches(x))
 ;[...grid.children].forEach((b,i)=>b.hidden=!!visible[i]?.sample&&area!=='Local library')
 libraryTitle.hidden=grid.hidden=!!home.querySelector('.music440')||![...grid.children].some(b=>!b.hidden)
 if(!guest)by('state').hidden=!term||cat==='Music'
}
let writes=Promise.resolve(),lastSave=''
function record(r,position,duration,force){
 if(!r||!Number.isFinite(duration)||duration<=0||!Number.isFinite(position)||position<=0)return
 const key=[viewer.id,r.src,Math.floor(position/5)].join('|')
 if(!force&&lastSave===key)return
 lastSave=key
 const percent=Math.min(100,Math.round(position/duration*100)),pos=position>=duration-.25?0:position
 const h=get('history').filter(x=>x.src!==r.src)
 h.unshift({src:r.src,title:r.title,pos,percent})
 save('history',h.slice(0,60))
 if(viewer.id){
  const data={term:'save',viewer:viewer.id,item:{src:r.src,pos,duration}}
  writes=writes.then(()=>api(data)).catch(()=>{})
 }
}
window.viewerPos=src=>get('history').find(v=>v.src===src)?.pos||0
window.trackExplorer=(src,p,d,force=false)=>record(rows.find(x=>x.src===src),p,d,force)
window.afoFullMusic=(r,pos)=>{
 if(guest)load({title:r.title,type:'audio',paths:['/tv'+r.src],pos})
 else show({...r,type:'audio',resume440:pos})
}
function openRow(r){
 const p=get('history').find(v=>v.src===r.src)?.pos||0
 if(guest)load({title:r.title,type:r.type,paths:(r.pics||[r]).map(x=>'/tv'+x.src),pos:p})
 else show(r)
}
function add(){
 popup('<h2>Add source</h2><p>Personal · This browser</p><label>Local media <input type=file multiple id=files accept="video/*,audio/*,image/*"></label><p>or save a website shortcut</p><input placeholder="Source name" maxlength="50" id=siteName><p><input id=siteUrl type=url placeholder="https://example.com"></p><p id=err></p>'+B('store','Add source','primary'))
}
async function choose(){
 const res=await api({term:'list'})
 if(!res.ok)return
 const data=await res.json()
 popup('<h2>Profiles</h2><p>'+(data.profiles.length?'Choose who is watching.':'Create your first viewer profile to save watch history and progress.')+'</p><div class="people433">'+data.profiles.map(x=>B('user'+x.id,esc(x.name)+(x.locked?' · Private · PIN':' · Public'),x.locked?'locked433':'')).join('')+'</div><p>'+B('newProfile','＋ Create profile','primary')+'</p>'+B('area3','Watch history')+B('guest','Guest')+B('layout','Layout')+'<label><input type="checkbox" id="smart440" '+(get('smart440',true)?'checked':'')+'> Smart Preloading</label><p>On verified unmetered Wi-Fi, prepare one movie when you select it or pause on its card. External players control their own video buffers.</p>'+B('admin','Admin')+'<p id=err role=alert></p>')
}
dialog.addEventListener('change',e=>{
 if(e.target.id==='smart440'){save('smart440',e.target.checked);smartReset440()}
})
dialog.addEventListener('input',()=>{if(by('err'))by('err').textContent=''})
dialog.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&by('pass')){e.preventDefault();dialog.querySelector('.primary')?.click()}})
document.addEventListener('click',async event=>{
 const b=event.target.closest('[data-x]');if(!b)return
 const k=b.dataset.x,n=Number(k.match(/\d+$/)?.[0]||0)
 if(['togglePicks','nextPicks','backPicks'].includes(k)){
  const section=sections.find(s=>s.id===b.parentElement.dataset.row)
  if(k==='togglePicks'){
   section.on=!section.on;save(section.setting,section.on)
   section.hold=0;showRotation(section);wakeShelves()
  }else rotatePicks(section,k==='nextPicks'?1:-1)
  return
 }
 if(k==='profile')return choose()
 if(k==='admin'){location.href='/admin';return}
 if(k==='dismiss'){dialog.close();return}
 if(k==='layout'){
  const layouts={Explorer:'Sidebar and sources',Orbit:'Spotlight carousel',Cinema:'Compact poster shelves',Immersive:'Panoramic artwork'}
  popup('<h2>Interface</h2><div class="layoutChoices">'+Object.entries(layouts).map(([name,info])=>
   B('view'+name,'<span class="preview440 '+name+'" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>'+name+'</b><small>'+info+'</small>',document.body.dataset.view===name?'current440':'')
  ).join('')+'</div>')
  for(const choice of dialog.querySelectorAll('.layoutChoices button'))choice.setAttribute('aria-pressed',String(choice.classList.contains('current440')))
  return
 }
 if(k.startsWith('view')){save('layout',k.slice(4));dialog.close();draw();return}
 if(k==='newProfile'){
  popup('<h2>Create profile</h2><label>Profile name<input id=person433 maxlength=24 autocomplete=off></label><label>PIN (optional)<input id=pass type=password inputmode=numeric maxlength=8 autocomplete=new-password placeholder="6–8 digits"></label><p>Public profiles open with one tap. Add a PIN to make this profile private.</p><p id=err role=alert></p>'+B('create433','Create and switch','primary')+B('profile','Back'))
  by('person433').focus();return
 }
 if(b.classList.contains('locked433')){
  popup('<h2>'+esc(b.textContent.replace(/ · Private · PIN$/,''))+'</h2><label>Profile PIN<input id=pass type=password inputmode=numeric maxlength=8 autocomplete=off></label><p id=err role=alert></p>'+B(k,'Continue','primary')+B('profile','Back'))
  by('pass').focus();return
 }
 if(k==='guest'||k==='create433'||k.startsWith('user')){
 smartReset440()
 const pin=by('pass')?.value||'',name=by('person433')?.value.trim()
 if(k==='create433'&&!name){by('err').textContent='Enter a name.';return}
 if(k==='create433'&&pin&&!/^[0-9]{6,8}$/.test(pin)){by('err').textContent='Use 6 to 8 digits for the PIN.';return}
 if(dialog.dataset.busy)return
 dialog.dataset.busy='1'
 let x
 try{
  AfoMusic.close();await writes
  const request=k==='create433'?{term:'create',item:{name,pin}}:k==='guest'?{term:'exit'}:{term:'enter',item:{id:k.slice(4),pin}}
  const res=await api(request)
  if(!res.ok)throw Error()
  x=await res.json()
 }catch{if(by('err'))by('err').textContent='Could not reach the server. Please reconnect.';return}
 finally{delete dialog.dataset.busy}
 if(x.error&&k!=='guest'){by('err').textContent=x.error;if(by('pass')){by('pass').value='';by('pass').focus()}return}
 for(const section of sections){section.offset=0;section.hold=0}
 pos=0;revision433++;localFiles=[];lastSave='';viewer=x.id?x:{}
 if(x.history)save('history',Object.entries(x.history).filter(([id,v])=>(v.pos>0||v.duration>0)&&rows.some(r=>r.src===id)).sort((a,b)=>b[1].stamp-a[1].stamp).slice(0,60).map(([src,v])=>({src,title:rows.find(r=>r.src===src).title,pos:v.pos,percent:v.duration?(v.pos?Math.min(100,Math.round(v.pos/v.duration*100)):100):0})))
  if(by('pass'))by('pass').value=''
  b.blur();head.querySelector('[data-x=profile]').textContent=x.name||'Profiles';dialog.close();draw();return
 }
 if(k.startsWith('area')){if(dialog.open)dialog.close();area=['Home','Discover','My List','Watch History','Local library'][n];input.value='';nav.children[0].click();input.dispatchEvent(new Event('input'));draw();if(n===1)input.focus();return}
 if(k==='add')return add()
 if(k==='sources')return popup('<h2>My Sources</h2>'+B('layout','Layout')+B('archive','Internet Archive')+B('dex','MangaDex')+B('added','Discovered')+get('sources').map((r,i)=>'<p>'+B('site'+i,esc(r.name))+B('remove'+i,'Remove')+'</p>').join('')+'<p>'+B('add','＋ Add Source','primary')+'</p>'+localFiles.map((f,i)=>B('file'+i,esc(f.name))).join(''))
 if(k==='added'){
  if(dialog.open)dialog.close()
  area='Discover';input.value='';nav.children[0].click();input.dispatchEvent(new Event('input'))
  return window.afoAdded()
 }
 if(k==='archive'||k==='dex'){dialog.close();nav.children[k==='dex'?4:0].click();input.focus();input.dataset.only=k;input.placeholder=k==='dex'?'Search MangaDex':'Search Internet Archive';return}
 if(k==='store'){
 let f=[...by('files').files]
 if(f.length){localFiles.push(...f);AfoMusic.addDeviceFiles(f);tabs.querySelector('[data-x=sources]').click();return}
 try{
 let url=new URL(by('siteUrl').value),name=by('siteName').value.trim()
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!name)throw Error()
 save('sources',[...get('sources'),{name,url:url.href}]);dialog.close();draw()
 }catch{by('err').textContent='Enter a name and an HTTPS site address without credentials or parameters.'}return
 }
 if(k.startsWith('site'))return window.open(get('sources')[n].url,'_blank','noopener,noreferrer')
 if(k.startsWith('remove')){save('sources',get('sources').filter((_,i)=>i!==n));draw();tabs.querySelector('[data-x=sources]').click();return}
 if(k.startsWith('file')){
 const f=localFiles[n],url=URL.createObjectURL(f)
 if(!f.type.startsWith('image')&&!f.type.startsWith('audio')){
  if(dialog.open)dialog.close()
  window.afoVideo(f.name,url,()=>URL.revokeObjectURL(url));return
 }
 popup('<h2>'+esc(f.name)+'</h2>');let m=document.createElement(f.type.startsWith('image')?'img':f.type.startsWith('audio')?'audio':'video')
 m.src=url;m.controls=true;m.style.width='100%';dialog.append(m);dialog.onclose=()=>{m.remove();URL.revokeObjectURL(url)};return
 }
 if(k.startsWith('resume'))return openRow(rows.find(r=>r.src===get('history')[n].src))
 if(k==='prev'||k==='next'){const l=heroIds();pos=(pos+l.length+(k==='prev'?-1:1))%l.length;hero(l[pos]);sections.forEach(paintPicks);by('banner').querySelector('[data-x='+k+']').focus();return}
 if(k.startsWith('like')){const l=get('list');save('list',l.includes(n)?l.filter(i=>i!==n):[...l,n]);hero(n);return}
 if(k.startsWith('pick')||k.startsWith('play')){
 const r=rows.find(r=>!r.sample&&r.title.toLowerCase()===picks[n][0].toLowerCase()&&r.kind===picks[n][1])
 if(r)return openRow(r)
 if(picks[n][1]==='Movie')smartPost440(covers[n])
 lookup(n)
 }
})
if(tv)home.addEventListener('focusin',e=>{if(e.target.dataset.x?.startsWith('pick'))hero(+e.target.dataset.x.slice(4))})
nav.addEventListener('click',()=>{delete input.dataset.only;draw()})
window.exDraw=draw
if(!guest){draw();if(location.hash==='#add')add()}
else new MutationObserver(draw).observe(root,{attributes:true,attributeFilter:['hidden']})
})()

