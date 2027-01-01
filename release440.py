from pathlib import Path
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--stage',action='store_true',help='Prepare updated downloads without overwriting a live Windows server')
args=parser.parse_args()
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib,subprocess,re,shutil,sqlite3
d=Path('dist-440')
phone=Path('All-for-One-v4.4.0.apk')
tv=Path('All-for-One-TV-v4.4.0.apk')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def signer(path):
 java=next(Path('android/tools').glob('jdk*/bin/java.exe'))
 r=subprocess.check_output([str(java),'-jar','android/tools/android-15/lib/apksigner.jar','verify','--print-certs',str(path)],text=True)
 return re.search(r'certificate SHA-256 digest: (\w+)',r)[1]
def require(ok,what):
 if not ok:raise ValueError(what)
require(signer(phone)==signer(tv)=='40af6a94f1e9b0fdcdd4405d706b19ebeeffc66292c8d1d627a89e2d1c10295d','AFO update signing identity')
with ZipFile(tv) as client:
 manifest=client.read('AndroidManifest.xml')
 require('4.4.0'.encode('utf-16-le') in manifest and 'service'.encode('utf-16-le') not in manifest,'TV manifest must be client-only')
 require(not any(n.startswith('assets/lan340/') for n in client.namelist()),'TV payload')
 for entry in client.namelist():
  if entry.endswith('.dex'):
   dex=client.read(entry)
   require(not any(x in dex for x in [b'/PhonePortal;',b'/Hub;',b'/Host;',b'/NanoHTTPD;',b'Ljava/net/ServerSocket;',b'Ljavax/net/ssl/SSLServerSocket;']),'TV cannot host a server')
with ZipFile(phone) as apk:
 require('4.4.0'.encode('utf-16-le') in apk.read('AndroidManifest.xml'),'Phone manifest version')
 require('assets/lan340/tv.apk' not in apk.namelist(),'Phone must not bundle TV APK')
 for page in [apk.read('assets/lan340/welcome.html'),Path('AFO-Central/welcome.html').read_bytes(),apk.read('assets/admin.js')]:
  require(b'https://github.com/NareshKr3-hash/All-for-One/releases/latest/download/AFO-TV.apk' in page and b'/install/tv.apk' not in page,'Online TV download')
 for name in ['admin.js','admin.html','explorer.css','host-links.js','experience440.css','music440.js','reader440.js','titles.js','sources440.json']:
  require(apk.read('assets/'+name)==Path('AFO-Central',name).read_bytes(),name)
for path in [phone,tv]:
 with ZipFile(path) as apk:
  require(apk.testzip() is None,'Package integrity')
  require(not any(n.startswith('res/raw/') or n.endswith(('.mp3','.mp4','.m4s','.m3u8','.mpd','.vtt')) for n in apk.namelist()),'Unexpected fixture or raw resource')
  require(not any(n.lower().endswith(('.der','.jks','.pass','.keystore','.pem','.key','.p12','.sqlite','.pfx','.env','pair.txt')) for n in apk.namelist()),'Unexpected local files')
with sqlite3.connect('file:AFO-Central/installers.sqlite?mode=ro',uri=True) as db:
 files={name:hashlib.sha256(data).hexdigest() for name,data in db.execute('select name,payload from packages')}
 require(files=={'phone.apk':sha(phone),**{n:sha(Path('AFO-Central/Clients',n)) for n in ('lg.ipk','samsung.zip')}},'Installer integrity')
# Keep the Windows stop utility independent of local USB test tools.
for name in ('Stop AFO.ps1','Stop AFO.cmd'):
 shutil.copyfile(Path('packaging',name),d/name)
docs=[Path(n) for n in ('README.md','START-HERE.md','SECURITY.md','PRIVACY.md','CHANGELOG.md','NOTICE.txt','MAINTAINERS.md','SETUP.md')]
art=[Path('AFO-Central/helmet.png'),*sorted(Path('docs/setup').glob('*.png'))]
for p in docs:
 text=p.read_text(encoding='utf8')
 for ref in re.findall(r'\]\(([^)]+)\)',text) if p.suffix=='.md' else ():
  require(ref in [x.name for x in docs] or ref in [x.as_posix() for x in art] or ref.startswith(('https://','http://127.0.0.1:8878/')),ref)
 require(not re.search(r"(?i)(?:[a-z]:[\\/](?:users|documents|projects)[\\/]|begin (?:[\w]+ )?private key|192\.168\.\d+\.\d+)",text),'Private details in '+p.name)
files=[d/'AFO-Explorer.exe',phone,tv,*docs,d/'Stop AFO.cmd',d/'Stop AFO.ps1']
(d/'SHA256.txt').write_text(''.join(sha(x)+'  '+x.name+'\n' for x in files)+''.join(sha(x)+'  '+x.as_posix()+'\n' for x in art),encoding='ascii')
target=d/'AFO-Explorer-4.4.0.zip'
with ZipFile(target,'w',ZIP_DEFLATED) as z:
 for x in files+[d/'SHA256.txt']:z.write(x,x.name)
 for x in art:z.write(x,x.as_posix())
with ZipFile(target) as z:
 require(z.testzip() is None,'Release ZIP')
 for line in z.read('SHA256.txt').decode().splitlines():
  digest,name=line.split('  ')
  require(hashlib.sha256(z.read(name)).hexdigest()==digest,name)
(d/(target.name+'.sha256')).write_text(sha(target)+'  '+target.name+'\n',encoding='ascii')
print('PASS signing, client-only TV, installer DB, docs and all ZIP hashes',sha(target))

# GitHub downloads have a separate manifest from the offline ZIP.
out=d/('staged' if args.stage else 'public')
out.mkdir(exist_ok=True)
downloads=[d/'AFO-Explorer.exe',phone,tv,Path('NOTICE.txt')]
for x in downloads:shutil.copyfile(x,out/x.name)
shutil.copyfile(tv,out/'AFO-TV.apk')
downloads.append(out/'AFO-TV.apk')
(out/'SHA256.txt').write_text(''.join(sha(out/x.name)+'  '+x.name+'\n' for x in downloads),encoding='ascii',newline='\n')
