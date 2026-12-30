'use strict';{
const $=i=>document.getElementById(i),T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z);
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ===== データ ===== */
// v=弾の速さ(m/s)、z=倍率と感度の組、cyc=1発ごとに手で動かす部分 [始まり, 終わり, 動く長さ]、bolt=自動で動く部分の長さ
// thump=重ねる低音 [高さ, 長さ, 強さ]、shell=薬莢 [太さ, 長さ, 色]、fl=発砲炎の大きさ、heat=1発ごとの熱（煙が出る）
const BR='#c99a3c',WEAPONS={
 ar:{name:'ツムジ',type:'アサルト',info:'中距離の万能型。連射で押し切る。',dmg:18,rpm:690,mag:28,rel:1.9,spread:2.2,ads:.22,kick:.62,side:.22,fov:.72,move:.95,far:[35,70,.75],head:1.75,auto:1,range:[8,28],v:690,bolt:.04,thump:[125,.1,.55],shell:[.0046,.026,BR],fl:1,heat:.05},
 smg:{name:'ミゾレ',type:'SMG',info:'近距離で最速。動きながら撃てる。',dmg:14,rpm:960,mag:30,rel:1.6,spread:2.6,ads:.75,kick:.42,side:.3,fov:.82,move:1,far:[16,40,.6],head:1.5,auto:1,range:[4,14],v:520,bolt:.045,thump:[150,.07,.4],shell:[.0045,.017,BR],fl:.8,heat:.035},
 sg:{name:'ドラム',type:'ショットガン',tag:'散弾銃',info:'懐に入れば2発で倒せる。',dmg:11,pel:10,rpm:105,mag:6,rel:2.3,spread:3.3,ads:2.5,kick:3.2,side:.5,fov:.86,move:1,far:[8,22,.35],head:1.25,range:[2,8],v:420,cyc:[.14,.44,.075],pump:1,thump:[95,.2,1],shell:[.0095,.05,'#d4492c'],fl:1.7,heat:.22},
 dmr:{name:'カンナ',type:'マークスマン',tag:'単発銃',info:'1発が重い単発銃。中〜遠距離向き。',dmg:43,rpm:250,mag:12,rel:2.1,spread:2.4,ads:.05,kick:1.6,side:.3,fov:.5,move:.93,far:[60,95,.85],head:1.9,range:[16,45],v:760,z:'dmr',bolt:.05,thump:[110,.14,.7],shell:[.0052,.034,BR],fl:.6,heat:.12},
 sr:{name:'ハクロ',type:'スナイパー',tag:'狙撃銃',info:'頭に当てれば一撃。スコープ付き。',dmg:115,rpm:48,mag:4,rel:2.9,spread:5,ads:0,kick:4.5,side:.6,fov:.24,move:.9,far:[90,120,1],head:2.05,scope:1,range:[24,60],v:820,z:'sr',cyc:[.3,.85,.07],lift:1,thump:[80,.28,1.1],shell:[.0062,.05,BR],fl:1.5,heat:.35},
 br:{name:'ヒバナ',type:'バースト銃',tag:'バースト',info:'1回で3発。3発とも当てると強い。',dmg:22,rpm:900,burst:3,gap:.25,mag:27,rel:2,spread:2.2,ads:.12,kick:.8,side:.2,fov:.62,move:.95,far:[40,80,.8],head:1.8,auto:1,range:[10,32],v:710,bolt:.045,thump:[115,.11,.65],shell:[.0048,.028,BR],fl:1.05,heat:.06},
 lmg:{name:'ナルカミ',type:'軽機関銃',tag:'軽機関銃',info:'54発。撃ち続けるほど弾がまとまる。持ち替えと弾込めは遅い。',dmg:19,rpm:600,mag:54,rel:3.4,spread:3.4,ads:.5,tight:1,kick:.6,side:.3,fov:.74,move:.9,far:[40,80,.8],head:1.6,auto:1,range:[8,32],v:680,sw:.6,bolt:.05,thump:[98,.13,.85],shell:[.0052,.034,BR],fl:1.35,heat:.05},
 db:{name:'フタバ',type:'二連散弾銃',tag:'二連散弾',info:'2発だけ。至近距離なら最強。',dmg:10,pel:13,rpm:230,mag:2,rel:1.7,spread:4,ads:3.4,kick:3.8,side:.7,fov:.88,move:1,far:[7,18,.3],head:1.2,range:[1,7],v:400,sw:.3,thump:[85,.24,1.15],fl:2,heat:.3},
 rv:{name:'シキミ',type:'リボルバー',tag:'リボルバー',info:'小さいのに重い6発。持ち替えが速い。',dmg:45,rpm:165,mag:6,rel:1.8,spread:1.7,ads:.25,kick:2.6,side:.4,fov:.74,move:1,far:[25,55,.7],head:1.9,range:[6,24],v:460,sw:.24,cyl:-.022,bolt:.02,thump:[105,.16,.9],fl:1.25,heat:.16},
 rg:{name:'イナズマ',type:'電磁銃',tag:'電磁銃',info:'押している間に電気をため、0.45秒で放つ。離すと中止。',dmg:88,rpm:85,chg:.45,mag:6,rel:2.4,spread:3,ads:0,kick:3.2,side:.3,fov:.5,move:.92,far:[90,130,1],head:1.6,auto:1,range:[16,50],v:1500,z:'dmr',thump:[70,.22,1],col:0x7fe7ff,fl:1.4,heat:.12}};
// 反動の形：[発数, 横, 縦] を結んだ線（度）。毎回同じ形なので、逆へなぞれば抑えられる
const PAT={ar:[[0,0,0],[6,.5,4.2],[13,-1.6,8],[20,1.8,10.6],[28,.4,13]],smg:[[0,0,0],[8,-.8,3.6],[16,1.5,6.4],[24,-.5,8.4],[30,1.1,9.8]],sg:[[0,0,0],[6,.6,19]],dmr:[[0,0,0],[4,.8,6.2],[8,-.7,12.2],[12,.5,18]],sr:[[0,0,0],[4,.7,18]],br:[[0,0,0],[3,.7,2.6],[6,-.3,4.6],[12,1.2,7.6],[20,-.9,10.6],[27,.6,12.6]],lmg:[[0,0,0],[8,-.7,5],[20,1.7,8.6],[34,-1.7,11.6],[54,1.1,14.5]],db:[[0,0,0],[2,.7,8.5]],rv:[[0,0,0],[3,.7,8],[6,-.5,15]],rg:[[0,0,0],[3,-.5,8.5],[6,.4,16]]};
const patAt=(id,i)=>{const P=PAT[id];for(let k=1;k<P.length;k++)if(i<=P[k][0]||k==P.length-1){const a=P[k-1],b=P[k],t=Math.min(1,(i-a[0])/(b[0]-a[0]));return[a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}};
// シールドの段階：[必要な与ダメージ, 上限, 色, 名前]。試合中に与えたダメージで育つ
const SHL=[[0,50,'#eef1f5','白'],[400,75,'#4aa3ff','青'],[1000,100,'#bb7bff','紫'],[2000,125,'#ff5147','赤']];
const CLASSES={
 hayate:{name:'ハヤテ',sub:'機動役。フックで飛び込む。',q:'フック',z:'疾風',qcd:13,zneed:1300,col:0xf2b632,ztext:'疾風　移動とリロードが加速'},
 mihari:{name:'ミハリ',sub:'索敵役。壁越しに敵を見る。',q:'探知波',z:'千里眼',qcd:20,zneed:1500,col:0xc6e04a,ztext:'千里眼　敵を常時表示'},
 iwato:{name:'イワト',sub:'防衛役。弾を防ぐ壁を張る。',q:'防壁',z:'塩の雨',qcd:24,zneed:1700,col:0xb58cf0,ztext:'塩の雨　着弾まで離れて'}};
const DIFF={easy:{name:'やさしい',react:.62,err:4.6,turn:4.5,dmg:.6},normal:{name:'ふつう',react:.4,err:3,turn:7,dmg:.8},hard:{name:'つよい',react:.23,err:1.8,turn:11,dmg:1}};
const NAMES=['シオン','ガク','ミナト','レンゲ','トウヤ','クルミ','アサギ','ジン','ナギ','ホタル','カイリ'];
// 操作：[id, 表示名, 初期キー, Apex配置のキー]
const ACT=[['fwd','前進',['KeyW','ArrowUp']],['back','後退',['KeyS','ArrowDown']],['left','左へ',['KeyA','ArrowLeft']],['right','右へ',['KeyD','ArrowRight']],['sprint','ダッシュ',['ShiftLeft','']],['jump','ジャンプ・壁登り（長押し）',['Space','']],['crouch','しゃがみ・スライディング（長押し）',['KeyC',''],['ControlLeft','']],['crouchT','しゃがみ・スライディング（切り替え）',['',''],['KeyC','']],['fire','撃つ',['Mouse0','']],['ads','狙う（長押し）',['Mouse2','']],['adsT','狙う（切り替え）',['','']],['reload','リロード',['KeyR','']],['w1','メイン武器',['Digit1','']],['w2','サブ武器',['Digit2','']],['holster','武器をしまう・取り出す',['Digit3','']],['next','武器を持ち替える',['WheelUp','WheelDown']],['q','固有アビリティ',['KeyQ','']],['z','アルティメット',['KeyZ','']],['nade','グレネード',['KeyG','']],['heal','シールド回復',['Digit4','']],['melee','格闘',['KeyV','']],['ping','ピン（味方に知らせる）',['Mouse1','']],['use','ジップラインに乗る',['KeyE','']],['score','スコア表（長押し）',['Tab','']]];
const binds=apex=>Object.fromEntries(ACT.map(([k,,x,y])=>[k,[...(apex&&y||x)]]));
const CODES={Space:'Space',Tab:'Tab',ShiftLeft:'左Shift',ShiftRight:'右Shift',ControlLeft:'左Ctrl',ControlRight:'右Ctrl',AltLeft:'左Alt',AltRight:'右Alt',Enter:'Enter',CapsLock:'CapsLock',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Mouse0:'左クリック',Mouse1:'ホイール押し',Mouse2:'右クリック',Mouse3:'マウス4',Mouse4:'マウス5',WheelUp:'ホイール上',WheelDown:'ホイール下',Backquote:'半角/全角',Minus:'-',Equal:'^',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:':',BracketLeft:'@',BracketRight:'['};
const codeName=c=>!c?'':CODES[c]||c.replace(/^Key|^Digit/,'').replace(/^Numpad/,'テンキー');
const keyOf=k=>{const v=S.b[k].filter(Boolean);return v.length?codeName(v[0]):'未設定'};
let S={cls:'hayate',w1:'ar',w2:'sg',size:'6',diff:'normal',asens:5,dpi:800,adsMul:1,adsDmr:1,adsSr:1,xc:'#ffffff',xl:9,xt:2,xg:4,xd:true,xo:true,xdyn:true,xa:1,zAr:0,zDmr:2,zSr:4,sk:'cross',sc:'#150a12',st:2,sd:false,sz:37,sv:1,dk:'dot',dc:'#ff3a1f',ds:1,raw:true,inv:false,fs:true,afov:90,vol:.6,bgm:.35,q:1,b:binds()};
// 覗いたときのズーム（tan比）。プレイヤーは設定の倍率、0は銃ごとの標準。3倍以上はスコープの画面になる
const ZF=d=>{const k=d.scope?S.zSr:d.z=='dmr'?S.zDmr:S.zAr;return k>0?1/k:d.fov},SCO=d=>!!d.scope||ZF(d)<=.34;
try{const o=JSON.parse(localStorage.getItem('saltline')||'{}');for(const k in S)if(k!='b'&&typeof o[k]===typeof S[k])S[k]=o[k];if(o.adsDmr==null&&typeof o.adsMul=='number')S.adsDmr=S.adsSr=o.adsMul;if(o.b)for(const k in S.b)if(Array.isArray(o.b[k]))S.b[k]=[0,1].map(i=>typeof o.b[k][i]=='string'?o.b[k][i]:'');
 // 旧版の設定を引き継ぐ
 if(o.b&&!o.b.ping&&Object.values(o.b).some(v=>Array.isArray(v)&&v.includes('Mouse1')))S.b.ping=['',''];
 if(o.b&&!o.b.holster&&Object.keys(o.b).some(k=>Array.isArray(o.b[k])&&o.b[k].includes('Digit3')))S.b.holster=['','']; // あとから増えた操作が、割り当て済みのキーと重ならないようにする
 if(o.asens===undefined&&o.sens>0&&o.sens!=1)S.asens=+(o.sens*5.47).toFixed(2);if(o.afov===undefined&&o.fov>0&&o.fov!=100)S.afov=clamp(Math.round(2*Math.atan(Math.tan(o.fov*Math.PI/360)*.75)*180/Math.PI),70,120)}catch(e){}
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
// 柵：体は通さないが、弾と視線はすき間を通る。動きの判定は1枚の板（soft）、弾の判定は柱と横棒（bars）だけ
const bars=[],bar=(x0,y0,z0,x1,y1,z1)=>bars.push(ab(x0,y0,z0,x1,y1,z1),ab(-x0,y0,-z0,-x1,y1,-z1));
const rail=(x0,z0,x1,z1,y)=>{const X=x0!=x1;B(null,X?x0:x0-.06,y,X?z0-.06:z0,X?x1:x0+.06,y+1,X?z0+.06:z1);boxes[boxes.length-1].soft=boxes[boxes.length-2].soft=true;const l=Math.abs(X?x1-x0:z1-z0),n=Math.max(1,Math.round(l/2));
 for(let i=0;i<=n;i++){const px=X?lerp(x0,x1,i/n):x0,pz=X?z0:lerp(z0,z1,i/n);deco('plain',new T.BoxGeometry(.07,1,.07),px,y+.5,pz,SLATE);bar(px-.04,y,pz-.04,px+.04,y+1,pz+.04)}
 for(const h of[.5,1]){deco('plain',new T.BoxGeometry(X?l:.07,.07,X?.07:l),X?(x0+x1)/2:x0,y+h,X?z0:(z0+z1)/2,YEL);X?bar(x0,y+h-.04,z0-.04,x1,y+h+.04,z0+.04):bar(x0-.04,y+h-.04,z0,x0+.04,y+h+.04,z1)}};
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
// 中には入れない。扉と窓のあった所には、閉じた扉と鎧戸を外側に付ける（見た目だけ）
const shut=(ax,at,out,y0,ops)=>{for(const [s0,e,lo,hi]of ops){const door=lo==0,c=(s0+e)/2,y=y0+(lo+hi)/2,w=e-s0,h=hi-lo,g=ax=='x'?new T.BoxGeometry(w,h,.1):new T.BoxGeometry(.1,h,w),f=ax=='x'?new T.BoxGeometry(w+.24,h+.24,.06):new T.BoxGeometry(.06,h+.24,w+.24),k=at+out*.17;
  ax=='x'?(deco('plain',f,c,y,k-out*.03,SLATE),deco('metal',g,c,y,k,door?'#8a6f6a':'#5f7f86')):(deco('plain',f,k-out*.03,y,c,SLATE),deco('metal',g,k,y,c,door?'#8a6f6a':'#5f7f86'));
  if(!door)for(let i=1;i<5;i++)ax=='x'?deco('plain',new T.BoxGeometry(w,.04,.03),c,y0+lo+h*i/5,k+out*.06,SLATE):deco('plain',new T.BoxGeometry(.03,.04,w),k+out*.06,y0+lo+h*i/5,c,SLATE)}};
for(const [y0,h,c]of[[0,3.7,WALL],[4,3.4,'#efc9bd']]){wall('x',HZ1,HX0,HX1,y0,h,[],c);wall('x',HZ0,HX0,HX1,y0,h,[],c);wall('z',HX0,HZ0,HZ1,y0,h,[],c);wall('z',HX1,HZ0,HZ1,y0,h,[],c)}
shut('x',HZ1,1,0,[[-28,-26,...W],[-24.6,-22.2,...D],[-21,-19.4,...W]]);shut('x',HZ0,-1,0,[[-22,-19.6,...D]]);shut('z',HX0,-1,0,[[-20.6,-18.2,...D]]);shut('z',HX1,1,0,[[-24.6,-23,...W],[-19,-16.6,...D]]);
shut('x',HZ1,1,4,[[-28.6,-25.4,...W],[-23,-20,...W]]);shut('x',HZ0,-1,4,[[-27,-24,...W]]);shut('z',HX0,-1,4,[[-22,-18,...W]]);shut('z',HX1,1,4,[[-21,-19,...D],[-17.6,-15.6,...W]]);
B('conc',HX0,3.7,HZ0,HX1,4,HZ1,SLAB);B(null,HX0+.15,0,HZ0+.15,HX1-.15,7.4,HZ1-.15);
B('conc',-30.4,7.4,-26.4,-17.6,7.7,-13.6,'#c8705c');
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
// 高い壁（立ったまま隠れられる）と、追加のコンテナ・箱
for(const [x,z,X,l]of[[-22,-9.6,1,2.5],[-27,1.5,0,2.2],[-12,17.6,1,2.5],[-2,24.5,0,2.2],[-8,-12,0,2],[-30,6,1,2],[-20,17.6,0,2],[-5,-23.6,1,2],[-33.5,-14,1,1.5],[-15,-4,0,1.6],[-36,20,1,1.6]]){B('conc',x-(X?l:.25),0,z-(X?.25:l),x+(X?l:.25),2.6,z+(X?.25:l),WALL);B('plain',x-(X?l+.04:.29),2.6,z-(X?.29:l+.04),x+(X?l+.04:.29),2.72,z+(X?.29:l+.04),YEL)}
cont(-12,0,-29.5,0,'#7fb0a8');cont(-23.6,0,-4.5,1,'#dfa33a');cont(-40,0,-27,1,'#c98a8d');
for(const [x,y,z,s0,c]of[[-18,0,-6.5,1.4,ROSE],[-29,0,-10.5,1.4,YEL],[-28,0,15.5,1.4,TEAL],[-9.5,0,9.5,1.3,ROSE],[-1.5,0,-16,1.4,YEL],[-1.3,1.4,-16,1.1,TEAL],[-35,0,-22,1.4,TEAL],[-16,0,28,1.4,ROSE],[-27.5,0,24.5,1.3,YEL],[-7,0,-8.6,1.3,TEAL]])B('metal',x-s0/2,y,z-s0/2,x+s0/2,y+s0,z+s0/2,c);
// 小さな建物（中には入れない）。壁に閉じた扉と鎧戸、屋根にひさしと換気口。h が高いものは二階建ての見た目にする
const hut=(x0,z0,x1,z1,h,c,roof)=>{B('conc',x0,0,z0,x1,h,z1,c);B('conc',x0-.3,h,z0-.3,x1+.3,h+.26,z1+.3,roof);const mxm=(x0+x1)/2,mz=(z0+z1)/2,two=h>5;
 for(const y0 of two?[0,h/2]:[0]){shut('x',z1,1,y0,y0?[[mxm-1.4,mxm+1.4,1.05,2.4]]:[[x0+.6,x0+2.2,1.05,2.4],[x1-2,x1-.6,0,2.4]]);shut('x',z0,-1,y0,[[mxm-1,mxm+1,1.05,2.4]]);shut('z',x0,-1,y0,y0?[[mz-.9,mz+.9,1.05,2.4]]:[[mz-.7,mz+.7,0,2.4]]);shut('z',x1,1,y0,[[mz-.9,mz+.9,1.05,2.4]])}
 if(two)B('plain',x0-.08,h/2-.12,z0-.08,x1+.08,h/2+.12,z1+.08,SLATE);B('metal',mxm-.5,h+.26,mz-.4,mxm+.5,h+.9,mz+.4,TEAL)};
hut(-20,6.5,-15.5,10.5,6.6,'#efd9cc','#c8705c');hut(-9.5,-18,-4.5,-14,3.4,'#e6d3c8','#6f9c97');hut(-35.5,-20.2,-31.5,-16.4,3.6,'#f1e0d2','#c8705c');hut(-7.2,25,-3.4,29.5,3.6,'#ead6ca','#dfa33a');
for(const [x,z,X,l]of[[-18,13,1,1.5],[-12,23.5,0,1.8],[-34,-9.6,1,1.5],[-22,22,1,1.5],[-16,-24,0,1.6]]){B('conc',x-(X?l:.25),0,z-(X?.25:l),x+(X?l:.25),2.6,z+(X?.25:l),WALL);B('plain',x-(X?l+.04:.29),2.6,z-(X?.29:l+.04),x+(X?l+.04:.29),2.72,z+(X?.29:l+.04),YEL)}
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
function rayWorld(o,d,max){let t=max,n=null;if(d.y<0){const g=-o.y/d.y;if(g<t){t=g;n=V(0,1,0)}}for(const L of[boxes,bars])for(const b of L){if(b.soft)continue;const h=rayBox(o,d,b,t);if(h){t=h[0];n=V(0,0,0);n.setComponent(h[1],h[2])}}return{t,n}}
const _d=V();function los(a,b){_d.subVectors(b,a);const L=_d.length();_d.divideScalar(L);for(const k of boxes)if(!k.soft&&rayBox(a,_d,k,L))return false;for(const k of bars)if(rayBox(a,_d,k,L))return false;for(const s of domes)if(raySphere(a,_d,s.pos,DOME)<L)return false;return true}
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
// 地面から歩いて（登って）行ける点だけを、ボットの行き先に使う。壁の上や建物の屋根は、行き先にしない
const goNodes=(()=>{const s0=nodes.findIndex(n=>n.y<.1&&Math.abs(n.x+40)<1&&Math.abs(n.z)<1),seen=new Uint8Array(nodes.length),q=[s0<0?0:s0];seen[q[0]]=1;while(q.length){const a=nodes[q.pop()];for(let i=0;i<a.e.length;i+=2)if(!seen[a.e[i]]){seen[a.e[i]]=1;q.push(a.e[i])}}return nodes.filter((n,i)=>seen[i])})();
const gS=new Float32Array(nodes.length),fr=new Int32Array(nodes.length),st=new Int32Array(nodes.length);let stamp=0;
function nodeAt(p){let B=-1,D=1e9;const i0=Math.floor(p.x+BX),j0=Math.floor(p.z+BZ);for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){if(i<0||j<0||i>=NW||j>=NH)continue;for(const k of cells[j*NW+i]){const n=nodes[k],d=(n.x-p.x)**2+(n.z-p.z)**2+(n.y-p.y)**2*4;if(d<D){D=d;B=k}}}return B}
function path(s,t){if(s<0||t<0)return null;stamp+=2;const H=[],F=[],g=nodes[t],hh=n=>Math.hypot(n.x-g.x,n.z-g.z)+Math.abs(n.y-g.y);
 const push=(k,f)=>{let i=H.length;H.push(k);F.push(f);while(i){const p=i-1>>1;if(F[p]<=f)break;H[i]=H[p];F[i]=F[p];i=p}H[i]=k;F[i]=f};
 const pop=()=>{const r=H[0],k=H.pop(),f=F.pop(),n=H.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&F[c+1]<F[c])c++;if(F[c]>=f)break;H[i]=H[c];F[i]=F[c];i=c}H[i]=k;F[i]=f}return r};
 gS[s]=0;st[s]=stamp;fr[s]=-1;push(s,0);while(H.length){const k=pop();if(k==t){const r=[];for(let q=t;q>=0;q=fr[q])r.push(nodes[q]);return r.reverse()}if(st[k]==stamp+1)continue;st[k]=stamp+1;const e=nodes[k].e;for(let i=0;i<e.length;i+=2){const q=e[i],c=gS[k]+e[i+1];if(st[q]==stamp+1||st[q]==stamp&&gS[q]<=c)continue;st[q]=stamp;gS[q]=c;fr[q]=k;push(q,c+hh(nodes[q]))}}return null}
function straight(a,b){const L=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(L/.5);for(let i=1;i<=n;i++){const t=i/n,x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t),y=lerp(a.y,b.y,t);const c=cells[clamp(Math.floor(z+BZ),0,NH-1)*NW+clamp(Math.floor(x+BX),0,NW-1)];if(!c.some(k=>Math.abs(nodes[k].y-y)<.45))return false;if(!free(x,y+.6,z,1.1))return false}return true}

