# よじ登り、スーパーグライド、反動の形、育つシールド、ピン、キルリーダー
import pathlib,time
from playwright.sync_api import sync_playwright
B=pathlib.Path(__file__).resolve().parent.parent/'build'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});err=[];pg.on('pageerror',lambda e:err.append(str(e)[:300]))
    pg.route('**/fonts.g*/**',lambda r:r.abort())
    pg.add_init_script("window.requestAnimationFrame=f=>0")
    pg.goto('file://'+str(B)+'/standalone_test.html',wait_until='commit');pg.wait_for_function('window.SALT',timeout=90000,polling=200)
    print('ping bind',pg.evaluate("SALT.S.b.ping"))
    pg.evaluate("SALT.start()")
    pg.evaluate("""()=>{const G=SALT,m=G.me;G.g.t=1e6;window.clr=()=>{for(const k in G.K)G.K[k]=false};window.S1=(live)=>{m.hp=100;if(!live)for(const a of G.a)if(!a.me){a.alive=false;a.rt=99}G.step(1/60);G.viewStep(1/60)};
     window.put=(x,y,z,yaw)=>{clr();m.pos.set(x,y,z);m.vel.set(0,0,0);m.yaw=yaw;m.pitch=0;m.ground=true;m.wall=null;m.wl=null;m.man=null;m.slide=0;m.h=1.8;m.foot=0;m.noC=0;m.hook=m.zip=null;m.slT=0;m.jT=m.wT=m.jb=-9}}""")
    # mantle on the 2.6m container
    print('mantle',pg.evaluate("""()=>{const G=SALT,m=G.me;put(-17,0,19,Math.PI);G.K.fwd=G.K.jump=true;let i=0,s=-1,e=-1,y=0;for(;i<160;i++){S1();if(m.man&&s<0){s=i;y=m.pos.y}if(s>=0&&!m.man){e=i;break}}const o={start:s,dur:(e-s)/60,yStart:+y.toFixed(2),y:+m.pos.y.toFixed(2),gl:Math.hypot(m.vel.x,m.vel.z)/.0254|0};clr();for(let k=0;k<30;k++)S1();o.after=+m.pos.y.toFixed(2);o.ground=m.ground;return o}"""))
    for gap in (0,1,2,3,5):
        for early in (0,1):
            print('superglide gap',gap,'early' if early else 'late',pg.evaluate("""([gap,early])=>{const G=SALT,m=G.me;put(-17,0,19,Math.PI);G.K.fwd=G.K.jump=G.K.sprint=true;let i=0;for(;i<160&&!m.man;i++)S1();G.K.jump=false;const D=m.man.D;const n=Math.round((D-(early?.3:.08))*60);for(let k=0;k<n&&m.man;k++)S1();let mx=0,up=0,sl=0;for(let k=0;k<30;k++){if(k==0)G.J.jump=true;if(k==gap){G.J.crouch=true;G.K.crouch=true}S1();mx=Math.max(mx,Math.hypot(m.vel.x,m.vel.z));up=Math.max(up,m.pos.y);sl=sl||m.slide}return {hu:Math.round(mx/.0254),top:+up.toFixed(2),err:G.err||null}}""",[gap,early]))
    # recoil repeatability
    print('recoil',pg.evaluate("""()=>{const G=SALT,m=G.me,o={};for(const id of ['ar','smg','dmr']){const r=[];for(let t=0;t<3;t++){put(-44,0,-26,Math.PI);m.w[0]={id,d:G.W[id],ammo:G.W[id].mag};m.cur=0;m.hol=false;m.sw=0;m.rel=0;m.recY=0;m.rs=0;m.cool=0;for(let k=0;k<40;k++)S1();G.K.ads=true;for(let k=0;k<30;k++)S1();const y=m.yaw,p=m.pitch;G.K.fire=true;let k=0;for(;k<400&&m.w[0].ammo>0;k++){if(!G.W[id].auto)G.J.fire=true;S1()}r.push([+((m.yaw-y)*57.3).toFixed(2),+((m.pitch-p)*57.3).toFixed(2),k]);G.K.fire=G.K.ads=false;for(let q=0;q<60;q++)S1()}o[id]=r}return o}"""))
    pg.evaluate("""()=>{put(-20,0,-2,-Math.PI/2);SALT.K.fwd=false;for(const a of SALT.a){a.alive=true}for(let i=0;i<5;i++){SALT.J.ping=i==4;S1(1)}for(let i=0;i<40;i++)S1(1);SALT.hud(1/60);SALT.render()}""")
    print('pings',pg.evaluate("[...document.querySelectorAll('.pg')].map(e=>e.className+' '+e.textContent+' '+e.style.transform)"),pg.evaluate("document.querySelector('#say').innerText"))
    # play 60s with everyone
    print('play',pg.evaluate("""()=>{const G=SALT;for(let i=0;i<5400;i++){G.step(1/60);G.viewStep(1/60);if(i%4==0)G.hud(1/15)}return {sc:G.g.sc,kl:G.g.kl&&[G.g.kl.name,G.g.kl.k],top:Math.max(...G.a.map(a=>a.k)),lvOk:G.a.every(a=>a.lv==(a.dmg>=2000?3:a.dmg>=1000?2:a.dmg>=400?1:0)&&a.sh<=[50,75,100,125][a.lv]),lv:G.a.map(a=>a.lv),nan:G.a.some(a=>isNaN(a.pos.x+a.pitch+a.yaw)),err:G.err||null}}"""))
    print('errors',err);b.close()
