// Personal viewing history uses the same profile storage as playback positions.
function episodic(r){return r&&!r.standalone&&['Series','Anime'].includes(r.kind)&&r.type==='video'}
function watched(r){return !!readValue('seen:'+r.src)}
function episodeName(r){return 'S'+r.season+' E'+r.episode}
function nextEpisode(r){
 if(!episodic(r))return
 const series=(r.key?nexusRows:items).filter(x=>episodic(x)&&x.kind===r.kind&&x.title.trim().toLowerCase()===r.title.trim().toLowerCase())
 const same=series.filter(x=>+x.season===+r.season&&+x.episode>+r.episode)
 if(same.length)return same.find(x=>+x.episode===+r.episode+1)
 return series.find(x=>+x.season===+r.season+1&&+x.episode===1)
}
function markSeen(r,value){
 save('seen:'+r.src,value?1:0)
 if(value)save(r.src,0)
}
let nextTick
function endSeries(){
 clearInterval(nextTick)
 $('upNext').hidden=true
 $('playNext').onclick=null
}
function setupSeries(el,r){
 endSeries()
 if(!episodic(r))return
 const next=nextEpisode(r)
 $('upNext').hidden=false
 $('upLabel').textContent=next?'Next · '+episodeName(next):'No consecutive episode available'
 $('playNext').hidden=$('autoLabel').hidden=!next
 $('playNext').hidden=!next||!prefs2.get('next')
 $('autoNext').checked=prefs2.get('autoNext')
 $('autoNext').onchange=()=>{
  localStorage.setItem('afo2.autoNext',Number($('autoNext').checked))
  save('autoNext',Number($('autoNext').checked))
  if(!$('autoNext').checked&&next){clearInterval(nextTick);$('upLabel').textContent='Next · '+episodeName(next)}
 }
 function advance(){
  if(current!==r||!next)return
  endSeries()
  $('modal').addEventListener('close',()=>openItem(next),{once:true})
  $('modal').close()
 }
 $('playNext').onclick=advance
 el.addEventListener('play',()=>{
  if(current!==r)return
  clearInterval(nextTick)
  if(next)$('upLabel').textContent='Next · '+episodeName(next)
 })
 el.addEventListener('ended',()=>{
  if(current!==r)return
  markSeen(r,true)
  if(!next||!$('autoNext').checked||watched(next))return
  let left=5
  clearInterval(nextTick)
  $('upLabel').textContent=episodeName(next)+' in 5 s'
  nextTick=setInterval(()=>{
   if(current!==r||!$('autoNext').checked||!el.ended){clearInterval(nextTick);return}
   if(--left===0)advance()
   else $('upLabel').textContent=episodeName(next)+' in '+left+' s'
  },1000)
 })
}
function continueShelf(){
 const row=$('continueItems')
 row.replaceChildren()
 if(filter==='Home'){
  const used=new Set()
  const add=(r,label)=>{
   if(used.has(r.src))return
   used.add(r.src)
   btn(row,r.title+' · '+label,()=>openItem(r))
  }
  for(const r of items.concat(typeof nexusRows==="undefined"?[]:nexusRows)){
   if(!persistent(r)||r.lab||r.demo||r.sample)continue
   if(Number(readValue(r.src))>0)add(r,(episodic(r)?episodeName(r)+' · ':'')+progressLabel(r).replace(/^ · /,''))
   else if(episodic(r)&&watched(r)){
    const next=nextEpisode(r)
    if(next&&!watched(next)&&!readValue(next.src))add(next,'Up next · '+episodeName(next))
   }
  }
 }
 $('continueShelf').hidden=!row.childElementCount
}
function normalized(value){return String(value||'').normalize('NFKC').toLowerCase().trim()}
function localHits(q,online){
 const words=normalized(q).split(/\s+/)
 return (online?items.concat(nexusRows):items).filter(x=>{
  const hay=normalized([x.title,x.file,x.kind,x.artist,x.album,x.year,x.about,x.desc,modes[x.type],
    episodic(x)?episodeName(x)+' S'+String(x.season).padStart(2,'0')+'E'+String(x.episode).padStart(2,'0'):''].join(' '))
  return words.every(w=>hay.includes(w))
 }).sort((a,b)=>Number(normalized(b.title)===normalized(q))-Number(normalized(a.title)===normalized(q)))
}
function sourceActions(tile,row,r){
 if(r.checkedAt)child(tile,'small','Checked '+new Date(r.checkedAt).toLocaleString())
 if(r.feed&&r.fresh){
  child(tile,'strong','New release','fresh')
  btn(row,'Mark seen',()=>mutate('ack',{id:r.id,latest:r.latest}))
 }
 if(!r.feed)btn(row,'Check availability',()=>mutate('refresh',{id:r.id},'Checking source…'))
}
const readerLanguages={en:'English',hi:'हिन्दी',es:'Español',ja:'日本語',fr:'Français',de:'Deutsch',pt:'Português',ta:'தமிழ்',te:'తెలుగు',bn:'বাংলা'}
function readerSetup(r){
 $('talk').disabled=false
 $('scriptPanel').hidden=!!r.demo
 $('focus').disabled=false
 $('scriptPanel').open=false
 $('scriptFile').value=''
 $('pace').value=String(readValue('readerRate')||1)
 $('speed').value=readValue('scrollSpeed')||50
 $('fitPage').checked=!!readValue('fitPage')
 pages.classList.toggle('fitPage',$('fitPage').checked)
 if(r.demo){
  const langs={en:'English',hi:'हिन्दी',es:'Español',ja:'日本語'}
  options($('lang'),langs);options($('language'),langs)
  for(const key of ['lang','language']){
   const pref=Object.keys(langs)[Number(readValue('reader:'+key))||0]
   $(key).value=pref||'en'
  }
 }
 options($('scriptLang'),readerLanguages)
 $('scriptLang').value=r.scriptLang||'en'
}
for(const key of ['lang','language']){
 $(key).addEventListener('change',()=>{if(current&&current.demo)save('reader:'+key,$(key).selectedIndex)})
}
$('pace').onchange=()=>{stop();save('readerRate',Number($('pace').value))}
$('speed').onchange=()=>save('scrollSpeed',Number($('speed').value))
$('fitPage').onchange=()=>{
 stop();save('fitPage',Number($('fitPage').checked))
 pages.classList.toggle('fitPage',$('fitPage').checked);jump(index)
}
$('scriptFile').onchange=async e=>{
 const f=e.target.files[0],entry=current,lang=$('scriptLang').value
 if(!f||!entry||entry.demo)return
 stop()
 try{
  if(f.size>512000)throw Error('Use a text file smaller than 500 KB.')
  const text=await new Response(f).text()
  if(current!==entry)return
  const parts=text.trim().split(/\r?\n\s*\r?\n/)
  if(parts.length!==entry.pics.length||parts.some(x=>!x.trim()))throw Error('Use one paragraph per page, separated by a blank line. Expected '+entry.pics.length+'.')
  entry.scripts=parts;entry.scriptLang=lang
  $('scriptPanel').open=false
  showText()
  note.textContent='Loaded '+parts.length+' pages in '+readerLanguages[lang]+' for this session.'
 }catch(error){note.textContent=error.message}
 e.target.value=''
}
$('removeScript').onclick=()=>{
 stop();delete current.scripts;delete current.scriptLang
 showText();note.textContent='Using scanned text.'
}
function useScript(entry){
 if(!entry.scripts)return false
 pages.querySelectorAll('.bubble').forEach(x=>x.remove())
 pages.querySelectorAll('figcaption').forEach((cap,i)=>{cap.hidden=false;cap.textContent=entry.scripts[i]})
 $('focus').disabled=true;$('talk').disabled=false
 options($('lang'),{[entry.scriptLang]:readerLanguages[entry.scriptLang]})
 return true
}
function readScript(){
 const entry=current,token=epoch,lang=entry.scriptLang
 const voice=synth&&synth.getVoices().find(v=>v.lang.toLowerCase().startsWith(lang))
 if(!synth||(!voice&&synth.getVoices().length)){note.textContent='Install a '+readerLanguages[lang]+' voice to narrate this script.';return}
 speaking=true;$('talk').textContent='Stop voice'
 function say(page){
  if(token!==epoch||current!==entry)return
  jump(page)
  const u=new SpeechSynthesisUtterance(entry.scripts[page])
  u.lang=lang;u.rate=Number($('pace').value);if(voice)u.voice=voice
  u.onend=()=>{if(token===epoch){if(page+1<entry.scripts.length)say(page+1);else stop()}}
  u.onerror=()=>{if(token===epoch){stop();note.textContent='Check your installed speech voices.'}}
  synth.speak(u)
 }
 say(index)
}
