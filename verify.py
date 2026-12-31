from pathlib import Path
import os,sys,ssl,urllib.request,http.cookiejar,json,threading,time,tempfile
if True:
 tmp=str(Path('test-state')/str(time.time_ns()))
 Path(tmp).mkdir(parents=True)
 os.environ['AFO_EXPLORER_STATE']=tmp
 sys.path.insert(0,'AFO-Central')
 import central as a
 net=a.Server(('127.0.0.1',0),a.Handler);local=a.Server(('127.0.0.1',0),a.Handler)
 net.tls,net.token=a.identity('127.0.0.1');local.tls=None
 local.portal=net.portal=a.Portal(a.STATE,net)
 import shutil
 # Synthetic bytes cover routing and byte ranges. No bundled media is needed.
 for kind,extension in [('Movies','mp4'),('TV','mp4'),('Anime','mp4'),('Music','mp3'),('Manga','png')]:
  folder=a.STATE/'lib'/kind
  folder.mkdir(parents=True)
  (folder/('Fixture.'+extension)).write_bytes(bytes(range(256))*32)
 local.library=net.library=a.Library(a.STATE/'lib')
 net.profiles=local.profiles=a.Profiles(a.STATE)
 local.online=net.online=a.Engine(a.STATE,a.STATE/'Cache')
 local.tv=net.tv=a.Television(net.library,net.online)
 local.control=net.control=a.Control(a.STATE,net,local)
 net.tv.p=net.profiles;net.tv.control=net.control
 for s in [net,local]:threading.Thread(target=s.serve_forever,daemon=True).start()
 def opener():
  return urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()),urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=str(a.STATE/'tls.pem'))))
 host=opener();client=opener()
 def call(path,d=None,expect=200,admin=False):
  base=('http' if admin else 'https')+'://127.0.0.1:'+str((local if admin else net).server_port)
  r=urllib.request.Request(base+path,None if d==None else json.dumps(d).encode(),headers={'Origin':base,'Content-Type':'application/json'})
  try:resp=(host if admin else client).open(r,timeout=5)
  except urllib.error.HTTPError as e:resp=e
  assert resp.status==expect,(path,resp.status,expect)
  data=resp.read()
  if data and resp.headers.get_content_type()=='application/json':return json.loads(data)
  return data
 def ctl(cmd,**kw):return call('/control',dict(cmd=cmd,**kw),admin=True)
 assert call('/control',{},403)['hostOnly']
 call('/devices',{},403,True)
 call('/control',{'cmd':'setup','password':'Test-8pw'},403)
 call('/control',dict(cmd='setup',password='1234567'),400,True)
 # The owner can opt in at setup. Use synthetic catalog responses, even for the asynchronous first scan.
 from unittest.mock import patch
 call('/control',dict(cmd='scan440'),403)
 call('/control',dict(cmd='approve440',id='peertube.debian.social'),401,True)
 prior=list(net.online.active.items())
 def discovery_fixture(host):
  return [dict(title='Example',url='https://'+host+'/static/web-videos/abc-123.mp4')]
 with patch('source_discovery.probe',side_effect=discovery_fixture):
  ctl('setup',password='Test-8pw',scanSetup=True)
  for _ in range(100):
   if not net.online.discovery.running:break
   time.sleep(.02)
  snap=ctl('list')['sourceDiscovery']
  assert not snap['running'] and snap['enabled'] and snap['day']==7 and snap['hour']==3
  assert len(snap['history'])==2 and sum(1 for x in snap['items'] if x.get('added'))==1
  assert 'clips' not in json.dumps(snap)
  ctl('approve440',id='peertube.debian.social')
  ctl('schedule440',day=4,hour=12,enabled=False,auto=False)
  rows=call('/online',dict(action='auto',provider='discovered',kind='All',term='*'),admin=True)['rows']
  assert len(rows)==2 and all(x['src'].startswith('/central/') and 'url' not in x for x in rows)
  assert list(net.online.active.items())==prior
 print('PASS protected discovery setup, first scan, review, opaque playback handles and provider order')
 assert ctl('list')['config']['mode']=='Trusted devices'
 assert 'rx' in ctl('traffic')
 call('/control',dict(cmd='traffic'),403)
 print('PASS owner minimum 8, protected transfer counters')
 assert ctl('list')['localOwner'] and not ctl('list')['config']['wifiAdmin']
 ctl('wifiAdmin',enabled=True)
 call('/control',{'cmd':'login','password':'Test-8pw'})
 assert not call('/control',{'cmd':'list'})['localOwner']
 call('/control',{'cmd':'wifiAdmin','enabled':False},403)
 ctl('wifiAdmin',enabled=False)
 assert call('/control',{},403)['hostOnly']
 ctl('wifiAdmin',enabled=True)
 call('/control',{},401)
 call('/control',{'cmd':'login','password':'Test-8pw'})
 ctl('logoutAll')
 call('/control',{},401)
 call('/control',{},401,True)
 ctl('login',password='Test-8pw')
 ctl('wifiAdmin',enabled=False)
 print('PASS host-only default, remote admin opt-in, invalidation, all-admin logout',flush=True)
 assert not call('/tv/new',{})['paired']
 call('/tv/library',None,401)
 call('/tv/connect',dict(code=ctl('issue')['code'],remember=True))
 assert len(call('/tv/library'))==5
 net.tv.sessions.clear()
 assert call('/tv/new',{})['paired']
 ctl('revoke',id=ctl('list')['devices'][0]['id'])
 call('/tv/library',None,401)
 assert not call('/tv/new',{})['paired']
 ctl('mode',value='Open')
 assert call('/tv/new',{})['paired']
 ctl('mode',value='Private')
 call('/tv/library',None,401)
 assert not call('/tv/new',{})['paired']
 call('/tv/connect',dict(code=ctl('issue')['code'],remember=True))
 call('/control',dict(cmd='profile',name='Too short',pin='12345'),400,True)
 ctl('profile',name='Test',pin='123456')
 viewer=call('/tv/viewer',{'term':'list'})['profiles'][0]
 assert 'session' not in call('/tv/viewer',{'term':'enter','item':{'id':viewer['id'],'pin':'123456'}})
 for row in call('/tv/library'):
  assert call('/tv'+row['src'])
 net.tv.sessions.clear()
 assert not call('/tv/new',{})['paired']
 print('PASS owner gate, three modes, remember, revoke, profile and five sample transfers',flush=True)
 cfg=ctl('list')['config']
 for n in [2,4,6,8,50]:
  cfg.update(streams=n,each=n,strategy='Manual')
  status=ctl('save',config=cfg,disk=0)
  assert status['config']['streams']==n and status['config']['each']==n
 cfg.update(streams=8,each=8)
 for bad in [dict(streams=51),dict(each=0),dict(each=9),dict(streams=8.5),dict(strategy='other')]:
  call('/control',dict(cmd='save',config={**cfg,**bad},disk=0),400,True)
 ctl('save',config=cfg,disk=0)
 ctl('mode',value='Trusted devices')
 net.control.active.clear()
 import concurrent.futures
 clients=[]
 for i in range(9):
  client=opener()
  assert not call('/tv/new',{})['paired']
  call('/tv/connect',dict(code=ctl('issue')['code'],remember=True))
  clients.append(client)
 media='/tv'+call('/tv/library')[0]['src']
 def stream(c):
  url='https://127.0.0.1:'+str(net.server_port)+media
  with c.open(urllib.request.Request(url,headers={'Range':'bytes=0-255'}),timeout=8) as result:
   assert result.status==206
   return result.read()
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
  reads=list(pool.map(stream,clients[:8]))
 assert len(reads[0])==256 and len(set(reads))==1
 assert len(ctl('list')['active'])==8
 call(media,None,429)
 print('PASS optional per-profile cap, limits 2/4/6/8/50, 8 parallel sample requests and ninth held',flush=True)
 net.control.active.clear()
 cfg.update(each=1)
 ctl('save',config=cfg,disk=0)
 for client in clients[:2]:call('/tv/viewer',{'term':'enter','item':{'id':viewer['id'],'pin':'123456'}})
 assert stream(clients[0])
 call(media,None,429)
 cfg.update(each=8)
 ctl('save',config=cfg,disk=0)
 assert stream(clients[1])
 cfg.update(strategy='Automatic')
 status=ctl('save',config=cfg,disk=0)
 assert status['config']['streams']==status['bench']['streams']
 # Use a separate load policy for this server fixture. No hardware inputs change.
 perf=net.control.performance
 perf.due=float('inf')
 cfg.update(strategy='Manual',streams=8,each=8,economy=True)
 assert ctl('save',config=cfg,disk=0)['performance']['readAhead']==1
 assert ctl('list')['config']['economy']
 call('/control',dict(cmd='save',config={**cfg,'economy':'bad'},disk=0),400,True)
 cfg['economy']=False
 ctl('save',config=cfg,disk=0)
 assert not perf.economy
 net.control.active.clear()
 assert stream(clients[0])
 perf.pressure=3
 assert stream(clients[0])
 client=clients[2]
 call(media,None,503)
 assert len(net.control.active)==1
 perf.pressure=0
 assert stream(clients[2])
 print('PASS admin economy, pressure holds new viewer, active stream and recovery',flush=True)
 # Verify exact video ranges, reused transfer buffers, file changes and active revocation.
 import http.client
 net.control.active.clear()
 video_bytes=bytes(range(251))*6251
 movie=a.STATE/'lib'/'Movies'/'Range fixture.mp4'
 movie.write_bytes(video_bytes)
 net.library.updated=-100
 net.library.refresh()
 link=next(row['src'] for row in net.library.rows if row['title']=='Range fixture')
 grant=call('/join-phone',dict(code=ctl('issue')['code'],name='Range fixture'))['token']
 headers={'Authorization':'Bearer '+grant}
 conn=http.client.HTTPSConnection('127.0.0.1',net.server_port,timeout=5,context=ssl.create_default_context(cafile=str(a.STATE/'tls.pem')))
 def span(method,interval,expected):
  h=dict(headers)
  if interval is not None:h['Range']='bytes='+interval
  conn.request(method,link,headers=h)
  r=conn.getresponse()
  assert r.status==expected,(method,interval,r.status,expected)
  return r,r.read()
 head,empty=span('HEAD',None,200)
 version=head.getheader('X-AFO-Revision')
 assert empty==b'' and version and len(version)==64 and not net.control.active
 for spec,start,end in [('0-900133',0,900134),('4-8',4,9),('77421-700001',77421,700002),('-123',len(video_bytes)-123,len(video_bytes)),('1048575-',1048575,len(video_bytes))]:
  response,body=span('GET',spec,206)
  assert body==video_bytes[start:end] and response.getheader('X-AFO-Revision')==version
  assert response.getheader('Content-Range')==f'bytes {start}-{end-1}/{len(video_bytes)}'
 assert span('GET','2-0',416)[1]==b''
 assert span('GET','0-1,3-4',416)[1]==b''
 assert span('GET',None,200)[1]==video_bytes
 movie.write_bytes(video_bytes[:23123])
 span('GET','0-2048',409)
 net.library.updated=-100
 net.library.refresh()
 link=next(row['src'] for row in net.library.rows if row['title']=='Range fixture')
 assert span('GET','0-50',206)[0].getheader('X-AFO-Revision')!=version
 paired=net.profiles.device(headers['Authorization'])
 ctl('revoke',id=paired)
 span('GET','0-64',401)
 conn.close()
 print('PASS large/small ranges on one connection, file revisions, HEAD, 416, changed file and revocation',flush=True)
 with net.profiles.lock,net.profiles.db:net.profiles.db.execute('update devices set created=0')
 net.tv.sessions.clear()
 assert not call('/tv/new',{})['paired']
 print('PASS shared-profile limits, automatic benchmark and expired device',flush=True)
 for s in [net,local]:s.shutdown();s.server_close()
 os._exit(0)

