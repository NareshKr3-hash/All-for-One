'use strict'
;(()=>{
 const body=document.body
 const app=!!document.querySelector('#centralPanel'),tv=!!document.querySelector('#library #grid')
 body.classList.add(app?'app331':tv?'browser331':'welcome331')
 const names=['Nebula','Prism','Midnight','Pulse']
 const css=document.createElement('style')
 css.textContent=`body[data-look="Nebula"]{--base:#0e0d20;--panel:#1c1936;--hi:#d0c2ff;--wash:#382c69;--paint:linear-gradient(120deg,#6a51ba,#8356bf);--round:26px;--ink:#c1b9de}
body[data-look="Prism"]{--base:#101014;--panel:#22222c;--hi:#94baff;--wash:#242534;--paint:linear-gradient(108deg,#255be1,#6547db);--round:18px;--ink:#c7cadb}
body[data-look="Midnight"]{--base:#060e1c;--panel:#10213a;--hi:#7accff;--wash:#123262;--paint:linear-gradient(115deg,#144bb1,#1865e6);--round:17px;--ink:#b8cde6}
body[data-look="Pulse"]{--base:#252232;--panel:#181624;--hi:#ff91cb;--wash:#542444;--paint:linear-gradient(110deg,#9228bf,#ca166a 66%,#bb4d22);--round:13px;--ink:#dfc3d6}
body[data-look]{background:radial-gradient(ellipse at 80% 0,var(--wash),transparent 74vh),var(--base);color:#fbfaff;accent-color:var(--hi);--accent:var(--hi);--mint:var(--hi)}
body[data-look] header,body[data-look] header b,body[data-look] small,body[data-look] #grid small,body[data-look] #centralList small,body[data-look] #centralPanel summary b,body[data-look] #internet summary,body[data-look] #centralList .like32{color:var(--hi)}
body[data-look] .brand{color:white}
body[data-look] header button,body[data-look] nav button,body[data-look] #pcPin,body[data-look] #internet #internetFind,body[data-look] #internetTabs button,body[data-look] a.secondary,body[data-look] #bar button{color:#f2f3ff;background:var(--panel);border:1px solid #ffffff21}
body[data-look] #grid button,body[data-look] #centralList button[data-category],body[data-look] #central280 #centralPanel,body[data-look] article,body[data-look] #pcJoin,body[data-look] dialog{background:var(--panel);color:white;border-radius:var(--round);border:1px solid #ffffff1c}
body[data-look] #centralList button[data-category]{padding:10px;min-height:168px}
body[data-look] #centralPanel summary,body[data-look] p,body[data-look] footer,body[data-look] #centralList span:not(.art330){color:var(--ink)}
body[data-look] button.active,body[data-look] nav button.active,body[data-look] #internetTabs button.active,body[data-look] #internetTabs button[aria-pressed=true],body[data-look] #internet #liveGo,body[data-look] .hero260 button.primary,body[data-look] .primary,body[data-look] #centralConnect,body[data-look] #connect,body[data-look] article a:not(.secondary),body[data-look] #grid button:focus-visible,body[data-look] #watch330 div,body[data-look] #saveLook{background:var(--paint)!important;color:#fff!important;border-color:transparent}
body[data-look] #grid button:hover,body[data-look] #centralList button:hover{border-color:var(--hi)}
body[data-look] #watch330 div{filter:brightness(1.45)}
body[data-look] input[type=range],body[data-look] input[type=checkbox]{accent-color:var(--hi)}
body[data-look] button:focus-visible,body[data-look] a:focus-visible{outline:3px solid var(--hi);outline-offset:2px}
body[data-look] #deck260 .hero260{border-radius:var(--round);border-color:#ffffff25}
body[data-look] .art330{border-radius:calc(var(--round) * .66)}
body[data-look="Nebula"] .art330{filter:saturate(.68);box-shadow:0 5px 18px #8e70ff2e}
body[data-look="Nebula"] #centralList button[data-category]{width:195px}
body[data-look="Nebula"] #deck260 .hero260{box-shadow:0 4px 27px #a782ff32}
body[data-look="Prism"] #centralList button[data-category]{width:224px}
body[data-look="Prism"] #centralList .art330{height:119px}
body[data-look="Prism"] #deck260 .hero260{min-height:300px}
body[data-look="Pulse"] #centralList button[data-category]{display:grid;grid-template-columns:62px 1fr;min-height:87px;width:243px;align-content:center;gap:2px 8px}
body[data-look="Pulse"] #centralList .art330{grid-row:1/4;height:62px;margin:0;align-self:center}
body[data-look="Pulse"] #centralList .art330:after{width:50px;height:50px}
body[data-look="Pulse"] #watch330 div{background:linear-gradient(90deg,#a42bfe,#ff3487,#ffa544)!important}
body[data-look] #lookButton{font:600 14px system-ui;display:inline-flex;align-items:center;gap:9px;border-radius:24px;padding:10px 15px;cursor:pointer;letter-spacing:0;white-space:nowrap}
#lookButton:before{content:"";background:var(--paint);width:16px;height:16px;border-radius:50%;border:2px solid var(--hi)}
body[data-look] dialog#looks{position:fixed;inset:0;width:min(94vw,460px);height:fit-content;max-height:91vh;margin:auto;padding:22px;overflow:auto;box-shadow:0 24px 110px #0009;font:16px system-ui;text-align:left;z-index:1000}
#looks:not([open]){display:none}
#looks::backdrop{background:#0405159c}
#looks h2{font-size:24px;margin:0;letter-spacing:-.6px}
#looks p{font:14px/1.45 system-ui;max-width:none;margin:7px 0 16px}
#looks .choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#looks button{font:600 15px system-ui;letter-spacing:0;background:#ffffff08;border:1px solid #ffffff30;border-radius:15px;padding:12px;color:white;cursor:pointer;min-width:0}
#looks .choices button{position:relative;text-align:left;padding:7px 7px 10px;overflow:hidden}
#looks .choices button[aria-pressed=true]{border-color:var(--hi);box-shadow:0 0 0 1px var(--hi)}
#looks .choices button[aria-pressed=true]:after{content:"✓";position:absolute;right:10px;bottom:10px;color:var(--hi)}
#looks .choices span{display:block;height:84px;position:relative;overflow:hidden;border-radius:10px;margin-bottom:8px;isolation:isolate}
#looks .choices span svg,#library #feature331 svg{position:absolute;inset:0;width:100%;height:100%;z-index:-2}
#looks .foot331{display:flex;gap:12px;margin-top:20px}
#looks .foot331 button{flex:1}
body[data-look] #feature331{position:relative;isolation:isolate;overflow:hidden;border-radius:var(--round);border:1px solid #ffffff22;padding:clamp(20px,3vw,44px);text-align:left;width:100%;background:var(--panel);color:#fff;display:flex;align-items:flex-start;justify-content:center;flex-direction:column;gap:12px;min-height:240px;margin-bottom:22px}
#feature331:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#050818ee,transparent 97%)}
#feature331 strong{font-size:clamp(24px,3vw,52px);max-width:85%;line-height:1.1;overflow-wrap:anywhere;letter-spacing:-.035em}
#feature331 span{font:600 16px system-ui;border-radius:24px;background:var(--paint);padding:12px 23px}
body[data-look] #feature331 small{color:white;font-size:13px}
body[data-look] #feature331[hidden]{display:none}
body[data-look] #library h1{font-size:clamp(27px,3vw,50px);margin:26px 0 12px}
body[data-look] #library nav{margin:22px 0}
body[data-look] #library nav button{font-size:clamp(13px,1.15vw,19px);border-radius:22px}
body[data-look] #grid button{min-width:0;font-size:clamp(15px,1.35vw,23px);min-height:0}
body[data-look] #grid small{font-size:clamp(10px,.85vw,15px)}
body[data-look="Pulse"] #grid button{display:grid;grid-template-columns:78px minmax(0,1fr);gap:5px 14px;align-content:center;align-items:center}
body[data-look="Pulse"] #grid .art330{grid-row:1/3;margin:0;height:78px}
body[data-look="Pulse"] #grid small{margin:0}
@media(min-width:961px){
body[data-look].browser331{padding:4vh 5vw;font-size:clamp(16px,1.3vw,22px)}
body[data-look].browser331 #grid{grid-template-columns:repeat(4,minmax(0,1fr))}
body[data-look="Pulse"].browser331 #grid{grid-template-columns:repeat(3,minmax(0,1fr))}
body[data-look="Midnight"] #library{position:relative;padding-left:208px}
body[data-look="Midnight"] #library nav{position:absolute;top:0;left:0;display:grid;width:180px;margin:0;gap:12px}
body[data-look="Midnight"] #library nav button{text-align:left;border-radius:13px}
body[data-look="Midnight"] #grid{grid-template-columns:repeat(3,minmax(0,1fr))}
body[data-look="Prism"] #feature331{min-height:340px}
body[data-look="Nebula"] #feature331{box-shadow:0 8px 32px #ac91ff21}
}
@media(max-width:960px){
body[data-look="Pulse"] #grid{grid-template-columns:1fr}
body[data-look] #feature331{min-height:188px}
body[data-look] #feature331 small{font-size:11px}
body[data-look] header{flex-wrap:wrap;gap:10px}
body[data-look] #lookButton{font-size:13px;padding:8px 12px}
}
body[data-look].app331 header{background:var(--base);height:auto;min-height:80px;flex-wrap:wrap}
body[data-look].app331 header .brand{width:100%;justify-content:flex-start}
body[data-look].app331 #lookButton{margin-left:auto}
@media(max-width:1000px){
body[data-look].app331 header nav{background:var(--panel);border-color:#ffffff18}
body[data-look].app331 header nav button{border:none;background:transparent}
body[data-look="Prism"].app331 header nav{width:96%;left:2%;bottom:9px;border-radius:25px;box-shadow:0 8px 22px #0007}
body[data-look="Pulse"].app331 header nav button.active{background:transparent!important;color:var(--hi)!important}
}
@media(max-width:390px){body[data-look].app331 header{padding:10px 4px}body[data-look].app331 header .brand{font-size:16px;gap:6px}}
@media(max-height:520px){#looks .choices span{height:32px}#looks .foot331{margin-top:10px}body[data-look] dialog#looks{padding:14px}}
`
 document.head.appendChild(css)
 
let seq=0
const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
function art(k){
 const id='a'+seq++,p=[['#1d124b','#a38cff','#ffd9f4'],['#2d0b6d','#f23064','#ffb55b'],['#021938','#136dcd','#69f9ff'],['#290a46','#c90c72','#ffb23d'],['#531841','#ed6846','#ffda70'],['#103559','#2792b0','#cdf0d9']][k]
 const rand=i=>Math.abs(Math.sin(i*453.12+k)*245.5)%1
 const stars=many(95,i=>'<circle cx="'+rand(i+1)*800+'" cy="'+rand(i+240)*190+'" r="'+(rand(i+120)*1.3)+'" fill="white" opacity=".7"/>')
 const mountain=many(4,j=>'<path fill="'+['#352253','#1d193a','#10142b','#080d1d'][j]+'" opacity="'+(.44+j*.15)+'" d="M0 350 '+many(81,i=>'L'+i*10+' '+(178+j*33+Math.sin(i*.17+j*4)*26+Math.sin(i*.36+2*j)*10-rand(i*4+j)*14))+'V350Z"/>')
 const skyline=many(42,i=>{const h=Math.floor(40+rand(i+90)*130);return '<g transform="translate('+i*20+' '+(310-h)+')"><path fill="#0c0b2a" d="M0 0H18V200H0Z"/><rect x="1" width="2" height="'+h+'" fill="'+p[1]+'"/>'+many(Math.floor(h/8),j=>'<rect x="'+(j%2?5:11)+'" y="'+(j*8+3)+'" width="4" height="2" fill="'+p[2]+'" opacity="'+rand(j+i)+'"/>')+'</g>'})
 const orb='<circle cx="536" cy="135" r="178" fill="url(#g'+id+')"/><circle cx="536" cy="135" r="'+(k===1?103:63)+'" fill="url(#m'+id+')"/>'
 const rings=many(9,i=>'<ellipse cx="536" cy="143" rx="'+(146+i*13)+'" ry="'+(16+i*2)+'" transform="rotate(-21 536 143)" stroke="'+p[2]+'" stroke-width="2" fill="none" opacity="'+(.95-i*.09)+'"/>')
 const waves=many(38,i=>'<path d="M-40 '+(180+i*5)+' Q190 '+(390-i*5)+' 420 '+(160+i*3)+' T850 '+(150+i*5)+'" fill="none" stroke="'+p[2]+'" stroke-width="1.6" opacity="'+(.84-i*.02)+'"/>')
 return '<svg class="art" viewBox="0 0 800 350" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="'+id+'" x2=".3" y2="1"><stop stop-color="'+p[0]+'"/><stop offset=".68" stop-color="'+p[1]+'"/><stop offset="1" stop-color="'+p[0]+'"/></linearGradient><linearGradient id="m'+id+'" x2=".4" y2="1"><stop stop-color="'+p[2]+'"/><stop offset="1" stop-color="'+(k===1?p[0]:p[1])+'"/></linearGradient><radialGradient id="g'+id+'"><stop stop-color="'+p[2]+'" stop-opacity=".8"/><stop offset="1" stop-color="'+p[2]+'" stop-opacity="0"/></radialGradient></defs><rect width="800" height="350" fill="url(#'+id+')"/>'+stars+orb+(k===1?rings:k===2?waves:k===3?skyline:mountain)+'</svg>'
}

 const toggle=document.createElement('button')
 toggle.type='button';toggle.id='lookButton';toggle.textContent='Themes'
 toggle.setAttribute('aria-haspopup','dialog')
 document.querySelector(app?'header .brand':'header').appendChild(toggle)
 const box=document.createElement('dialog')
 box.id='looks';box.setAttribute('aria-labelledby','lookTitle')
 box.innerHTML='<h2 id="lookTitle">Choose a theme</h2><p id="lookInfo"></p><div class="choices"></div><div class="foot331"><button type="button" id="cancelLook">Cancel</button><button type="button" id="saveLook">Save theme</button></div>'
 body.appendChild(box)
 const info=box.querySelector('p'),buttons=[]
 let key='',saved='Midnight',pending=saved
 function select(n){
  pending=n;body.dataset.look=n
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(names[i]===n)))
  toggle.title='Theme · '+n
  const feature=document.querySelector('#feature331')
  if(feature)feature.querySelector('svg').outerHTML=art(names.indexOf(n))
 }
 function restore(){
  const id=app&&window.profile320?.id()
  const localUser=app&&typeof profile==='string'&&profile
  const next='afo.theme.1.'+(!app?'browser':id?'central.'+id:localUser?'phone.'+localUser:'guest')
  if(next===key)return
  key=next;saved='Midnight'
  try{const val=localStorage.getItem(key);if(names.includes(val))saved=val}catch{}
  if(box.hasAttribute('open'))closePicker()
  select(saved)
  info.textContent='Preview a style. '+(app?(id||localUser?'Saved for this profile on this device.':'Saved for guests on this device.'):'Saved in this browser for this server address.')
 }
 function closePicker(){
  select(saved)
  if(box.close)box.close();else box.removeAttribute('open')
  toggle.focus()
 }
 names.forEach((name,i)=>{
  const b=document.createElement('button');b.type='button'
  b.innerHTML='<span aria-hidden="true">'+art(i)+'</span>'+name
  b.onclick=()=>select(name)
  buttons.push(b);box.querySelector('.choices').appendChild(b)
 })
 toggle.onclick=()=>{
  restore()
  if(box.showModal)box.showModal();else box.setAttribute('open','')
  buttons[names.indexOf(saved)].focus()
 }
 box.oncancel=e=>{e.preventDefault();closePicker()}
 box.querySelector('#cancelLook').onclick=closePicker
 box.querySelector('#saveLook').onclick=()=>{
  try{localStorage.setItem(key,pending)}catch{
   info.textContent='Storage is unavailable. This choice lasts until you reload.'
   saved=pending;box.querySelector('#cancelLook').textContent='Close';return
  }
  saved=pending;closePicker()
 }
 box.onkeydown=e=>{
  e.stopPropagation()
  const all=Array.from(box.querySelectorAll('button')),i=all.indexOf(document.activeElement)
  if(['GoBack','Escape','Backspace'].includes(e.key)){e.preventDefault();closePicker();return}
  const move={ArrowRight:1,ArrowLeft:-1,ArrowDown:2,ArrowUp:-2}[e.key]
  if(move){e.preventDefault();all[(i+move+6)%6].focus()}
 }
 if(tv){
  const f=document.createElement('button')
  f.type='button';f.id='feature331';f.hidden=true
  f.innerHTML=art(2)+'<small></small><strong></strong><span></span>'
  document.querySelector('#library #grid').before(f)
  window.feature331=(row,b)=>{
   f.hidden=!row;f.onclick=null
   if(!row)return
   f.querySelector('small').textContent=(row.sample?'SAMPLE   /   ':'')+row.kind.toUpperCase()
   f.querySelector('strong').textContent=row.title
   f.querySelector('span').textContent=row.type==='image'?'Read now':row.type==='audio'?'Listen now':'▶  Play now'
   f.onclick=()=>b.click()
  }
 }
 restore()
 if(app)new MutationObserver(restore).observe(document.getElementById('account'),{childList:true,characterData:true,subtree:true})
 window.addEventListener('storage',e=>{if(e.key===key&&!box.hasAttribute('open')){key='';restore()}})
})()

