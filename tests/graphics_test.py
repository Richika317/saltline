import os,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent;os.chdir(ROOT/'build')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':960,'height':540});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:errs.append(m.text[:200]) if 'Shader Error' in m.text else None)
    pg.add_init_script("window.requestAnimationFrame=f=>{window.__f=f;return 1}")
    pg.route('**/fonts.g*/**',lambda r:r.abort());pg.goto('file://'+str(ROOT/'build')+'/standalone_test.html');pg.wait_for_function('window.SALT',timeout=90000,polling=200);pg.evaluate("__f(16)")
    E=pg.evaluate
    E("SALT.start()")
    # 画質ごとに1コマ描き、画面の中央付近が真っ黒や真っ白でないことを見る
    for q in (0,1,2):
        print('quality',q,E(f"""()=>{{const G=SALT;G.S.q={q};G.quality();for(let i=0;i<5;i++){{G.step(1/60);G.viewStep(1/60)}}G.render();const c=document.createElement('canvas');c.width=64;c.height=36;const g=c.getContext('2d');g.drawImage(document.getElementById('view'),0,0,64,36);const d=g.getImageData(0,0,64,36).data;let s=0,lo=255,hi=0;for(let i=0;i<d.length;i+=4){{const l=(d[i]+d[i+1]+d[i+2])/3;s+=l;lo=Math.min(lo,l);hi=Math.max(hi,l)}}return 'post='+G.POST.on+' mean '+Math.round(s/2304)+' range '+Math.round(lo)+'-'+Math.round(hi)}}"""),'(post は 0 で false、1 と 2 で true)')
    # 体の動き：いろいろな状態で骨の向きが壊れない（NaNにならない）こと、足が地面の高さにあること
    print(E("""()=>{const G=SALT,o=[],A=G.a.filter(a=>!a.me);const T=[['idle',{}],['jog',{v:[0,-4.4]}],['sprint',{v:[0,-6.6]}],['back',{v:[0,4]}],['strafe',{v:[4,0]}],['crouch',{h:1.15}],['sneak',{h:1.15,v:[0,-2]}],['air',{g:0}],['slide',{sl:1,h:1.15,v:[0,-9]}],['up',{p:1.4}],['down',{p:-1.4}],['reload',{rel:1}],['dead',{dead:1}]];
     T.forEach(([n,c],i)=>{const a=A[i%A.length];a.alive=!c.dead;a.rt=9;a.anim=0;a.pos.set(0,50,i*3);a.vel.set(c.v?c.v[0]:0,0,c.v?c.v[1]:0);a.yaw=0;a.pitch=c.p||0;a.h=c.h||1.8;a.ground=c.g!==0;a.slide=c.sl||0;a.rel=c.rel||0;a.eyeOff=0;a.hurtT=-9;a.fireT=-9;a.m.lq=null;for(let k=0;k<60;k++)G.pose(a,1/60);a.m.root.updateMatrixWorld(true);
      let bad=0,lo=1e9,hi=-1e9;for(const b of a.m.bones){const e=b.matrixWorld.elements;if(!e.every(Number.isFinite))bad++;lo=Math.min(lo,e[13]);hi=Math.max(hi,e[13])}o.push(n+' bad='+bad+' feet '+(lo-50).toFixed(2)+' head '+(hi-50).toFixed(2))});return o.join('\\n')}"""))
    # 時間が0のコマがあっても、布と髪が壊れない（壊れると消えたままになる）。登場としぐさの途中でも、骨が壊れない
    r=E("""()=>{const G=SALT,o=[];for(const look in G.ACTS){const a=G.a.find(x=>!x.me);G.scene.remove(a.m.root);a.look=look;a.cls=look.replace('2','');a.m=G.makeChar(a);Object.assign(a,{alive:true,show:true,hol:true,sp:G.SPOSE[look],ground:true,slide:0,h:1.8,pitch:0,rel:0});a.vel.set(0,0,0);G.pose(a,0);let bad=0;const chk=()=>{a.m.root.updateMatrixWorld(true);a.m.root.traverse(b=>{if(b.isBone&&!b.matrixWorld.elements.every(Number.isFinite))bad++})};chk();a.inT=G.now;for(let i=0;i<70;i++){a.inT-=1/60;a.yaw=G.inYaw(a);G.pose(a,1/60)}chk();for(const k of[0,1]){a.actT=G.now;a.actK=k;for(let i=0;i<90;i++){if(a.actT!==undefined)a.actT-=1/60;G.pose(a,1/60);if(i%15==0)chk()}a.actT=undefined}o.push(look+' '+bad)}return o.join('  ')}""")
    print('cloth and gestures, broken bones:',r)
    assert all(x.endswith(' 0') for x in r.split('  ')),r
    print('bones',E("SALT.a[1].m.body.skeleton.bones.length"),'(65)  銃の三角形の数',E("Object.entries(SALT.GUNS).map(([k,g])=>k+':'+(g.geo.attributes.position.count/3|0)).join(' ')"))
    print('errors',errs);b.close()
