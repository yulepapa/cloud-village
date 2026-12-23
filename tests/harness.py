"""Loopback only. A disposable context per suite, no user profiles."""
import os
import threading
import functools
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def start(p,clean=False,base=None,*,web=None):
    folder=web or Path(__file__).resolve().parents[1]/'docs'/'play'
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=folder))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    browser.on('disconnected',lambda _:server.shutdown())
    page=browser.new_page(viewport={'width':1280,'height':800},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:256]))
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url[:112]) if r.status>=400 else None)
    page.set_default_timeout(8000)
    page.goto(base or 'http://127.0.0.1:%d/?classic'%server.server_port)
    if not clean:
        page.evaluate("()=>{data.sound=data.music=false;data.list=[blank('a','구름',0,0),blank('b','햇살',1,1,1)];data.empty=false;current=data.list[0]}")
    return browser,page,errors
