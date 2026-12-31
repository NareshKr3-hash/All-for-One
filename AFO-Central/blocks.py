"""Bounded media store. No executable serialization, credentials or plain URLs."""
import sqlite3, threading, zlib, hashlib, time, json
from pathlib import Path
from vault import Vault,InvalidTag
M=1048576
class Disk:
    def __init__(self,folder,limit,state=None):
        self.vault=Vault(state or folder.parent)
        self.path=Path(folder)/'blocks.sqlite'
        self.lock=threading.RLock()
        self.db=None
        self.errors=self.hits=0
        self.nextclean=0
        self.account=threading.local()
        self.shares={}
        self.borrow=True
        self.configure(limit)
    def configure(self,limit,clear=False,keep_usage=False):
        with self.lock:
            self.limit=limit
            try:
                if not self.db:
                    if not limit and not self.path.exists():return
                    self.path.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
                    self.db=sqlite3.connect(self.path,timeout=1,check_same_thread=False)
                    self.db.execute('pragma auto_vacuum=full')
                    self.db.execute('pragma synchronous=normal')
                    self.db.execute('create table if not exists parts(k blob primary key, expiry real, recent real, raw integer, packed integer, meta text, digest blob, body blob)')
                    self.db.execute('create index if not exists age on parts(recent)')
                    self.db.execute('create table if not exists charges(k blob primary key,account text)')
                    self.db.execute('create trigger if not exists uncharge after delete on parts begin delete from charges where k=old.k; end')
                    self.db.execute('create table if not exists delivery437(t integer,k blob,tx integer,primary key(t,k)) without rowid')
                    self.db.execute('create table if not exists labels437(k blob primary key,body blob)')
                    self.db.execute('create table if not exists traffic(t integer primary key,rx integer,tx integer,peak integer)')
                    self.db.execute('create table if not exists download_test(id integer primary key,stamp integer,mbps real)')
                    if self.db.execute('pragma user_version').fetchone()[0]==0:
                        self.db.execute('pragma secure_delete=on')
                        with self.db as c:
                            for k,body in c.execute('select k,body from parts'):
                                c.execute('update parts set body=? where k=?',(self.vault.seal(b'block'+k,body),k))
                            c.execute('pragma user_version=33')
                with self.db as c:
                    if clear or not limit:
                        c.execute('delete from parts')
                    if not limit or (clear and not keep_usage):
                        c.execute('delete from delivery437')
                        c.execute('delete from labels437')
                        c.execute('delete from traffic')
                        c.execute('delete from download_test')
                    c.execute('delete from download_test where stamp<=? or stamp>?',(time.time()-604800,time.time()))
                    now=int(time.time())
                    c.execute('delete from traffic where t<=? or t>?',(now-604800,now))
                    c.execute('delete from delivery437 where t<=? or t>?',(now-604800,now))
                    c.execute('delete from labels437 where k not in (select k from delivery437)')
                    c.execute('delete from parts where expiry<=?',(time.time(),))
                    self.trim(0)
            except (OSError,sqlite3.Error):self.errors+=1
    def policy(self,people,cfg):
        with self.lock:
            fixed=cfg['quota']
            auto=[k for k in people if k not in fixed]
            share=max(0,self.limit-sum(fixed.values()))//max(1,len(auto))
            self.shares={k:fixed.get(k,share)*M for k in people}
            self.borrow=cfg['borrow']
            if self.db and not self.borrow:
                with self.db:
                    for k in people:self.fit(k,0)
    def fit(self,account,extra):
        if account not in self.shares:return True
        limit=self.shares[account]
        if extra>limit:return False
        c=self.db
        size=c.execute('select coalesce(sum(length(body)),0) from parts join charges using(k) where account=?',(account,)).fetchone()[0]
        if size+extra>limit:
            for key,n in c.execute('select k,length(body) from parts join charges using(k) where account=? order by recent',(account,)).fetchall():
                c.execute('delete from parts where k=?',(key,))
                size-=n
                if size+extra<=limit:break
        return True
    def trim(self,extra):
        c=self.db
        page=c.execute('pragma page_size').fetchone()[0]
        while self.limit and (c.execute('pragma page_count').fetchone()[0]-c.execute('pragma freelist_count').fetchone()[0])*page+extra>self.limit*M:
            victims=[]
            for account,n in c.execute('select account,sum(length(body)) from parts join charges using(k) group by account'):
                if n>self.shares.get(account,0):victims.append((n-self.shares.get(account,0),account))
            if victims:
                c.execute('delete from parts where k in (select k from parts join charges using(k) where account=? order by recent limit 4)',(max(victims)[1],))
            elif not c.execute('delete from parts where k in (select k from parts order by recent limit 4)').rowcount:break
    def usage(self):
        with self.lock:
            if not self.db or not self.limit:return {}
            try:return dict(self.db.execute('select account,sum(length(body)) from parts join charges using(k) where expiry>? group by account',(time.time(),)))
            except sqlite3.Error:return {}
    def status(self):
        with self.lock:
            raw=stored=count=size=0
            try:
                if self.db:
                    raw,stored,count=self.db.execute('select coalesce(sum(raw),0),coalesce(sum(length(body)),0),count(*) from parts').fetchone()
                    size=self.path.stat().st_size
            except (sqlite3.Error,OSError):self.errors+=1
            return dict(limit=self.limit,raw=raw,stored=stored,count=count,size=size,hits=self.hits,errors=self.errors)
    def key(self,g,url,family,n):
        return hashlib.sha256(json.dumps([getattr(self.account,'profile','guest'),g,url,family,n]).encode()).digest()
    def get(self,key):
        with self.lock:
            if not self.limit or not self.db:return
            try:
                with self.db as c:
                    row=c.execute('select raw,packed,meta,digest,body from parts where k=? and expiry>?',(key,time.time())).fetchone()
                    if not row:return
                    raw,packed,meta,digest,data=row
                    data=self.vault.open(b'block'+key,data)
                    if packed:data=zlib.decompressobj().decompress(data,10*M+1)
                    if len(data)!=raw or hashlib.sha256(meta.encode()+data).digest()!=digest:raise ValueError()
                    total,mime,stamp=json.loads(meta)
                    c.execute('update parts set recent=? where k=?',(time.time(),key))
                    self.hits+=1
                    return data,total,mime,stamp
            except (sqlite3.Error,zlib.error,ValueError,TypeError,InvalidTag):self.errors+=1
    def put(self,key,part):
        if not self.limit or not self.db:return
        data,total,mime,stamp=part
        if not stamp and len(data)<total:return
        meta=json.dumps([total,mime,stamp])
        digest=hashlib.sha256(meta.encode()+data).digest()
        compressed=zlib.compress(data,1)
        packed=len(compressed)<len(data)
        blob=self.vault.seal(b'block'+key,compressed if packed else data)
        now=time.time()
        with self.lock:
            if not self.limit:return
            try:
                with self.db as c:
                    if now>=self.nextclean:
                        c.execute('delete from parts where expiry<=?',(now,))
                        self.nextclean=now+300
                    account=getattr(self.account,'profile','guest')
                    if not self.borrow and not self.fit(account,len(blob)):return
                    self.trim(len(blob)+65536)
                    c.execute('insert or replace into charges values(?,?)',(key,account))
                    c.execute('insert or replace into parts values(?,?,?,?,?,?,?,?)',(key,now+86400,now,len(data),packed,meta,digest,blob))
            except sqlite3.Error:self.errors+=1

