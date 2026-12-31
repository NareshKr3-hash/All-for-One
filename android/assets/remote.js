'use strict'
const tv310=(()=>{
 const popup=$('tvRemote'),label=$('tvNotice'),pin=$('tvPin'),remote=$('remoteKeys'),pair=$('tvSetup')
 let token=sessionStorage.getItem('tv310')||'',timer,busy=false
 const request=async(term,item)=>{
  const r=await api('central',{op:'online',action:'tv',term,provider:term==='pair'?pin.value:token,item})
  if(r.error)throw Error(r.error)
  return r
 }
 function paint(){
  $('tvButton').textContent=token?'TV connected':'TV remote'
  pair.hidden=!!token;remote.hidden=!token
  $('tvChoices').replaceChildren()
  if(token)for(const r of centralRows280){
   const b=btn($('tvChoices'),(sections[r.kind]||r.kind)+' · '+r.title,()=>send(r))
   b.dataset.kind=r.kind
  }
 }
 function reset(){token='';sessionStorage.removeItem('tv310');clearInterval(timer);paint()}
 async function update(){
  if(busy||!token||!popup.open||document.hidden)return
  busy=true
  try{
   const id=token,r=await request('status')
   if(!token||id!==token)return
   const s=r.state||{}
   const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
   const fmt=s.mode==='Reading'?String:clock
   label.textContent=!r.connected?'Waiting for TV…':s.notice||[s.title||'TV ready',s.mode,s.duration>0?fmt(s.pos)+' / '+fmt(s.duration):''].filter(Boolean).join(' · ')
  }catch(e){if(e.message==='TV disconnected')reset();label.textContent=e.message}
  finally{busy=false}
 }
 function open(){
  if(!popup.open)popup.showModal()
  label.textContent=token?'Connecting…':'Enter the code shown on your television.'
  paint();clearInterval(timer);timer=setInterval(update,1400);update()
  if(!token)api('central',{op:'address'}).then(r=>$('tvAddress').textContent=r.address||'Pair Central first').catch(()=>{$('tvAddress').textContent='Pair Central first'})
 }
 async function send(r,pos=0){
  const pics=r.type==='image'?r.pics?.map(x=>x.src):null
  const source=pics?pics[0]:r.src
  if(!centralPath290(source)||pics&&(!pics.every(centralPath290)||pics.length>250)){label.textContent='Choose a Central title or chapter of up to 250 pages.';return}
  if(!popup.open)open()
  label.textContent='Opening on TV…'
  try{await request('load',{src:source,pages:pics,title:r.title,type:r.type,pos:Math.floor(pos||0)})}
  catch(e){label.textContent=e.message}
 }
 $('tvButton').hidden=!shield220
 $('tvButton').onclick=open
 $('tvExit').onclick=()=>popup.close()
 popup.onclose=()=>clearInterval(timer)
 $('tvPair').onclick=async()=>{
  if(!/^\d{6}$/.test(pin.value)){label.textContent='Enter six digits.';return}
  $('tvPair').disabled=true
  try{
   const r=await request('pair')
   if(!r.remote)throw Error('Update Central to 3.1 or newer')
   token=r.remote;sessionStorage.setItem('tv310',token);pin.value='';open()
  }catch(e){label.textContent=e.message}
  finally{$('tvPair').disabled=false}
 }
 for(const b of remote.querySelectorAll('[data-tv]'))b.onclick=async()=>{
  try{await request(b.dataset.tv);if(b.dataset.tv==='disconnect'){reset();open()}}
  catch(e){label.textContent=e.message}
 }
 $('tvSend').onclick=()=>{
  const r=current,pos=r?.type==='image'?index:media?.currentTime
  if(!r)return
  if(!token){open();return}
  media?.pause();send(r,pos)
 }
 $('modal').addEventListener('close',()=>{$('tvSend').hidden=true})
 function setup(r){$('tvSend').hidden=!shield220||!centralPath290(r.type==='image'?r.pics?.[0]?.src:r.src)}
 function extra(parent,r){
  if(!shield220||!centralPath290(r.url)||r.type!=='Recording')return
  btn(parent,'Play on TV',()=>{if(!token){open();return}const a=parent.querySelector('audio');a?.pause();send({src:r.url,type:'audio',title:r.title},a?.currentTime)})
 }
 paint()
 return {setup,extra,scan(code){open();pin.value=code;label.textContent='Code scanned. Confirm the TV to share your Central library.'}}
})()
