# 全部の銃：撃つ速さ、当たる量、倒すまでの時間、弾の飛ぶ時間、バースト、ため、弾込め、ボット同士での強さ
import pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});err=[];pg.on('pageerror',lambda e:err.append(str(e)[:300]))
    pg.route('**/fonts.g*/**',lambda r:r.abort());pg.add_init_script("window.requestAnimationFrame=f=>0")
    pg.goto('file://'+str(ROOT/'build')+'/standalone_test.html',wait_until='commit');pg.wait_for_function('window.SALT',timeout=90000,polling=200)
    pg.evaluate("""()=>{const G=SALT;G.start();G.g.t=1e6;G.g.goal=1e6;
     // 広い所に立ち、dist 先に動かない敵を1人置く
     window.arm=(id,dist)=>{const m=G.me,e=G.a.find(a=>a.team);window.E=e;for(const k in G.K)G.K[k]=false;m.w[0]={id,d:G.W[id],ammo:G.W[id].mag};m.cur=0;Object.assign(m,{hol:false,sw:0,rel:0,recY:0,rcP:0,rcY:0,rs:0,cool:0,bq:0,bloom:0,cgT:0,man:null,gr:0,healT:0,slide:0,alive:true});G.vmGun();window.D=dist};
     window.S1=()=>{const m=G.me,e=E;m.hp=100;m.pos.set(-30,60,0);m.vel.set(0,0,0);m.ground=true;for(const a of G.a)if(!a.me&&a!=e){a.alive=false;a.rt=99}
       e.alive=true;e.rt=99;e.prot=0;e.hp=100;e.sh=50;e.lv=0;e.h=1.8;e.slide=0;e.eyeOff=0;e.qT=1e9;e.pos.set(-30+D,60,0);e.vel.set(0,0,0);m.yaw=-Math.PI/2;m.pitch=Math.atan2(-.5,D);const h=e.hp+e.sh;const t=e.ai;G.step(1/60);G.viewStep(1/60);const n=150-(e.hp+e.sh);e.qT=1e9;e.pos.set(-30+D,60,0);return n>0?n:e.alive?0:150}}""")
    for i in pg.evaluate("Object.keys(SALT.W)"):
        print(i,pg.evaluate("""id=>{const G=SALT,d=G.W[id],m=G.me,o={};arm(id,8);G.K.ads=G.J.ads=true;for(let i=0;i<40;i++)S1();
          const s0=m.shots;let sum=0,ttk=0,t=0;G.K.fire=true;for(let i=0;i<60*12&&(m.w[0].ammo>0||G.bullets.length);i++){G.J.fire=true;const n=S1();t++;sum+=n;if(!ttk&&sum>=150)ttk=t/60}
          o.shots=m.shots-s0;o.sec=+(t/60).toFixed(2);o.dmg=Math.round(sum);o.ttk150=+ttk.toFixed(2);G.K.fire=false;
          let r=0;for(let i=0;i<20;i++)S1();if(!(m.rel>0)){G.J.reload=true;S1()}while(m.rel>0&&r<600){S1();r++}o.ammo=m.w[0].ammo;
          arm(id,58);G.K.ads=G.J.ads=true;for(let i=0;i<40;i++)S1();G.J.fire=G.K.fire=true;let f=0,shot=-1;const q=m.shots;for(;f<90;f++){const n=S1();if(shot<0&&m.shots>q)shot=f;if(n>0)break}G.K.fire=false;o.fly58=f<90?+((f-shot)/60).toFixed(3):'なし';const bad=()=>[G.vm,...G.vm.children].some(q=>isNaN(q.position.x+q.position.y+q.position.z+q.quaternion.x+q.quaternion.w));let nb=0;for(const mo of ['reload','w2','holster','melee','nade','heal']){arm(id,8);m.w[0].ammo=0;m.mel=0;m.sh=0;m.cells=3;m.nades=2;G.K.ads=false;G.J[mo]=true;for(let i=0;i<90;i++){S1();if(bad())nb++}}o.badPose=nb;o.nan=isNaN(m.pitch+m.yaw+G.vm.position.z+G.vm.rotation.x);return JSON.stringify(o)}""",i))
    print('burst',pg.evaluate("""()=>{const G=SALT,m=G.me;arm('br',8);for(let i=0;i<30;i++)S1();G.K.fire=true;G.J.fire=true;S1();S1();G.K.fire=false;const a=m.shots;for(let i=0;i<60;i++)S1();return '1回押して '+(m.w[0].d.mag-m.w[0].ammo)+' 発（3）'}"""))
    print('charge',pg.evaluate("""()=>{const G=SALT,m=G.me;arm('rg',8);for(let i=0;i<30;i++)S1();G.K.fire=true;for(let i=0;i<20;i++)S1();G.K.fire=false;for(let i=0;i<30;i++)S1();const c=m.w[0].ammo;G.K.fire=true;let n=0;while(m.w[0].ammo==c&&n<99){S1();n++}G.K.fire=false;return '途中で離すと残り '+c+'（6）、ためる時間 '+(n/60).toFixed(2)+' 秒（.45）'}"""))
    print('swap',pg.evaluate("""()=>{const G=SALT,m=G.me;arm('br',8);m.w[1]={id:'ar',d:G.W.ar,ammo:28};for(let i=0;i<30;i++)S1();G.K.fire=true;G.J.fire=true;S1();G.K.fire=false;G.J.w2=true;for(let i=0;i<60;i++)S1();return '持ち替えると連射は止まる：ツムジの残り '+m.w[1].ammo+'（28）'}"""))
    # 長い計算を1回で呼ぶと、ブラウザの中にたまる物が片付かず、記憶が足りなくなって落ちる。30秒分ずつに分ける
    pg.evaluate("()=>{window.BK={K:{},T:{},sec:0,nan:0}}")
    for r in range(4):
        pg.evaluate("()=>{const G=SALT;G.setup(true);BK.t=0}")
        while pg.evaluate("()=>{const G=SALT,e=BK.t+30;for(;BK.t<Math.min(300,e)&&Math.max(...G.g.sc)<50;BK.t+=1/60)G.step(1/60);return BK.t<300&&Math.max(...G.g.sc)<50}"): pass
        pg.evaluate("()=>{const G=SALT;BK.sec+=BK.t;for(const a of G.a){const i=a.w[0].id;BK.K[i]=(BK.K[i]||0)+a.k;BK.T[i]=(BK.T[i]||0)+a.d}if(G.a.some(a=>isNaN(a.pos.x+a.yaw+a.pitch)))BK.nan++}")
    print('bots',pg.evaluate("()=>BK.nan?'NaN':'平均 '+Math.round(BK.sec/4)+' 秒　キル/デス '+Object.keys(BK.K).map(i=>i+' '+BK.K[i]+'/'+BK.T[i]).join('  ')+'　残った弾 '+SALT.bullets.length"))
    print('errors',err);b.close()
