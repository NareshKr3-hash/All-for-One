"""AFO Central 4.4.0. Paired library and provider server."""
import argparse, base64, datetime, hashlib, ipaddress, json, os, re, secrets, socket, ssl, threading, time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from online import ALBUMS,Engine
from functools import lru_cache
@lru_cache(maxsize=4000)
def music_tags(path,size,mtime):
    try:
        from tinytag import TinyTag
        tag=TinyTag.get(path,duration=False,image=False)
        tags={k:str(getattr(tag,k) or '')[:150] for k in ('title','artist','album','genre')}
        tags['language']=str((tag.other.get('language') or [''])[0])[:50]
        return {k:v for k,v in tags.items() if v}
    except Exception:
        return {}
from television import Television
from profiles import Profiles
from portal import Portal,NAMES
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
ROOT=Path(__file__).resolve().parent
from control import Control
STATE=Path(os.environ.get('AFO_EXPLORER_STATE',Path(os.environ.get('LOCALAPPDATA',Path.home()))/'AFO-Explorer'))
STATE.mkdir(mode=0o700,exist_ok=True)
TYPES={'mp4':'video/mp4','webm':'video/webm','m4v':'video/mp4','mp3':'audio/mpeg','m4a':'audio/mp4','ogg':'audio/ogg','wav':'audio/wav','flac':'audio/flac','jpg':'image/jpeg','jpeg':'image/jpeg','webp':'image/webp','png':'image/png'}
COVERS=set(["tt9335498","tt0109830","tt0903747","tt0388629","tt0816692","tt1475582","tt1375666","tt0409591","tt4574334","tt0133093","tt0468569","tt5753856","tt2560140","tt2543164","tt3032476","tt0877057","tt0482571","tt11280740","tt0213338","tt0245429","tt3581920","tt12343534","tt0107290","tt7366338","tt1355642","tt6751668","tt0386676","tt13706018","tt1160419","tt0111161"])
MANGA_COVERS={
    'a2c1d849-af05-4bbc-b2a7-866ebb10331f':'da0341d8-5526-452c-8bd3-dc8e3cd89f99.jpg',
    '319df2e2-e6a6-4e3a-a31c-68539c140a84':'a845455f-52d0-4cc4-92a8-bd5bad7d69b9.jpg',
    'b3b6fa42-08df-4663-b827-caaa49c7ccbf':'726c4431-7d40-4b2d-b143-b6370bb7b475.jpg',
    'a787b10a-02d0-46c0-8236-0d01d69ad4a3':'a2b399c6-a938-4971-89f3-870b30038e5a.jpg',
    '58be6aa6-06cb-4ca5-bd20-f1392ce451fb':'ff8d4f70-1797-4036-8241-c63b2237254e.jpg',
    'dd8a907a-3850-4f95-ba03-ba201a8399e3':'9cf869ab-0233-4ac5-a09e-1f6b72fa83b4.jpg',
    '0ca1627e-95dd-4118-892a-f144adf02256':'7668b418-f363-4d92-9c9e-aa94ed0b7de9.jpg',
    '8bd288e6-7c5a-403a-b5b6-a845a70ca376':'f9238f4d-d7b5-45ab-892f-8b5d4fe5270d.jpg',
    '738c875c-1a67-4365-862f-50ade14f8133':'6043dee7-60c9-4138-ae6a-c44672535fe7.jpg',
    '895d0c24-9903-43bf-b18c-768d694a09e0':'9acf5835-3c9d-49b7-b0e3-c60499e9f78d.jpg',
    '84d60997-65fc-49e1-b1a4-3fcf0390c6cb':'c4842151-6a57-4c77-85af-096698707f79.jpg',
    'f4cc7c21-8753-448c-9542-cecb6bb0634c':'cba61a1c-87e8-4863-8a01-8ee5a08e463f.jpg',
}
KINDS={'Movies':'Movie','TV':'Series','Anime':'Anime','Manga':'Manga','Music':'Music'}
def private(s):
    ip=ipaddress.IPv4Address(s)
    if not any(ip in ipaddress.ip_network(n) for n in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16','127.0.0.1/32')):
        raise ValueError('Choose a private IPv4 interface')
    return str(ip)
def identity(ip,rotate=False):
    pem=STATE/'tls.pem'
    if not pem.exists() or rotate or not (STATE/'address').exists() or (STATE/'address').read_text()!=ip:
        key=ec.generate_private_key(ec.SECP256R1())
        name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'AFO Central')])
        now=datetime.datetime.now(datetime.timezone.utc)
        cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
              .serial_number(x509.random_serial_number()).not_valid_before(now-datetime.timedelta(hours=1))
              .not_valid_after(now+datetime.timedelta(days=730)).add_extension(x509.SubjectAlternativeName(
              [x509.IPAddress(ipaddress.ip_address(a)) for a in set([ip,'127.0.0.1'])]),critical=False)
              .add_extension(x509.BasicConstraints(ca=False,path_length=None),critical=True)
              .sign(key,hashes.SHA256()))
        pem.write_bytes(cert.public_bytes(serialization.Encoding.PEM)+key.private_bytes(serialization.Encoding.PEM,
                        serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
        (STATE/'address').write_text(ip)
    cert=x509.load_pem_x509_certificate(pem.read_bytes())
    if rotate or not (STATE/'token').exists():(STATE/'token').write_text(secrets.token_hex(32))
    token=(STATE/'token').read_text().strip()
    assert re.fullmatch('[0-9a-f]{64}',token)
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version=ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(pem)
    der=base64.b64encode(cert.public_bytes(serialization.Encoding.DER)).decode()
    (STATE/'pair.txt').write_text('AFO28|'+ip+'|'+der+'|'+token)
    return context,token
def natural(path):
    return [int(x) if x.isdigit() else x.casefold() for x in re.split(r'([0-9]+)',str(path))]
class Library:
    def __init__(self,folder):
        self.folder=folder.resolve()
        self.lock=threading.Lock()
        self.files={};self.rows=[];self.updated=-100
        for key in KINDS:(self.folder/key).mkdir(parents=True,exist_ok=True)
        self.refresh()
    def refresh(self):
        with self.lock:
            if time.monotonic()-self.updated<3:return
            rows=[];files={};books={}
            roots=[(self.folder,False)]
            for root,sample in roots:
                for folder,kind in KINDS.items():
                    base=root/folder
                    if not base.is_dir() or base.is_symlink() or base.resolve().parent!=root:continue
                    for file in sorted(base.rglob('*'),key=natural):
                        if len(files)>=40000:break
                        mime=TYPES.get(file.suffix[1:].lower())
                        if not mime or not file.is_file() or file.is_symlink() or not file.resolve().is_relative_to(base):continue
                        if any(p.startswith('.') for p in file.relative_to(base).parts):continue
                        family=mime.split('/')[0]
                        if family!=('image' if kind=='Manga' else 'audio' if kind=='Music' else 'video'):continue
                        try:st=file.stat()
                        except OSError:continue
                        if not st.st_size:continue
                        rel=file.relative_to(base)
                        ident=hashlib.sha256(f'{sample}/{kind}/{rel}/{st.st_size}/{st.st_mtime_ns}'.encode()).hexdigest()[:32]
                        src='/central/'+ident
                        files[ident]=(file,mime,base,st.st_size,st.st_mtime_ns)
                        title=' / '.join(rel.with_suffix('').parts)[:180]
                        row=dict(title=title,kind=kind,type=family,src=src,sample=sample)
                        if kind=='Music':
                            row.update(music_tags(str(file),st.st_size,st.st_mtime_ns))
                        if kind=='Manga':
                            if file.parent not in books:
                                row.update(title=' / '.join(rel.parent.parts)[:180] or 'Loose pages',pics=[])
                                books[file.parent]=row;rows.append(row)
                            books[file.parent]['pics'].append({'src':src})
                        else:rows.append(row)
            self.files=files;self.rows=rows;self.updated=time.monotonic()
    def index(self):
        self.refresh()
        return {'name':socket.gethostname()[:64],'version':'4.4.0','rows':self.rows}
class Server(ThreadingHTTPServer):
    daemon_threads=True
    allow_reuse_address=False
    # Each server gets a separate bounded worker pool. Keep the host console responsive
    # while paired clients hold long polls and simultaneous media requests.
    request_queue_size=64
    def __init__(self,*a,**kw):
        self.pool_lock=threading.Lock()
        self.workers=0
        super().__init__(*a,**kw)
    def release_slot(self):
        with self.pool_lock:self.workers-=1
    def process_request(self,req,addr):
        limit=max(24,2*self.control.cfg['streams']+8) if self.tls else 24
        with self.pool_lock:
            if self.workers>=limit:self.shutdown_request(req);return
            self.workers+=1
        try:super().process_request(req,addr)
        except Exception:self.release_slot();raise
    def process_request_thread(self,req,addr):
        try:super().process_request_thread(req,addr)
        finally:self.release_slot()
    def handle_error(self,request,client_address):pass
# Single speculative job per host. Normal playback never waits on this lock.
# Only already authorised opaque media handles and built-in title IDs reach it.
import subprocess
_smart_lock=threading.Lock()
_cost_checked=-60
_cost_ok=False
def wifi440():
    global _cost_checked,_cost_ok
    now=time.monotonic()
    if now-_cost_checked<20:return _cost_ok
    _cost_checked=now
    _cost_ok=False
    if os.name!='nt':return False
    script="""$ErrorActionPreference='Stop'
$p=[Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]::GetInternetConnectionProfile()
$c=$p.GetConnectionCost()
if($p.IsWlanConnectionProfile -and $c.NetworkCostType -eq 'Unrestricted' -and !$c.Roaming -and !$c.OverDataLimit -and !$c.ApproachingDataLimit -and !$c.BackgroundDataUsageRestricted){exit 0}
exit 1"""
    try:
        exe=os.path.join(os.environ['SystemRoot'],'System32','WindowsPowerShell','v1.0','powershell.exe')
        _cost_ok=subprocess.run([exe,'-NoProfile','-NonInteractive','-Command',script],
            creationflags=subprocess.CREATE_NO_WINDOW,timeout=4,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0
    except (OSError,subprocess.SubprocessError,KeyError):pass
    return _cost_ok

def movie_prefix440(data,size):
    # ISO BMFF movie duration for fast-start MP4, versions 0 and 1.
    # Unknown layouts only prime the initial block. The player handles the rest.
    i=data.find(b'mvhd')
    if i<4 or i+36>len(data) or data[i+4] not in (0,1):return 262144
    wide=data[i+4]==1
    j=i+(24 if wide else 16)
    scale=int.from_bytes(data[j:j+4],'big')
    duration=int.from_bytes(data[j+4:j+(12 if wide else 8)],'big')
    if not scale or not duration:return 262144
    return min(size,4*1024*1024,max(262144,6*scale*size//duration))

def smart440(h,d):
    engine=h.server.online
    ctl=h.server.control
    session=getattr(h,'tv_session',None)
    account=h.cache_account()
    term=d.get('term','')
    skip={'prepared':False}
    if not isinstance(term,str) or not _smart_lock.acquire(False):return skip
    epoch=engine.epoch
    def idle():
        if epoch!=engine.epoch or ctl.stopping or ctl.performance.economy or ctl.performance.level() or ctl.scanner_busy():return False
        if session and (not session.get('paired') or session.get('end',0)<=time.monotonic() or h.cache_account()!=account):return False
        return True
    try:
        if not idle() or not wifi440() or not idle():return skip
        if term=='network':return {'eligible':True}
        if term in COVERS:
            result=engine.query(dict(action='auto',provider='tmdb',term=term,kind='Movie'))
            return {'prepared':bool(result.get('tmdb'))}
        if not re.fullmatch('/central/[0-9a-f]{32}',term):return skip
        disk=engine.disk
        capacity=min(4*1024*1024,disk.limit*1024*1024,disk.shares.get(account,4*1024*1024))
        if capacity<262144:return skip
        ident=term[9:]
        item=h.server.library.files.get(ident)
        if item:
            f,mime,base,size,modified=item
            if not mime.startswith('video/') or f.is_symlink() or not f.resolve().is_relative_to(base) or base.resolve()!=base:return skip
            # Read and discard. Windows retains these pages in its filesystem cache.
            with f.open('rb') as stream:
                st=os.fstat(stream.fileno())
                if (st.st_size,st.st_mtime_ns)!=(size,modified):return skip
                head=stream.read(262144)
                goal=min(capacity,movie_prefix440(head,size))
                while stream.tell()<goal and idle():
                    if not stream.read(min(262144,goal-stream.tell())):break
                return {'prepared':True,'bytes':stream.tell()}
        if session and term not in session.get('online',{}):return skip
        with engine.lock:entry=engine.files.get(ident)
        if not entry or entry[2]!='video' or entry[3]<=time.monotonic() or not engine.active[entry[0]]:return skip
        g,url,family,_=entry
        disk.account.profile=account
        head,size,_,stamp=engine.part(g,url,family,0,speculative=True)
        total=len(head)
        goal=min(capacity,movie_prefix440(head,size))
        deadline=time.monotonic()+6
        for n in range(1,16):
            if total>=goal or (n+1)*262144>capacity or time.monotonic()>deadline or not idle():break
            data,current,_,revision=engine.part(g,url,family,n,speculative=True)
            if current!=size or revision!=stamp:return skip
            total+=len(data)
        return {'prepared':True,'bytes':total}
    except Exception:return skip
    finally:
        engine.disk.account.profile='guest'
        _smart_lock.release()


class Handler(BaseHTTPRequestHandler):
    def warm_movie(self,d):return self.reply(200,json.dumps(smart440(self,d)).encode())
    disable_nagle_algorithm=True
    protocol_version='HTTP/1.1'
    server_version='AFO'
    sys_version=''
    def setup(self):
        self.request.settimeout(10)
        if self.server.tls:self.request=self.server.tls.wrap_socket(self.request,server_side=True)
        super().setup()
    def log_message(self,*args):pass
    def headers_for(self,status,size,mime):
        self.send_response(status)
        if self.close_connection:self.send_header('Connection','close')
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(size))
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','private, no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Permissions-Policy','camera=(), microphone=(), geolocation=()')
        music_page = self.path in ('/tv','/tv/') if self.server.tls else self.path == '/'
        music_frame = ' https://freefy.app https://listenfree.in' if music_page else ''
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; media-src 'self' blob:; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-src https://cinesrc.st https://player.moonflix.website https://vidora.ac https://vidout.pages.dev https://nxsha.space https://www.youtube-nocookie.com/embed/"+music_frame+"; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    def reply(self,status,data=b'',mime='application/json'):
        self.headers_for(status,len(data),mime);self.end_headers()
        if self.command!='HEAD':self.wfile.write(data)
    def do_HEAD(self):self.do_GET()
    def checked_host(self):
        received=self.headers.get('Host','').lower()
        valid={'%s:%s'%self.server.server_address}
        if self.server.tls:valid.update(n+':8843' for n in NAMES)
        return received if received in valid else ''
    def do_POST(self):
        self.close_connection=True
        host=self.checked_host()
        if not host or self.headers.get('Content-Type')!='application/json':return self.reply(403)
        if self.path=='/viewer' and not self.server.tls:
            if self.headers.get('Origin')!='http://'+host:return self.reply(403)
            try:
                n=int(self.headers.get('Content-Length',0))
                if not 0<n<=4096:return self.reply(413)
                d=json.loads(self.rfile.read(n))
                if d.get('term')=='create' and not self.server.control.owner:return self.reply(403)
                result=self.server.profiles.call('desktop',d)
                if d.get('term')=='create' and 'session' in result:self.server.control.rebalance()
                body=json.dumps(result).encode()
                self.headers_for(200,len(body),'application/json')
                if 'session' in result or d.get('term')=='exit':
                    self.send_header('Set-Cookie','afoViewer='+result.get('session','')+'; Path=/; HttpOnly; SameSite=Strict')
                self.end_headers();self.wfile.write(body);return
            except Exception:return self.reply(400)
        if self.path=='/control':
            if self.headers.get('Sec-Fetch-Site','same-origin')!='same-origin':return self.reply(403)
            if self.headers.get('Origin')!=('https://' if self.server.tls else 'http://')+host:return self.reply(403)
            try:
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=32768:return self.reply(413)
                return self.server.control.handle(self,json.loads(self.rfile.read(n)))
            except Exception:return self.reply(400)
        if self.server.tls:
            if not self.server.control.owner:return self.reply(403)
            if self.path in ('/tv/new','/tv/sync','/tv/connect','/tv/search','/tv/viewer'):
                if self.headers.get('Origin')!='https://'+host:return self.reply(403)
                try:
                    n=int(self.headers.get('Content-Length','0'))
                    if not 0<n<=4096:return self.reply(413)
                    data=json.loads(self.rfile.read(n))
                    self.close_connection=self.headers.get('Connection','').lower()=='close'
                    if self.path=='/tv/viewer':return self.server.tv.viewer(self,data)
                    if self.path=='/tv/search':return self.server.tv.search(self,data)
                    if self.path=='/tv/connect':return self.server.tv.connect(self,data)
                    return self.server.tv.create(self) if self.path=='/tv/new' else self.server.tv.poll(self,data)
                except Exception:return self.reply(400)
            owner=self.owner()
            if self.path not in ('/join-tv','/join-phone') and (self.path!='/online' or not owner):return self.reply(401)
        elif self.headers.get('Origin')!='http://'+host or self.path not in ('/settings','/online','/devices'):return self.reply(403)
        if not self.server.tls and self.path in ('/settings','/devices') and not self.server.control.valid(self):return self.reply(403)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=32768:return self.reply(413)
            d=json.loads(self.rfile.read(size))
            if self.path in ('/join-tv','/join-phone') and self.server.tls:
                d['name']=('Phone · ' if self.path=='/join-phone' else 'TV · ')+str(d.get('name','Android'))[:36]
                with self.server.control.lock:
                    mode=self.server.control.cfg['mode']
                    result=self.server.profiles.join(d,mode)
                    if mode!='Trusted devices':
                        self.server.control.temp[hashlib.sha256(result['token'].encode()).hexdigest()]=time.time()+14400
            elif self.path=='/devices' and not self.server.tls:
                if d.get('cmd')=='revoke':
                    with self.server.control.lock:self.server.control.revoke(d['id'])
                    result=self.server.profiles.admin({})
                else:result=self.server.profiles.admin(d)
            elif d.get('action')=='viewer' and self.server.tls:
                self.close_connection=self.headers.get('Connection','').lower()=='close'
                result=self.server.profiles.call(owner,d)
                if d.get('term')=='create' and 'session' in result:self.server.control.rebalance()
            elif self.path=='/settings':result=self.server.online.update(d)
            elif d.get('action')=='tv' and self.server.tls:
                self.close_connection=self.headers.get('Connection','').lower()=='close'
                if owner!='phone' and not self.server.profiles.is_phone(owner):return self.reply(403)
                result=self.server.tv.remote(d)
            elif d.get('action')=='smart440' and not self.server.tls:return self.warm_movie(d)
            else:result=self.server.online.query(d)
            return self.reply(200,json.dumps(result,ensure_ascii=False).encode())
        except Exception:return self.reply(502,b'{"error":"Provider unavailable"}')
    def owner(self):
        auth=self.headers.get('Authorization','')
        key=self.server.profiles.device(auth)
        ctl=self.server.control
        if key and ctl.temp.get(key,float('inf'))>time.time():
            ctl.touch(key)
            return key
    def do_GET(self):
        self.tv_session=None
        if hasattr(self,"device_key"):del self.device_key
        if not self.checked_host():return self.reply(403)
        if self.path=='/favicon.ico':
            icon=ROOT/'shell'/'All-for-One.ico'
            if icon.is_file():return self.reply(200,icon.read_bytes(),'image/x-icon')
            return self.reply(200,(ROOT/'helmet.png').read_bytes(),'image/png')
        if self.path in ('/worker.min.js','/tesseract-core-lstm.wasm.js','/eng.traineddata.gz','/tesseract.min.js'):
            directory=ROOT if (ROOT/'worker.min.js').exists() else ROOT.parent/'android'/'assets'
            asset=directory/self.path[1:]
            if not asset.is_file():return self.reply(404)
            return self.reply(200,asset.read_bytes(),'text/javascript' if self.path.endswith('.js') else 'application/octet-stream')
        if self.path in ('/reader440.js','/music440.js','/experience440.css','/admin','/admin.js','/host-links.js','/explorer.css','/art.png','/helmet.png','/explorer.js'):
            f='admin.html' if self.path=='/admin' else self.path[1:]
            return self.reply(200,(ROOT/f).read_bytes(),{'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png'}[Path(f).suffix])
        if self.server.tls:
            if self.path=='/' or self.path=='/install' or self.path.startswith('/install/'):return self.server.portal.serve(self)
            if self.path=='/tv' or self.path.startswith('/tv/'):return self.server.tv.get(self)
            if not self.owner():
                return self.reply(401)
        else:
            if self.headers.get('Sec-Fetch-Site','none') not in ('none','same-origin'):return self.reply(403)
            if self.path.startswith('/covers/'):return self.cover(self.path)
            if self.path in ('/themes.js','/discover.js','/titles.js'):
                return self.reply(200,(ROOT/self.path[1:]).read_bytes(),'text/javascript; charset=utf-8')
            if self.path=='/browser-ca.crt':
                if not self.server.control.valid(self):return self.reply(403)
                data=self.server.portal.public_ca
                if not data:return self.reply(404)
                self.headers_for(200,len(data),'application/pkix-cert')
                self.send_header('Content-Disposition','attachment; filename="AFO-browser-ca.crt"')
                self.end_headers()
                if self.command!='HEAD':self.wfile.write(data)
                return
            if self.path=='/connection':return self.reply(200,json.dumps(self.server.portal.status()).encode())
            if self.path=='/tv-address':return self.reply(200,json.dumps({'url':self.server.tv_url}).encode())
            if self.path=='/settings' and not self.server.control.valid(self):return self.reply(403)
            if self.path=='/settings':return self.reply(200,json.dumps(self.server.online.status()).encode())
            if self.path in ('/','/client.js'):
                page=self.path=='/'
                return self.reply(200,(ROOT/('index.html' if page else 'client.js')).read_bytes(),'text/html; charset=utf-8' if page else 'text/javascript')
        if self.path=='/catalog':
            return self.reply(200,json.dumps(self.server.library.index(),ensure_ascii=False).encode())
        return self.media()
    def connected(self):
        if hasattr(self,'device_key'):
            record=self.server.control.active.get(self.device_key)
            if not record:return False
            record['stamp']=time.time()
        session=getattr(self,'tv_session',None)
        return session is None or session['end']>time.monotonic() and time.monotonic()-session['last']<120
    def video_window(self):
        # Only long video responses need more space in flight. The kernel
        # can pick a larger size, and failures leave the OS default intact.
        if getattr(self,'video_tuned',False):return
        self.video_tuned=True
        try:
            current=self.connection.getsockopt(socket.SOL_SOCKET,socket.SO_SNDBUF)
            if current<512*1024:self.connection.setsockopt(socket.SOL_SOCKET,socket.SO_SNDBUF,512*1024)
        except OSError:pass

    def cache_account(self):
        session=getattr(self,'tv_session',None) or {}
        if session:return session.get('viewer') or session.get('device') or 'guest'
        if not self.server.tls:
            from http.cookies import SimpleCookie
            cookie=SimpleCookie(self.headers.get('Cookie','')).get('afoViewer')
            if cookie:
                p=self.server.profiles
                with p.lock:
                    s=p.sessions.get(cookie.value)
                    if s and s[0]=='desktop' and s[2]>time.monotonic():return s[1]
            return 'desktop'
        return getattr(self,'device_key',None) or self.owner() or 'guest'
    def delivery_key(self):
        session=getattr(self,'tv_session',None) or {}
        if session:return session.get('viewer') or '',session.get('device') or ''
        if self.server.tls:return '',getattr(self,'device_key',None) or ''
        account=self.cache_account()
        return ('' if account=='desktop' else account),'desktop'
    def cover(self,path):
        match=re.fullmatch(r'/covers/(poster|backdrop|manga|album)/([a-zA-Z0-9_-]{1,100})(?:[?]v=[0-9]{1,8})?',path)
        if not match:return self.reply(404)
        kind,ident=match.groups()
        engine=self.server.online
        if kind=='manga' and ident in MANGA_COVERS:
            group='dex'
            url=f'https://uploads.mangadex.org/covers/{ident}/{MANGA_COVERS[ident]}.256.jpg'
        elif kind=='album' and ident in ALBUMS:
            group='archive'
            url=f'https://archive.org/services/img/{ident}'
        elif kind in ('poster','backdrop') and ident in COVERS:
            group='art'
            part='poster/small' if kind=='poster' else 'background/medium'
            url=f'https://images.metahub.space/{part}/{ident}/img'
        else:return self.reply(404)
        if not engine.active[group]:return self.reply(404)
        player=self.delivery_key()
        engine.disk.account.profile=self.cache_account()
        try:
            data,_,mime,_=engine.part(group,url,'image',0)
        except Exception:return self.reply(404)
        finally:engine.disk.account.profile='guest'
        self.headers_for(200,len(data),mime)
        self.end_headers()
        if self.command!='HEAD':
            self.wfile.write(data)
            engine.traffic.count(sent=len(data),player=player)
    def media(self):
        self.player=None
        if not re.fullmatch('/central/[a-f0-9]{32}',self.path):return self.reply(404)
        # Search posters count as delivered bytes, like /covers/, but viewing
        # a poster must not reserve a stream or stall the next preload.
        ident=self.path[9:]
        item=self.server.library.files.get(ident)
        with self.server.online.lock:
            handle=self.server.online.files.get(ident)
        artwork=not item and handle and handle[0]=='art' and handle[2]=='image'
        if not artwork and not self.server.control.admit(self):
            if getattr(self,'cooling',False):
                body=b'{"error":"Host is cooling down. Try again shortly."}'
                self.headers_for(503,len(body),'application/json')
                self.send_header('Retry-After','30');self.end_headers();self.wfile.write(body)
                return
            return self.reply(429)
        if not item:
            self.player=self.delivery_key()
            self.server.online.disk.account.profile=self.cache_account()
            try:return self.server.online.serve(self,self.path[9:])
            finally:self.server.online.disk.account.profile='guest' 
        f,mime,base,size,modified=item
        if f.is_symlink() or not f.resolve().is_relative_to(base) or base.resolve()!=base:return self.reply(404)
        try:stream=f.open('rb',buffering=0)
        except OSError:return self.reply(404)
        self.player=self.delivery_key()
        with stream:
            st=os.fstat(stream.fileno())
            if (st.st_size,st.st_mtime_ns)!=(size,modified):return self.reply(409)
            a,b=0,size-1
            bounds=self.headers.get('Range')
            if bounds is not None:
                match=re.fullmatch(r'bytes=(\d{0,18})-(\d{0,18})',bounds)
                if match and any(match.groups()):
                    x,y=match.groups()
                    a=int(x) if x else max(0,size-int(y))
                    if x and y:b=min(b,int(y))
                else:a=size
                if a>b:
                    self.headers_for(416,0,mime);self.send_header('Content-Range',f'bytes */{size}');self.end_headers();return
            video=mime.startswith('video/')
            if video and self.command!='HEAD' and b-a+1>=262144:self.video_window()
            self.headers_for(206 if bounds else 200,b-a+1,mime)
            # The path incorporates length and mtime. Bind retries to the file identity too.
            if video:
                rev=hashlib.sha256(f'{self.path}/{st.st_dev}/{st.st_ino}/{size}/{modified}'.encode()).hexdigest()
                self.send_header('X-AFO-Revision',rev)
            self.send_header('Accept-Ranges','bytes')
            if bounds:self.send_header('Content-Range',f'bytes {a}-{b}/{size}')
            self.end_headers()
            if self.command=='HEAD':return
            stream.seek(a)
            # Bound memory per reader and keep checking access on every write.
            if video and b-a+1>=65536:
                if not hasattr(self,'video_buffer'):self.video_buffer=bytearray(256*1024)
                buf=memoryview(self.video_buffer)
            else:buf=memoryview(bytearray(min(256*1024,b-a+1)))
            while a<=b:
                if not self.connected():self.close_connection=True;break
                n=stream.readinto(buf[:b-a+1])
                if not n:self.close_connection=True;break
                self.wfile.write(buf[:n]);self.server.online.traffic.count(sent=n,player=self.player);a+=n
def main(on_start=None,on_stop=None):
    parser=argparse.ArgumentParser()
    parser.add_argument('--bind',type=private)
    parser.add_argument('--library',type=Path,default=STATE/'Library')
    parser.add_argument('--rotate',action='store_true')
    args=parser.parse_args()
    if not args.bind and (STATE/'address').exists():args.bind=private((STATE/'address').read_text())
    if not args.bind:parser.error('Supply --bind followed by the private LAN address')
    lib=Library(args.library)
    preview=os.environ.get('AFO_LOOPBACK_PREVIEW')=='1' and args.bind=='127.0.0.1'
    net=Server((args.bind,18943 if preview else 8843),Handler)
    local=Server(('127.0.0.1',18978 if preview else 8878),Handler)
    net.tls,net.token=identity(args.bind,args.rotate)
    local.tls=None
    local.portal=net.portal=Portal(STATE,net)
    threading.Thread(target=net.portal.announce,daemon=True).start()
    net.library=local.library=lib
    net.online=local.online=Engine(STATE,STATE/"Cache")
    local.tv_url="https://"+args.bind+":8843/tv"
    net.profiles=local.profiles=Profiles(STATE,args.rotate)
    local.tv=net.tv=Television(lib,net.online)
    local.control=net.control=Control(STATE,net,local)
    net.tv.control=net.control
    net.tv.p=net.profiles
    net.restart=False
    threading.Thread(target=net.online.discovery.watch,daemon=True).start()
    threading.Thread(target=local.serve_forever,daemon=True).start()
    print('AFO Central 4.4.0   http://127.0.0.1:8878   paired Android clients on '+args.bind+':8843',flush=True)
    print('Connect devices: '+net.portal.status()['ip']+'   '+net.portal.status()['name'],flush=True)
    print('Pairing file (keep private):',STATE/'pair.txt',flush=True)
    if os.environ.get('AFO_SHOW')=='yes':
        import webbrowser
        webbrowser.open('http://127.0.0.1:8878/admin')
    try:
        if on_start:on_start()
        net.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        net.online.discovery.stop.set()
        if on_stop:on_stop()
        if net.portal.zeroconf:net.portal.zeroconf.close()
        local.shutdown();local.server_close();net.server_close();net.online.traffic.flush()
    if net.restart:
        os.environ['PYINSTALLER_RESET_ENVIRONMENT']='1'
        import sys,subprocess
        if preview and getattr(sys,'frozen',False):subprocess.Popen([sys.executable,'--preview']);return
        subprocess.Popen([sys.executable]+(sys.argv[1:] if getattr(sys,'frozen',False) else sys.argv))
if __name__=='__main__':main()
