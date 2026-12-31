'use strict'
// One matcher for Central, paired browsers and the Android app. No requests while typing.
;(function(root){
 const seeds=['Forrest Gump','The Flintstones','The Gods Must Be Crazy','One Piece','Inception','Interstellar','Naruto','Attack on Titan','Demon Slayer','Dragon Ball','Death Note','Jujutsu Kaisen','Bleach','Fullmetal Alchemist','Chainsaw Man','Hunter x Hunter','My Hero Academia','One Punch Man','Solo Leveling','Spirited Away','The Matrix','Avatar','Oppenheimer','The Dark Knight','The Avengers','Spider-Man','Iron Man','Harry Potter','Titanic','Breaking Bad','Stranger Things','Game of Thrones','Dune','Hokusai','Katsudo','Sherlock','Guardians of the Galaxy Vol. 2','The Lego Movie','The Super Mario Bros. Movie','The Lord of the Rings','Cowboy Bebop','Tokyo Ghoul','The Last of Us','The Simpsons','Jurassic Park','The Lion King','Finding Nemo','The Godfather','The Office','Friends','Better Call Saul','Naruto Shippuden','Dragon Ball Z','Fullmetal Alchemist Brotherhood','Black Clover','Sword Art Online','The Batman','Deadpool','The Shawshank Redemption','The Walking Dead','The Big Bang Theory','The Mandalorian','Blue Lock','Vinland Saga','Squid Game','Money Heist']
 const typed={
  Series:['Breaking Bad','Stranger Things','Game of Thrones','Sherlock','The Last of Us','The Simpsons','The Office','Friends','Better Call Saul','The Walking Dead','The Big Bang Theory','The Mandalorian','Squid Game','Money Heist','Dark','Severance','Chernobyl','The Flintstones'],
  Anime:['One Piece','Naruto','Attack on Titan','Demon Slayer','Dragon Ball','Death Note','Jujutsu Kaisen','Bleach','Fullmetal Alchemist','Chainsaw Man','Hunter x Hunter','My Hero Academia','One Punch Man','Solo Leveling','Spirited Away','Cowboy Bebop','Tokyo Ghoul','Naruto Shippuden','Dragon Ball Z','Fullmetal Alchemist Brotherhood','Black Clover','Sword Art Online','Blue Lock','Vinland Saga','Spy x Family'],
  Music:['Bach','Chopin','Loyalty Freak Music','Komiku','Kimiko Ishizaka','Musopen','Lo-Fi Ambient Songs','The Open Goldberg Variations','Indie','Classical','Jazz','Hindi','Tamil','Punjabi','Telugu']
 }
 typed.Movie=seeds.filter(s=>!typed.Series.includes(s)&&!typed.Anime.includes(s)&&s!=='Hokusai').concat(['The Flintstones','Naruto the Movie','One Piece Film: Red','Parasite','Arrival','The Prestige'])
 typed.Manga=typed.Anime.filter(t=>!['Spirited Away','Cowboy Bebop','Fullmetal Alchemist Brotherhood','Naruto Shippuden'].includes(t)).concat(['Hokusai','Kimi ni Todoke','Slam Dunk!','Silver Spoon','Cross Game','Golden Kamuy','Yotsuba to!'])
 function pool(kind,extra=[]){
  const base=kind==='All'?[...seeds,...Object.values(typed).flat()]:typed[kind]||[]
  return [...new Set([...extra,...base].filter(s=>typeof s==='string'&&s.trim()&&s.length<=128))]
 }
 const language=value=>{
  if(!value)return ''
  const code=String(value).trim().toLowerCase().split(/[-_]/)[0]
  if(!/^[a-z]{2,3}$/.test(code))return String(value)
  try{return new Intl.DisplayNames(['en'],{type:'language'}).of(code)||String(value)}catch{return String(value)}
 }
 const musicText=r=>[r.title,r.artist,r.creator,r.album,r.genre,r.language,language(r.language),...(Array.isArray(r.tags)?r.tags.map(x=>x?.name||x):[])].filter(Boolean).join(' ')
 function tips(input,current,extras,select){
  const box=document.createElement('div')
  box.className='tips440';box.hidden=true;box.setAttribute('aria-label','Search suggestions');input.after(box)
  const close=()=>{box.hidden=true;box.replaceChildren()}
  function update(){
   close()
   if(document.activeElement!==input||input.value.trim().length<2)return
   const k=current()
   for(const {title} of rank(input.value,pool(k,extras(k)),true).slice(0,6)){
    const b=document.createElement('button');b.type='button';b.textContent=title
    b.onclick=()=>{close();input.value=title;select(title)}
    box.append(b)
   }
   box.hidden=!box.childElementCount
  }
  input.addEventListener('input',update);input.addEventListener('focus',update)
  document.addEventListener('pointerdown',e=>{if(e.target!==input&&!box.contains(e.target))close()},true)
  document.addEventListener('focusin',e=>{if(e.target!==input&&!box.contains(e.target))close()})
  document.addEventListener('keydown',e=>{
   if(box.hidden||e.target!==input&&!box.contains(e.target))return
   if(e.key==='Escape'){input.focus();close();e.preventDefault()}
   if(e.key==='Enter'&&e.target===input)close()
   if(['ArrowDown','ArrowUp'].includes(e.key)){const all=[input,...box.children];e.preventDefault();all[(all.indexOf(e.target)+all.length+(e.key==='ArrowDown'?1:-1))%all.length].focus()}
  },true)
  return close
 }
 const clean=t=>String(t||'').trim().normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
 const compact=t=>clean(t).replace(/[^\p{L}\p{N}]/gu,'')
 const key=t=>compact(clean(t).replace(/^(?:the|an|a)\s+/,''))
 const digits=t=>(t.match(/\d+/g)||[]).join('-')
 // Adjacent transpositions count as a single edit.
 function typoCount(a,b){
 let prev=null,row=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
  const next=[i]
  for(let j=1;j<=b.length;j++){
   let cost=Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1]))
   if(i>1&&j>1&&a[i-2]===b[j-1]&&a[i-1]===b[j-2])cost=Math.min(cost,prev[j-2]+1)
   next.push(cost)
  }
  prev=row;row=next
 }
 return row[b.length]
}
 function distance(a,b){
  if(!a||!b)return 99
  if(a===b)return 0
  const n=Math.min(a.length,b.length)
  const limit=n<4?0:n<7?1:n<13?2:3
  if(!limit||Math.abs(a.length-b.length)>limit||Math.max(a.length,b.length)>96||digits(a)!==digits(b))return 99
  if(n<=5&&b.startsWith(a))return 99
  const d=typoCount(a,b)
  return d<=limit?d:99
 }
 function rank(raw,titles=seeds,partial=false){
  const a=compact(raw),b=key(raw),seen=new Map()
  if(b.length<2)return []
  for(const title of titles){
   if(!title||title.length>128)continue
   const t=compact(title),k=key(title)
   if(seen.has(t))continue
   let cost=t===a?-2:k===b?-1:distance(b,k)
   if(cost===99&&partial)cost=k.startsWith(b)?5:k.includes(b)?7:99
   if(cost<99)seen.set(t,{title,cost})
  }
  return [...seen.values()].sort((a,b)=>a.cost-b.cost||a.title.length-b.title.length)
 }
 function suggest(raw,titles=seeds){
  const [a,b]=rank(raw,titles)
  if(!a||a.cost===b?.cost||a.cost===-2&&clean(raw)===clean(a.title))return ''
  return a.title
 }
 const hints={movie:'Movie',movies:'Movie',film:'Movie',films:'Movie','tv show':'Series','tv series':'Series',series:'Series',tv:'Series',anime:'Anime',manga:'Manga',music:'Music'}
 function parse(raw,kind='All',literal=false,titles=null){
  let q=raw.trim(),year='',hint=''
  const original=q
  if(literal||!q)return {q,kind,year,literal,display:''}
  const supplied=titles; titles=titles||pool(kind)
  const known=t=>titles.some(v=>compact(v)===compact(t))
  for(let i=0;i<2&&!known(q);i++){
   const dated=!year&&/^(.+?)\s+\(?(19\d\d|20\d\d)\)?$/.exec(q)
   if(dated){q=dated[1].trim();year=dated[2];continue}
   const what=!hint&&/^(.+?)\s+(movies?|films?|tv series|tv show|series|tv|anime|manga|music)$/i.exec(q)
   if(!what||what[1].length<3)break
   hint=hints[what[2].toLowerCase()]
   if(kind!=='All'&&kind!==hint)break
   kind=hint;q=what[1].trim()
  }
  if(!['Music','Manga'].includes(kind))q=suggest(q,supplied||pool(kind))||q
  return {q,kind,year,literal,display:q===original&&!year?'':q+(year?' ('+year+')':'')}
 }
 // An exact match always outranks a related series, subtitle or fuzzy result.
 function score(spec,title,year=''){
  if(spec.year&&spec.year!==String(year).slice(0,4))return 99
  const a=compact(spec.q),b=compact(title)
  if(!a||!b)return 99
  if(a===b||year&&b+year===a)return 0
  if(spec.literal)return a.length>=4&&b.startsWith(a)?4:99
  const x=key(spec.q),y=key(title)
  if(x===y)return 0
  if(!x)return 99
  if(x.length>=4&&(y.startsWith(x)||b.startsWith(a)))return 4
  const main=key(String(title).split(/[:：]|\s+[-–—]\s+/)[0])
  if(x===main)return 4
  if(/\d$/.test(x)&&x===y.replace(/(?:part|chapter|vol(?:ume)?)(one|two|three|four|five|\d+)$/,(_,v)=>({one:1,two:2,three:3,four:4,five:5})[v]||v))return 1
  const cost=Math.min(distance(x,y),distance(x,main))
  return cost===99?99:cost+Number(x[0]!==y[0])
 }
 // If an enabled catalog returned no close hit, try one alternate spelling.
 // Only run after submission. Score every new title against the original query.
 function retry(spec,rows){
  if(!spec||spec.literal||spec.display||!Array.isArray(rows))return ''
  const q=spec.q
  if(q.length<6||q.length>64||/\d/.test(q)||rows.some(r=>score(spec,r.title,r.year)===0))return ''
  const words=q.split(/\s+/).filter(w=>w.length>=4)
  if(words.length>=2)return words.sort((a,b)=>b.length-a.length)[0]
  if(!/^[a-z]+$/i.test(q))return ''
  const doubled=q.replace(/([aeiou])([bdflmnprst])(?=[aeiou])/i,'$1$2$2')
  if(doubled!==q)return doubled
  return q.slice(0,Math.max(4,Math.ceil(q.length*.65)))
 }
 function library(raw,kind){
  if(!raw.trim())return ()=>true
  const spec=parse(raw,kind),needle=compact(raw),q=key(spec.q)
  return r=>{
   if(spec.kind!=='All'&&spec.kind!==r.kind)return false
   const t=compact(r.kind==='Music'?musicText(r):r.title)
   if(needle&&t.includes(needle))return true
   if(spec.year&&!String(r.year||r.title).includes(spec.year))return false
   return !!q&&(t.includes(q)||score(spec,r.title,r.year||spec.year)<99)
  }
 }
 root.AfoTitles={language,pool,tips,musicText,compact,key,typoCount,seeds,rank,suggest,parse,score,library,retry}
})(typeof window==='undefined'?globalThis:window)
