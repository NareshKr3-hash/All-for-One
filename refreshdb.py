from pathlib import Path
import sqlite3,hashlib,shutil,json,re
p=Path('AFO-Central')
for client,n in [('phone','All-for-One-v4.4.0.apk'),('tv','All-for-One-TV-v4.4.0.apk')]:
 shutil.copy(n,p/'Clients'/(client+'.apk'))
db=sqlite3.connect(p/'installers.sqlite')
db.execute('create table if not exists packages(name text primary key,sha text,bytes integer,payload blob)')
for f in (p/'Clients').iterdir():
 if f.name in ['phone.apk','tv.apk','lg.ipk','samsung.zip']:
  b=f.read_bytes()
  db.execute('insert or replace into packages values(?,?,?,?)',(f.name,hashlib.sha256(b).hexdigest(),len(b),b))
if {r[0] for r in db.execute('select name from packages')}!={'phone.apk','tv.apk','lg.ipk','samsung.zip'}:
 raise RuntimeError('Unexpected installer set')
db.commit()
assert db.execute('pragma integrity_check').fetchone()[0]=='ok'
files=dict(db.execute('select name,sha from packages'))
db.close()
s=(p/'portal.py').read_text(encoding='utf8')
s=s[:s.index('BUILDS=')]+"BUILDS="+repr({x:('4.4.0',files[x+'.apk']) for x in ['phone','tv']})+'\n'+s[s.index('def fingerprint'):]
(p/'portal.py').write_text(s,encoding='utf8',newline='\n')
print('installer database verified')
