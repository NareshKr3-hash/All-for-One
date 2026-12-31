"""Windows sign-in launcher. Wait for the paired address; never move to another interface automatically."""
import os, sys, socket, time
from pathlib import Path
from contextlib import redirect_stdout,redirect_stderr
from central import STATE, main, private

if __name__=='__main__':
    os.chdir(Path(__file__).resolve().parent)
    with (STATE/'startup.log').open('w',encoding='utf8',buffering=1) as output, redirect_stdout(output),redirect_stderr(output):
        try:
            import traceback
            ip=private((STATE/'address').read_text().strip())
            for i in range(90):
                try:
                    with socket.socket() as probe:
                        probe.bind((ip,0))
                    break
                except OSError:time.sleep(2)
            else:raise RuntimeError('Paired address not available. Check Wi-Fi or pair again.')
            with socket.socket() as probe:
                probe.settimeout(1)
                if probe.connect_ex(('127.0.0.1',8878))==0:
                    print('Local dashboard port already in use. Did not start a second instance.')
                    sys.exit(0)
            main()
        except Exception:traceback.print_exc()
