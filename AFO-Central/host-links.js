// Show only addresses the host currently advertises. Never render certificate material here.
(() => {
 const css=document.createElement('style')
 css.textContent=`
 .host-links[hidden]{display:none!important}
 .host-links{display:flex;flex-wrap:wrap;align-items:center;gap:12px 25px;box-sizing:border-box;min-width:0;width:100%;margin:0 0 18px;padding:13px 17px;border-radius:16px;border:1px solid #ffffff1e;background:linear-gradient(110deg,#ffffff0f,#ffffff04),var(--low,#191320);color:white;font:500 14px/1.4 system-ui,sans-serif;text-align:left}
 .host-links .net-title{display:flex;gap:8px;align-items:center;font-size:13px;font-weight:700;letter-spacing:.015em;color:var(--mint,var(--lit,#77e8c2))}
 .net-title:before{content:'';width:7px;height:7px;background:currentColor;box-shadow:0 0 0 4px #77e8c212;border-radius:50%}
 .host-links .net-pair{display:grid;gap:2px;min-width:0;flex:1 1 216px}
 .host-links .net-label{font-size:11px;font-weight:700;letter-spacing:.055em;color:#c7c1d0;text-transform:uppercase}
 .host-links .net-value{font:600 14px/1.42 system-ui,sans-serif;user-select:all;-webkit-user-select:all;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;letter-spacing:0;color:#fff}
 .host-links .net-note{font-size:13px;color:#e5daec}
 .owner .ohero+.host-links{margin-top:12px}
 .owner .login .host-links{margin-top:18px}
 @media(max-width:620px){.host-links{gap:7px;padding:12px 14px;border-radius:14px}.host-links .net-title{width:100%}.host-links .net-pair{grid-template-columns:44px minmax(0,1fr);align-items:baseline;flex-basis:100%}.host-links .net-value{font-size:13px}.host-links .net-label{font-size:10px}}
 `
 document.head.append(css)
 function show(root,data){
  if(!root)return
  root.textContent=''
  root.hidden=true
  if(!data?.ip||/^https?:\/\/(127\.|localhost[:/])/.test(data.ip))return
  root.hidden=false
  function add(parent,cls,s){
   const el=document.createElement('div');el.className=cls;el.textContent=s;parent.appendChild(el);return el
  }
  function row(label,address){
   const line=add(root,'net-pair','')
   add(line,'net-label',label)
   add(line,'net-value',address)
  }
  add(root,'net-title',data.ip.startsWith('https:')?'Server online':'Legacy sharing · HTTP')
  row('IP',data.ip)
  if(data.name&&!/^Unavailable|^Starting/.test(data.discovery||''))row('DNS',data.name)
  else if(data.ip.startsWith('https:'))add(root,'net-note',data.discovery==='Starting'?'Finding local name…':'Local name unavailable. Use the IP address.')
  if(root.dataset.pairLink==='1'&&location.hostname==='127.0.0.1'){
   const link=document.createElement('a')
   link.href='/admin#devices';link.className='pairShortcut';link.textContent='Link a device'
   root.append(link)
  }
 }
 async function refresh(root){
  if(!root||location.hostname!=='127.0.0.1'&&location.hostname!=='localhost')return
  try{
   const res=await fetch('/connection',{cache:'no-store'})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(!root.isConnected)return
   show(root,data)
   if(data.discovery==='Starting')setTimeout(()=>refresh(root),2000)
  }catch{root.hidden=true}
 }
 window.afoLinks={show,refresh}
})()
