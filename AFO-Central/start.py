import subprocess,sys,time,webbrowser,json,urllib.request
from pathlib import Path
def addresses():
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open('http://127.0.0.1:8878/connection',timeout=1) as res:
            return json.load(res)
    except Exception:return None
def main():
    result=addresses()
    if not result:
        app=Path(__file__).resolve().parent
        subprocess.Popen([sys.executable,str(app/'signin.pyw')],cwd=app,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        for i in range(35):
            time.sleep(.5)
            result=addresses()
            if result:break
    if not result:raise SystemExit('Central could not start. Check Wi-Fi and your paired address in the setup guide.')
    print('Connect from another device on this Wi-Fi:')
    print(result['ip'])
    print(result['name'])
    print('Use the PC dashboard to create an access code.')
    if '--check' not in sys.argv:webbrowser.open('http://127.0.0.1:8878/')
if __name__=='__main__':main()
