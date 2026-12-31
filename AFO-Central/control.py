import secrets,time,threading,hashlib,hmac,json,os,tempfile,shutil,sys,subprocess,platform
from pathlib import Path
from http.cookies import SimpleCookie
from profiles import digest,pinhash,TRUST_SECONDS
try:import psutil
except ImportError:psutil=None

def benchmark(folder):
    free=shutil.disk_usage(folder).free//1048576
    ram=psutil.virtual_memory().available//1048576 if psutil else 0
    start=time.perf_counter()
    with tempfile.TemporaryFile(dir=folder) as f:
        piece=os.urandom(1048576)
        for i in range(8):f.write(piece)
        f.flush();os.fsync(f.fileno())
        speed=round(8/max(.001,time.perf_counter()-start))
        start=time.perf_counter()
        for i in range(32):hashlib.sha256(piece).digest()
        cpu=round(32/max(.001,time.perf_counter()-start))
    count=5 if speed>=20 and cpu>=100 and ram>=2048 else 2 if ram>=512 else 1
    return dict(write=speed,cpu=cpu,ram=ram,free=free,streams=count,disk=max(0,min(10240,(free-2048)//256*256)))

class Control:
    def __init__(self,state,net,local):
        self.net,self.local,self.folder=net,local,state
        p=self.p=net.profiles
        self.start=time.time()
        self.auth={};self.fail={False:[],True:[]};self.active={};self.stopping=None
        self.lock=threading.RLock()
        p.db.executescript('create table if not exists console(k text primary key,v text);')
        self.cfg=dict(wifiAdmin=False,mode='Trusted devices',strategy='Hybrid',streams=5,each=2,borrow=True,quota={},personal=True)
        self.cfg.update(self.read('config',{}))
        self.performance=net.online.performance
        self.performance.economy=self.cfg.setdefault('economy',False)
        from source_discovery import Discovery
        net.online.discovery=Discovery(state,lambda:bool(self.owner and net.online.active['peer']),self.scanner_busy)
        self.owner=self.read('owner',None)
        self.seen={}
        self.temp={}
        if not self.read('bench',None):
            result=benchmark(state)
            self.cfg.update(streams=result['streams'],each=min(2,result['streams']))
            net.online.disk.configure(result['disk'])
            self.save('bench',result);self.save('config',self.cfg)
        if self.read('disk',None)!=None:net.online.disk.configure(self.read('disk',0))
        else:self.save('disk',net.online.disk.limit)
        with p.lock,p.db:p.db.execute("delete from devices where label like 'Temporary · %' or created<=?",(int(time.time())-TRUST_SECONDS,))
        self.rebalance()
    def scanner_busy(self):
        self.prune()
        with self.net.tv.changed:
            return bool(self.active) or any(s['state'].get('mode') in ('Playing','Reading') and time.monotonic()-s['last']<10 for s in self.net.tv.sessions.values())
    def rebalance(self):
        people=[v['id'] for v in self.p.call('admin',dict(term='list'))['profiles']]
        self.net.online.disk.policy(people,self.cfg)
    def read(self,k,default):
        with self.p.lock:
            r=self.p.db.execute('select v from console where k=?',(k,)).fetchone()
            return json.loads(r[0]) if r else default
    def save(self,k,v):
        with self.p.lock,self.p.db:self.p.db.execute('insert or replace into console values (?,?)',(k,json.dumps(v)))
    def cookie_name(self,h):
        return '__Host-afoOwner' if h.server.tls else 'afoOwner'
    def session_key(self,h):
        token=SimpleCookie(h.headers.get('Cookie','')).get(self.cookie_name(h))
        return (bool(h.server.tls),digest(token.value) if token else '')
    def valid(self,h):
        with self.lock:
            if h.server.tls and not self.cfg['wifiAdmin']:return False
            return self.auth.get(self.session_key(h),0)>time.monotonic()
    def sign_out(self,h,all_sessions):
        if all_sessions:self.auth.clear()
        else:self.auth.pop(self.session_key(h),None)
        h.headers_for(200,2,'application/json')
        h.send_header('Set-Cookie',self.cookie_name(h)+'=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/'+('; Secure' if h.server.tls else ''))
        h.end_headers();h.wfile.write(b'{}')
    def login(self,h,d):
        now=time.monotonic()
        remote=bool(h.server.tls)
        failures=self.fail[remote]=[x for x in self.fail[remote] if x>now-60]
        if len(failures)>=6:return h.reply(429)
        pw=d.get('password','')
        if not isinstance(pw,str) or not 8<=len(pw)<=160:return h.reply(400)
        if not self.owner:
            if h.server.tls or d.get('cmd')!='setup':return h.reply(403)
            salt=secrets.token_bytes(16)
            self.owner=[salt.hex(),pinhash(pw,salt).hex()]
            self.save('owner',self.owner)
            if d.get('scanSetup') is True:
                self.net.online.discovery.command('schedule440',dict(day=7,hour=3,auto=True,enabled=True,initial=True))
        elif d.get('cmd')=='setup' or not hmac.compare_digest(pinhash(pw,bytes.fromhex(self.owner[0])).hex(),self.owner[1]):
            failures.append(now);return h.reply(403)
        t=secrets.token_hex(32)
        self.auth={k:v for k,v in self.auth.items() if v>now}
        if len(self.auth)>=32:self.auth.pop(next(iter(self.auth)))
        self.auth[(remote,digest(t))]=now+3600
        h.headers_for(200,2,'application/json')
        h.send_header('Set-Cookie',self.cookie_name(h)+'='+t+'; Max-Age=3600'+'; HttpOnly; SameSite=Strict; Path=/'+('; Secure' if h.server.tls else ''))
        h.end_headers();h.wfile.write(b'{}')
    def touch(self,key):
        self.seen[key]=time.time()
    def admit(self,h):
        h.cooling=False
        if h.command=='HEAD':return True
        hot=self.performance.level()>=3
        session=(getattr(h,'tv_session',None) or {})
        key=session.get('device') or h.owner() if h.server.tls else 'desktop'
        if not key:return False
        now=time.time()
        with self.lock:
            self.prune()
            if getattr(self,'draining',False) and self.stopping and key not in self.active:return False
            if hot and key not in self.active:
                h.cooling=True
                return False
            profile=session.get('viewer') or key
            if key not in self.active and len(self.active)>=self.cfg['streams']:return False
            if self.active.get(key,{}).get('profile')!=profile and sum(x['profile']==profile for x in self.active.values())>=self.cfg['each']:return False
            name=next((r['title'] for r in self.net.library.rows if r.get('src')==h.path),'Streaming media')
            self.active[key]=dict(profile=profile,title=name,stamp=now)
            h.device_key=key
            return True
    def prune(self):
        with self.lock:self.active={k:v for k,v in self.active.items() if v['stamp']>time.time()-25}
    def revoke(self,key):
        self.p.admin(dict(cmd='revoke',id=key))
        self.active.pop(key,None);self.temp.pop(key,None);self.seen.pop(key,None)
        t=self.net.tv
        with t.changed:
            for sid,s in list(t.sessions.items()):
                if s.get('device')==key:s['end']=0;del t.sessions[sid]
            t.changed.notify_all()
    def power(self,cmd,delay):
        self.draining=cmd=='drain'
        flag=self.stopping=object()
        def wait():
            until=time.time()+max(1,min(86400,delay))
            while flag is self.stopping:
                time.sleep(1)
                self.prune()
                if cmd=='drain':
                    with self.net.tv.changed:
                        if any(s['state'].get('mode') in ('Playing','Reading') and time.monotonic()-s['last']<10 for s in self.net.tv.sessions.values()):continue
                if time.time()<until or cmd=='drain' and self.active:continue
                if flag is not self.stopping:return
                self.net.restart=cmd=='restart'
                self.net.shutdown();return
        threading.Thread(target=wait,daemon=True).start()
    def handle(self,h,d):
        with self.lock:
            cmd=d.get('cmd')
            if h.server.tls and not self.cfg['wifiAdmin']:
                return h.reply(403,b'{"hostOnly":true}')
            if cmd in ('setup','login'):return self.login(h,d)
            if not self.valid(h):return h.reply(401,json.dumps(dict(setup=not self.owner and not h.server.tls)).encode())
            if cmd in ('logout','logoutAll'):return self.sign_out(h,cmd=='logoutAll')
            if cmd in ('scan440','schedule440','ignore440','approve440','restore440'):
                self.net.online.discovery.command(cmd,{**d,'initial':False})
            if cmd=='wifiAdmin':
                if h.server.tls:return h.reply(403)
                if type(d.get('enabled')) is not bool:return h.reply(400)
                self.cfg['wifiAdmin']=d['enabled']
                self.save('config',self.cfg)
                if not d['enabled']:self.auth={k:v for k,v in self.auth.items() if not k[0]}
            p=self.p
            if cmd=='mode':
                mode=d['value']
                if mode not in ('Trusted devices','Open','Private'):return h.reply(400)
                if mode!=self.cfg['mode']:
                    self.cfg['mode']=mode;self.save('config',self.cfg)
                    p.pin=''
                    for x in p.admin({})['devices']:self.revoke(x['id'])
                    with self.net.tv.changed:
                        for s in self.net.tv.sessions.values():s['end']=0
                        self.net.tv.sessions.clear();self.net.tv.changed.notify_all()
            if cmd=='revoke':self.revoke(d['id'])
            if cmd=='issue':p.admin(d)
            if cmd=='bench':self.save('bench',benchmark(self.folder))
            if cmd=='remove':
                with p.lock,p.db:
                    p.db.execute('delete from people where id=?',(d['id'],))
                    p.db.execute('delete from history where viewer=?',(d['id'],))
                    p.sessions={k:v for k,v in p.sessions.items() if v[1]!=d['id']}
                    self.cfg['quota'].pop(d['id'],None)
                    self.save('config',self.cfg)
                self.rebalance()
            if cmd=='traffic':return h.reply(200,json.dumps(self.net.online.traffic.sample()).encode())
            if cmd=='bandwidth':
                speed=d.get('mbps')
                if type(speed) not in (int,float) or not 0<=speed<=1000000:return h.reply(400)
                self.cfg['mbps']=speed
                self.save('config',self.cfg)
            if cmd=='protect':
                uid=d.get('id')
                pin=d.get('pin')
                if not isinstance(pin,str) or not 6<=len(pin)<=8 or not pin.isascii() or not pin.isdigit():return h.reply(400)
                with self.net.tv.changed,p.lock,p.db:
                    salt=secrets.token_bytes(16)
                    if not p.db.execute('update people set salt=?,secret=? where id=? and secret is null',(salt,pinhash(pin,salt),uid)).rowcount:return h.reply(400)
                    p.sessions={k:v for k,v in p.sessions.items() if v[1]!=uid}
                    p.failures.pop(uid,None)
                    for entry in self.net.tv.sessions.values():
                        if entry.get('viewer')==uid:entry.update(viewer='',grant='')
            if cmd=='profile':
                name=d['name'].strip()
                result=p.call('admin',dict(term='create',item=dict(name=name,pin=d.get('pin',''))))
                if 'error' in result:return h.reply(400,json.dumps(result).encode())
            if cmd=='save':
                cfg=d['config'];disk=d['disk']
                if not isinstance(cfg,dict) or not isinstance(cfg.get('quota'),dict):return h.reply(400)
                if 'economy' in cfg and type(cfg['economy']) is not bool:return h.reply(400)
                if type(disk) is not int or any(type(cfg.get(k)) is not int for k in ('streams','each')):return h.reply(400)
                if any(type(cfg.get(k)) is not bool for k in ('borrow','personal')):return h.reply(400)
                if disk and not 256<=disk<=min(51200,max(self.net.online.disk.limit,shutil.disk_usage(self.folder).free//1048576-1024)):return h.reply(400)
                if not 1<=cfg['each']<=cfg['streams']<=50 or cfg['strategy'] not in ('Automatic','Hybrid','Manual'):return h.reply(400)
                if cfg['strategy']=='Automatic':
                    b=self.read('bench',{})
                    cfg.update(streams=b['streams'],each=min(b['streams'],2))
                    disk=min(disk,b['disk'])
                quota=cfg['quota']
                if any(type(v)!=int or v<0 for v in quota.values()) or sum(quota.values())>disk:return h.reply(400)
                self.cfg['economy']=self.performance.economy=cfg.get('economy',self.performance.economy)
                self.cfg.update({k:cfg[k] for k in ['quota','strategy','streams','each','borrow','personal']})
                self.save('config',self.cfg)
                with self.net.online.traffic.lock:
                    reset=not disk or not self.net.online.disk.limit
                    self.net.online.disk.configure(disk)
                    if reset:self.net.online.traffic.reset()
                self.save('disk',disk)
            if cmd in ('profile','save'):self.rebalance()
            if cmd=='clearUsage':self.net.online.traffic.clear_history()
            if cmd=='clear':self.net.online.update({'clear':True})
            if cmd=='providers':
                st=self.net.online.status()
                self.net.online.update(dict(enabled=d['enabled'],disk=st['disk']['limit'],limit=st['limit']))
            if cmd in ('restart','drain','stop'):self.power(cmd,int(d.get('delay',1)))
            if cmd=='cancel':self.stopping=None
            self.prune()
            devices=p.admin({})
            t=self.net.tv
            with t.changed:
                t.prune()
                for s in t.sessions.values():
                    if s['paired'] and s.get('device') and time.monotonic()-s['last']<9:
                        key=s['device'];self.touch(key)
                        if s['state'].get('mode') in ('Playing','Reading'):
                            self.active[key]=dict(profile=s.get('viewer') or key,stamp=time.time(),title=s['state'].get('title',''))
            for row in devices['devices']:
                row.update(connected=self.seen.get(row['id'],0)>time.time()-60)
            addr=self.net.portal.status()
            if not h.server.tls:addr['authority']=getattr(self.net.portal,'trust',None)
            if self.net.server_address[0]=='127.0.0.1':
                addr.update(ip='https://127.0.0.1:'+str(self.net.server_port)+'/',name='',discovery='This PC only')
            info=dict(**devices,performance=self.performance.snapshot(),localOwner=not bool(h.server.tls),config=self.cfg,bench=self.read('bench',{}),people=p.call('admin',dict(term='list'))['profiles'],scheduled=bool(self.stopping),active=self.active,online=self.net.online.status(),addr=addr,uptime=int(time.time()-self.start),name=platform.node(),cpu=psutil.cpu_percent() if psutil else None,ram=psutil.virtual_memory().percent if psutil else None)
            info['sourceDiscovery']=self.net.online.discovery.snapshot()
            info['network']=self.net.online.traffic.snapshot(self.cfg.get('mbps',0))
            usage=self.net.online.disk.usage()
            for person in info['people']:person['cached']=usage.get(person['id'],0)
            return h.reply(200,json.dumps(info).encode())

