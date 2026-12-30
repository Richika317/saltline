import os,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent;os.chdir(ROOT/'build')
from playwright.sync_api import sync_playwright
names={p.stem for p in (ROOT/'assets/audio').glob('*.ogg')}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':800});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    pg.add_init_script("window.requestAnimationFrame=f=>{window.__f=f;return 1}")
    pg.route('**/fonts.g*/**',lambda r:r.abort());pg.goto('file://'+str(ROOT/'build')+'/standalone_test.html');pg.wait_for_function('window.SALT',timeout=90000);pg.evaluate("__f(16)")
    E=pg.evaluate
    print('before click',E("[!!SALT.ac,SALT.bgm]"),'(False None)')
    pg.mouse.click(900,30);pg.wait_for_function(f"Object.keys(SALT.BUF).length=={len(names)}",timeout=60000,polling=200)
    print('decoded',set(E("Object.keys(SALT.BUF)"))==names,len(names),'menu bgm',E("SALT.bgm"))
    print('bgm seconds',E("[SALT.BUF.bgm_battle.duration,SALT.BUF.bgm_menu.duration]"),'(98 112)')
    pg.click('#go');pg.wait_for_timeout(1300);print('match bgm',E("[SALT.bgm,SALT.bgmGain]"),"(battle .35)")
    # 全部の効果音を鳴らし、実際に再生された素材の数を数える
    print(E("""()=>{const P=SALT.SND,q={x:SALT.cam.position.x+3,y:SALT.cam.position.y,z:SALT.cam.position.z};let n=0;const o=AudioBufferSourceNode.prototype.start,used=new Set(),name=new Map(Object.entries(SALT.BUF).map(([k,v])=>[v,k]));AudioBufferSourceNode.prototype.start=function(...a){if(name.has(this.buffer))used.add(name.get(this.buffer));return o.apply(this,a)};
      for(let i=0;i<60;i++){for(const w of Object.keys(SALT.W)){P.shot(w,0);P.shot(w,q)}P.cyc(0);P.charge(0);P.shell(0);P.whiz(q);P.wall(q);P.hit(0);P.hit(1);P.crack(0);P.kill();P.hurt();P.step(0,.1);P.step(0,.1,true);for(const k of[0,1,2])P.click(k);P.holster();P.slide(0);P.jump(0);P.land(0,9);P.swing();P.boom(q);P.zap(0);P.dome(q);P.pulse(q);P.pad(q);P.heal();P.ult();P.end(true);P.end(false)}
      AudioBufferSourceNode.prototype.start=o;const miss=Object.keys(SALT.BUF).filter(k=>!used.has(k)&&!k.startsWith('bgm'));return 'effects used '+used.size+' unused '+JSON.stringify(miss)}"""))
    pg.wait_for_timeout(2500);E("dispatchEvent(new Event('blur'))");pg.wait_for_timeout(1100);print('paused gain',round(E("SALT.bgmGain"),3),'(.14)')
    pg.fill('#psets-bgm','0.8');pg.wait_for_timeout(900);print('slider gain',round(E("SALT.bgmGain"),3),'(.32)')
    pg.click('#quit');pg.wait_for_timeout(1300);print('back to menu',E("SALT.bgm"),'saved',E("JSON.parse(localStorage.saltline).bgm"))
    # 古い設定：3キーを別の操作に使っていた人では、重ならない
    E("""()=>{const o=JSON.parse(localStorage.saltline);delete o.b.holster;delete o.bgm;o.b.melee=['Digit3',''];localStorage.saltline=JSON.stringify(o)}""")
    E("onbeforeunload=null");pg.reload();pg.wait_for_function('window.SALT',timeout=90000);print('old save',E("[SALT.S.b.holster,SALT.S.b.melee,SALT.S.bgm]"))
    print('errors',errs);b.close()
