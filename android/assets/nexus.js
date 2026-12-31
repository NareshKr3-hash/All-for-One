// Only results of live searches are added to the session list.
const nexusRows=[],sections={All:'All',Movie:'Movies',Series:'TV',Music:'Music',Anime:'Anime',Manga:'Manga'}
const examples={All:'Search all titles',Movie:'Search films or directors',Series:'Search shows or episodes',Anime:'Search Japanese animation',Music:'Search music or performers',Manga:'Search manga or artists'}
let priorMode='Home',category='All',liveSeq=0,liveReady=false,currentSearch=null
function modeOf(k){return k==='Manga'?'image':k==='Music'?'audio':'video'}
function nexusView(){
 const root=$('internet')
 AfoMusic.context('android-'+(window.profile320?.id()||profile||'guest'))
 $('phoneMusic440')?.remove()
 root.hidden=!liveReady||!['Home','Watch','Listen','Read'].includes(filter)
 if(root.hidden){discard250();return}
 if(filter==='Home'&&priorMode!=='Home'){category='All';resetLive()}
 priorMode=filter
 const allowed=Object.keys(sections).filter(k=>filter==='Home'||(k!=='All'&&modes[modeOf(k)]===filter))
 if(!allowed.includes(category)){category=allowed[0];resetLive()}
 const tabs=$('internetTabs')
 tabs.replaceChildren()
 for(const k of allowed){
  const tab=btn(tabs,sections[k],()=>{if(k!==category){const q=$('internetFind').value;category=k;resetLive();nexusView();$('internetFind').value=q}$('internetFind').focus()},k===category)
  tab.dataset.kind=k;tab.setAttribute('aria-pressed',String(category===k))
 }
 $('internetFind').placeholder=examples[category]
 if(category==='Music'&&!currentSearch){
  const node=make('section');node.id='phoneMusic440';node.className='music440'
  $('tips260').after(node)
  const banner=make('div');banner.className='station440';banner.innerHTML=AfoMusic.skyline('song440')+'<small>ALL FOR ONE　 /　 MUSIC</small><strong>On repeat</strong>'
  node.append(banner)
  const search=t=>{$('internetFind').value=t;searchAcross(t,'Music')}
  const display=enabled=>AfoMusic.mount(node,{canLink:()=>!device270(),songs:[...items,...centralRows280].filter(r=>r.src&&!r.demo&&!r.sample&&r.type==='audio'),
   albums:!enabled||device270()||online290()?[]:AfoMusic.collections.map(r=>({...r,cover:'https://archive.org/services/img/'+r.id})),search,
   choose:async r=>{
    if(device270()||online290())return
    const token=++resolving
    const notice=child(node,'p','Loading tracks…')
    try{
     const tracks=await api('album440',{id:r.id})
     if(!node.isConnected||device270()||online290()||token!==resolving)return
     if(!tracks.length)throw Error()
     notice.remove();node.querySelector('.songs440')?.remove()
     const chooser=child(node,'div','','songs440')
     child(chooser,'h3',r.title)
     for(const [i,x] of tracks.entries()){
      const row=child(chooser,'div','','music440 albumChoice440')
      const pick=btn(row,'▶ '+x.title,()=>AfoMusic.play(tracks,i))
      AfoMusic.directSource(row,pick,{...x,artist:x.artist||r.artist},'archive',()=>!device270())
     }
     chooser.scrollIntoView({block:'start'})
    }catch{notice.textContent='Tracks unavailable. Try another album.'}
   }})
  if(device270()||online290())display(false)
  else api('album440',{}).then(v=>{if(node.isConnected)display(v.enabled)}).catch(()=>{if(node.isConnected)display(false)})
 }
 if(!currentSearch){$('liveStatus').textContent='';loadPicks()}
}
function resetLive(){
 discard250();$('tips260').hidden=true;$('back260').hidden=true
 ++resolving;++liveSeq;currentSearch=null
 $('titleResults').hidden=true;$('spelling').hidden=true
 $('sourceReport').hidden=true;$('internetResults').replaceChildren();$('internetFind').value=''
}
function loadNexus(){liveReady=!!(local||profile);nexusView()
 $('checks400').hidden=true
 $('indexOnly').hidden=$('afoIndex').hidden=!local
 AutoPlay.toggle()
 if(local)loadIndex()
}
async function lookupLive(kind,term,scope,refresh){
 if(online290()&&scope==='index')return {rows:[],failed:[],checks:[]}
 const data=await api('nexus',{kind,term,scope,refresh})
 if(online290())return data
 for(const r of data.rows){
  if(r.feedMedia){r.src=r.source;r.external=true;r.type=modeOf(kind);continue}
  r.src='/nexus/'+r.key;r.type=modeOf(kind);r.desc=r.credit
  if(r.pages)r.pics=Array.from({length:r.pages},(_,i)=>({src:r.src+'/'+(i+1)}))
  const old=nexusRows.findIndex(x=>x.key===r.key)
  if(old!==-1)nexusRows.splice(old,1)
  nexusRows.push(r)
 }
 if(nexusRows.length>300)nexusRows.splice(0,nexusRows.length-300)
 return data
}
function nearbyPages(){
 if(!current||!current.pages||!current.key)return
 const entry=current
 const images=pages.querySelectorAll('img')
 for(const n of [index,index+1,index-1]){
  const img=images[n]
  if(!img||img.hasAttribute('src'))continue
  img.onerror=()=>{
   if(current!==entry)return
   img.removeAttribute('src')
   note.textContent='Page '+(n+1)+' unavailable. Wait and use Retry pages.'
  }
  img.src=entry.pics[n].src
 }
}
$('retryPages').onclick=()=>{note.textContent='';nearbyPages()}
let resolving=0
// Reuse one pending metadata request between results and play. Never prefetch media.
const editionsInFlight=new Map()
function editionInfo(item){
 if(!editionsInFlight.has(item.key)){
  const job=api('resolve',{key:item.key}).finally(()=>editionsInFlight.delete(item.key))
  editionsInFlight.set(item.key,job)
 }
 return editionsInFlight.get(item.key)
}
async function prepareEdition(item){
 const id=++resolving
 const status=filter==='Discover'?$('message'):$('liveStatus')
 status.textContent='Checking available editions…'
 try{
  const info=await editionInfo(item)
  if(id!==resolving||current)return
  Object.assign(item,info,{resolved:true})
  if(item.pages)item.pics=Array.from({length:item.pages},(_,i)=>({src:item.src+'/'+(i+1)}))
  status.textContent=item.provider+' · '+item.count+' edition(s) · '+item.quality
  openItem(item)
 }catch(e){if(id===resolving)status.textContent=e.message}
}
let guardState={enabled:true}
function paintGuard(state){
 guardState=state
 $('filterEnabled').checked=!!state.enabled
 $('filterEnabled').disabled=!state.manage||!state.count
 $('filterState').textContent=state.count?(state.enabled?'On':'Off')+' · '+state.count.toLocaleString()+' domain rules':'Domain rules unavailable'
}
async function readGuard(){
 try{paintGuard(await api('guard',{}))}
 catch(e){$('filterState').textContent='Filter status unavailable'}
}
$('filterEnabled').onchange=async e=>{
 try{paintGuard(await api('guard',{enabled:e.target.checked}))}
 catch(error){await readGuard()}
}
async function allowMedia(url){
 const u=new URL(url,location.href)
 if(u.origin===location.origin||u.protocol==='blob:')return true
 if(u.protocol!=='https:')return false
 const info=await api('guard',{host:u.hostname})
 return !info.blocked
}
readGuard()
const kindsAfo=['Movie','Series','Anime','Manga','Music']
const typeNames={Movie:'Movie',Series:'TV',Anime:'Anime',Manga:'Manga',Music:'Music',Artist:'Music · Artist',Podcast:'Music · Podcast'}
const searchKey=s=>normalized(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\s._,!:?'"’()\-\/]+/g,'')
const broadType=r=>['Podcast','Artist'].includes(r.kind)?'Music':r.kind||(r.type==='audio'?'Music':r.type==='image'?'Manga':'Movie')
const tagFor=r=>[typeNames[r.kind]||r.kind||typeNames[broadType(r)],r.channel,r.year].filter(Boolean).join(' · ')
const {typoCount,seeds:spellingSeeds,key:spellingKey}=AfoTitles
const learnedTitles=new Set()
function scoped440(k=category){
 const rows=[...centralRows280,...items,...list(),...history260()].filter(x=>k==='All'||broadType(x)===k)
 return AfoTitles.pool(k,rows.flatMap(x=>broadType(x)==='Music'?[x.title,x.artist,x.album,x.genre,x.language]:[x.title]))
}
function titles260(more=[]){
 let cached=[]
 try{cached=JSON.parse(localStorage.getItem('afo2.titles')||'[]').filter(x=>x.until>Date.now()).map(x=>x.title)}catch{}
 return [...new Set([...more,...centralRows280.map(x=>x.title),...items.map(x=>x.title),...list().map(x=>x.title),...learnedTitles,...cached,...spellingSeeds])].filter(t=>typeof t==='string'&&t.trim()&&t.length<=80)
}
function rank260(term,more=[],partial=false){
 return AfoTitles.rank(term,titles260(more),partial)
}
function suggestionFor(term,more=[]){
 return AfoTitles.suggest(term,[...more,...spellingSeeds])
}
function spellingNotice(host,term,proposal,run,used){
 host.replaceChildren();host.hidden=!proposal
 if(!proposal)return
 child(host,'span',used?'Showing results for '+proposal+'.':'Did you mean')
 btn(host,used?'Search “'+term+'” instead':proposal,()=>run(used?term:proposal,true))
}
function titleOrder(rows,term){
 const key=searchKey(term)
 const score=r=>{
  const t=searchKey(r.title)
  return (t===key?0:spellingKey(r.title)===spellingKey(term)?2:t.startsWith(key)?10:t.includes(key)?20:40)+(r.channel?0:1)
 }
 const seen=new Set(),first=[],rest=[],types=new Set()
 for(const r of rows.slice().sort((a,b)=>score(a)-score(b))){
  const id=[r.kind,searchKey(r.title),r.year].join('|')
  if(seen.has(id)||!r.title)continue
  seen.add(id)
  const kind=broadType(r)
  if(!types.has(kind)&&score(r)<40){types.add(kind);first.push(r)}
  else rest.push(r)
 }
 return first.concat(rest)
}
function sameEdition(row,r){
 const a=searchKey(row.title),b=searchKey(r.title)
 if(!a||broadType(row)!==broadType(r)||r.year&&row.year&&String(r.year)!==String(row.year))return false
 if(a===b)return true
 if(r.year&&a===b+String(r.year))return true
 return ['Series','Anime'].includes(r.kind)&&a.startsWith(b)&&/^s\d{1,3}e\d{1,4}$/.test(a.slice(b.length))
}
function editionAction(host,r){
 const label=r.type==='image'?'Read':r.type==='audio'?'Listen':'Play'
 btn(host,label+' · '+r.title,()=>openItem(r),true)
}
function cover250(host,title,year,id,art){
 const url=/^tt\d{6,12}$/.test(id)?'https://images.metahub.space/poster/small/'+id+'/img':art
 if(!url||host.dataset.cover===url)return
 let box=host.querySelector(':scope > .art250')
 if(!box){box=child(host,'span','','art250');host.prepend(box)}
 host.dataset.cover=url
 const fallback=()=>{box.textContent=year||'AFO';box.style.removeProperty('background')}
 fallback()
 const img=new Image()
 img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer'
 img.alt=title+(year?' ('+year+')':'')+' poster'
 img.onerror=()=>{if(box.contains(img))fallback()}
 media290(url).then(src=>{
  if(src&&host.dataset.cover===url){box.replaceChildren(img);img.src=src}
 }).catch(()=>{})
}
function renderDetails(box,r,session){
 const d=child(box,'details','','inside')
 const sum=child(d,'summary')
 cover250(sum,r.title,r.year,r.id,r.art)
 child(sum,'small',tagFor(r),'kindBadge')
 child(sum,'strong',r.title)
 const body=child(d,'div','','insideBody')
 const about=r.about&&r.about!=='null'?r.about:''
 if(about)child(body,'p',about)
 const available=child(body,'div','','availability')
 body.prepend(available)
 titlePlayback(d,sum,available,r,session)
 const tools=child(body,'div','','buttons')
 if(r.url){
  const saved=()=>list().some(x=>x.url===r.url)
  const saveBtn=btn(tools,saved()?'Remove from My list':'+ My list',()=>{
   const next=list().filter(x=>x.url!==r.url)
   if(!saved())next.unshift(r)
   if(next.length>24){child(tools,'p','My list holds 24 titles.');return}
   save('bookmarks',next);saveBtn.textContent=saved()?'Remove from My list':'+ My list'
  })
 }
 if(r.feed&&local&&profile)btn(tools,'Follow podcast',async()=>{
  try{await coreCall('add',{name:r.title.slice(0,110),url:r.feed,feed:true,auto:false});child(body,'p','Saved to Library → Sources.')}
  catch(e){child(body,'p',e.message)}
 })
 if(r.provider)child(body,'small','Data from '+r.provider,'sub')
 return d
}
function verb(row){
 return row.type==='image'?'Read':row.type==='audio'?'Listen':'Play'
}
async function playBest(rows,status,valid=()=>true){
 const seq=++resolving
 const active=()=>seq===resolving&&!current&&valid()
 for(const row of rows){
  if(!active())return
  status.textContent='Opening '+row.title+'…'
  try{
   if(row.key&&!row.resolved){
    const info=await editionInfo(row)
    if(!active())return
    Object.assign(row,info,{resolved:true})
    if(row.pages)row.pics=Array.from({length:row.pages},(_,i)=>({src:row.src+'/'+(i+1)}))
   }
   status.textContent=row.provider||'On this device'
   const backups=rows.filter(x=>x.key&&x.src!==row.src&&x.type===row.type&&x.kind===row.kind&&searchKey(x.title)===searchKey(row.title)&&String(x.year||'')===String(row.year||'')&&!x.nativeId)
   openItem(backups.length&&row.key?{...row,backups}:row)
   return
  }catch(e){if(!active())return}
 }
 if(active())status.textContent='Couldn’t open this title right now. Try again later.'
}
function titlePlayback(d,sum,available,r,session){
 const kind=broadType(r)
 const badge=child(sum,'span','','sourceBadge')
 let extra=[],checking=false,checked=false,problem=false
 const valid=()=>d.isConnected&&!!d.closest(filter==='Discover'?'#results':'#titleResults')
 function update(){
  available.replaceChildren()
  const seen=new Set()
  const matches=[...items,...(session?.direct||[]),...extra].filter(x=>{
   if(!sameEdition(x,r)||!x.src||seen.has(x.src))return false
   seen.add(x.src);return true
  })
  const pending=checking||session?.searchingProviders||(!checked&&session?.busy.has(kind))
  badge.classList.toggle('ready',!!matches.length)
  badge.textContent=matches.length?verb(matches[0])+' in AFO':pending?'Checking availability…':checked?'No file found':'Catalogue only'
  if(matches.length){
   const line=child(available,'p',matches[0].provider||'On this device','sub')
   btn(available,verb(matches[0])+' now',()=>playBest(matches,line,valid),true)
   if(matches.length>1){
    const options=child(available,'details')
    child(options,'summary','Other sources')
    for(const x of matches.slice(1,6))editionAction(options,x)
   }
   return
  }
  const releases=session?.releaseMatches?.filter(x=>x.element.isConnected&&x.kinds.includes(kind)&&(!x.year||!r.year||String(r.year)===x.year)&&searchKey(r.title)===searchKey(x.group?.title||session.query))||[]
  const release=releases.find(x=>x.group)||releases[0]
  if(release){
   if(release.group){
    const g=release.group
    if(!r.art&&g.id&&(r.year||releases.filter(x=>x.group).length===1))cover250(sum,r.title,g.year,g.id)
    if(!r.year&&releases.filter(x=>x.group).length>1){
     badge.textContent='Multiple editions'
     for(const x of releases.filter(x=>x.group))btn(available,'Play · '+x.year,()=>x.group.button.click(),true)
     return
    }
    badge.textContent='Available to play'
    btn(available,'Play',()=>g.button.click(),true)
    return
   }
   badge.textContent=release.embed?'Provider player':'Release found'
   badge.classList.add('ready')
   const select=release.element.querySelector('select')
   const label=release.element.classList.contains('dexHit')?'View chapters':release.embed?'View provider players':select?(kind==='Anime'||kind==='Series'?'Choose episode':'Choose file'):'View playback options'
   btn(available,label,()=>{
    release.element.scrollIntoView({block:'center'})
    const target=select||release.element.querySelector('button')
    if(target)target.focus({preventScroll:true})
   },true)
   return
  }
  const what=kind==='Movie'?'movie':kind==='Anime'||kind==='Series'?'episode':kind==='Manga'?'book':'recording'
  const failed=checked?problem:session?.failed.has(kind)
  child(available,'p',pending?'Checking your library and providers…':failed?'Some providers did not respond. No matching stream found yet.':'No direct '+what+' available.','sub')
  if(!pending)btn(available,checked?'Check again':'Check all providers',async()=>{
   checking=true;update()
   if(session?.auto&&searchKey(session.query)===searchKey(r.title))session.auto(true)
   try{
    const data=await lookupLive(kind,r.title,'all',true)
    extra=data.rows;problem=!!data.failed.length
   }catch(e){extra=[];problem=true}
   checking=false;checked=true
   if(!d.isConnected)return
   update()
  })
 }
 d.updateSources=update;update()
}
function device270(){return localStorage.getItem('afo270.device')==='yes'}
function loadPicks(){
 centralDraw280()
 if(device270()){
  $('deck260').replaceChildren();$('deck260').hidden=true
  $('quickPicks').textContent='Local search only · Open files to add media.'
  return
 }
 home260()
 const wrap=$('quickPicks')
 wrap.replaceChildren()
 if(currentSearch)return
 const picks=[
  ['Movie','Big Buck Bunny','Big Buck Bunny','satplus-big-buck-bunny'],
  ['Anime','Morevna · Episode 3','Morevna','morevna-ep3'],
  ['Manga','Hokusai manga','Hokusai','hokusaimangav4katsa']
 ]
 if(category==='All'){
  const extra=child(wrap,'div','','pickLine')
  btn(extra,'Discovered videos',async()=>{
   try{
    const rows=await api('additions',{})
    if(!extra.isConnected||device270())return
    extra.replaceChildren()
    if(!rows.length)extra.textContent='No additions yet. An admin can scan in Source Discovery.'
    for(const r of rows)btn(extra,'▶ '+r.provider+' · '+r.title,()=>openItem({...r,type:'video',resolved:true,external:true}))
   }catch{extra.textContent='Could not load discovered sources.'}
  })
 }
 const list=picks.filter(([kind])=>category==='All'||category===kind)
 if(!list.length||!['all','partners'].includes($('pool').value))return
 child(wrap,'small','Try a title')
 const line=child(wrap,'div','','pickLine')
 const msg=child(wrap,'p','','sub')
 msg.setAttribute('role','status')
 for(const [kind,title,term,id] of list)btn(line,(kind==='Manga'?'Read ':'▶ ')+title,async()=>{
  const token=++resolving
  const valid=()=>line.isConnected&&!$('internet').hidden&&!currentSearch
  msg.textContent='Finding '+title+'…'
  try{
   const data=await lookupLive(kind,term,'partners',false)
   if(!valid()||token!==resolving||current)return
   const pick=data.rows.find(r=>r.source==='https://archive.org/details/'+id)
   if(!pick)throw Error()
   await playBest([pick],msg,valid)
  }catch(e){if(valid()&&token===resolving)msg.textContent='This provider is unavailable. Try another title.'}
 })
}
function showDirect(session){
 const {area,status,direct,failed,busy}=session
 for(const row of direct){
  if(session.printed.has(row.src))continue
  session.printed.add(row.src)
  const tile=child(area,'article','','archiveTile')
  if(row.key)tile.dataset.key=row.key
  session.tiles.set(row,tile)
  const different=broadType(row)==='Movie'&&searchKey(row.title).startsWith(searchKey(session.query))&&/^(?:[2-9]|ii|iv|vi)/.test(searchKey(row.title).slice(searchKey(session.query).length))
  child(tile,'small',tagFor(row)+' · '+(row.provider||'On this device')+(row.indexed?' · Indexed':'')+(different?' · Related title':''))
  child(tile,'h3',row.title)
  child(tile,'p',(row.pages?row.pages+' pages':row.type==='image'?'Scanned pages':row.type==='audio'?'Audio':'Video')+progressLabel(row),'sub')
  const feedback=child(tile,'div','','sub')
  btn(tile,row.type==='image'?'Read online':row.type==='audio'?'Listen now':'Play now',()=>{
   const matches=direct.filter(x=>x!==row&&sameEdition(x,row))
   const view=filter
   return playBest([row,...matches],feedback,()=>tile.isConnected&&filter===view)
  },true)
  if(local&&row.key&&row.type!=='image'&&row.source?.startsWith('https://archive.org/details/')){
   const more=child(tile,'details')
   child(more,'summary','Playback options')
   archiveRelease(more,row)
  }
  if(row.attribution)child(tile,'p',row.attribution,'rights')
  if(row.credit&&row.credit.indexOf(row.provider)!==0)child(tile,'p',row.credit,'sub')
 }
 const query=searchKey(session.query)
 const exact=x=>searchKey(x.title).replace(/(?:19|20)\d\d$/,'')===query||searchKey(x.title)===query||(['Anime','Series'].includes(broadType(x))&&searchKey(x.title).startsWith(query)&&/^(?:s\d{1,3}e\d{1,4}|episode\d+)$/.test(searchKey(x.title).slice(query.length)))
 const grouped=session.exactTitle||direct.some(exact)
 session.related=0
 for(const [entry,card] of session.tiles){
  const key=searchKey(entry.title)
  const sequel=broadType(entry)==='Movie'&&key.startsWith(query)&&/^(?:[2-9]|ii|iv|vi)/.test(key.slice(query.length))
  const textMatch=['Music','Manga'].includes(broadType(entry))&&key.includes(query)
  const more=!exact(entry)&&!textMatch&&(grouped||sequel)
  if(more)session.related++
  const destination=more?session.others:area
  if(card.parentNode!==destination)destination.append(card)
 }
 session.fold.hidden=!session.related
 session.fold.firstChild.textContent='Other titles ('+session.related+')'
 const count=session.printed.size-session.related
 status.textContent=(count?count+' source result'+(count===1?'':'s'):session.releaseMatches?.some(x=>x.element.isConnected)?'Playback options below.':busy.size||session.searchingProviders?'Looking for files…':'No direct matches in AFO.')+
  (busy.size?' · Checking '+[...busy].map(k=>typeNames[k]).join(', '):'')+
  (failed.size?' · Some sources unavailable for '+[...failed].map(k=>typeNames[k]).join(', '):'')
 for(const el of session.catalog.querySelectorAll('.inside'))el.updateSources()
}
async function searchAcross(raw,kind,discover=false,literal=false,refresh=false){
 if(raw.trim())$('phoneMusic440')?.remove()
 const offline=device270()
 const scope=offline?'index':discover?'all':$('pool').value
 const term=raw.trim()
 if(!term)return
 const id=discover?++requestID:++liveSeq
 const valid=()=>id===(discover?requestID:liveSeq)
 ++resolving
 const input=$(discover?'query':'internetFind')
 input.value=term
 const spelling=$(discover?'discoverSpelling':'spelling')
 const originalKind=kind
 const spec=AfoTitles.parse(term,kind,literal,kind==='All'?(offline?titles260():[...spellingSeeds,...learnedTitles]):scoped440(kind))
 const query=spec.q,proposed=spec.display
 kind=spec.kind
 const rerun=(s,exact)=>searchAcross(s,originalKind,discover,exact)
 spellingNotice(spelling,term,proposed,rerun,true)
 const all=kind==='All',localOnly=kind==='Local'
 const kinds=all?kindsAfo:localOnly?[]:[kind]
 const catalog=$(discover?'results':'titleResults'),area=$(discover?'matches':'internetResults')
 const status=$(discover?'message':'liveStatus')
 catalog.replaceChildren();catalog.hidden=false;area.replaceChildren()
 const hits=centralRows280.filter(x=>searchKey(broadType(x)==='Music'?AfoTitles.musicText(x):x.title).includes(searchKey(query))).concat(localHits(query,false))
 const compact=searchKey(query)
 if(compact)for(const row of items){
  if(!hits.includes(row)&&searchKey(broadType(row)==='Music'?AfoTitles.musicText(row):row.title).includes(compact))hits.push(row)
 }
 const fold=child(area,'details','','otherTitles')
 fold.hidden=true
 child(fold,'summary','Other titles')
 const others=child(fold,'div')
 const session={spec,wantedYear:spec.year,fold,others,tiles:new Map(),related:0,query,catalog,area,status,printed:new Set(),busy:new Set(offline?[]:kinds),failed:new Set(),
  direct:hits.filter(x=>all||localOnly||broadType(x)===kind)}
 if(!discover){
  discard250();$('tips260').hidden=true;$('deck260').hidden=true;$('back260').hidden=false
  $('quickPicks').replaceChildren()
  currentSearch=session;$('centralPanel').open=false;centralDraw280()
  $('sourceChecks').replaceChildren();$('sourceReport').hidden=true
 }
 showDirect(session)
 if(offline||session.direct.some(x=>x.provider==='AFO Central'&&searchKey(x.title)===searchKey(query))){session.busy.clear();catalog.hidden=true;showDirect(session);return}
 if(localOnly)return
 if(local&&kind==='Music'&&scope==='all'&&$('autoopen').checked){
  AfoMusic.directory(area,query,()=>api('auto',{provider:'itunes',kind,term:query}),async(title,match,source)=>{
   if(source==='auto'||source==='local'){
    const hit=[...items,...centralRows280].find(r=>r.type==='audio'&&!r.demo&&!r.sample&&match(r))
    if(hit||source==='local')return hit
   }
   if(device270()||!$('autoopen').checked)return {off:true}
   const data=await api('auto',{provider:'audio',kind,term:title})
   if(data.off)return {off:true}
   const recording=publisherRows('audio',data.rows,title,kind).map(r=>({...r,src:r.url})).find(match)
   if(recording&&(centralPath290(recording.src)||await allowMedia(recording.src)))return recording
  },valid,false,{providers:online290()?['online']:['open'],canLink:()=>!device270()&&$('autoopen').checked})
 }
 session.auto=(force=false)=>AutoPlay.search(session,kind,scope,refresh||force,valid)
 session.auto()
 const note=child(catalog,'p','Looking up titles…','sub');if(scope==='index')catalog.hidden=true
 const group=child(catalog,'div','','matches121')
 const more=child(catalog,'details','','more121')
 const moreLabel=child(more,'summary','More titles')
 const extra=child(more,'div')
 more.hidden=true
 const found=[],cards=new Map(),issues=[]
 const catalogs=scope==='index'?[]:online290()?kinds.filter(k=>k==='Movie'||k==='Series').concat(kind==='Anime'?['Series']:[]):kind==='Movie'?['Movie','Anime']:kind==='Anime'?['Anime','Series']:kinds
 let pending=catalogs.length
 function results(){
  if(!valid())return
  const ranked=titleOrder(found.filter(r=>!spec.year||String(r.year||'').slice(0,4)===spec.year),query)
  const queryKey=searchKey(query)
  const rows=ranked.filter(r=>{
   if(!queryKey)return true
   const title=searchKey(r.title)
   if(title.includes(queryKey)||queryKey.includes(title))return true
   if(normalized(query).split(/\s+/).some(w=>w.length>2&&title.includes(searchKey(w))))return true
   return Math.abs(queryKey.length-title.length)<=3&&typoCount(queryKey,title)<=3
  })
  if(!rows.length&&pending===0&&!session.direct.length&&!spec.year&&!literal)rows.push(...ranked.slice(0,5))
  const playable=r=>session.direct.some(x=>sameEdition(x,r))
  rows.sort((a,b)=>Number(playable(b))-Number(playable(a)))
  if(!session.exactTitle&&rows.some(x=>searchKey(x.title)===queryKey)){
   session.exactTitle=true
   showDirect(session)
  }
  const top=all?6:5
  note.textContent=rows.length?rows.length+(rows.length===1?' catalogue match':' catalogue matches')+' · Tap a title for details':pending?'Looking up titles…':issues.length?'Some catalogues did not respond. Try again.':'No catalogue matches. Try fewer words or check the spelling.'
  more.hidden=rows.length<=top
  if(!more.hidden)moreLabel.textContent='Show '+(rows.length-top)+' more titles'
  rows.forEach((r,i)=>{
   if(!cards.has(r))cards.set(r,renderDetails(group,r,session))
   ;(i<top?group:extra).append(cards.get(r))
  })
  if(!pending&&!literal&&!proposed)spellingNotice(spelling,term,AfoTitles.suggest(term,[...ranked.map(x=>x.title),...scoped440(kind)]),rerun,false)
 }
 for(const type of catalogs){
  const key='catalog140:'+type+':'+normalized(query)
  api('titles',{kind:type,term:query}).then(rows=>{
   if(!valid())return
   for(const r of rows){
    if(!r.title||r.title.length>80)continue
    learnedTitles.add(r.title)
    if(learnedTitles.size>250)learnedTitles.delete(learnedTitles.values().next().value)
   }
   if(type==='Series')session.addMaze?.(rows)
   if(type==='Anime'&&['All','Anime'].includes(kind))session.addAnime?.(rows)
   found.push(...rows.filter(r=>all||broadType(r)===kind))
   try{if(!online290())sessionStorage.setItem(key,JSON.stringify(rows))}catch(e){}
  }).catch(()=>{
   issues.push(type)
   try{if(!online290())found.push(...JSON.parse(sessionStorage.getItem(key)||'[]').filter(r=>all||broadType(r)===kind))}catch(e){}
  }).finally(()=>{pending--;results()})
 }
 const queue=online290()?kinds.filter(k=>k!=='Music'):kinds.slice()
 if(online290())session.busy.delete('Music')
 async function load(){
  while(valid()&&queue.length){
   const type=queue.shift()
   try{
    const data=await lookupLive(type,query,scope,refresh)
    if(!valid())return
    if(!discover&&data.checks){
     for(const c of data.checks){
      const time=c.indexed?' · From index':c.ms>=0?' · '+(c.ms/1000).toFixed(1)+' s':''
      child($('sourceChecks'),'div',typeNames[type]+' · '+c.name+' · '+(c.unavailable?'Unavailable':c.count+' found')+time)
     }
     $('sourceReport').hidden=false
    }
    if(data.failed.length)session.failed.add(type)
    if(session.checkTorrent&&type!=='Manga'&&!session.torrentChecked){
     const a=data.rows.find(x=>x.key&&x.source?.startsWith('https://archive.org/details/')&&searchKey(x.title).replace(/(?:19|20)\d\d$/,'')===searchKey(query))
     if(a){session.torrentChecked=true;session.checkTorrent(a)}
    }
    if(!online290()&&local&&!all&&scope!=='index'&&!discover&&editionsInFlight.size===0){
     const first=data.rows.find(r=>r.key&&searchKey(r.title).includes(searchKey(query)))
     if(first)editionInfo(first).catch(()=>{})
    }
    for(const row of data.rows){
     if(all&&session.direct.some(r=>r.source&&r.source===row.source))continue
     if(all&&!searchKey(row.title).includes(searchKey(query))&&!normalized(query).split(/\s+/).every(w=>normalized(row.title).includes(w)))continue
     session.direct.push(row)
    }
   }catch(e){session.failed.add(type)}
   if(!valid())return
   session.busy.delete(type);showDirect(session)
   if(found.length&&!catalog.querySelector('.inside[open]'))results()
  }
 }
 await Promise.all([load(),load()])
 if(valid()){continueShelf();if(local)loadIndex()}
}
$('liveSearch').onsubmit=e=>{e.preventDefault();searchAcross($('internetFind').value,category)}
$('pool').onchange=()=>$('internetFind').value.trim()?searchAcross($('internetFind').value,category):loadPicks()
let indexSeq=0
async function loadIndex(data={}) {
 const seq=++indexSeq
 try{
  const result=await api('index',data)
  if(seq!==indexSeq)return
  drawFeeds(result.feeds||[])
  const enabled=result.providers.filter(p=>p.enabled).length
  $('indexStats').textContent=' · '+result.count+' editions · '+enabled+' on'
  const root=$('indexSources');root.replaceChildren()
  $('indexNote').textContent='Priority 1 appears first. Saved searches refresh after 10 minutes.'
  for(const p of result.providers){
   const row=child(root,'div','','indexLine'),label=child(row,'label')
   const toggle=child(label,'input');toggle.type='checkbox';toggle.checked=p.enabled
   toggle.setAttribute('aria-label',p.name)
   const name=child(label,'span',p.name)
   child(name,'span',p.count+' indexed · '+p.success+' OK · '+p.miss+' failed'+(p.ms>=0?' · '+(p.ms/1000).toFixed(1)+' s':''),'sub')
   const priority=child(row,'select');priority.setAttribute('aria-label',p.name+' priority')
   for(let n=1;n<=9;n++)priority.add(new Option('Rank '+n,String(n),false,p.priority===n))
   toggle.onchange=priority.onchange=async()=>{
    toggle.disabled=priority.disabled=true
    await loadIndex({op:'save',provider:p.name,enabled:toggle.checked,priority:Number(priority.value)})
    const query=$('internetFind').value
    resetLive();$('internetFind').value=query
    $('liveStatus').textContent='Provider settings changed. Search again to apply.'
   }
  }
 }catch(e){$('indexNote').textContent='Could not update the index. '+e.message}
}
$('afoIndex').ontoggle=()=>{if(local&&$('afoIndex').open)loadIndex()}
$('refreshIndex').onclick=()=>{
 const q=$('internetFind').value.trim()
 if(!q){$('indexNote').textContent='Enter a title to refresh.';$('internetFind').focus();return}
 if($('pool').value==='index')$('pool').value='all'
 searchAcross(q,category,false,false,true)
}
$('clearIndex').onclick=async()=>{
 if(!confirm('Clear built-in listings and statistics? Added feeds, files and watch history will stay.'))return
 resetLive();await loadIndex({op:'clear'})
 $('liveStatus').textContent='Built-in listings cleared.'
}
function drawFeeds(feeds){
 const list=$('feedList');list.replaceChildren()
 for(const f of feeds){
  const item=child(list,'article')
  child(item,'strong',f.name)
  child(item,'div',typeNames[f.kind]+' · '+f.count+' entries · '+new Date(f.time).toLocaleDateString(),'sub')
  btn(item,'Update',()=>editFeed({op:'update',id:f.id}))
  btn(item,'Remove',()=>{if(confirm('Remove '+f.name+' and its indexed entries?'))return editFeed({op:'remove',id:f.id})})
 }
}
async function editFeed(data){
 $('feedStatus').textContent='Updating feed index…'
 try{
  await api('feeds',data)
  if(data.op==='add')$('feedForm').reset()
  await loadIndex()
  const q=$('internetFind').value
  resetLive();$('internetFind').value=q
  $('liveStatus').textContent='Choose All providers or Index only to search your feeds.'
  $('feedStatus').textContent=data.op==='remove'?'Feed removed.':'Feed indexed.'
 }catch(e){$('feedStatus').textContent=e.message}
}
$('feedForm').onsubmit=async e=>{
 e.preventDefault()
 const button=$('feedForm').querySelector('button');button.disabled=true
 try{await editFeed({op:'add',name:$('feedName').value,url:$('feedAddress').value,kind:$('feedKind').value})}
 finally{button.disabled=false}
}
// Keep credentials and token-bearing release URLs out of history and persistent storage.
let releaseRows=[],releaseSequence=0
function drawReleases(){
 const list=$('releaseHits'),filterText=searchKey($('releaseFilter').value)
 list.replaceChildren()
 $('releaseTools').hidden=!releaseRows.length
 for(const r of releaseRows){
  if(!searchKey(r.title).includes(filterText))continue
  const card=child(list,'article','','archiveTile')
  const meta=[r.type]
  if(r.bytes!=null)meta.push((r.bytes/1048576).toFixed(1)+' MiB')
  if(r.seeders!=null)meta.push(r.seeders+' seeds')
  if(r.category)meta.push('Category '+r.category)
  child(card,'small',meta.join(' · '))
  child(card,'h3',r.title)
  if(r.type!=='Magnet')child(card,'p',new URL(r.url).hostname,'sub')
  const a=child(card,'a',r.type==='Magnet'?'Send to torrent client':'Get '+r.type+' file')
  a.href=r.url;a.rel='noopener noreferrer';a.target='_blank'
  nativeChoice(card,r)
  btn(card,'Copy link',async()=>{
   try{await navigator.clipboard.writeText(r.url);$('releaseStatus').textContent='Link copied.'}
   catch(e){$('releaseStatus').textContent='Press and hold the link to copy it.'}
  })
 }
 $('releaseStatus').textContent=list.childElementCount+' of '+releaseRows.length+' releases · session only'
}
function resetReleases(){
 ++releaseSequence;releaseRows=[];$('releaseFilter').value='';$('releaseKey').value=''
 drawReleases();$('releaseStatus').textContent=''
}
async function releaseQuery(args){
 const seq=++releaseSequence
 releaseRows=[];$('releaseFilter').value='';drawReleases()
 $('releaseStatus').textContent='Checking indexer…'
 try{
  const data=await api('releases',args)
  if(seq!==releaseSequence)return
  releaseRows=data.rows.sort((a,b)=>(b.seeders||0)-(a.seeders||0))
  drawReleases()
  if(!releaseRows.length)$('releaseStatus').textContent='No matching releases with supported links.'
 }catch(e){if(seq===releaseSequence)$('releaseStatus').textContent=e.message}
}
$('releaseForm').onsubmit=e=>{
 e.preventDefault()
 const apiKey=$('releaseKey').value.trim();$('releaseKey').value=''
 releaseQuery({protocol:$('protocol').value,term:$('releaseTerm').value.trim(),url:$('endpoint').value.trim(),apiKey})
}
$('releaseXML').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value='';resetReleases()
 if(f.size>100000){$('releaseStatus').textContent='Choose a file under 100 KB.';return}
 const id=releaseSequence
 try{const xml=await f.text();if(id===releaseSequence)releaseQuery({protocol:$('protocol').value,xml})}
 catch(err){$('releaseStatus').textContent='Could not read file.'}
}
$('protocol').onchange=()=>{resetReleases();$('endpoint').value=''}
$('endpoint').oninput=()=>{$('releaseKey').value=''}
$('releaseFilter').oninput=drawReleases
$('forgetReleases').onclick=resetReleases
$('releasePanel').ontoggle=()=>{if($('releasePanel').open&&!$('releaseTerm').value)$('releaseTerm').value=$('internetFind').value}
function archiveRelease(tile,row){
 const note=child(tile,'div','','sub')
 btn(tile,'Buffer start',async()=>{
  note.textContent='Buffering up to 1 MiB on the phone…'
  try{
   const r=await api('prepare',{key:row.key})
   note.textContent=r.deferred?'Extra buffering paused. You can still press Play.':'Ready · '+Math.ceil(r.bytes/1024)+' KiB in rolling cache. Play soon.'
  }catch(e){note.textContent=e.message}
 })
 const foot=child(tile,'div')
 const action=btn(foot,'Check torrent',async()=>{
  foot.replaceChildren();foot.textContent='Checking archive…'
  try{
   const data=await api('releases',{protocol:'archive',key:row.key})
   foot.replaceChildren()
   if(!data.rows.length){foot.textContent='No public torrent listed.';return}
   nativeChoice(foot,data.rows[0])
   const a=child(foot,'a','Get .torrent · external client')
   a.href=data.rows[0].url;a.rel='noopener noreferrer';a.target='_blank'
  }catch(e){foot.textContent='Torrent check unavailable.'}
 })
}
function changeNativeMode(){
 const news=$('nativeMode').value==='NZB'
 $('nativeNews').hidden=!news;$('peerWarning').hidden=news
 $('nativeHost').required=news
 if(!news)$('nativePassword').value=''
}
$('nativeMode').onchange=changeNativeMode
function nativeChoice(parent,row){
 btn(parent,'Play in AFO',()=>{
  if(filter==='Discover')select(document.querySelector('nav button'))
  $('advanced').open=$('afoIndex').open=$('releasePanel').open=$('nativePanel').open=true
  $('nativeLink').value=row.url
  $('nativeMode').value=row.type==='NZB'?'NZB':'Torrent'
  changeNativeMode()
  $('nativeStatus').textContent='Review the source and choose Start playback.'
  $('nativePanel').scrollIntoView({block:'center'})
 })
}
$('nativeForm').onsubmit=async e=>{
 e.preventDefault()
 const mode=$('nativeMode').value,news=mode==='NZB',start=$('nativeForm').querySelector('button')
 if(!news&&!confirm('Join this torrent? Peers can see your IP, and AFO may upload pieces until you close the player.'))return
 const d={mode,url:$('nativeLink').value.trim()}
 if(news)Object.assign(d,{host:$('nativeHost').value.trim(),user:$('nativeUser').value,password:$('nativePassword').value})
 $('nativePassword').value='';start.disabled=true
 $('nativeStatus').textContent=news?'Checking the first article…':'Looking for playable media and peers…'
 try{
  const item=await api('native',d)
  $('nativeLink').value=''
  if(current){await api('native',{stop:item.nativeId});return}
  $('nativeStatus').textContent='Session opened. Close the player to end it.'
  openItem(item)
 }catch(err){$('nativeStatus').textContent=err.message}
 finally{start.disabled=false}
}
window.addEventListener('pagehide',()=>{
 if(current?.nativeId)fetch('/native',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stop:current.nativeId}),keepalive:true}).catch(()=>{})
})
// Independent provider lanes. Only the current search may update its own list.
const PEER300={"peer": "sepiasearch.org", "blender": "video.blender.org", "peerTV": "peertube.tv", "miolo": "videos.miolo.org", "liberta": "video.liberta.vip", "frama": "framatube.org", "tilvids": "tilvids.com", "uno": "peertube.uno", "cemea": "videos.cemea.org", "tedomum": "video.tedomum.net", "spectra": "spectra.video", "domaine": "videos.domainepublic.net", "ploud": "video.ploud.fr", "tchncs": "tube.tchncs.de", "belgium": "peertube.be", "infosec": "video.infosec.exchange", "hardlimit": "video.hardlimit.com", "kockatoo": "tube.kockatoo.org"}
function publisherRows(key,rows,query,kind){
 const result=[]
 const q=searchKey(query)
 for(const x of rows){
  if(x.nsfw||x.mature||x.explicit)continue
  const title=String(x.name||x.title||'').slice(0,180)
  const clean=title.replace(/^(?:Fondation Blender|Blender Foundation|Blender Studio)\s*[-:–—]\s*/i,'')
  const t=searchKey(clean).replace(/[|·–—]/g,'')
  if(!q||!(key==='audio'?searchKey(AfoTitles.musicText(x)):t).includes(q))continue
  if(key==='audio'||key==='prints'){
   if(online290()&&['cc0','pdm'].includes(x.license)&&centralPath290(x.src)){
    result.push({title,artist:x.creator,album:x.album,url:x.src,credit:[x.creator,x.license.toUpperCase(),'via Central'].filter(Boolean).join(' · '),type:key==='audio'?'Recording':'Single print'});continue
   }
   if(!['cc0','pdm'].includes(x.license)||key==='prints'&&!t.includes('manga'))continue
   let u
   try{u=new URL(x.url)}catch{continue}
   if(u.protocol!=='https:'||u.port||u.username||u.password||!/(^|\.)(wikimedia\.org|rawpixel\.com|metmuseum\.org|jamendo\.com|freesound\.org|musopen\.org|archive\.org|europeana\.eu)$/i.test(u.hostname))continue
   result.push({title,artist:x.creator,album:x.album,url:u.href,credit:[x.creator,x.license.toUpperCase(),u.hostname].filter(Boolean).join(' · '),type:key==='audio'?'Recording':'Single print'})
   continue
  }
  if(!t.startsWith(q)||!(x.duration>=300)||/\b(?:reaction|review|trailer|recap|analysis|gameplay|teaser|reaccion|podcast|versus|odyssey|burning blood|interview|explained|critica|débat|crítica)\b/i.test(title))continue
  const suffix=t.slice(q.length)
  const episode=/^(?:s\d+e|ep(?:isode)?|capitulo|e|season)?\d{1,4}(?:x\d+)?/.test(suffix)&&!/^((19|20)\d\d|1080p|720p)/.test(suffix)
  if(kind==='Movie'&&episode||!episode&&suffix&&!/^(?:19\d\d|20\d\d|full|movie|hd|part|english|sub|dub|(?:24|25|30|50|60)fps|4k|1080p|720p)/.test(suffix))continue
  let url,credit
  if(['peer','peerTV','frama','tilvids','uno','cemea','tedomum','spectra','domaine','ploud','tchncs','belgium','liberta','miolo','hardlimit','kockatoo','infosec','blender'].includes(key)){
   if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(x.account?.host||'')||/\.(local|internal|localhost|lan|home|test)$/i.test(x.account.host)||!/^\/videos\/embed\/[a-z0-9-]+$/i.test(x.embedPath))continue
   url='https://'+x.account.host+x.embedPath+'?p2p=0'
   credit=x.account.host
  }else{
   if(!x.allow_embed||!/^x[a-z0-9]+$/i.test(x.id))continue
   url='https://geo.dailymotion.com/player.html?video='+x.id
   credit=x['owner.screenname']
  }
  result.push({peerKey:online290()&&x.embedPath?Object.keys(PEER300).find(k=>PEER300[k]===x.account.host):null,peerId:x.embedPath?.split('/').pop(),url,title,credit:[credit,x.language?.label||typeof x.language==='string'&&x.language,Math.floor(x.duration/60)+' min'].filter(Boolean).join(' · '),type:episode?'Episode listing':'Video',episode})
 }
 return result.sort((a,b)=>Number(!!b.episode)-Number(!!a.episode)).slice(0,5)
}
function publisherPlayer(row,name){
 const modal=child(document.body,'dialog','','publisherPlayer')
 let timer
 let picture
 const stop=()=>{picture?.dispose();clearTimeout(timer);modal.replaceChildren();modal.remove()}
 modal.onclose=stop
 btn(modal,'Close player',()=>modal.close())
 cast300(modal)
 tv310.extra(modal,row)
 child(modal,'h3',row.title)
 child(modal,'p',name+' · '+row.credit,'sub')
 const frame=row.type==='Video'||row.episode
 const host=frame?child(modal,'div','','localPicture'):modal
 const media=child(host,frame?'iframe':row.type==='Recording'?'audio':'img')
 if(frame){
  media.title=row.title
  media.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
  media.allow='fullscreen; picture-in-picture'
  media.allowFullscreen=true
  media.referrerPolicy='no-referrer'
 }else if(row.type==='Recording'){
  media.controls=true;media.autoplay=true
  if(centralPath290(row.url)){
   media.onloadedmetadata=()=>{const at=window.profile320?.get(row.url);if(at>0&&at<media.duration)media.currentTime=at}
   media.ontimeupdate=()=>{if(modal.open)window.profile320?.record(row.url,media.ended?0:media.currentTime)}
   modal.addEventListener('close',()=>{media.pause();window.profile320?.flush()})
  }
 }
 else media.alt=row.title
 const msg=child(modal,'p',frame?'Use the provider’s play control. If unavailable, close and try another source.':'','sub')
 media.onerror=()=>msg.textContent='Unavailable from this provider. Close and try another source.'
 modal.showModal()
 if(frame){
  timer=setTimeout(()=>{msg.textContent='Still blank? This host may be unavailable. Close and try another option.'},17000)
  media.onload=()=>clearTimeout(timer)
 }
 if(frame)picture=picturePanel(host)
 if(!frame||!row.peerKey){media.src=row.url;return}
 clearTimeout(timer)
 msg.textContent='Checking direct playback through Central…'
 const embed=()=>{
  if(!modal.open)return
  picture?.dispose()
  host.replaceChildren(media)
  picture=picturePanel(host)
  msg.textContent='Direct file unavailable. Opening the external player on this device.'
  media.src=row.url
 }
 api('central',{op:'online',action:'peerFile',provider:row.peerKey,term:row.peerId}).then(data=>{
  if(!modal.open)return
  const links=(data.files||[]).filter(centralPath290)
  if(!links.length){embed();return}
  picture?.dispose()
  const v=document.createElement('video')
  v.controls=true;v.autoplay=true;v.playsInline=true;v.style.width='100%'
  host.replaceChildren(v);picture=picturePanel(host)
  let pos=0
  v.ontimeupdate=()=>{if(v.currentTime>0)pos=v.currentTime}
  v.onloadedmetadata=()=>{if(pos&&pos<v.duration)v.currentTime=pos}
  function next(){
   if(!modal.open)return
   clearTimeout(timer)
   if(!links.length){v.onerror=null;v.pause();embed();return}
   msg.textContent='Direct video · Central'
   v.src=links.shift()
   timer=setTimeout(()=>{if(!v.paused&&v.readyState<3)next()},12000)
  }
  v.onplaying=()=>clearTimeout(timer)
  v.onerror=next;next()
 }).catch(embed)
}
function titleServers(list,session,query,kind,active){
 const groups=new Map(),classified=new Map(),waiting260=[]
 let awaiting260=kind==='Anime'
 function release260(){
  if(!awaiting260||!active())return
  awaiting260=false
  for(const r of waiting260.splice(0))video(r)
 }
 if(awaiting260)setTimeout(release260,1700)
 session.classify260=rows=>{
  for(const r of rows){
   const key=[true,String(r.year||'').slice(0,4),norm(r.title)].join('/')
   classified.set(key,r.kind)
    if(r.imdb)classified.set(r.imdb,r.kind)
   const g=groups.get(key)
   if(!g||g.ani)continue
   if(kind==='Anime'&&r.kind==='Series'||kind==='Series'&&r.kind==='Anime'){
    if(pending250?.group===g)discard250()
    g.el.remove();groups.delete(key)
   }
  }
  release260()
 }
 const norm=t=>searchKey(t).replace(/[^\p{L}\p{N}]/gu,'')
 function video(r){
  const year=String(r.year||'').slice(0,4)
  if(session.wantedYear&&session.wantedYear!==year)return false
  const q=norm(query),name=norm(r.title)
  const matchScore=AfoTitles.score(session.spec,r.title,year)
  if(!/^\d{4}$/.test(year)||matchScore===99||matchScore>0&&(!r.id||groups.size>=6))return false
  if(kind==='Movie'&&r.tv||['Series','Anime'].includes(kind)&&!r.tv)return false
  if(!r.ani&&!/^tt\d{6,12}$/.test(r.id||'')&&!/^\/play\/\d+\?dp=/.test(r.play||''))return false
  const key=[r.tv,year,norm(r.title)].join('/')
  const type=r.ani?'Anime':classified.get(r.id)||classified.get(key)
  if(kind==='Anime'&&type==='Series'||kind==='Series'&&type==='Anime')return false
  if(awaiting260&&!type&&!groups.get(key)?.ani){waiting260.push(r);return false}
  let group=groups.get(key)
  if(!group){
   const el=child(list,'article','','autoHit serverHit')
   el.dataset.rank=matchScore
   const after=[...list.querySelectorAll('.serverHit')].find(x=>Number(x.dataset.rank)>matchScore)
   list.insertBefore(el,after||list.querySelector('.autoHit:not(.serverHit)'))
   if(!r.id&&!r.art)child(el,'span',year,'art250')
   child(el,'small',(r.tv?(type==='Anime'?'Anime':'TV series'):'Movie')+' · '+year)
   child(el,'strong',r.title)
   const choices=child(el,'div','','episodeInputs')
   function number(name,max){
    const label=child(choices,'label',name)
    const n=child(label,'input')
    n.type='number';n.min='1';n.max=max;n.value='1';n.required=true
    return n
   }
   const season=r.tv&&number('Season',200),episode=r.tv&&number('Episode',9999)
   const info=child(el,'span','','sub')
   group={title:r.title,tv:r.tv,year,info,el,kind}
   group.plan=()=>plan250(group,r.tv?Number(season.value):1,r.tv?Number(episode.value):1,active)
   if(r.tv)choices.addEventListener('input',()=>{
    if(group.eligible&&season.validity.valid&&episode.validity.valid)group.plan()
    else discard250()
   })
   group.button=btn(el,'Play',()=>{
    if(r.tv&&(!season.reportValidity()||!episode.reportValidity()))return
    player190(group,r.tv?Number(season.value):1,r.tv?Number(episode.value):1)
   },true)
   groups.set(key,group)
   session.releaseMatches.push({element:el,kinds:r.tv?['Series','Anime']:['Movie'],year,group,embed:true})
  }
  if(r.id){
   if(group.id&&group.id!==r.id)return false
   group.id=r.id
  }
  if(r.art)group.art=r.art
  cover250(group.el,group.title,year,group.id,group.art)
  if(type==='Anime'){group.kind='Anime';group.el.querySelector('small').textContent='Anime · '+year}
  if(r.play)group.mirror=r.play
  if(r.ani){group.ani=r.ani;group.total=r.total}
  if(!online290()&&!r.until&&(group.id||group.ani))providers190.cacheTitle(group)
  group.refreshServers?.()
  if(group.id&&[norm(r.title),norm(r.title)+year].includes(norm(query))&&!list.contains(document.activeElement))list.prepend(group.el)
  const names=[group.id&&'CineSrc',...(group.id?extras220(group):[]), $('autorift').checked&&(group.ani||group.id)&&'VidRift',group.id&&$('automoon').checked&&'MoonFlix',group.mirror&&'NetMirror'].filter(Boolean)
  if(group.id&&!group.warmed&&(kind!=='Anime'||group.ani||type==='Anime')){
   group.warmed=true
   const prepare=()=>providers190.resolve(group).catch(()=>{})
   if(!session.spec.display&&!session.prepared240&&[norm(r.title),norm(r.title)+year].includes(norm(query))&&!navigator.connection?.saveData){
    session.prepared240=true
    prepare()
    if(!online290())connect240(group)
    group.eligible=true;group.plan()
   }
   group.button.addEventListener('pointerdown',prepare,{once:true})
   group.button.addEventListener('focus',prepare,{once:true})
  }
  if(pending250?.group!==group||!pending250.frame)group.info.textContent=names.length>1?'Auto · '+names.length+' sources':'1 source'
  group.button.setAttribute('aria-label','Play '+group.title+' ('+year+')')
  return true
 }
 function manga(r){
  if(!norm(r.title).includes(norm(query))||!/^[a-f0-9-]{36}$/.test(r.id))return false
  const el=child(list,'article','','autoHit dexHit')
  child(el,'small','MangaDex · English')
  child(el,'strong',r.title)
  const select=child(el,'select');select.hidden=true;select.setAttribute('aria-label','Chapter')
  const msg=child(el,'div','','sub')
  let offset=0
  async function loadChapters(){
   msg.textContent='Checking chapters…'
   const data=await api('auto',{provider:'dexFeed',kind:'Manga',term:r.id,offset})
   if(!active())return
   const start=select.options.length
   for(const x of data.rows)select.add(new Option('Chapter '+x.chapter+' · '+x.pages+' pages',x.id))
   offset+=100
   more.hidden=!data.more
   if(!select.options.length){msg.textContent='No readable chapters in these listings.';return}
   if(start<select.options.length)select.selectedIndex=start
   select.hidden=false;go.textContent='Read chapter'
   msg.textContent=select.options.length+' chapter choices'
  }
  const go=btn(el,'Find chapters',async()=>{
   try{
    if(!select.options.length){await loadChapters();return}
    msg.textContent='Opening chapter…'
    const id=select.value
    const data=await api('auto',{provider:'dexPages',kind:'Manga',term:id})
    if(online290()){
     if(!data.pics?.length||!data.pics.every(x=>centralPath290(x.src)))throw Error()
     if(!active()||current||select.value!==id)return
     msg.textContent=''
     openItem({title:r.title+' · '+select.selectedOptions[0].text,src:'mangadex:'+id,key:'dex-'+id,resolved:true,external:true,type:'image',pics:data.pics,pages:data.pics.length})
     return
    }
    if(!/^https:\/\/[a-z0-9.-]+\.mangadex\.(network|org)$/i.test(data.baseUrl)||!await allowMedia(data.baseUrl))throw Error()
    const {hash,dataSaver}=data.chapter
    if(!/^[a-f0-9]+$/i.test(hash)||!dataSaver.length||dataSaver.length>200)throw Error()
    const pics=dataSaver.map(file=>({src:data.baseUrl+'/data-saver/'+hash+'/'+encodeURIComponent(file)}))
    if(!active()||current||select.value!==id)return
    msg.textContent=''
    openItem({title:r.title+' · '+select.selectedOptions[0].text,src:'mangadex:'+id,key:'dex-'+id,resolved:true,external:true,type:'image',pics,pages:pics.length})
   }catch{msg.textContent='Chapter unavailable. Try another listing.'}
  },true)
  const more=btn(el,'Load more chapters',async()=>{
   try{await loadChapters()}catch{msg.textContent='Could not load more chapters. Try again.'}
  })
  more.hidden=true
  if(norm(r.title)===norm(query))session.releaseMatches.push({element:el,kinds:['Manga'],embed:true})
  return true
 }
 session.addAnime=rows=>{
  if(!$('autorift').checked||!$('autoservers').checked)return
  for(const r of rows){
   const ani=/^https:\/\/anilist\.co\/anime\/(\d+)/.exec(r.url||'')?.[1]
   if(ani&&r.kind==='Anime')video({...r,ani,tv:true,total:r.episodes})
  }
 }
 return (key,rows)=>rows.filter(key==='dex'?manga:video).length
}
const AutoPlay=(()=>{
 const accounts=new Map(),cache=new Map()
 let login=null
 function toggle(){
  for(const el of [$('autoSettings'),$('providerForm')])el.hidden=!local
  $('protected401').hidden=!local||!shield220
  const locked=$('sandbox410')
  locked.checked=localStorage.getItem('afo410.sandbox')==='on'
  locked.onchange=()=>{
   localStorage.setItem('afo410.sandbox',locked.checked?'on':'off')
   discard250();cache.clear();toggle()
   if(currentSearch)resetLive()
   $('liveStatus').textContent='Playback options updated. Search again to refresh sources.'
  }
  for(const k of ['cinezo','core','bolt','vidup','news','torrent','players','daily','open','servers','dex','moon','weeb','rift','extra','alternate','link','rock','prepare']){
   const el=$('auto'+k)
   el.checked=(localStorage.getItem('auto170.'+k)??(['rift','prepare','link','cinezo','core','bolt','vidup'].includes(k)?(shield220?'on':'off'):['daily','moon'].includes(k)?'off':'on'))==='on'
   if(['rift','rock','alternate','link','bolt','vidup'].includes(k)){
    el.disabled=!shield220||locked.checked
    if(el.disabled)el.checked=false
   }
   el.onchange=()=>{discard250();localStorage.setItem('auto170.'+k,el.checked?'on':'off');cache.clear();document.querySelectorAll('.autoMatches').forEach(e=>e.remove())}
  }
 }
 function setup(){
  $('providerForm').onsubmit=e=>{
   e.preventDefault()
   const p=$('savedProtocol').value
   const url=new URL($('savedEndpoint').value)
   if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port){$('savedNote').textContent='Use a public HTTPS endpoint without parameters.';return}
   accounts.set(p,{protocol:p,url:url.href,apiKey:$('savedKey').value})
   $('providerForm').reset();cache.clear()
   $('savedNote').textContent=Array.from(accounts.keys()).join(' and ')+' enabled for this tab.'
  }
  $('forget170').onclick=()=>{
   accounts.clear();cache.clear();login=null;$('providerForm').reset()
   $('savedNote').textContent='Session settings cleared.'
   document.querySelectorAll('.autoMatches').forEach(el=>el.remove())
  }
 }
 async function launch(row,line,active){
  if(!active()||current)return
  const news=row.type==='NZB'
  if(news&&!login){
   line.replaceChildren()
   child(line,'p','Sign in to your news service to play NZB files. Your login stays in this tab.','sub')
   const f=child(line,'form','','newsLogin')
   const field=(label,type)=>{const x=child(f,'input');x.type=type;x.autocomplete='off';x.placeholder=label;x.setAttribute('aria-label',label);return x}
   const h=field('News server hostname','text'),u=field('Username','text'),p=field('Password','password')
   h.required=true
   child(f,'button','Connect and play','primary').type='submit'
   f.onsubmit=e=>{
    e.preventDefault()
    login={host:h.value.trim(),user:u.value,password:p.value};p.value=''
    launch(row,line,active)
   }
   return
  }
  if(!news&&!confirm('Start this torrent? Peers can see your IP address. AFO may share pieces and use temporary storage until you close the player.'))return
  const seq=++resolving
  line.textContent=news?'Checking articles…':'Connecting to peers…'
  try{
   const item=await api('native',{mode:news?'NZB':'Torrent',url:row.url,selection:row.selection||'',...(news?login:{})})
   if(!active()||current||seq!==resolving){await api('native',{stop:item.nativeId});return}
   line.textContent=''
   openItem(item)
  }catch(e){if(news)login=null;line.textContent=news?'Could not read the articles. Check your news login or try another source.':'Could not open this torrent. Try another source.'}
 }
 function search(session,kind,scope,refresh,valid){
  const {area,query}=session
  if(device270()||!local||scope!=='all'||kind==='Local'||searchKey(query).length<2)return
  discard250()
  area.querySelector('.autoMatches')?.remove()
  session.prepared240=false
  session.releaseMatches=[]
  const lanes=[]
  if($('autoservers').checked&&['Movie','All','Anime','Series'].includes(kind)){
   if(['Movie','All'].includes(kind))lanes.push(['films','Cinemeta movies'])
   if(kind!=='Movie')lanes.push(['shows','Cinemeta series'])
   lanes.push(['mirror','NetMirror'])
  }
  if($('autoweeb').checked&&['Manga','All'].includes(kind))lanes.push(['weeb','Weeb Central'])
  if($('autodex').checked&&['Manga','All'].includes(kind))lanes.push(['dex','MangaDex'])
  if($('autoplayers').checked&&['All','Movie','Anime','Series'].includes(kind))lanes.push(['peer','PeerTube'])
  if($('autoextra').checked&&['Movie','All'].includes(kind))lanes.push(['blender','Blender Studio'],['peerTV','PeerTube.tv'],['frama','Framatube'],['tilvids','TILvids'],['uno','PeerTube.uno'],['cemea','CEMÉA'],['tedomum','TeDomum'],['spectra','Spectra'],['domaine','Domaine Public'],['ploud','Ploud'],['tchncs','Tchncs'],['belgium','PeerTube Belgium'],['infosec','Infosec Exchange'],['hardlimit','HardLimit'],['kockatoo','Kockatoo'],['liberta','Liberta'],['miolo','Miolo'])
  if($('autodaily').checked&&['All','Movie','Anime','Series'].includes(kind))lanes.push(['daily','Dailymotion'])
  if($('autoopen').checked){
   if(['All','Music'].includes(kind))lanes.push(['audio',online290()?'Central audio':'Openverse audio'])
   if(['All','Manga'].includes(kind))lanes.push(['prints','Openverse prints'])
  }
  if(kind!=='Manga')for(const [key,name] of [['torrent','Internet Archive'],['news','NZBIndex']]){
   if($('auto'+key).checked)lanes.push([key,name,null])
  }
  if(kind!=='Manga')for(const [key,settings] of accounts)lanes.push([key,new URL(settings.url).hostname,settings])
  if(online290()){
   const central=new Set(['films','shows','dex','peer','blender','liberta','miolo','audio','prints'])
   for(let i=lanes.length-1;i>=0;i--)if(lanes[i][2]||!central.has(lanes[i][0]))lanes.splice(i,1)
  }
  session.searchingProviders=!!lanes.length
  if(!lanes.length)return
  const root=child(area,'section','','autoMatches')
  root.setAttribute('aria-label','Provider options')
  const label=child(root,'div','','autoLabel')
  const list=child(root,'div','','autoList')
  const report=child(root,'details')
  child(report,'summary','Source checks')
  const line=child(report,'div','','sub')
  const seen=new Map(),states=new Map()
  let pending=lanes.length
  const view=filter
  const active=()=>valid()&&root.isConnected
  const addServers=titleServers(list,session,query,kind,active)
  let serverCount=0
  session.addMaze=rows=>{
   if(!active()||!$('autoservers').checked||!['All','Series','Anime'].includes(kind))return
   session.classify260(rows)
   const shows=rows.filter(r=>/^tt\d{6,12}$/.test(r.imdb||'')&&(kind==='All'||r.kind===kind)).map(r=>({...r,tv:true,id:r.imdb}))
   const count=addServers('tvmaze',shows)
   serverCount+=count
   states.set('TVMaze',count+' matches');paint()
  }
  if($('autoservers').checked&&['All','Movie','Series','Anime'].includes(kind)){
   const picks=picks401.filter(x=>searchKey(x.title)===searchKey(query)&&(kind==='All'||kind===x.kind))
   if(picks.length){session.classify260(picks.filter(x=>x.tv));serverCount+=addServers('saved',picks)}
   const known=online290()?[]:providers190.priorTitles(query).filter(x=>x.id||$('autorift').checked)
   if(known.length)serverCount+=addServers('saved',known)
  }
  function paint(){
   label.textContent=seen.size||list.querySelector('.serverHit,.dexHit,.weebHit')||serverCount?'Playback options · availability checked on play':pending?'Checking providers…':'No additional compatible releases'
   if(!serverCount&&!seen.size&&!pending&&[...states.values()].some(s=>s.includes('unavailable')))label.textContent='Some release providers did not respond'
   line.replaceChildren()
   for(const [name,summary] of states)child(line,'div',name+' · '+summary)
   session.searchingProviders=pending>0
   if(active())showDirect(session)
  }
  function showPlayer(row,name){
   if(seen.has(row.url))return
   const el=child(list,'article','','autoHit publisherHit')
   seen.set(row.url,el)
   child(el,'small',name+' · '+row.type)
   child(el,'strong',row.title)
   child(el,'span',row.credit,'sub')
   if(row.episode)list.insertBefore(el,list.querySelector('.publisherHit'))
   const action=row.type==='Recording'?'Listen':row.type==='Single print'?'View print':'Play'
   btn(el,action,()=>row.type==='Recording'?AfoMusic.play([{...row,src:row.url}]):publisherPlayer(row,name),true)
   const kinds=row.type==='Recording'?['Music']:row.type==='Single print'?['Manga']:kind==='All'?(row.episode?['Anime','Series']:['Movie']):[kind]
   session.releaseMatches.push({element:el,kinds,embed:true})
  }
  function show(r,provider){
   if(!active()||list.querySelectorAll('.autoHit:not(.publisherHit)').length>=8)return
   const previous=seen.get(r.url)
   if(previous){
    if(!r.files?.length)return
    previous.remove()
   }
   if(!/^(https:\/\/|magnet:\?)/i.test(r.url))return
   const el=child(list,'article','','autoHit')
   seen.set(r.url,el)
   const supported=r.files?.[0]?.kind||r.direct?.kind||(kind!=='All'?kind:r.audio?'Music':null)
   if(r.files?.some(f=>f.key)||r.direct){
    if(r.files?.length>1&&!r.audio)list.insertBefore(el,list.querySelector('.autoHit:not(.serverHit)'))
    else list.insertBefore(el,list.querySelector('.publisherHit'))
   }
   session.releaseMatches.unshift({element:el,kinds:supported?[supported]:[]})
   const isNews=r.type==='NZB'
   child(el,'small',(isNews?'Usenet':r.files?.some(f=>f.key)||r.direct?'Direct stream':'Torrent')+' · '+provider)
   child(el,'strong',r.title)
   let picker
   if(r.files?.length>1){
    picker=child(el,'select')
    picker.setAttribute('aria-label','Choose a file or episode')
    for(const f of r.files.slice().sort((a,b)=>a.file.localeCompare(b.file,undefined,{numeric:true}))){
     picker.add(new Option(f.file+' · '+Math.ceil(f.bytes/1048576)+' MiB',f.file))
    }
   }
   child(el,'span',[r.year,picker?r.files.length+' files':r.bytes?Math.ceil(r.bytes/1048576)+' MiB':'',r.seeders!=null?r.seeders+' seeds':'',isNews?'News account required':r.files?.some(f=>f.key)||r.direct?'Direct playback or torrent':'Peer availability unverified'].filter(Boolean).join(' · '),'sub')
   const msg=child(el,'div','','autoMsg')
   const selected=()=>r.files?.find(f=>f.file===picker?.value)||r.files?.[0]
   if(r.direct||r.files?.some(f=>f.key)){
    const play=btn(el,r.audio||r.direct?.type==='audio'?'Listen now':'Play now',()=>{
     const f=selected()
     const candidate=r.direct||{key:f.key,title:r.title,kind:f.kind,src:'/nexus/'+f.key,type:r.audio?'audio':'video',provider:r.provider}
     return playBest([candidate],msg,()=>active()&&filter===view)
    },true)
    if(picker)picker.onchange=()=>{play.hidden=!selected()?.key}
    if(!r.direct)play.hidden=!selected()?.key
   }
   btn(el,isNews?'Play via Usenet':'Play torrent',()=>launch({...r,selection:picker?.value||r.files?.[0]?.file||''},msg,()=>active()&&filter===view))
  }
  session.checkTorrent=async row=>{
   if(!active()||!$('autotorrent').checked||!row.key||!row.source?.startsWith('https://archive.org/details/'))return
   try{
    const data=await api('releases',{protocol:'archive',key:row.key})
    for(const r of data.rows)show({...r,direct:row},row.provider)
    paint()
   }catch(e){}
  }
  for(const [key,name,settings] of lanes){
   states.set(name,'searching')
   const id=JSON.stringify([key,query,kind])
   let entry=cache.get(id)
   if(online290()||refresh||!entry||Date.now()-entry.time>180000){
    const lookup=async()=>{
     const data=await api('auto',{provider:key,kind,term:query})
     if(!active()||data.off||!['films','shows'].includes(key))return data
     const variant=AfoTitles.retry(session.spec,data.rows)
     if(variant){
      try{
       const alt=await api('auto',{provider:key,kind,term:variant})
       if(active()&&alt.rows?.length)return {...data,rows:[...data.rows,...alt.rows]}
      }catch{}
     }
     return data
    }
    const extra=['spectra','domaine','ploud','tchncs','belgium','liberta','miolo','hardlimit','kockatoo','infosec'].includes(key)
    const job=settings?api('releases',{...settings,term:query}):extra?
     new Promise(resolve=>setTimeout(resolve,1100)).then(async()=>{
      if(active()&&pending250?.frame&&!pending250.ready&&serverCount>0)await new Promise(resolve=>setTimeout(resolve,2200))
      if(!active()||document.querySelector('.serverDialog[open]')&&serverCount){cache.delete(id);return {rows:[],deferred:true}}
      return lookup()
     }):lookup()
    entry={time:Date.now(),job};cache.set(id,entry)
    if(cache.size>36)cache.delete(cache.keys().next().value)
   }
   entry.job.then(data=>{
    if(!active())return
    if(data.deferred){states.set(name,'deferred for quick start');return}
    if(key==='weeb'){
     const count=data.rows.filter(r=>weeb190(list,r,session,query)).length
     serverCount+=count
     states.set(name,count+' matches')
     return
    }
    if(!settings&&['films','shows','mirror','dex'].includes(key)){
     const count=addServers(key,data.rows)
     serverCount+=count
     states.set(name,count+' matches from '+data.rows.length+' listings')
     return
    }
    if(!settings&&['peer','peerTV','frama','tilvids','uno','cemea','tedomum','spectra','domaine','ploud','tchncs','belgium','liberta','miolo','hardlimit','kockatoo','infosec','blender','daily','audio','prints'].includes(key)){
     const found=publisherRows(key,data.rows,query,kind)
     for(const row of found)showPlayer(row,name)
     states.set(name,found.length+' candidates from '+data.rows.length+' listings')
     return
    }
    const rows=data.rows.filter(r=>{
     if(!settings)return true
     const text=searchKey(r.title),q=searchKey(query)
     if(!text.startsWith(q)||/\b(?:sample|trailer|teaser|rar|par2|zip|7z|iso|exe|mkv|avi)\b/i.test(r.title))return false
     if(/^(?:[2-9]$|ii|iii|iv|part[2-9])/.test(text.slice(q.length)))return false
     if(kind==='Movie'&&/s\d+e\d+/i.test(text))return false
     if(r.category&&kind!=='All'&&!({Movie:'2',Anime:'5',Music:'3',Series:'5'}[kind]===String(r.category)[0]))return false
     return true
    })
    for(const row of rows.sort((a,b)=>(b.seeders||0)-(a.seeders||0)))show(row,name)
    states.set(name,data.off?'disabled':rows.length+' candidates from '+(data.examined??data.rows.length)+' listings')
   }).catch(()=>{states.set(name,'unavailable');cache.delete(id)}).finally(()=>{pending--;if(active())paint()})
  }
  paint()
 }
 setup()
 return {search,toggle}
})()
function shelfKey260(){return 'afo260.played.'+(profile||'')}
function history260(){
 try{return JSON.parse(localStorage.getItem(shelfKey260())||'[]').filter(x=>/^tt\d{6,12}$/.test(x.id)&&x.title&&x.s>0&&x.e>0)}catch{return []}
}
function played260(group,s,e){
 const {title,year,tv,id,ani,total}=group
 if(!/^tt\d{6,12}$/.test(id))return
 try{localStorage.setItem(shelfKey260(),JSON.stringify([{title,year,tv,id,ani,total,s,e,kind:tv?(ani||group.kind==='Anime'?'Anime':'Series'):'Movie'},...history260().filter(x=>x.id!==id)].slice(0,10)))}catch{}
}
function home260(){
 const host=$('deck260')
 host.replaceChildren()
 host.hidden=device270()||!!currentSearch||!['all','partners'].includes($('pool').value)
 if(host.hidden)return
 const picks=[
 ['Anime','Demon Slayer','2019','tt9335498'],
 ['Movie','Forrest Gump','1994','tt0109830'],
 ['Movie','Interstellar','2014','tt0816692'],
 ['Movie','Guardians of the Galaxy Vol. 2','2017','tt3896198'],
 ['Series','Sherlock','2010','tt1475582'],
 ['Anime','One Piece','1999','tt0388629'],
 ['Movie','The Flintstones','1994','tt0109813'],
 ['Series','Breaking Bad','2008','tt0903747'],
 ['Anime','Attack on Titan','2013','tt2560140'],
 ['Movie','The Gods Must Be Crazy','1980','tt0080801']
 ].filter(x=>category==='All'||category===x[0])
 function lookup(t,k){
  if($('internetTabs').querySelector('[data-kind="'+k+'"]')){category=k;nexusView()}
  searchAcross(t,k)
 }
 if(picks.length){
  const hero=child(host,'article','','hero260')
  const text=child(hero,'div','','copy260')
  const controls=child(hero,'div','','switch260')
  let pos=0
  const change=i=>{
   pos=(i+picks.length)%picks.length
   const [kind,title,year,id]=picks[pos]
   text.replaceChildren()
   hero.querySelector('img')?.remove()
   const url='https://images.metahub.space/background/medium/'+id+'/img'
   media290(url).then(src=>{
    if(!src||picks[pos][3]!==id||!hero.isConnected)return
    const img=new Image()
    img.referrerPolicy='no-referrer';img.alt='';img.onerror=()=>img.remove()
    hero.prepend(img);img.src=src
   }).catch(()=>{})
   child(text,'small',kind==='Movie'?'MOVIE  /  '+year:kind.toUpperCase()+'  /  '+year)
   child(text,'h3',title)
   btn(text,'Find title  →',()=>lookup(title,kind),true)
   controls.querySelector('span').textContent=(pos+1)+' / '+picks.length
  }
  btn(controls,'‹',()=>change(pos-1)).ariaLabel='Previous title'
  child(controls,'span').setAttribute('aria-live','polite')
  btn(controls,'›',()=>change(pos+1)).ariaLabel='Next title'
  let start
  hero.ontouchstart=e=>{start=e.touches[0]}
  hero.ontouchend=e=>{
   const t=e.changedTouches[0],dx=t.clientX-start.clientX
   if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(t.clientY-start.clientY))change(pos+(dx<0?1:-1))
  }
  change(0)
 }
 const recent=history260().filter(x=>category==='All'||category===x.kind)
 if(!local||!recent.length||!$('autoservers').checked||$('pool').value!=='all')return
 const line=child(host,'div','','heading260')
 child(line,'h3','Recently played')
 btn(line,'Clear',()=>{localStorage.removeItem(shelfKey260());home260()})
 const rail=child(host,'div','','rail260')
 for(const x of recent){
  const card=btn(rail,'',()=>{if(local&&$('autoservers').checked)player190({...x},x.s,x.e);else lookup(x.title,x.kind)})
  cover250(card,x.title,x.year,x.id)
  child(card,'strong',x.title)
  const t=providers190.bookmark(x,x.s,x.e).get()
  child(card,'span',(x.tv?'S'+x.s+' E'+x.e:x.year)+' · '+(t?'Resume':'Play'))
 }
}
;(()=>{
 const input=$('internetFind'),box=$('tips260')
 $('device270').checked=device270()
 $('device270').onchange=()=>{
  localStorage.setItem('afo270.device',$('device270').checked?'yes':'no')
  discard250()
  location.reload()
 }
 let timer
 function hide(){clearTimeout(timer);box.hidden=true;box.replaceChildren()}
 function draw(){
  hide()
  const q=input.value.trim()
  if(device270())return
  if(q.length<2||document.activeElement!==input)return
  for(const {title,cost} of AfoTitles.rank(q,scoped440(),true).slice(0,4)){
   const b=btn(box,title,()=>searchAcross(title,category,false,true))
   child(b,'small',cost>0&&cost<5?'Correction':'↗')
  }
  box.hidden=!box.childElementCount
 }
 input.addEventListener('input',()=>{hide();if(pending250)discard250();timer=setTimeout(draw,100)})
 input.addEventListener('focus',draw)
 // Keep the layout stable between pointer down and click, including WebView touch taps.
 let keyboard=false
 const outside=e=>e.target!==input&&!box.contains(e.target)
 document.addEventListener('pointerdown',()=>{keyboard=false},true)
 document.addEventListener('focusin',e=>{if(keyboard&&outside(e))hide()})
 document.addEventListener('click',e=>{if(outside(e))hide()},true)
 document.addEventListener('keydown',e=>{
  keyboard=true
  if(box.hidden)return
  if(e.key==='Escape'){e.preventDefault();input.focus();hide();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  const all=[input,...box.children],i=all.indexOf(document.activeElement)
  if(i>=0){e.preventDefault();all[(i+all.length+(e.key==='ArrowDown'?1:-1))%all.length].focus()}
 })
 $('back260').onclick=()=>{hide();resetLive();nexusView()}
 input.addEventListener('search',()=>{if(!input.value)$('back260').click()})
 document.addEventListener('close',e=>{if(e.target.matches?.('.serverDialog')&&!currentSearch)home260()},true)
})()
function online290(){
 return shield220&&localStorage.getItem('afo290.paired')!=='no'&&localStorage.getItem('afo290.phone')!=='yes'
}
function centralPath290(path){return /^\/central\/[a-f0-9]{32}$/.test(path||'')}
async function media290(url){
 if(device270())return ''
 if(!online290())return await allowMedia(url)?url:''
 const hit=/^https:\/\/images\.metahub\.space\/(poster|background)\/(?:medium|small)\/(tt\d{6,12})\/img$/.exec(url)
 if(!hit)return ''
 const data=await api('central',{op:'online',action:'art',provider:hit[1],term:hit[2]})
 return centralPath290(data.src)?data.src:''
}
function renderRoute290(){
 $('route290').hidden=localStorage.getItem('afo290.paired')==='no'
 $('useCentral290').checked=online290()
 $('routeNote290').textContent=device270()?'Local search only · No online lookups':online290()?'PC index & cache · External video players connect from this phone after Play. Manage providers on the PC.':'Phone mode · Searches and playback contact providers directly.'
 $('useCentral290').onchange=()=>{
  if(!$('useCentral290').checked&&!confirm('Use phone providers directly? Your searches and IP will be visible to them.')){$('useCentral290').checked=true;return}
  localStorage.setItem('afo290.phone',$('useCentral290').checked?'no':'yes')
  discard250();location.reload()
 }
 $('autoprepare').disabled=online290()
 if(online290())$('autoprepare').checked=false
}
let centralRows280=[],centralName280='',centralSeq280=0,centralBusy280=false
function centralDraw280(){
 const list=$('centralList')
 list.replaceChildren()
 if(!centralName280||currentSearch)return
 const entries=centralRows280.filter(x=>category==='All'||x.kind===category)
 if(!entries.length){child(list,'span','No titles in this category yet.','sub');return}
 for(const row of (window.profile320?.order(entries)||entries)){
  const b=btn(list,'',()=>openItem(row))
  cover330(b,row.kind)
  child(b,'small',(sections[row.kind]||row.kind)+(row.sample?' · Sample':''))
  child(b,'strong',row.title)
  child(b,'span',(row.type==='image'?'Read · '+row.pics.length+' pages':row.type==='audio'?'Listen':'▶ Play')+progressLabel(row))
  window.profile320?.decorate(b,row)
 }
}
async function centralLoad280(op='list'){
 if(centralBusy280||!shield220)return
 centralBusy280=true
 const field=$('centralCode'),status=$('centralState')
 const payload={op}
 if(op==='pair'){payload.code=field.value.trim();field.value=''}
 status.textContent='Connecting…'
 try{
  const result=await api('central',payload)
  if(result.name){
   localStorage.setItem('afo290.paired','yes')
   if(op==='pair')localStorage.removeItem('afo290.phone')
  }else localStorage.setItem('afo290.paired','no')
  renderRoute290()
  if(op==='forget'||op==='pair'){location.reload();return}
  const valid=p=>/^\/central\/[a-f0-9]{32}$/.test(p)
  centralRows280=(result.rows||[]).filter(x=>valid(x.src)&&['Series','Anime','Movie','Manga','Music'].includes(x.kind)&&
   !x.sample&&x.type===modeOf(x.kind)&&typeof x.title==='string'&&(x.type!=='image'||x.pics?.length&&x.pics.every(p=>valid(p.src))))
   .map(x=>({title:x.title,artist:x.artist,album:x.album,genre:x.genre,language:x.language,kind:x.kind,type:x.type,src:x.src,sample:!!x.sample,provider:'AFO Central',
     pics:x.type==='image'?x.pics.map(p=>({src:p.src})):undefined}))
  centralName280=result.name||''
  status.textContent=centralName280?centralName280+' · '+centralRows280.length+' titles':'Pair a computer'
  $('centralForget').hidden=!centralName280
  if(op==='pair')$('centralPanel').open=false
 }catch(e){
  status.textContent=op==='list'?'PC unavailable · Tap for options':e.message
  if(op!=='list')$('centralPanel').open=true
  $('centralForget').hidden=false
 }finally{
  centralBusy280=false;centralDraw280();renderRoute290()
 }
}
;(()=>{
 if(!shield220)return
 $('central280').hidden=false
 $('centralConnect').onclick=()=>centralLoad280('pair')
 $('centralRefresh').onclick=()=>centralLoad280()
 $('centralForget').onclick=()=>{if(confirm('Disconnect this phone from the server?'))centralLoad280('forget')}
 centralLoad280()
})()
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
const icons330=['M3 10l9-7 9 7v11h-6v-7H9v7H3z','M4 4v16M9 4v16M14 5l5 15','M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0','M3 5h18v14H3zM10 9l5 3-5 3z','M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14','M9 17V6l11-3v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0']
document.querySelectorAll('header nav button').forEach((b,i)=>b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none"><path d="'+icons330[i]+'"/></svg>'))
const route330=document.querySelector('#route290')
if(route330)document.querySelector('#centralPanel').appendChild(route330)

$('search').classList.add('suggest440')
AfoTitles.tips($('query'),()=>$('kind').value,k=>scoped440(k),()=>{ $('search').querySelector('button').click() })
