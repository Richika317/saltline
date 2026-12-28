/* ===== 銃と人のモデル ===== */
// 角を丸めた箱。角に光が乗るので、ただの箱より金属や樹脂らしく見える
function rbox(w,h,d,r=.01){const H=[w/2,h/2,d/2];r=Math.min(r,H[0]*.98,H[1]*.98,H[2]*.98);const g=new T.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position,n=g.attributes.normal,v=[0,0,0],c=[0,0,0];
 for(let i=0;i<p.count;i++){v[0]=p.getX(i);v[1]=p.getY(i);v[2]=p.getZ(i);for(let k=0;k<3;k++){const s=Math.sign(v[k]);v[k]=Math.abs(v[k])>H[k]*.6?s*H[k]:s*(H[k]-r);c[k]=clamp(v[k],-(H[k]-r),H[k]-r)}
  const L=Math.hypot(v[0]-c[0],v[1]-c[1],v[2]-c[2])||1,x=(v[0]-c[0])/L,y=(v[1]-c[1])/L,z=(v[2]-c[2])/L;p.setXYZ(i,c[0]+x*r,c[1]+y*r,c[2]+z*r);n.setXYZ(i,x,y,z)}return g}
// 銃（オリジナルの5挺）。前が-Z、上が+Y。側面の輪郭を押し出した部品、角を丸めた箱、筒を組み合わせる。
// 材質は uv に入れる（x=粗さ、y=金属らしさ。y が2以上なら光る）
const GM={metal:[.34,.92],steel:[.24,1],poly:[.72,.05],paint:[.42,.25],rubber:[.93,0],glow:[.5,5]};
const DK='#2c2830',MD='#8d8891',LT='#f1e8e1',INK='#19161d';
function gunModel(id){const o=newAcc();let mz,sy;
 const add=(g,c,m,M4)=>{g=g.index?g.toNonIndexed():g;const u=g.attributes.uv,q=GM[m||'poly'];for(let i=0;i<u.count;i++)u.setXY(i,q[0],q[1]);vgeo(o,g,c,M4)};
 // f=前への距離、y=高さ、x=右。w,h,l は幅、高さ、長さ
 const bx=(w,h,l,x,y,f,c,m,rx=0,r=.005,rz=0)=>add(rbox(w,h,l,r),c,m,mx(x,y,-f,rx,0,rz));
 const cy=(r,l,x,y,f,c,m,s=18,r2=r)=>add(cyl(r,l,s,r2),c,m,mx(x,y,-f,-Math.PI/2));            // 前後向きの筒（r=後ろ、r2=前）
 const cx=(r,l,x,y,f,c,m,s=14)=>add(cyl(r,l,s),c,m,mx(x,y,-f,0,0,Math.PI/2));                  // 左右向きの筒（ボルトや軸）
 const ex=(pts,w,c,m,x=0,bev=.004,holes)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(p[0],p[1])));if(holes)for(const h of holes)s.holes.push(new T.Path(h.map(p=>new T.Vector2(p[0],p[1]))));
  const g=new T.ExtrudeGeometry(s,{depth:w-bev*2,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:2,curveSegments:6});g.translate(0,0,-(w-bev*2)/2);add(g,c,m,mx(x,0,0,0,Math.PI/2,0))};
 const rail=(f0,f1,y,w=.022)=>{bx(w,.008,f1-f0,0,y,(f0+f1)/2,DK,'metal',0,.002);for(let f=f0+.006;f<f1-.004;f+=.012)bx(w+.006,.007,.006,0,y+.006,f,INK,'metal',0,.0015)};
 const bolts=(y,fs,x=.03,r=.0045)=>{for(const f of fs)for(const s of[-1,1])cx(r,.004,s*x,y,f,MD,'steel',10)};
 const vents=(f0,n,y,x,dx=.02,h=.012)=>{for(let i=0;i<n;i++)for(const s of[-1,1])bx(.004,h,.012,s*x,y,f0+i*dx,INK,'rubber',0,.002)};
 const trig=(f,y)=>{ex([[f-.035,y],[f+.045,y],[f+.045,y-.012],[f+.03,y-.042],[f-.03,y-.046],[f-.035,y-.03]],.012,DK,'poly',0,.002,[[[f-.026,y-.008],[f+.034,y-.008],[f+.024,y-.036],[f-.024,y-.038]]]);bx(.007,.026,.008,0,y-.018,f+.006,MD,'steel',.25,.002)};
 const grip=(f,y,c=INK)=>{ex([[f-.03,y],[f+.022,y-.004],[f+.004,y-.105],[f-.05,y-.1],[f-.052,y-.03]],.036,c,'rubber',0,.008);for(let i=0;i<4;i++)bx(.04,.004,.03,0,y-.03-i*.016,f-.022-i*.004,DK,'rubber',-.2,.0015)};
 // 光学サイト：枠の中心が照準線（高さsy）になる
 const reflex=(f,c=DK,ac='#e9ae3a')=>{bx(.038,.016,.09,0,sy-.04,f,c,'metal',0,.004);bx(.044,.008,.024,0,sy-.03,f-.028,INK,'metal');for(const s of[-1,1]){ex([[f-.03,sy-.032],[f+.04,sy-.032],[f+.04,sy+.026],[f+.018,sy+.032],[f-.012,sy+.02],[f-.03,sy-.012]],.004,c,'metal',s*.022,.0012,[[[f-.012,sy-.02],[f+.03,sy-.02],[f+.03,sy+.016],[f+.012,sy+.02],[f-.006,sy+.01]]]);cx(.004,.004,s*.025,sy-.036,f+.03,MD,'steel',8)}
  bx(.048,.004,.03,0,sy+.029,f+.027,c,'metal',0,.0015);bx(.048,.005,.07,0,sy-.03,f+.005,c,'metal',0,.002);bx(.012,.008,.012,0,sy-.027,f-.022,'#ff6a3a','glow',0,.002);cx(.0065,.008,.024,sy-.04,f-.02,ac,'paint',10);bx(.03,.004,.012,0,sy+.033,f+.03,ac,'paint',0,.001)};
 // 細部の部品
 const groove=(f0,f1,y,x)=>{for(const s of[-1,1])bx(.003,.003,f1-f0,s*x,y,(f0+f1)/2,INK,'rubber',0,.001)};
 const tag=(f,y,x,c)=>bx(.003,.014,.03,x,y,f,c,'paint',0,.001);
 const ring=(f,y,x=0)=>add(new T.TorusGeometry(.009,.0022,6,14),MD,'steel',mx(x,y,-f,0,Math.PI/2,0));
 const fore=(f,y)=>{ex([[f-.02,y],[f+.02,y],[f+.035,y-.075],[f+.005,y-.08]],.03,INK,'rubber',0,.006);bx(.034,.01,.05,0,y+.002,f,DK,'metal',0,.003)};
 const lamp=(f,y,x,c='#7fe7f0')=>{bx(.02,.022,.07,x,y,f,DK,'metal',0,.005);cy(.008,.004,x,y,f+.036,c,'glow',12);bx(.008,.006,.014,x+(x>0?.011:-.011),y,f-.01,MD,'steel')};
 const legs=(f,y)=>{for(const s of[-1,1]){cy(.0055,.2,s*.02,y,f+.1,INK,'metal',8);bx(.012,.012,.03,s*.02,y,f+.2,DK,'rubber',0,.003)}bx(.05,.016,.03,0,y+.004,f,DK,'metal',0,.004)};
 if(id=='ar'){sy=.118; // ツムジ：白い外装に朱の上面カバー。長い被筒と湾曲した弾倉
  ex([[-.13,-.018],[-.13,.046],[-.1,.064],[.21,.064],[.25,.05],[.25,-.004],[.12,-.022]],.058,LT,'paint',0,.006);ex([[-.1,-.02],[.13,-.02],[.15,-.048],[.075,-.064],[-.02,-.064],[-.085,-.05]],.05,DK,'poly',0,.005);
  bx(.05,.012,.3,0,.07,.06,'#c8553f','paint',0,.005);rail(-.09,.2,.079);bx(.062,.018,.07,0,.03,-.08,'#c8553f','paint',0,.004);bolts(.02,[-.1,.0,.22],.0295);bx(.004,.022,.06,.0295,.03,.09,INK,'metal',0,.002);bx(.008,.01,.02,.033,.045,.02,MD,'steel');
  ex([[.25,-.03],[.25,.052],[.5,.046],[.52,.03],[.52,-.012],[.48,-.03]],.052,DK,'poly',0,.006);vents(.3,8,.022,.0262,.024);bx(.056,.006,.2,0,-.002,.38,'#c8553f','paint',0,.002);rail(.27,.46,.056,.02);bx(.02,.022,.012,0,.07,.47,INK,'metal');bx(.004,.03,.004,0,.09,.47,MD,'steel');
  cy(.0135,.2,0,.012,.6,MD,'steel');cy(.009,.2,0,.04,.56,DK,'metal',10);cy(.021,.075,0,.012,.695,INK,'metal',18);for(let i=0;i<3;i++)for(const s of[-1,1])bx(.006,.012,.01,s*.02,.012,.675+i*.02,'#000','rubber',0,.002);cy(.023,.008,0,.012,.655,MD,'steel');mz=-.73;
  ex([[.07,-.06],[.14,-.05],[.175,-.2],[.165,-.215],[.105,-.225]],.034,MD,'metal',0,.004);for(let i=0;i<4;i++)bx(.038,.005,.05,0,-.09-i*.03,.118+i*.007,DK,'metal',.19,.0015);bx(.04,.014,.07,0,-.215,.137,'#c8553f','paint',.19,.004);
  trig(.02,-.064);grip(-.045,-.06);
  ex([[-.13,.046],[-.3,.04],[-.315,.03],[-.315,-.075],[-.29,-.085],[-.2,-.03],[-.13,-.02]],.04,LT,'paint',0,.006,[[[-.16,.025],[-.28,.02],[-.285,-.045],[-.215,-.012],[-.16,-.005]]]);bx(.046,.125,.016,0,-.022,-.32,INK,'rubber',0,.006);bx(.03,.012,.12,0,.05,-.21,DK,'rubber',0,.005);cy(.009,.05,0,.01,-.135,MD,'steel',10);
  bx(.03,.01,.018,-.028,.035,-.03,'#7fe7f0','glow',0,.002);reflex(.02);
  groove(-.11,.23,.004,.0295);groove(-.05,.2,.052,.0295);tag(.17,.03,-.0295,'#e9ae3a');tag(-.06,.008,.0295,'#c8553f');bx(.03,.012,.03,0,.066,-.118,INK,'metal',0,.003);for(const s of[-1,1])bx(.012,.008,.014,s*.022,.066,-.125,MD,'steel',0,.002);
  ex([[.06,-.02],[.15,-.02],[.158,-.052],[.064,-.07]],.056,LT,'paint',0,.004);fore(.36,-.03);lamp(.43,.012,.036);ring(-.3,.02,.022);ring(.5,-.02,.0);bx(.01,.02,.03,.033,.0,.06,MD,'steel',0,.003)}
 if(id=='smg'){sy=.112; // ミゾレ：黄色の短い機関部。銃把の前に細長い弾倉、針金の銃床
  ex([[-.1,-.02],[-.1,.04],[-.075,.058],[.17,.058],[.2,.04],[.2,-.02]],.06,'#e9ae3a','paint',0,.007);ex([[-.08,-.022],[.16,-.022],[.16,-.05],[.1,-.062],[-.02,-.062],[-.07,-.05]],.05,DK,'poly',0,.005);
  rail(-.08,.16,.066);bolts(.015,[-.07,.17],.0305);bx(.004,.02,.05,.0305,.028,.07,INK,'metal',0,.002);bx(.05,.01,.1,0,.034,.06,INK,'poly',0,.003);for(const s of[-1,1])bx(.004,.006,.16,s*.031,-.006,.05,DK,'metal',0,.002);
  cy(.026,.13,0,.016,.265,DK,'metal',20);for(let i=0;i<5;i++)for(const a of[0,1,2,3,4,5])add(rbox(.006,.012,.012,.002),INK,'rubber',mx(Math.cos(a*1.047)*.025,.016+Math.sin(a*1.047)*.025,-(.22+i*.022),0,0,a*1.047));cy(.0115,.07,0,.016,.36,MD,'steel');cy(.016,.02,0,.016,.39,INK,'metal');mz=-.4;
  ex([[.06,-.06],[.105,-.06],[.118,-.24],[.073,-.24]],.032,DK,'metal',0,.004);for(let i=0;i<5;i++)bx(.036,.004,.044,0,-.09-i*.03,.086+i*.002,MD,'metal',.07,.0015);bx(.038,.012,.052,0,-.243,.096,'#e9ae3a','paint',.07,.004);
  ex([[.15,-.05],[.19,-.05],[.215,-.13],[.18,-.135]],.03,INK,'rubber',0,.006);trig(.02,-.062);grip(-.04,-.058);
  for(const s of[-1,1]){cy(.005,.2,s*.022,.03,-.2,MD,'steel',8)}bx(.056,.1,.014,0,-.005,-.3,INK,'rubber',0,.005);bx(.05,.012,.02,0,.03,-.105,DK,'metal');
  bx(.012,.03,.012,-.032,.03,-.04,'#7fe7f0','glow',0,.002);reflex(.03,INK,'#f1e8e1');
  groove(-.08,.18,.018,.0305);tag(.13,.035,-.0305,'#19161d');tag(.13,.035,.0305,'#19161d');cx(.008,.02,-.04,.04,.09,MD,'steel',10);cx(.011,.008,-.052,.04,.09,INK,'rubber',10);for(let i=0;i<4;i++)cx(.0045,.036,0,-.1-i*.034,.09+i*.002,'#d9a441','steel',8);
  ex([[-.1,.04],[-.1,-.02],[-.125,-.015],[-.125,.03]],.05,DK,'poly',0,.004);ring(-.12,.008,.026);lamp(.14,-.012,-.036,'#ffb36b')}
 if(id=='sg'){sy=.108; // ドラム：上下二連の太い銃身と、名前どおりの円い弾倉
  ex([[-.1,-.025],[-.1,.04],[-.07,.056],[.2,.056],[.2,-.03]],.064,'#7fb0a8','paint',0,.007);ex([[-.08,-.028],[.18,-.028],[.17,-.055],[-.02,-.062],[-.07,-.05]],.052,DK,'poly',0,.005);rail(-.08,.12,.064);bolts(.01,[-.08,.18],.0325);
  cy(.02,.42,0,.03,.4,MD,'steel',20);cy(.02,.42,0,-.012,.4,DK,'metal',20);for(const f of[.26,.44,.59])bx(.05,.075,.02,0,.009,f,INK,'metal',0,.006);cy(.024,.03,0,.03,.6,INK,'metal');cy(.024,.03,0,-.012,.6,INK,'metal');mz=-.62;
  ex([[.24,-.07],[.24,-.03],[.42,-.03],[.42,-.062],[.4,-.074]],.058,LT,'paint',0,.008);for(let i=0;i<6;i++)bx(.062,.036,.008,0,-.05,.262+i*.026,DK,'rubber',0,.003);
  cx(.062,.058,0,-.09,.1,DK,'metal',28);cx(.064,.012,0,-.09,.1,'#7fb0a8','paint',28);for(const s of[-1,1]){cx(.022,.004,s*.031,-.09,.1,MD,'steel',16);for(let a=0;a<6;a++)cx(.006,.003,s*.031,-.09+Math.sin(a*1.047)*.042,.1+Math.cos(a*1.047)*.042,INK,'steel',8)}bx(.04,.03,.05,0,-.04,.1,INK,'metal');
  trig(.0,-.062);grip(-.055,-.058);
  ex([[-.1,.04],[-.29,.02],[-.31,.0],[-.31,-.085],[-.27,-.09],[-.1,-.03]],.044,LT,'paint',0,.008);bx(.05,.1,.016,0,-.04,-.317,INK,'rubber',0,.006);bx(.05,.02,.1,0,.03,-.2,'#7fb0a8','paint',-.1,.006);
  bx(.03,.008,.014,0,.064,.57,'#c8553f','paint');bx(.012,.012,.03,-.034,.03,-.03,'#ffb36b','glow',0,.002);reflex(.02,DK,'#7fb0a8');
  groove(-.08,.19,.0,.0325);bx(.006,.03,.13,-.034,.02,.1,DK,'poly',0,.002);for(let i=0;i<4;i++){cy(.0095,.05,-.043,.02,.055+i*.028,'#c8553f','paint',10);cy(.0098,.012,-.043,.02,.036+i*.028,'#d9a441','steel',10)}
  ex([[.2,.03],[.2,.058],[.52,.058],[.54,.05],[.54,.03]],.05,DK,'metal',0,.004);for(let i=0;i<9;i++)for(const s of[-1,1])bx(.004,.012,.018,s*.0252,.046,.235+i*.033,'#000','rubber',0,.002);tag(.15,.03,.0325,'#e9ae3a');ring(-.3,-.02,.024);bx(.01,.014,.02,0,.067,.5,LT,'paint',0,.003)}
 if(id=='dmr'){sy=.122; // カンナ：長い銃身に放熱板、肉抜きの銃床
  ex([[-.14,-.018],[-.14,.045],[-.11,.062],[.24,.062],[.27,.045],[.27,-.02]],.054,'#e9ddd2','paint',0,.006);ex([[-.1,-.02],[.2,-.02],[.2,-.045],[.1,-.06],[-.02,-.064],[-.09,-.05]],.048,DK,'poly',0,.005);rail(-.1,.24,.07);bolts(.02,[-.11,.02,.24],.0275);bx(.004,.02,.07,.0275,.03,.1,INK,'metal',0,.002);
  ex([[.27,-.026],[.27,.05],[.6,.04],[.62,.02],[.62,-.012],[.58,-.026]],.046,'#7fb0a8','paint',0,.006);vents(.31,11,.016,.0232,.026,.016);rail(.3,.5,.05,.018);bx(.05,.006,.26,0,-.014,.43,DK,'metal',0,.002);
  cy(.012,.24,0,.012,.73,MD,'steel');cy(.017,.1,0,.012,.83,INK,'metal',16);for(let i=0;i<4;i++)cy(.02,.006,0,.012,.795+i*.022,MD,'steel',16);mz=-.88;
  ex([[.08,-.058],[.135,-.05],[.145,-.17],[.085,-.175]],.032,DK,'metal',0,.004);for(let i=0;i<3;i++)bx(.036,.004,.05,0,-.085-i*.03,.112+i*.002,MD,'metal',.06,.0015);bx(.038,.012,.064,0,-.176,.115,'#7fb0a8','paint',.03,.004);
  trig(.02,-.064);grip(-.045,-.06);legs(.36,-.038);
  ex([[-.14,.045],[-.33,.045],[-.345,.03],[-.345,-.08],[-.31,-.09],[-.24,-.04],[-.14,-.02]],.04,'#7fb0a8','paint',0,.006,[[[-.18,.025],[-.31,.025],[-.315,-.05],[-.25,-.018],[-.18,-.004]]]);bx(.046,.13,.016,0,-.022,-.352,INK,'rubber',0,.006);bx(.034,.016,.13,0,.056,-.23,'#e9ddd2','paint',0,.006);
  bx(.02,.008,.03,-.027,.04,-.06,'#7fe7f0','glow',0,.002);reflex(.02,DK,'#7fb0a8');
  groove(-.12,.26,.004,.0275);groove(-.06,.24,.05,.0275);tag(.2,.03,-.0275,'#c8553f');tag(-.07,.01,.0275,'#e9ae3a');bx(.028,.012,.03,0,.064,-.128,INK,'metal',0,.003);for(const s of[-1,1])bx(.012,.008,.014,s*.02,.064,-.135,MD,'steel',0,.002);
  ex([[.07,-.02],[.15,-.02],[.154,-.05],[.074,-.066]],.052,'#e9ddd2','paint',0,.004);ring(-.33,.02,.022);ring(.6,-.02,0);bx(.03,.03,.1,0,.085,-.07,DK,'metal',0,.008);cy(.014,.004,0,.085,-.12,'#35506a','steel',14);cy(.014,.004,0,.085,-.02,'#8fd8ff','glow',14)}
 if(id=='sr'){sy=.1; // ハクロ：太く長い銃身、大きな制退器、望遠照準
  ex([[-.16,-.02],[-.16,.03],[-.12,.05],[.26,.05],[.29,.03],[.29,-.02]],.056,'#d99a96','paint',0,.007);ex([[-.12,-.022],[.22,-.022],[.2,-.05],[-.02,-.06],[-.1,-.05]],.048,DK,'poly',0,.005);rail(-.1,.24,.058);bolts(.012,[-.13,.26],.0285);
  cx(.007,.05,.05,.02,-.06,MD,'steel',10);add(new T.SphereGeometry(.013,12,10),INK,'rubber',mx(.078,.02,.06));bx(.004,.018,.08,.0285,.022,.06,INK,'metal',0,.002);
  ex([[.29,-.024],[.29,.04],[.56,.03],[.58,.012],[.58,-.01],[.54,-.024]],.05,LT,'paint',0,.007);for(let i=0;i<5;i++)bx(.054,.02,.02,0,.006,.33+i*.045,'#d99a96','paint',0,.004);
  cy(.0165,.4,0,.01,.78,DK,'metal',20);for(let i=0;i<6;i++)cy(.0185,.01,0,.01,.62+i*.05,MD,'steel',16);bx(.03,.05,.11,0,.01,1.0,INK,'metal',0,.008);for(let i=0;i<3;i++)for(const s of[-1,1])bx(.012,.03,.016,s*.014,.01,.965+i*.034,'#000','rubber',0,.003);mz=-1.06;
  ex([[.06,-.058],[.14,-.05],[.14,-.12],[.06,-.125]],.036,DK,'metal',0,.005);bx(.04,.012,.086,0,-.125,.1,'#d99a96','paint',0,.004);trig(.0,-.06);grip(-.06,-.056);
  ex([[-.16,.03],[-.36,.03],[-.38,.01],[-.38,-.09],[-.34,-.1],[-.3,-.06],[-.16,-.03]],.044,LT,'paint',0,.008,[[[-.2,.01],[-.32,.01],[-.33,-.04],[-.2,-.02]]]);bx(.05,.13,.018,0,-.038,-.388,INK,'rubber',0,.007);bx(.04,.03,.14,0,.05,-.26,'#d99a96','paint',0,.01);cy(.008,.07,0,-.07,-.33,MD,'steel',10);
  legs(.34,-.034);groove(-.13,.28,.0,.0285);tag(.2,.02,-.0285,'#e9ae3a');tag(.2,.02,.0285,'#19161d');for(const s of[-1,1])bx(.003,.004,.3,s*.0165,.01,.78,INK,'rubber',0,.001);bx(.004,.004,.3,0,.0265,.78,INK,'rubber',0,.001);ring(-.36,.0,.024);
  ex([[-.02,-.022],[.2,-.022],[.21,-.045],[-.01,-.058]],.054,'#d99a96','paint',0,.004);
  // 望遠照準（覗くと画面全体が照準鏡になる）
  cy(.022,.2,0,.1,.06,INK,'metal',22);cy(.031,.07,0,.1,.2,INK,'metal',22,.034);cy(.027,.05,0,.1,-.07,INK,'metal',22);cy(.029,.004,0,.1,.236,'#8fd8ff','glow',22);cy(.022,.004,0,.1,-.096,'#35506a','steel',22);
  cx(.012,.02,0,.13,.06,MD,'steel',12);cx(.012,.02,.03,.1,.06,MD,'steel',12);for(const f of[.0,.13])bx(.03,.04,.022,0,.075,f,DK,'metal',0,.005);cy(.03,.012,0,.1,.165,'#d99a96','paint',22)}
 return{o,mz,sy}}
const GUNS={};for(const k in WEAPONS){const g=gunModel(k);GUNS[k]={geo:bake(g.o),mz:g.mz,sy:g.sy}}
const charM=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.18,envMapIntensity:.7});
// 銃の材質：部品ごとの粗さと金属らしさを uv から読む
const gunM=new T.MeshStandardMaterial({vertexColors:true,envMapIntensity:1});gunM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vPm;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPm=uv;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vPm;').replace('#include <roughnessmap_fragment>','float roughnessFactor=vPm.x;').replace('#include <metalnessmap_fragment>','float glowK=step(1.5,vPm.y),metalnessFactor=vPm.y*(1.-glowK);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*glowK*2.5;')};
const xrayM=new T.MeshBasicMaterial({color:0xff4b2e,transparent:true,opacity:.6,depthFunc:T.GreaterDepth,depthWrite:false,fog:false});
// 体の材質。頂点ごとの glow で、バイザーなどを光らせる
const bodyM=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.1,envMapIntensity:.7});
bodyM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float glow;varying float vGlow;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vGlow;')};

/* ===== 人の体（assets/model。骨つきのモデルと、実際の人の動きをもとにしたアニメーション） ===== */
const BM=window.SALT_MODEL.meta,BB=(()=>{const s=atob(window.SALT_MODEL.bin),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);return u.buffer})();
const bin=(C,o,n)=>new C(BB.slice(o,o+n*C.BYTES_PER_ELEMENT));
const NBONE=BM.bones.length,FPS=BM.fps,NB=BM.body.length,boneI=n=>BM.bones.findIndex(b=>b.n==n),slot=n=>BM.body.indexOf(boneI(n)),PAR=BM.body.map(bi=>BM.body.indexOf(BM.bones[bi].p));
const REST=bin(Float32Array,BM.rest,NBONE*7),GRIP=bin(Float32Array,BM.grip,BM.fingers.length*4),IDM=new T.Matrix4();
// 原データはZが上で手前向き。ゲームはYが上で-Zが前
const CM=new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1),CQ=new T.Quaternion().setFromRotationMatrix(CM);
const INV=[...Array(NBONE)].map((_,i)=>new T.Matrix4().fromArray(bin(Float32Array,BM.inv+i*64,16)));
const BINDP=[],BINDQ=[];for(let i=0;i<NBONE;i++){const w=CM.clone().multiply(INV[i].clone().invert()),p=V(),q=new T.Quaternion();w.decompose(p,q,V());BINDP.push(p);BINDQ.push(q)}
for(const k in BM.clips){const c=BM.clips[k];c.Q=bin(Int16Array,c.q,c.n*NB*4);c.P=bin(Float32Array,c.p,c.n*3);c.T=(c.n-1)/FPS}
// 足が滑らない速さ（m/秒）。原データの足の動きから測った値
const GAIT={walk:.8,jog:4.3,sprint:6.5,sneak:.78};
const BASE={pos:(()=>{const q=bin(Int16Array,BM.pos,BM.nv*3),o=new Float32Array(BM.nv*3);for(let i=0;i<o.length;i++)o[i]=BM.lo[i%3]+(q[i]+32768)/65535*(BM.hi[i%3]-BM.lo[i%3]);return o})(),nrm:Float32Array.from(bin(Int8Array,BM.nrm,BM.nv*3),v=>v/127),skin:bin(Uint8Array,BM.skin,BM.nv*4),wgt:bin(Uint8Array,BM.wgt,BM.nv*4),mat:bin(Uint8Array,BM.mat,BM.nv),idx:bin(Uint16Array,BM.idx,BM.ni)};
const TEAMC=t=>t?['#e23b1f','#7a2a22']:['#11a3b2','#17606b'];
function charGeo(team,cls){const [tc,td]=TEAMC(team),ac='#'+new T.Color(CLASSES[cls].col).getHexString(),P=[...BASE.pos],N=[...BASE.nrm],SI=[...BASE.skin],SW=Array.from(BASE.wgt,v=>v/255),C=[],GL=new Array(BM.nv).fill(0),I=[...BASE.idx],k=new T.Color(),nm={};
 // 体：関節は濃い色、手と足先は手袋と靴の色
 const dom=i=>{let b=0;for(let j=1;j<4;j++)if(SW[i*4+j]>SW[i*4+b])b=j;return BM.bones[SI[i*4+b]].n};
 for(let i=0;i<BM.nv;i++){const n=dom(i);k.set(BASE.mat[i]?'#241d29':/^(hand|index|thumb|pinky|middle|ring|foot|ball)/.test(n)?'#2b2530':/^(Head|neck)/.test(n)?'#3a3340':/^(lowerarm|calf)/.test(n)?td:'#4a4350');C.push(k.r,k.g,k.b)}
 // 装備：ひとつの骨にだけ付く固い部品。座標は、両腕を横に広げた姿勢での位置（Yが上、-Zが前）
 const put=(bone,g,c,x,y,z,rx=0,ry=0,rz=0,glow=0)=>{g=g.index?g.toNonIndexed():g;g.applyMatrix4(mx(x,y,z,rx,ry,rz)).applyMatrix4(CM);const bi=boneI(bone),p=g.attributes.position.array,n=g.attributes.normal.array,v0=P.length/3;k.set(c);for(let i=0;i<p.length;i+=3){P.push(p[i],p[i+1],p[i+2]);N.push(n[i],n[i+1],n[i+2]);C.push(k.r,k.g,k.b);GL.push(glow);SI.push(bi,0,0,0);SW.push(1,0,0,0);I.push(v0+i/3)}};
 const sph=(r,sx=1,sy=1,sz=1)=>new T.SphereGeometry(r,18,12).scale(sx,sy,sz),big=cls=='iwato'?1.12:1;
 const SU='#3a3340',BK='#17121b',WH='#efe6df',GR='#54464f',H=cls=='hayate',M_=cls=='mihari',I_=cls=='iwato';
 // 共通：腰回りと靴
 put('spine_01',rbox(.34*big,.07,.24,.025),'#2b2530',0,1.02,0);for(const s of[-1,1])put('spine_01',rbox(.07,.1,.06,.015),GR,s*.13,1.0,-.12);put('spine_02',rbox(.3*big,.12,.2,.04),SU,0,1.17,-.01);
 for(const [s,e]of[[1,'_r'],[-1,'_l']]){put('foot'+e,rbox(.105,.09,.2,.035),'#2b2530',s*.089,.06,-.02);put('ball'+e,rbox(.1,.065,.11,.03),SU,s*.089,.04,-.15);put('foot'+e,rbox(.11,.03,.08,.01),tc,s*.089,.11,.0)}
 if(H){ // ハヤテ：軽装。ゴーグル、長い襟巻き、左腕にフックの射出機
  put('Head',sph(.116,1,.95,1.08),SU,0,1.71,.015);put('Head',rbox(.2,.05,.12,.02),tc,0,1.755,.0,.12);put('Head',rbox(.19,.05,.06,.022),BK,0,1.69,-.1);for(const s of[-1,1])put('Head',cyl(.03,.03,14),ac,s*.045,1.69,-.125,Math.PI/2,0,0,2.4);put('Head',rbox(.215,.02,.2,.008),ac,0,1.69,.0);
  put('Head',rbox(.13,.06,.09,.03),td,0,1.62,-.075);put('neck_01',rbox(.2,.07,.19,.03),ac,0,1.55,-.005);put('spine_03',rbox(.09,.3,.03,.012),ac,-.07,1.36,.13,.12,0,.1);put('spine_03',rbox(.08,.4,.03,.012),ac,.03,1.3,.15,.2,0,-.06);
  put('spine_03',rbox(.31,.17,.11,.04),tc,0,1.37,-.08,-.12);put('spine_03',rbox(.12,.05,.03,.01),WH,-.07,1.4,-.14,-.12);put('spine_03',rbox(.2,.14,.07,.03),SU,0,1.33,.12);for(const s of[-1,1])put('spine_03',cyl(.028,.1,12),tc,s*.06,1.3,.165);
  for(const [s,e]of[[1,'_r'],[-1,'_l']]){put('upperarm'+e,sph(.06,1.2,.8,1),tc,s*.23,1.47,0);put('lowerarm'+e,cyl(.043,.1,14),WH,s*.6,1.441,0,0,0,Math.PI/2);put('thigh'+e,rbox(.02,.26,.07,.008),ac,s*.15,.7,0);put('calf'+e,rbox(.1,.1,.065,.03),tc,s*.089,.5,-.055,.1);put('calf'+e,rbox(.02,.22,.05,.008),ac,s*.135,.3,0)}
  put('lowerarm_l',rbox(.14,.07,.08,.02),SU,-.56,1.49,0);put('lowerarm_l',cyl(.022,.12,12),'#8d8891',-.6,1.5,0,0,0,Math.PI/2);put('lowerarm_l',new T.ConeGeometry(.026,.06,4),ac,-.69,1.5,0,0,0,Math.PI/2,1.2);put('pelvis',rbox(.09,.12,.06,.02),td,.17,.9,.01)}
 if(M_){ // ミハリ：頭巾のような兜に大小のレンズ、背中にアンテナと皿、左肩に覆い
  put('Head',sph(.12,1,1.05,1.14),tc,0,1.705,.02);put('Head',rbox(.2,.16,.1,.04),td,0,1.66,.07,.25);put('Head',rbox(.17,.1,.08,.03),BK,0,1.685,-.085);put('Head',cyl(.038,.04,18),SU,.035,1.7,-.12,Math.PI/2);put('Head',cyl(.028,.012,18),ac,.035,1.7,-.142,Math.PI/2,0,0,3);
  put('Head',cyl(.016,.03,12),SU,-.05,1.675,-.12,Math.PI/2);put('Head',cyl(.011,.01,12),ac,-.05,1.675,-.137,Math.PI/2,0,0,3);put('Head',rbox(.12,.06,.09,.03),td,0,1.615,-.07);for(const s of[-1,1])put('Head',rbox(.03,.08,.07,.012),SU,s*.125,1.7,.02);put('Head',cyl(.007,.16,8),ac,-.13,1.8,.03,.15);
  put('spine_03',rbox(.33,.19,.12,.04),tc,0,1.36,-.085,-.12);put('spine_03',rbox(.1,.06,.03,.01),ac,.08,1.38,-.15,-.12,0,0,1.5);put('spine_03',rbox(.26,.28,.12,.04),td,0,1.33,.14);put('spine_03',cyl(.012,.5,8),SU,.09,1.62,.19);put('spine_03',cyl(.075,.02,18,.03),WH,.09,1.87,.19,-.5);put('spine_03',sph(.014),ac,.09,1.885,.175,0,0,0,3);put('spine_03',rbox(.08,.12,.05,.015),ac,-.07,1.32,.215,0,0,0,.8);
  put('upperarm_l',rbox(.2,.035,.26,.015),td,-.27,1.5,0,0,0,.25);put('upperarm_l',rbox(.16,.03,.22,.012),tc,-.3,1.47,0,0,0,.5);put('upperarm_r',sph(.065,1.2,.85,1),tc,.235,1.465,0);
  for(const [s,e]of[[1,'_r'],[-1,'_l']]){put('lowerarm'+e,cyl(.046,.14,14),WH,s*.57,1.441,0,0,0,Math.PI/2);put('thigh'+e,rbox(.07,.16,.11,.02),GR,s*.165,.72,0);put('calf'+e,rbox(.1,.12,.07,.03),tc,s*.089,.5,-.055,.1);put('calf'+e,rbox(.085,.2,.05,.02),WH,s*.089,.3,-.05,-.08)}
  put('lowerarm_l',rbox(.11,.015,.075,.006),BK,-.57,1.49,0);put('lowerarm_l',rbox(.09,.004,.06,.002),ac,-.57,1.499,0,0,0,0,1.6);put('pelvis',rbox(.1,.13,.07,.02),td,-.17,.9,.01)}
 if(I_){ // イワト：重装。大きな肩当て、厚い胸甲、背中の防壁発生機、左腕の盾
  put('Head',sph(.125,1.04,1.02,1.1),tc,0,1.705,.012);put('Head',rbox(.22,.035,.11,.012),BK,0,1.695,-.08);put('Head',rbox(.2,.012,.03,.005),ac,0,1.695,-.135,0,0,0,2.4);put('Head',rbox(.17,.09,.11,.035),td,0,1.625,-.07);put('Head',rbox(.05,.06,.27,.018),ac,0,1.83,.02);for(const s of[-1,1])put('Head',rbox(.035,.1,.11,.015),SU,s*.125,1.67,-.01);
  put('neck_01',rbox(.27,.09,.22,.035),td,0,1.54,.01);put('spine_03',rbox(.42,.24,.16,.05),tc,0,1.36,-.09,-.12);put('spine_03',rbox(.26,.1,.05,.015),WH,0,1.4,-.175,-.12);put('spine_03',rbox(.1,.05,.05,.012),ac,0,1.31,-.17,-.12,0,0,1.5);put('spine_02',rbox(.36,.1,.16,.04),td,0,1.2,-.07);
  put('spine_03',rbox(.36,.34,.16,.05),td,0,1.34,.16);for(const s of[-1,1]){put('spine_03',cyl(.05,.16,16),SU,s*.1,1.42,.25);put('spine_03',cyl(.04,.02,16),ac,s*.1,1.51,.25,0,0,0,2.2)}
  for(const [s,e]of[[1,'_r'],[-1,'_l']]){put('upperarm'+e,rbox(.2,.12,.2,.05),tc,s*.27,1.49,0,0,0,s*-.2);put('upperarm'+e,rbox(.16,.03,.17,.012),WH,s*.28,1.555,0,0,0,s*-.2);put('upperarm'+e,cyl(.058,.12,14),SU,s*.38,1.441,0,0,0,Math.PI/2);put('lowerarm'+e,cyl(.056,.17,14),tc,s*.57,1.441,0,0,0,Math.PI/2);
   put('thigh'+e,rbox(.09,.2,.13,.03),td,s*.165,.72,0);put('calf'+e,rbox(.125,.15,.09,.035),tc,s*.089,.5,-.06,.1);put('calf'+e,rbox(.11,.24,.07,.03),WH,s*.089,.29,-.055,-.08);put('foot'+e,rbox(.125,.06,.1,.02),td,s*.089,.1,-.03)}
  put('lowerarm_l',rbox(.24,.02,.2,.01),tc,-.56,1.5,0);put('lowerarm_l',rbox(.2,.008,.03,.003),ac,-.56,1.513,0,0,0,0,1.4);put('pelvis',rbox(.1,.14,.08,.02),SU,.19,.9,.01)}
 const g=new T.BufferGeometry(),f=(a,n)=>new T.Float32BufferAttribute(a,n);g.setAttribute('position',f(P,3));g.setAttribute('normal',f(N,3));g.setAttribute('color',f(C,3));g.setAttribute('glow',f(GL,1));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',f(SW,4));g.setIndex(I);return g}
const CG={};
function makeChar(a){const geo=CG[a.team+a.cls]||(CG[a.team+a.cls]=charGeo(a.team,a.cls)),m={root:new T.Group(),x:[],ph:rnd(1),tw:0,air:0,sl:0,low:0,back:false,lq:null};
 const bones=BM.bones.map((b,i)=>{const o=new T.Bone();o.position.fromArray(REST,i*7);o.quaternion.fromArray(REST,i*7+3);return o});BM.bones.forEach((b,i)=>{if(b.p>=0)bones[b.p].add(bones[i])});BM.fingers.forEach((bi,j)=>bones[bi].quaternion.fromArray(GRIP,j*4));
 const arm=new T.Group();arm.matrixAutoUpdate=false;arm.matrix.copy(CM);arm.add(bones[0]);m.root.add(arm);const sk=new T.Skeleton(bones,INV);m.bones=BM.body.map(i=>bones[i]);
 const skin=mat=>{const s=new T.SkinnedMesh(geo,mat);s.bind(sk,IDM);s.frustumCulled=false;m.root.add(s);return s};m.body=skin(bodyM);m.body.castShadow=true;const xr=skin(xrayM);xr.visible=false;xr.renderOrder=5;m.x.push(xr);
 m.gun=new T.Mesh(GUNS[a.w[0].id].geo,gunM);m.gun.castShadow=true;const gx=new T.Mesh(m.gun.geometry,xrayM);gx.visible=false;gx.renderOrder=5;m.gun.add(gx);m.x.push(gx);m.root.add(m.gun);
 if(!a.team&&!a.me){const s=new T.Sprite(new T.SpriteMaterial({map:tex(256,g=>{g.textAlign='center';g.font='900 46px "Zen Kaku Gothic New",sans-serif';g.lineWidth=8;g.strokeStyle='rgba(20,50,60,.8)';g.strokeText(a.name,128,150);g.fillStyle='#7ff1f8';g.fillText(a.name,128,150);g.beginPath();g.moveTo(108,175);g.lineTo(148,175);g.lineTo(128,198);g.fill()},false),depthTest:false,transparent:true,sizeAttenuation:false,fog:false}));s.scale.set(.13,.13,1);s.position.y=2.15;s.renderOrder=9;m.root.add(s);m.tag=s}
 const sc={hayate:.95,mihari:1,iwato:1.09}[a.cls];m.root.scale.set(sc,1,sc);scene.add(m.root);return m}

/* ===== 体の動き ===== */
// 1. 歩く、走る、しゃがむなどの動きを速さに合わせて混ぜる　2. 腰をひねって進む向きへ足を向ける　3. 背骨を曲げて上下を狙う　4. 両手を銃に合わせる
const Q4=()=>new T.Quaternion(),LQ=[...Array(NB)].map(Q4),WQ=[...Array(NB)].map(Q4),WP=[...Array(NB)].map(()=>V()),LP=BM.body.map(bi=>V().fromArray(REST,bi*7)),LEN=LP.map(p=>p.length()),DEL=new Array(NB).fill(null),ACC=new Float32Array(NB*4),accP=V();let accW=0;
const SL={};for(const n of['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'])SL[n]=slot(n);
const BQ=BM.body.map(bi=>BINDQ[bi]),BP=BM.body.map(bi=>BINDP[bi]),BAX=BM.body.map((bi,k)=>{const c=PAR.indexOf(k);return c<0?V(0,1,0):BP[c].clone().sub(BP[k]).normalize()});
for(const [k,c]of[['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r'],['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r']])BAX[SL[k]].copy(BP[SL[c]]).sub(BP[SL[k]]).normalize();
function clipAdd(name,t,w,loop=1){if(w<.002)return;const c=BM.clips[name],n=c.n-1,A=c.Q;let f=t*FPS;f=loop?((f%n)+n)%n:clamp(f,0,n-.001);const i=f|0,u=f-i,h=1-u,o0=i*NB*4,o1=o0+NB*4;
 for(let k=0;k<NB*4;k+=4){const a=o0+k,b=o1+k;let x=A[a],y=A[a+1],z=A[a+2],s=A[a+3];const g=x*A[b]+y*A[b+1]+z*A[b+2]+s*A[b+3]<0?-u:u;x=x*h+A[b]*g;y=y*h+A[b+1]*g;z=z*h+A[b+2]*g;s=s*h+A[b+3]*g;const q=accW&&ACC[k]*x+ACC[k+1]*y+ACC[k+2]*z+ACC[k+3]*s<0?-w:w;ACC[k]+=x*q;ACC[k+1]+=y*q;ACC[k+2]+=z*q;ACC[k+3]+=s*q}
 const P=c.P,p=i*3;accP.x+=w*(P[p]*h+P[p+3]*u);accP.y+=w*(P[p+1]*h+P[p+4]*u);accP.z+=w*(P[p+2]*h+P[p+5]*u);accW+=w}
function clipEnd(){for(let k=0;k<NB;k++)LQ[k].set(ACC[k*4],ACC[k*4+1],ACC[k*4+2],ACC[k*4+3]).normalize();LP[SL.pelvis].copy(accP).divideScalar(accW);ACC.fill(0);accW=0;accP.set(0,0,0)}
const _a=Q4(),_b=Q4(),_d1=V(),_e1=V(),_f1=V(),_g1=V(),AX=V(1,0,0),AY=V(0,1,0),AZ=V(0,0,1);
// 骨を親から順にたどって、体の中での向きと位置を出す。DEL に回転を入れた骨は、その分だけ余計に回す
function fk(){for(let k=0;k<NB;k++){const p=PAR[k];if(p<0){WQ[k].copy(CQ).multiply(LQ[k]);WP[k].copy(LP[k]).applyQuaternion(CQ)}else{const D=DEL[k];if(D){_a.copy(WQ[p]).invert();LQ[k].premultiply(_b.copy(_a).multiply(D).multiply(WQ[p]))}WQ[k].multiplyQuaternions(WQ[p],LQ[k]);WP[k].copy(LP[k]).applyQuaternion(WQ[p]).add(WP[p])}}}
const setW=(k,q)=>{LQ[k].copy(WQ[PAR[k]]).invert().multiply(q);WQ[k].copy(q)};
const point=(k,c,dir)=>{setW(k,_a.setFromUnitVectors(BAX[k],dir).multiply(BQ[k]));WP[c].copy(WP[k]).addScaledVector(dir,LEN[c])};
// 2本の骨（上腕と前腕、ももとすね）で、先端を目標に届かせる。pole はひじやひざを向けたい方向
function ik2(a,b,c,H,pole){const S=WP[a],l1=LEN[b],l2=LEN[c];_d1.subVectors(H,S);const L=_d1.length()||1,Lc=clamp(L,Math.abs(l1-l2)+.02,l1+l2-.004);_d1.divideScalar(L);const ca=(l1*l1+Lc*Lc-l2*l2)/(2*l1*Lc),sa=Math.sqrt(Math.max(0,1-ca*ca));
 _e1.copy(pole).addScaledVector(_d1,-pole.dot(_d1)).normalize();_f1.copy(_d1).multiplyScalar(ca).addScaledVector(_e1,sa);point(a,b,_f1);_g1.copy(S).addScaledVector(_d1,Lc).sub(WP[b]).normalize();point(b,c,_g1)}
// 手の向き：右手は銃把を握り、左手は銃身を下から支える
const RGRIP=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,-1),V(1,0,0),V(0,-1,0))).multiply(new T.Quaternion()),LGRIP=new T.Quaternion().setFromAxisAngle(AZ,Math.PI);
const HR=RGRIP.clone().multiply(BQ[SL.hand_r]),HL=new T.Quaternion().setFromAxisAngle(AY,-.5).multiply(LGRIP).multiply(BQ[SL.hand_l]);
const GQ=Q4(),GP=V(),_h=V(),_t=V(),PR=V(.5,-.8,.35).normalize(),PL=V(-.6,-.75,.2).normalize(),KN=V(0,.3,-1).normalize(),DTW=Q4(),DS=Q4(),DN=Q4(),DH=Q4(),DPV=Q4(),_e=new T.Euler();
const ARMS=['upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'].map(n=>slot(n)),UP=['spine_01','spine_02','spine_03','neck_01','Head'].map(n=>slot(n));
function pose(a,dt){const m=a.m,R=m.root,vx=a.vel.x,vz=a.vel.z;DEL.fill(null);
 if(!a.alive){a.anim+=dt;if(!a.ground||a.pos.y>0){a.vel.x*=.95;a.vel.z*=.95;a.vel.y-=19*dt;moveBody(a,dt)}R.position.copy(a.pos);if(a.rt<1.2&&!a.me)R.position.y-=(1.2-a.rt)*.6;
  clipAdd('death',a.anim*1.3,1,0);clipEnd();smooth(m,dt,14);fk();GQ.copy(WQ[SL.hand_r]).multiply(_a.copy(HR).invert());GP.set(0,-.07,.05).applyQuaternion(GQ).negate().add(WP[SL.hand_r]);write(m);m.x.forEach(x=>x.visible=false);if(m.tag)m.tag.visible=false;return}
 const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),sp=Math.hypot(vx,vz),fw=-(vx*sn+vz*cs),rt=vx*cs-vz*sn,c=clamp((1.8-a.h)/.65,0,1),d=W_(a).d;
 R.position.set(a.pos.x,a.pos.y+a.eyeOff,a.pos.z);R.rotation.y=a.yaw;
 // 進む向き：後ろへ動くときは、前向きの動きを逆再生する
 let th=sp>.4?Math.atan2(rt,fw):0;m.back=Math.abs(th)>(m.back?1.5:1.95);if(m.back)th-=Math.sign(th)*Math.PI;m.tw=damp(m.tw,clamp(th,-1.15,1.15)*clamp(sp/2,0,1),9,dt);
 const airT=!a.ground&&!a.slide?1:0,slT=a.slide&&a.ground?1:0;m.air=damp(m.air,airT,airT?10:16,dt);m.sl=damp(m.sl,slT,12,dt);
 const wA=m.air*(1-m.sl),wS=m.sl,wG=(1-m.air)*(1-m.sl),wSt=wG*(1-c),wCr=wG*c,t0=now+a.phase;
 // 立ち：止まる、歩く、小走り、全力
 const fwdK=m.back?0:clamp(1.4-Math.abs(th),0,1),wk=sp<GAIT.walk?sp/GAIT.walk:sp<GAIT.jog?1-(sp-GAIT.walk)/(GAIT.jog-GAIT.walk):0,sr=clamp((sp-GAIT.jog)/(GAIT.sprint-GAIT.jog),0,1)*fwdK,jg=sp<GAIT.walk?0:(sp<GAIT.jog?(sp-GAIT.walk)/(GAIT.jog-GAIT.walk):1)-sr,id=sp<GAIT.walk?1-wk:0,sk=clamp(sp/GAIT.sneak,0,1);
 const C_=BM.clips,vn=wSt*(wk*GAIT.walk+jg*GAIT.jog+sr*GAIT.sprint)+wCr*sk*GAIT.sneak,fq=wSt*(wk/C_.walk.T+jg/C_.jog.T+sr/C_.sprint.T)+wCr*sk/C_.sneak.T;
 if(vn>.01)m.ph=(m.ph+dt*fq/(wSt*(wk+jg+sr)+wCr*sk||1)*clamp(sp/(vn/(wSt*(wk+jg+sr)+wCr*sk||1)),.5,1.8)*(m.back?-1:1)+1)%1;
 const at=n=>(m.ph+C_[n].lead)*C_[n].T;
 clipAdd('aim',t0,wSt*id);clipAdd('walk',at('walk'),wSt*wk);clipAdd('jog',at('jog'),wSt*jg);clipAdd('sprint',at('sprint'),wSt*sr);clipAdd('crouch',t0,wCr*(1-sk));clipAdd('sneak',at('sneak'),wCr*sk);clipAdd('air',t0,wA);clipAdd('sit',t0,wS);clipEnd();smooth(m,dt,22);
 // 撃たれたときの身じろぎ（上半身だけ）
 const ht=now-a.hurtT;if(ht<.4){const hc=C_.hit,f=clamp(ht*FPS,0,hc.n-1.001),i=f|0,w=.75*(1-ht/.4);for(const k of UP){_a.set(hc.Q[(i*NB+k)*4],hc.Q[(i*NB+k)*4+1],hc.Q[(i*NB+k)*4+2],hc.Q[(i*NB+k)*4+3]).normalize();LQ[k].slerp(_a,w)}}
 // 腰のひねりと、狙う上下の角度。滑走中は腰を落として後ろへ倒す
 const p=a.pitch,tw=m.tw;DPV.setFromEuler(_e.set(wS*.55,-tw,0,'YXZ'));DEL[SL.pelvis]=DPV;DS.setFromEuler(_e.set(p*.2-wS*.1,tw/3,0,'YXZ'));DEL[SL.spine_01]=DEL[SL.spine_02]=DEL[SL.spine_03]=DS;DN.setFromAxisAngle(AX,p*.12);DEL[SL.neck_01]=DN;DH.setFromAxisAngle(AX,p*.22-wS*.2);DEL[SL.Head]=DH;
 if(wS>.01){_a.copy(CQ).multiply(LQ[SL.root]).invert();LP[SL.pelvis].add(_t.set(0,-.3*wS,.12*wS).applyQuaternion(_a))}
 fk();
 // 銃の位置：肩の間を基準に、狙う角度で回す。走るときや回復中は下げる
 const firing=now-a.fireT<.5,lowT=a.hol||a.healT>0||a.climbing||a.zip||(sp>5.3&&!firing&&!m.back)?1:0;m.low=damp(m.low,lowT,lowT?8:14,dt);const lw=m.low,rl=a.rel>0?Math.sin(clamp(1-a.rel/d.rel,0,1)*Math.PI):0,kick=Math.max(0,.08-(now-a.fireT))/.08;
 _h.copy(WP[SL.upperarm_l]).add(WP[SL.upperarm_r]).multiplyScalar(.5);GQ.setFromEuler(_e.set(p*(1-lw*.7)-lw*.75+rl*.45+kick*.04,lw*.7+rl*.25,-rl*.5-lw*.2,'YXZ'));
 GP.set(.12-lw*.1,-.115-lw*.14-rl*.03,-.2+lw*.06+kick*.025).applyQuaternion(_b.setFromAxisAngle(AX,p*(1-lw*.5))).add(_h);m.gun.visible=!a.hol;
 _t.set(.012,-.075,.055).applyQuaternion(GQ).add(GP);ik2(SL.upperarm_r,SL.lowerarm_r,SL.hand_r,_t,PR);setW(SL.hand_r,_a.copy(GQ).multiply(HR));
 const mz=GUNS[W_(a).id].mz;_t.set(-.015,-.06+(a.hol?-.2:0)-rl*.16,mz*.42+rl*.16).applyQuaternion(GQ).add(GP);ik2(SL.upperarm_l,SL.lowerarm_l,SL.hand_l,_t,PL);setW(SL.hand_l,_a.copy(GQ).multiply(HL));
 // 滑走中の足：片足を前へ伸ばし、もう片方はひざを立てる
 if(wS>.02){for(const [e,x,y,z]of[['_l',-.1,.1,-.92],['_r',.13,.07,-.5]]){const f=SL['foot'+e];_t.set(x,y,z).lerp(WP[f],1-wS);ik2(SL['thigh'+e],SL['calf'+e],f,_t,KN);setW(f,_a.setFromAxisAngle(AX,.5*wS).multiply(BQ[f]))}}
 for(const k of ARMS)m.lq[k].copy(LQ[k]);write(m);const vis=a.team!=me.team&&a.scanT>now;for(const x of m.x)x.visible=vis;if(m.tag)m.tag.visible=!G.demo}
// 急な切り替わりをなめらかにつなぐ
function smooth(m,dt,k){if(!m.lq){m.lq=LQ.map(q=>q.clone());m.lp=LP[SL.pelvis].clone();return}const u=1-Math.exp(-k*dt);for(let i=0;i<NB;i++)LQ[i].copy(m.lq[i].slerp(LQ[i],u));LP[SL.pelvis].copy(m.lp.lerp(LP[SL.pelvis],u))}
function write(m){for(let k=0;k<NB;k++)m.bones[k].quaternion.copy(LQ[k]);m.bones[SL.pelvis].position.copy(LP[SL.pelvis]);m.gun.position.copy(GP);m.gun.quaternion.copy(GQ)}
