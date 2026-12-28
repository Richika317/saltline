'use strict';{
const $=i=>document.getElementById(i),T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z);
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ===== データ ===== */
const WEAPONS={
 ar:{name:'ツムジ',type:'アサルト',info:'中距離の万能型。連射で押し切る。',dmg:18,rpm:690,mag:28,rel:1.9,spread:2.2,ads:.22,kick:.62,side:.22,fov:.72,move:.95,far:[35,70,.75],head:1.75,auto:1,range:[8,28]},
 smg:{name:'ミゾレ',type:'SMG',info:'近距離で最速。動きながら撃てる。',dmg:14,rpm:960,mag:30,rel:1.6,spread:2.6,ads:.75,kick:.42,side:.3,fov:.82,move:1,far:[16,40,.6],head:1.5,auto:1,range:[4,14]},
 sg:{name:'ドラム',type:'ショットガン',info:'懐に入れば2発で倒せる。',dmg:11,pel:10,rpm:105,mag:6,rel:2.3,spread:3.3,ads:2.5,kick:3.2,side:.5,fov:.86,move:1,far:[8,22,.35],head:1.25,range:[2,8]},
 dmr:{name:'カンナ',type:'マークスマン',info:'1発が重い単発銃。中〜遠距離向き。',dmg:43,rpm:250,mag:12,rel:2.1,spread:2.4,ads:.05,kick:1.6,side:.3,fov:.5,move:.93,far:[60,95,.85],head:1.9,range:[16,45]},
 sr:{name:'ハクロ',type:'スナイパー',info:'頭に当てれば一撃。スコープ付き。',dmg:115,rpm:48,mag:4,rel:2.9,spread:5,ads:0,kick:4.5,side:.6,fov:.24,move:.9,far:[90,120,1],head:2.05,scope:1,range:[24,60]}};
const CLASSES={
 hayate:{name:'ハヤテ',sub:'機動役。フックで飛び込む。',q:'フック',z:'疾風',qcd:13,zneed:1300,col:0xf2b632,ztext:'疾風　移動とリロードが加速'},
 mihari:{name:'ミハリ',sub:'索敵役。壁越しに敵を見る。',q:'探知波',z:'千里眼',qcd:20,zneed:1500,col:0xc6e04a,ztext:'千里眼　敵を常時表示'},
 iwato:{name:'イワト',sub:'防衛役。弾を防ぐ壁を張る。',q:'防壁',z:'塩の雨',qcd:24,zneed:1700,col:0xb58cf0,ztext:'塩の雨　着弾まで離れて'}};
const DIFF={easy:{name:'やさしい',react:.62,err:4.6,turn:4.5,dmg:.6},normal:{name:'ふつう',react:.4,err:3,turn:7,dmg:.8},hard:{name:'つよい',react:.23,err:1.8,turn:11,dmg:1}};
const NAMES=['シオン','ガク','ミナト','レンゲ','トウヤ','クルミ','アサギ','ジン','ナギ','ホタル','カイリ'];
// 操作：[id, 表示名, 初期キー, Apex配置のキー]
const ACT=[['fwd','前進',['KeyW','ArrowUp']],['back','後退',['KeyS','ArrowDown']],['left','左へ',['KeyA','ArrowLeft']],['right','右へ',['KeyD','ArrowRight']],['sprint','ダッシュ',['ShiftLeft','']],['jump','ジャンプ・壁登り（長押し）',['Space','']],['crouch','しゃがみ・スライディング（長押し）',['KeyC',''],['ControlLeft','']],['crouchT','しゃがみ・スライディング（切り替え）',['',''],['KeyC','']],['fire','撃つ',['Mouse0','']],['ads','狙う（長押し）',['Mouse2','']],['adsT','狙う（切り替え）',['','']],['reload','リロード',['KeyR','']],['w1','メイン武器',['Digit1','']],['w2','サブ武器',['Digit2','']],['holster','武器をしまう・取り出す',['Digit3','']],['next','武器を持ち替える',['WheelUp','WheelDown']],['q','固有アビリティ',['KeyQ','']],['z','アルティメット',['KeyZ','']],['nade','グレネード',['KeyG','']],['heal','シールド回復',['Digit4','']],['melee','格闘',['KeyV','']],['use','ジップラインに乗る',['KeyE','']],['score','スコア表（長押し）',['Tab','']]];
const binds=apex=>Object.fromEntries(ACT.map(([k,,x,y])=>[k,[...(apex&&y||x)]]));
const CODES={Space:'Space',Tab:'Tab',ShiftLeft:'左Shift',ShiftRight:'右Shift',ControlLeft:'左Ctrl',ControlRight:'右Ctrl',AltLeft:'左Alt',AltRight:'右Alt',Enter:'Enter',CapsLock:'CapsLock',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Mouse0:'左クリック',Mouse1:'ホイール押し',Mouse2:'右クリック',Mouse3:'マウス4',Mouse4:'マウス5',WheelUp:'ホイール上',WheelDown:'ホイール下',Backquote:'半角/全角',Minus:'-',Equal:'^',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:':',BracketLeft:'@',BracketRight:'['};
const codeName=c=>!c?'':CODES[c]||c.replace(/^Key|^Digit/,'').replace(/^Numpad/,'テンキー');
const keyOf=k=>{const v=S.b[k].filter(Boolean);return v.length?codeName(v[0]):'未設定'};
let S={cls:'hayate',w1:'ar',w2:'sg',size:'6',diff:'normal',asens:5,dpi:800,adsMul:1,raw:true,inv:false,fs:true,afov:90,vol:.6,bgm:.35,q:1,b:binds()};
try{const o=JSON.parse(localStorage.getItem('saltline')||'{}');for(const k in S)if(k!='b'&&typeof o[k]===typeof S[k])S[k]=o[k];if(o.b)for(const k in S.b)if(Array.isArray(o.b[k]))S.b[k]=[0,1].map(i=>typeof o.b[k][i]=='string'?o.b[k][i]:'');
 // 旧版の設定を引き継ぐ
 if(o.b&&!o.b.holster&&Object.keys(o.b).some(k=>Array.isArray(o.b[k])&&o.b[k].includes('Digit3')))S.b.holster=['','']; // あとから増えた操作が、割り当て済みのキーと重ならないようにする
 if(o.asens===undefined&&o.sens>0&&o.sens!=1)S.asens=+(o.sens*5.47).toFixed(2);if(o.afov===undefined&&o.fov>0&&o.fov!=100)S.afov=clamp(Math.round(2*Math.atan(Math.tan(o.fov*Math.PI/360)*.75)*180/Math.PI),70,110)}catch(e){}
if(!CLASSES[S.cls])S.cls='hayate';if(!WEAPONS[S.w1])S.w1='ar';if(!WEAPONS[S.w2])S.w2='sg';if(!DIFF[S.diff])S.diff='normal';if(!+S.size)S.size='6';
const save=()=>{try{localStorage.setItem('saltline',JSON.stringify(S))}catch(e){}};

/* ===== 描画の土台 ===== */
const ren=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=.92;ren.autoClear=false;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(70,1,.08,900);cam.rotation.order='YXZ';
const vmScene=new T.Scene(),vmCam=new T.PerspectiveCamera(56,1,.01,10);
scene.fog=new T.Fog(0xf0c3bb,70,420);
const SUN=V(-.55,.62,.42).normalize();
const sun=new T.DirectionalLight(0xffe3c4,3.1);sun.position.copy(SUN).multiplyScalar(90);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-56,right:56,top:46,bottom:-46,near:10,far:180});sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;scene.add(sun);
scene.add(new T.HemisphereLight(0xcfe3ee,0xe0a9a0,.75));
const vs=new T.DirectionalLight(0xffe3c4,2.6);vs.position.set(-1,2,1.5);vmScene.add(vs,new T.HemisphereLight(0xdfeaf0,0xc98f8a,1.1));
const sky=new T.Mesh(new T.SphereGeometry(700,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:SUN},t:{value:0}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 s;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n(p);p=p*2.1+3.;a*=.5;}return r;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.93,.56,.5),vec3(.86,.68,.64),smoothstep(0.,.1,y));c=mix(c,vec3(.33,.58,.66),smoothstep(.06,.42,y));c=mix(c,vec3(.12,.34,.47),smoothstep(.4,1.,y));
if(v.y>.01){vec2 p=v.xz/(v.y+.12)*1.3+t*.004;float k=smoothstep(.5,.78,fb(p));c=mix(c,mix(vec3(.98,.78,.72),vec3(1.,.95,.9),fb(p*2.)),k*smoothstep(.02,.2,v.y)*.85);}
float q=max(dot(v,s),0.);c+=vec3(1.,.7,.45)*(pow(q,900.)*6.+pow(q,24.)*.28);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));sky.frustumCulled=false;
{const p=new T.PMREMGenerator(ren),s=new T.Scene();s.add(sky);const e=p.fromScene(s,.02,.1,1000).texture;scene.environment=e;vmScene.environment=e}scene.add(sky);

/* ===== テクスチャ ===== */
function tex(n,fn,rep=true){const c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
const grain=(g,n,a,k=1)=>{const d=g.getImageData(0,0,n,n);for(let i=0;i<d.data.length;i+=4){const r=(Math.random()-.5)*a;for(let j=0;j<3;j++)d.data[i+j]+=r*k}g.putImageData(d,0,0)};
const blot=(g,n,c,k,r)=>{for(let i=0;i<k;i++){const x=rnd(n),y=rnd(n),q=rnd(r*.3,r);for(const ox of[-n,0,n])for(const oy of[-n,0,n]){const G=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,q);G.addColorStop(0,c);G.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=G;g.fillRect(0,0,n,n)}}};
const tSalt=tex(512,(g,n)=>{ // 塩の結晶でできた亀甲模様
 const C=7,P=[];for(let i=0;i<C*C;i++)P.push([rnd(.15,.85),rnd(.15,.85),rnd(-6,6)]);const d=g.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*C+Math.sin(y*.09)*.03,v=y/n*C+Math.sin(x*.07)*.03,a=Math.floor(u),b=Math.floor(v);let m=9,s=9,w=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const p=P[((b+j+C)%C)*C+(a+i+C)%C],e=Math.hypot(a+i+p[0]-u,b+j+p[1]-v);if(e<m){s=m;m=e;w=p[2]}else if(e<s)s=e}
 const r=s-m,k=r<.05?1:r<.13?1-(r-.05)/.08:0,o=(y*n+x)*4,z=(Math.random()-.5)*9+w;d.data[o]=214+k*32+z;d.data[o+1]=190+k*48+z;d.data[o+2]=184+k*48+z;d.data[o+3]=255}g.putImageData(d,0,0);blot(g,n,'rgba(214,140,140,.16)',7,130)});
const tConc=tex(512,(g,n)=>{g.fillStyle='#e6ddd6';g.fillRect(0,0,n,n);blot(g,n,'rgba(120,90,80,.12)',16,110);blot(g,n,'rgba(255,255,255,.18)',12,90);grain(g,n,16);g.strokeStyle='rgba(80,55,55,.5)';g.lineWidth=3;g.strokeRect(0,0,n,n);g.fillStyle='rgba(70,45,45,.5)';for(const x of[60,452])for(const y of[60,452]){g.beginPath();g.arc(x,y,7,0,7);g.fill()}g.fillStyle='rgba(130,70,50,.13)';for(let i=0;i<18;i++)g.fillRect(rnd(n),0,rnd(2,8),rnd(60,300))});
const tCorr=tex(256,(g,n)=>{for(let x=0;x<n;x++){const s=Math.sin(x/n*Math.PI*16),c=200+s*42|0;g.fillStyle=`rgb(${c},${c},${c})`;g.fillRect(x,0,1,n)}blot(g,n,'rgba(110,60,40,.28)',6,50);grain(g,n,12)});
const tMetal=tex(256,(g,n)=>{g.fillStyle='#d6d2d0';g.fillRect(0,0,n,n);blot(g,n,'rgba(90,60,50,.18)',8,80);grain(g,n,12);g.strokeStyle='rgba(50,35,40,.6)';g.lineWidth=2;g.strokeRect(1,1,n-2,n-2);g.fillStyle='rgba(50,35,40,.55)';for(let i=12;i<n;i+=33)for(const y of[10,n-10]){g.beginPath();g.arc(i,y,2.6,0,7);g.fill()}});
const tGrate=tex(256,(g,n)=>{g.fillStyle='#a9a2a3';g.fillRect(0,0,n,n);g.strokeStyle='#6f666b';g.lineWidth=5;for(let i=-n;i<n*2;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i+n,n);g.moveTo(i+n,0);g.lineTo(i,n);g.stroke()}grain(g,n,14)});
const mat=(m,s,o={})=>Object.assign(new T.MeshStandardMaterial({map:m,bumpMap:m,bumpScale:2,vertexColors:true,roughness:.85,metalness:0,envMapIntensity:.45,...o}),{uvs:s});
const M={salt:mat(tSalt,7),conc:mat(tConc,3),corr:mat(tCorr,2.6,{roughness:.55,metalness:.25}),metal:mat(tMetal,2,{roughness:.5,metalness:.35}),grate:mat(tGrate,1.6,{roughness:.6,metalness:.4}),
 plain:new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.15,envMapIntensity:.6})};M.plain.uvs=1;

/* ===== 形状の結合 ===== */
const acc={};const A=m=>acc[m]||(acc[m]={p:[],n:[],u:[],c:[]});const col=new T.Color();
function vbox(m,a,c,ao){const o=A(m),s=M[m].uvs;col.set(c);const {x0,y0,z0,x1,y1,z1}=a;
 const f=(v,n,U)=>{for(const i of[0,1,2,0,2,3]){const q=v[i];o.p.push(...q);o.n.push(...n);o.u.push(U?q[0]/s:n[0]?q[2]/s:q[0]/s,U?q[2]/s:q[1]/s);const k=ao&&q[1]<=y0+.01?.62:1;o.c.push(col.r*k,col.g*k,col.b*k)}};
 f([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]);f([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]);
 f([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]);f([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]);
 f([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0],1);if(y0>.05)f([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0],1)}
function vgeo(o,g,c,mx){g=g.index?g.toNonIndexed():g;if(mx)g.applyMatrix4(mx);const n=g.attributes.position.count;o.p.push(...g.attributes.position.array);o.n.push(...g.attributes.normal.array);o.u.push(...g.attributes.uv.array);col.set(c);for(let i=0;i<n;i++)o.c.push(col.r,col.g,col.b)}
const mx=(x,y,z,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1));
function bake(o){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(o.u,2));g.setAttribute('color',new T.Float32BufferAttribute(o.c,3));return g}
const newAcc=()=>({p:[],n:[],u:[],c:[]});

/* ===== マップ（180度の回転対称） ===== */
const BX=46,BZ=31,boxes=[],SLAB='#f1e4dc',WALL='#f4e3d6',YEL='#e9ae3a',SLATE='#6f6a7a',ROSE='#d99a96',TEAL='#6f9c97';
const ab=(x0,y0,z0,x1,y1,z1)=>({x0:Math.min(x0,x1),y0,z0:Math.min(z0,z1),x1:Math.max(x0,x1),y1,z1:Math.max(z0,z1)});
function one(m,b,c){if(m)vbox(m,b,c,b.y0<.05);boxes.push(b)}
function B(m,x0,y0,z0,x1,y1,z1,c,sym=1){one(m,ab(x0,y0,z0,x1,y1,z1),c);if(sym)one(m,ab(-x0,y0,-z0,-x1,y1,-z1),c)}
const deco=(m,g,x,y,z,c,ry=0,sym=1,rx=0,rz=0)=>{vgeo(A(m),g.clone(),c,mx(x,y,z,rx,ry,rz));if(sym)vgeo(A(m),g.clone(),c,mx(0,0,0,0,Math.PI,0).multiply(mx(x,y,z,rx,ry,rz)))};
const cyl=(r,h,s=20,r2=r)=>new T.CylinderGeometry(r2,r,h,s);
// 斜路：見た目は坂、当たり判定は細かい段
function ramp(ax,a0,a1,b0,b1,h,c){const L=Math.abs(a1-a0),n=Math.round(h/.18),d=Math.sign(a1-a0);for(let i=0;i<n;i++){const s=a0+d*L*i/n,e=a1,t=h*(i+1)/n;ax=='x'?B(null,s,t-h/n-.25<0?0:t-h/n-.25,b0,i==n-1?e:s+d*L/n,t,b1):B(null,b0,t-h/n-.25<0?0:t-h/n-.25,s,b1,t,i==n-1?e:s+d*L/n)}
 const ang=Math.atan2(h,L),len=Math.hypot(L,h),w=Math.abs(b1-b0),mid=(a0+a1)/2,bm=(b0+b1)/2,g=new T.BoxGeometry(len,.22,w),e=new T.BoxGeometry(len,.36,.12);
 const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*len/1.6,uv.getY(i)*w/1.6);
 const put=(m,G,off,C,dy)=>ax=='x'?deco(m,G,mid,h/2-.06+dy,bm+off,C,0,1,0,d*ang):deco(m,G,bm+off,h/2-.06+dy,mid,C,Math.PI/2,1,0,-d*ang);
 put('grate',g,0,c,0);put('plain',e,w/2,YEL,.04);put('plain',e,-w/2,YEL,.04)}
// 地面と外周
vbox('salt',{x0:-54,y0:-1,z0:-39,x1:54,y1:0,z1:39},'#ffffff');
for(const [x0,z0,x1,z1]of[[-48,-33,48,-31.4],[-48,-31.4,-46.4,31.4]])B('conc',x0,0,z0,x1,1.3,z1,ROSE);
// 中央デッキ
B('grate',-9,3.7,-6,9,4,6,'#e7dedd',0);B('plain',-9.1,3.62,-6.15,9.1,3.98,-6,YEL);B('plain',-9.15,3.62,-6,-9,3.98,6,YEL);
for(const x of[-8.4,0])B('conc',x-.4,0,-5.4,x+.4,3.7,-4.6,WALL,1);B('conc',-8.8,0,4.6,-8,3.7,5.4,WALL);
B(null,-1.8,0,-1.8,1.8,12,1.8,0,0);deco('metal',cyl(2.05,12,28),0,6,0,'#f7ede6',0,0);deco('metal',cyl(2.1,2.2,28,.5),0,13.1,0,YEL,0,0);for(const y of[1.2,5.2,8.6,11.6])deco('plain',cyl(2.14,.28,28),0,y,0,y==8.6?'#c8553f':SLATE,0,0);
const rail=(x0,z0,x1,z1,y)=>{const X=x0!=x1;B(null,X?x0:x0-.06,y,X?z0-.06:z0,X?x1:x0+.06,y+1,X?z0+.06:z1);const l=Math.abs(X?x1-x0:z1-z0),n=Math.max(1,Math.round(l/2));for(let i=0;i<=n;i++)deco('plain',new T.BoxGeometry(.07,1,.07),X?lerp(x0,x1,i/n):x0,y+.5,X?z0:lerp(z0,z1,i/n),SLATE);for(const h of[.5,1])deco('plain',new T.BoxGeometry(X?l:.07,.07,X?.07:l),X?(x0+x1)/2:x0,y+h,X?z0:(z0+z1)/2,YEL)};
rail(-9,-6,-1.6,-6,4);rail(6.4,-6,9,-6,4);rail(-9,-6,-9,1.6,4);rail(-9,5.4,-9,6,4);
B('conc',-6.6,4,-3.4,-4.2,5.1,-2.9,WALL);B('metal',5,4,-3.6,6.2,5.2,-2.4,TEAL);
ramp('x',-18,-9,2,5,4,'#d9cfd0');
// 渡り廊下
B('grate',-18,3.7,-21,1.4,4,-19,'#e7dedd');B('grate',-1.4,3.7,-19,1.4,4,-6,'#e7dedd');rail(-18,-21,1.4,-21,4);rail(1.4,-21,1.4,-10,4);rail(-18,-19,-10,-19,4);rail(-7,-19,-1.4,-19,4);rail(-1.4,-19,-1.4,-13,4);
for(const x of[-14,-6])B('plain',x-.18,0,-20.2,x+.18,3.7,-19.8,SLATE);B('plain',-.2,0,-13.2,.2,3.7,-12.8,SLATE);
// 二階建ての管理棟
const HX0=-30,HX1=-18,HZ0=-26,HZ1=-14;
function wall(ax,at,a0,a1,y0,h,ops,c){let p=a0;const put=(s,e,lo,hi)=>{if(e-s>.01&&hi-lo>.01)ax=='x'?B('conc',s,lo,at-.15,e,hi,at+.15,c):B('conc',at-.15,lo,s,at+.15,hi,e,c)};for(const [s,e,lo,hi]of ops){put(p,s,y0,y0+h);put(s,e,y0,y0+lo);put(s,e,y0+hi,y0+h);p=e}put(p,a1,y0,y0+h)}
const W=[1.05,2.4],D=[0,2.6];
wall('x',HZ1,HX0,HX1,0,3.7,[[-28,-26,...W],[-24.6,-22.2,...D],[-21,-19.4,...W]],WALL);wall('x',HZ0,HX0,HX1,0,3.7,[[-22,-19.6,...D]],WALL);
wall('z',HX0,HZ0,HZ1,0,3.7,[[-20.6,-18.2,...D]],WALL);wall('z',HX1,HZ0,HZ1,0,3.7,[[-24.6,-23,...W],[-19,-16.6,...D]],WALL);
B('conc',HX0,3.7,-24,HX1,4,HZ1,SLAB);B('conc',-20.4,3.7,HZ0,HX1,4,-24,SLAB);
wall('x',HZ1,HX0,HX1,4,3.4,[[-28.6,-25.4,...W],[-23,-20,...W]],'#efc9bd');wall('x',HZ0,HX0,HX1,4,3.4,[[-27,-24,...W]],'#efc9bd');
wall('z',HX0,HZ0,HZ1,4,3.4,[[-22,-18,...W]],'#efc9bd');wall('z',HX1,HZ0,HZ1,4,3.4,[[-21,-19,...D],[-17.6,-15.6,...W]],'#efc9bd');
B('conc',-30.4,7.4,-26.4,-17.6,7.7,-13.6,'#c8705c');ramp('x',-29.4,-20.4,-25.7,-24.1,4,'#d9cfd0');rail(-29.6,-23.95,-20.4,-23.95,4);
B('metal',-27.5,0,-17.5,-25.5,1.1,-16.3,TEAL);B('metal',-23,4,-18.4,-21,5.1,-17.4,YEL);
// コンテナ置き場
const cont=(x,y,z,al,c)=>{const l=3.1,w=1.25,X=al?w:l,Z=al?l:w;B('corr',x-X,y,z-Z,x+X,y+2.6,z+Z,c);for(const s of[-1,1])for(const h of[.09,2.51])deco('plain',new T.BoxGeometry(al?.16:2*l+.06,.18,al?2*l+.06:.16),x+(al?s*w:0),y+h,z+(al?0:s*w),SLATE)};
cont(-24,0,12,0,'#dfa33a');cont(-24,2.6,12,0,'#7fb0a8');cont(-26,0,20,1,'#c96a55');cont(-17,0,23,0,'#e9ddd2');cont(-14,0,14,1,'#7fb0a8');cont(-6,0,20.5,0,'#c98a8d');cont(-31,0,-6,1,'#e9ddd2');
// 物見台とスタート地点の壁
B('grate',-35,3.7,9,-31,4,13,'#e7dedd');for(const [x,z]of[[-34.8,9.2],[-31.2,9.2],[-34.8,12.8],[-31.2,12.8]])B('plain',x-.15,0,z-.15,x+.15,3.7,z+.15,SLATE);rail(-35,9,-31,9,4);rail(-35,9,-35,13,4);rail(-31,9,-31,10,4);rail(-31,12,-31,13,4);ramp('z',22,13,-34.2,-31.8,4,'#d9cfd0');
for(const [a,b]of[[-31,-25],[-18,-10],[-4,5],[13,17],[24,31]])B('conc',-37.3,0,a,-36.7,2.6,b,ROSE);
// 遮蔽物
for(const [x,z,X]of[[-12,-9,1],[-20,-2,0],[-25,4,1],[-13,8.6,1],[-6,11,0],[-10,-25,0],[-4,-27,1],[-31,-29,0],[-38.5,-7,0],[-3,14,1],[-20,28,0]])B('conc',x-(X?1.4:.3),0,z-(X?.3:1.4),x+(X?1.4:.3),1.15,z+(X?.3:1.4),SLAB);
for(const [x,y,z,s,c]of[[-16,0,-10,1.3,YEL],[-14.6,0,-10.4,1.3,TEAL],[-15.6,1.3,-10.2,1.1,ROSE],[-22,0,7.6,1.3,TEAL],[-10.5,0,27,1.4,YEL],[-9,0,27.2,1.4,TEAL],[-5,0,1.6,1.3,YEL],[-33,0,1,1.4,TEAL],[-33.2,0,2.6,1.4,YEL],[-41,0,14,1.4,YEL],[-41,0,-18,1.4,TEAL]])B('metal',x-s/2,y,z-s/2,x+s/2,y+s,z+s/2,c);
for(const [x,z]of[[-39,25],[-13,-15]]){B(null,x-1.5,0,z-1.5,x+1.5,5,z+1.5);deco('metal',cyl(1.7,4.6),x,2.3,z,'#f3e5dc');deco('metal',new T.SphereGeometry(1.7,20,8,0,7,0,Math.PI/2),x,4.6,z,'#c8705c');deco('plain',cyl(1.74,.2),x,3.6,z,SLATE)}
// 塩の山（登れる段）
for(const [x,z,r]of[[-29,28,1]]){B(null,x-2,0,z-2,x+2,.5,z+2);B(null,x-1.4,.5,z-1.4,x+1.4,1.1,z+1.4);B(null,x-.8,1.1,z-.8,x+.8,1.7,z+.8);deco('salt',new T.ConeGeometry(2.9,2.2,14,3),x,1.05,z,'#ffffff')}
// 遠景
{const o=(m,g,x,y,z,c,ry)=>deco(m,g,x,y,z,c,ry,0);for(let i=0;i<34;i++){const a=i/34*6.283+rnd(.1),r=rnd(80,210),h=rnd(4,15);o('plain',new T.ConeGeometry(h*1.5,h,14),Math.cos(a)*r,h/2-.6,Math.sin(a)*r,'#fdeee9',a)}
for(let i=0;i<26;i++){const a=i/26*6.283,r=rnd(400,470),h=rnd(30,85);o('plain',new T.ConeGeometry(h*rnd(1.3,2.1),h,6,2),Math.cos(a)*r,h/2-6,Math.sin(a)*r,pick(['#c98583','#b9777d','#d6958c']),a)}
for(const [x,z,r]of[[-72,-58,.5],[86,46,2.4],[14,-88,1.2]]){for(const s of[-3,3])o('plain',new T.BoxGeometry(1,26,1),x+s*Math.cos(r),13,z-s*Math.sin(r),YEL,r);o('plain',new T.BoxGeometry(2,1.6,40),x,26,z,YEL,r);o('plain',new T.BoxGeometry(6,4,5),x,22,z,'#c8553f',r)}
for(let i=-5;i<6;i++){o('conc',new T.BoxGeometry(1.4,.8,360),i*62+20,-.6,0,'#f7e6e0');o('conc',new T.BoxGeometry(700,.8,1.4),0,-.6,i*48+22,'#f7e6e0')}}
for(const m in acc){const h=new T.Mesh(bake(acc[m]),M[m]);h.castShadow=m!='salt';h.receiveShadow=true;scene.add(h)}
const water=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshStandardMaterial({color:0xd8697c,roughness:.16,metalness:.25,envMapIntensity:1}));water.rotation.x=-Math.PI/2;water.position.y=-.9;scene.add(water);
// 看板
const sign=(t,x,y,z,ry,s=2.4,c='#c8553f')=>{const m=new T.MeshStandardMaterial({map:tex(256,g=>{g.fillStyle=c;g.font='150px "Dela Gothic One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,136,240)},false),transparent:true,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2});for(const k of[0,1]){const p=new T.Mesh(new T.PlaneGeometry(s,s),m);p.position.set(k?-x:x,y,k?-z:z);p.rotation.y=ry+k*Math.PI;p.receiveShadow=true;scene.add(p)}};
// 跳躍台とジップライン
const PADS=[[3.9,-10.5,0,1],[-3.9,10.5,0,-1]].map(([x,z,dx,dz])=>{const g=new T.Group();g.position.set(x,0,z);const a=new T.Mesh(cyl(1.15,.16,24),new T.MeshStandardMaterial({color:SLATE,roughness:.5}));a.position.y=.08;const r=new T.Mesh(new T.TorusGeometry(.8,.09,8,28),new T.MeshBasicMaterial({color:0xfff3c9}));r.rotation.x=Math.PI/2;r.position.y=.2;g.add(a,r);scene.add(g);return{x,z,dx,dz,r}});
const ZIPS=[[V(-31.4,6.7,11),V(-8.4,6.7,5.7)],[V(31.4,6.7,-11),V(8.4,6.7,-5.7)]];
for(const [a,b]of ZIPS){const d=b.clone().sub(a),m=new T.Mesh(cyl(.035,d.length(),6),new T.MeshBasicMaterial({color:0x3a2734}));m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());scene.add(m);for(const p of[a,b]){const q=new T.Mesh(cyl(.09,2.9,8),new T.MeshStandardMaterial({color:YEL}));q.position.set(p.x,5.4,p.z);q.castShadow=true;scene.add(q)}}

/* ===== 当たり判定 ===== */
function rayBox(o,d,b,max){let t0=0,t1=max,ax=0,s=0;
 for(let i=0;i<3;i++){const O=i?i>1?o.z:o.y:o.x,Dd=i?i>1?d.z:d.y:d.x,lo=i?i>1?b.z0:b.y0:b.x0,hi=i?i>1?b.z1:b.y1:b.x1;if(Math.abs(Dd)<1e-9){if(O<lo||O>hi)return null;continue}let a=(lo-O)/Dd,c=(hi-O)/Dd,q=-1;if(a>c){const z=a;a=c;c=z;q=1}if(a>t0){t0=a;ax=i;s=q}if(c<t1)t1=c;if(t0>t1)return null}
 return t0>0?[t0,ax,s]:null}
function rayWorld(o,d,max){let t=max,n=null;if(d.y<0){const g=-o.y/d.y;if(g<t){t=g;n=V(0,1,0)}}for(const b of boxes){const h=rayBox(o,d,b,t);if(h){t=h[0];n=V(0,0,0);n.setComponent(h[1],h[2])}}return{t,n}}
const _d=V();function los(a,b){_d.subVectors(b,a);const L=_d.length();_d.divideScalar(L);for(const k of boxes)if(rayBox(a,_d,k,L))return false;for(const s of domes)if(raySphere(a,_d,s.pos,DOME)<L)return false;return true}
function raySphere(o,d,c,r){const x=o.x-c.x,y=o.y-c.y,z=o.z-c.z,b=x*d.x+y*d.y+z*d.z,q=x*x+y*y+z*z-r*r,D=b*b-q;if(D<0)return 1e9;const s=Math.sqrt(D);return -b-s>0?-b-s:-b+s>0?-b+s:1e9}
const DOME=4.2,domes=[];
const R=.38,STEP=.55;
const free=(x,y,z,h)=>{for(const b of boxes)if(x+R>b.x0&&x-R<b.x1&&z+R>b.z0&&z-R<b.z1&&y+h>b.y0&&y<b.y1-.001)return false;return true};
function moveBody(b,dt){const v=b.vel,n=Math.max(1,Math.ceil(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))*dt/.28)),was=b.ground;dt/=n;b.wall=null;
 for(let i=0;i<n;i++){for(const ax of['x','z']){const p=b.pos;p[ax]+=v[ax]*dt;const oz=ax=='x'?'z':'x';
   for(const k of boxes){if(p.x+R>k.x0&&p.x-R<k.x1&&p.z+R>k.z0&&p.z-R<k.z1&&p.y+b.h>k.y0&&p.y<k.y1-.001){const up=k.y1-p.y;if(up<=STEP&&(b.ground||v.y<=2||b.climbing)&&free(p.x,k.y1+.002,p.z,b.h)){p.y=k.y1+.001;b.eyeOff-=up;if(v.y<0)v.y=0;b.ground=true;continue}
     const lo=k[ax+'0'],hi=k[ax+'1'],s=p[ax]<(lo+hi)/2?-1:1;const to=s<0?lo-R-.001:hi+R+.001;if(Math.abs(to-p[ax])<.7){p[ax]=to;b.wall=ax=='x'?[s,0]:[0,s];if(v[ax]*s<0)v[ax]=0}}}}
  b.pos.x=clamp(b.pos.x,-BX,BX);b.pos.z=clamp(b.pos.z,-BZ,BZ);
  const p=b.pos;p.y+=v.y*dt;let g=false;if(p.y<=0){p.y=0;g=true}
  for(const k of boxes)if(p.x+R>k.x0&&p.x-R<k.x1&&p.z+R>k.z0&&p.z-R<k.z1&&p.y+b.h>k.y0&&p.y<k.y1){if(v.y<=0&&k.y1-p.y<.8){p.y=k.y1;g=true}else if(v.y>0){p.y=k.y0-b.h-.001;v.y=0}}
  if(!g&&was&&v.y<=0){let t=-1;if(p.y<.45)t=0;for(const k of boxes)if(p.x+R>k.x0&&p.x-R<k.x1&&p.z+R>k.z0&&p.z-R<k.z1&&k.y1<=p.y+.01&&k.y1>p.y-.45&&k.y1>t)t=k.y1;if(t>=0){b.eyeOff+=p.y-t;p.y=t;g=true}}
  if(g){if(v.y<0){if(!was)b.landV=-v.y;v.y=0}}b.ground=g}}

/* ===== 経路探索 ===== */
const NW=BX*2,NH=BZ*2,cells=[],nodes=[];
for(let j=0;j<NH;j++)for(let i=0;i<NW;i++){const x=i-BX+.5,z=j-BZ+.5,hs=[0],L=[];for(const b of boxes)if(x+.2>b.x0&&x-.2<b.x1&&z+.2>b.z0&&z-.2<b.z1&&b.y1<6.5)hs.push(b.y1);hs.sort((a,b)=>a-b);let last=-9;for(const y of hs){if(y-last<.5&&last>=0){if(!free(x,y+.5,z,1.3))continue}if(free(x,y+.5,z,1.3)){if(y-last<.5&&L.length){nodes[L[L.length-1]].y=y;last=y;continue}nodes.push({x,y,z,i,j,e:[]});L.push(nodes.length-1);last=y}}cells.push(L)}
for(const a of nodes)for(const [di,dj]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const i=a.i+di,j=a.j+dj;if(i<0||j<0||i>=NW||j>=NH)continue;for(const k of cells[j*NW+i]){const b=nodes[k],dy=b.y-a.y,dg=di&&dj;if(dg){const ok=c=>c.some(q=>Math.abs(nodes[q].y-a.y)<.6);if(Math.abs(dy)>.6||!ok(cells[a.j*NW+i])||!ok(cells[j*NW+a.i]))continue}
 if(Math.abs(dy)<=.62)a.e.push(k,dg?1.414:1);else if(dy>0&&dy<2.7&&free(a.x,a.y+.5,a.z,dy+1.2))a.e.push(k,5+dy*2);else if(dy<0&&dy>-5&&free(b.x,b.y+.5,b.z,-dy+1.2))a.e.push(k,2-dy*.4)}}
const gS=new Float32Array(nodes.length),fr=new Int32Array(nodes.length),st=new Int32Array(nodes.length);let stamp=0;
function nodeAt(p){let B=-1,D=1e9;const i0=Math.floor(p.x+BX),j0=Math.floor(p.z+BZ);for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){if(i<0||j<0||i>=NW||j>=NH)continue;for(const k of cells[j*NW+i]){const n=nodes[k],d=(n.x-p.x)**2+(n.z-p.z)**2+(n.y-p.y)**2*4;if(d<D){D=d;B=k}}}return B}
function path(s,t){if(s<0||t<0)return null;stamp+=2;const H=[],F=[],g=nodes[t],hh=n=>Math.hypot(n.x-g.x,n.z-g.z)+Math.abs(n.y-g.y);
 const push=(k,f)=>{let i=H.length;H.push(k);F.push(f);while(i){const p=i-1>>1;if(F[p]<=f)break;H[i]=H[p];F[i]=F[p];i=p}H[i]=k;F[i]=f};
 const pop=()=>{const r=H[0],k=H.pop(),f=F.pop(),n=H.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&F[c+1]<F[c])c++;if(F[c]>=f)break;H[i]=H[c];F[i]=F[c];i=c}H[i]=k;F[i]=f}return r};
 gS[s]=0;st[s]=stamp;fr[s]=-1;push(s,0);while(H.length){const k=pop();if(k==t){const r=[];for(let q=t;q>=0;q=fr[q])r.push(nodes[q]);return r.reverse()}if(st[k]==stamp+1)continue;st[k]=stamp+1;const e=nodes[k].e;for(let i=0;i<e.length;i+=2){const q=e[i],c=gS[k]+e[i+1];if(st[q]==stamp+1||st[q]==stamp&&gS[q]<=c)continue;st[q]=stamp;gS[q]=c;fr[q]=k;push(q,c+hh(nodes[q]))}}return null}
function straight(a,b){const L=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(L/.5);for(let i=1;i<=n;i++){const t=i/n,x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t),y=lerp(a.y,b.y,t);const c=cells[clamp(Math.floor(z+BZ),0,NH-1)*NW+clamp(Math.floor(x+BX),0,NW-1)];if(!c.some(k=>Math.abs(nodes[k].y-y)<.45))return false;if(!free(x,y+.6,z,1.1))return false}return true}

/* ===== 銃と人のモデル ===== */
const DK='#3b3540',MD='#8b858d',LT='#efe6df';
function gunModel(id,acc2){const o=acc2||newAcc(),b=(w,h,d,x,y,z,c,rx=0)=>vgeo(o,new T.BoxGeometry(w,h,d),c,mx(x,y,z,rx)),c=(r,l,x,y,z,cc,s=12)=>vgeo(o,cyl(r,l,s),cc,mx(x,y,z,Math.PI/2));let mz,sy;
 const grip=()=>b(.04,.12,.055,0,-.09,.03,DK,-.3),sight=(y,z)=>{b(.05,.02,.07,0,y-.035,z,DK);for(const s of[-1,1])b(.004,.056,.02,s*.03,y,z,DK);b(.064,.004,.02,0,y+.028,z,DK)};
 if(id=='ar'){b(.06,.09,.34,0,0,-.05,LT);b(.066,.035,.26,0,.045,-.08,'#c8553f');b(.05,.07,.22,0,-.002,-.33,DK);c(.014,.24,0,.005,-.53,MD);c(.022,.07,0,.005,-.64,DK);b(.042,.17,.075,0,-.12,-.13,MD,.18);b(.045,.085,.18,0,-.015,.2,DK);b(.05,.11,.03,0,-.02,.3,LT);grip();sight(.115,-.06);mz=-.68;sy=.115}
 if(id=='smg'){b(.06,.1,.26,0,0,-.03,'#e9ae3a');b(.066,.03,.2,0,.05,-.05,DK);c(.024,.14,0,.005,-.22,DK);c(.012,.06,0,.005,-.31,MD);b(.036,.2,.05,0,-.14,-.09,DK,.06);b(.02,.03,.18,0,.01,.18,MD);b(.045,.1,.02,0,-.01,.27,DK);grip();b(.035,.08,.035,0,-.075,-.2,DK);sight(.115,-.03);mz=-.35;sy=.115}
 if(id=='sg'){b(.065,.09,.28,0,0,-.02,'#7fb0a8');c(.02,.46,0,.02,-.38,MD);c(.02,.4,0,-.025,-.35,DK);b(.065,.06,.17,0,-.025,-.34,LT);for(let i=0;i<4;i++)b(.069,.062,.012,0,-.025,-.28-i*.04,DK);b(.05,.09,.22,0,-.03,.22,LT,-.1);grip();c(.013,.03,0,.062,-.58,'#c8553f');sight(.105,-.02);mz=-.62;sy=.105}
 if(id=='dmr'){b(.055,.085,.36,0,0,-.05,'#e9ddd2');b(.045,.06,.28,0,0,-.36,'#7fb0a8');c(.013,.34,0,.005,-.62,MD);b(.03,.04,.07,0,.005,-.8,DK);b(.038,.12,.07,0,-.1,-.12,DK,.1);b(.045,.09,.26,0,-.02,.24,'#7fb0a8');grip();sight(.12,-.08);b(.012,.012,.34,0,.055,-.32,DK);mz=-.84;sy=.12}
 if(id=='sr'){b(.055,.08,.42,0,0,-.05,'#d99a96');b(.05,.055,.3,0,-.005,-.4,LT);c(.015,.5,0,.01,-.74,DK);b(.045,.045,.1,0,.01,-1,DK);b(.04,.09,.09,0,-.08,-.15,DK);b(.045,.1,.28,0,-.025,.27,LT);b(.04,.03,.12,0,.045,.25,DK);grip();c(.03,.24,0,.1,-.06,DK,16);c(.038,.07,0,.1,-.2,DK,16);c(.034,.05,0,.1,.08,DK,16);mz=-1.05;sy=.1}
 return{o,mz,sy}}
const GUNS={};for(const k in WEAPONS){const g=gunModel(k);GUNS[k]={geo:bake(g.o),mz:g.mz,sy:g.sy}}
const charM=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.12,envMapIntensity:.6});
const xrayM=new T.MeshBasicMaterial({color:0xff4b2e,transparent:true,opacity:.6,depthFunc:T.GreaterDepth,depthWrite:false,fog:false});
const flashM=new T.MeshBasicMaterial({color:0xffffff});
function charGeo(team,cls){const tc=team?'#e23b1f':'#11a3b2',td=team?'#7a2a22':'#17606b',ac=CLASSES[cls].col,cap=(r,l)=>new T.CapsuleGeometry(r,l,4,10),bx=(a,b,c)=>new T.BoxGeometry(a,b,c),mk=f=>{const o=newAcc();f((g,c,x,y,z,rx=0,ry=0,rz=0)=>vgeo(o,g,c,mx(x,y,z,rx,ry,rz)));return bake(o)};
 const fat=cls=='iwato'?1.18:cls=='hayate'?.93:1;
 return{torso:mk(p=>{p(cap(.17*fat,.28),DK,0,.25,0);p(bx(.4*fat,.34,.27),tc,0,.34,-.02);p(bx(.3*fat,.12,.3),td,0,.2,-.02);p(bx(.16,.1,.03),ac,0,.4,-.165);p(bx(.3,.36,.14),td,0,.32,.19);p(bx(.08,.3,.06),ac,.08,.34,.27);p(bx(.36*fat,.1,.26),'#54464f',0,.02,0);for(const s of[-1,1]){p(new T.SphereGeometry(.115*fat,10,8),tc,s*.25*fat,.46,0);p(bx(.09,.12,.08),'#54464f',s*.17,-.02,-.1)}if(cls=='hayate')p(bx(.34,.5,.02),ac,0,.12,.28,.35)}),
 head:mk(p=>{p(new T.SphereGeometry(.15,16,12),tc,0,.12,.01);p(bx(.23,.09,.1),'#241822',0,.12,-.1);p(bx(.2,.03,.11),ac,0,.12,-.105);p(cap(.07,.06),DK,0,-.03,.02);p(bx(.14,.08,.1),td,0,.03,-.1);if(cls=='mihari')for(const s of[-1,1])p(cyl(.018,.24,8),ac,s*.14,.27,.05,-.2);if(cls=='iwato')p(bx(.08,.08,.32),ac,0,.26,.02);if(cls=='hayate')p(new T.ConeGeometry(.06,.28,8),ac,0,.17,.22,1.9)}),
 leg:mk(p=>{p(cap(.085*fat,.26),DK,0,-.2,0);p(bx(.15*fat,.2,.16),td,0,-.17,-.02)}),
 shin:mk(p=>{p(cap(.065*fat,.26),DK,0,-.18,0);p(bx(.14*fat,.22,.13),tc,0,-.17,-.02);p(bx(.13,.1,.26),'#54464f',0,-.38,-.04)}),
 arms:mk(p=>{for(const [s,hx,hz]of[[1,.1,-.24],[-1,-.02,-.5]]){const a=V(s*.27*fat,.0,0),h=V(hx,-.08,hz),e=a.clone().lerp(h,.5).add(V(s*.09,-.12,.03));for(const [q,w,c,r]of[[a,e,DK,.062],[e,h,tc,.056]]){const d=w.clone().sub(q),m=new T.Matrix4().compose(q.clone().lerp(w,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()),V(1,1,1));const o=cap(r,d.length()*.75);o.applyMatrix4(m);p(o,c,0,0,0)}p(new T.SphereGeometry(.055,8,6),'#54464f',h.x,h.y,h.z)}})}}
const CG={};
function makeChar(a){const G=CG[a.team+a.cls]||(CG[a.team+a.cls]=charGeo(a.team,a.cls)),m={root:new T.Group(),body:new T.Group(),x:[]};
 const add=(g,par,x,y,z)=>{const q=new T.Mesh(g,charM);q.castShadow=true;q.position.set(x,y,z);const r=new T.Mesh(g,xrayM);r.visible=false;r.renderOrder=5;q.add(r);m.x.push(r);par.add(q);return q};
 m.hips=new T.Group();m.root.add(m.hips);m.hips.position.y=.88;m.torso=add(G.torso,m.hips,0,0,0);m.head=add(G.head,m.torso,0,.62,0);m.arms=add(G.arms,m.torso,0,.46,0);m.gun=add(GUNS[a.w[0].id].geo,m.arms,.08,.0,-.26);m.gun.scale.setScalar(1.05);
 m.l=[-1,1].map(s=>add(G.leg,m.hips,s*.115,-.02,0));m.s=m.l.map(l=>add(G.shin,l,0,-.42,0));
 if(!a.team&&!a.me){const s=new T.Sprite(new T.SpriteMaterial({map:tex(256,g=>{g.textAlign='center';g.font='900 46px "Zen Kaku Gothic New",sans-serif';g.lineWidth=8;g.strokeStyle='rgba(20,50,60,.8)';g.strokeText(a.name,128,150);g.fillStyle='#7ff1f8';g.fillText(a.name,128,150);g.beginPath();g.moveTo(108,175);g.lineTo(148,175);g.lineTo(128,198);g.fill()},false),depthTest:false,transparent:true,sizeAttenuation:false,fog:false}));s.scale.set(.13,.13,1);s.position.y=2.15;s.renderOrder=9;m.root.add(s);m.tag=s}
 scene.add(m.root);return m}
