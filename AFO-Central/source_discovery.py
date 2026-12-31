"""Independent source index. Only the release catalog can identify a network host."""
import base64, datetime as dt, json, re, threading, time
from pathlib import Path
from urllib.request import HTTPRedirectHandler, Request, build_opener, ProxyHandler
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

KEY='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEbaEdE8hs8Fr86ruPSdGPJWpnsKLcry9fK1JAnlhT5ZBGwZK9aVfJgdXhbiXdSgl3b8aTe+IdMkdE/yWTqYCrQQ=='
HOSTS={'media.fsfe.org','peertube.debian.social'}

def catalog(path=Path(__file__).with_name("sources440.json")):
    envelope=json.loads(path.read_text(encoding='utf8'))
    data=base64.b64decode(envelope['catalog'],validate=True)
    serialization.load_der_public_key(base64.b64decode(KEY)).verify(
        base64.b64decode(envelope['signature'],validate=True),data,ec.ECDSA(hashes.SHA256()))
    return {r['host']:r for r in json.loads(data) if r['host'] in HOSTS}

def valid(host,url):
    return host in HOSTS and re.fullmatch(r'https://'+re.escape(host)+r'/static/(web-videos|videos)/[a-zA-Z0-9_-]+\.mp4',url or '')

class Direct(HTTPRedirectHandler):
    def redirect_request(self,*args):raise ValueError('Redirect')

def probe(host):
    if host not in HOSTS:raise ValueError()
    opener=build_opener(ProxyHandler({}),Direct())
    def api(path):
        with opener.open('https://'+host+'/api/v1/videos'+path,timeout=6) as r:
            if r.status!=200:raise ValueError()
            raw=r.read(1000001)
            if len(raw)>1000000:raise ValueError()
            return json.loads(raw)
    def public(row):
        return (row.get('isLocal') is True and row.get('privacy',{}).get('id')==1
                and row.get('nsfw') is False and row.get('category',{}).get('id')!=1 and not row.get('isLive'))
    clips=[]
    for item in api('?count=6&nsfw=false&isLocal=true')['data'][:6]:
        uid=item.get('uuid','')
        if not public(item) or not re.fullmatch('[0-9a-f-]{36}',uid):continue
        row=api('/'+uid)
        if not public(row):continue
        files=[f for f in row.get('files',[]) if valid(host,f.get('fileUrl'))]
        if not files:continue
        url=min(files,key=lambda f:abs(int(f['resolution']['id'])-720))['fileUrl']
        with opener.open(Request(url,headers={'Range':'bytes=0-15'}),timeout=7) as r:
            if r.status!=206 or r.headers.get_content_type()!='video/mp4' or r.read(16)[4:8]!=b'ftyp':continue
        clips.append(dict(title=row['name'][:150],url=url))
        if len(clips)==3:break
    if not clips:raise ValueError('No direct MP4')
    return clips

def due(day,hour,now=None):
    now=now or dt.datetime.now()
    target=(now+dt.timedelta(days=(day-now.isoweekday())%7)).replace(hour=hour,minute=0,second=0,microsecond=0)
    if target<=now:target+=dt.timedelta(days=7)
    return int(target.timestamp()*1000)

class Discovery:
    def __init__(self,folder,ready,busy):
        self.path=Path(folder)/'discovery440.json'
        self.lock=threading.RLock()
        self.ready,self.busy=ready,busy
        self.running=False
        self.stop=threading.Event()
        self.data=dict(enabled=False,auto=True,day=7,hour=3,records={},history=[],next=0)
        try:self.data.update(json.loads(self.path.read_text(encoding='utf8')))
        except (OSError,ValueError,TypeError):pass
        try:self.hosts=catalog()
        except Exception:self.hosts={}
        self.note=''
    def persist(self):
        tmp=self.path.with_suffix('.tmp')
        tmp.write_text(json.dumps(self.data),encoding='utf8')
        tmp.replace(self.path)
    def watch(self):
        while not self.stop.wait(60):
            try:
                if self.data['enabled'] and self.data['next']<=time.time()*1000:self.start(False)
            except Exception:self.note='Scan postponed'
    def start(self,manual):
        # Check the controller before acquiring the index lock, like the admin path.
        occupied=not manual and self.busy()
        with self.lock:
            if self.running or not manual and not self.data['enabled']:return
            if not self.hosts:self.note='Catalog verification failed';return
            if not self.ready():self.note='Enable PeerTube in Sources first';return
            if occupied:self.note='Waiting for playback to finish';return
            self.running=True;self.note=''
            threading.Thread(target=self.scan,args=(manual,),daemon=True).start()
    def scan(self,manual):
        try:
            for host,meta in self.hosts.items():
                if self.stop.is_set() or not self.ready() or (not manual and not self.data['enabled']):return
                if not manual and self.busy():
                    self.note='Waiting for playback to finish'
                    return
                start=time.monotonic()
                try:clips=probe(host)
                except Exception:clips=[]
                with self.lock:
                    if self.stop.is_set() or not self.ready() or (not manual and not self.data['enabled']):return
                    data=self.data
                    rec=data['records'].setdefault(host,{})
                    t=int(time.time()*1000)
                    rec.update(ok=bool(clips),at=t,ms=round((time.monotonic()-start)*1000))
                    if clips:
                        rec['clips']=clips
                        if meta['reviewed'] and data['auto'] and not rec.get('ignored'):rec['added']=True
                    data['history']=[x for x in data['history'] if x['at']>t-604800000][-199:]+[dict(host=host,ok=bool(clips),at=t,ms=rec['ms'])]
                    self.persist()
            with self.lock:
                self.data['next']=due(self.data['day'],self.data['hour'])
                self.persist()
        except Exception:self.note='Could not finish this scan'
        finally:
            with self.lock:self.running=False
    def command(self,cmd,d):
        with self.lock:
            if cmd=='scan440':return self.start(True)
            if cmd=='schedule440':
                day,hour=int(d['day']),int(d['hour'])
                if day not in range(1,8) or hour not in range(24):raise ValueError()
                initial=d.get('initial') and not self.data['records']
                self.data.update(enabled=d.get('enabled') is True,auto=d.get('auto') is True,
                                 day=day,hour=hour,next=0 if initial else due(day,hour))
                self.note=''
                self.persist()
                if initial and self.data['enabled']:self.start(False)
            if cmd in ('approve440','ignore440','restore440'):
                host=d.get('id')
                if host not in self.hosts:return
                rec=self.data['records'].get(host,{})
                if rec.get('added'):return
                if cmd=='approve440' and rec.get('ok'):rec.update(added=True,ignored=False)
                elif cmd!='approve440':rec['ignored']=cmd=='ignore440'
                self.persist()
    def snapshot(self):
        with self.lock:
            items=[]
            for host,info in self.hosts.items():
                rec=self.data['records'].get(host,{})
                items.append({**info,**{k:v for k,v in rec.items() if k!='clips'}})
            return {**{k:v for k,v in self.data.items() if k!='records'},'items':items,
                    'running':self.running,'note':self.note if self.hosts else 'Catalog verification failed'}
    def browse(self,engine,term):
        rows=[]
        if not self.ready():return dict(rows=rows,off=True)
        with self.lock:
            for host,meta in self.hosts.items():
                rec=self.data['records'].get(host,{})
                if not rec.get('added'):continue
                for clip in rec.get('clips',[]):
                    if not valid(host,clip.get('url')):continue
                    if term!='*' and term.casefold() not in clip['title'].casefold():continue
                    rows.append(dict(title=clip['title'],provider=meta['name'],type='video',kind='Video',
                                     src=engine.issue('peer',clip['url'],'video')))
        return dict(rows=rows)
