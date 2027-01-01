'use strict'
const el=id=>document.getElementById(id), main=el('console'),sheet=el('sheet')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(text,key,cls='')=>'<button class="'+cls+'" data-k="'+esc(key)+'">'+text+'</button>'
const icon=(n,t)=>'<i>'+n+'</i>'+t
const art=i=>'<div class="illustration" style="--p:'+(i%4*33.333)+'% '+Math.floor(i/4)*50+'%"></div>'
const meter=n=>'<span class="meter"><i style="width:'+Math.min(100,n)+'%"></i></span>'
const brand='<div class="brand"><img src="/helmet.png">All for One</div>'
let d,page=location.hash==='#devices'?'Devices':'Overview',timer,setup=false,busy=false,codeTimer,firstVisit=false
const sections={'Overview':'⌂','Profiles & roles':'♙','Devices':'▣','Security':'◇','Storage & cache':'▤','Performance':'↗','Sources':'◉','Source Discovery':'✧','Client apps':'⇩','Diagnostics':'⚙'}
const nav=k=>btn(icon(sections[k]||'•••',k),'go:'+k,page===k?'sel':'')
const modes=['Trusted devices','Open','Private']
function select(id,items,current){return '<select id="'+id+'">'+items.map(x=>'<option '+(current===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'}
function pop(html){sheet.innerHTML=html+' '+btn('Cancel','dismiss');sheet.showModal()}
function panel(title,body){return '<section class="panel"><h2>'+title+'</h2>'+body+'</section>'}
function clearOwnerView(){
 document.body.classList.remove('sdMode')
 clearInterval(codeTimer);firstVisit=false;d=null;el('rail').replaceChildren();el('tabs').replaceChildren()
 if(sheet.open)sheet.close()
 sheet.replaceChildren()
}
function login(){
 clearOwnerView()
 document.body.classList.add('loginOnly')
 const field=(id,label)=>'<label>'+label+'<input id="'+id+'" type="password" required minlength="8" maxlength="160" autocomplete="'+(setup?'new-password':'current-password')+'"></label>'
 main.innerHTML='<form class="panel login">'+brand+
  '<small class="setupTag">'+(setup?'FIRST TIME SETUP':'SERVER OWNER')+'</small>'+
  '<h1>'+(setup?'Create your admin password':'Admin sign in')+'</h1>'+
  (setup?'<p>Choose a password for this server. You’ll use it to manage devices and settings. There’s no default password.</p>':
   '<p>This server already has an admin password. Use the one its owner created during setup.</p>')+
  field('pw',setup?'New password · 8–160 characters':'Admin password')+
  (setup?field('repeat','Confirm password')+'<label><input type="checkbox" checked id="scanSetup"> Check public video catalogs now and weekly. Add reviewed sources after a successful check.</label>':'')+
  '<p id="hint" role="alert"></p><button class="primary">'+(setup?'Set up server':'Sign in')+'</button>'+
  '<p class="setupNote">'+(setup?'Save this password privately. Next, you can connect your first device.':'Just watching? Ask the owner for access. Keep the admin password private.')+'</p>'+
  '<div class="host-links" hidden></div></form>'
 const form=main.querySelector('form')
 if(!setup)window.afoLinks.refresh(form.querySelector('.host-links'))
 form.onsubmit=event=>{
  event.preventDefault()
  if(busy)return
  const pw=el('pw').value
  if(Array.from(pw).length<8){el('hint').textContent='Use at least 8 characters.';return}
  if(setup&&pw!==el('repeat').value){
   el('hint').textContent='Passwords don’t match. Enter the same password twice.'
   el('repeat').focus();return
  }
  el('hint').textContent=setup?'Saving your password…':'Signing in…'
  request(setup?'setup':'login',{password:pw,scanSetup:!!el('scanSetup')?.checked})
 }
}
function pairingPanel(){
 const a=d.addr,local=/^https?:\/\/(127\.|localhost[:/])/.test(a.ip)
 const trust=a.authority
 const verify='<details><summary>Browser trust and certificates</summary>'+
  (!d.phone&&d.localOwner?'<p>On this PC, <a href="/">open AFO locally</a> without a network certificate.</p>':'')+
  '<p>Other browsers need to trust the server’s issuer. Pairing codes do not change browser trust. Keep certificate checks on.</p>'+
  (trust?'<p>Local certificates valid through '+esc(trust.expires)+' UTC. For optional setup on devices you manage, compare this SHA-256 fingerprint before trusting the authority. Trust applies across the device.</p><p style="overflow-wrap:anywhere">'+esc(trust.hash)+'</p><p><a href="/browser-ca.crt" download>Save public certificate</a></p>':'')+
  '<p style="overflow-wrap:anywhere">IP certificate<br>'+esc(a.ipfp||'Unavailable')+(a.namefp?'<br>Local name certificate<br>'+esc(a.namefp):'')+'</p></details>'
 const addresses='<div class="host-links" hidden></div>'
 if(d.phone){
  const create=d.people.length?'Use the name and password of a viewer profile on this phone.':'On this phone, open Browse &amp; play → Sign in → Create profile. Set a separate viewer password.'
  const share=local?'Return to Server → Host on Wi-Fi. Confirm Start hosting.':'On the other device, open the address above on the same Wi-Fi.'
  return panel('Connect to this phone',addresses+'<ol class="steps"><li>'+create+'</li><li>'+share+'</li><li>Sign in with the viewer profile. Phone hosts don’t issue an 8-digit code.</li></ol>'+(d.localOwner?btn('Browse &amp; play','library','primary'):'')+(local?'':verify))
 }
 if(local)return panel('This PC only','<p>To link a device, stop this server. Reopen AFO, select your Wi-Fi address and choose <b>Host a server</b>. Then open <b>Devices</b>.</p>')
 if(d.config.mode==='Open')return panel('Open access',addresses+'<p>Anyone on the same network can connect without a code. Choose Trusted devices under Security to require pairing.</p>'+btn('Security','go:Security')+verify)
 const active=/^[0-9]{8}$/.test(d.code||'')&&d.codeMs>0
 return panel('Link a device',addresses+
  '<ol class="steps"><li>On the other device, join the same Wi-Fi. Open an address above or choose <b>Connect to server</b> in the app.</li>'+
  '<li>Here on the PC, select <b>Create access code</b>. Enter all 8 digits on the other device within 3 minutes.</li></ol>'+
  (active?'<div id="codeBox"><small>ONE-TIME ACCESS CODE</small><output id="liveCode">'+esc(d.code)+'</output><span id="codeTime"></span></div>':'')+
  btn(active?'Replace access code':'Create access code','issue','primary')+
  '<p class="setupNote">Each code pairs one device. A new code replaces the previous one. Keep your admin password private.</p>'+verify)
}
function runClock(){
 clearInterval(codeTimer)
 if(!el('liveCode'))return
 const until=Date.now()+d.codeMs
 function tick(){
  const left=Math.max(0,Math.ceil((until-Date.now())/1000))
  if(!el('codeTime'))return clearInterval(codeTimer)
  if(!left){
   clearInterval(codeTimer)
   el('codeBox').textContent='Code expired. Create a new code to continue.'
   main.querySelector('[data-k="issue"]').textContent='Create access code'
   return
  }
  el('codeTime').textContent='Expires in '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
 }
 codeTimer=setInterval(tick,500);tick()
}
async function request(cmd='list',extra={}){
 if(busy)return
 busy=true;clearTimeout(timer)
 try{
  const res=await fetch('/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd,...extra})})
  if(res.status===401){setup=(await res.json()).setup;login();return}
  if(res.status===403&&(await res.clone().json().catch(()=>({}))).hostOnly){
   clearOwnerView();document.body.classList.add('loginOnly')
   main.innerHTML=panel('Manage AFO on the host','<p>Wi-Fi administration is off. Open Server console on the host, then choose Security to change this.</p><a href="/">Return to AFO</a>')
   return
  }
  if(!res.ok&&cmd==='setup'&&res.status!==429)throw Error('Could not finish setup. Check the password length or reopen the console if setup was already completed.')
  if(!res.ok)throw Error(res.status===403?'Access denied. Check your password.':res.status===429?'Too many attempts. Wait a minute.':'Check the limits, available space and profile details.')
  if(cmd==='setup'){page='Devices';firstVisit=true;scrollTo(0,0)}
  if(['login','setup','logout','logoutAll'].includes(cmd)){busy=false;return request()}
  d=await res.json();repaint438(()=>render(cmd))
  if(cmd==='issue'&&el('codeBox'))el('codeBox').scrollIntoView({block:'nearest'})
  if(['schedule440','save','wifiAdmin','mode','providers','bandwidth'].includes(cmd)&&el('hint'))el('hint').textContent='Changes saved.'
  if(page==='Source Discovery'&&d.sourceDiscovery?.running)timer=setTimeout(pollSources440,2400)
  if(page==='Performance')timer=setTimeout(refreshWorkload,5000)
  if(['Devices','Overview'].includes(page))timer=setTimeout(()=>{if(!sheet.open&&!document.hidden)request();else if(!sheet.open)timer=setTimeout(()=>request(),5000)},5000)
 }catch(e){if(el('hint'))el('hint').textContent=e.message;else main.textContent=e.message}
 finally{busy=false}
}
const unit=n=>n>=1024?+(n/1024).toFixed(2)+' GB':n+' MB'
// Refresh status independently so typing a limit or changing a preset survives the next poll.
async function refreshWorkload(){
 const view=d
 const current=()=>view&&view===d&&page==='Performance'&&!busy
 if(!current())return
 try{
  if(document.hidden||sheet.open)return
  const r=await fetch('/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd:'list'})})
  if(!current())return
  if(r.status===401||r.status===403){request();return}
  if(!r.ok)throw Error()
  const latest=await r.json()
  if(!current())return
  view.performance=latest.performance
  view.network=latest.network
  const net=main.querySelector('.flow433')
  if(net){const open=net.querySelector('details')?.open;repaint438(()=>{net.outerHTML=network433()});if(open)main.querySelector('.flow433 details')?.setAttribute('open','')}
  const card=main.querySelector('.load420')
  if(card)card.outerHTML=workload()
 }catch{
  const note=main.querySelector('.load420 small')
  if(current()&&note)note.textContent='Waiting for the server. Readings may be out of date.'
 }finally{if(current())timer=setTimeout(refreshWorkload,5000)}
}
function volume433(n){
 return n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':n<1073741824?(n/1048576).toFixed(1)+' MB':(n/1073741824).toFixed(2)+' GB'
}
function values435(n,now){
 const base=n.sample,delta=now.since===base.since
 const sum=k=>n.enabled&&delta?n.days.reduce((total,row)=>total+row[k],0)+Math.max(0,now[k]-base[k]):now[k]
 const rate=v=>(v>0&&v<.01?'<0.01':v.toFixed(2))+' Mbps'
 const rx=sum('rx'),tx=sum('tx')
 const pct=n.capacity?now.down/n.capacity*100:0
 return {down:rate(now.down),lan:rate(now.lan),received:volume433(rx),sent:volume433(tx),total:volume433(rx+tx),session:volume433(now.rx+now.tx),share:(pct>0&&pct<.01?'<0.01':pct.toFixed(2))+'% of plan'}
}
// Only sent payloads can be unambiguously attributed to a viewer.
// Keep straight segments between measured buckets. All delivery rows share a peak.
function bucket438(week,i){
 if(week)return i===6?'Last 24 hours':(7-i)+'–'+(6-i)+' days ago'
 return i===29?'Current second':(30-i)+'–'+(29-i)+'s ago'
}
function reading438(series,i){
 const label=bucket438(series[0].length===7,i)
 return label+' · '+(series.length===1?volume433(series[0][i]):'↓ '+volume433(series[0][i])+'　↑ '+volume433(series[1][i]))
}
function plot438(series,peak,name){
 const last=series[0].length-1,week=last===6
 const x=i=>+(1000*i/last).toFixed(2)
 const y=v=>+(98-92*v/Math.max(1,peak)).toFixed(3)
 const traces=series.map((values,k)=>{
  const line=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')
  return '<g class="trace'+k+'"><path class="shade438" d="'+line+' L1000 100 L0 100 Z"/>'+
   '<path class="line438" vector-effect="non-scaling-stroke" d="'+line+'"/></g>'
 }).join('')
 const axis=week?['7–6d','6–5d','5–4d','4–3d','3–2d','2–1d','Last 24h']:['30s','25s','20s','15s','10s','5s','Now']
 return '<div class="plot438"><div class="trace438" role="slider" tabindex="0" aria-label="'+esc(name)+'" aria-valuemin="0" aria-valuemax="'+last+'" aria-valuenow="'+last+'" aria-valuetext="'+reading438(series,last)+'" data-series="'+JSON.stringify(series)+'" data-peak="'+peak+'">'+
 '<svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none">'+traces+'</svg>'+
 '<div class="cursor438" hidden><span class="tooltip438"></span></div></div>'+
 '<div class="ticks438" aria-hidden="true">'+axis.map((v,i)=>'<span style="left:'+i/6*100+'%">'+v+'</span>').join('')+'</div></div>'
}
function inspect438(plot,index){
 const values=JSON.parse(plot.dataset.series),last=values[0].length-1
 const i=Math.max(0,Math.min(last,index))
 const marker=plot.querySelector('.cursor438'),tip=marker.firstElementChild
 marker.hidden=false
 marker.style.left=i/last*100+'%'
 tip.textContent=reading438(values,i)
 const nearTop=values.some(row=>row[i]>+plot.dataset.peak*.55)
 tip.style.top=nearTop?'auto':'4px'
 tip.style.bottom=nearTop?'4px':'auto'
 const width=plot.clientWidth
 tip.style.left=Math.max(0,Math.min(width-tip.offsetWidth,width*i/last-tip.offsetWidth/2))-width*i/last+'px'
 marker.querySelectorAll('.dot438').forEach(dot=>dot.remove())
 for(const series of values){
  const dot=document.createElement('span');dot.className='dot438'
  dot.style.top=(98-92*series[i]/Math.max(1,+plot.dataset.peak))+'%'
  marker.appendChild(dot)
 }
 plot.setAttribute('aria-valuenow',String(i))
 plot.setAttribute('aria-valuetext',tip.textContent)
}
function point438(e){
 const plot=e.target.closest('.trace438')
 if(!plot)return
 const rect=plot.getBoundingClientRect()
 if(rect.width)inspect438(plot,Math.round((e.clientX-rect.left)/rect.width*+plot.getAttribute('aria-valuemax')))
}
document.addEventListener('pointermove',point438)
document.addEventListener('pointerdown',point438)
document.addEventListener('click',point438)
document.addEventListener('pointerout',e=>{
 const plot=e.target.closest('.trace438')
 if(plot&&e.pointerType==='mouse'&&!plot.contains(e.relatedTarget))plot.querySelector('.cursor438').hidden=true
})
document.addEventListener('focusout',e=>{
 if(e.target.matches('.trace438'))e.target.querySelector('.cursor438').hidden=true
})
document.addEventListener('keydown',e=>{
 const plot=e.target
 if(!plot.matches('.trace438'))return
 const index=+plot.getAttribute('aria-valuenow')
 const move={ArrowLeft:index-1,ArrowRight:index+1,ArrowDown:index-1,ArrowUp:index+1,Home:0,End:+plot.getAttribute('aria-valuemax')}
 if(e.key==='Escape'){plot.querySelector('.cursor438').hidden=true;return}
 if(!Object.hasOwnProperty.call(move,e.key))return
 e.preventDefault()
 inspect438(plot,move[e.key])
})
// Admin snapshots and the one-second counter refresh replace DOM nodes.
function repaint438(change){
 const focus=document.activeElement
 const plot=focus?.matches('.trace438')?focus:main.querySelector('.cursor438:not([hidden])')?.parentElement
 const active=plot&&!plot.querySelector('.cursor438').hidden
 const scroll=el('rows436')?.scrollTop
 change()
 if(scroll&&el('rows436'))el('rows436').scrollTop=scroll
 if(!plot||plot.isConnected)return
 const next=Array.from(main.querySelectorAll('.trace438')).find(x=>x.getAttribute('aria-label')===plot.getAttribute('aria-label'))
 if(!next)return
 if(plot===focus)next.focus({preventScroll:true})
 if(active)inspect438(next,+plot.getAttribute('aria-valuenow'))
}


let split436='profile',period437='live'
function delivery436(now){
 const net=d.network,week=period437==='week'&&net.enabled
 const profiles=new Map((d.people||[]).map(p=>[p.id,p.name]))
 const names=(d.devices||[]).map(p=>p.name.replace(/^(.+?) · \1 · /,'$1 · '))
 const devices=new Map((d.devices||[]).map((p,i)=>[p.id,names[i]+(names.indexOf(names[i])===names.lastIndexOf(names[i])?'':' #'+(i+1))]))
 const byDevice=split436==='device'
 const groups=new Map()
 const profileName=id=>d.phone?id:profiles.get(id)||(id?'Former profile':'Guest')
 const deviceName=id=>d.phone?id:id==='desktop'?'Server PC':devices.get(id)||'Other device'
 function add(x,series,sent,lan){
  const key=byDevice?x.device:x.profile
  let row=groups.get(key)
  if(!row){
   row={name:byDevice?deviceName(key):profileName(key),tags:new Set(),lan:0,tx:0,s:Array(week?7:30).fill(0)}
   groups.set(key,row)
  }
  row.tags.add(byDevice?profileName(x.profile):deviceName(x.device))
  row.lan+=lan;row.tx+=sent
  series.forEach((n,i)=>row.s[i]+=n)
 }
 if(week){
  for(const x of net.history||[])add(x,x.days,x.days.reduce((a,b)=>a+b,0),0)
  const pair=x=>JSON.stringify([x.profile,x.device])
  const base=new Map((net.sample.players||[]).map(x=>[pair(x),x.tx]))
  if(net.sample.since===now.since)for(const x of now.players||[]){
   const delta=Math.max(0,x.tx-(base.get(pair(x))||0))
   if(delta)add(x,[0,0,0,0,0,0,delta],delta,0)
  }
 }else for(const x of now.players||[])add(x,x.series,x.tx,x.lan)
 if(!groups.size)return '<p class="empty436">'+(week?'No player data in the last seven days.':'Start playback to see delivery by profile or device.')+'</p>'
 const rows=[...groups.values()].sort((a,b)=>b.tx-a.tx)
 const peak=Math.max(1,...rows.map(r=>Math.max(...r.s)))
 return rows.map(row=>{
  const speed=row.lan&&row.lan<.01?'&lt;0.01':row.lan.toFixed(2)
  const label=esc(row.name)+' · '+esc([...row.tags].join(', '))
  const chart=plot438([row.s],peak,row.name+' · '+(week?'Daily delivery over seven days':'Delivery each second over 30 seconds'))
  return '<div class="lane436'+(week?' week437':'')+'"><div class="who436" title="'+label+'"><b>'+esc(row.name)+'</b><small>'+esc([...row.tags].join(', '))+'</small></div>'+chart+
   '<div class="numbers436">'+(week?'<b>'+volume433(row.tx)+'</b><small>'+volume433(row.s[6])+' last 24h</small>':'<b>'+speed+' Mbps</b><small>'+volume433(row.tx)+' sent</small>')+'</div></div>'
 }).join('')
}
function panel436(now){
 const tab=(key,name)=>'<button type="button" data-split="'+key+'" aria-pressed="'+(split436===key)+'">'+name+'</button>'
 if(!d.network.enabled)period437='live'
 const period=(key,name)=>'<button type="button" data-period="'+key+'" aria-pressed="'+(period437===key)+'">'+name+'</button>'
 return '<section class="streams436"><div class="orow"><b>Player delivery</b><div class="seg436 push">'+tab('profile','Profiles')+tab('device','Devices')+'</div></div>'+
 '<div class="orow">'+(d.network.enabled?'<div class="seg436">'+period('live','Live')+period('week','7 days')+'</div>':'')+'<small id="span437">'+caption437()+'</small></div><div id="rows436">'+delivery436(now)+'</div></section>'
}
function caption437(){return period437==='week'?'Daily totals · newest on the right':'Last 30 seconds · totals since start or reset'}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-split],[data-period]')
 if(!b||!d?.network)return
 if(b.dataset.split)split436=b.dataset.split
 else period437=b.dataset.period
 b.parentNode.querySelectorAll('button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 el('span437').textContent=caption437()
 el('rows436').innerHTML=delivery436(d.network.latest||d.network.sample)
})


function network433(){
 const n=d.network
 if(!n?.sample)return ''
 const v=values435(n,n.sample)
 const field=(k,tag='b')=>'<'+tag+' data-value="'+k+'">'+esc(v[k])+'</'+tag+'>'
 const metric=(label,key,extra)=>'<div><small>'+label+'</small>'+field(key)+'<small>'+extra+'</small></div>'
 const days=n.days,scale=Math.max(1,...days.flatMap(day=>[day.rx,day.tx]))
 const graph=page==='Overview'?'':plot438([days.map(day=>day.rx),days.map(day=>day.tx)],scale,'Daily download and delivery over seven days')
 const period=n.enabled?'Last 7 days':'Since counter reset'
 return '<section class="panel flow433"><div class="orow"><b>Network</b><small class="push" id="fresh435">● Live · 2-second average</small></div><div class="net433">'+
 metric('↓ AFO download','down',field('received','span')+' received')+
 metric('↑ To players','lan',field('sent','span')+' sent')+
 metric('Total transferred','total',period)+'</div>'+
 '<div class="orow summary435">'+(n.enabled?'Since start or reset '+field('session','span'):'Session only · disk cache off')+
 (n.capacity?' · '+field('share','span'):'')+'</div>'+
 panel436(n.sample)+'<p>Totals include both directions. Cached media can play with zero download. Direct external players and other apps are excluded.</p>'+
 (page==='Overview'?btn('View usage →','go:Performance'):
 n.enabled?'<div class="orow"><b>Last 7 days</b><small class="push">Peak download '+Math.max(...days.map(x=>x.peak)).toFixed(2)+' Mbps · 10 s</small></div><div class="chart433">'+graph+'</div><div class="key433">● Download<span>● To players</span></div><details><summary>Daily usage</summary>'+days.map((day,i)=>'<p>'+(i===6?'Last 24 hours':(7-i)+'–'+(6-i)+' days ago')+' · '+volume433(day.rx)+' in · '+volume433(day.tx)+' out</p>').join('')+'</details><small>Clearing or disabling the server cache erases usage history.</small><p>'+btn('Clear usage history','clearUsage','danger')+'</p>':'')+'</section>'
}
// Poll only counters between the slower admin snapshots. Do not update a replaced page.
let sampling435=false
async function sample435(){
 const net=main.querySelector('.flow433'),n=d?.network
 if(sampling435||busy||!net||!n?.sample||document.hidden||sheet.open)return
 sampling435=true
 const current=()=>d?.network===n&&net.isConnected&&!busy
 const c=new AbortController(),timeout=setTimeout(()=>c.abort(),3500)
 try{
  const response=await fetch('/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd:'traffic'}),signal:c.signal})
  if(!current())return
  if(response.status===401||response.status===403){request();return}
  if(!response.ok)throw Error()
  const live=await response.json()
  if(!current())return
  if(live.since!==n.sample.since){el('fresh435').textContent='Updating counters…';return}
  n.latest=live
  const rows=net.querySelector('#rows436')
  if(rows)repaint438(()=>{rows.innerHTML=delivery436(live)})
  const values=values435(n,live)
  for(const node of net.querySelectorAll('[data-value]'))node.textContent=values[node.dataset.value]
  el('fresh435').textContent='● Live · 2-second average'
 }catch{if(current())el('fresh435').textContent='Waiting for server…'}
 finally{clearTimeout(timeout);sampling435=false}
}
setInterval(sample435,1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sample435()})
function workload(){
 const p=d.performance
 if(!p)return ''
 const level=p.level, state=['Balanced','Reduced buffering','On demand','Cooling down'][level]
 const thermal=['Normal','Light','Moderate','Severe','Critical','Emergency','Shutdown']
 const stats=d.phone?
  ['Battery '+(p.batteryC==null?'unavailable':Number(p.batteryC).toFixed(1)+' °C'),'Android heat status · '+(thermal[p.status]||'Unavailable')]:
  ['CPU load · '+(p.cpu==null?'Sampling':p.cpu+'%'),'CPU temperature · '+(p.cpuC==null?'Unavailable':p.cpuC+' °C')]
 const reason=['Full buffering available.','Extra buffering is limited.','Background buffering is paused.','New streams are paused. Existing streams can continue.'][level]
 return '<section class="load420 level'+level+'"><div class="orow"><b>'+esc(state)+'</b><span class="push">'+(p.economy&&!p.cooling?'Economy':'Automatic')+'</span></div><div class="facts420">'+stats.map(s=>'<span>'+esc(s)+'</span>').join('')+'</div><small>'+reason+(p.readAhead?' Video read-ahead up to '+p.readAhead+(p.readAhead===1?' block.':' blocks.'):'')+'</small></section>'
}

let scannerStyle440='circuit'
try{if(localStorage.getItem('afo-scanner440')==='atlas')scannerStyle440='atlas'}catch{}
function scannerMode440(){
 const dashboard=main.querySelector('.sd440')
 if(!dashboard)return
 dashboard.dataset.mode=scannerStyle440
 for(const button of dashboard.querySelectorAll('[data-design]'))button.setAttribute('aria-pressed',String(button.dataset.design===scannerStyle440))
 if(scannerStyle440==='atlas'){
  const mount=dashboard.querySelector('.sdMap')
  if(!mount.firstElementChild)drawAtlas440(mount)
 }
}
main.addEventListener('click',e=>{
 const button=e.target.closest('.sd440 [data-design]')
 if(!button)return
 scannerStyle440=button.dataset.design
 try{localStorage.setItem('afo-scanner440',scannerStyle440)}catch{}
 scannerMode440()
})
// Natural Earth 1:110m land (public domain). Decorative map, no location data.
function drawAtlas440(mount){
 const rings=atob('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')
 let pos=0
 function read(){
  let n=0,shift=0,b
  do{b=rings.charCodeAt(pos++);n|=(b&127)<<shift;shift+=7}while(b&128)
  return (n>>>1)^-(n&1)
 }
 const canvas=document.createElement('canvas')
 canvas.width=1440;canvas.height=600
 const m=canvas.getContext('2d')
 if(!m)return
 const grad=m.createLinearGradient(0,0,1440,420)
 grad.addColorStop(0,'#4c69ad');grad.addColorStop(.6,'#8e98fd');grad.addColorStop(1,'#4bb4e4')
 m.fillStyle=grad;m.beginPath()
 while(pos<rings.length){
  let x=0,y=0
  for(let n=read(),i=0;i<n;i++){
   x+=read();y+=read()
   if(i)m.lineTo(720+.4*x,343-.4*y)
   else m.moveTo(720+.4*x,343-.4*y)
  }
  m.closePath()
 }
 m.fill('evenodd')
 m.fillStyle='#0a113a44'
 for(let x=0;x<1440;x+=9)m.fillRect(x,0,1,600)
 for(let y=0;y<600;y+=9)m.fillRect(0,y,1440,1)
 m.lineWidth=2
 for(const [x,y] of [[310,205],[1120,200],[435,390],[1016,258],[1290,458],[800,370]]){
  m.beginPath();m.moveTo(756,151);m.quadraticCurveTo((x+756)/2,10,x,y);m.strokeStyle='#becfffbe';m.stroke()
  for(const r of [29,15,7]){m.fillStyle=r===7?'#fff':'#80efff5f';m.beginPath();m.arc(x,y,r,0,Math.PI*2);m.fill()}
 }
 mount.append(canvas)
}
const circuit440='<svg class="wires" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">'+
 [0,1].map(i=>'<g transform="'+(i?'translate(300 0) scale(-1 1)':'translate(0 0)')+'">'+
 [-3,-2,-1,0,1,2,3].map(n=>'<path d="M0 '+(100+n*25)+'h'+(38-Math.abs(n)*5)+'l'+(Math.abs(n)*16)+' '+(-n*16)+'H150"/><circle cx="'+(38-Math.abs(n)*5)+'" cy="'+(100+n*25)+'" r="2"/>').join('')+'</g>').join('')+'</svg>'
function sourceIcon440(i){
 return '<svg aria-hidden="true" viewBox="0 0 60 60" class="sdLogo">'+(i%2?
 '<path d="M29 4 54 24 45 52 19 56 6 29Z" fill="#a380ff20" stroke="#a58aff" stroke-width="3"/><path d="M21 23 36 16 44 30 30 44 17 35Z" fill="#ac8aff"/><circle cx="30" cy="29" r="6" fill="#301c66"/>':
 '<path d="M30 4 54 14 50 37Q44 51 30 56Q16 51 10 37L6 14Z" fill="#208dd042" stroke="#57eaff" stroke-width="3"/><path d="M24 18 42 30 24 42Z" fill="#91faff"/>')+'</svg>'
}
function scannerTop440(s,rows,checks,pending,top,message,next){
 const added=rows.filter(x=>x.added).length,bad=rows.filter(x=>x.at&&!x.ok).length,ok=checks.filter(x=>x.ok).length
 const cells=[[rows.length,'Catalogs'],[added,'Added'],[pending,'To review'],[bad,'Unavailable'],[checks.length,'Checks · 7d'],[ok,'Passed · 7d']]
 const ring=(n,total,name,color)=>'<div class="sdDonut"><div style="--fill:'+color+';--pct:'+(total?100*n/total:0)+'%"><b>'+n+' / '+total+'</b></div><span>'+name+'</span></div>'
 return '<div class="sdToolbar"><div class="sdView">'+['Circuit','Atlas'].map(v=>'<button data-design="'+v.toLowerCase()+'">'+v+'</button>').join('')+'</div>'+
 '<small>'+esc(next)+'</small>'+(!rows.length?'':s.running?'<span class="sdLaunch">Scanning…</span>':btn('Scan now','scan440','sdLaunch'))+'</div>'+
 '<div class="sdStats">'+cells.map(([n,label],i)=>'<div><small>'+label+'</small><b>'+n+'</b></div>').join('')+'</div>'+
 '<div class="sdAtlas"><section><h2>Catalog network</h2><div class="sdMap" aria-hidden="true"></div><small>Illustration · no location tracking</small></section>'+
 '<section><h2>Scan results</h2><div class="sdRings">'+ring(ok,checks.length,'Passed · 7 days','#67d8ff')+ring(added,rows.length,'Sources added','#bc85ff')+'</div></section></div>'+
 '<div class="sdHero" role="status"><h2>'+top+'</h2><small>'+esc(message)+'</small></div>'
}


function sourceDashboard(s){
 if(!s)return panel('Source Discovery','Update the host to v4.4.0 to check for new sources.')
 const rows=s.items,stamp=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
 const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
 const checks=s.history.filter(x=>x.at>Date.now()-604800000)
 const pending=rows.filter(x=>x.ok&&!x.added&&!x.ignored).length
 const last=Math.max(0,...rows.map(r=>r.at||0))
 const points=Array.from({length:7},(_,i)=>{
  const d=new Date();d.setDate(d.getDate()-6+i)
  const a=checks.filter(x=>new Date(x.at).toDateString()===d.toDateString())
  return {day:days[(d.getDay()+6)%7].slice(0,3),ok:a.filter(v=>v.ok).length,n:a.length}
 })
 const max=Math.max(1,...points.map(p=>p.n))
 const coords=k=>points.map((p,i)=>(12+i*56)+','+(76-68*p[k]/max)).join(' ')
 const graph='<figure aria-label="Successful checks by day"><svg viewBox="0 0 360 84" preserveAspectRatio="none" aria-hidden="true">'+
  '<defs><linearGradient id="sdFill" x2="0" y2="1"><stop stop-color="#57e2ff" stop-opacity=".45"/><stop offset="1" stop-color="#57e2ff" stop-opacity=".02"/></linearGradient></defs>'+
  '<polygon fill="url(#sdFill)" points="12,76 '+coords('ok')+' 348,76"/><polyline stroke="#b0a3ff" stroke-width="2" fill="none" points="'+coords('n')+'"/>'+
  '<polyline fill="none" stroke="#85eaff" stroke-width="2" points="'+coords('ok')+'"/>'+
  points.map((p,i)=>'<circle cx="'+(12+i*56)+'" cy="'+(76-68*p.ok/max)+'" r="3" fill="#a8f4ff"/>').join('')+
  '</svg><figcaption>'+points.map(p=>'<span>'+p.day+'<br>'+p.ok+' / '+p.n+'</span>').join('')+'</figcaption></figure>'
 const check=(id,label,value)=>'<label><input type="checkbox" id="'+id+'" '+(value?'checked':'')+'> '+label+'</label>'
 const cards=rows.map((x,i)=>{
  const state=x.ignored?'Ignored':x.added?'Added':x.ok?'Review':x.at?'Unavailable':'Unchecked'
  const actions=x.added||!x.at?'':x.ignored?btn('Restore','restore440:'+x.host):(x.ok?btn('Add source','approve440:'+x.host,'primary'):'')+btn('Ignore','ignore440:'+x.host)
  const tests=checks.filter(r=>r.host===x.host)
  const pass=tests.filter(r=>r.ok).length
  const bar='<div class="sdBar" title="Successful checks · '+pass+' / '+tests.length+'"><i style="width:'+(tests.length?100*pass/tests.length:0)+'%"></i></div>'
  return '<article>'+sourceIcon440(i)+'<h3>'+esc(x.name)+'</h3><small>'+esc(x.host)+'</small>'+bar+'<strong data-status="'+state+'">'+state+'</strong><div class="sdCheck">'+
   (x.at?'<small>'+esc(stamp(x.at))+'</small><small class="'+(x.ok?'ok':'unavailable')+'">'+(x.ok?Math.round(x.ms||0)+' ms':'No response')+'</small>':'<small>Awaiting first scan</small>')+
   '</div><small>'+(x.reviewed?'Reviewed catalog':'Manual approval')+'</small>'+(actions?'<div class="sdActions">'+actions+'</div>':'')+'</article>'
 }).join('')
 const top=!rows.length?'No catalogs available':s.running?'Checking sources…':pending?pending+' awaiting review':!last?'Ready to scan':rows.some(x=>x.at&&!x.ok)?'Check results':'Scan complete'
 const message=s.note||(s.running?'Testing video access':last?'Last check · '+stamp(last):'Check public video catalogs')
 const next=!s.enabled?'Weekly checks are off':s.next?'Next scan · '+stamp(s.next):'First scan pending'
 return '<div class="sd440'+(s.running?' scanning':'')+'">'+scannerTop440(s,rows,checks,pending,top,message,next)+
  '<section class="sdChecks" aria-label="Source checks"><div class="sdHub" aria-hidden="true">'+circuit440+'<div class="core"><img alt="" src="/helmet.png"></div></div>'+cards+'</section>'+
  '<details><summary>How checks work</summary><p>AFO tests public access and MP4 headers for up to three videos per signed catalog. Bars show the proportion of successful checks in the last seven days. Your existing sources and order stay unchanged.</p>'+
  '<p>Find additions in '+(d.phone?'Discovered videos.':'My Sources → Discovered.')+'</p></details>'+
  '<div class="sdCols"><section class="sdGlass sdSchedule"><h2>Schedule</h2>'+check('weekly440','Scan weekly',s.enabled)+
   '<div class="sdTime">'+select('day440',days,days[s.day-1]).replace('<select','<select aria-label="Day of week"')+select('hour440',Array.from({length:24},(_,i)=>String(i).padStart(2,'0')+':00'),String(s.hour).padStart(2,'0')+':00').replace('<select','<select aria-label="Hour in server time"')+'</div>'+
   check('auto440','Auto-add reviewed sources that pass',s.auto)+btn('Save schedule','schedule440','primary')+'</section>'+
   '<section class="sdGlass sdHistory"><h2>Past seven days</h2><small>Successful / total checks</small>'+graph+'</section></div>'+
  '<p class="sdNote">Schedules use server time and wait for idle playback. Turning scans off keeps added sources.</p></div>'
}

main.addEventListener('change',event=>{
 const form=event.target.closest('.sdSchedule')
 if(form)form.dataset.edited='1'
})
function readSchedule440(){
 if(el('day440'))return {day:el('day440').selectedIndex+1,hour:el('hour440').selectedIndex,auto:el('auto440').checked,enabled:el('weekly440').checked}
}
function pollSources440(){
 if(page!=='Source Discovery'||!d?.sourceDiscovery?.running)return
 if(document.hidden||main.querySelector('.sdCols :focus'))timer=setTimeout(pollSources440,1600)
 else request()
}
function render(cmd440){
 document.body.classList.remove('loginOnly')
 document.body.classList.toggle('sdMode',page==='Source Discovery')
 let c=d.config,b=d.bench,o=d.online,a=d.addr,devices=d.devices,streams=Object.entries(d.active),disk=o.disk
 let address=a.name||a.ip
 el('rail').innerHTML=brand+'<small>Admin console</small>'+Object.keys(sections).map(nav).join('')+'<small>My Sources</small>'+btn(icon('▰','Local library'),'library')+Object.entries(o.enabled).filter(x=>x[1]).slice(0,3).map(([k])=>btn(icon('◉',esc(o.providers[k].split(' · ')[0])),'go:Sources')).join('')+btn('+ Add Source','add','add')+btn('← Back to library','library','last')
 el('tabs').innerHTML=['Overview','Devices','Storage & cache','Sources','More'].map(nav).join('').replace('Storage &amp; cache</button>','Storage</button>').replace('Storage & cache</button>','Storage</button>')
 let html='<div class="orow"><h1>'+(page==='Overview'?'Server overview':page)+'</h1>'+btn('Admin · Sign out','logout','push')+'</div><p id="hint" class="hint"></p>'
 if(d.scheduled)html+='<div class="panel">Power action scheduled '+btn('Cancel','cancel')+'</div>'
 if(page==='Overview'){
 html+='<section class="ohero">'+art(10)+'<small>● ONLINE　/　'+(d.phone?'ANDROID':'WINDOWS')+'</small><strong>'+esc(d.name)+'</strong><span>'+(/^(https?:\/\/127\.)/.test(a.ip)?'Only this device':'On your network')+'</span><div class="orow">'+btn('Link a device','go:Devices','primary')+btn('Power ⌄','power')+'<span class="glass mobhide push">'+devices.filter(x=>x.connected).length+' connected · '+streams.length+' streaming</span></div></section>'
 html+='<div class="host-links" hidden></div>'
 html+=workload()+network433()
 html+='<div class="orow"><h2>Streaming now</h2>'+btn('All devices →','go:Devices','push')+'</div><div class="ogrid">'+streams.map(([k,v],i)=>'<div class="ocard">'+art([2,3,4,5][i%4])+'<b>'+esc(v.title)+'</b><small>'+esc(devices.find(x=>x.id===k)?.name||'This device')+'</small></div>').join('')+'</div>'
 if(!streams.length)html+='<p>No active streams. Your server is ready.</p>'
 html+='<section class="panel orow health"><b>Server health</b>'+[['CPU',d.performance?.cpu??d.cpu],['Memory',d.ram],['Cache',100*disk.size/(Math.max(1,disk.limit)*1048576)]].map(([k,n])=>'<div>'+k+'　'+(n==null?'—':Math.round(n)+'%')+meter(n||0)+'</div>').join('')+btn('Benchmark server','bench')+'</section>'+btn('Security　·　'+c.mode+'　→','go:Security')
 }
 if(page==='More')html+=Object.keys(sections).map(k=>'<p>'+nav(k)+'</p>').join('')+btn('Back to library','library')
 if(page==='Security')html+=panel('Client access',modes.map((m,i)=>'<label><input type=radio name=m '+(c.mode===m?'checked':'')+' value="'+m+'"> <b>'+m+'</b> · '+['Remember approved devices for up to 90 days','Anyone on this network can access shared media','Authenticate each session'][i]+'</label>').join('')+btn('Save security mode','mode','primary')+'<p>Admin access always requires a password.</p>')
 if(page==='Security')html+=panel('Admin access',
 '<p>Admin sessions expire after one hour. Viewer profiles and device pairing are separate.</p>'+
 (d.localOwner?'<label><input id="wifiAdmin" type="checkbox" '+(c.wifiAdmin?'checked':'')+'> Allow admin sign-in over private Wi-Fi</label><p>Keep this off for host-only control. Turning it off signs out remote admins.</p>'+btn('Save admin access','wifiAdmin','primary'):'<p>Only the host can change Wi-Fi administration.</p>')+
 btn('Sign out all admins','logoutAll','danger'))
 if(firstVisit&&page==='Devices')html+='<div class="welcomeOwner" role="status">Admin password saved. '+btn('Review performance','go:Performance')+'</div>'
 if(page==='Devices')html+=pairingPanel()
 if(page==='Security')html+=panel('Link a device','<p>Pairing instructions and certificate details are in Devices.</p>'+btn('Open Devices','go:Devices'))
 if(page==='Devices'||page==='Security')html+=panel('Devices',devices.map(x=>'<div class="orow">'+esc(x.name)+' · '+(x.connected?'Connected':'Saved')+btn('Revoke','revoke:'+x.id,'push danger')+'</div>').join('')||'No paired devices')
 if(page==='Profiles & roles')html+=panel('Server owner','Admin · Password protected')+panel('Client profiles',d.people.map(p=>'<p>'+esc(p.name)+' · Client '+(d.phone?' · Password protected':p.locked?' · Private · PIN':' · Public '+btn('Set PIN','secure:'+p.id))+(d.phone?'':' '+btn('Remove','remove:'+p.id,'danger'))+'</p>').join('')+(d.phone?'Create profiles from Browse & play.':'<input id="person" placeholder="Profile name"> <input type=password id="pin" inputmode="numeric" maxlength="8" pattern="[0-9]{6,8}" title="Use 6 to 8 digits" placeholder="Optional PIN · 6–8 digits"> '+btn('Add profile','profile','primary')))
 if(page==='Performance'){
 if(d.network&&!d.phone)html+='<details class="panel"><summary>Optional plan utilization</summary><label>Plan download speed (Mbps) <input id="plan433" type=number step=any min="0" max="1000000" value="'+(d.network.capacity||'')+'" placeholder="Optional"></label>'+btn('Save plan','bandwidth','primary')+'<p>Enter a plan speed to show the percentage used by AFO. Leave it blank to hide the percentage.</p></details>'
  html+='<div class="host-links" hidden></div>'
 html+=workload()+network433()
  html+='<section class="ohero bench410">'+art(10)+'<small>HOST BENCHMARK</small><strong>'+b.streams+' suggested '+(b.streams===1?'stream':'streams')+'</strong><span>'+b.write+' MB/s local write · '+unit(b.ram)+' memory free · '+unit(b.disk)+' suggested cache</span><div class="orow">'+btn('Run again','bench')+' '+btn('Apply recommendations','apply','primary')+'</div></section>'
  html+=panel('Playback limits',
   '<p>A profile is a person. A stream uses a slot only while media is active. Choose a household preset or set a custom limit.</p>'+
   '<div class="presets410">'+[2,4,6,8].map(n=>btn(n+' streams','preset:'+n)).join('')+'</div>'+
   '<div class="fields410"><label>Strategy '+select('strategy',['Automatic','Hybrid','Manual'],c.strategy)+'</label>'+
   '<label><input id="economy420" type="checkbox" '+(c.economy?'checked':'')+'> Economy mode</label>'+
   '<label>Total streams <input type="number" step="1" id="streams" min="1" max="50" value="'+c.streams+'"></label>'+
   '<label><input type="checkbox" id="restrict410" '+(c.each<c.streams?'checked':'')+'> Limit each profile</label>'+
   '<label>Per profile <input type="number" step="1" id="each" max="50" min="1" value="'+c.each+'"></label></div>'+
   '<p>Economy limits video read-ahead to one block. Automatic protection can reduce background work further without changing your stream limits. Overview shows live status.</p>'+
   '<p id="strategyNote" ></p><p role="status" id="limitNote"></p>'+btn('Save changes','save','primary')+
   '<details><summary>What counts?</summary><p>Limits apply to supported server media sessions. Direct external players can connect independently. Multiple tabs on one device can share a slot. Actual capacity varies with bitrate, storage and Wi-Fi. The benchmark estimates local capacity without testing live playback.</p></details>')
 }
 if(page==='Storage & cache'){
 html+=panel('Streaming cache',unit(Math.ceil(disk.size/1048576))+' used'+meter(disk.size/1048576/Math.max(1,disk.limit)*100)+'<label>Cache limit　<b id="amount"></b><input type=range id=limit min=0 max="'+Math.max(disk.limit,Math.min(51200,Math.max(256,b.free-1024)))+'" step=256 value="'+disk.limit+'"></label>'+btn('Clear cache','clear'))+panel('Profile quotas',d.people.map(p=>'<div class="orow">'+esc(p.name)+(p.cached==null?'':' · '+volume433(p.cached)+' used')+'<input class="push quota" data-id="'+esc(p.id)+'" type=number min=0 placeholder="Auto" value="'+(c.quota[p.id]??'')+'"> MB</div>').join('')+'<p id="share"></p><label><input id="borrow" type=checkbox '+(c.borrow?'checked':'')+'> Borrow unused space</label>'+btn('Save changes','save','primary'))
 }
 if(page==='Source Discovery')html+=sourceDashboard(d.sourceDiscovery)
 if(page==='Sources')html+=btn('✧ Source Discovery','go:Source Discovery','primary')
 if(page==='Sources'&&d.phone)html+=panel('Media sources','Use Browse & play on the phone to manage sources.')
 if(page==='Sources'&&!d.phone)html+=panel('Online providers',Object.entries(o.providers).map(([k,v])=>'<label><input class="provider" data-id="'+k+'" type=checkbox '+(o.enabled[k]?'checked':'')+'> '+esc(v)+'</label>').join('')+btn('Save providers','providers','primary')+' '+btn('+ Add Source','add'))
 if(page==='Client apps'&&d.phone&&a.ip.includes(':8787'))html+=panel('Client apps','Start Host on Wi-Fi on this phone to share the installers.')
 else if(page==='Client apps')html+=panel('Client apps',['phone.apk','https://github.com/NareshKr3-hash/All-for-One/releases/latest/download/AFO-TV.apk','lg.ipk','samsung.zip'].map((n,i)=>'<p><a href="'+(i===1?n:esc(a.ip)+'install/'+n)+'">'+['Android phone','Android TV / Google TV · GitHub','LG developer launcher','Samsung project'][i]+'</a></p>').join(''))
 if(page==='Diagnostics')html+=panel('Server diagnostics','<p>Uptime '+Math.floor(d.uptime/60)+' minutes</p><p>Free storage '+unit(b.free)+'</p><p>Discovery · '+esc(a.discovery)+'</p>'+btn('Refresh','list')+' '+btn('Server power','power'))
 const draft=page==='Source Discovery'&&cmd440!=='schedule440'&&main.querySelector('.sdSchedule[data-edited]')?readSchedule440():null
 main.innerHTML=html
 if(draft&&el('day440')){
  main.querySelector('.sdSchedule').dataset.edited='1'
  el('day440').selectedIndex=draft.day-1;el('hour440').selectedIndex=draft.hour
  el('auto440').checked=draft.auto;el('weekly440').checked=draft.enabled
 }
 if(page==='Source Discovery')scannerMode440()
 if(page==='Overview'||page==='Devices'||page==='Performance')window.afoLinks.show(main.querySelector('.host-links'),a)
 runClock()
 if(el('streams')){
  const mode=el('strategy'),total=el('streams'),each=el('each'),separate=el('restrict410')
  const draw=()=>{
   const automatic=mode.value==='Automatic'
   if(automatic){total.value=b.streams;each.value=Math.min(d.phone?1:2,b.streams);separate.checked=+each.value<+total.value}
   total.disabled=separate.disabled=automatic
   each.disabled=automatic||!separate.checked
   each.max=total.value
   el('strategyNote').textContent=automatic?'Saving applies benchmark stream limits and adjusts the cache.':mode.value==='Hybrid'?'Start from the benchmark and adjust the limits.':'Choose 1–50 total streams. The device may support fewer.'
   el('limitNote').textContent=!total.validity.valid||!total.value||(!each.disabled&&(!each.validity.valid||!each.value))?'Use whole numbers. The per-profile limit cannot exceed the total.':(+total.value>b.streams?'Above the benchmark estimate. Test on your Wi-Fi. ':'')+(separate.checked?'':'All profiles share the available slots.')
   document.querySelectorAll('.presets410 button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.k.split(':')[1]===+total.value)))
  }
  total.oninput=each.oninput=mode.onchange=separate.onchange=draw
  draw()
 }
 if(el('limit')){main.oninput=()=>{if(!el('limit'))return;const total=+el('limit').value;el('amount').textContent=unit(total);let left=total,auto=0;document.querySelectorAll('.quota').forEach(x=>x.value===''?auto++:left-=+x.value);el('share').textContent=left<0?'Quotas exceed total':auto?unit(Math.floor(left/auto))+' per automatic profile':unit(left)+' remaining'};main.oninput()}
}
document.addEventListener('click',ev=>{
 const key=ev.target.closest('[data-k]')?.dataset.k;if(!key)return
 const [cmd,id]=key.split(':')
 if(cmd==='go'||cmd==='library')firstVisit=false
 if(sheet.open)sheet.close()
 if(cmd==='schedule440')return request(cmd,readSchedule440())
 if(['approve440','ignore440','restore440','scan440'].includes(cmd))return request(cmd,{id})
 if(cmd==='preset'){
  el('strategy').value='Manual';el('streams').value=id
  el('each').value=Math.min(+id,Math.max(1,+el('each').value))
  el('streams').oninput();return
 }
 if(cmd==='wifiAdmin'){
  const enabled=el('wifiAdmin').checked
  if(enabled&&!confirm('Allow admin sign-in and server control on private Wi-Fi over HTTPS?'))return
  return request(cmd,{enabled})
 }
 if(cmd==='logoutAll'){if(confirm('Sign out every admin including you? Viewer sessions will stay connected.'))return request(cmd);return}
 if(cmd==='dismiss')return request()
 if(cmd==='library'||cmd==='add'){location.href=d.phone?(location.protocol==='https:'?'/index.html':'/'):location.protocol==='https:'?'/tv#computer':cmd==='add'?'/#add':'/';return}
 if(cmd==='go'){page=id;scrollTo(0,0);return request()}
 if(cmd==='power')return pop('<h2>Stop AFO?</h2><p>'+Object.keys(d.active).length+' active streams. The host device will stay on.</p>'+btn('After playback ends','drain')+' '+btn('Restart server','restart')+'<label>Delay in minutes <input type=number id=delay min=0 max=1440 value=0></label>'+btn('Shut down','stop','danger'))
 if(cmd==='stop')return request(cmd,{delay:+el('delay').value*60})
 if(cmd==='mode'){const value=document.querySelector('[name=m]:checked').value;if(value!==d.config.mode&&confirm('This will disconnect clients and clear trusted devices. Continue?'))request(cmd,{value});return}
 if(cmd==='clearUsage'){
  if(confirm('Clear all usage history and live counters for every profile and device? Your media, profiles and watch progress will stay.'))return request(cmd)
  return
 }
 if(cmd==='remove'||cmd==='revoke'||cmd==='clear'||cmd==='restart'){if(confirm(cmd==='clear'&&d.network?'Clear streaming cache and network history? Playback may be interrupted.':'Confirm '+cmd+'? Playback may be interrupted.'))request(cmd,{id});return}
 if(cmd==='issue'){page='Devices';firstVisit=false}
 if(cmd==='bench')page='Performance'
 if(cmd==='bandwidth'){const f=el('plan433');if(f.reportValidity())return request('bandwidth',{mbps:+f.value});return}
 if(cmd==='secure'){
  return pop('<h2>Make profile private</h2><p>Existing profile sessions will end. Next time, select the profile and enter the PIN.</p><label>New PIN<input type="password" id="lock437" required inputmode="numeric" maxlength="8" autocomplete="new-password" pattern="[0-9]{6,8}" placeholder="6–8 digits"></label><p id="error437" role="alert"></p>'+btn('Set PIN','pin437:'+id,'primary'))
 }
 if(cmd==='pin437'){
  const pin=el('lock437').value
  if(!/^[0-9]{6,8}$/.test(pin)){el('error437').textContent='Use 6 to 8 digits.';sheet.showModal();return}
  el('lock437').value=''
  return request('protect',{id,pin})
 }
 if(cmd==='profile'){
  if(el('pin').reportValidity())return request(cmd,{name:el('person').value,pin:el('pin').value})
  return
 }
 if(cmd==='providers')return request(cmd,{enabled:Object.fromEntries([...document.querySelectorAll('.provider')].map(x=>[x.dataset.id,x.checked]))})
 if(cmd==='save'||cmd==='apply'){
 const config=JSON.parse(JSON.stringify(d.config));let disk=d.online.disk.limit
 if(el('streams')&&cmd==='save'){
  for(const x of [el('streams'),el('each')])if(!x.disabled){x.required=true;if(!x.reportValidity())return}
  config.economy=el('economy420').checked
  config.streams=+el('streams').value;config.each=el('restrict410').checked?+el('each').value:config.streams;config.strategy=el('strategy').value
 }
 if(el('limit')){disk=+el('limit').value;config.borrow=el('borrow').checked;config.quota=Object.fromEntries([...document.querySelectorAll('.quota')].filter(x=>x.value!=='').map(x=>[x.dataset.id,+x.value]))}
 if(cmd==='apply'){if(!confirm('Replace total, per-profile and cache limits with the latest benchmark estimates?'))return;config.streams=d.bench.streams;config.each=Math.min(d.phone?1:2,config.streams);disk=d.bench.disk}
 return request('save',{config,disk})
 }
 request(cmd)
})
request()
