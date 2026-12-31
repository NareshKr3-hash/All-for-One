"""Public HTTPS welcome page and project-specific installers. No directory serving."""
from pathlib import Path
import hashlib, datetime, ssl, socket, threading, sys, os
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID
ROOT=Path(__file__).resolve().parent
NAMES=('allforone.local','allforone.athome','allforone.home.arpa')
BUILDS={'phone': ('4.4.0', '6f52a4bf16e5f0012f74f9867d64a57a1c7021aa52ff026bb12179a5d34fd24c'), 'tv': ('4.4.0', '49a0522c87a4c47697bffe6db75f413e04bde69f79df0616225c77104a840370')}
def fingerprint(c):return c.fingerprint(hashes.SHA256()).hex()
def host_context(state,server):
    path=state/'dns.pem'
    try:
        cert=x509.load_pem_x509_certificate(path.read_bytes())
        if cert.not_valid_after_utc<datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=7):raise ValueError()
    except (FileNotFoundError,ValueError):
        key=ec.generate_private_key(ec.SECP256R1())
        name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,NAMES[0])])
        now=datetime.datetime.now(datetime.timezone.utc)
        cert=(x509.CertificateBuilder().issuer_name(name).subject_name(name).public_key(key.public_key())
              .serial_number(x509.random_serial_number()).not_valid_before(now-datetime.timedelta(hours=1))
              .not_valid_after(now+datetime.timedelta(days=365))
              .add_extension(x509.SubjectAlternativeName([x509.DNSName(n) for n in NAMES]),False)
              .add_extension(x509.BasicConstraints(ca=False,path_length=None),True).sign(key,hashes.SHA256()))
        tmp=path.with_suffix('.tmp')
        tmp.write_bytes(cert.public_bytes(serialization.Encoding.PEM)+key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
        os.replace(tmp,path)
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version=ssl.TLSVersion.TLSv1_2
    ctx.load_cert_chain(path)
    def select(sock,host,default):
        if host and host.lower() in NAMES:sock.context=ctx
    server.sni_callback=select
    return fingerprint(cert)
LAUNCHERS={'lg.ipk': '8edd6313bfba9cac9ec61e16e5cb78e4f42a0e85061434f01c0f47ac23674fce', 'samsung.zip': '4be7035c9592745f97b1e37516dca535a17fc5283537772fa325f8a623a74222'}
class Portal:
    def __init__(self,state,net):
        self.ip=net.server_address[0]
        self.port=net.server_address[1]
        self.ipfp=fingerprint(x509.load_pem_x509_certificate((state/'tls.pem').read_bytes()))
        self.namefp=host_context(state,net.tls)
        self.public_ca=None
        self.trust=None
        try:
            root=x509.load_der_x509_certificate((state/'browser-ca.crt').read_bytes())
            now=datetime.datetime.now(datetime.timezone.utc)
            if not root.extensions.get_extension_for_class(x509.BasicConstraints).value.ca:raise ValueError()
            expires=root.not_valid_after_utc
            for name in ['tls.pem','dns.pem']:
                leaf=x509.load_pem_x509_certificate((state/name).read_bytes())
                leaf.verify_directly_issued_by(root)
                if leaf.not_valid_before_utc>now:raise ValueError()
                expires=min(expires,leaf.not_valid_after_utc)
            if root.not_valid_before_utc>now or expires<=now:raise ValueError()
            self.public_ca=root.public_bytes(serialization.Encoding.DER)
            self.trust=dict(hash=fingerprint(root),expires=str(expires.date()))
        except Exception:
            # A rotated leaf or a different Wi-Fi address makes the old download stale.
            self.public_ca=None
        self.zeroconf=None;self.discovery='Starting'
        self.packaged=(ROOT/'installers.sqlite').is_file()
        self.files={k:k+'.apk' for k in BUILDS} if self.packaged else {}
    def package(self,h,name):
        import sqlite3
        expect=LAUNCHERS.get(name) or BUILDS[name.split('.')[0]][1]
        with sqlite3.connect((ROOT/'installers.sqlite').as_uri()+'?mode=ro&immutable=1',uri=True) as db:
            row=db.execute('select payload from packages where name=?',(name,)).fetchone()
        db.close()
        if not row or hashlib.sha256(row[0]).hexdigest()!=expect:return h.reply(503)
        mime='application/vnd.android.package-archive' if name.endswith('.apk') else 'application/octet-stream'
        h.headers_for(200,len(row[0]),mime)
        h.send_header('Content-Disposition','attachment; filename="AFO-'+name+'"')
        h.end_headers()
        if h.command!='HEAD':h.wfile.write(row[0])
    def announce(self):
        if self.ip.startswith('127.'):return
        try:
            sys.path.insert(0,str(ROOT/'vendor330'))
            from zeroconf import Zeroconf, ServiceInfo, IPVersion
            z=Zeroconf(interfaces=[self.ip],ip_version=IPVersion.V4Only)
            info=ServiceInfo('_https._tcp.local.','All for One._https._tcp.local.',addresses=[socket.inet_aton(self.ip)],port=8843,server=NAMES[0]+'.',properties={'path':'/'})
            z.register_service(info,allow_name_change=False)
            self.zeroconf=z;self.discovery='Advertising'
        except Exception as e:
            self.discovery='Unavailable · use the IP address'
            print('Local discovery unavailable',type(e).__name__,flush=True)
    def status(self):
        local=self.ip.startswith('127.')
        suffix=':'+str(self.port)+'/'
        return dict(ip='https://'+self.ip+suffix,name='' if local else 'https://'+NAMES[0]+suffix,discovery='This PC only' if local else self.discovery,ipfp=self.ipfp,namefp=self.namefp,clients={k:BUILDS[k][1] for k in self.files})
    def serve(self,h):
        if h.path=='/install/titles.js':return h.reply(200,(ROOT/'titles.js').read_bytes(),'text/javascript; charset=utf-8')
        if h.path=='/install/discover.js':return h.reply(200,(ROOT/'discover.js').read_bytes(),'text/javascript; charset=utf-8')
        if self.packaged and h.path in ['/install/'+n for n in [*LAUNCHERS,*self.files.values()]]:return self.package(h,h.path[9:])
        if h.path=='/install/themes.js':
            return h.reply(200,(ROOT/'themes.js').read_bytes(),'text/javascript; charset=utf-8')
        if h.path in ('/','/install'):
            html=(ROOT/'welcome.html').read_text(encoding='utf8')
            if not self.packaged:
                html=html.replace('<a href="#tv-os">','<a hidden href="#tv-os">')
            for n in ['phone','tv','lg','samsung']:
                html=html.replace('@@'+n+'@@','' if self.packaged else 'hidden')
            html=html.replace('@@fallback@@','hidden' if self.packaged else '')
            return h.reply(200,html.encode(),'text/html; charset=utf-8')
        return h.reply(404)
