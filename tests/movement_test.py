import os,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent;os.chdir(ROOT/'build')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':800})
    pg.on('pageerror',lambda e:print('ERR',str(e)[:400]))
    pg.add_init_script("window.requestAnimationFrame=f=>{window.__f=f;return 1}")
    pg.route('**/fonts.g*/**',lambda r:r.abort());pg.goto('file://'+str(ROOT/'build')+'/standalone_test.html',wait_until='commit');pg.wait_for_function('window.SALT',timeout=90000,polling=200);pg.evaluate("__f(16)")
    pg.click('#title');pg.wait_for_timeout(600)
    pg.click('summary >> nth=1');pg.click('summary >> nth=2');pg.click('[data-t="1"]');pg.click('[data-t="2"]');print(pg.evaluate('SALT.S.b.jump'));print(pg.evaluate("[SALT.S.b.fwd,SALT.S.b.next]"));pg.evaluate("document.querySelectorAll('summary')[1].scrollIntoView()");pg.screenshot(path='m1.png')
    pg.evaluate("SALT.start()")
    for r in pg.evaluate("""()=>{const G=SALT,m=G.me,o=[];G.g.t=1e6;const hs=()=>Math.hypot(m.vel.x,m.vel.z),dg=()=>Math.round(Math.atan2(m.vel.z,m.vel.x)*57.3),f=v=>+v.toFixed(2);
     const S=()=>{m.hp=m.sh=100;for(const a of G.a)if(!a.me){a.alive=false;a.rt=99}G.step(1/60);G.viewStep(1/60)},clr=()=>{for(const k in G.K)G.K[k]=false},put=(x,y,z,vx,vy,vz,yaw)=>{clr();m.pos.set(x,y,z);m.vel.set(vx,vy,vz);m.yaw=yaw;m.ground=false;m.wl=null;m.wT=-9;m.jT=-9;m.jb=-9;m.hook=m.zip=null;m.slide=0;m.h=1.8;m.man=null};
     const H=.0254,hu=v=>Math.round(v/H);let top;
     const free0=(yaw)=>{put(-44,0,-28,0,0,0,yaw);m.pos.set(-44,0,-26);m.ground=true;m.slT=0;m.landV=0;m.lT=-9;m.foot=0};
     free0(Math.PI);G.K.fwd=true;for(let i=0;i<30;i++)S();o.push('walk '+hu(hs())+' (173.5)');G.K.sprint=true;for(let i=0;i<30;i++)S();o.push('sprint '+hu(hs())+' (260)');
     G.J.jump=true;top=0;let n=0;S();while(!m.ground&&n<200){S();n++;top=Math.max(top,m.pos.y)}o.push('jump h '+hu(top)+' (56) air '+f((n+1)/60)+' (.74)');G.J.jump=true;top=0;S();for(let i=0;i<40&&!m.ground;i++){S();top=Math.max(top,m.pos.y)}o.push('fatigued jump '+hu(top)+' (16.3)');
     free0(Math.PI);G.K.fwd=G.K.sprint=true;for(let i=0;i<30;i++)S();G.K.crouch=true;S();o.push('slide '+hu(hs())+' (400)');for(let i=0;i<60;i++)S();o.push('slide +1s '+hu(hs()));
     // 武器をしまう
     free0(Math.PI);G.K.fwd=true;G.J.holster=true;for(let i=0;i<30;i++)S();o.push('holster walk '+hu(hs())+' (199.5) hol='+m.hol+' gun visible='+m.m.gun.visible);G.K.sprint=true;for(let i=0;i<30;i++)S();o.push('holster sprint '+hu(hs())+' (299)');G.K.crouch=true;S();o.push('holster slide '+hu(hs())+' (400)');
     free0(Math.PI);const am0=m.w[m.cur].ammo;G.K.ads=true;for(let i=0;i<20;i++)S();o.push('holster ads '+f(m.ads)+' (0)');G.K.ads=false;G.J.fire=G.K.fire=true;S();o.push('fire draws: hol='+m.hol+' ammo '+(m.w[m.cur].ammo-am0)+' (false 0)');let w0=1;while(m.w[m.cur].ammo==am0&&w0<99){S();w0++}o.push('first shot after '+f(w0/60)+' s (.38)');G.K.fire=false;for(let i=0;i<40;i++)S();
     m.w[m.cur].ammo=5;G.J.holster=true;S();G.J.reload=true;for(let i=0;i<30;i++)S();o.push('reload while holstered rel='+(m.rel>0)+' (false)');G.J.holster=true;S();o.push('holster key draws hol='+m.hol+' (false)');G.J.holster=true;S();const c0=m.cur;G.J.next=true;S();o.push('wheel draws same gun '+(m.cur==c0&&!m.hol)+' (true)');for(let i=0;i<40;i++)S();G.K.fwd=G.K.sprint=true;for(let i=0;i<30;i++)S();o.push('armed sprint '+hu(hs())+' (260)');
     // ラーチ単発: ダッシュ+横 -> 約45度, -37
     free0(Math.PI);G.K.fwd=G.K.sprint=true;for(let i=0;i<30;i++)S();G.K.fwd=false;G.J.jump=true;S();G.J.left=true;S();o.push('lurch 1: speed '+hu(hs())+' (223) dir '+f(Math.abs(Math.atan2(m.vel.x,m.vel.z)*57.3))+' (45)');for(let i=0;i<4;i++){G.J.left=true;S()}o.push('lurch 5: speed '+hu(hs())+' dir '+f(Math.abs(Math.atan2(m.vel.x,m.vel.z)*57.3)));
     // エアストレイフ理想回転で加速
     free0(Math.PI);m.vel.set(0,7.6,8);m.pos.y=1;m.ground=false;G.K.right=true;const a0=hu(hs());for(let i=0;i<40;i++){m.yaw=Math.atan2(-m.vel.x,-m.vel.z)+.15;S();}o.push('airstrafe '+a0+' -> '+hu(hs()));
     // バニホ
     const hopRun=(late,heal)=>{free0(Math.PI);G.K.fwd=G.K.sprint=true;for(let i=0;i<30;i++)S();G.K.crouch=true;S();G.J.jump=true;S();if(heal){m.sh=20;m.healT=1.8}G.K.fwd=!heal;const sp=[],hs_=[];let y=0,g=-1;for(let i=0;i<600&&sp.length<6;i++){if(m.pos.z>20)m.pos.z=-26;const was=m.ground;if(was){if(g<0)g=0;if(g++==late)G.J.jump=true}m.hp=100;for(const a of G.a)if(!a.me){a.alive=false;a.rt=99}G.step(1/60);G.viewStep(1/60);y=Math.max(y,m.pos.y);if(was&&!m.ground){sp.push(hu(hs()));hs_.push(hu(y));y=0;g=-1}}return 'bhop late'+late+(heal?' healing sh='+m.sh:'')+' speed '+sp+' h '+hs_};
     o.push(hopRun(0),hopRun(4),hopRun(15),hopRun(0,1));
     // 壁ジャン 高さ帯
     for(const y of [.2,.55,1.0,1.6]){put(-32,y,-23.5,8,0,2,-Math.PI/2);m.foot=0;let ok='none';for(let i=0;i<20;i++){m.vel.y=0;m.pos.y=y;S();if(m.wall){G.J.jump=true;const y0=m.pos.y;S();const vx=hu(m.vel.x),vz=hu(m.vel.z);top=m.pos.y;for(let q=0;q<60&&!m.ground;q++){S();top=Math.max(top,m.pos.y)}ok=`out ${vx} side ${vz} up ${hu(top-y0)}`;break}}o.push('wallbounce feet '+hu(y)+': '+ok)}
     // 実際の流れ: スラジャン→壁→前入力なしでジャンプ
     for(const dist of [.8,1.5,2,2.5,3.5,5,6]){free0(-Math.PI/2);m.pos.set(-30.4-dist,0,-23.5);m.vel.set(10.1,0,0);G.J.jump=true;S();let r='none',y0;for(let i=0;i<60;i++){S();if(m.wall&&!m.ground){y0=m.pos.y;G.J.jump=true;S();top=0;for(let q=0;q<70&&!m.ground;q++){S();top=Math.max(top,m.pos.y)}r='hit '+hu(y0)+' top '+hu(top);break}}o.push('slidejump from '+dist+'m: '+r)}
     // 壁登りの高さ
     put(-31.5,0,-23.5,0,0,0,-Math.PI/2);m.ground=true;m.foot=0;top=0;G.K.fwd=G.K.jump=true;for(let i=0;i<150;i++){S();top=Math.max(top,m.pos.y)}o.push('climb top '+hu(top));
     put(-17,0,19,0,0,0,Math.PI);m.ground=true;top=0;G.K.fwd=G.K.jump=true;for(let i=0;i<70;i++){S();top=Math.max(top,m.pos.y)}o.push('container 2.6m climb '+f(top));
     put(3.9,0,-10.5,0,0,0,Math.PI);m.ground=true;for(let i=0;i<80;i++)S();o.push('pad '+f(m.pos.y)+' z '+f(m.pos.z));
     // ボットの移動が詰まらないか
     G.setup(true);let still=0,N=0;const lp=new Map();for(let i=0;i<7200;i++){G.step(1/60);if(i%120==0)for(const a of G.a){const l=lp.get(a);if(l&&a.alive&&l.d==a.d){N++;if(Math.hypot(l.x-a.pos.x,l.z-a.pos.z)<.5)still++}lp.set(a,{x:a.pos.x,z:a.pos.z,d:a.d})}}o.push('bots still '+still+'/'+N+' score '+G.g.sc);
     return o}"""):print(r)
    b.close()
