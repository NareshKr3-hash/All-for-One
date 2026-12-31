import os,sys,socket,webbrowser,subprocess,threading,traceback,time,http.client
from pathlib import Path
import tkinter as tk
from tkinter import messagebox
preview='--preview' in sys.argv
if preview:
    os.environ['AFO_EXPLORER_STATE']=str(Path(os.environ['LOCALAPPDATA'])/'AFO-Explorer-Preview')
    os.environ['AFO_LOOPBACK_PREVIEW']='1'
import central
P=18978 if preview else 8878
dashboard='http://127.0.0.1:'+str(P)
if sys.stdout is None:sys.stdout=open(os.devnull,'w')
if sys.stderr is None:sys.stderr=sys.stdout
root=Path(__file__).resolve().parent
def app(url):
    for env in ['PROGRAMFILES(X86)','PROGRAMFILES','LOCALAPPDATA']:
        exe=Path(os.environ.get(env,'.'))/'Microsoft/Edge/Application/msedge.exe'
        if exe.is_file():
            try:subprocess.Popen([str(exe),'--app='+url]);return
            except OSError:continue
    webbrowser.open(url)
def local_page(path):
    # Read a small, unauthenticated local UI marker. No redirects, proxies or library scan.
    c=http.client.HTTPConnection('127.0.0.1',P,timeout=3.5)
    try:
        c.request('GET',path,headers={'Connection':'close'})
        with c.getresponse() as r:
            if r.status==200 and r.headers.get_content_type()=='text/html':
                return r.read(1024).decode('utf-8','replace')
            return ''
    finally:
        c.close()

def running_host():
    try:
        admin=local_page('/admin')
        if '<title>All for One · Admin</title>' in admin and 'src="/admin.js"' in admin:
            return 'explorer'
        if '<title>All for One · Central</title>' in local_page('/'):
            return 'legacy'
    except ConnectionRefusedError:
        return 'offline'
    except (OSError,http.client.HTTPException):
        pass
    return 'busy'

def restore_window(admin):
    if os.name!='nt' or preview:return False
    import ctypes
    from ctypes import wintypes
    win=ctypes.WinDLL('user32')
    find=win.FindWindowW
    find.argtypes=[wintypes.LPCWSTR,wintypes.LPCWSTR]
    find.restype=wintypes.HWND
    hwnd=find('Chrome_WidgetWin_1','All for One · '+('Admin' if admin else 'Central'))
    if not hwnd:return False
    handle=wintypes.HWND(hwnd)
    if not win.IsWindowVisible(handle):return False
    if win.IsIconic(handle):win.ShowWindowAsync(handle,9)
    win.SetForegroundWindow(handle)
    return True

def tray_signal(command):
    # Auto-reset events carry only three fixed actions within this Windows session.
    if os.name!='nt' or preview:return False
    import ctypes
    from ctypes import wintypes as w
    k=ctypes.WinDLL('kernel32',use_last_error=True)
    k.OpenEventW.argtypes=[w.DWORD,w.BOOL,w.LPCWSTR]
    k.OpenEventW.restype=w.HANDLE
    k.SetEvent.argtypes=k.CloseHandle.argtypes=[w.HANDLE]
    handle=k.OpenEventW(2,False,'Local\\AllForOne.8878.'+str(command))
    if not handle:return False
    try:return bool(k.SetEvent(handle))
    finally:k.CloseHandle(handle)

def shell_path():
    if getattr(sys,'frozen',False):return root/'shell'/'AFO-Tray.exe'
    return root.parent/'build'/'afo-shell'/'app'/'AFO-Tray.exe'

class Tray:
    def __init__(self,mode):
        self.mode=mode
        self.child=None
    def start(self):
        exe=shell_path()
        if os.name=='nt' and not preview and exe.is_file():
            try:
                self.child=subprocess.Popen([str(exe),str(os.getpid()),self.mode],cwd=str(exe.parent))
                if self.child.poll() is None:return
            except OSError:pass
        if self.mode!='background':show_host(self.mode=='admin')
    def stop(self):
        if self.child and self.child.poll() is None:
            tray_signal(2)
            try:self.child.wait(timeout=4)
            except subprocess.TimeoutExpired:self.child.terminate()

def show_host(admin):
    if tray_signal(int(admin)):return
    if not restore_window(admin):
        app(dashboard+('/admin' if admin else '/'))

def reopen(admin=False,quiet=False):
    # Windows can take over two seconds to refuse a connection on an idle
    # port. A bind probe avoids that delay. Never listen or set SO_REUSEADDR.
    try:
        with socket.socket() as probe:
            if hasattr(socket,'SO_EXCLUSIVEADDRUSE'):
                probe.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
            probe.bind(('127.0.0.1',P))
        return False
    except OSError:
        pass
    kind=running_host()
    if kind=='offline':return False
    if quiet:return True
    if kind=='explorer':
        show_host(admin)
    elif kind=='legacy':
        if messagebox.askyesno('All for One',
                'An older AFO Central is running. Stop it and check Windows Startup before switching to Explorer. Open its existing player now?'):
            app(dashboard+'/')
    else:
        messagebox.showwarning('All for One',f'Local port {P} is busy or the server is still starting. Try again shortly. No other service was stopped.')
    return True

def host(ip,standalone=False,quiet=False):
    if reopen(admin=not standalone,quiet=quiet):return
    os.environ['AFO_SHOW']=''
    sys.argv=[sys.argv[0],'--bind',ip]
    tray=Tray('background' if quiet else 'player' if standalone else 'admin')
    try:
        central.main(on_start=tray.start,on_stop=tray.stop)
    except Exception:
        if quiet:raise
        (central.STATE/'startup.log').write_text(traceback.format_exc())
        messagebox.showerror('All for One','Could not start this host. Check the selected Wi-Fi address and ports 8843 and 8878. See the AFO-Explorer startup log in Local AppData.')

def sign_in():
    # Resume an explicitly configured host only on the previously selected adapter.
    try:
        if reopen(quiet=True):return
        ip=central.private((central.STATE/'address').read_text().strip())
        for _ in range(90):
            try:
                with socket.socket() as probe:probe.bind((ip,0))
                break
            except OSError:time.sleep(2)
        else:raise RuntimeError('Saved Wi-Fi address unavailable. Open AFO and select the correct adapter.')
        host(ip,quiet=True)
    except Exception:
        (central.STATE/'startup.log').write_text(traceback.format_exc())

if __name__=='__main__':
    if '--self-test' in sys.argv:
        import json
        import ssl
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        assert (root/'art.png').is_file() and (root/'admin.js').is_file()
        from source_discovery import catalog
        from tinytag import TinyTag
        assert len(catalog())>=2
        for asset in ['worker.min.js','tesseract-core-lstm.wasm.js','tesseract.min.js','eng.traineddata.gz','reader440.js','music440.js','experience440.css']:
            assert (root/asset).stat().st_size>0,asset
        (central.STATE/'buildcheck.json').write_text(json.dumps(central.Library(central.STATE/'Library').index()))
        sys.exit()
    if '--background' in sys.argv:sign_in();sys.exit()
    if preview:host('127.0.0.1');sys.exit()
    if '--bind' in sys.argv:host(central.private(sys.argv[-1]));sys.exit()
    if '--launcher' not in sys.argv and reopen(admin='--admin' in sys.argv):sys.exit()
    ui=tk.Tk();ui.title('All for One  •  Explorer')
    ui.geometry('550x695');ui.configure(bg='#150e1a')
    def text(label,size=11,color='#d7c7d9'):
        tk.Label(ui,text=label,font=('Segoe UI',size,'bold'),bg='#150e1a',fg=color).pack(pady=8)
    def action(label,fn,primary=False):
        tk.Button(ui,text=label,command=fn,font=('Segoe UI',12,'bold'),bg='#ffbd46' if primary else '#352339',fg='#20111a' if primary else 'white',width=36,pady=9,relief='flat',cursor='hand2').pack(pady=6)
    logo=tk.PhotoImage(file=str(root/'helmet.png'))
    ui.iconphoto(True,logo)
    small=logo.subsample(max(1,logo.width()//66))
    tk.Label(ui,image=small,bg='#150e1a').pack(pady=12)
    text('All for One',24,'white')
    text('First time? Choose Host a server to create your admin password.',10)
    ips=[]
    try:addresses=socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:addresses=[]
    for ip in addresses:
        try:
            if ip!='127.0.0.1':ips.append(central.private(ip))
        except ValueError:pass
    # Ask the OS which private adapter owns the default route. UDP connect
    # performs a local route lookup without transmitting a payload.
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as route:
            route.connect(('192.0.2.1', 9))
            preferred=central.private(route.getsockname()[0])
        if preferred in ips:
            ips.remove(preferred)
            ips.insert(0,preferred)
    except (OSError,ValueError):
        pass
    ip=tk.StringVar(value=ips[0] if ips else '127.0.0.1')
    tk.OptionMenu(ui,ip,*(ips or ['127.0.0.1'])).pack()
    def start(addr,solo=False):
        ui.destroy();host(addr,solo)
    action('Host a server',lambda:start(ip.get()),True)
    action('Standalone  ·  This PC only',lambda:start('127.0.0.1',True))
    def demo():
        subprocess.Popen(([sys.executable] if getattr(sys,'frozen',False) else [sys.executable,__file__])+['--preview'])
        ui.destroy()
    action('Preview alongside v3.4',demo)
    text('Joining another server? Enter its Wi-Fi address below.',10)
    entry=tk.Entry(ui,font=('Segoe UI',12),justify='center')
    entry.insert(0,'allforone.local');entry.pack()
    def join():
        address=entry.get().strip().lower().removeprefix('https://').rstrip('/').removesuffix(':8843')
        try:
            if address not in ('allforone.local','allforone-phone.local'):central.private(address)
        except ValueError:messagebox.showwarning('Check address','Use a private IP address or allforone.local.');return
        app('https://'+address+':8843/tv#computer');ui.destroy()
    action('Connect to server',join)
    ui.mainloop()
