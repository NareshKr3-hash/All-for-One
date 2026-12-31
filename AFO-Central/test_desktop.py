"""Launcher regressions, run from the repository root with python AFO-Central/test_desktop.py."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import socket
import unittest
from unittest.mock import patch
import desktop

@contextmanager
def serve(kind):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def do_GET(self):
            name={'/':'index.html','/admin':'admin.html'}.get(self.path)
            if not name or (kind=='legacy' and self.path=='/admin'):
                self.send_error(404)
                return
            data=(Path(__file__).parent/name).read_bytes()
            if kind=='foreign':
                data=b'<title>Another app</title>'
            if kind=='redirect':
                self.send_response(302)
                self.send_header('Location','/admin')
            else:self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(data)
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        worker=Thread(target=server.serve_forever,kwargs={'poll_interval':0.02},daemon=True)
        worker.start()
        try:
            with patch.object(desktop,'P',server.server_port):yield
        finally:
            server.shutdown()
            worker.join()

class ReopenTest(unittest.TestCase):
    def setUp(self):
        patcher=patch.object(desktop,'tray_signal',return_value=False)
        self.signal=patcher.start()
        self.addCleanup(patcher.stop)

    def test_tray_receives_player_and_admin(self):
        with serve('current'),patch.object(desktop,'app') as app:
            self.signal.return_value=True
            self.assertTrue(desktop.reopen())
            self.signal.assert_called_with(0)
            self.assertTrue(desktop.reopen(admin=True))
            self.signal.assert_called_with(1)
            app.assert_not_called()

    def test_closed_port_permits_startup(self):
        with socket.socket() as free:
            free.bind(('127.0.0.1',0))
            port=free.getsockname()[1]
        with patch.object(desktop,'P',port),patch.object(desktop,'app') as app:
            self.assertFalse(desktop.reopen(quiet=True))
            self.assertFalse(desktop.reopen())
            app.assert_not_called()

    def test_existing_player_and_console_without_rebinding(self):
        with serve('current'),patch.object(desktop,'app') as app,patch.object(desktop,'restore_window',return_value=False),patch.object(desktop.central,'main') as serve_new:
            self.assertTrue(desktop.reopen())
            app.assert_called_once_with(desktop.dashboard+'/')
            desktop.host('127.0.0.1')
            app.assert_called_with(desktop.dashboard+'/admin')
            desktop.host('127.0.0.1',standalone=True)
            app.assert_called_with(desktop.dashboard+'/')
            desktop.sign_in()
            self.assertEqual(app.call_count,3)
            serve_new.assert_not_called()

    def test_existing_window_restored(self):
        with serve('current'),patch.object(desktop,'app') as app,patch.object(desktop,'restore_window',return_value=True) as focus:
            self.assertTrue(desktop.reopen(admin=True))
            focus.assert_called_once_with(True)
            app.assert_not_called()

    def test_legacy_offer_and_unrelated_ports(self):
        with patch.object(desktop,'app') as app,patch.object(desktop,'messagebox') as msg:
            msg.askyesno.return_value=False
            with serve('legacy'):
                self.assertTrue(desktop.reopen())
                msg.askyesno.assert_called_once()
            for kind in ['foreign','redirect']:
                with serve(kind):
                    self.assertTrue(desktop.reopen())
            self.assertEqual(msg.showwarning.call_count,2)
            app.assert_not_called()

    def test_startup_saved_address_only(self):
        with TemporaryDirectory() as tmp,patch.object(desktop.central,'STATE',Path(tmp)),patch.object(desktop,'reopen',return_value=False),patch.object(desktop,'host') as host:
            desktop.sign_in()
            host.assert_not_called()
            (Path(tmp)/'address').write_text('203.0.113.4')
            desktop.sign_in()
            host.assert_not_called()
            (Path(tmp)/'address').write_text('127.0.0.1')
            desktop.sign_in()
            host.assert_called_once_with('127.0.0.1',quiet=True)

if __name__=='__main__':unittest.main(verbosity=2)
