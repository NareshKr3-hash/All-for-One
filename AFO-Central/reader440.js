'use strict';
// Same-origin English OCR, with a top-frame-only native speech channel in Android.
(()=>{
 let port,reply,serial=0,operation=0,worker,loader,utterance,dispose
 window.addEventListener('message',e=>{
  if(e.source||e.data!=='afo-reader-440'||!e.ports[0])return
  port=e.ports[0]
  port.onmessage=({data})=>{
   if(!reply)return
   const [id,state]=data.split(':')
   if(id!==String(reply.id))return
   const p=reply;reply=null
   state==='done'?p.ok():p.fail(Error('Install an offline English voice on this device.'))
  }
 })
 function cancel(){
  operation++
  if(port)port.postMessage('stop')
  if(utterance){speechSynthesis.cancel();utterance=null}
  if(reply){reply.ok();reply=null}
  if(worker){worker.terminate();worker=null}
 }
 function say(text,rate){
  return new Promise((ok,fail)=>{
   if(port){
    const id=++serial;reply={id,ok,fail}
    port.postMessage(JSON.stringify({id,text,rate}));return
   }
   if(!window.speechSynthesis)throw Error('Speech is unavailable on this device.')
   const u=utterance=new SpeechSynthesisUtterance(text)
   const voices=speechSynthesis.getVoices()
   if(!voices.length)throw Error('No local English voice is ready. Check voice settings and retry.')
   const voice=voices.find(v=>v.localService&&/^en/i.test(v.lang))
   if(!voice&&voices.length)throw Error('Install a local English voice for narration.')
   if(voice)u.voice=voice
   u.lang=voice?.lang||'en-US';u.rate=rate
   u.onend=()=>ok();u.onerror=()=>fail(Error('Speech failed. Check your device voices.'))
   speechSynthesis.speak(u)
  })
 }
 async function read(img,t){
  img.loading='eager';await img.decode()
  if(t!==operation)return ''
  const scale=Math.min(1,1700/Math.max(img.naturalWidth,img.naturalHeight))
  const canvas=document.createElement('canvas')
  canvas.width=img.naturalWidth*scale;canvas.height=img.naturalHeight*scale
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  if(!window.Tesseract){
   loader??=new Promise((ok,fail)=>{
    const s=document.createElement('script');s.src='/tesseract.min.js';s.onload=ok
    s.onerror=()=>{loader=null;fail(Error('OCR package unavailable.'))};document.head.append(s)
   })
   await loader
  }
  if(t!==operation)return ''
  if(!worker){
   const w=await Tesseract.createWorker('eng',1,{workerPath:location.origin+'/worker.min.js',corePath:location.origin+'/tesseract-core-lstm.wasm.js',langPath:location.origin,workerBlobURL:false,cacheMethod:'none'})
   if(t!==operation){w.terminate();return ''}
   worker=w;await worker.setParameters({tessedit_pageseg_mode:'11'})
  }
  if(t!==operation)return ''
  const {data}=await worker.recognize(canvas)
  return data.text.trim().replace(/\s+/g,' ').slice(0,10000)
 }
 async function narrate(img,rate,note,finished){
  cancel()
  const t=operation
  try{
   note.textContent='Reading English text on this device…'
   const text=await read(img,t)
   if(t!==operation)return
   if(!text){note.textContent='No English text detected on this page.';return}
   note.textContent='Narrating this page'
   for(const part of text.match(/.{1,180}(?:\s+|$)|.{1,180}/g)){
    if(t!==operation)return
    await say(part,rate)
   }
   if(t===operation)note.textContent=''
  }catch(e){if(t===operation)note.textContent=e.name==='SecurityError'?'This source blocks local text recognition.':e.message||'Page unavailable for narration.'}
  finally{if(t===operation){cancel();finished()}}
 }
 function mount(box,content,currentPage,advance){
  dispose?.()
  const top=document.createElement('div')
  top.className='reader440';top.innerHTML='<button type="button">Auto-scroll</button><select aria-label="Scroll speed"><option value="20">Slow</option><option value="40" selected>Normal</option><option value="75">Fast</option></select><button type="button">Narrate</button><select aria-label="Voice speed"><option value=".8">0.8×</option><option value="1" selected>1×</option><option value="1.3">1.3×</option></select><span role="status"></span>'
  if(advance)box.before(top);else content.prepend(top)
  const [auto,speed,voice,rate,note]=top.children
  let frame=0,reading=false
  const img=()=>currentPage?currentPage():[...content.querySelectorAll('img')].find(x=>x.getBoundingClientRect().bottom>top.getBoundingClientRect().bottom+25)
  function reset(){
   if(frame)cancelAnimationFrame(frame)
   frame=0;reading=false;cancel();voice.textContent='Narrate';auto.textContent='Auto-scroll';note.textContent=''
  }
  voice.onclick=()=>{
   const page=img(),was=reading;reset();if(was||!page)return
   reading=true;voice.textContent='Stop voice'
   narrate(page,Number(rate.value),note,()=>{reading=false;voice.textContent='Narrate'})
  }
  auto.onclick=()=>{
   const was=frame;reset();if(was)return
   if(advance)box.classList.add('roll440')
   else if(box.scrollTop+box.clientHeight>=box.scrollHeight-1)box.scrollTop=0
   let pos=box.scrollTop,last=performance.now(),end=0
   auto.textContent='Pause scroll'
   function step(now){
    if(!top.isConnected||box.hidden||document.hidden)return reset()
    const page=img()
    if(!page||page.complete)pos+=Math.min(80,now-last)*Number(speed.value)/1000
    last=now;box.scrollTop=pos
    if(box.scrollTop+box.clientHeight>=box.scrollHeight-1&&(!page||page.complete)){
     end=end||now
     if(now-end>Math.max(900,160000/Number(speed.value))){
      if(!advance?.())return reset()
      pos=end=0;box.scrollTop=0
     }
    }else end=0
    frame=requestAnimationFrame(step)
   }
   frame=requestAnimationFrame(step)
  }
  top.onclick=e=>e.stopPropagation()
  const interrupt=e=>{if(!top.contains(e.target))reset()}
  for(const e of ['wheel','touchstart','pointerdown'])box.addEventListener(e,interrupt,{passive:true})
  dispose=()=>{
   reset();top.remove();box.classList.remove('roll440')
   for(const e of ['wheel','touchstart','pointerdown'])box.removeEventListener(e,interrupt)
   dispose=null
  }
  return reset
 }
 window.AfoReader={mount,narrate,cancel,close:()=>dispose?.()}
 window.addEventListener('pagehide',cancel)
})()
