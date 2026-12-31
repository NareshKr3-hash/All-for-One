"""Short-lived, browser-bound TV sessions. Only paired phones can approve."""
import io,json,re,secrets,sys,threading,time,math
from http.cookies import SimpleCookie
from pathlib import Path
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'vendor310'))
import segno
class Television:
    def __init__(self,library,online):
        self.lib=library
        self.engine=online
        self.changed=threading.Condition()
        self.sessions={}
        self.misses=[]
    def prune(self):
        now=time.monotonic()
        for k,s in list(self.sessions.items()):
            if now>s['end'] or now-s['last']>120:
                if s.get('device') and s.get('temporary'):self.p.admin(dict(cmd='revoke',id=s['device']))
                del self.sessions[k]
    def cookie(self,h):
        c=SimpleCookie(h.headers.get('Cookie',''))
        return c['afoTV'].value if 'afoTV' in c else ''
    def viewer(self,h,d):
        with self.changed:
            self.prune()
            s=self.sessions.get(self.cookie(h))
            if not s or not s['paired']:return h.reply(403)
            if d['term'] in ('save','like') and d.get('viewer',s.get('viewer'))!=s.get('viewer'):return h.reply(409)
            d['provider']=s.get('grant','')
            result=self.p.call(s['device'],d)
            if 'session' in result:
                s.update(grant=result.pop('session'),viewer=result['id'])
            if d['term']=='exit':s.update(grant='',viewer='')
        # Do not acquire control locks under the pairing condition.
        if d['term']=='create' and 'id' in result:self.control.rebalance()
        return h.reply(200,json.dumps(result).encode())
    def remember(self,h,s,enabled):
        mode=self.control.cfg['mode']
        if mode!='Trusted devices':enabled=False
        if not s.get('device'):
            token=secrets.token_hex(32)
            import hashlib
            key=hashlib.sha256(token.encode()).hexdigest()
            label=s['label']
            with self.p.lock,self.p.db:
                self.p.db.execute('insert into devices values(?,?,?)',(key,('Browser · ' if enabled else 'Temporary · ')+label,int(time.time())))
            s['temporary']=not enabled
            s['device']=key
            return token if enabled else ''
        return ''
    def create(self,h):
        with self.changed:
            self.prune()
            if not self.control.owner:return h.reply(403)
            old=self.cookie(h)
            if old in self.sessions and self.sessions[old]['paired']:return h.reply(200,b'{"paired":true}')
            self.sessions.pop(old,None)
            if len(self.sessions)>=max(12,self.control.cfg['streams']+4):return h.reply(429)
            if sum(not s['paired'] for s in self.sessions.values())>=12:return h.reply(429)
            sid=secrets.token_hex(24)
            while True:
                pin='%06d'%secrets.randbelow(1000000)
                if all(x['pin']!=pin for x in self.sessions.values()):break
            now=time.monotonic()
            mode=self.control.cfg['mode']
            label=('TV' if 'TV' in h.headers.get('User-Agent','') else 'Phone' if 'Mobile' in h.headers.get('User-Agent','') else 'Browser')+' · '+h.client_address[0]
            self.sessions[sid]=dict(label=label,pin=pin,last=now,end=now+180,paired=False,remote='',state={},commands=[],seq=0,allowed=set())
            s=self.sessions[sid]
            c=SimpleCookie(h.headers.get('Cookie',''))
            key=self.p.device('Bearer '+c['afoTrust'].value) if mode=='Trusted devices' and 'afoTrust' in c else None
            if mode=='Open' or key:
                if key:s['device']=key
                self.remember(h,s,False)
                s.update(paired=True,remote=secrets.token_hex(24),end=now+14400)
            data=json.dumps(dict(pin=None if s['paired'] else pin,paired=s['paired'],mode=mode)).encode()
            h.headers_for(200,len(data),'application/json')
            h.send_header('Set-Cookie','afoTV='+sid+'; Secure; HttpOnly; SameSite=Strict; Path=/tv')
            h.end_headers();h.wfile.write(data)
    def search(self,h,d):
        with self.changed:
            self.prune()
            sid=self.cookie(h)
            s=self.sessions.get(sid)
            if not s or not s['paired']:return h.reply(401)
            if s.get('busy',0)>=10:return h.reply(429)
            s['busy']=s.get('busy',0)+1
        try:
            op,key=d.get('action'),d.get('provider')
            if (op,key)==('smart440','movie'):
                h.tv_session=s
                try:return h.warm_movie(d)
                finally:h.tv_session=None
            if (op,key) not in {('auto','shows'),('auto','films'),('auto','maze'),('auto','tmdb'),('art','poster'),('episodes','archive'),('nexus','archive'),('auto','audio'),('auto','itunes'),('auto','channelSongs'),('auto','album'),('auto','dex'),('auto','dexFeed'),('auto','dexPages'),('auto','peer'),('auto','discovered'),('peerFile','peer')}:
                return h.reply(403)
            result=self.engine.query(dict(action=op,provider=key,term=d['term'],kind=d['kind'],
                                          audioSource=d.get('audioSource'),artist=d.get('artist')))
            paths=set()
            for row in [result]+result.get('rows',[]):
                for src in [row.get('src')]+row.get('files',[])+[p.get('src') for p in row.get('pics',[])]:
                    if isinstance(src,str) and re.fullmatch('/central/[0-9a-f]{32}',src):paths.add(src)
            with self.changed:
                self.prune()
                if self.sessions.get(sid) is not s or not s['paired']:return h.reply(401)
                allowed=s.setdefault('online',{})
                for src in paths:
                    allowed.pop(src,None)
                    allowed[src]=True
                while len(allowed)>4096:del allowed[next(iter(allowed))]
            return h.reply(200,json.dumps(result).encode())
        except Exception:return h.reply(502)
        finally:
            with self.changed:s['busy']-=1
    def connect(self,h,d):
        with self.changed:
            self.prune()
            s=self.sessions.get(self.cookie(h))
            if not s or s['paired'] or not h.server.profiles.code_ok(d.get('code','')):return h.reply(403)
            s.update(paired=True,remote=secrets.token_hex(24),end=time.monotonic()+14400)
            token=self.remember(h,s,d.get('remember') is True)
            self.changed.notify_all()
            h.headers_for(200,2,'application/json')
            if token:h.send_header('Set-Cookie','afoTrust='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/tv; Max-Age=7776000')
            h.end_headers();h.wfile.write(b'{}')
    def remote(self,d):
        with self.changed:
            self.prune()
            action=d['term']
            token=d.get('provider','')
            now=time.monotonic()
            if action=='pair':
                self.misses=[t for t in self.misses if now-t<60]
                if len(self.misses)>=8:raise ValueError()
                s=next((x for x in self.sessions.values() if not x['paired'] and secrets.compare_digest(x['pin'],token)),None)
                if not s:
                    self.misses.append(now)
                    return dict(error='Code expired or incorrect')
                s.update(paired=True,remote=secrets.token_hex(24),end=now+14400)
                self.changed.notify_all()
                self.remember(None,s,False)
                return dict(remote=s['remote'])
            key=next((k for k,v in self.sessions.items() if v['paired'] and secrets.compare_digest(v['remote'],token)),None)
            if not key:return dict(error='TV disconnected')
            s=self.sessions[key]
            if action=='disconnect':
                self.sessions[key]['end']=0;del self.sessions[key];self.changed.notify_all()
                return dict(done=True)
            if action!='status':
                if action not in ('load','play','pause','back','forward','stop','mute','louder','quieter','previous','next'):raise ValueError()
                if len(s['commands'])>=20:return dict(error='TV busy')
                cmd=dict(op=action)
                if action=='load':
                    item=d['item']
                    ids=[item['src']] if item['type']!='image' else item['pages']
                    if not isinstance(ids,list) or not 1<=len(ids)<=250 or item['type'] not in ('video','image','audio'):raise ValueError()
                    for path in ids:
                        if not re.fullmatch('/central/[0-9a-f]{32}',path):raise ValueError()
                        ident=path[9:]
                        if ident not in self.lib.files:
                            with self.engine.lock:
                                entry=self.engine.files.get(ident)
                                if not entry or entry[2]!=item['type'] or entry[3]<=now:raise ValueError()
                    s['allowed']=set(ids)
                    cmd.update(title=str(item['title'])[:180],type=item['type'],paths=['/tv'+i for i in ids],pos=max(0,min(86400,int(item.get('pos',0)))))
                    if item['type']!='image' and ids[0][9:] not in self.lib.files:
                        self.engine.disk.account.profile=s.get('viewer') or s.get('device') or 'guest'
                        try:self.engine.schedule(*entry[:3],0,self.engine.epoch)
                        finally:self.engine.disk.account.profile='guest'
                s['seq']+=1
                s['commands'].append(dict(seq=s['seq'],**cmd))
                self.changed.notify_all()
            return dict(state=s['state'],connected=now-s['last']<8)
    def poll(self,h,d):
        key=self.cookie(h)
        with self.changed:
            self.prune()
            s=self.sessions.get(key)
            if not s:return h.reply(401)
            if d.get('leave'):
                self.sessions[key]['end']=0;del self.sessions[key];self.changed.notify_all()
                if s.get('device'):self.p.admin(dict(cmd='revoke',id=s['device']))
                h.headers_for(200,2,'application/json')
                h.send_header('Set-Cookie','afoTrust=; Secure; HttpOnly; SameSite=Strict; Path=/tv; Max-Age=0')
                h.end_headers();h.wfile.write(b'{}');return
            s['last']=time.monotonic()
            if s['paired']:
                s['commands']=[x for x in s['commands'] if x['seq']>int(d.get('ack',0))]
                s['state']={k:str(d.get(k,''))[:180] for k in ('title','mode','pos','duration','notice')}
            if not s['commands'] and bool(d.get('paired'))==s['paired']:
                self.changed.wait(1.1)
            if key not in self.sessions:return h.reply(401)
            result=dict(paired=s['paired'],commands=s['commands'])
        return h.reply(200,json.dumps(result).encode())
    def get(self,h):
        if h.path in ('/tv','/tv/','/tv/app.js'):
            js=h.path.endswith('.js')
            return h.reply(200,(ROOT/('tv.js' if js else 'tv.html')).read_bytes(),'text/javascript' if js else 'text/html; charset=utf-8')
        with self.changed:
            self.prune()
            s=self.sessions.get(self.cookie(h))
            if not s:return h.reply(401)
            if h.path=='/tv/qr' and not s['paired']:
                buf=io.BytesIO()
                segno.make('AFO310:'+s['pin'],micro=False,error='h').save(buf,kind='png',scale=12)
                return h.reply(200,buf.getvalue(),'image/png')
            if not s['paired']:return h.reply(401)
            if h.path=='/tv/library':
                return h.reply(200,json.dumps(self.lib.index()['rows']).encode())
            path=h.path[3:]
            if not path.startswith('/covers/') and (not re.fullmatch('/central/[0-9a-f]{32}',path) or (path not in s['allowed'] and path not in s.get('online',{}) and path[9:] not in self.lib.files)):return h.reply(403)
            h.path=path
            h.tv_session=s
        if path.startswith('/covers/'):return h.cover(path)
        return h.media()
