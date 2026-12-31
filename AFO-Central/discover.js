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
   if(!r.ok)throw Error('unavailable')
   return options.method==='HEAD'?r:await r.json()
  }finally{clearTimeout(timer);tasks.delete(c)}
 }
 function query(provider,term,kind){
  const action=provider==='poster'?'art':provider==='episodes'?'episodes':provider==='archive'?'nexus':provider==='peerFile'?'peerFile':'auto'
  return send(paired?'/tv/search':'/online',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:provider==='episodes'?'archive':provider==='peerFile'?'peer':provider,action,term,kind})})
 }
 go.onclick=()=>search(false)
 async function search(literal){
  clear()
  const raw=input.value.trim(),spec=AfoTitles.parse(raw,kind(),literal)
  const seq=generation,q=spec.q,k=spec.kind,seen=new Set()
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
  const indexed=only?Promise.resolve():catalog.search(spec,k,current,title=>{
   if(current()&&!literal&&!spec.display)notice('Did you mean',title,()=>{
    input.value=title+(spec.year?' '+spec.year:'');input.dispatchEvent(new Event('input'));search(false)
   })
  }).catch(()=>{})
  let failed=0,disabled=0
  status.textContent='Checking available sources…';area.setAttribute('aria-busy','true')
  async function add(r,source){
   if(!current()||!relevant(r)||!valid(r.src)||!r.title||!matches(r.title)||seen.has(r.src))return
   if(r.type==='image'&&(!r.pics?.length||r.pics.some(p=>!valid(p.src))))return
   seen.add(r.src)
   const head=await send((paired?'/tv':'')+r.src,{method:'HEAD'},10000)
   if(!head.headers.get('content-type')?.startsWith(r.type+'/')||head.headers.get('content-length')==='0')throw Error('invalid')
   if(!current())return
   const label=labels[r.kind]+' · '+source
   catalog.add(r)
   const b=card(r,label)
   b.onclick=()=>play(r)
   status.textContent=''
  }
  async function group(provider,category,process){
   if(only&&provider!==only&&!(only==='archive'&&provider==='episodes'))return
   const d=await query(provider,q,category)
   if(!current())return
   if(d.off){disabled++;return}
   const jobs=d.rows.filter(x=>matches(x.title||x.name)).slice(0,provider==='peer'||provider==='dex'?3:6).map(process)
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
    await add({kind:category,title:r.title,type:'image',pics:page.pics,src:page.pics[0].src,chapters:feed.rows},'MangaDex · '+feed.rows.length+' chapters')
   }))
  }
  if(k==='Anime')jobs.push(group('episodes',k,r=>add(r,'Internet Archive')))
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
  if(catalog.has())status.textContent=''
  else if(!area.childElementCount)status.textContent=disabled===jobs.length?'Online sources are disabled.':failed?'No playable match verified. Some sources did not respond.':'No playable online matches for “'+q+'”.'
 }
 return async function chapter(ch){
  const page=await query('dexPages',ch.id,'Manga')
  if(!page.pics?.length||page.pics.some(x=>!valid(x.src)))throw Error('Missing pages')
  return page.pics
 }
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
 const dialog=el(document.body,'dialog','','watchDialog')
 const top=el(dialog,'div','','watchTop')
 const heading=el(top,'strong')
 const close=el(top,'button','Close')
 close.onclick=()=>dialog.close()
 const stage=el(dialog,'div','','watchFrame')
 const controls=el(dialog,'div','','watchSources')
 const note=el(dialog,'p')
 note.setAttribute('role','status')
 let frame=null,timer,attempt,activeIndex=0
 const sources=['CineSrc','MoonFlix']
 const clearFrame=()=>{clearTimeout(timer);stage.replaceChildren();frame=null}
 dialog.onclose=()=>{clearFrame();controls.replaceChildren();attempt=null}
 window.addEventListener('message',event=>{
  if(!dialog.open||!frame||event.source!==frame.contentWindow||event.origin!=='https://cinesrc.st')return
  const type=event.data?.type
  if(type==='cinesrc:error'&&activeIndex===0)attempt(1)
  if(['cinesrc:play','cinesrc:timeupdate'].includes(type)){clearTimeout(timer);note.textContent=''}
 })
 function launch(row,id,s,e){
  const title=row.title+(row.tv?' · S'+s+' E'+e:' · '+row.year)
  heading.textContent=title
  controls.replaceChildren()
  attempt=index=>{
   clearFrame()
   activeIndex=index
   Array.from(controls.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
   note.textContent='Checking '+sources[index]+'…'
   const f=frame=el(stage,'iframe')
   f.title=title
   f.referrerPolicy='no-referrer'
   f.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   f.setAttribute('allow','autoplay; fullscreen; picture-in-picture')
   f.allowFullscreen=true
   f.src=index===0?'https://cinesrc.st/embed/'+(row.tv?'tv/'+id+'?s='+s+'&e='+e:'movie/'+id+'?')+(row.tv?'&':'')+'autoplay=true&autonext=false&quality=720':'https://player.moonflix.website/'+(row.tv?'tv/'+id+'/'+s+'/'+e:'movie/'+id)
   f.onload=()=>{if(frame===f&&note.textContent)note.textContent='If playback doesn’t start, press play in the player or switch sources.'}
   f.onerror=()=>{if(frame===f){if(!index)attempt(1);else note.textContent='This player could not load.'}}
   timer=setTimeout(()=>{if(frame===f&&note.textContent.startsWith('Checking')){if(!index)attempt(1);else note.textContent='This player is taking longer than expected.'}},12000)
  }
  sources.forEach((name,i)=>{el(controls,'button',name).onclick=()=>attempt(i)})
  dialog.showModal()
  attempt(0)
 }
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
 async function search(spec,k,current,propose){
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
   const refresh=()=>{message.textContent=match(row,...numbers())?'Direct stream available':'2 players · checked on Play'}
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
     if(current())launch(row,d.tmdb,s,e)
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

