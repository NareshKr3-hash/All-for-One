'use strict'
const viewer32=(()=>{
 const panel=$('viewers32'),status=$('notice32'),button=$('viewer32')
 let who=JSON.parse(sessionStorage.getItem('afo32.viewer')||'null'),history={},queue=Promise.resolve(),timer=0,dirty=new Map()
 const valid=k=>/^\/central\/[a-f0-9]{32}$|^mangadex:[a-f0-9-]{36}$/.test(k)
 async function call(term,item={},session=who?.session){
  const r=await api('central',{op:'online',action:'viewer',term,item,provider:session||''})
  if(r.error)throw Error(r.error)
  return r
 }
 function display(){
  button.textContent=who?who.name:'Profiles'
  $('viewerLeave').hidden=!who
  $('viewerState').textContent=who?'Central profile · '+who.name:'Central profiles · Your phone account stays separate.'
  centralDraw280()
 }
 function flush32(){
  clearTimeout(timer);timer=0
  const token=who?.session
  for(const [src,pos] of dirty)queue=queue.then(()=>call('save',{src,pos},token)).catch(()=>{button.textContent='Profile offline'})
  dirty.clear()
  return queue
 }
 function record(src,pos){
  if(!who||!valid(src)||!Number.isFinite(pos))return false
  history[src]={...history[src],pos,stamp:Date.now()}
  dirty.set(src,pos)
  if(!timer)timer=setTimeout(flush32,2500)
  return true
 }
 async function refresh(){
  if(!who)return
  const id=who.session
  try{
   await flush32()
   const r=await call('read',{},id)
   if(who?.session===id&&!current){history=r.history;display()}
  }catch(e){button.textContent='Select profile';status.textContent=e.message}
 }
 async function change(term,item){
  status.textContent='Connecting…'
  try{
   await flush32()
   await flush()
   const old=who?.session
   const data=term?await call(term,item):null
   if(old)await call('exit',{},old).catch(()=>{})
   who=data?{id:data.id,name:data.name,session:data.session}:null
   history=data?.history||{}
   if(who)sessionStorage.setItem('afo32.viewer',JSON.stringify(who))
   else sessionStorage.removeItem('afo32.viewer')
   $('pin32').value='';$('name32').value='';status.textContent=''
   display();panel.close();location.reload()
  }catch(e){status.textContent=e.message}
 }
 button.onclick=async()=>{
  $('unlock437').hidden=true;$('access437').value='';panel.showModal();status.textContent='Connecting…';$('pin32').value=''
  const list=$('choices32');list.replaceChildren()
  try{
   const data=await call('list')
   for(const row of data.profiles){
    btn(list,row.name+(row.locked?' · Private · PIN':' · Public'),()=>{
     if(!row.locked)return change('enter',{id:row.id,pin:''})
     $('unlock437').hidden=false;$('unlockName437').textContent='PIN for '+row.name
     $('access437').value='';$('access437').focus()
     $('enter437').onclick=()=>{const pin=$('access437').value;$('access437').value='';if(!pin){status.textContent='Enter your profile PIN.';return}change('enter',{id:row.id,pin})}
    },row.id===who?.id)
   }
   status.textContent=data.profiles.length?'Select a profile. Private profiles require a PIN.':'Create your first Central profile.'
  }catch{status.textContent='Connect to Central 3.2 on the same Wi-Fi.'}
 }
 $('create32').onclick=()=>{
  const pin=$('pin32').value
  if(pin&&!/^[0-9]{6,8}$/.test(pin)){status.textContent='Use 6 to 8 digits for the PIN.';return}
  change('create',{name:$('name32').value,pin})
 }
 $('viewerLeave').onclick=()=>change(null)
 $('close32').onclick=()=>panel.close()
 $('access437').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('enter437').click()}}
 panel.onclose=()=>{$('pin32').value='';$('access437').value=''}
 $('modal').addEventListener('close',()=>{flush32();centralDraw280()})
 window.addEventListener('pagehide',flush32)
 document.addEventListener('visibilitychange',()=>document.hidden?flush32():refresh())
 button.hidden=!shield220
 function decorate(b,r){
  if(!who)return
  const liked=!!history[r.src]?.liked
  const star=btn(b.parentElement,liked?'★ Saved':'☆ Save',async()=>{
   const id=who.session
   await call('like',{src:r.src,liked:!liked})
   if(id===who?.session){history[r.src]={...history[r.src],liked:!liked};centralDraw280()}
  })
  star.className='like32'
 }
 const order=rows=>!who?rows:rows.slice().sort((a,b)=>Number(!!history[b.src]?.liked)-Number(!!history[a.src]?.liked)||(history[b.src]?.stamp||0)-(history[a.src]?.stamp||0))
 setTimeout(()=>{display();refresh()},0)
 return {record,decorate,order,flush:flush32,id:()=>who?.id,get:k=>who&&valid(k)?Number(history[k]?.pos||0):undefined}
})()

window.profile320=viewer32
