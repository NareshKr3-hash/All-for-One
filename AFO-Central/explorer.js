'use strict';
(()=>{
const by=id=>document.getElementById(id),q=s=>document.querySelector(s)
const guest=!!by('grid'),tv=guest&&screenMode==='TV',phone=guest&&screenMode==='Phone or tablet'
const input=by(guest?'findTV':'query'),go=by(guest?'searchTV':'lookup29'),grid=by(guest?'grid':'library29'),nav=q('nav')
const labels=['All','Movie','Series','Anime','Manga','Music']
const picks=[['Demon Slayer','Anime',2019],['Forrest Gump','Movie',1994],['Breaking Bad','Series',2008],['One Piece','Anime',1999],['Interstellar','Movie',2014],['Sherlock','Series',2010],['Inception','Movie',2010],['Naruto','Anime',2002],['Stranger Things','Series',2016],['The Matrix','Movie',1999]]
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const covers=["tt9335498","tt0109830","tt0903747","tt0388629","tt0816692","tt1475582","tt1375666","tt0409591","tt4574334","tt0133093"]
let revision433=0
function art(i,large=false){
 if(!covers[i])return ''
 const path=(guest?'/tv':'')+'/covers/'+(large?'backdrop':'poster')+'/'+covers[i]+'?v='+revision433
 return '<span class="illustration actual"><img decoding="async" loading="'+(large?'eager':'lazy')+'" alt="" src="'+path+'"></span>'
}
document.addEventListener('error',e=>{if(e.target.matches?.('.actual img'))e.target.remove()},true)
const B=(k,t,cl='')=>'<button data-x="'+k+'" class="x '+cl+'">'+t+'</button>'
const brand='<div class="brand"><img src="/helmet.png">All for One</div>'
const root=guest?by('library'):q('main')
const home=document.createElement('section'),rail=document.createElement('aside'),dialog=document.createElement('dialog'),tabs=document.createElement('div')
rail.id='rail';tabs.id='tabs';dialog.id='sheet';home.className='shelf'
const bar=input.parentNode,head=q('header')
if(!guest){by('manage').hidden=true;by('openDevices').hidden=true;q('main>h1').hidden=true;q('main>p:last-child').hidden=true;by('refresh').textContent='↻';by('mediaArea').before(nav)}
else{q('#library h1').hidden=true;head.querySelector('b').hidden=true;by('leave').textContent='Disconnect'}
const libraryTitle=document.createElement('h2');libraryTitle.textContent='Your library'
grid.before(libraryTitle);root.prepend(head);head.prepend(bar)
head.insertAdjacentHTML('beforeend',B('profile','Profiles'))
go.textContent='Search';input.placeholder='Search all titles'
root.insertBefore(home,head.nextSibling)
const connectionCard=document.createElement('div')
if(!guest){
 connectionCard.className='host-links';connectionCard.hidden=true;connectionCard.dataset.pairLink='1'
 root.insertBefore(connectionCard,home)
 window.afoLinks.refresh(connectionCard)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.afoLinks.refresh(connectionCard)})
}
document.body.append(dialog)
root.prepend(rail);root.append(tabs)
const api=async data=>guest?post('viewer',data):fetch('/viewer',{keepalive:true,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,provider:viewer.session||''})})
const userKey=()=>location.origin+'-afo-'+(viewer.id||'guest')
let viewer={},area='Home',pos=0,localFiles=[],activeKind='All',featured=0
function get(k,def=[]){try{return JSON.parse(localStorage.getItem(userKey()+k))??def}catch{return def}}
function save(k,v){try{localStorage.setItem(userKey()+k,JSON.stringify(v))}catch{}}
function style(){document.body.classList.add('ex');document.body.dataset.view=get('layout',tv?'Immersive':phone?'Cinema':'Explorer')}
function popup(s){dialog.innerHTML=s+(s.includes('id=pass')?'':' '+B('dismiss','Close'));if(!dialog.open)dialog.showModal()}
function sources(){
 let s=get('sources')
 rail.innerHTML=brand+['Home','Discover','My List','Watch History'].map((x,i)=>B('area'+i,'<i>'+['⌂','⌕','♡','◷','▤'][i]+'</i>'+x,area===x?'sel':'')).join('')+'<small>My sources</small>'+B('area4','<i>▰</i>Local Library')+B('archive','<i>▥</i>Internet Archive')+B('dex','<i>▱</i>MangaDex')+s.map((r,i)=>B('site'+i,'<i>↗</i>'+esc(r.name))).join('')+B('add','＋ Add Source','add')+B('sources','Manage sources')+B('layout','Layout · '+document.body.dataset.view,'last')+B('admin','Server console')
 tabs.innerHTML=['Home','Library','Discover','Sources','Profile'].map((x,i)=>B(['area0','area4','area1','sources','profile'][i],'<i>'+['⌂','▤','⌕','▰','♙'][i]+'</i>'+x)).join('')
}
function lookup(i){
 let [title,k]=picks[i]
 area='Discover'
 input.value=title
 nav.children[labels.indexOf(k)].click()
 input.dispatchEvent(new Event('input'));go.click();input.focus()
}
function hero(i){
 const h=by('banner');if(!h)return
 const [t,k,y]=picks[i],r=rows.find(x=>!x.sample&&x.title.toLowerCase()===t.toLowerCase()&&x.kind===k)
 featured=i
 h.innerHTML=art(i,true)+'<small>'+k.toUpperCase()+'　•　'+y+'</small><strong>'+esc(t)+'</strong><div class="orow">'+B('play'+i,r?'▶ Play':'⌕ Find title','primary')+B('like'+i,get('list').includes(i)?'✓ Saved':'＋ My List')+B('prev','‹','push')+B('next','›')+'</div>'
}
function draw(){
 if(guest&&root.hidden)return
 style();sources()
 activeKind=guest?selectedKind:tab
 const list=get('list'),term=input.value.trim(),cat=activeKind
 const rec=picks.map((_,i)=>i).filter(i=>area==='My List'?list.includes(i):cat==='All'||picks[i][1]===cat)
 const past=get('history').filter(v=>(area==='Watch History'||v.pos>0)&&rows.some(x=>x.src===v.src))
 const browse=!term&&area!=='Local library'
 if(!guest)connectionCard.style.display=area==='Home'&&!term?'':'none'
 const shelf=browse&&area!=='Watch History'&&area!=='My List'&&rec.length
 home.innerHTML=(shelf?'<div class="ohero" id="banner"></div>':'')+'<div id="navSlot"></div>'
 by('navSlot').append(nav)
 if(shelf)hero(rec[pos%rec.length])
 if(browse&&past.length&&['Home','Watch History'].includes(area)){
 home.insertAdjacentHTML('beforeend','<h2>'+(area==='Home'?'Continue Watching':'Watch History')+'</h2><div class="ogrid">'+past.map((v,i)=>B('resume'+get('history').findIndex(x=>x.src===v.src),art(picks.findIndex(x=>x[0]===v.title),true)+'<b>'+esc(v.title)+'</b><span class="meter"><i style="width:'+v.percent+'%"></i></span>','ocard')).join('')+'</div>')
 }
 if(browse&&area!=='Watch History')home.insertAdjacentHTML('beforeend','<h2>'+(area==='My List'?'My List':rec.length?'Recommended for You':'')+'</h2><div class="ogrid">'+rec.filter(i=>!shelf||i!==featured).map(i=>B('pick'+i,art(i)+'<b>'+esc(picks[i][0])+'</b>','ocard pick433')).join('')+'</div>')
 if(browse&&area==='My List'&&!rec.length)home.insertAdjacentHTML('beforeend','<p>Use + My List to save a title.</p>')
 if(browse&&area==='Watch History'&&!past.length)home.insertAdjacentHTML('beforeend','<p>Your library playback history will appear here.</p>')
 const matches=AfoTitles.library(term,cat)
 const visible=rows.filter(x=>(cat==='All'||cat===x.kind)&&matches(x))
 ;[...grid.children].forEach((b,i)=>b.hidden=!!visible[i]?.sample&&area!=='Local library')
 libraryTitle.hidden=grid.hidden=![...grid.children].some(b=>!b.hidden)
 if(!guest)by('state').hidden=!term
}
let writes=Promise.resolve(),lastSave=''
function record(r,position,duration,force){
 if(!r||!Number.isFinite(duration)||duration<=0||!Number.isFinite(position)||position<=0)return
 const key=[viewer.id,r.src,Math.floor(position/5)].join('|')
 if(!force&&lastSave===key)return
 lastSave=key
 const percent=Math.min(100,Math.round(position/duration*100)),pos=position>=duration-.25?0:position
 const h=get('history').filter(x=>x.src!==r.src)
 h.unshift({src:r.src,title:r.title,pos,percent})
 save('history',h.slice(0,60))
 if(viewer.id){
  const data={term:'save',viewer:viewer.id,item:{src:r.src,pos,duration}}
  writes=writes.then(()=>api(data)).catch(()=>{})
 }
}
window.viewerPos=src=>get('history').find(v=>v.src===src)?.pos||0
window.trackExplorer=(src,p,d,force=false)=>record(rows.find(x=>x.src===src),p,d,force)
function openRow(r){
 const p=get('history').find(v=>v.src===r.src)?.pos||0
 if(guest)load({title:r.title,type:r.type,paths:(r.pics||[r]).map(x=>'/tv'+x.src),pos:p})
 else show(r)
}
function add(){
 popup('<h2>Add source</h2><p>Personal · This browser</p><label>Local media <input type=file multiple id=files accept="video/*,audio/*,image/*"></label><p>or save a website shortcut</p><input placeholder="Source name" maxlength="50" id=siteName><p><input id=siteUrl type=url placeholder="https://example.com"></p><p id=err></p>'+B('store','Add source','primary'))
}
async function choose(){
 const res=await api({term:'list'})
 if(!res.ok)return
 const data=await res.json()
 popup('<h2>Profiles</h2><p>'+(data.profiles.length?'Choose who is watching.':'Create your first viewer profile to save watch history and progress.')+'</p><div class="people433">'+data.profiles.map(x=>B('user'+x.id,esc(x.name)+(x.locked?' · Private · PIN':' · Public'),x.locked?'locked433':'')).join('')+'</div><p>'+B('newProfile','＋ Create profile','primary')+'</p>'+B('area3','Watch history')+B('guest','Guest')+B('layout','Layout')+B('admin','Admin')+'<p id=err role=alert></p>')
}
dialog.addEventListener('input',()=>{if(by('err'))by('err').textContent=''})
dialog.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&by('pass')){e.preventDefault();dialog.querySelector('.primary')?.click()}})
document.addEventListener('click',async event=>{
 const b=event.target.closest('[data-x]');if(!b)return
 const k=b.dataset.x,n=Number(k.match(/\d+$/)?.[0]||0)
 if(k==='profile')return choose()
 if(k==='admin'){location.href='/admin';return}
 if(k==='dismiss'){dialog.close();return}
 if(k==='layout'){popup('<h2>Interface</h2>'+['Explorer','Orbit','Cinema','Immersive'].map(x=>B('view'+x,x)).join(''));return}
 if(k.startsWith('view')){save('layout',k.slice(4));dialog.close();draw();return}
 if(k==='newProfile'){
  popup('<h2>Create profile</h2><label>Profile name<input id=person433 maxlength=24 autocomplete=off></label><label>PIN (optional)<input id=pass type=password inputmode=numeric maxlength=8 autocomplete=new-password placeholder="6–8 digits"></label><p>Public profiles open with one tap. Add a PIN to make this profile private.</p><p id=err role=alert></p>'+B('create433','Create and switch','primary')+B('profile','Back'))
  by('person433').focus();return
 }
 if(b.classList.contains('locked433')){
  popup('<h2>'+esc(b.textContent.replace(/ · Private · PIN$/,''))+'</h2><label>Profile PIN<input id=pass type=password inputmode=numeric maxlength=8 autocomplete=off></label><p id=err role=alert></p>'+B(k,'Continue','primary')+B('profile','Back'))
  by('pass').focus();return
 }
 if(k==='guest'||k==='create433'||k.startsWith('user')){
 const pin=by('pass')?.value||'',name=by('person433')?.value.trim()
 if(k==='create433'&&!name){by('err').textContent='Enter a name.';return}
 if(k==='create433'&&pin&&!/^[0-9]{6,8}$/.test(pin)){by('err').textContent='Use 6 to 8 digits for the PIN.';return}
 if(dialog.dataset.busy)return
 dialog.dataset.busy='1'
 let x
 try{
  await writes
  const request=k==='create433'?{term:'create',item:{name,pin}}:k==='guest'?{term:'exit'}:{term:'enter',item:{id:k.slice(4),pin}}
  const res=await api(request)
  if(!res.ok)throw Error()
  x=await res.json()
 }catch{if(by('err'))by('err').textContent='Could not reach the server. Please reconnect.';return}
 finally{delete dialog.dataset.busy}
 if(x.error&&k!=='guest'){by('err').textContent=x.error;if(by('pass')){by('pass').value='';by('pass').focus()}return}
 revision433++;localFiles=[];lastSave='';viewer=x.id?x:{}
 if(x.history)save('history',Object.entries(x.history).filter(([id,v])=>(v.pos>0||v.duration>0)&&rows.some(r=>r.src===id)).sort((a,b)=>b[1].stamp-a[1].stamp).slice(0,60).map(([src,v])=>({src,title:rows.find(r=>r.src===src).title,pos:v.pos,percent:v.duration?(v.pos?Math.min(100,Math.round(v.pos/v.duration*100)):100):0})))
  if(by('pass'))by('pass').value=''
  b.blur();head.querySelector('[data-x=profile]').textContent=x.name||'Profiles';dialog.close();draw();return
 }
 if(k.startsWith('area')){if(dialog.open)dialog.close();area=['Home','Discover','My List','Watch History','Local library'][n];input.value='';nav.children[0].click();input.dispatchEvent(new Event('input'));draw();if(n===1)input.focus();return}
 if(k==='add')return add()
 if(k==='sources')return popup('<h2>My Sources</h2>'+B('layout','Layout')+B('archive','Internet Archive')+B('dex','MangaDex')+get('sources').map((r,i)=>'<p>'+B('site'+i,esc(r.name))+B('remove'+i,'Remove')+'</p>').join('')+'<p>'+B('add','＋ Add Source','primary')+'</p>'+localFiles.map((f,i)=>B('file'+i,esc(f.name))).join(''))
 if(k==='archive'||k==='dex'){dialog.close();nav.children[k==='dex'?4:0].click();input.focus();input.dataset.only=k;input.placeholder=k==='dex'?'Search MangaDex':'Search Internet Archive';return}
 if(k==='store'){
 let f=[...by('files').files]
 if(f.length){localFiles.push(...f);tabs.querySelector('[data-x=sources]').click();return}
 try{
 let url=new URL(by('siteUrl').value),name=by('siteName').value.trim()
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!name)throw Error()
 save('sources',[...get('sources'),{name,url:url.href}]);dialog.close();draw()
 }catch{by('err').textContent='Enter a name and an HTTPS site address without credentials or parameters.'}return
 }
 if(k.startsWith('site'))return window.open(get('sources')[n].url,'_blank','noopener,noreferrer')
 if(k.startsWith('remove')){save('sources',get('sources').filter((_,i)=>i!==n));draw();tabs.querySelector('[data-x=sources]').click();return}
 if(k.startsWith('file')){
 const f=localFiles[n],url=URL.createObjectURL(f)
 popup('<h2>'+esc(f.name)+'</h2>');let m=document.createElement(f.type.startsWith('image')?'img':f.type.startsWith('audio')?'audio':'video')
 m.src=url;m.controls=true;m.style.width='100%';dialog.append(m);dialog.onclose=()=>{m.remove();URL.revokeObjectURL(url)};return
 }
 if(k.startsWith('resume'))return openRow(rows.find(r=>r.src===get('history')[n].src))
 if(k==='prev'||k==='next'){const l=picks.map((_,i)=>i).filter(i=>activeKind==='All'||picks[i][1]===activeKind);pos=(pos+l.length+(k==='prev'?-1:1))%l.length;hero(l[pos]);by('banner').querySelector('[data-x='+k+']').focus();return}
 if(k.startsWith('like')){const l=get('list');save('list',l.includes(n)?l.filter(i=>i!==n):[...l,n]);hero(n);return}
 if(k.startsWith('pick')||k.startsWith('play')){
 const r=rows.find(r=>!r.sample&&r.title.toLowerCase()===picks[n][0].toLowerCase()&&r.kind===picks[n][1])
 if(r)return openRow(r)
 lookup(n)
 }
})
if(tv)home.addEventListener('focusin',e=>{if(e.target.dataset.x?.startsWith('pick'))hero(+e.target.dataset.x.slice(4))})
nav.addEventListener('click',()=>{delete input.dataset.only;input.placeholder='Search all titles'})
window.exDraw=draw
if(!guest){draw();if(location.hash==='#add')add()}
else new MutationObserver(draw).observe(root,{attributes:true,attributeFilter:['hidden']})
})()

