import os,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent;os.chdir(ROOT/'build')
import subprocess,time,os,threading,http.server,functools
from playwright.sync_api import sync_playwright
x=subprocess.Popen(['Xvfb',':77','-screen','0','1280x800x24']);time.sleep(1.5);os.environ['DISPLAY']=':77'
from Xlib import display,X,XK
from Xlib.ext import xtest
D=display.Display()
def key(k,down):xtest.fake_input(D,X.KeyPress if down else X.KeyRelease,D.keysym_to_keycode(XK.string_to_keysym(k)));D.sync()
def ctrlw():
    key('Control_L',1);time.sleep(.15);key('w',1);time.sleep(.15);key('w',0);key('Control_L',0);time.sleep(3)
three=open(ROOT/'node_modules/three/build/three.min.js').read()
os.makedirs('wrap',exist_ok=True)
def srv(port,d):
    h=functools.partial(http.server.SimpleHTTPRequestHandler,directory=d);h.log_message=lambda *a:None
    s=http.server.ThreadingHTTPServer(('127.0.0.1',port),h);threading.Thread(target=s.serve_forever,daemon=True).start()
srv(8101,'.');srv(8102,'wrap')
open('wrap/a.html','w').write('<body style="margin:0"><iframe src="http://localhost:8101/index.html" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms" allow="fullscreen" style="border:0;width:100vw;height:100vh"></iframe>')
open('wrap/b.html','w').write(open('wrap/a.html').read().replace('allow="fullscreen"','allow="fullscreen; keyboard-lock"'))
with sync_playwright() as p:
    for name,url in [('top file','file://'+str(ROOT/'build')+'/standalone_test.html'),('iframe','http://127.0.0.1:8102/a.html')]:
        b=p.chromium.launch(headless=False,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        try:
            c=b.new_context(no_viewport=True);keep=c.new_page();pg=c.new_page();dl=[];pg.on('dialog',lambda d:(dl.append(d.type),d.dismiss()))
            pg.on('pageerror',lambda e:print('ERR',str(e)[:300]))
            c.route('**/three.min.js',lambda r:r.fulfill(body=three,content_type='text/javascript'));c.route('**/fonts.g*/**',lambda r:r.abort())
            c.add_init_script("{const o=window.requestAnimationFrame;window.requestAnimationFrame=f=>setTimeout(()=>o(f),400)}")
            pg.goto(url);f=pg if 'top' in name else pg.frames[1];f.wait_for_function('window.SALT',timeout=90000)
            f.locator('#title').click(timeout=60000);time.sleep(.7);f.evaluate("document.querySelector('[data-p=\"1\"]').click()");f.locator('#go').click(timeout=60000);time.sleep(4)
            print(name,f.evaluate("({fs:!!document.fullscreenElement,kb:SALT.kb,pl:!!document.pointerLockElement,paused:SALT.paused,err:SALT.err,crouch:SALT.S.b.crouch[0]})"))
            if 'top' in name:ctrlw();
            closed=pg.is_closed();print('  after real Ctrl+W: closed',closed,'dialog',dl)
            if not closed:
                for n in range(4):
                    key('Escape',1);time.sleep(.1);key('Escape',0);time.sleep(3);print('  Esc',n+1,f.evaluate("({paused:SALT.paused,over:document.querySelector('#over h2')?.textContent,vis:!document.querySelector('#over').hidden,fs:!!document.fullscreenElement,pl:!!document.pointerLockElement})"))
                if f.evaluate("SALT.paused"):f.locator('#over').click(position={'x':20,'y':20});time.sleep(2);print('  click',f.evaluate("({paused:SALT.paused,pl:!!document.pointerLockElement,err:SALT.err})"))
        except Exception as e:print(name,'EXC',str(e)[:200],dl)
        b.close()
x.kill()
