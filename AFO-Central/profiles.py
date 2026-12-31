"""Persistent device grants and per-viewer data. Sessions exist only in memory."""
import json,os,re,secrets,sqlite3,threading,time,hashlib,hmac
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()
def pinhash(pin,salt):
    return Scrypt(salt=salt,length=32,n=2**14,r=8,p=1).derive(pin.encode())
TRUST_SECONDS=90*86400
class Profiles:
    def __init__(self,state,rotate=False):
        self.lock=threading.RLock()
        from vault import open_db
        self.db=open_db(state)
        self.db.executescript("""
        create table if not exists devices(id text primary key, label text, created integer);
        create table if not exists people(id text primary key, label text unique collate nocase, salt blob, secret blob);
        create table if not exists history(viewer text, media text, pos real, liked integer, stamp integer, primary key(viewer,media));
        """)
        if not any(r[1]=='duration' for r in self.db.execute('pragma table_info(history)')):
            self.db.execute('alter table history add column duration real default 0')
            self.db.save()
        if not self.db.path.exists():self.db.save()
        if rotate:
            with self.db:self.db.execute('delete from devices')
        self.sessions={};self.pin='';self.expiry=0;self.tries=0;self.failures={}
    def device(self,bearer):
        if not re.fullmatch('Bearer [0-9a-f]{64}',bearer):return None
        key=digest(bearer[7:])
        with self.lock:return key if self.db.execute('select 1 from devices where id=? and created>?' ,(key,int(time.time())-TRUST_SECONDS)).fetchone() else None
    def admin(self,d):
        with self.lock,self.db:
            cmd=d.get('cmd')
            if cmd=='revoke':
                key=d['id']
                self.db.execute('delete from devices where id=?',(key,))
                self.sessions={k:v for k,v in self.sessions.items() if v[0]!=key}
            if cmd=='issue':
                self.pin='%08d'%secrets.randbelow(100000000);self.expiry=time.monotonic()+180;self.tries=0
            # Report lifetime from the same monotonic clock that enforces expiry.
            remaining=max(0,self.expiry-time.monotonic()) if self.pin and self.tries<6 else 0
            return dict(code=self.pin if remaining else '',codeMs=int(remaining*1000),devices=[dict(id=i,name=n,date=t) for i,n,t in self.db.execute('select * from devices order by created')])
    def is_phone(self,key):
        with self.lock:
            row=self.db.execute('select label from devices where id=?',(key,)).fetchone()
            return bool(row and row[0].startswith('Phone · '))
    def code_ok(self,value):
        with self.lock:
            if self.expiry<=time.monotonic() or not self.pin or self.tries>=6:return False
            self.tries+=1
            if not secrets.compare_digest(self.pin,str(value).encode('ascii','replace').decode()):return False
            self.pin=''
            return True
    def join(self,d,mode="Trusted devices"):
        with self.lock,self.db:
            if mode!='Open' and not self.code_ok(d.get('code','')):raise ValueError()
            if mode!='Trusted devices':d['name']='Temporary · '+d.get('name','Client')
            key=secrets.token_hex(32)
            self.db.execute('insert into devices values(?,?,?)',(digest(key),str(d.get('name','Android TV'))[:48],int(time.time())))
            self.pin=''
            return dict(token=key)
    def state(self,v):
        return dict(history={k:dict(pos=p,liked=bool(f),stamp=t,duration=d) for k,p,f,t,d in self.db.execute('select media,pos,liked,stamp,duration from history where viewer=? order by stamp desc limit 2000',(v,))})
    def call(self,owner,d):
        with self.lock,self.db:
            now=time.monotonic()
            self.sessions={k:v for k,v in self.sessions.items() if v[2]>now}
            cmd=d['term'];it=d.get('item') or {}
            if cmd=='list':
                return dict(profiles=[dict(id=i,name=n,locked=bool(p)) for i,n,p in self.db.execute('select id,label,secret from people order by label collate nocase')])
            if cmd in ('create','enter'):
                pin=str(it.get('pin',''))
                if pin and cmd=='create' and not re.fullmatch('[0-9]{6,8}',pin):return dict(error='Use 6 to 8 digits for the PIN.')
                # Established profiles may have a four- or five-digit PIN.
                if pin and cmd=='enter' and not re.fullmatch('[0-9]{4,8}',pin):return dict(error='Incorrect PIN.')
                if cmd=='create':
                    name=' '.join(str(it.get('name','')).split())
                    if not 1<=len(name)<=24 or self.db.execute('select count(*) from people').fetchone()[0]>=24:return dict(error='Use a short name. Up to 24 profiles are supported.')
                    uid=secrets.token_hex(12);salt=os.urandom(16)
                    try:self.db.execute('insert into people values(?,?,?,?)',(uid,name,salt,pinhash(pin,salt) if pin else None))
                    except sqlite3.IntegrityError:return dict(error='Name already in use.')
                else:
                    uid=it['id']
                    row=self.db.execute('select label,salt,secret from people where id=?',(uid,)).fetchone()
                    if not row:return dict(error='Choose a profile.')
                    name,salt,secret=row
                    tries=[t for t in self.failures.get(uid,[]) if now-t<60]
                    if len(tries)>=5:return dict(error='Wait a minute before trying again.')
                    if secret and not hmac.compare_digest(secret,pinhash(pin,salt)):
                        self.failures[uid]=tries+[now];return dict(error='Incorrect PIN.')
                    self.failures.pop(uid,None)
                sid=secrets.token_hex(24)
                self.sessions[sid]=(owner,uid,now+43200)
                return dict(session=sid,id=uid,name=name,**self.state(uid))
            sid=d.get('provider','')
            s=self.sessions.get(sid)
            if not s or s[0]!=owner:return dict(error='Profile session expired. Select your profile again.')
            uid=s[1]
            if cmd=='exit':
                self.sessions.pop(sid,None);return dict(done=True)
            if cmd=='read':return self.state(uid)
            if cmd not in ('save','like'):raise ValueError()
            key=it['src']
            if not re.fullmatch(r'(/central/[a-f0-9]{32}|episode:[a-f0-9]{64}|mangadex:[a-f0-9-]{36})',key):raise ValueError()
            pos=float(it.get('pos',0))
            if not 0<=pos<=1000000:raise ValueError()
            liked=int(bool(it.get('liked')))
            duration=float(it.get('duration',0))
            if not 0<=duration<=1000000:raise ValueError()
            update='pos=excluded.pos,stamp=excluded.stamp,duration=excluded.duration' if cmd=='save' else 'liked=excluded.liked'
            self.db.execute('insert into history(viewer,media,pos,liked,stamp,duration) values(?,?,?,?,?,?) on conflict(viewer,media) do update set '+update,(uid,key,pos,liked,int(time.time()*1000),duration))
            return dict(done=True)
