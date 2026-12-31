// Shared library management. Personal playlists use the existing profile sync path.
let shelfTab='All', collection=[], snapshot={}, playlistRun=[], refreshTimer=0, requestSeq=0
const coreCall=(op,params={})=>api('core',Object.assign({op},params))
const coreMsg=message=>$('coreNote').textContent=message
const shelf=$('shelf')
function child(parent,tag,text='',cls=''){
 const el=make(tag);el.className=cls;el.textContent=text;parent.append(el);return el
}
function btn(parent,label,fn,primary=false){
 const b=child(parent,'button',label,primary?'primary':'')
 b.type='button'
 b.onclick=async()=>{b.disabled=true
  try{await fn()}catch(error){coreMsg(error.message)}
  finally{b.disabled=false}
 }
 return b
}
async function mutate(op,params={},msg=''){
 await coreCall(op,params)
 coreMsg(msg)
 await refreshCore()
}
async function refreshCore(){
 const seq=++requestSeq
 clearTimeout(refreshTimer)
 if(filter!=='Library')return
 $('rescan').hidden=!profile||!local
 $('labPack').hidden=true
 if(!profile){
  $('sourceControls').hidden=true
  $('summary').textContent='Sign in to organize movies, episodes and music.'
  for(const id of ['shelf','sections'])$(id).replaceChildren()
  $('searchbar').hidden=true;coreMsg('')
  btn(shelf,local?'Sign in or create profile':'Sign in',()=>box(),true)
  return
 }
 try{
  const [rows,status]=await Promise.all([api('catalog'),coreCall('status')])
  if(seq!==requestSeq||filter!=='Library')return
  collection=rows.filter(r=>r.id&&r.type!=='image')
  snapshot=status
  for(const r of collection)r.desc=describe(r)
  items=items.filter(e=>!e.id&&!e.src.startsWith('/library/'))
  group(rows)
  drawLibrary()
  const waiting=status.busy||(status.jobs||[]).some(j=>['Queued','Downloading'].includes(j.state))||(status.sources||[]).some(r=>r.status==='Checking…')
  if(waiting)refreshTimer=setTimeout(refreshCore,1700)
 }catch(err){coreMsg(err.message)}
}
function describe(r){
 const episode=['Series','Anime'].includes(r.kind)?'S'+r.season+' E'+r.episode:''
 return [r.kind,episode,r.year,r.artist,r.album,r.seconds?Math.floor(r.seconds/60)+':'+String(r.seconds%60).padStart(2,'0'):''].filter(Boolean).join(' · ')
}
function drawLibrary(){
 $('summary').textContent=snapshot.scan+'  ·  '+collection.length+' playable titles'
 $('sections').replaceChildren()
 const tabs=['All','Movies','Series','Anime','Music','Playlists']
 if(local)tabs.push('Sources','Queue')
 const fresh=(snapshot.sources||[]).filter(x=>x.fresh).length
 if(fresh)$('summary').textContent+=' · '+fresh+' new releases in Sources'
 for(const tab of tabs)btn($('sections'),tab,()=>{shelfTab=tab;$('find').value='';coreMsg('');drawLibrary()},tab===shelfTab)
 $('sourceControls').hidden=shelfTab!=='Sources'
 $('searchbar').hidden=['Sources','Queue','Playlists'].includes(shelfTab)
 shelf.replaceChildren()
 const term=$('find').value.trim().toLowerCase()
 const rows=collection.filter(r=>[r.title,r.album,r.artist,r.file].join(' ').toLowerCase().includes(term))
 const byName=(a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true})
 if(shelfTab==='Sources')showSources()
 else if(shelfTab==='Queue')showJobs()
 else if(shelfTab==='Playlists')showLists()
 else for(const kind of ['Movie','Series','Anime','Music']){
  const category=kind==='Movie'?'Movies':kind
  if(shelfTab!=='All'&&shelfTab!==category)continue
  const group=rows.filter(e=>e.kind===kind).sort(byName)
  if(!group.length)continue
  if(kind==='Movie'){
   child(shelf,'h3','Movies · '+group.length,'block')
   group.forEach(tile)
  }else{
   const groups=new Map()
   for(const r of group){
    const label=kind==='Music'?r.artist+' / '+r.album:kind+' · '+r.title+' / Season '+r.season
    if(!groups.has(label))groups.set(label,[])
    groups.get(label).push(r)
   }
   for(const [title,entries] of groups){
    const head=child(shelf,'h3',title+'  ','block')
    entries.sort((a,b)=>(a.episode||parseInt(a.track)||0)-(b.episode||parseInt(b.track)||0))
    if(kind==='Music')btn(head,'▶ Album',()=>playList(entries))
    else{
     const nums=new Set(entries.map(e=>e.episode))
     const gaps=[]
     for(let i=1;i<Math.max(...nums)&&gaps.length<15;i++)if(!nums.has(i))gaps.push(i)
     if(!term&&gaps.length)child(head,'span','Missing episode numbers · '+gaps.join(', '),'sub')
    }
    entries.forEach(tile)
   }
  }
 }
 if(!shelf.children.length)child(shelf,'p',shelfTab==='Sources'?'Add a media link or a feed to get started.':shelfTab==='Queue'?'No downloads yet.':shelfTab==='Playlists'?'Choose + Playlist on a track to create your first playlist.':'No matching media. Choose a folder in the Android app.')
}
function tile(r){
 const card=child(shelf,'section','','tile')
 if(r.art){
  const art=child(card,'div','','thumb')
  if(r.art.startsWith('/library/')||r.art.startsWith('/art/')||r.art.startsWith('https://'))art.style.backgroundImage='url('+JSON.stringify(r.art)+')'
 }
 child(card,'small',r.kind+(r.year?' · '+r.year:''))
 child(card,'h3',r.title)
 child(card,'div',describe(r)+progressLabel(r),'sub')
 if(r.about)child(card,'div',r.about.slice(0,190),'sub')
 if(r.subtitles&&r.subtitles.length)child(card,'div',r.subtitles.length+' subtitle track(s)','sub')
 const actions=child(card,'div','','buttons')
 btn(actions,'▶ Play',()=>openItem(r),true)
 if(episodic(r))btn(actions,watched(r)?'Watched ✓ · Undo':'Mark watched',()=>{markSeen(r,!watched(r));drawLibrary()})
 if(r.type==='audio')btn(actions,'+ Playlist',()=>addSong(r))
 if(local)btn(actions,'Edit & match',()=>edit(card,r))
}
function edit(card,r){
 const open=card.querySelector('form')
 if(open){open.remove();return}
 clearTimeout(refreshTimer)
 const form=child(card,'form')
 child(form,'span',r.file,'sub')
 const values={}
 function field(key,label,value,type='text'){
  const el=child(form,'input')
  el.type=type;el.placeholder=label;el.setAttribute('aria-label',label);el.value=value||''
  if(type==='number'){el.min='0';el.max='9999'}
  values[key]=el;return el
 }
 field('title','Title',r.title).required=true
 const kind=child(form,'select')
 options(kind,r.type==='audio'?{Music:'Music'}:{Movie:'Movie',Series:'Series',Anime:'Anime'})
 kind.value=r.kind
 field('year','Year',r.year)
 let art=r.art||'',about=r.about||''
 if(r.type==='audio'){field('artist','Artist',r.artist);field('album','Album',r.album);field('genre','Genre',r.genre);field('language','Language',r.language)}
 else{
  field('season','Season',r.season||1,'number');field('episode','Episode',r.episode||1,'number')
  const toggle=()=>values.season.hidden=values.episode.hidden=kind.value==='Movie'
  kind.onchange=toggle;toggle()
  const matches=child(form,'div','','buttons')
  btn(form,'Find metadata',async()=>{
   matches.textContent='Looking up '+kind.value+'…'
   try{
    const rows=await api('search',{kind:kind.value,term:values.title.value})
    matches.textContent=rows.length?'Select a match':'No match found'
    for(const hit of rows.slice(0,6)){
     btn(matches,hit.title+' '+(hit.year||''),()=>{
      values.title.value=hit.title;values.year.value=hit.year||''
      about=hit.about||'';art=hit.art||'';values.art.value=art
      matches.textContent='Selected. Save to apply.'
     })
    }
   }catch(e){matches.textContent=e.message}
  })
 }
 field('art','Optional HTTPS poster URL',art.startsWith('https://')?art:'','url')
 const saveBtn=child(form,'button','Save details','primary');saveBtn.type='submit'
 btn(form,'Restore scanned details',()=>mutate('reset',{id:r.id},'Original metadata restored'))
 form.onsubmit=async e=>{
  e.preventDefault()
  const fields={kind:kind.value,about}
  for(const [key,input] of Object.entries(values)){
   if(!input.hidden)fields[key]=input.type==='number'?Number(input.value):input.value.trim()
  }
  try{await mutate('edit',{id:r.id,fields},'Details saved. Your original file is unchanged.')}catch(err){coreMsg(err.message)}
 }
 form.scrollIntoView({block:'nearest'})
}
function addSong(r){
 const lists=readValue('playlists')||{}
 const name=prompt('Playlist name',Object.keys(lists)[0]||'Favourites')
 if(!name||!name.trim())return
 const label=name.trim().slice(0,48)
 if(label in Object.prototype)return coreMsg('Choose a different playlist name.')
 const ids=lists[label]||[]
 if(!ids.includes(r.id))ids.push(r.id)
 lists[label]=ids
 if(JSON.stringify(lists).length>42000)return coreMsg('Playlist storage is full.')
 save('playlists',lists);coreMsg('Saved to '+label)
}
function showLists(){
 const lists=readValue('playlists')||{}
 for(const [name,ids] of Object.entries(lists)){
  const songs=ids.map(id=>collection.find(e=>e.id===id)).filter(Boolean)
  const head=child(shelf,'h3',name+' · '+songs.length+'  ','block')
  if(songs.length)btn(head,'▶ Play all',()=>playList(songs),true)
  btn(head,'Delete playlist',()=>{if(confirm('Delete this playlist? Media files stay unchanged.')){delete lists[name];save('playlists',lists);drawLibrary()}})
  for(const r of songs){
   const row=child(shelf,'section','','tile')
   child(row,'h3',r.title);child(row,'span',r.artist,'sub')
   const actions=child(row,'div','','buttons')
   btn(actions,'Play',()=>openItem(r))
   btn(actions,'Remove',()=>{lists[name]=ids.filter(id=>id!==r.id);save('playlists',lists);drawLibrary()})
  }
 }
}
function playList(entries){playlistRun=entries.slice(1);openItem(entries[0])}
function attachTracks(el,r){
 if(el.tagName==='AUDIO')el.onended=()=>{
  if(!playlistRun.length||current!==r)return
  remember(0)
  const next=playlistRun.shift()
  current=next;$('heading').textContent=next.title
  const art=$('player').querySelector('img');if(art&&next.art)art.src=next.art
  el.src=next.src;el.onloadedmetadata=null;el.ontimeupdate=()=>remember(el.ended?0:el.currentTime)
  attachTracks(el,next);el.play().catch(()=>note.textContent='Press play to continue.')
 }
 if(el.tagName!=='VIDEO')return
 for(const sub of r.subtitles||[]){
  const t=make('track');t.kind='subtitles';t.label=sub.name;t.src=sub.src;t.srclang='und';el.append(t)
 }
 function picker(label,tracks,onSelect){
  const select=child($('player'),'select')
  select.setAttribute('aria-label',label)
  if(label==='Subtitles')select.add(new Option('Subtitles off','-1'))
  for(let i=0;i<tracks.length;i++)select.add(new Option(tracks[i].label||tracks[i].language||label+' '+(i+1),i))
  select.onchange=()=>onSelect(Number(select.value))
 }
 if(el.textTracks.length)picker('Subtitles',el.textTracks,i=>{
  for(let j=0;j<el.textTracks.length;j++)el.textTracks[j].mode=i===j?'showing':'disabled'
 })
 el.addEventListener('loadedmetadata',()=>{
  if(el.audioTracks&&el.audioTracks.length>1)picker('Audio',el.audioTracks,i=>{
   for(let j=0;j<el.audioTracks.length;j++)el.audioTracks[j].enabled=i===j
  })
  else if(r.id)note.textContent='For alternate audio tracks, use Play video in the Android app.'
 })
}
$('modal').addEventListener('close',()=>{playlistRun=[]})
function showSources(){
 for(const r of snapshot.sources||[]){
  const tile=child(shelf,'section','','tile')
  child(tile,'small',r.feed?(r.auto?'Auto · RSS / Atom':'RSS / Atom'):'HTTPS')
  child(tile,'h3',r.name);child(tile,'span',r.status+' · '+new URL(r.url).hostname,'sub')
  if(r.feed)child(tile,'div',r.label,'sub')
  const row=child(tile,'div','','buttons')
  sourceActions(tile,row,r)
  if(r.latest){
   btn(row,'Stream',()=>playLink({external:true,title:r.label,src:r.latest,type:/\.(mp3|m4a|wav|ogg|flac)(\?|$)/i.test(r.latest)?'audio':'video'}))
   if(!r.manifest)btn(row,'Download',()=>{shelfTab='Queue';return mutate('queue',{id:r.id})},true)
  }
  if(r.feed)btn(row,'Check now',async()=>{await mutate('refresh',{id:r.id},'Checking feed…');setTimeout(refreshCore,3500)})
  btn(row,'Forget',()=>mutate('forget',{id:r.id},'Source removed. Saved files are unchanged.'))
 }
}
function showJobs(){
 for(const j of snapshot.jobs||[]){
  const t=child(shelf,'section','','tile')
  child(t,'small',j.state);child(t,'h3',j.file)
  const bar=child(t,'progress')
  if(j.total>0){bar.max=j.total;bar.value=j.bytes||0}
  else if(j.state==='Ready')bar.value=1
  else if(j.state!=='Downloading')bar.value=0
  child(t,'span',((j.bytes||0)/1048576).toFixed(2)+' MB','sub')
  const actions=child(t,'div','','buttons')
  if(['Queued','Downloading'].includes(j.state))btn(actions,'Cancel',()=>mutate('cancel',{id:j.id}))
  else{
   if(j.state!=='Ready')btn(actions,'Retry',()=>mutate('retry',{id:j.id}))
   btn(actions,'Remove',()=>{if(confirm('Remove the queue entry and its downloaded copy?'))return mutate('remove',{id:j.id})})
  }
 }
}
$('find').oninput=drawLibrary
$('rescan').onclick=()=>mutate('scan',{},'Index refresh requested.').catch(e=>coreMsg(e.message))
$('sample').onclick=async()=>{
 try{shelfTab='Queue';await mutate('demo',{},'Sample pack queued. Open All when ready.')}catch(e){coreMsg(e.message)}
}
$('sourceType').onchange=()=>$('autoCheck').hidden=$('sourceType').value!=='feed'
$('addSource').onsubmit=async e=>{
 e.preventDefault()
 try{
  await mutate('add',{name:$('sourceName').value,url:$('sourceUrl').value,feed:$('sourceType').value==='feed',auto:$('monitor').checked},'Source saved.')
  e.target.reset();$('autoCheck').hidden=true
 }catch(err){coreMsg(err.message)}
}
