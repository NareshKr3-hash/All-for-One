// Installed only in the dedicated Windows WebView. No native bridge or site permissions.
;(()=>{
 'use strict'
 const owner='http://127.0.0.1:8878'
 // Only the installed WebView has a helper inside MoonFlix's own frame.
 if(window===top&&location.origin===owner&&location.pathname==='/'){
  window.afoNativeMenu=true
  return
 }
 const moon=location.origin==='https://player.moonflix.website'
 if(window===top||window.parent!==top||location.ancestorOrigins?.[0]!==owner)return
 if(!moon&&location.origin!=='https://cinesrc.st')return

 const skipped=new WeakSet()
 let mirror=false
 const label=e=>(e.innerText||e.textContent||e.getAttribute('aria-label')||e.title||'').replace(/\s+/g,' ').trim()
 function enabled(e){
  if(!e.isConnected||e.closest('a,form,[hidden],[inert],[aria-disabled="true"],[disabled],.disabled')||!e.getClientRects().length)return false
  const s=getComputedStyle(e)
  if(s.visibility!=='visible'||s.pointerEvents==='none'||Number(s.opacity)===0)return false
  const b=e.getBoundingClientRect()
  if(b.width<10||b.height<10||b.width>360||b.height>110)return false
  const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
  return !!hit&&e.contains(hit)
 }
 // Read the provider's actual options, including its selected server. Only the
 // dedicated Windows viewer loads this helper inside the provider frame.
 function serverButtons(){
  return Array.from(document.querySelectorAll('#server-picker-menu .embed-server-options button.embed-server-option'))
   .filter(b=>!b.closest('a,form')&&!b.disabled&&b.getAttribute('aria-disabled')!=='true').slice(0,32)
 }
 function serverName(b){
  return (b.querySelector('span:not(.embed-server-check)')?.textContent||b.textContent||'')
   .replace(/^[\s✓✔]+/,'').trim().slice(0,60)
 }
 let lastList=''
 function report(force=false){
  const names=serverButtons().map(b=>({name:serverName(b),selected:b.getAttribute('aria-pressed')==='true'}))
  const key=JSON.stringify(names)
  if(force||key!==lastList){
   lastList=key
   parent.postMessage({type:'afo:moon-list',names},owner)
  }
  const active=mirror&&names.length>0&&!document.fullscreenElement
  document.documentElement.toggleAttribute('data-afo-servers',active)
  const menu=document.getElementById('server-picker-menu')
  if(active&&menu&&!menu.classList.contains('hidden')&&menu.getClientRects().length){
   const close=menu.querySelector('button.embed-server-menu-close')
   if(close&&!close.closest('a,form'))close.click()
  }
 }
 function scan(){
  if(document.hidden||!document.body)return
  if(moon)report()
  const targets=new Set(document.querySelectorAll('button,[role=button],.jw-skip,.vjs-skip-ad-button,[class*="skip" i],[id*="skip" i]'))
  // Some players draw controls as unlabelled elements with a text child.
  const text=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  for(let node=text.nextNode();node;node=text.nextNode()){
   if(!/^skip ad/i.test(node.nodeValue.trim()))continue
   const e=node.parentElement
   if(!e||e.closest('script,style,a,form'))continue
   const button=e.closest('button,[role=button]')
   if(button)targets.add(button)
   else if(getComputedStyle(e).cursor==='pointer')targets.add(e)
  }
  // Never click the ad itself, a link, a disabled control, or a countdown.
  for(const e of targets){
   if(e.closest('a,form')||e.parentElement?.closest('button,[role=button]'))continue
   if(!/^skip (?:ad|ads|advertisement)\s*[▶►⏭|>]*$/i.test(label(e))){skipped.delete(e);continue}
   if(skipped.has(e))continue
   if(!e.matches('button,[role=button],.jw-skip,.vjs-skip-ad-button')&&getComputedStyle(e).cursor!=='pointer')continue
   if(!enabled(e))continue
   skipped.add(e)
   e.click()
   return
  }
 }
 if(moon){
  const style=document.createElement('style')
  style.textContent='html[data-afo-servers] :is(.server-frame-choose,.server-picker-wrapper,#server-picker-menu,button[aria-controls="server-picker-menu"]){visibility:hidden!important;pointer-events:none!important}'
  document.addEventListener('DOMContentLoaded',()=>{document.head?.append(style);report(true)},{once:true})
  addEventListener('message',event=>{
   if(event.source!==parent||event.origin!==owner)return
   const d=event.data
   if(d?.type==='afo:moon-query')report(true)
   if(d?.type==='afo:moon-mirror'){mirror=d.visible===true;report()}
   if(d?.type==='afo:moon-select'&&Number.isInteger(d.index)){
    const button=serverButtons()[d.index]
    if(button&&d.name===serverName(button)&&button.getAttribute('aria-pressed')!=='true')button.click()
    report(true)
   }
  })
  document.addEventListener('fullscreenchange',()=>report())
 }
 setInterval(scan,500)
})()
