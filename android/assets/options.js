const prefs2=(()=>{
 const rows=[
  ['autoNext','Auto Next Episode','Play the following episode automatically',false],
  ['autoplay','Autoplay','Start playback when opened',true],
  ['next','Next Episode Button','Show a shortcut in the player',true],
  ['poster','Poster','Show artwork before playback',true],
  ['cast','Chromecast','Offer casting on supported devices',true],
  ['episodes','Episode List','Choose a season and episode',true],
  ['switcher','Server Switcher','Show manual server controls',true],
  ['pip','Picture-in-Picture','Allow a floating video window',true]]
 const get=k=>{const v=localStorage.getItem('afo2.'+k);return v===null?rows.find(r=>r[0]===k)[3]:v==='1'}
 function show(){
  const m=child(document.body,'dialog','','settings2')
  const bar=child(m,'div','','top2')
  btn(bar,'‹',()=>m.close()).setAttribute('aria-label','Close options')
  child(bar,'strong','Player options')
  for(const [k,title,desc] of rows){
   const line=child(m,'div','','opt2'),text=child(line,'div')
   child(text,'strong',title);child(text,'span',desc)
   const choice=child(line,'div','','choice2')
   choice.setAttribute('role','group');choice.setAttribute('aria-label',title)
   const set=()=>[...choice.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(get(k)===!!i)))
   for(const [i,v] of ['Off','On'].entries())btn(choice,v,()=>{
    localStorage.setItem('afo2.'+k,String(i));set()
    if(k==='autoNext'&&$('autoNext'))$('autoNext').checked=!!i
    window.dispatchEvent(new Event('options2'))
   })
   set()
  }
  child(m,'p','Some controls depend on your browser, TV and provider. Playback preferences apply the next time you open a video.','sub')
  m.onclose=()=>m.remove();m.showModal()
 }
 $('options2').onclick=show
 return {get,show}
})()
function videoControls2(video,bar){
 btn(bar,'Options',prefs2.show)
 const pip=prefs2.get('pip'),cast=prefs2.get('cast')
 video.disablePictureInPicture=!pip
 video.disableRemotePlayback=!cast
 if(pip&&document.pictureInPictureEnabled&&video.requestPictureInPicture)btn(bar,'PiP',async()=>{
  try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await video.requestPictureInPicture()}catch{note.textContent='Start video first. Picture-in-picture may be unavailable.'}
 })
 if(cast&&video.remote?.prompt)btn(bar,'Cast',async()=>{
  try{await video.remote.prompt()}catch{note.textContent='No receiver selected. Local phone URLs may not be available to a TV.'}
 })
}
function episodePicker2(modal,bar,group,s,e){
 const controls=child(bar,'span','','episodes2')
 const choose=child(controls,'select')
 choose.setAttribute('aria-label','Episode list')
 const advance=btn(controls,'Next episode',()=>go(choose.selectedIndex+1))
 const update=()=>{choose.hidden=!prefs2.get('episodes');advance.hidden=!prefs2.get('next')||choose.selectedIndex<0||choose.selectedIndex>=choose.options.length-1}
 function go(i){
  const target=choose.options[i]
  if(!modal.open||!target)return
  const [ss,ee]=target.value.split('/').map(Number)
  modal.addEventListener('close',()=>player190(group,ss,ee),{once:true})
  modal.close()
 }
 choose.onchange=()=>go(choose.selectedIndex)
 function populate(list){
  if(!modal.open)return
  choose.replaceChildren()
  for(const [ss,ee] of list)choose.add(new Option('S'+ss+' · E'+ee,ss+'/'+ee))
  choose.value=s+'/'+e
  if(choose.selectedIndex<0){choose.replaceChildren(new Option('S'+s+' · E'+e,s+'/'+e))}
  update()
 }
 populate([[s,e]])
 if(group.id)providers190.catalog(group).then(x=>populate(x.episodes||[])).catch(()=>{})
 else if(group.total>0)populate(Array.from({length:Math.min(group.total,3000)},(_,i)=>[1,i+1]))
 window.addEventListener('options2',update)
 modal.addEventListener('close',()=>window.removeEventListener('options2',update),{once:true})
 return ()=>{if(prefs2.get('autoNext')&&choose.selectedIndex>=0)go(choose.selectedIndex+1)}
}
const riftOrigin='https://embed.vidrift.net'
function riftURL(path){
 const u=new URL('/embed/'+path,riftOrigin)
 const hidden=['next','episodes','server','pip','cast'].filter(k=>!prefs2.get(k==='server'?'switcher':k))
 if(hidden.length)u.searchParams.set('hide',hidden.join(','))
 u.searchParams.set('autoplay',prefs2.get('autoplay')?'1':'0')
 u.searchParams.set('autonext','0')
 return u.href
}

