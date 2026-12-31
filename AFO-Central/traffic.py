"""Seven-day, minute-bucketed delivery history with sealed labels."""
import json,hashlib
from cryptography.exceptions import InvalidTag
import sqlite3,threading,time,weakref
from collections import deque
DAY=86400
class Traffic:
    def __init__(self,disk,clock=time.time):
        self.disk,self.clock=disk,clock
        self.lock=threading.RLock()
        self.live=deque()
        self.waiting={}
        self.pending={}
        self.last=0
        self.reset()
        # No writes on the streaming threads. A short tail may be lost on hard exit.
        ref=weakref.ref(self)
        def worker():
            while True:
                time.sleep(10)
                obj=ref()
                if obj is None:return
                obj.flush()
                del obj
        threading.Thread(target=worker,daemon=True,name='AFO traffic').start()
    def reset(self):
        with self.lock:
            self.inbound=self.outbound=0
            self.since=int(self.clock()*1000)
            self.ticks=deque()
            self.players={}
            self.live.clear()
            self.waiting.clear()
            self.pending.clear()
            self.last=int(self.clock())
    def sample(self):
        """Recent rates and cumulative bytes without involving the database."""
        with self.lock:
            now=int(self.clock()*10)
            recent=[r for r in self.ticks if now-20<r[0]<=now]
            lanes=[]
            for (viewer,device),row in self.players.items():
                saved,ticks=row
                seconds=[0]*30
                live=0
                for t,count in ticks:
                    if now-20<t<=now:live+=count
                    age=now//10-t//10
                    if 0<=age<30:seconds[29-age]+=count
                lanes.append(dict(profile=viewer,device=device,tx=saved,lan=live*8/2e6,series=seconds))
            return dict(since=self.since,rx=self.inbound,tx=self.outbound,players=lanes,
                        down=sum(r[1] for r in recent)*8/2e6,
                        lan=sum(r[2] for r in recent)*8/2e6)
    def count(self,received=0,sent=0,player=None):
        with self.lock:
            instant=self.clock()
            now=int(instant)
            tick=int(instant*10)
            self.inbound+=received
            self.outbound+=sent
            # Admins resolve opaque IDs. Only sealed labels and byte totals enter the ledger.
            if sent:
                k=player or ('','')
                if k not in self.players and len(self.players)>=127:k=('','other')
                row=self.players.setdefault(k,[0,deque()])
                row[0]+=sent
                ticks=row[1]
                if ticks and ticks[-1][0]>tick:ticks.clear()
                while ticks and ticks[0][0]<=tick-300:ticks.popleft()
                if not ticks or ticks[-1][0]!=tick:ticks.append([tick,0])
                ticks[-1][1]+=sent
            if self.ticks and self.ticks[-1][0]>tick:self.ticks.clear()
            while self.ticks and self.ticks[0][0]<=tick-20:self.ticks.popleft()
            if not self.ticks or self.ticks[-1][0]!=tick:self.ticks.append([tick,0,0])
            self.ticks[-1][1]+=received
            self.ticks[-1][2]+=sent
            if self.live and self.live[-1][0]>now:self.live.clear()
            while self.live and self.live[0][0]<=now-10:self.live.popleft()
            if not self.live or self.live[-1][0]!=now:self.live.append([now,0,0])
            self.live[-1][1]+=received
            self.live[-1][2]+=sent
            if not self.disk.limit:return
            if sent:
                key=(now//60*60,k)
                self.pending[key]=self.pending.get(key,0)+sent
            row=self.waiting.setdefault(now//60*60,[0,0,0])
            row[0]+=received
            row[1]+=sent
            if received:row[2]=max(row[2],sum(v[1] for v in self.live))
    def clear_history(self):
        d=self.disk
        with self.lock,d.lock:
            if d.db:
                with d.db as db:
                    for table in ('delivery437','labels437','traffic','download_test'):
                        db.execute('delete from '+table)
            self.reset()
    def save_players(self,db,now):
        # No credentials, IP strings, or titles in the usage ledger.
        keys={}
        for (minute,pair),sent in self.pending.items():
            if not now-7*DAY<minute<=now:continue
            if pair not in keys:
                raw=json.dumps(pair,separators=(',',':')).encode()
                k=keys[pair]=hashlib.sha256(raw).digest()
                if not db.execute('select 1 from labels437 where k=?',(k,)).fetchone():
                    db.execute('insert into labels437 values(?,?)',(k,self.disk.vault.seal(b'delivery'+k,raw)))
            db.execute('insert into delivery437 values(?,?,?) on conflict(t,k) do update set tx=tx+excluded.tx',(minute,keys[pair],sent))
        if db.execute('delete from delivery437 where t<=? or t>?',(now-7*DAY,now)).rowcount:
            db.execute('delete from labels437 where k not in (select k from delivery437)')
    def history(self,db,now):
        rows={}
        for k,age,sent in db.execute('select k,(?-t)/86400 as age,sum(tx) from delivery437 where t>? and t<=? group by k,age',(now,now-7*DAY,now)):
            if k not in rows:
                label=db.execute('select body from labels437 where k=?',(k,)).fetchone()
                try:profile,device=json.loads(self.disk.vault.open(b'delivery'+k,label[0])) if label else ('other','other')
                except (ValueError,InvalidTag):profile,device='other','other'
                rows[k]=dict(profile=profile,device=device,days=[0]*7)
            rows[k]['days'][6-age]+=sent
        return list(rows.values())
    def flush(self):
        d=self.disk
        with self.lock,d.lock:
            now=int(self.clock())
            if not d.db or not d.limit:
                self.waiting.clear();self.pending.clear()
                return
            if not self.waiting and 0<=now-self.last<60:return
            self.last=now
            try:
                with d.db as db:
                    self.save_players(db,now)
                    db.executemany('insert into traffic values(?,?,?,?) on conflict(t) do update set rx=rx+excluded.rx,tx=tx+excluded.tx,peak=max(peak,excluded.peak)',[(k,*v) for k,v in self.waiting.items()])
                    db.execute('delete from download_test where stamp<=? or stamp>?',(now-7*DAY,now))
                    db.execute('delete from traffic where t<=? or t>?',(now-7*DAY,now))
                self.waiting.clear();self.pending.clear()
            except sqlite3.Error:
                d.errors+=1
                self.pending={k:v for k,v in self.pending.items() if now-7*DAY<k[0]<=now}
                self.waiting={k:v for k,v in self.waiting.items() if now-7*DAY<k<=now}
    def snapshot(self,capacity):
        d=self.disk
        history=[]
        days=[[0,0,0] for i in range(7)]
        with self.lock,d.lock:
            self.flush()
            now=int(self.clock())
            recent=[v for v in self.live if now-10<v[0]<=now]
            enabled=bool(d.db and d.limit)
            sample=self.sample()
            if enabled:
                try:
                    history=self.history(d.db,now)
                    for t,rx,tx,peak in d.db.execute('select t,rx,tx,peak from traffic where t>? and t<=?',(now-7*DAY,now)):
                        row=days[6-(now-t)//DAY]
                        row[0]+=rx
                        row[1]+=tx
                        row[2]=max(row[2],peak)
                except sqlite3.Error:enabled=False
        speed=lambda n:n*8/10000000
        return dict(history=history,sample=sample,down=speed(sum(v[1] for v in recent)),lan=speed(sum(v[2] for v in recent)),
            capacity=capacity,enabled=enabled,days=[dict(rx=a,tx=b,peak=speed(c)) for a,b,c in days])

