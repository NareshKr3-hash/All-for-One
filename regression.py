import sys,hashlib,zipfile,os,tempfile,shutil
from pathlib import Path
sys.path.insert(0,'AFO-Central')
from blocks import Disk
import sqlite3
if '--source-only' not in sys.argv:
 files=['All-for-One-v4.4.0.apk','All-for-One-TV-v4.4.0.apk']
 with sqlite3.connect('AFO-Central/installers.sqlite') as db:
  for f,n in zip(files,['phone.apk','tv.apk']):
   with zipfile.ZipFile(f) as z:
    assert z.testzip()==None
    if n=='phone.apk':
     for a in ['art.png','admin.js','admin.html','explorer.css']:
      assert z.read('assets/'+a)==Path('AFO-Central',a).read_bytes()
     assert 'assets/lan340/tv.apk' not in z.namelist()
     assert b'https://github.com/NareshKr3-hash/All-for-One/releases/latest/download/AFO-TV.apk' in z.read('assets/lan340/welcome.html')
   row=db.execute('select payload from packages where name=?',(n,)).fetchone()
   assert (row[0]==Path(f).read_bytes() if n=='phone.apk' else row is None)
 print('PASS signed package payload parity')
with tempfile.TemporaryDirectory() as tmp:
 disk=Disk(Path(tmp)/'cache',8,Path(tmp))
 disk.policy(['a','b','c'],dict(quota={'a':4},borrow=False))
 assert disk.shares=={'a':4194304,'b':2097152,'c':2097152}
 disk.account.profile='b'
 for n in range(6):disk.put(bytes([n]),(os.urandom(750000),750000,'video/mp4',''))
 assert disk.status()['stored']<=2097152,disk.status()
 disk.policy(['a','b','c'],dict(quota={'a':4},borrow=True))
 for n in range(6):disk.put(bytes([n]),(os.urandom(750000),750000,'video/mp4',''))
 assert disk.status()['stored']>2097152
 disk.account.profile='a'
 for n in range(6,11):disk.put(bytes([n]),(os.urandom(750000),750000,'video/mp4',''))
 assert disk.status()['stored']<8*1048576 and disk.status()['errors']==0
 disk.db.close()
 print('PASS equal allocation, custom quota, borrowing and eviction')


# Sustained-load controls should preserve a working device when the host is hot.
from performance import Performance
perf=Performance()
perf.due=float('inf')
for at,load,temp,want in [(0,None,0,0),(1,82,0,1),(2,98,0,2),(20,25,0,2),(32,25,0,0),(33,1,3,3),(45,None,0,3),(63,1,0,0)]:
 perf._update(at,load,temp)
 assert perf.level()==want,(at,perf.snapshot())
perf.economy=True
assert perf.ahead()==1
perf._update(64,96,0)
assert perf.ahead()==0
print('PASS CPU load, absent sensors, simulated critical pressure, recovery and economy')

# No remote traffic. Use a deterministic synthetic byte source for provider range tests.
import io, re
from unittest.mock import patch
from email.message import Message
import online
class Sink:
 command='GET'
 close_connection=False
 def __init__(self,r=None):
  self.wfile=io.BytesIO()
  self.headers={'Range':r} if r else {}
  self.sent={}
 def headers_for(self,status,size,mime):self.status=status;self.size=size
 def send_header(self,k,v):self.sent[k]=v
 def end_headers(self):pass
 def connected(self):return True
 def reply(self,code):self.status=code

class Response(io.BytesIO):
 def __init__(self,url,data,r,mime,stamp):
  self.headers=Message()
  self.url=url
  self.headers['ETag']=stamp
  self.headers['Content-Type']=mime
  self.status=206 if r else 200
  if r:
   m=re.fullmatch(r'bytes=(\d+)-(\d+)',r)
   first,last=map(int,m.groups())
   last=min(len(data)-1,last)
   self.headers['Content-Range']=f'bytes {first}-{last}/{len(data)}'
   data=data[first:last+1]
  super().__init__(data)
def check_provider(folder):
 data=bytes(range(251))*8401
 url='https://archive.org/fixture/synthetic.mp4'
 requests=[]
 stamp='"v1"'
 def local_response(group,target,headers):
  assert group=='archive' and target==url
  requests.append(headers.get('Range'))
  return Response(target,data,headers.get('Range'),'video/mp4',stamp)
 def check(engine,r,expected,status=206):
  path=engine.issue('archive',url,'video')
  h=Sink(r)
  engine.serve(h,path.rsplit('/',1)[1])
  assert h.status==status and not h.close_connection,(h.status,h.close_connection)
  assert h.wfile.getvalue()==expected and h.size==len(expected)
 def new_engine():
  engine=online.Engine(folder)
  engine.performance.due=float('inf')
  return engine
 def close(engine):
  engine.ahead.shutdown(wait=True)
  engine.search_pool.shutdown(wait=True)
  engine.disk.db.close()
 with patch('online.fetch',local_response):
  e=new_engine()
  # The previous build's 64 KiB cache must never supply 256 KiB reads.
  e.disk.put(e.disk.key('archive',url,'video',0),(bytes(65536),len(data),'video/mp4',stamp))
  check(e,None,data,200)
  check(e,'bytes=262138-524294',data[262138:524295])
  check(e,'bytes=-157',data[-157:])
  check(e,'bytes=614400-',data[614400:])
  check(e,'bytes=6-3',b'',416)
  check(e,'bytes=0-2,6-9',b'',416)
  close(e)
  count=len(requests)
  assert count==(len(data)+online.BLOCK-1)//online.BLOCK,(count,requests)
  e=new_engine()
  check(e,None,data,200)
  close(e)
  assert len(requests)==count
  e=new_engine()
  e.disk.configure(0,True)
  e.performance.pressure=2
  check(e,'bytes=5-10',data[5:11])
  assert not e.prefetch and len(requests)==count+1
  stamp='"v2"'
  h=Sink()
  e.serve(h,e.issue('archive',url,'video').rsplit('/',1)[1])
  assert h.close_connection and h.wfile.getvalue()==data[:online.BLOCK]
  close(e)
  print('PASS range validation, seeks, versioned cache, disk replay, changed edition,', count, 'origin reads for',len(data),'bytes')
with tempfile.TemporaryDirectory() as tmp:check_provider(Path(tmp))

def cache433():
 from concurrent.futures import ThreadPoolExecutor
 import threading,time
 from traffic import Traffic,DAY
 with tempfile.TemporaryDirectory() as tmp:
  e=online.Engine(Path(tmp))
  e.performance.due=float('inf')
  e.disk.policy(['A','B'],dict(quota={'A':1,'B':1},borrow=False))
  content=os.urandom(700000)
  url='https://archive.org/fixture/profile433.mp4'
  barrier=threading.Barrier(2);calls=[]
  def response(group,target,headers):
   calls.append(headers['Range'])
   return Response(url,content,headers['Range'],'video/mp4','"433"')
  def fetch(viewer):
   e.disk.account.profile=viewer
   barrier.wait(timeout=5)
   return e.part('archive',url,'video',0)[0]
  with patch('online.fetch',response),ThreadPoolExecutor(max_workers=2) as pool:
   for _ in range(2):
    assert list(pool.map(fetch,'AB'))==[content[:online.BLOCK]]*2
   assert len(calls)==2 and set(e.disk.usage())=={'A','B'}
   with e.lock:e.cache.clear();e.used=0
   assert list(pool.map(fetch,'AB'))==[content[:online.BLOCK]]*2
   assert len(calls)==2 and e.disk.hits==2
   for viewer in 'AB':
    e.disk.account.profile=viewer
    e.schedule('archive',url,'video',1,e.epoch)
   e.ahead.shutdown(wait=True)
   assert len(calls)==4 and all(n>2*online.BLOCK for n in e.disk.usage().values()),calls
  e.update({'clear':True})
  assert not e.disk.usage()
  print('PASS two profiles, same URL, simultaneous cold reads, separate RAM, disk hits, private prefetch and purge')
  t=[int(time.time())//60*60]
  # Advance the meter clock in isolation. Do not alter the operating system clock.
  e.traffic.clock=lambda:t[0]
  e.traffic.count(12500000,6250000)
  s=e.traffic.snapshot(100)
  assert s['down']==10 and s['lan']==5
  assert s['sample']['down']==50 and s['sample']['lan']==25
  assert s['sample']['rx']+s['sample']['tx']==18750000
  t[0]+=2
  assert e.traffic.sample()['down']==0 and e.traffic.sample()['rx']==12500000
  t[0]-=2
  e.traffic.flush()
  t[0]+=6*DAY
  m=Traffic(e.disk,clock=lambda:t[0])
  s=m.snapshot(100)
  assert s['down']==0 and s['days'][0]['rx']==12500000
  t[0]+=DAY
  assert not any(v['rx'] for v in m.snapshot(100)['days'])
  m.count(100,200);m.flush()
  e.update({'clear':True})
  assert not any(v['rx'] for v in e.traffic.snapshot(100)['days'])
  e.disk.configure(0)
  e.traffic.count(1000)
  assert e.traffic.sample()['rx']==1000 and not e.traffic.sample()['tx']
  assert not e.traffic.snapshot(100)['enabled'] and e.disk.db.execute('select count(*) from traffic').fetchone()[0]==0
  e.disk.db.close()
  print('PASS aggregate network counters, persisted reload, 7-day simulated expiry, cache clear and disabled cache')
cache433()


