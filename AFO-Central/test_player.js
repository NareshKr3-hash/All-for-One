// Optional offline regression test. Run with Node, Playwright and Chrome installed:
// node AFO-Central/test_player.js
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')

async function fixture(route){
 const request=route.request(), url=new URL(request.url()), p=url.pathname
 const json=data=>route.fulfill({json:data})
 if(url.hostname!=='afo.invalid'){
  // Keep cross-origin frame behavior without making real provider requests.
  return route.fulfill({contentType:'text/html',body:`<body>
   <button class="server-frame-choose" id="choose" onclick="this.dataset.open='yes'">Choose servers</button>
   <div id="server-picker-menu" class="hidden" hidden><div class="embed-server-options">
    <button class="embed-server-option" aria-pressed="true"><span class="embed-server-check">✓</span><span>First</span></button>
    <button class="embed-server-option" aria-pressed="false" onclick="this.previousElementSibling.setAttribute('aria-pressed','false');this.setAttribute('aria-pressed','true')"><span>Second</span></button>
   </div></div>
   <button id="ad" onclick="this.dataset.count=String(1+Number(this.dataset.count||0))">Skip Ad in 2</button>
   <button disabled onclick="this.dataset.bad='yes'">Skip Ad</button>
   <a href="#" onclick="this.dataset.bad='yes'">Skip Ad</a>
   </body>`})
 }
 if(p==='/tv/new')return json({paired:true})
 if(p==='/tv/sync'){
  await new Promise(done=>setTimeout(done,100))
  return json({paired:true,commands:[]})
 }
 if(p==='/tv/library')return json([])
 if(p==='/settings')return json({providers:{},enabled:[]})
 if(p==='/online'||p==='/tv/search'){
  const {provider}=request.postDataJSON()
  if(provider==='dexFeed')return json({rows:[{chapter:'7',id:'7'.repeat(36)},
   {chapter:'8',pages:24,id:'8'.repeat(36)},{chapter:'8',pages:24,id:'9'.repeat(36)},
   {chapter:'8',pages:24,id:'9'.repeat(36)}]})
  if(provider==='dexPages')return json({pics:[{src:'/central/'+'d'.repeat(32)}]})
  if(provider==='album')return json({rows:[{title:'Track 01',src:'/central/'+'a'.repeat(32)},{title:'Bad URL',src:'https://invalid.invalid/file'}]})
  if(provider==='tmdb')return json({tmdb:42,episodes:[[1,1],[1,2],[2,5]]})
  if(provider==='shows')return json({rows:[{id:'tt1000001',title:'Test series',year:2020,tv:true}]})
 }
 const asset=p==='/'?'index.html':p==='/tv'?'tv.html':p==='/tv/app.js'?'tv.js':p.replace(/^\/(install\/)?/,'')
 if(/^(index\.html|tv\.html|explorer\.css|(client|tv|discover|explorer|host-links|themes|titles)\.js)$/.test(asset)){
  return route.fulfill({path:path.join(__dirname,asset)})
 }
 return json({rows:[],profiles:[]})
}

async function verify(browser,width,height,phone=false){
 const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,serviceWorkers:'block'})
 try{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  if(!phone){
   const script=fs.readFileSync(path.join(__dirname,'player-controls.js'),'utf8')
   await page.addInitScript({content:script.replace('http://127.0.0.1:8878','https://afo.invalid')})
  }
  await page.route('**/*',fixture)
  await page.goto('https://afo.invalid/'+(phone?'tv#phone':''))
  await page.fill(phone?'#findTV':'#query','Test series')
  await page.click(phone?'#searchTV':'#lookup29')
  await page.click('.watchNow')
  const ui=page.locator('.watchDialog')
  const screen=ui.locator('.watchScreen'),frame=ui.locator('iframe')
  const bounds=await screen.boundingBox()
  assert(bounds.width>=(phone?width-1:Math.min(900,width*.6)))
  if(width>2500)assert(bounds.x>width*.3&&bounds.width>width*.55)
  const original=await frame.elementHandle()
  if(phone){
   await page.setViewportSize({width:height,height:width})
   assert(await ui.locator('.watchJump').isHidden())
   await page.waitForFunction(()=>document.querySelector('.watchScreen').clientHeight===innerHeight)
   await page.setViewportSize({width,height})
  }
  await ui.getByRole('button',{name:'Full screen',exact:true}).click()
  await page.waitForFunction(()=>document.fullscreenElement?.classList.contains('watchScreen'))
  assert.equal((await screen.boundingBox()).height,height)
  await ui.locator('.watchShrink').click()
  await page.waitForFunction(()=>!document.fullscreenElement)
  await screen.evaluate(s=>{s.requestFullscreen=()=>Promise.reject(new Error('Unavailable'))})
  await ui.getByRole('button',{name:'Full screen',exact:true}).click()
  assert.equal((await screen.boundingBox()).height,height)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('.watchDialog.expanded'))
  assert(await original.evaluate(f=>f.isConnected))
  await ui.getByLabel('Season',{exact:true}).selectOption('2')
  assert.match(await frame.getAttribute('src'),/s=2&e=5/)
  await ui.locator('.watchSources button').last().click()
  assert.match(await frame.getAttribute('src'),/\/tv\/42\/2\/5/)
  const menu=ui.locator('.watchServers')
  if(phone){
   assert(await menu.isHidden())
   assert(await page.evaluate(()=>window.afoBack431()))
  }else{
   await menu.waitFor()
   const inner=frame.contentFrame()
   await inner.locator('#choose').waitFor({state:'hidden'})
   assert.equal(await inner.locator('#ad').getAttribute('data-count'),null)
   assert((await menu.boundingBox()).y>(await ui.locator('.watchSources').boundingBox()).y)
   await menu.getByText('Second').click()
   await inner.locator('.embed-server-option[aria-pressed=true]').filter({hasText:'Second'}).waitFor({state:'attached'})
   assert.equal(await inner.locator('#choose').getAttribute('data-open'),null)
   assert.deepEqual(await menu.locator('[aria-pressed=true]').allTextContents(),['Second'])
   const playing=await frame.elementHandle()
   const rail=ui.locator('.watchBrowse')
   await rail.getByText('My list',{exact:true}).click()
   await rail.getByText('For you',{exact:true}).click()
   const input=rail.getByRole('searchbox')
   await input.pressSequentially('Ff')
   await input.press('Backspace')
   assert.equal(await input.inputValue(),'F')
   await input.fill('Test series')
   await input.press('Enter')
   await rail.locator('.browseCard').first().waitFor()
   assert(await playing.evaluate(f=>f.isConnected))
   await inner.locator('#ad').evaluate(e=>e.textContent='Skip Ad')
   await inner.locator('#ad[data-count="1"]').waitFor()
   assert.equal(await inner.locator('[data-bad]').count(),0)
   await rail.getByText('For you',{exact:true}).click()
   await rail.getByText('Forrest Gump',{exact:true}).click()
   await ui.locator('.watchFrame iframe[title*="Forrest Gump"]').waitFor()
   assert(await menu.isHidden())
   assert.equal(await ui.locator('.watchPicks select').count(),0)
  }
  if(!phone)await ui.getByRole('button',{name:'Back',exact:true}).click()
  await page.waitForFunction(()=>!document.querySelector('.watchFrame iframe,.watchDialog[open]'))
  assert.deepEqual(errors,[])
  console.log('PASS',width,height,phone?'phone':'desktop')
 }finally{await page.close()}
}

// Exercise the paired computer route with no Windows frame helper.
async function pairedDesktop(browser){
 const page=await browser.newPage({viewport:{width:2740,height:950},serviceWorkers:'block'})
 try{
  page.setDefaultTimeout(5500)
  await page.route('**/*',fixture)
  await page.goto('https://afo.invalid/tv#computer')
  assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'/helmet.png')
  await page.fill('#findTV','Test series')
  await page.click('#searchTV')
  await page.click('.watchNow')
  const ui=page.locator('.watchDialog')
  const menu=ui.locator('.watchServers')
  const frame=ui.locator('iframe')
  await ui.locator('.watchSources').getByText('MoonFlix').click()
  assert.deepEqual(await menu.locator('button').evaluateAll(bs=>bs.map(b=>b.firstChild.textContent)),['Vidora','Nitno','Hexon','MoonFlix Player','Vidly','Ranger','Filem','Vidbolt'])
  assert.equal(await menu.locator('[data-via]').count(),5)
  assert.match(await frame.getAttribute('src'),/^https:\/\/vidora\.ac\/tv\/42\/1\/1\?/)
  assert.equal(await frame.getAttribute('sandbox'),'allow-scripts allow-same-origin allow-presentation')
  const original=await frame.elementHandle()
  await ui.locator('.watchJump').click()
  assert(await ui.getByRole('searchbox').evaluate(n=>document.activeElement===n))
  await ui.locator('.browseTabs').getByText('My list').click()
  assert(await original.evaluate(f=>f.isConnected))
  await menu.getByText('Nitno').click()
  await ui.getByLabel('Season',{exact:true}).selectOption('2')
  assert.equal(await frame.getAttribute('src'),'https://vidout.pages.dev/tv/42/S2/E5')
  await menu.getByText('Hexon').click()
  assert.equal(await frame.getAttribute('src'),'https://nxsha.space/embed/tv/42/2/5')
  await menu.getByText('MoonFlix Player').click()
  const indirect=await frame.elementHandle()
  for(const server of ['Vidly','Ranger','Filem','Vidbolt']){
   await menu.getByText(server).click()
   assert((await ui.locator('.watchTools p').textContent()).includes(server))
   assert(await indirect.evaluate(f=>f.isConnected))
  }
  assert.equal(await frame.getAttribute('src'),'https://player.moonflix.website/tv/42/2/5')
  await ui.locator('.watchSources').getByText('CineSrc').click()
  assert(await menu.isHidden())
  console.log('PASS paired desktop browser, direct servers, focus and fallback')
 }finally{await page.close()}
}

async function collections(browser,paired){
 const p=await browser.newPage({viewport:paired?{width:390,height:844}:{width:1600,height:960}})
 try{
  const errors=[],requests=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.url().endsWith(paired?'/tv/search':'/online'))requests.push(r.postDataJSON())})
  p.setDefaultTimeout(4500)
  await p.route('**/*',fixture)
  const home='https://afo.invalid/'+(paired?'tv#phone':'')
  await p.goto(home)
  const books=p.locator('#mangaPicks button'),albums=p.locator('#musicPicks button')
  await books.first().waitFor()
  assert.equal(await books.count(),9)
  assert.equal(await albums.count(),9)
  const nav=p.locator('#navSlot nav')
  for(const width of [320,390,443,580,620,1350]){
   await p.setViewportSize({width,height:844})
   assert(await nav.evaluate(el=>el.children.length===6&&el.scrollWidth<=el.clientWidth+1&&
    Array.from(el.children).every(b=>b.getBoundingClientRect().right<=innerWidth&&b.getBoundingClientRect().width>40)), 'category width '+width)
  }
  await p.setViewportSize(paired?{width:390,height:844}:{width:1600,height:960})
  assert.equal(requests.length,0)
  const before=await books.allTextContents()
  await p.getByRole('button',{name:'Next Music recommendations'}).click()
  assert.deepEqual(await books.allTextContents(),before)
  await p.getByRole('button',{name:'Pause Manga recommendations'}).click()
  assert.equal(await p.getByRole('button',{name:'Rotate Manga recommendations'}).count(),1)
  assert.equal(await p.getByRole('button',{name:'Pause Music recommendations'}).count(),1)
  await p.locator('nav').getByText('Manga',{exact:true}).click()
  assert.equal(await albums.count(),0)
  assert.equal(await p.locator('#rotatingPicks').count(),0)
  await p.locator('#banner [data-x^=like]').click()
  await p.getByRole('button',{name:'View chapters'}).click()
  const chapter=p.getByRole('button',{name:'Chapter 7'})
  await chapter.waitFor()
  assert.deepEqual(await p.getByRole('button',{name:/Chapter 8/}).allTextContents(),['Chapter 8 · Version 1 · 24 pages','Chapter 8 · Version 2 · 24 pages'])
  assert.equal(requests[0].provider,'dexFeed')
  assert.equal(requests[0].term,'a2c1d849-af05-4bbc-b2a7-866ebb10331f')
  await chapter.click()
  await p.locator((paired?'#stage':'dialog')+' img[src*="/central/ddd"]').first().waitFor({state:'attached'})
  assert.equal(requests[1].provider,'dexPages')
  if(paired){
   assert(await p.locator('#library').evaluate(el=>el.inert))
   await p.keyboard.press('Escape')
   assert(!await p.locator('#library').evaluate(el=>el.inert))
  }else{
   assert((await p.locator('dialog.bookReader img').first().boundingBox()).width>=750)
   await p.click('#close')
   await p.waitForFunction(()=>!document.querySelector('dialog.bookReader'))
  }
  await p.reload()
  await p.locator('nav').getByText('Music',{exact:true}).click()
  assert.equal(await books.count(),0)
  await p.locator('#banner [data-x^=like]').click()
  assert.equal(await p.evaluate(()=>afoShelf('My list').length),0)
  assert(await p.evaluate(()=>afoShelf('For you').every(r=>r.id.startsWith('tt'))))
  if(!paired){
   await p.locator('#rail [data-x=area2]').click()
   assert.equal(await p.locator('.shelf .pick433').count(),2)
   await p.locator('#rail [data-x=area0]').click()
   await albums.first().click()
  }else await p.getByRole('button',{name:'View tracks'}).click()
  await p.locator('.trackList button').first().waitFor()
  assert.equal(requests[2].provider,'album')
  assert.equal(requests[2].term,'loyalty-freak-music-lofi-ambient-songs')
  assert.equal(await p.locator('.trackList button').count(),1)
  await p.locator('.trackList button').click()
  await p.locator('audio[src*="/central/aaa"]').waitFor({state:'attached'})
  await p.reload()
  await albums.first().waitFor()
  let started
  const pending=new Promise(resolve=>{started=resolve})
  await p.route('**/'+(paired?'tv/search':'online'),async r=>{
   started()
   await new Promise(resolve=>setTimeout(resolve,100))
   await fixture(r)
  })
  await albums.first().click()
  await pending
  await p.locator('nav').getByText('Manga',{exact:true}).click()
  await p.waitForTimeout(200)
  assert.equal(await p.locator('.trackList').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS collections',paired?'paired phone':'host','chapter, album, safe track handles, category, saved IDs, cancellation')
 }finally{await p.close()}
}

async function failoverAndRotation(browser){
 const page=await browser.newPage({viewport:{width:1590,height:980},serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
  page.setDefaultTimeout(5000)
  await page.clock.install()
  await page.route('**/*',fixture)
  await page.goto('https://afo.invalid/tv#computer')
  const strip=page.locator('#rotatingPicks')
  await strip.waitFor()
  await strip.scrollIntoViewIfNeeded()
  const titles=()=>strip.locator('button').allTextContents()
  const initial=await titles()
  assert.equal(initial.length,9)
  await page.mouse.move(2,2)
  await page.clock.runFor(20500)
  const changed=await titles()
  assert.notDeepEqual(changed,initial)
  assert.equal(new Set(changed).size,9)
  assert(!changed.includes('Demon Slayer'))
  await page.click('#togglePicks')
  await page.mouse.move(2,2)
  await page.locator('#togglePicks').blur()
  await page.clock.runFor(43000)
  assert.deepEqual(await titles(),changed)
  await page.getByRole('button',{name:'Next recommendations'}).click()
  assert.notDeepEqual(await titles(),changed)
  await page.getByRole('button',{name:'Previous recommendations'}).click()
  assert.deepEqual(await titles(),changed)
  await page.click('#togglePicks')
  await page.locator('#togglePicks').blur()
  await page.mouse.move(2,2)
  await page.clock.runFor(45000)
  assert.notDeepEqual(await titles(),changed)
  console.log('PASS rotation, shuffle controls and pause')
  await page.fill('#findTV','Test series')
  await page.click('#searchTV')
  await page.click('.watchNow')
  const ui=page.locator('.watchDialog')
  const frame=ui.locator('iframe')
  const src=async()=>new URL(await frame.getAttribute('src'))
  const emit=async data=>{
   await frame.contentFrame().locator('body').evaluate((b,d)=>parent.postMessage(d,'*'),data)
   await page.waitForTimeout(65)
  }
  const vid=(event,seconds,episode=1)=>emit({type:'PLAYER_EVENT',data:{event,currentTime:seconds,tmdbId:42,mediaType:'tv',season:1,episode,duration:2500}})
  await emit({type:'cinesrc:timeupdate',currentTime:317.7,duration:2500})
  await emit({type:'cinesrc:error'})
  assert.equal((await src()).hostname,'vidora.ac')
  assert.equal((await src()).searchParams.get('startAt'),'317')
  await vid('timeupdate',0)
  await vid('timeupdate',880,2)
  assert.match(await ui.locator('.watchPosition').textContent(),/5:17/)
  await vid('timeupdate',319)
  await vid('pause',320)
  await page.clock.runFor(22000)
  assert.equal((await src()).hostname,'vidora.ac')
  await vid('play',320)
  await vid('timeupdate',322)
  await page.clock.runFor(10900)
  assert.equal((await src()).hostname,'vidout.pages.dev')
  assert.match(await ui.locator('.watchPosition').textContent(),/5:22/)
  await emit({type:'cinesrc:error'})
  assert.equal((await src()).hostname,'vidout.pages.dev')
  await emit({event:'videoTimeUpdate',currentTime:330,paused:false,duration:2500,contentId:'42',seasonNumber:1,episodeNumber:1})
  await frame.dispatchEvent('error')
  assert.equal((await src()).hostname,'nxsha.space')
  await frame.dispatchEvent('error')
  assert.match(await ui.locator('.watchTools p').textContent(),/No more direct/)
  await ui.locator('.watchRecovery button').last().click()
  assert.equal((await src()).searchParams.get('startAt'),'330')
  await ui.locator('.watchRecovery button').first().click()
  await vid('error',330)
  assert.equal((await src()).hostname,'vidora.ac')
  await ui.locator('.watchRecovery button').first().click()
  assert.equal((await src()).hostname,'cinesrc.st')
  assert.equal((await src()).searchParams.get('t'),'330')
  assert.equal((await src()).searchParams.get('continueprompt'),'false')
  await ui.getByLabel('Episode',{exact:true}).selectOption('2')
  assert(!(await src()).searchParams.has('t'))
  await ui.getByLabel('Episode',{exact:true}).selectOption('1')
  assert.equal((await src()).searchParams.get('t'),'330')
  await emit({type:'cinesrc:ended'})
  await page.clock.runFor(22000)
  assert.equal((await src()).hostname,'cinesrc.st')
  assert.equal(await ui.locator('.watchPosition').textContent(),'')
  await ui.getByRole('button',{name:'Back',exact:true}).click()
  await page.clock.runFor(20000)
  assert.equal(await frame.count(),0)
  assert.equal(await ui.locator('.watchRecovery').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS errors, stall, pause, stale events, exhaustion, retry, disabled auto, two-way resume, episode isolation, end, close')
 }finally{await page.close()}
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  await collections(browser,false)
  await collections(browser,true)
  await pairedDesktop(browser)
  await failoverAndRotation(browser)
  await verify(browser,3426,1224)
  await verify(browser,1366,768)
  await verify(browser,390,844,true)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
