'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const {fixture}=require('./AFO-Central/test_player.js')
const ocr=process.env.AFO_OCR_ASSETS||'android/assets'
const ocrFiles=['eng.traineddata.gz','worker.min.js','tesseract.min.js','tesseract-core-lstm.wasm.js']
const missingOCR=ocrFiles.filter(file=>!fs.existsSync(path.join(ocr,file)))
if(missingOCR.length){
 const reason='missing OCR files: '+missingOCR.join(', ')
 if(process.env.AFO_OCR_ASSETS)throw Error(reason)
 console.log('SKIP image-to-speech check, '+reason+'. See MAINTAINERS.md.')
}
const shots=process.env.AFO_TEST_SHOTS
const picture=async(p,name)=>{if(shots)await p.screenshot({path:path.join(shots,name+'.png')})}
const fake=[{title:'Silence',artist:'Amal',genre:'Ambient',language:'Hindi',kind:'Music',type:'audio',src:'/central/'+'c'.repeat(32)}]
const control={config:{},bench:{},online:{enabled:{},disk:{}},devices:[],active:{},addr:{ip:'https://localhost/'},
 sourceDiscovery:{auto:true,enabled:true,day:7,hour:3,items:[{name:'Added',host:'media.fsfe.org',added:true,ok:true},{name:'Candidate',host:'peertube.debian.social',ok:true,at:Date.now(),ms:52}],history:[]}}
const calls=[],videos=[],freefyVisits=[]
function silentWav(){
  const data=Buffer.alloc(160044)
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16)
  data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(8000,24);data.writeUInt32LE(16000,28)
  data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(data.length-44,40)
  return data
}
async function simulate(r){
 const url=new URL(r.request().url()),file=url.pathname.slice(1)
 if(url.hostname==='freefy.app'){
  freefyVisits.push([url.href,r.request().headers().referer||''])
  return r.fulfill({contentType:'text/html',body:'<label>Test website <input></label>'})
 }
 if(url.hostname==='www.youtube-nocookie.com'){
  videos.push(url.href)
  return r.fulfill({contentType:'text/html',body:'<p>Offline player fixture</p>'})
 }
 if(file==='online'||file==='tv/search'){
  const d=r.request().postDataJSON()
  if(d.provider==='itunes'){
   calls.push(d)
   const rows=Array.from({length:24},(_,i)=>({title:'Test title '+i,artist:'Karan Aujla',album:'Album',genre:i%2?'Punjabi':'Pop',ms:121000,year:'2025'}))
   return r.fulfill({json:{rows:[...rows,rows[0],{title:'Unrelated',artist:'Other'}]}})
  }
  if(d.provider==='channelSongs'){
   calls.push(d)
   if(d.term==='Test title 9')return r.fulfill({json:{playlist:true,rows:[
    {id:'fakeId44009',artist:'Another Artist',title:'Test title 9'},
    {id:'fakeId44019',artist:'Home label',title:'Karan Aujla - Test title 9 (Official Video)'}
   ]}})
   if(d.term==='Test title 11')return r.fulfill({json:{playlist:true,rows:[
    {id:'fakeId44027',artist:'Karan Aujla',title:'Test title 11'},
    {id:'fakeId44028',artist:'Karan Aujla',title:'Test title 11 (Official Audio)'}
   ]}})
   if(d.term==='Test title 5')return r.fulfill({json:{rows:[],publicMatches:[
    {id:'fakeId44015',artist:'Unrelated uploader',title:'Karan Aujla - Test title 5 (Official Video)'},
    {id:'fakeId44016',artist:'Karan Aujla - Topic',title:'Test title 5'}
   ]}})
   return r.fulfill({json:d.term==='Test title 7'?{rows:[{id:'fakeId44004',artist:'Karan Aujla',title:'Test title 7 (Official Video)'}]}:{rows:[],off:true}})
  }
  if(d.provider==='audio')calls.push(d)
  if(d.provider==='audio'&&d.term==='Karan Aujla')return r.fulfill({json:{rows:[]}})
  if(d.provider==='audio')return r.fulfill({json:{rows:[
   {title:'Test title 1',artist:'Wrong artist',src:fake[0].src,license:'pdm'},
   {title:'Test title 3',artist:'Karan Aujla',src:fake[0].src,license:'cc0'}
  ]}})
  if(d.action==='smart440'){calls.push(d);return r.fulfill({json:{prepared:true}})}
 }
 if(file==='catalog')return r.fulfill({json:{rows:fake}})
 if(file==='tv/library')return r.fulfill({json:fake})
 if(file==='control'){
  calls.push(r.request().postDataJSON())
  return r.fulfill({json:control})
 }
 if(file==='admin.js'||file==='admin.html')return r.fulfill({path:path.join('AFO-Central',file)})
 if(ocrFiles.includes(file))return r.fulfill({path:path.join(ocr,file),contentType:file.endsWith('js')?'text/javascript':'application/octet-stream'})
 if(file===''){
  return r.fulfill({path:'AFO-Central/index.html',headers:{'content-security-policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; media-src 'self' blob:; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-src https://www.youtube-nocookie.com/embed/ https://freefy.app; object-src 'none'"}})
 }
 if(file.includes('central/ccc')){
  const data=silentWav()
  return r.fulfill({contentType:'audio/wav',body:data})
 }
 return fixture(r)
}
async function test(browser,phone){
 videos.length=freefyVisits.length=0
 const ctx=await browser.newContext({viewport:phone?{width:360,height:820}:{width:1366,height:890}})
 await ctx.route('**/*',simulate)
 const p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(5000)
 try{
  await p.goto('https://afo.invalid/'+(phone?'tv#phone':''))
  const tile=p.locator('#rotatingPicks [data-x="pick1"]')
  await tile.waitFor()
  const sizes=[]
  for(const look of ['Cinema','Immersive',phone?'Cinema':'Explorer']){
   if(phone){
    await p.locator('header [data-x="profile"]').click()
    await p.locator('#sheet [data-x=layout]').click()
   }else await p.locator('[data-x=layout]:visible').first().click()
   await p.locator('#sheet [data-x=view'+look+']').click()
   const size=await p.locator('#banner').boundingBox()
   sizes.push(size.height)
   if(!phone&&look==='Cinema'){
    assert.equal(await p.locator('[data-x=profile]:visible').count(),1)
    const tab=await p.locator('#navSlot nav button:is(.active,[aria-pressed=true])').first().evaluate(e=>{
     const cs=getComputedStyle(e)
     return [cs.backgroundImage,cs.borderBottomWidth]
    })
    assert.deepEqual(tab,['none','3px'])
   }
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await picture(p,look+'-'+phone)
  }
  assert(sizes[1]>sizes[0]+45)
  await tile.waitFor()
  const preloads=()=>calls.filter(x=>x.action==='smart440').length
  let count=preloads()
  if(phone){
   await tile.focus();await p.waitForTimeout(550)
   assert.equal(preloads(),count)
   await p.evaluate(()=>{window.afoUnmeteredUntil440=Date.now()+15000})
   await tile.blur()
  }
  await tile.focus();await p.waitForTimeout(650)
  assert.equal(preloads(),count+1)
  assert.equal(calls.filter(x=>x.action==='smart440').at(-1).term,'tt0109830')
  await p.locator('header [data-x="profile"]').click()
  await p.locator('#smart440').uncheck()
  await p.locator('#sheet [data-x="dismiss"]').click()
  await p.locator('#rotatingPicks [data-x="pick4"]').focus()
  await p.waitForTimeout(600)
  assert.equal(preloads(),count+1)
  const nav=k=>p.locator('nav').getByText(k,{exact:true}).click()
  const input=p.locator(phone?'#findTV':'#query')
  for(const [k,s,expect] of [['Movies','flinstone','The Flintstones'],['TV','braking bad','Breaking Bad'],['Anime','one peice','One Piece'],['Manga','Kimi','Kimi ni Todoke'],['Music','Ama','Amal']]){
   await nav(k);await input.fill(s)
   await p.locator('.tips440 button').getByText(expect,{exact:true}).first().waitFor()
   await input.fill('')
  }
  await input.fill('Naruto');assert.equal(await p.locator('.tips440 button').count(),0);await input.fill('')
  await p.locator('.music440').waitFor()
  await picture(p,'music-'+phone)
  {
   const launch=p.getByRole('button',{name:'Open Freefy mini browser'})
   const mini=p.getByRole('region',{name:'Freefy mini browser'})
   assert.equal(freefyVisits.length,0)
   await launch.click()
   const frame=mini.frameLocator('iframe').getByLabel('Test website')
   await frame.fill('Saved inside this frame')
   assert.deepEqual(freefyVisits,[['https://freefy.app/','']])
   assert.equal(await mini.locator('iframe').getAttribute('sandbox'),'allow-scripts allow-same-origin allow-presentation')
   assert.equal(await mini.locator('iframe').getAttribute('referrerpolicy'),'no-referrer')
   const before=await mini.boundingBox()
   assert(before.width<=p.viewportSize().width&&before.height<=p.viewportSize().height)
   const head=mini.locator('.ffMove440')
   await head.press('ArrowUp')
   assert((await mini.boundingBox()).y<before.y)
   await mini.getByRole('button',{name:'Expand Freefy'}).click()
   assert.equal(Math.round((await mini.boundingBox()).width),p.viewportSize().width)
   await mini.getByRole('button',{name:'Restore mini browser'}).click()
   assert.equal((await mini.boundingBox()).width,before.width)
   if(!phone){
    const point=await head.boundingBox()
    await p.mouse.move(point.x+16,point.y+12);await p.mouse.down()
    await p.mouse.move(point.x-160,point.y-20,{steps:8});await p.mouse.up()
    assert((await mini.boundingBox()).x<before.x-100)
   }
   if(phone){
    await mini.getByRole('button',{name:'Shrink Freefy for browsing'}).click()
    assert((await mini.boundingBox()).height<before.height*.65)
   }
   await nav('Anime');await nav('Music')
   assert.equal(await frame.inputValue(),'Saved inside this frame')
   assert.equal(freefyVisits.length,1)
   await picture(p,'mini-browser-'+phone)
   await mini.getByRole('button',{name:'Reload Freefy home'}).click()
   await frame.waitFor()
   await p.waitForFunction(()=>!!document.querySelector('.freefy440 iframe'))
   await frame.fill('')
   await mini.getByRole('button',{name:'Close Freefy'}).click()
   assert.equal(await mini.count(),0)
   await launch.click()
   await frame.waitFor()
   assert(await p.evaluate(()=>AfoMusic.back()))
   assert.equal(await mini.count(),0)
   await launch.click()
   await frame.waitFor()
   await p.evaluate(r=>AfoMusic.play([r]),fake[0])
   await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
   assert.equal(await mini.count(),0)
   await p.getByRole('button',{name:'Close music player'}).click()
   console.log('PASS opt-in, isolated Freefy window, drag, expand, navigation continuity, close and Back')
  }
  assert.equal(await p.locator('.music440 .cover440:visible').count(),13)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.locator('.music440 .bar440 button').nth(1).click()
  assert.equal(await p.locator('.music440 .cover440:visible').count(),0)
  await p.locator('.music440 .fav440').first().click()
  await p.locator('.music440 .filters440 button').nth(1).click()
  assert.equal(await p.locator('.music440 .track440').count(),1)
  await p.locator('.music440 .track440').click()
  await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
  assert.equal(await p.locator('.freefy440').count(),0)
  await picture(p,'list-'+phone)
  await nav('Anime')
  assert(await p.locator('.dock440 audio').evaluate(x=>!x.paused))
  await nav('Music');assert.equal(await p.locator('.music440 .cover440:visible').count(),0)
  await p.evaluate(()=>AfoMusic.context('another'));assert.equal(await p.locator('.dock440').count(),0)
  await input.fill('Karan Aujla')
  await input.press('Enter')
  const dir=p.locator('.directory440')
  await dir.locator('.songs440 button').first().waitFor()
  assert.equal(await dir.locator('.songs440 button').count(),12)
  await dir.getByText(/Show more/).click()
  assert.equal(await dir.locator('.songs440 button').count(),24)
  await dir.locator('.bar440 select').selectOption('Punjabi')
  assert.equal(await dir.locator('.songs440 button').count(),12)
  assert.equal(await dir.locator('audio,iframe,img,a').count(),0)
  assert(await dir.locator('.songs440').evaluate(el=>el.clientWidth>=el.parentNode.clientWidth*.94))
  assert(await dir.locator('.songs440 b').first().evaluate(el=>el.clientWidth>=105))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await dir.locator('.songs440 button').first().click()
  await dir.getByText(/No recording found/).first().waitFor()
  await dir.locator('.songs440 button').nth(1).click()
  await dir.getByRole('button',{name:'Play Test title 3 by Karan Aujla'}).waitFor()
  await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
  await p.getByRole('button',{name:'Close music player'}).click()
  assert.equal(await input.inputValue(),'Karan Aujla')
  {
  const song=dir.locator('.songs440>div').first()
  const selector=song.locator('select.source440'),find=song.locator('button')
  const second=dir.locator('.songs440>div').nth(1)
  const lookups=()=>calls.filter(x=>x.provider==='audio'&&x.term==='Test title 1').length
  const before=lookups()
  await selector.selectOption('local')
  await find.click()
  await song.getByText(/No matching song and artist/).waitFor()
  assert.equal(lookups(),before)
  await selector.selectOption('archive')
  await find.click()
  await song.getByText(/No matching song and artist/).waitFor()
  assert.equal(calls.filter(x=>x.provider==='audio').at(-1).audioSource,'archive')
  await second.locator('select').selectOption('open')
  await second.locator('button').click()
  await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
  assert.equal(calls.filter(x=>x.provider==='audio').at(-1).audioSource,'open')
  await p.getByRole('button',{name:'Close music player'}).click()
  await selector.selectOption('youtube')
  assert.equal(await find.innerText(),'Search video')
  assert.equal(videos.length,0)
  await find.click()
  await song.getByText(/No channel is required/).waitFor()
  const third=dir.locator('.songs440>div').nth(2)
  await third.locator('select').selectOption('youtube')
  await third.locator('button').click()
  await third.getByText(/Test title 5.*Karan Aujla - Topic.*No playable copy/).waitFor()
  assert.equal(videos.length,0)
  assert.equal(await p.locator('dialog.videoSource440 iframe').count(),0)
  const toggle=dir.locator('.videoOrder440 button')
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-pressed'),'true')
  const audioCount=()=>calls.filter(x=>x.provider==='audio').length
  const initial=audioCount()
  await dir.locator('.songs440>div').nth(4).locator('b').click()
  const player=p.locator('dialog.videoSource440')
  await player.frameLocator('iframe').getByText('Offline player fixture').waitFor()
  assert.equal(videos.pop(),'https://www.youtube-nocookie.com/embed/fakeId44019?autoplay=1')
  assert.equal(initial,audioCount())
  assert.equal(await player.locator('iframe').getAttribute('sandbox'),'allow-scripts allow-same-origin allow-presentation')
  await player.getByText('Close',{exact:true}).click()
  const ambiguous=dir.locator('.songs440>div').nth(5)
  await ambiguous.locator('b').press('Enter')
  await ambiguous.getByText(/Multiple versions/).waitFor()
  assert.equal(await player.count(),0)
  await second.locator('select').selectOption('auto')
  await second.locator('b').click()
  await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
  await p.getByRole('button',{name:'Close music player'}).click()
  await toggle.click()
  console.log('PASS YouTube-first preference, one-tap video, correct artist, ambiguous results, fallback to audio')
  const fourth=dir.locator('.songs440>div').nth(3)
  await fourth.locator('select').selectOption('youtube')
  await fourth.locator('button').click()
  const box=p.locator('dialog.videoSource440')
  await box.frameLocator('iframe').getByText('Offline player fixture').waitFor()
  assert.equal(calls.filter(x=>x.provider==='channelSongs').at(-1).artist,'Karan Aujla')
  assert.equal(videos.pop(),'https://www.youtube-nocookie.com/embed/fakeId44004?autoplay=1')
  await box.getByText('Close',{exact:true}).click()
  const panel=dir.locator('.collection440')
  await panel.locator(':scope > summary').click()
  await panel.locator('textarea').fill('Test title 1\tKaran Aujla\thttps://youtu.be/fakeId44010\nTest title 7\tOther artist\thttps://youtu.be/fakeId44020\nAlternate spelling\tKaran Aujla\thttps://youtu.be/fakeId44016')
  await panel.getByRole('button',{name:'Import',exact:true}).click()
  await panel.getByText(/3 videos saved/).waitFor()
  await panel.locator(':scope > summary').click()
  assert.equal(videos.length,0)
  await third.locator('button').click()
  await box.frameLocator('iframe').getByText('Offline player fixture').waitFor()
  assert.equal(videos.pop(),'https://www.youtube-nocookie.com/embed/fakeId44016?autoplay=1')
  await box.getByText('Close',{exact:true}).click()
  assert.equal(await find.innerText(),'Open video')
  await find.click()
  await box.frameLocator('iframe').getByText('Offline player fixture').waitFor()
  assert.equal(videos.pop(),'https://www.youtube-nocookie.com/embed/fakeId44010?autoplay=1')
  await box.getByText('Close',{exact:true}).click()
  await panel.locator(':scope > summary').click()
  p.once('dialog',d=>d.accept())
  await panel.getByText('Clear list',{exact:true}).click()
  await panel.getByText(/0 videos saved/).waitFor()
  await panel.locator(':scope > summary').click()
  await dir.evaluate(e=>e.scrollIntoView({block:'start'}))
  await picture(p,'source-choices-'+phone)
  await selector.selectOption('edit')
  const url=box.locator('input'),saveLink=box.getByText('Save & open video')
  for(const invalid of ['javascript:alert(1)','https://www.youtube.com.invalid/watch?v=fakeId44000','https://youtu.be@invalid/fakeId44000','https://youtu.be/bad','http://youtu.be/fakeId44000']){
   await url.fill(invalid);await saveLink.click()
   await box.getByText(/Enter a valid HTTPS/).waitFor()
  }
  assert.equal(videos.length,0)
  await url.fill('https://youtu.be/fakeId44000?si=not-saved')
  await saveLink.click()
  await box.frameLocator('iframe').getByText('Offline player fixture').waitFor()
  assert.deepEqual(videos,['https://www.youtube-nocookie.com/embed/fakeId44000'])
  assert.equal(await box.locator('iframe').getAttribute('referrerpolicy'),'strict-origin')
  assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('not-saved'))
  assert(await box.locator('iframe').evaluate(e=>e.clientHeight>=200&&e.clientWidth>=200))
  await box.getByText('Close',{exact:true}).click()
  assert.equal(await p.locator('dialog.videoSource440 iframe').count(),0)
  await dir.locator('.bar440 select').selectOption('')
  await dir.locator('.bar440 select').selectOption('Punjabi')
  assert.equal(await selector.inputValue(),'youtube')
  assert.equal(await find.innerText(),'Open video')
  assert.equal(videos.length,1)
  await selector.selectOption('auto')
  await find.click()
  await box.frameLocator('iframe').getByText('Offline player fixture').waitFor()
  await box.getByText('Close',{exact:true}).click()
  await selector.selectOption('edit')
  await box.getByText('Remove link').click()
  await selector.selectOption('youtube')
  assert.equal(await find.innerText(),'Search video')
  await selector.selectOption('auto')
  await find.click()
  await song.getByText(/No recording found/).waitFor()
  assert.equal(await find.innerText(),'Open file')
  const local=async(button,files)=>{
   const [picker]=await Promise.all([p.waitForEvent('filechooser'),button.click()])
   await picker.setFiles(files.map(name=>({name,mimeType:'audio/wav',buffer:silentWav()})))
   await p.waitForFunction(()=>{const a=document.querySelector('.dock440 audio');return a?.currentSrc.startsWith('blob:')&&a.currentTime>0})
  }
  await local(find,['Test title 1 - Karan Aujla.wav'])
  assert.match(await p.locator('.dock440 strong').innerText(),/Test title 1/)
  assert.match(await find.innerText(),/Play/)
  await p.getByRole('button',{name:'Close music player'}).click()
  const beforeReplay=lookups()
  await selector.selectOption('local')
  await find.click()
  await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
  assert.equal(lookups(),beforeReplay)
  await p.getByRole('button',{name:'Close music player'}).click()
  const pendingTrack=dir.locator('.songs440>div').nth(6)
  await pendingTrack.locator('select').selectOption('local')
  await pendingTrack.locator('button').click()
  assert.equal(await pendingTrack.locator('button').innerText(),'Open file')
  await local(p.getByRole('button',{name:'Open audio files'}),['Private test A.wav','Private test B.wav','Karan Aujla - Test title 13.wav'])
  assert.match(await pendingTrack.locator('button').innerText(),/Play/)
  assert.equal(await pendingTrack.locator('select').inputValue(),'local')
  await p.getByRole('button',{name:'Next track'}).click()
  await p.getByText('Private test B',{exact:true}).filter({visible:true}).first().waitFor()
  await p.waitForFunction(()=>document.querySelector('.dock440 audio')?.currentTime>0)
  const src=await p.locator('.dock440 audio').evaluate(a=>a.src)
  await p.evaluate(()=>AfoMusic.context('unrelated-viewer'))
  assert.equal(await p.locator('.dock440').count(),0)
  assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('Private test'))
  assert(!JSON.stringify(calls).includes('Private test'))
  assert.equal(await p.evaluate(src=>fetch(src).then(()=>true,()=>false),src),false)
  console.log('PASS missing recording → open audio file, exact artist replay, queue, profile cleanup')
  await dir.locator('.bar440 select').selectOption('')
  assert.equal(await dir.locator('.source440').nth(1).inputValue(),'auto')
  }
  console.log('PASS profile preference, scoped searches, no media until choice, video link validation, isolated player and unlink')

  await input.fill('')
  console.log('PASS artist metadata, deduplication, genre filter, find by title and zero preview media')
  await p.evaluate(async phone=>{
   const c=document.createElement('canvas');c.width=740;c.height=2200
   const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,740,2200)
   g.fillStyle='black';g.font='bold 58px Arial';g.fillText('HELLO FAMILY',62,140)
   const src=URL.createObjectURL(await new Promise(ok=>c.toBlob(ok)))
   if(phone)load({title:'Read',type:'image',paths:[src,src]})
   else show({title:'Read',type:'image',pics:[{src},{src}]})
  },phone)
  const reader=p.locator('.reader440'),box=p.locator(phone?'#screen':'dialog.bookReader')
  await reader.getByText('Auto-scroll',{exact:true}).click()
  await p.waitForTimeout(600)
  assert(await box.evaluate(x=>x.scrollTop>5))
  await reader.getByText('Pause scroll').click()
  await picture(p,'reader-'+phone)
  if(!missingOCR.length){
   await p.evaluate(()=>{
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
    Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{lang:'en-US',localService:true}],speak:u=>{window.heard=u.text;u.onend()},cancel(){}}})
   })
   await reader.getByText('Narrate',{exact:true}).click()
   await p.waitForFunction(()=>window.heard||document.querySelector('.reader440 button:nth-of-type(2)').textContent==='Narrate',null,{timeout:25000})
   assert.match(await p.evaluate(()=>window.heard||document.querySelector('.reader440').innerText),/HELLO FAMILY/i)
   console.log('PASS real OCR, simulated voice')
  }
  await p.goto('https://afo.invalid/admin.html')
  await p.evaluate(()=>{page='Source Discovery';return request()})
  await p.locator('.sd440').waitFor()
  await p.locator('[data-design=atlas]').click()
  await p.locator('.sdMap canvas').waitFor()
  assert.equal(await p.locator('.sdDonut').count(),2)
  await p.locator('[data-design=circuit]').click()
  await p.locator('.sdHub').waitFor()
  assert.equal(await p.locator('.sdChecks article').count(),2)
  assert.equal(await p.locator('.sdHero h2').innerText(),'1 awaiting review')
  assert.equal(await p.locator('.sdHistory figcaption span').count(),7)
  await picture(p,'discovery-'+phone)
  await p.locator('#hour440').selectOption({index:8})
  control.sourceDiscovery.running=true
  await p.locator('.sd440 [data-k="scan440"]').click()
  await p.locator('.sd440.scanning').waitFor()
  assert.equal(await p.locator('[data-k="scan440"]').count(),0)
  control.sourceDiscovery.running=false
  await p.evaluate(()=>request())
  await p.locator('[data-k="scan440"]').waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.locator('.sd440 [data-k^="approve440"]').click()
  await p.waitForTimeout(150)
  assert.equal(calls.at(-1).id,'peertube.debian.social')
  assert.equal(await p.locator('#hour440').inputValue(),'08:00')
  await p.locator('.sd440 [data-k="schedule440"]').click()
  await p.waitForTimeout(150)
  assert.equal(calls.at(-1).hour,8)
  assert.deepEqual(errors,[])
  console.log('PASS',phone?'paired phone':'desktop','suggestions, cover/list, likes, player, auto-scroll, approvals, weekly hour')
 }catch(e){console.log(errors,await p.locator('body').innerText().then(x=>x.slice(-410)));throw e}
 finally{await ctx.close()}
}
async function phoneHost(b){
 const ctx=await b.newContext({viewport:{width:360,height:812},userAgent:'Android Mobile AFOShield/3.3'})
 const p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url()),f=u.pathname.slice(1)||'index.html'
  if(u.origin==='http://127.0.0.1:8787'){
   const asset=path.join('android/assets',f)
   if(/^[\w.-]+\.(js|html|css|png)$/.test(f)&&fs.existsSync(asset))return r.fulfill({path:asset})
   if(f==='me')return r.fulfill({json:{name:'Family',state:{},local:true}})
   if(f==='catalog')return r.fulfill({json:[{...fake[0],src:'/library/1234'}]})
   if(f==='album440'&&!r.request().postDataJSON().id)return r.fulfill({json:{enabled:true}})
   if(f==='album440')return r.fulfill({json:[{...fake[0],src:'/nexus/1234'}]})
  }
  return r.fulfill({json:{}})
 })
 try{
  p.setDefaultTimeout(5000)
  await p.goto('http://127.0.0.1:8787/#category/Music')
  await p.locator('#phoneMusic440').waitFor()
  await picture(p,'phone-host')
  await p.locator('#phoneMusic440 .track440').nth(1).click()
  await p.locator('.songs440 button').waitFor()
  await p.fill('#internetFind','Ama')
  await p.locator('#tips260 button').filter({hasText:'Amal'}).first().waitFor()
  assert.equal(await p.locator('#phoneMusic440 .track440').count(),13)
  assert.deepEqual(errors,[])
  console.log('PASS Android host web assets, launcher route, Music, album tracks and local suggestions')
 }catch(e){console.log(errors,await p.locator('body').innerText().then(s=>s.slice(0,390)));throw e}
 finally{await ctx.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{await phoneHost(b);await test(b,false);await test(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
