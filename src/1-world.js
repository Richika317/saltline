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
// 質感の絵（assets/tex と assets/props。Poly Haven の CC0 素材）。HTMLの中の文字列から読む。k は 名前_d（色）_n（面の向き）_r（陰・粗さ・金属らしさ）
const TEXS=window.SALT_TEX||{};let texWait=0;const texOn=[];
const TX=(k,srgb,rep=true,cb)=>{const t=new T.Texture();if(srgb)t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(!TEXS[k])return t;texWait++;const im=new Image();im.onload=()=>{t.image=im;t.needsUpdate=true;cb&&cb(t);if(!--texWait)for(const f of texOn.splice(0))f()};im.onerror=()=>{texWait--};im.src='data:image/webp;base64,'+TEXS[k];return t};
const HAZE=new T.Color(.56,.6,.62);scene.fog=new T.FogExp2(HAZE,.0031);
const SUN=V(-.62,.47,.5).normalize();
const sun=new T.DirectionalLight(0xffd9a8,4.6);sun.position.copy(SUN).multiplyScalar(100);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-60,right:60,top:42,bottom:-42,near:10,far:200});sun.shadow.bias=-.0003;sun.shadow.normalBias=.04;scene.add(sun);
const vs=new T.DirectionalLight(0xffdcb0,3.4);vs.position.set(-1.1,1.6,1.4);vmScene.add(vs);
// 空：実写の空の絵に、太陽の光を足す。地平線の下は、かすんだ地面の色にする
const sky=new T.Mesh(new T.SphereGeometry(700,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:SUN},t:{value:0},m:{value:null},hz:{value:HAZE}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 s,hz;uniform float t;uniform sampler2D m;
void main(){vec3 v=normalize(d);float az=atan(v.z,v.x)-atan(s.z,s.x);vec2 u=vec2(fract(.5958+az/6.28318+.5-.5),0.);float el=asin(clamp(v.y,-1.,1.))/1.570796;u.y=1.-(1.-max(el,-.02))*512./528.;
vec3 c=textureLod(m,u,0.).rgb;c=c*c*(1.+c*.9)*1.5;float q=max(dot(v,s),0.);c+=vec3(1.,.78,.5)*(pow(q,1800.)*30.+pow(q,60.)*.55+pow(q,8.)*.12);
c=mix(hz,c,smoothstep(-.005,.085,v.y));if(v.y<0.)c=mix(hz,hz*vec3(.42,.4,.38),smoothstep(0.,-.25,v.y));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));sky.frustumCulled=false;scene.add(sky);
function envSet(){const p=new T.PMREMGenerator(ren),q=new T.Scene(),k=sky.clone();q.add(k);const e=p.fromScene(q,.01,.1,1000).texture;scene.environment=e;vmScene.environment=e;p.dispose()}
sky.material.uniforms.m.value=TX('sky',false,false,t=>{t.wrapS=T.RepeatWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.needsUpdate=true;envSet()});

/* ===== テクスチャ ===== */
function tex(n,fn,rep=true){const c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
const grain=(g,n,a,k=1)=>{const d=g.getImageData(0,0,n,n);for(let i=0;i<d.data.length;i+=4){const r=(Math.random()-.5)*a;for(let j=0;j<3;j++)d.data[i+j]+=r*k}g.putImageData(d,0,0)};
const blot=(g,n,c,k,r)=>{for(let i=0;i<k;i++){const x=rnd(n),y=rnd(n),q=rnd(r*.3,r);for(const ox of[-n,0,n])for(const oy of[-n,0,n]){const G=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,q);G.addColorStop(0,c);G.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=G;g.fillRect(0,0,n,n)}}};
// 世界の材質：実写の質感に、場所ごとのむら、角の欠けと丸み、雨だれと裾の汚れ、上の面のほこりを足す。k=種類（0 コンクリート 1 塗った金属 2 地面 3 柄の床）
const WNOI=`float wh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
float wf(vec2 p){return wn(p)*.5+wn(p*2.13+7.)*.27+wn(p*4.7+3.)*.15+wn(p*9.9)*.08;}
vec3 wBump(vec3 N,float h){vec3 P=-vViewPosition,dx=dFdx(P),dy=dFdy(P);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);return normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2));}`;
const wmat=(tx,uvs,k,o={})=>{const m=new T.MeshStandardMaterial({map:TX(tx+'_d',1),normalMap:TX(tx+'_n'),roughnessMap:TX(tx+'_r'),vertexColors:true,roughness:1,metalness:k==1||k==3?1:0,envMapIntensity:1,...o});m.metalnessMap=m.aoMap=m.roughnessMap;m.uvs=uvs;
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 edge;varying vec4 vE;varying vec3 vW,vNw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvE=edge;vW=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vE;varying vec3 vW,vNw;'+WNOI+'float wR=0.,wM=0.,wH=0.,wP=0.;')
  .replace('#include <color_fragment>',`#include <color_fragment>
{float side=1.-step(.6,abs(vNw.y)),up=step(.6,vNw.y);vec2 q=side>.5?vec2(vW.x+vW.z,vW.y):vW.xz;float mac=wf(q*.23+vNw.xz*3.1),fin=wf(q*3.1);
diffuseColor.rgb*=mix(.72,1.2,mac);float nf=smoothstep(.005,.0007,length(fwidth(vW)));if(nf>.01){float m1=wn(q*150.),m2=wn(q*420.+5.);diffuseColor.rgb*=1.+((m1-.5)*.2+(m2-.5)*.16)*nf;wR+=(m2-.5)*.1*nf;
${k==1||k==3?'':'wH+=(m1*.0006+m2*.0002)*nf;'}}
if(vE.z>.001){vec2 d2=min(vE.xy,vE.zw-vE.xy);float ed=min(d2.x,d2.y),sz=min(vE.z,vE.w),r=min(.018,sz*.2);if(ed<r){float a=r-ed;wH-=(r-sqrt(max(r*r-a*a,0.)))*.9;}
 float chip=smoothstep(.0,.03,.034*wn(q*9.)+.03*wn(q*31.)-ed)*step(.12,sz);${k==1?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.105,.06)*(.6+fin),chip*.85);wR+=chip*.35;wM-=chip*.8;':'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+.02,chip*.8);wH-=chip*.004;'}}
${k==2?`float cr=wf(q*.085+4.),crust=smoothstep(.54,.68,cr+.16*(fin-.5));diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.02,.98,.92),vec3(.56,.54,.5)*(.72+.5*fin),crust*.62);wR+=crust*.1;
float pu=wf(q*.12+31.);wP=smoothstep(.6,.66,pu+.05*(fin-.5))*(1.-crust);float wet=smoothstep(.5,.62,pu)*(1.-crust*.7);diffuseColor.rgb*=1.-wet*.42;wR-=wet*.32;
vec2 a2=abs(vW.xz);float ln=(1.-smoothstep(.055,.07,abs(a2.y-29.6)))*step(a2.x,44.6)+(1.-smoothstep(.055,.07,abs(a2.x-44.6)))*step(a2.y,29.6)+(1.-smoothstep(.05,.065,abs(length(vW.xz-vec2(0.,0.))-14.5)))*step(.35,fract(atan(vW.z,vW.x)*6.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.44,.1),clamp(ln,0.,1.)*smoothstep(.34,.52,fin)*.75);`
:`float foot=side*smoothstep(1.1,.0,vW.y+(fin-.5)*.7);diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.43,.36),foot*.75);wR+=foot*.1;
float st=side*smoothstep(.52,.8,wn(vec2(q.x*5.3,q.y*.22+3.)))*wn(vec2(q.x*17.,q.y*.5));diffuseColor.rgb*=1.-st*.42;
float du=up*smoothstep(.35,.7,mac);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.35,.28)*(.8+.4*fin),du*.38);wR+=du*.25;wM-=du*.4;`}}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+wR,.05,1.);roughnessFactor=mix(roughnessFactor,.05,wP);')
  .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=clamp(metalnessFactor+wM,0.,1.);')
  .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(1.5));')   // 水たまりに映る太陽が、光の玉になって広がるのを抑える
  .replace('#include <normal_fragment_maps>','vec3 wN0=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,wN0,wP*.97));normal=wBump(normal,wH);')};
 m.customProgramCacheKey=()=>'w'+k;return m};
const M={salt:wmat('ground',5,2),conc:wmat('conc',3.2,0),plaster:wmat('plaster',4.6,0),corr:wmat('corr',2.4,1),metal:wmat('metal',1.8,1),grate:wmat('grate',1.1,3),plain:wmat('metal',1.3,1)};

/* ===== 形状の結合 ===== */
const acc={};const A=m=>acc[m]||(acc[m]={p:[],n:[],u:[],c:[],e:[]});const col=new T.Color();
function vbox(m,a,c,ao){const o=A(m),s=M[m].uvs;col.set(c);const {x0,y0,z0,x1,y1,z1}=a;
 const f=(v,n,U)=>{const L=(a,b)=>Math.hypot(v[a][0]-v[b][0],v[a][1]-v[b][1],v[a][2]-v[b][2]),ew=L(0,1),eh=L(1,2);for(const i of[0,1,2,0,2,3]){o.e.push(i==1||i==2?ew:0,i>1?eh:0,ew,eh);const q=v[i];o.p.push(...q);o.n.push(...n);o.u.push(U?q[0]/s:n[0]?q[2]/s:q[0]/s,U?q[2]/s:q[1]/s);const k=ao&&q[1]<=y0+.01?.62:1;o.c.push(col.r*k,col.g*k,col.b*k)}};
 f([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]);f([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]);
 f([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]);f([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]);
 f([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0],1);if(y0>.05)f([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0],1)}
function vgeo(o,g,c,mx){g=g.index?g.toNonIndexed():g;if(mx)g.applyMatrix4(mx);const n=g.attributes.position.count;o.p.push(...g.attributes.position.array);o.n.push(...g.attributes.normal.array);o.u.push(...g.attributes.uv.array);col.set(c);for(let i=0;i<n;i++)o.c.push(col.r,col.g,col.b);if(o.e)for(let i=0;i<n;i++)o.e.push(0,0,0,0)}
const mx=(x,y,z,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1));
function bake(o){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(o.u,2));g.setAttribute('color',new T.Float32BufferAttribute(o.c,3));if(o.e)g.setAttribute('edge',new T.Float32BufferAttribute(o.e,4));return g}
const newAcc=()=>({p:[],n:[],u:[],c:[]});

/* ===== マップ（180度の回転対称） ===== */
const BX=46,BZ=31,boxes=[],SLAB='#d8d6d2',WALL='#cfccc6',YEL='#c98f1c',SLATE='#3b4147',ROSE='#7d4a38',TEAL='#54655c';
const ab=(x0,y0,z0,x1,y1,z1)=>({x0:Math.min(x0,x1),y0,z0:Math.min(z0,z1),x1:Math.max(x0,x1),y1,z1:Math.max(z0,z1)});
function one(m,b,c){if(m)vbox(m,b,c,b.y0<.05);boxes.push(b)}
function B(m,x0,y0,z0,x1,y1,z1,c,sym=1){one(m,ab(x0,y0,z0,x1,y1,z1),c);if(sym)one(m,ab(-x0,y0,-z0,-x1,y1,-z1),c)}
const deco=(m,g,x,y,z,c,ry=0,sym=1,rx=0,rz=0)=>{vgeo(A(m),g.clone(),c,mx(x,y,z,rx,ry,rz));if(sym)vgeo(A(m),g.clone(),c,mx(0,0,0,0,Math.PI,0).multiply(mx(x,y,z,rx,ry,rz)))};
const cyl=(r,h,s=20,r2=r)=>new T.CylinderGeometry(r2,r,h,s);
// 小道具：Poly Haven（CC0）の実物モデル。同じものはまとめて描く。大きさは [横, 高さ, 奥行き] の倍率。反対側にも自動で置く
const PROPM=(window.SALT_PROPS||{meta:{},bin:''}),PROPB=(()=>{const s=atob(PROPM.bin),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);return u.buffer})(),PROPL={};
function propGeo(q){const n=q.nv,g=new T.BufferGeometry(),a=new Uint16Array(PROPB.slice(q.pos,q.pos+n*6)),p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=q.lo[i%3]+a[i]/65535*(q.hi[i%3]-q.lo[i%3]);const r=new Int8Array(PROPB.slice(q.nor,q.nor+n*4)),m=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)m[i*3+k]=r[i*4+k]/127;
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(m,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(PROPB.slice(q.uv,q.uv+n*8)),2));g.setIndex(new T.BufferAttribute(new Uint16Array(PROPB.slice(q.idx,q.idx+q.ni*2)),1));return g}
const propMat=(tx,o={})=>{const m=new T.MeshStandardMaterial({map:TX(tx+'_d',1),normalMap:TX(tx+'_n'),roughnessMap:TX(tx+'_r'),roughness:1,metalness:1,...o});m.map.flipY=m.normalMap.flipY=m.roughnessMap.flipY=false;m.metalnessMap=m.aoMap=m.roughnessMap;return m};
const prop=(name,x,y,z,ry=0,sc=1,sym=1,c)=>{const S=Array.isArray(sc)?V(...sc):V(sc,sc,sc),Q=new T.Quaternion().setFromAxisAngle(V(0,1,0),ry),m=new T.Matrix4().compose(V(x,y,z),Q,S),L=PROPL[name]||(PROPL[name]=[]);L.push([m,c]);if(sym)L.push([new T.Matrix4().makeRotationY(Math.PI).multiply(m),c])};
function propBuild(){const col=new T.Color();for(const k in PROPL)for(const q of PROPM.meta[k]||[]){if(/glass/.test(q.mat))continue;const L=PROPL[k],h=new T.InstancedMesh(propGeo(q),propMat(k),L.length);L.forEach(([m,c],i)=>{h.setMatrixAt(i,m);h.setColorAt(i,col.set(c||'#ffffff'))});h.castShadow=h.receiveShadow=true;h.frustumCulled=false;scene.add(h)}}
// 斜路：見た目は坂、当たり判定は細かい段
function ramp(ax,a0,a1,b0,b1,h,c){const L=Math.abs(a1-a0),n=Math.round(h/.18),d=Math.sign(a1-a0);for(let i=0;i<n;i++){const s=a0+d*L*i/n,e=a1,t=h*(i+1)/n;ax=='x'?B(null,s,t-h/n-.25<0?0:t-h/n-.25,b0,i==n-1?e:s+d*L/n,t,b1):B(null,b0,t-h/n-.25<0?0:t-h/n-.25,s,b1,t,i==n-1?e:s+d*L/n)}
 const ang=Math.atan2(h,L),len=Math.hypot(L,h),w=Math.abs(b1-b0),mid=(a0+a1)/2,bm=(b0+b1)/2,g=new T.BoxGeometry(len,.22,w),e=new T.BoxGeometry(len,.36,.12);
 const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*len/1.6,uv.getY(i)*w/1.6);
 const put=(m,G,off,C,dy)=>ax=='x'?deco(m,G,mid,h/2-.06+dy,bm+off,C,0,1,0,d*ang):deco(m,G,bm+off,h/2-.06+dy,mid,C,Math.PI/2,1,0,-d*ang);
 put('grate',g,0,c,0);put('plain',e,w/2,YEL,.04);put('plain',e,-w/2,YEL,.04)}
// 貼り紙と塗り文字：1枚の絵（4列×8段）にまとめて描き、壁から少し浮かせた板として1つにまとめる
const DECN=[4,8],stickO=newAcc(),stickG=new T.PlaneGeometry(1,.5);
const stick=(i,x,y,z,ry,w,sym=1,flat=0,rz=0)=>{const g=stickG.clone(),u=g.attributes.uv,c=i%4,r=i/4|0;for(let k=0;k<4;k++)u.setXY(k,(c+u.getX(k)*.98+.01)/4,1-(r+1-u.getY(k)*.98-.01)/8);g.scale(w,w,1);if(rz)g.rotateZ(rz);if(flat)g.rotateX(-Math.PI/2);vgeo(stickO,g.clone(),'#ffffff',mx(x,y,z,0,ry));if(sym)vgeo(stickO,g,'#ffffff',mx(0,0,0,0,Math.PI,0).multiply(mx(x,y,z,0,ry)))};
function stickBuild(){const c=document.createElement('canvas');c.width=2048;c.height=2048;const g=c.getContext('2d'),F='900 %px "Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif',f=n=>g.font=F.replace('%',n);let R=7;const rn=()=>(R=(R*16807)%2147483647)/2147483647;
 const cell=(i,draw,wear=1)=>{g.save();g.translate(i%4*512,(i/4|0)*256);g.beginPath();g.rect(0,0,512,256);g.clip();draw();if(wear){g.globalCompositeOperation='destination-out';for(let k=0;k<(wear<1?700:46);k++){let x=rn()*512,y=rn()*256,q=wear<1?1:26+rn()*40;for(let j=0;j<q;j++){g.globalAlpha=.3+rn()*.7;const r=rn()**2*(wear<1?1.5:2.6*wear)+.5;g.beginPath();g.ellipse(x+(rn()+rn()+rn()-1.5)*q*.9,y+(rn()+rn()+rn()-1.5)*q*.55,r*(1+rn()),r,rn()*3,0,7);g.fill()}}}g.restore()};
 const T_=(t,x,y,n,col='#dcdad2',al='left')=>{f(n);g.fillStyle=col;g.textAlign=al;g.textBaseline='middle';g.fillText(t,x,y,500)};
 ['SLTU 204817','SHIO 731054','MNTU 118260','SLTU 990312','KNSU 460725','SHIO 385591'].forEach((t,i)=>cell(i,()=>{T_(t,16,46,66);T_(['22G1','45G1','22G1'][i%3],330,106,44);['MAX GROSS  30,480 KG','TARE         2,230 KG','NET        28,250 KG','CU.CAP.     33.2 CU.M'].forEach((q,k)=>T_(q,170,150+k*26,20))}));
 const plate=(bg,bd,fn)=>()=>{g.fillStyle=bg;g.fillRect(40,8,432,240);g.strokeStyle=bd;g.lineWidth=10;g.strokeRect(50,18,412,220);fn()};
 cell(6,()=>{g.fillStyle='#c98a1c';g.beginPath();g.moveTo(128,20);g.lineTo(236,220);g.lineTo(20,220);g.fill();g.fillStyle='#141414';g.fillRect(118,86,20,74);g.beginPath();g.arc(128,186,12,0,7);g.fill();T_('頭上注意',262,96,58,'#d8a03a');T_('OVERHEAD',262,160,40,'#d8a03a')});
 cell(7,plate('#d9d6cc','#8d1f16',()=>{T_('立入禁止',256,104,92,'#8d1f16','center');T_('KEEP OUT',256,190,46,'#2a2a2a','center')}),.6);cell(8,plate('#8d1f16','#d9d6cc',()=>{T_('火気厳禁',256,104,92,'#e2dfd6','center');T_('NO OPEN FLAME',256,190,40,'#e2dfd6','center')}),.6);
 ['A-1','B-2','C-3','D-4'].forEach((t,k)=>cell(9+k,()=>T_(t,256,136,220,'#cfcdc4','center'),1.6));
 cell(13,()=>{T_('第三倉庫',256,120,110,'#c9c6bc','center');T_('WAREHOUSE No.3',256,206,40,'#c9c6bc','center')},1.5);cell(14,()=>{T_('管理棟',256,110,140,'#cfccc2','center');T_('CONTROL BUILDING',256,212,38,'#cfccc2','center')},1.4);
 cell(15,()=>{g.fillStyle='#c79222';g.fillRect(0,70,512,116);g.fillStyle='#17181a';for(let k=-2;k<9;k++){g.beginPath();g.moveTo(k*70,186);g.lineTo(k*70+36,186);g.lineTo(k*70+100,70);g.lineTo(k*70+64,70);g.fill()}},1.6);
 cell(16,()=>{g.fillStyle='#d2cfc5';g.beginPath();g.moveTo(30,128);g.lineTo(170,30);g.lineTo(170,90);g.lineTo(480,90);g.lineTo(480,166);g.lineTo(170,166);g.lineTo(170,226);g.fill()},1.6);cell(17,plate('#c79222','#17181a',()=>{T_('足もと注意',256,104,82,'#17181a','center');T_('WATCH YOUR STEP',256,190,40,'#17181a','center')}),.7);
 cell(18,plate('#dcd9cf','#2c5a3c',()=>{T_('安全第一',256,128,96,'#2c5a3c','center')}),.7);cell(19,()=>{T_('塩田第七区',256,96,92,'#cfccc2','center');T_('SALTLINE  SECTOR 7',256,186,44,'#cfccc2','center')},1.4);
 // 床の油染み、壁のさび垂れ、黒ずみ
 for(let k=20;k<24;k++)cell(k,()=>{for(let i=0;i<26;i++){const x=256+(rn()-.5)*230,y=128+(rn()-.5)*96,r=18+rn()*52,G=g.createRadialGradient(x,y,1,x,y,r);G.addColorStop(0,'rgba(10,10,12,.34)');G.addColorStop(.7,'rgba(12,12,14,.2)');G.addColorStop(1,'rgba(14,14,16,0)');g.fillStyle=G;g.fillRect(0,0,512,256)}for(let i=0;i<40;i++){g.fillStyle='rgba(10,10,12,.5)';g.beginPath();g.arc(256+(rn()-.5)*400,128+(rn()-.5)*190,1+rn()*4,0,7);g.fill()}},0);
 for(let k=24;k<28;k++)cell(k,()=>{for(let i=0;i<34;i++){const x=40+rn()*432,h=60+rn()*170,w=2+rn()*12,G=g.createLinearGradient(0,6,0,6+h),q=k%2?'74,44,24':'28,26,24';G.addColorStop(0,`rgba(${q},${.2+rn()*.35})`);G.addColorStop(1,`rgba(${q},0)`);g.fillStyle=G;g.fillRect(x,6,w,h)}},0);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(bake(stickO),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.85,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,envMapIntensity:.6}));m.receiveShadow=true;m.renderOrder=1;scene.add(m);return()=>{t.dispose()}}
// 枯れ草：交差した2枚の板
const grassO=newAcc(),tuft=(x,z,s)=>{for(const r of[0,1.2,2.3]){const g=new T.PlaneGeometry(s*1.3,s);g.translate(0,s/2-.02,0);const n=g.attributes.normal;for(let i=0;i<4;i++)n.setXYZ(i,0,1,0);const c=['#ffffff','#d9d3b8','#c4c9a4'][Math.abs(x*9|0)%3];vgeo(grassO,g.clone(),c,mx(x,0,z,0,r+x));vgeo(grassO,g,c,mx(-x,0,-z,0,r+x))}};
function grassBuild(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='rgba(128,112,72,.012)';g.fillRect(0,0,256,256);for(let i=0;i<64;i++){const x=128+rnd(-40,40),h=rnd(70,238)*(1-Math.abs(x-128)/110),b=(x-128)*rnd(.6,2.2)+rnd(-34,34);g.strokeStyle=`hsl(${rnd(38,66)},${rnd(18,34)}%,${rnd(26,48)}%)`;g.lineWidth=rnd(1.6,3.4);g.beginPath();g.moveTo(x,256);g.quadraticCurveTo(x+b*.25,256-h*.6,x+b,256-h);g.stroke()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;const m=new T.Mesh(bake(grassO),new T.MeshStandardMaterial({map:t,vertexColors:true,alphaTest:.4,side:T.DoubleSide,roughness:1,envMapIntensity:.7}));m.receiveShadow=true;scene.add(m)}
// 地面と外周
vbox('salt',{x0:-54,y0:-1,z0:-39,x1:54,y1:0,z1:39},'#ffffff');acc.salt.e.fill(0);
for(const [x0,z0,x1,z1]of[[-48,-33,48,-31.4],[-48,-31.4,-46.4,31.4]])B('conc',x0,0,z0,x1,1.3,z1,SLAB);
// 中央デッキ
B('grate',-9,3.7,-6,9,4,6,'#8d8f90',0);B('plain',-9.1,3.62,-6.15,9.1,3.98,-6,YEL);B('plain',-9.15,3.62,-6,-9,3.98,6,YEL);
for(const x of[-8.4,0])B('conc',x-.4,0,-5.4,x+.4,3.7,-4.6,WALL,1);B('conc',-8.8,0,4.6,-8,3.7,5.4,WALL);
B(null,-1.8,0,-1.8,1.8,12,1.8,0,0);deco('metal',cyl(2.05,12,28),0,6,0,'#b9b8b2',0,0);deco('metal',cyl(2.1,2.2,28,.5),0,13.1,0,YEL,0,0);for(const y of[1.2,5.2,8.6,11.6])deco('plain',cyl(2.14,.28,28),0,y,0,y==8.6?'#8c2f1e':SLATE,0,0);
// 柵：体は通さないが、弾と視線はすき間を通る。動きの判定は1枚の板（soft）、弾の判定は柱と横棒（bars）だけ
const bars=[],bar=(x0,y0,z0,x1,y1,z1)=>bars.push(ab(x0,y0,z0,x1,y1,z1),ab(-x0,y0,-z0,-x1,y1,-z1));
const rail=(x0,z0,x1,z1,y)=>{const X=x0!=x1;B(null,X?x0:x0-.06,y,X?z0-.06:z0,X?x1:x0+.06,y+1,X?z0+.06:z1);boxes[boxes.length-1].soft=boxes[boxes.length-2].soft=true;const l=Math.abs(X?x1-x0:z1-z0),n=Math.max(1,Math.round(l/2));
 for(let i=0;i<=n;i++){const px=X?lerp(x0,x1,i/n):x0,pz=X?z0:lerp(z0,z1,i/n);deco('plain',new T.BoxGeometry(.07,1,.07),px,y+.5,pz,SLATE);bar(px-.04,y,pz-.04,px+.04,y+1,pz+.04)}
 for(const h of[.5,1]){deco('plain',new T.BoxGeometry(X?l:.07,.07,X?.07:l),X?(x0+x1)/2:x0,y+h,X?z0:(z0+z1)/2,YEL);X?bar(x0,y+h-.04,z0-.04,x1,y+h+.04,z0+.04):bar(x0-.04,y+h-.04,z0,x0+.04,y+h+.04,z1)}};
rail(-9,-6,-1.6,-6,4);rail(6.4,-6,9,-6,4);rail(-9,-6,-9,1.6,4);rail(-9,5.4,-9,6,4);
B('conc',-6.6,4,-3.4,-4.2,5.1,-2.9,WALL);B('metal',5,4,-3.6,6.2,5.2,-2.4,TEAL);
ramp('x',-18,-9,2,5,4,'#8d8f90');
// 渡り廊下
B('grate',-18,3.7,-21,1.4,4,-19,'#8d8f90');B('grate',-1.4,3.7,-19,1.4,4,-6,'#8d8f90');rail(-18,-21,1.4,-21,4);rail(1.4,-21,1.4,-10,4);rail(-18,-19,-10,-19,4);rail(-7,-19,-1.4,-19,4);rail(-1.4,-19,-1.4,-13,4);
for(const x of[-14,-6])B('plain',x-.18,0,-20.2,x+.18,3.7,-19.8,SLATE);B('plain',-.2,0,-13.2,.2,3.7,-12.8,SLATE);
// 二階建ての管理棟
const HX0=-30,HX1=-18,HZ0=-26,HZ1=-14;
function wall(ax,at,a0,a1,y0,h,ops,c){let p=a0;const put=(s,e,lo,hi)=>{if(e-s>.01&&hi-lo>.01)ax=='x'?B('plaster',s,lo,at-.15,e,hi,at+.15,c):B('plaster',at-.15,lo,s,at+.15,hi,e,c)};for(const [s,e,lo,hi]of ops){put(p,s,y0,y0+h);put(s,e,y0,y0+lo);put(s,e,y0+hi,y0+h);p=e}put(p,a1,y0,y0+h)}
const W=[1.05,2.4],D=[0,2.6];
// 中には入れない。扉と窓のあった所には、閉じた扉と鎧戸を外側に付ける（見た目だけ）
const shut=(ax,at,out,y0,ops,in_=.02)=>{for(const [s0,e,lo,hi]of ops){const door=lo==0,c=(s0+e)/2,w=e-s0,h=hi-lo,ry=ax=='x'?(out>0?0:Math.PI):(out>0?Math.PI/2:-Math.PI/2),k=at+out*in_,S=door?[w/1.08,h/2.4,.75]:[w/2.1,h/1.85,.75];
  ax=='x'?prop(door?'rollershutter_door':'rollershutter_window_01',c,y0+lo,k,ry,S):prop(door?'rollershutter_door':'rollershutter_window_01',k,y0+lo,c,ry,S)}};
for(const [y0,h,c]of[[0,3.7,WALL],[4,3.4,'#c9b89f']]){wall('x',HZ1,HX0,HX1,y0,h,[],c);wall('x',HZ0,HX0,HX1,y0,h,[],c);wall('z',HX0,HZ0,HZ1,y0,h,[],c);wall('z',HX1,HZ0,HZ1,y0,h,[],c)}
shut('x',HZ1,1,0,[[-28,-26,...W],[-24.6,-22.2,...D],[-21,-19.4,...W]],.13);shut('x',HZ0,-1,0,[[-22,-19.6,...D]],.13);shut('z',HX0,-1,0,[[-20.6,-18.2,...D]],.13);shut('z',HX1,1,0,[[-24.6,-23,...W],[-19,-16.6,...D]],.13);
shut('x',HZ1,1,4,[[-28.6,-25.4,...W],[-23,-20,...W]],.13);shut('x',HZ0,-1,4,[[-27,-24,...W]],.13);shut('z',HX0,-1,4,[[-22,-18,...W]],.13);shut('z',HX1,1,4,[[-21,-19,...D],[-17.6,-15.6,...W]],.13);
B('conc',HX0,3.7,HZ0,HX1,4,HZ1,SLAB);B(null,HX0+.15,0,HZ0+.15,HX1-.15,7.4,HZ1-.15);
B('conc',-30.4,7.4,-26.4,-17.6,7.7,-13.6,'#8f8a84');
// コンテナ置き場
const cont=(x,y,z,al,c)=>{const l=3.1,w=1.25,X=al?w:l,Z=al?l:w;B('corr',x-X,y,z-Z,x+X,y+2.6,z+Z,c);for(const s of[-1,1])for(const h of[.09,2.51])deco('plain',new T.BoxGeometry(al?.16:2*l+.06,.18,al?2*l+.06:.16),x+(al?s*w:0),y+h,z+(al?0:s*w),SLATE);const k=Math.abs(Math.round(x*3+z*5+y*7))%6;for(const s of[-1,1]){const q=s*(w+.045),e=s*(l-1.05);stick(k,al?x+q:x+e,y+1.95,al?z-e:z+q,al?s*Math.PI/2:s>0?0:Math.PI,1.7);if(k%2)stick(6+k%3,al?x+q:x-e,y+1.3,al?z+e:z+q,al?s*Math.PI/2:s>0?0:Math.PI,1.1)}};
cont(-24,0,12,0,'#a4521f');cont(-24,2.6,12,0,'#38586a');cont(-26,0,20,1,'#7e2a1f');cont(-17,0,23,0,'#a9a69c');cont(-14,0,14,1,'#3f5a45');cont(-6,0,20.5,0,'#38586a');cont(-31,0,-6,1,'#a9a69c');
// 物見台とスタート地点の壁
B('grate',-35,3.7,9,-31,4,13,'#8d8f90');for(const [x,z]of[[-34.8,9.2],[-31.2,9.2],[-34.8,12.8],[-31.2,12.8]])B('plain',x-.15,0,z-.15,x+.15,3.7,z+.15,SLATE);rail(-35,9,-31,9,4);rail(-35,9,-35,13,4);rail(-31,9,-31,10,4);rail(-31,12,-31,13,4);ramp('z',22,13,-34.2,-31.8,4,'#8d8f90');
for(const [a,b]of[[-31,-25],[-18,-10],[-4,5],[13,17],[24,31]]){B('conc',-37.3,0,a,-36.7,2.6,b,WALL);B('plain',-37.34,2.6,a-.04,-36.66,2.72,b+.04,YEL)}
// 遮蔽物
let crN=0;const crate=(x,y,z,s,c)=>{if(crN++%3==2){B('metal',x-s/2,y,z-s/2,x+s/2,y+s,z+s/2,c);for(const h of[.05,s-.05])for(const q of[-1,1]){deco('plain',new T.BoxGeometry(s+.03,.1,.05),x,y+h,z+q*s/2,SLATE);deco('plain',new T.BoxGeometry(.05,.1,s+.03),x+q*s/2,y+h,z,SLATE)}return}
 B(null,x-s/2,y,z-s/2,x+s/2,y+s,z+s/2);const n=s>1.2?3:2,h=s/n;for(let i=0;i<n;i++)for(const q of[-1,1]){const t=(crN*7+i*3+q)%5;prop('wooden_military_crate',x,y+i*h+.03*h,z+q*s/4,q>0?0:Math.PI,[s/1.26,h/.445,s/1.045],1,['#d8d6bd','#b9c09c','#e0d6ba','#aab48f','#cbbf9f'][t<0?t+5:t])}};
for(const [x,z,X]of[[-12,-9,1],[-20,-2,0],[-25,4,1],[-13,8.6,1],[-6,11,0],[-10,-25,0],[-4,-27,1],[-31,-29,0],[-38.5,-7,0],[-3,14,1],[-20,28,0]]){B(null,x-(X?1.4:.3),0,z-(X?.3:1.4),x+(X?1.4:.3),1.15,z+(X?.3:1.4));for(const s of[-1,1]){const st=(Math.round(x*3+z+s))%3==0;prop(st?'concrete_road_barrier':'concrete_road_barrier_02',x+(X?s*.7:0),0,z+(X?0:s*.7),(X?0:Math.PI/2)+(s>0?Math.PI:0),st?[.9,1.37,.92]:[.89,1.035,1.3])}}
for(const [x,y,z,s,c]of[[-16,0,-10,1.3,YEL],[-14.6,0,-10.4,1.3,TEAL],[-15.6,1.3,-10.2,1.1,ROSE],[-22,0,7.6,1.3,TEAL],[-10.5,0,27,1.4,YEL],[-9,0,27.2,1.4,TEAL],[-5,0,1.6,1.3,YEL],[-33,0,1,1.4,TEAL],[-33.2,0,2.6,1.4,YEL],[-41,0,14,1.4,YEL],[-41,0,-18,1.4,TEAL]])crate(x,y,z,s,c);
for(const [x,z]of[[-39,25],[-13,-15]]){B(null,x-1.5,0,z-1.5,x+1.5,5,z+1.5);deco('metal',cyl(1.7,4.6,40),x,2.3,z,'#a7a69f');deco('metal',new T.SphereGeometry(1.7,32,12,0,7,0,Math.PI/2),x,4.6,z,'#7d7a74');deco('plain',cyl(1.74,.2),x,3.6,z,SLATE)}
// 高い壁（立ったまま隠れられる）と、追加のコンテナ・箱
for(const [x,z,X,l]of[[-22,-9.6,1,2.5],[-27,1.5,0,2.2],[-12,17.6,1,2.5],[-2,24.5,0,2.2],[-8,-12,0,2],[-30,6,1,2],[-20,17.6,0,2],[-5,-23.6,1,2],[-33.5,-14,1,1.5],[-15,-4,0,1.6],[-36,20,1,1.6]]){B('conc',x-(X?l:.25),0,z-(X?.25:l),x+(X?l:.25),2.6,z+(X?.25:l),WALL);B('plain',x-(X?l+.04:.29),2.6,z-(X?.29:l+.04),x+(X?l+.04:.29),2.72,z+(X?.29:l+.04),YEL)}
cont(-12,0,-29.5,0,'#3f5a45');cont(-23.6,0,-4.5,1,'#a4521f');cont(-40,0,-27,1,'#7e2a1f');
for(const [x,y,z,s0,c]of[[-18,0,-6.5,1.4,ROSE],[-29,0,-10.5,1.4,YEL],[-28,0,15.5,1.4,TEAL],[-9.5,0,9.5,1.3,ROSE],[-1.5,0,-16,1.4,YEL],[-1.3,1.4,-16,1.1,TEAL],[-35,0,-22,1.4,TEAL],[-16,0,28,1.4,ROSE],[-27.5,0,24.5,1.3,YEL],[-7,0,-8.6,1.3,TEAL]])crate(x,y,z,s0,c);
// 建物の外側の配管：雨どい、電線管と分電箱、扉の上の灯り（どれも見た目だけ）
const pipes=(x0,z0,x1,z1,h)=>{const P='#5d605f',D='#3a3c3e';for(const [x,z]of[[x0+.35,z1+.09],[x1+.09,z0+.35]]){deco('metal',cyl(.055,h-.05,12),x,h/2,z,P);for(let y=.5;y<h;y+=1.4)deco('metal',cyl(.068,.05,12),x,y,z,D);deco('metal',cyl(.055,.22,12),x,.1,z,P,0,1,.9)}
 const y=Math.min(h-.35,3.05);deco('metal',cyl(.022,x1-x0-.6,8),(x0+x1)/2,y,z1+.05,D,0,1,0,Math.PI/2);deco('metal',cyl(.022,y-1.5,8),x0+2.6,(y+1.5)/2,z1+.05,D);deco('metal',new T.BoxGeometry(.3,.42,.14),x0+2.6,1.5,z1+.09,'#6f7472');deco('metal',cyl(.022,z1-z0-.6,8),x0-.05,y-.12,(z0+z1)/2,D,0,1,Math.PI/2);deco('plain',new T.BoxGeometry(.26,.12,.16),x1-1.3,2.72,z1+.09,D);deco('plain',new T.BoxGeometry(.2,.03,.12),x1-1.3,2.65,z1+.1,'#e8e2cc')};
// 小さな建物（中には入れない）。壁に閉じた扉と鎧戸、屋根にひさしと換気口。h が高いものは二階建ての見た目にする
const hut=(x0,z0,x1,z1,h,c,roof)=>{B('plaster',x0,0,z0,x1,h,z1,c);B('conc',x0-.3,h,z0-.3,x1+.3,h+.26,z1+.3,roof);const mxm=(x0+x1)/2,mz=(z0+z1)/2,two=h>5;
 for(const y0 of two?[0,h/2]:[0]){shut('x',z1,1,y0,y0?[[mxm-1.4,mxm+1.4,1.05,2.4]]:[[x0+.6,x0+2.2,1.05,2.4],[x1-2,x1-.6,0,2.4]]);shut('x',z0,-1,y0,[[mxm-1,mxm+1,1.05,2.4]]);shut('z',x0,-1,y0,y0?[[mz-.9,mz+.9,1.05,2.4]]:[[mz-.7,mz+.7,0,2.4]]);shut('z',x1,1,y0,[[mz-.9,mz+.9,1.05,2.4]])}
 if(two)B('plain',x0-.08,h/2-.12,z0-.08,x1+.08,h/2+.12,z1+.08,SLATE);B(null,mxm-.5,h+.26,mz-.4,mxm+.5,h+.9,mz+.4);prop('exterior_aircon_unit',mxm+.62,h+.55,mz,0,[1.2,1,1.6]);if(!two){prop('exterior_aircon_unit',x0+.1+.75,2.95,z0-.2,Math.PI,.8);prop('utility_box_01',x1+.2,0,z0+.5,Math.PI/2,[1,1,.9]);B(null,x1,0,z0+.24,x1+.4,1.1,z0+.76)}else prop('exterior_aircon_unit',x1+.2,4.4,z0+.9,Math.PI/2,.9);pipes(x0,z0,x1,z1,h)};
hut(-20,6.5,-15.5,10.5,6.6,'#c7bfae','#8f8a84');hut(-9.5,-18,-4.5,-14,3.4,'#a9b0a6','#7c7a76');hut(-35.5,-20.2,-31.5,-16.4,3.6,'#cbbca2','#8f8a84');hut(-7.2,25,-3.4,29.5,3.6,'#b8a58c','#7c7a76');
for(const [x,z,X,l]of[[-18,13,1,1.5],[-12,23.5,0,1.8],[-34,-9.6,1,1.5],[-22,22,1,1.5],[-16,-24,0,1.6]]){B('conc',x-(X?l:.25),0,z-(X?.25:l),x+(X?l:.25),2.6,z+(X?.25:l),WALL);B('plain',x-(X?l+.04:.29),2.6,z-(X?.29:l+.04),x+(X?l+.04:.29),2.72,z+(X?.29:l+.04),YEL)}
// 塩の山（登れる段）
const lump=(r,h,n=40)=>{const g=new T.SphereGeometry(1,n,n/2|0,0,6.2832,0,Math.PI/2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.1*Math.sin(x*7+z*3)+.07*Math.sin(z*11-x*4)+.05*Math.sin(x*23+z*19);p.setXYZ(i,x*r*k,(1-Math.hypot(x,z))*h*k*.98+.02,z*r*k)}g.computeVertexNormals();const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/3,p.getZ(i)/3);return g};
for(const [x,z,r]of[[-29,28,1]]){B(null,x-2,0,z-2,x+2,.5,z+2);B(null,x-1.4,.5,z-1.4,x+1.4,1.1,z+1.4);B(null,x-.8,1.1,z-.8,x+.8,1.7,z+.8);deco('plaster',lump(3,2.25),x,0,z,'#f4f2ee')}
// 置き物：樽、発電機、袋、燃料缶、配電箱。大きいものだけ当たり判定がある
const barrel=(x,z,k,ry=0)=>{prop(k?'Barrel_01':'barrel_03',x,0,z,ry,k?1.08:1,1,k?'#ffffff':['#ffffff','#b9b39c','#8f9a86'][Math.abs(Math.round(x*7+z))%3]);B(null,x-.3,0,z-.3,x+.3,.93,z+.3)};
for(const [x,z,k]of[[-29.3,-13.2,0],[-28.6,-13.3,1],[-28.95,-12.7,0],[-15.1,9.6,0],[-15,8.9,0],[-31.1,-19.6,1],[-3,26.2,0],[-2.95,26.95,1],[-27.8,-26.8,0],[-41.6,3.4,0],[-41.9,4.1,0],[-41.2,4.05,1],[-10,-17.4,0]])barrel(x,z,k,x*3);
for(const [x,z,r]of[[-20.8,-13.2,.3],[-36.1,-17.6,1.6],[-41.8,-9.6,1.4],[-9.7,-20.6,-.2]]){prop('portable_generator',x,0,z,r,1.25);B(null,x-.45,0,z-.4,x+.45,.75,z+.4)}
for(const [x,z,r]of[[-22.6,14,.2],[-13.2,-9.2,1.2],[-24.2,-8.7,.4],[-31,-10.3,2.1],[-8.3,22.2,.1],[-3.2,-7.6,1.8]])for(let i=0;i<3;i++)prop('cement_bag',x+[0,.05,.5][i],[0,.16,0][i],z+[0,.04,.1][i],r+i*.35,1.1);
for(const [x,z,r]of[[-19.9,-12.9,1],[-41.3,-10.4,.2],[-36,-16.8,2.5],[-14.9,7.4,1.5]])for(const q of[0,.24])prop('metal_jerrycan_green',x,.03,z+q,r,.95);
for(const [x,z,r]of[[-29.7,-15.2,-1.57],[-17.65,-22,1.57]]){prop('utility_box_01',x+(r>0?.05:-.5),0,z,r,[1.3,1.25,1]);B(null,x-.3,0,z-.35,x+.3,1.35,z+.35)}
for(const [x,y,z]of[[-5.9,4,4.9],[-28.2,0,3.2],[-13.4,0,20.2]]){prop('old_military_crate',x+.505,y,z,0);B(null,x-.42,y,z-.24,x+.42,y+.3,z+.32)}
pipes(-30.15,-26.15,-17.85,-13.85,7.4);
// 文字、標識、染み。向きは ry（0=+Z向き、PI=-Z向き、PI/2=+X向き、-PI/2=-X向き）
{const h=Math.PI/2,P=Math.PI;stick(14,-26.9,3.2,-13.83,0,2.7);stick(19,-17.83,6.2,-23.5,h,3.6);stick(13,-17.8,3.2,10.53,0,2.6);stick(18,-7,2.85,-13.97,0,1.5);
for(const [i,x,z,X,s,w,y]of[[9,-22,-9.6,1,1,1.9,1.45],[7,-21,-9.6,1,-1,1.1,1.6],[10,-27,1.5,0,1,1.9,1.45],[17,-27,.6,0,-1,1.1,1.6],[11,-12,17.6,1,1,1.9,1.45],[15,-12,17.6,1,-1,2.4,1.9],[12,-2,24.5,0,-1,1.9,1.45],[8,-8,-12.8,0,1,1.1,1.6],[16,-30,6,1,-1,1.8,1.5],[9,-20,17.6,0,1,1.7,1.5],[18,-5,-23.6,1,1,1.2,1.6],[10,-18,13,1,-1,1.7,1.5],[7,-12,23.5,0,1,1.1,1.6],[11,-34,-9.6,1,1,1.7,1.5],[15,-22,22,1,1,2.2,1.9],[17,-16,-24,0,1,1.1,1.6],[12,-36,20,1,-1,1.7,1.5],[8,-33.5,-14,1,1,1.1,1.6]])stick(i,x+(X?0:s*.262),y,z+(X?s*.262:0),X?(s>0?0:P):s*h,w);
for(const [x,z,X,l]of[[-22,-9.6,1,2.5],[-27,1.5,0,2.2],[-12,17.6,1,2.5],[-2,24.5,0,2.2],[-8,-12,0,2],[-30,6,1,2],[-20,17.6,0,2],[-5,-23.6,1,2],[-18,13,1,1.5],[-12,23.5,0,1.8],[-22,22,1,1.5]])for(const s of[-1,1])for(const e of[-.5,.5])stick(24+Math.abs(Math.round(x+z+s+e*2))%4,x+(X?e*l:s*.258),2.06,z+(X?s*.258:e*l),X?(s>0?0:P):s*h,2);
stick(6,-9.17,3.8,-2,-h,1.3);for(const z of[-4.5,3.2])stick(15,-9.17,3.8,z,-h,1.3);
for(let i=0;i<34;i++)stick(20+i%4,rnd(-44,44),.006+i*.0002,rnd(-29,29),rnd(6.28),rnd(1.8,4.6),0,1)}
// たるんだ電線
for(const [a,b,d]of[[[-18,7.7,-15],[-9.4,3.7,-15.5],.7],[[-18,7.6,-14.2],[-18.2,6.9,6.4],1.7],[[-29.9,7.7,-14],[-31.3,6.7,10.9],2],[[-15.6,6.9,8.5],[-7.2,3.9,25.3],1.4],[[-20.2,6.9,10.4],[-31.2,6.6,12.6],1.2],[[-9.4,3.7,-17.8],[-31.6,3.9,-18.3],1]]){const A=V(...a),B2=V(...b);for(const o of[0,.12]){const c=new T.CatmullRomCurve3([0,.25,.5,.75,1].map(t=>A.clone().lerp(B2,t).add(V(o,-d*(1+o)*4*t*(1-t),o))));deco('plain',new T.TubeGeometry(c,28,.013,5),0,0,0,'#141516')}}
// 小石と、壁ぎわの枯れ草
{const cl=(x,z,r)=>boxes.every(b=>b.y0>.4||x+r<b.x0||x-r>b.x1||z+r<b.z0||z-r>b.z1),base=new T.IcosahedronGeometry(1,1),near=(x,z)=>boxes.some(b=>b.y0<.3&&b.y1>1&&x+.55>b.x0&&x-.55<b.x1&&z+.55>b.z0&&z-.55<b.z1);let n=0,k=0;while(n<330&&k++<4000){const x=rnd(-46,46),z=rnd(-31,31);if(!cl(x,z,.1)||!near(x,z)&&Math.random()<.72)continue;n++;const g=base.clone(),p=g.attributes.position,s=rnd(.012,.05)*(Math.random()<.12?2.1:1),q=rnd(9);for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),f=s*(.75+.4*Math.sin(a*3+q)*Math.cos(b*4-q)+.2*Math.sin(c*5+q));p.setXYZ(i,a*f,b*f*.7,c*f)}g.computeVertexNormals();deco('conc',g,x,s*.3,z,['#b5b0a6','#8f8b84','#c9c4ba'][n%3],rnd(6),0)}
n=k=0;while(n<150&&k++<6000){const x=rnd(-46,0),z=rnd(-31,31);if(!cl(x,z,.12)||!near(x,z)||Math.abs(x)<10&&Math.abs(z)<7)continue;n++;tuft(x,z,rnd(.16,.42))}}
propBuild();stickBuild();grassBuild();
// 遠景：かすんだ山並み、塩の山、荷役の橋形の機械、干上がりかけた塩田の区切り
{const o=(m,g,x,y,z,c,ry)=>deco(m,g,x,y,z,c,ry,0),N=(a,k)=>Math.sin(a*k+k)*.5+Math.sin(a*k*2.3+1.7*k)*.3+Math.sin(a*k*5.1)*.2;
for(const [R0,H,c]of[[520,92,'#59605f'],[400,46,'#5d5d55']]){const n=720,m=14,P=[],q=(i,k)=>{const a=i/n*6.28318,t=k/m,rid=.58+.5*N(a,5)+.24*N(a,17)+.08*N(a,53),sh=t<.72?t/.72:1-(t-.72)*.9,det=(Math.sin(a*83+t*9)*.5+Math.sin(a*197-t*21)*.3+Math.sin(a*431+t*37)*.2)*(.05+.13*t),r=R0-95+t*150+Math.sin(a*37+t*6)*9;return[Math.cos(a)*r,Math.max(0,H*rid*Math.pow(sh,1.35)+H*det*sh)-3,Math.sin(a)*r]};for(let i=0;i<n;i++)for(let k=0;k<m;k++){const A=q(i,k),B=q(i+1,k),C=q(i+1,k+1),D=q(i,k+1);P.push(...A,...B,...C,...A,...C,...D)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();const h=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:1,side:T.DoubleSide}));h.frustumCulled=false;scene.add(h)}
for(let i=0;i<26;i++){const a=i/26*6.283+rnd(.12),r=rnd(78,210),h=rnd(3,12);o('plaster',lump(h*1.7,h,28),Math.cos(a)*r,-.7,Math.sin(a)*r,'#efede8',a)}
for(const [x,z,r]of[[-72,-58,.5],[86,46,2.4],[14,-88,1.2]]){const c=Math.cos(r),S=Math.sin(r);for(const s of[-3,3])for(const e of[-1,1]){o('plain',new T.BoxGeometry(.7,27,.7),x+s*c+e*7*S,13,z-s*S+e*7*c,'#9a4a1c',r)}for(const s of[-3,3])o('plain',new T.BoxGeometry(.9,1.5,46),x+s*c,26,z-s*S,'#9a4a1c',r);for(let i=-5;i<6;i++)o('plain',new T.BoxGeometry(6,.3,.3),x+i*4*S,26.6,z+i*4*c,'#6d3514',r)}
for(let i=-5;i<6;i++){o('conc',new T.BoxGeometry(1.4,.8,360),i*62+20,-.6,0,SLAB);o('conc',new T.BoxGeometry(700,.8,1.4),0,-.6,i*48+22,SLAB)}}
for(const m in acc){const h=new T.Mesh(bake(acc[m]),M[m]);h.castShadow=m!='salt';h.receiveShadow=true;scene.add(h)}
const waveN=(()=>{const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n),W=[];for(let i=0;i<26;i++){const a=Math.random()*6.283,k=2+Math.random()*13|0;W.push([Math.round(Math.cos(a)*k),Math.round(Math.sin(a)*k),Math.random()*6.283,1/(k+2)])}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let u=0,v=0;for(const [a,b,p,h]of W){const c=Math.cos((a*x+b*y)/n*6.28318+p)*h;u+=c*a;v+=c*b}const o=(y*n+x)*4;d.data[o]=128+u*10;d.data[o+1]=128+v*10;d.data[o+2]=255;d.data[o+3]=255}g.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(170,170);t.anisotropy=8;return t})();
const water=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshStandardMaterial({color:0x39403c,roughness:.07,metalness:0,normalMap:waveN,normalScale:new T.Vector2(.35,.35)}));water.rotation.x=-Math.PI/2;water.position.y=-.9;scene.add(water);
// 看板
const sign=(t,x,y,z,ry,s=2.4,c='#7e2417')=>{const m=new T.MeshStandardMaterial({map:tex(256,g=>{g.fillStyle=c;g.font='150px "Dela Gothic One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,136,240)},false),transparent:true,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2});for(const k of[0,1]){const p=new T.Mesh(new T.PlaneGeometry(s,s),m);p.position.set(k?-x:x,y,k?-z:z);p.rotation.y=ry+k*Math.PI;p.receiveShadow=true;scene.add(p)}};
// 跳躍台とジップライン
const PADS=[[3.9,-10.5,0,1],[-3.9,10.5,0,-1]].map(([x,z,dx,dz])=>{const g=new T.Group();g.position.set(x,0,z);const a=new T.Mesh(cyl(1.15,.16,24),new T.MeshStandardMaterial({color:0x4a4c4d,map:M.grate.map,normalMap:M.grate.normalMap,roughness:.62,metalness:.6}));a.position.y=.08;const r=new T.Mesh(new T.TorusGeometry(.82,.03,8,40),new T.MeshBasicMaterial({color:0xffc56a}));r.rotation.x=Math.PI/2;r.position.y=.2;g.add(a,r);scene.add(g);return{x,z,dx,dz,r}});
const ZIPS=[[V(-31.4,6.7,11),V(-8.4,6.7,5.7)],[V(31.4,6.7,-11),V(8.4,6.7,-5.7)]];
for(const [a,b]of ZIPS){const d=b.clone().sub(a),m=new T.Mesh(cyl(.035,d.length(),6),new T.MeshStandardMaterial({color:0x1c1d1f,roughness:.5,metalness:.6}));m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());scene.add(m);for(const p of[a,b]){const q=new T.Mesh(cyl(.09,2.9,8),new T.MeshStandardMaterial({color:YEL,roughness:.6}));q.position.set(p.x,5.4,p.z);q.castShadow=true;scene.add(q)}}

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

