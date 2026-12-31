"""Encrypted local profile snapshots and compressed media blocks."""
import os,sqlite3,tempfile,ctypes
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag

def protect(data,unwrap=False):
    if os.name!='nt':return data
    class Blob(ctypes.Structure):
        _fields_=[('size',ctypes.c_uint32),('ptr',ctypes.c_void_p)]
    buf=ctypes.create_string_buffer(data)
    src=Blob(len(data),ctypes.addressof(buf));dst=Blob()
    api=ctypes.WinDLL('crypt32',use_last_error=True)
    fn=api.CryptUnprotectData if unwrap else api.CryptProtectData
    if not fn(ctypes.byref(src),None,None,None,None,1,ctypes.byref(dst)):raise ctypes.WinError(ctypes.get_last_error())
    try:return ctypes.string_at(dst.ptr,dst.size)
    finally:ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(dst.ptr))

def replace_file(path,data):
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as out:
        temp=Path(out.name)
        out.write(data);out.flush();os.fsync(out.fileno())
    try:os.replace(temp,path)
    finally:temp.unlink(missing_ok=True)

class Vault:
    def __init__(self,folder):
        path=folder/'private.key'
        if not path.exists():
            if (folder/'viewers.sqlite').exists():
                with (folder/'viewers.sqlite').open('rb') as f:
                    if f.read(5)==b'AFO33':raise RuntimeError('Restore private.key before starting Central')
            replace_file(path,protect(AESGCM.generate_key(bit_length=256)))
        self.cipher=AESGCM(protect(path.read_bytes(),True))
    def seal(self,tag,data):
        nonce=os.urandom(12)
        return nonce+self.cipher.encrypt(nonce,data,tag)
    def open(self,tag,payload):
        return self.cipher.decrypt(payload[:12],payload[12:],tag)

class PrivateDB(sqlite3.Connection):
    def save(self):
        raw=self.serialize()
        blob=self.vault.seal(b'profiles',raw)
        if self.vault.open(b'profiles',blob)!=raw:raise ValueError()
        replace_file(self.path,b'AFO33'+blob)
        self.saved=self.total_changes
    def __exit__(self,kind,err,tb):
        result=super().__exit__(kind,err,tb)
        if kind is None and self.total_changes!=self.saved:self.save()
        return result

def open_db(state):
    path=state/'viewers.sqlite'
    vault=Vault(state)
    db=sqlite3.connect(':memory:',check_same_thread=False,factory=PrivateDB)
    db.path=path;db.vault=vault
    if path.exists():
        data=path.read_bytes()
        legacy=data.startswith(b'SQLite format 3')
        if legacy:
            with sqlite3.connect(path) as original:
                original.backup(db)
            original.close()
        elif data.startswith(b'AFO33'):db.deserialize(vault.open(b'profiles',data[5:]))
        else:raise ValueError('Unknown viewer data format')
        if db.execute('pragma integrity_check').fetchone()!=('ok',):raise ValueError('Viewer database integrity check failed')
        if legacy:
            replace_file(state/'viewers-v32.backup',b'AFO33'+vault.seal(b'profiles',db.serialize()))
            db.save()
    db.saved=db.total_changes
    return db

