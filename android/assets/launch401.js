'use strict';
const el=id=>document.getElementById(id);
const icons={
 home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
 library:'M4 4V20M9 4V20M14 5L20 20',
 gear:'M3 8H11M17 8H21M3 16H7M13 16H21M11 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M7 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
 wifi:'M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20h.1',
 server:'M4 3H20Q21 3 21 5V9Q21 11 19 11H5Q3 11 3 9V5Q3 3 4 3ZM5 14H19Q21 14 21 16V19Q21 21 19 21H5Q3 21 3 19V16Q3 14 5 14ZM7 7H8M7 17.5H8',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15 21 21',
 play:'M6 4 20 12 6 20Z',plus:'M12 4V20M4 12H20',tick:'M4 12 10 18 20 6',left:'M14 6 8 12 14 18',right:'M10 6 16 12 10 18',arrow:'M4 12H20M13 5 20 12 13 19',
 power:'M12 3V12M6 6A9 9 0 1 0 18 6',gauge:'M3 18A10 10 0 1 1 21 18ZM12 15 17 9',
 cast:'M3 8V5Q3 4 5 4H19Q21 4 21 6V18Q21 20 19 20H15M3 12Q11 12 11 20M3 16Q7 16 7 20M3 20h.1',
 globe:'M21 12A9 9 0 1 0 3 12A9 9 0 1 0 21 12M3 12H21M12 3Q3 12 12 21Q21 12 12 3',
 folder:'M3 5H10L12 7H21V20H3Z'
}
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="'+(name==='play'?'currentColor':'none')+'"><path d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)))
const picks=[['Demon Slayer','Anime',2019],['Forrest Gump','Movies',1994],['Breaking Bad','TV',2008],['One Piece','Anime',1999],['Interstellar','Movies',2014],['Sherlock','TV',2010],['Inception','Movies',2010],['Naruto','Anime',2002],['Stranger Things','TV',2016],['The Matrix','Movies',1999]]
const names=['Pulse','Nebula','Midnight','Prism']
let feature=0,tab='home',my=[],busy=false,notice
try{my=JSON.parse(localStorage.getItem('my401')||'[]').filter(i=>Number.isInteger(i)&&picks[i])}catch{}
function page(name){
 if(!el(name))return
 tab=name;document.querySelectorAll('main section').forEach(n=>n.hidden=n.id!==tab)
 document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('active',n.dataset.tab===tab))
 window.scrollTo(0,0)
}
function launch(action,q=''){
 if(busy)return
 busy=true;setTimeout(()=>busy=false,650)
 location.href='https://launcher.invalid/do/'+action+'?q='+encodeURIComponent(q)
}
const ids433=["tt9335498","tt0109830","tt0903747","tt0388629","tt0816692","tt1475582","tt1375666","tt0409591","tt4574334","tt0133093"]
const artwork433=el('covers433')
artwork433.checked=localStorage.getItem('covers433')!=='off'
artwork433.onchange=()=>{localStorage.setItem('covers433',artwork433.checked?'on':'off');view(feature)}
function art(node,i){
 const banner=node.id==='sky',slot=banner?node:node.querySelector('.sky')
 slot.textContent=''
 if(!artwork433.checked)return
 const img=new Image()
 img.alt='';img.decoding='async';img.loading=banner?'eager':'lazy'
 img.onerror=()=>img.remove()
 img.src='/covers/'+(banner?'backdrop':'poster')+'/'+ids433[i]
 slot.append(img)
}
function rail(node,ids){
 node.textContent=''
 ids.forEach(i=>{
 const [title,type,year]=picks[i],b=document.createElement('button')
 b.className='poster';b.innerHTML='<span class="sky"></span><b>'+title+'</b><em>'+type+' · '+year+'</em>'
 art(b,i);b.onclick=()=>launch('watch',i);node.appendChild(b)
 })
 if(!ids.length)node.innerHTML='<em>Add a featured title to My list to see it here.</em>'
}
function view(i){
 feature=(i+picks.length)%picks.length
 const [title,kind,year]=picks[feature]
 el('headline').textContent=title
 el('type').textContent=(kind==='Movies'?'Movie':kind==='TV'?'TV series':kind).toUpperCase()+'   /   '+year
 el('play').setAttribute('aria-label','Play '+title)
 art(el('sky'),feature)
 const active=my.includes(feature)
 el('save').innerHTML=icon(active?'tick':'plus')+(active?'Saved':'My list')
 el('save').setAttribute('aria-pressed',active)
 rail(el('picks'),[1,2,3,7,4,5,0,6,8,9].filter(j=>j!==feature))
 rail(el('saved'),my)
}
el('prev').onclick=()=>view(feature-1);el('next').onclick=()=>view(feature+1)
el('more').onclick=()=>{const n=el('picks');n.scrollTo({left:n.scrollLeft+n.clientWidth+6>=n.scrollWidth?0:n.scrollLeft+n.clientWidth*.9,behavior:'smooth'})}
el('play').onclick=()=>launch('watch',feature)
el('save').onclick=()=>{
 my=my.includes(feature)?my.filter(i=>i!==feature):[feature,...my]
 try{localStorage.setItem('my401',JSON.stringify(my))}catch{}
 view(feature)
}
let finger
el('billboard').addEventListener('touchstart',e=>finger=e.touches[0].clientX,{passive:true})
el('billboard').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-finger;if(Math.abs(dx)>70)view(feature+(dx>0?-1:1))},{passive:true})
el('find').onsubmit=e=>{e.preventDefault();const term=el('term').value.trim();if(term)launch('search',term);else el('term').focus()}
;['All','Movies','TV','Anime','Manga','Music'].forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;b.className=i?'':'active'
 b.onclick=()=>launch('category',['All','Movie','Series','Anime','Manga','Music'][i])
 el('kinds').appendChild(b)
})
document.querySelectorAll('[data-go]').forEach(n=>n.onclick=()=>launch(n.dataset.go))
document.querySelectorAll('[data-tab]').forEach(n=>n.onclick=()=>page(n.dataset.tab))
function theme(name){
 document.body.className=names.includes(name)?name:'Pulse'
 Array.from(el('palette').children).forEach(b=>b.setAttribute('aria-pressed',b.textContent===document.body.className))
}
names.forEach(name=>{
 const b=document.createElement('button');b.className='mini';b.textContent=name
 b.onclick=()=>{theme(name);try{localStorage.setItem('theme401',name)}catch{}}
 el('palette').appendChild(b)
})
function update(s){
 const sharing=s.detail||s.lan
 const urls=(s.detail||'').split('\n').filter(x=>x.startsWith('https://'))
 window.afoLinks.show(el('home').querySelector('.host-links'),s.starting?null:{ip:urls[0]||s.lan,name:urls[1]})
 const shortcut=el('home').querySelector('.pair [data-tab=server]')
 shortcut.lastChild.textContent=sharing?'Server overview':'Host on Wi-Fi'
 const name=s.starting?'Starting':sharing?'Hosting':s.up?'Running':'On device'
 el('badge').classList.toggle('live',!!s.up)
 el('badge').querySelector('span').textContent=name
 el('serverTag').textContent=(s.starting?'STARTING':s.detail?'ONLINE · HTTPS':s.lan?'ONLINE · HTTP':s.up?'LOCAL ONLY':'READY')+'   /   ANDROID'
 el('address').textContent=s.starting?'Preparing encrypted sharing…':s.detail?s.detail.split('\n')[0]:s.lan|| (s.up?'Only this device can connect':'Share your library over Wi-Fi')
 const setup=s.ownerReady===false&&!sharing&&!s.starting
 el('host').innerHTML=icon('wifi')+(s.starting?'Cancel hosting':sharing?'Stop sharing':setup?'Set up server':'Host on Wi-Fi')
 el('hostGuide').textContent=setup?'First time? Set an admin password on this phone, then return here to start Wi-Fi hosting.':'Viewers use a profile created here in Browse & play → Sign in → Create profile. Only a PC host issues 8-digit codes.'
 el('host').onclick=()=>launch(s.lan?'legacy':'host')
 el('details').hidden=!s.detail||s.starting;el('cert').textContent=s.detail
 el('fault').hidden=!s.error;el('fault').textContent=s.error
 el('stop').hidden=!s.up
 el('legacy').disabled=!!s.detail;el('legacy').textContent=s.lan?'Turn off legacy sharing':'Legacy Wi-Fi sharing · HTTP'
 el('counts').textContent=s.library
 el('notify').hidden=!s.notify;el('usb').hidden=!s.usb
}
view(0);page('home');theme('Pulse')
try{theme(localStorage.getItem('theme401'))}catch{}

