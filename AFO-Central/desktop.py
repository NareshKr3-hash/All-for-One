import os,sys,socket,webbrowser,subprocess,ipaddress,threading,traceback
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
            subprocess.Popen([str(exe),'--app='+url]);return
    webbrowser.open(url)
def host(ip,standalone=False):
    os.environ['AFO_SHOW']=''
    sys.argv=[sys.argv[0],'--bind',ip]
    def open_ready():
        import urllib.request,time
        for _ in range(60):
            try:
                with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(dashboard+'/catalog',timeout=1) as r:
                    import json
                    if json.load(r)['version']=='4.3.8':
                        app(dashboard+'/'+('' if standalone else 'admin'));return
            except Exception:pass
            time.sleep(.5)
    try:
        with socket.socket() as s:
            if s.connect_ex(('127.0.0.1',P))==0:
                import json,urllib.request
                with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(dashboard+'/catalog',timeout=2) as r:
                    if json.load(r).get('version')=='4.3.8':app(dashboard+'/admin');return
                messagebox.showinfo('All for One','A previous AFO server is active. Stop it before switching versions. Your current server was left running.');return
        threading.Thread(target=open_ready,daemon=True).start()
        central.main()
    except BaseException:
        (central.STATE/'startup.log').write_text(traceback.format_exc())
        messagebox.showerror('All for One','Could not start this host. Check the selected Wi-Fi address and ports 8843 and 8878. See %LOCALAPPDATA%\\AFO-Explorer\\startup.log.')
if __name__=='__main__':
    if '--self-test' in sys.argv:
        import json
        import ssl
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        assert (root/'art.png').is_file() and (root/'admin.js').is_file()
        (central.STATE/'buildcheck.json').write_text(json.dumps(central.Library(central.STATE/'Library').index()))
        sys.exit()
    if preview:host('127.0.0.1');sys.exit()
    if '--bind' in sys.argv:host(central.private(sys.argv[-1]));sys.exit()
    ui=tk.Tk();ui.title('All for One  •  Explorer')
    ui.geometry('550x695');ui.configure(bg='#150e1a')
    def text(label,size=11,color='#d7c7d9'):
        tk.Label(ui,text=label,font=('Segoe UI',size,'bold'),bg='#150e1a',fg=color).pack(pady=8)
    def action(label,fn,primary=False):
        tk.Button(ui,text=label,command=fn,font=('Segoe UI',12,'bold'),bg='#ffbd46' if primary else '#352339',fg='#20111a' if primary else 'white',width=36,pady=9,relief='flat',cursor='hand2').pack(pady=6)
    logo=tk.PhotoImage(file=str(root/'helmet.png'))
    small=logo.subsample(max(1,logo.width()//66))
    tk.Label(ui,image=small,bg='#150e1a').pack(pady=12)
    text('All for One',24,'white')
    text('First time? Choose Host a server to create your admin password.',10)
    ips=[]
    for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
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
