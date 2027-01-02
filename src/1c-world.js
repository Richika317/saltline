/* ===== テクスチャ ===== */
function tex(n,fn,rep=true){const c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}

/* ===== 世界の材質 =====
 模様は絵ではなくシェーダーで描く（近づいてもぼけない）。色は頂点の色。どれも「水彩のむら＋模様の線＋角の明るい線」でできている。
 w.q=面の上の座標（m）、w.top=上を向いた面、w.c=色。edge は箱の縁までの距離 */
const WLIB=`varying vec4 vE;varying vec3 vW,vNw;varying vec2 vUw;uniform sampler2D uSkyT;
float gl(float x,float w){float d=abs(fract(x-.5)-.5),a=fwidth(x)+1e-5;return (1.-smoothstep(w,w+a*1.3,d))*clamp(w/a*1.6,0.,1.);}
float cell(vec2 p,out vec2 id){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y)),o=vec2(h21(i+g),h21(i+g+17.3));vec2 r=g+.15+o*.7-f;float d=dot(r,r);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
// 水の上の光の点：ます目ごとに1つ、ばらばらの時刻にまたたく。遠くでも消えないよう、画面で1.2画素より小さくしない
float glint(vec2 p,float s,float den){vec2 g=p/s,i=floor(g),f=fract(g)-.5;float r=h21(i+3.1);if(r>den)return 0.;vec2 o=vec2(h21(i+7.7),h21(i+1.9))-.5;f=(f-o*.6)*s;float a=max(length(fwidth(p))*.62,.006),tw=pow(max(0.,sin(uTime*(1.1+2.2*h21(i+5.))+r*90.)),9.),R=max(.030*(.5+h21(i+9.)),a*1.2),d=abs(f.x)+abs(f.y)*1.5;return smoothstep(R+a,R*.35,d)*tw;}
uniform sampler2D uCan;uniform vec2 uCB;
vec3 skyAt(vec3 v){v.y=max(v.y,.004);v=normalize(v);return textureLod(uSkyT,vec2(atan(v.z,v.x)/6.28318+.5,asin(v.y)/1.570796),0.).rgb;}`;
const WPRE=`vec3 an=abs(vNw);bool top=an.y>.6;vec2 q=top?vW.xz:an.x>.6?vec2(vW.z,vW.y):an.z>.6?vec2(vW.x,vW.y):vec2(dot(vW.xz,normalize(vec2(-vNw.z,vNw.x)+1e-5)),vW.y);
vec3 c=diffuseColor.rgb;float fw=length(fwidth(vW))+1e-6,bl=fb(q*.31+vNw.xz*7.3);
c=mix(c,c*vec3(.90,.93,1.02),smoothstep(.46,.50,bl)*.45);c*=.96+.08*fb(q*1.9+3.);`;
const WEND=`if(vE.z>.001){vec2 d2=min(vE.xy,vE.zw-vE.xy);float ed=min(d2.x,d2.y),sz=min(vE.z,vE.w),w=min(.028,sz*.14)*(.75+.5*n21(q*7.));c=mix(c,min(c*1.16+.07,vec3(1.)),(1.-smoothstep(w,w+fw*1.2,ed))*clamp(w/fw,0.,1.)*.75);}
if(!top){float ft=smoothstep(.85,.0,vW.y+(fb(q*1.3)-.5)*.5);c*=mix(vec3(1.),vec3(.80,.83,.93),ft*.8);}else if(vNw.y<0.)c*=vec3(.72,.74,.86);
diffuseColor.rgb=c;`;
const WPAT={
 plain:``,
 // コンクリート：型枠の線と丸い穴
 conc:`{vec2 g=q/vec2(1.8,.9);float l=max(gl(g.x,.006),gl(g.y,.012));c*=1.-.20*l;vec2 h=(fract(g*vec2(2.,1.)+vec2(.5,.5))-.5)*vec2(.9,.9);if(!top)c*=1.-.22*(1.-smoothstep(.030,.030+fw*1.5,length(h)))*smoothstep(.05,.01,fw);}`,
 // しっくい：刷毛の跡のような平たい塗り
 plaster:`{float s=fb(q*vec2(.8,2.2)+9.);c=mix(c,min(c*1.07+.02,vec3(1.)),smoothstep(.55,.57,s));c*=1.-.05*smoothstep(.36,.34,s);}`,
 // 板張り（横）と（縦）
 wood:`{vec2 g=top?q.yx:q;float r=g.y/.2,id=floor(r),x=g.x+h21(vec2(id,3.))*5.;c*=.88+.22*h21(vec2(id,floor(x/2.4)));float gr=n21(vec2(x*1.4,g.y*46.)+id*9.);c*=1.-.12*smoothstep(.60,.66,gr)*smoothstep(.03,.008,fw);c*=1.-.42*gl(r,.035)-.3*gl(x/2.4,.004);}`,
 woodv:`{vec2 g=top?q:q.yx;float r=g.y/.18,id=floor(r);c*=.88+.22*h21(vec2(id,5.));float gr=n21(vec2(g.x*1.2,g.y*46.)+id*9.);c*=1.-.12*smoothstep(.60,.66,gr)*smoothstep(.03,.008,fw);c*=1.-.45*gl(r,.04);}`,
 // れんが
 brick:`{vec2 g=q/vec2(.42,.15);g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g);c*=.86+.26*h21(id);c=mix(c,vec3(.80,.77,.76),max(gl(g.x,.022),gl(g.y,.06))*.8);}`,
 // 四角い敷石、タイル
 tile:`{vec2 g=q/.6;vec2 id=floor(g);c*=.93+.13*h21(id);float l=max(gl(g.x,.014),gl(g.y,.014));c*=1.-.26*l;}`,
 // 波板：縦のしま
 corr:`{float g=(top?q.y:q.x)/.26,f=fract(g);float s=smoothstep(.0,.06,f)-smoothstep(.5,.56,f);c=mix(c*.80,c*1.04,mix(.65,s,smoothstep(.16,.05,fw)));if(!top)c*=1.-.25*gl(q.y/1.3,.006);}`,
 // かわら屋根：uv は（棟に沿って, 流れに沿って）の長さ
 roof:`{vec2 g=vUw/vec2(.30,.34);float f=fract(g.x),r=fract(g.y);float s=smoothstep(.02,.12,f)-smoothstep(.62,.74,f),k=smoothstep(.12,.04,fw);c*=mix(1.,.74+.36*s,k);c*=1.-.45*(1.-smoothstep(.07,.10,r))*k;c*=.93+.12*h21(floor(g));}`,
 // 金網の床
 deck:`{vec2 g=q/.16;float l=max(gl(g.x,.10),gl(g.y,.10));c*=1.-.30*l*smoothstep(.09,.03,fw);vec2 b=q/1.6;c*=1.-.35*max(gl(b.x,.012),gl(b.y,.012));}`,
 // 石垣、石畳：不ぞろいの石
 stone:`{vec2 id;float e=cell(q*vec2(1.25,1.6),id);c*=.86+.24*h21(id);float a=fwidth(e)+.001;c*=1.-.42*(1.-smoothstep(.05,.05+a*1.5,e))*clamp(.09/a,0.,1.);c=mix(c,min(c*1.10+.03,vec3(1.)),smoothstep(.10,.12,e)*(1.-smoothstep(.17,.19,e))*.6);}`,
 pave:`{vec2 g=q/vec2(1.2,.8);g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g);c*=.90+.18*h21(id);float l=max(gl(g.x,.012),gl(g.y,.018));c*=1.-.32*l;}`,
 // 道：小さな粒と、濃い継ぎはぎ
 road:`{c*=1.-.10*smoothstep(.60,.62,fb(q*.16+20.));float d=n21(q*26.);c*=1.+(.10*step(.80,d)-.10*step(d,.16))*smoothstep(.03,.008,fw);}`,
 grass:`{float a=fb(q*.22+5.),b=fb(q*.9+2.);c=mix(c,c*vec3(1.18,1.10,.72),smoothstep(.50,.53,a)*.6);c=mix(c,c*vec3(.78,.90,.86),smoothstep(.56,.58,b)*.55);float s=n21(q*vec2(24.,9.)+n21(q*3.)*4.);c=mix(c,c*1.22+.01,step(.80,s)*smoothstep(.05,.015,fw)*.7);}`,
 sand:`{float r=sin((q.y+n21(q*.5)*1.6)*7.+n21(q*1.7)*2.);c*=1.-.05*smoothstep(.55,.75,r);c*=1.+.05*step(.85,n21(q*30.))*smoothstep(.03,.008,fw);}`,
 // 塩の湖：うすく水の張った白い地面。空が映る
 salt:`{float w=fb(q*.09+11.)+(n21(q*.9)-.5)*.018;vec2 id;float e=cell(q*.34+.35*vec2(n21(q*.7),n21(q*.7+5.)),id),a=fwidth(e)+.001,k=smoothstep(.10,.02,fw);c=mix(c,vec3(1.),(1.-smoothstep(.03,.03+a*1.5,e))*.85*clamp(.07/a,0.,1.));wet=smoothstep(.425,.437,w);float dp=smoothstep(.43,.60,w);
c*=mix(vec3(1.),vec3(.90,.94,.97),smoothstep(.385,.43,w)*(1.-wet));c=mix(c,c*mix(vec3(.66,.90,.97),vec3(.30,.66,.84),dp),wet*.85);
if(wet>.01){vec2 i2;vec2 qq=q+vec2(sin(q.y*1.7+uTime*.6),cos(q.x*1.5-uTime*.5))*.10;float n=cell(qq*1.15+uTime*.03,i2);c+=vec3(.10,.13,.12)*(1.-smoothstep(.02,.10,n))*wet*k*(1.-.7*dp);}
c=mix(c,vec3(1.),(smoothstep(.424,.430,w)-smoothstep(.436,.446,w))*.75);}`,
 leaf:``,glow:``,glass:``};
// 木もれ日：木の位置を1枚の小さな絵（canC）に丸くぼかして描いておき、地面のシェーダーがそこだけに葉の影と光の粒を描く。影の地図だけだと、葉の影はぼやけて1つの塊になる
const canC=document.createElement('canvas');canC.width=canC.height=256;const canT=new T.CanvasTexture(canC);canT.flipY=false;const CANU={value:canT},CANB={value:new T.Vector2(50,40)};let CAN_=[];
function canDraw(){const g=canC.getContext('2d'),W=CANB.value.set(BX+6,BZ+6);g.fillStyle='#000';g.fillRect(0,0,256,256);g.globalCompositeOperation='lighter';for(const [x,z,h,r]of CAN_){const k=h/Math.max(.35,SUN.y),X=(x-SUN.x*k)/W.x*128+128,Z=(z-SUN.z*k)/W.y*128+128,rx=r/W.x*128,rz=r/W.y*128;g.save();g.translate(X,Z);g.scale(rx,rz);const d=g.createRadialGradient(0,0,0,0,0,1);d.addColorStop(0,'#e8e8e8');d.addColorStop(.45,'#9a9a9a');d.addColorStop(1,'#000');g.fillStyle=d;g.fillRect(-1,-1,2,2);g.restore()}g.globalCompositeOperation='source-over';canT.needsUpdate=true;CAN_=[]}
const wmat=(k,o={},post='')=>toon({vertexColors:true,...o},['attribute vec4 edge;varying vec4 vE;varying vec3 vW,vNw;varying vec2 vUw;','vE=edge;vW=(modelMatrix*vec4(position,1.)).xyz;vNw=normalize(mat3(modelMatrix)*normal);vUw=uv;'],
 [WLIB,`float wet=0.;${WPRE}${WPAT[k]}${WEND}`,`if(wet>.01){vec3 V=normalize(vW-cameraPosition),R=reflect(V,vec3(sin(vW.x*3.+uTime*.7)*.012,1.,sin(vW.z*2.6-uTime*.6)*.012));float f=.18+.62*pow(1.-max(-V.y,0.),2.2);tC=mix(tC,skyAt(R)*mix(.72,1.,lit),wet*f);tC+=uSun*glint(vW.xz+vec2(uTime*.05,0.),.46,.34)*wet*mix(.25,1.1,lit);}
if(top){vec2 cu=vW.xz/uCB*.5+.5;float m=texture2D(uCan,cu).r;if(m>.02){vec2 w=vW.xz+vec2(sin(uTime*.9+vW.z*.6),cos(uTime*.7+vW.x*.5))*.07;float n=n21(w*2.1)*.55+n21(w*5.3+4.)*.45,e=.014+fw*2.,sh=smoothstep(.50-e,.50+e,n+(m-.62)*.42)*smoothstep(.02,.22,m),sp=smoothstep(.66-e,.66+e,n21(w*3.1+11.)*.6+n21(w*7.+2.)*.4)*smoothstep(.45,.8,m);tC*=mix(vec3(1.),shK/max(uSun,vec3(.01)),sh*lit*.78);tC*=mix(vec3(1.),uSun/max(shK,vec3(.2)),sp*(1.-lit)*.55);}}${post}`],{uSkyT:{value:skyT},uCan:CANU,uCB:CANB},'w'+k);
const M={};for(const k of['plain','conc','plaster','wood','woodv','brick','tile','corr','roof','deck','stone','pave','road','grass','sand','salt'])M[k]=wmat(k);
M.roof.side=T.DoubleSide;
// 光る物：昼も夜も同じ明るさ。にじみが付く
M.glow=toon({vertexColors:true},[],['','dE=diffuseColor.rgb*1.25;diffuseColor.rgb*=.0;']);
// 窓ガラス：空を映し、斜めの光の筋を入れる
M.glass=toon({vertexColors:true},['attribute vec4 edge;varying vec4 vE;varying vec3 vW,vNw;varying vec2 vUw;','vE=edge;vW=(modelMatrix*vec4(position,1.)).xyz;vNw=normalize(mat3(modelMatrix)*normal);vUw=uv;'],[WLIB,'',`{vec3 V=normalize(vW-cameraPosition);vec3 R=reflect(V,vNw);vec3 s=skyAt(vec3(R.x,abs(R.y)*.8+.12,R.z));float d=fract((vW.x+vW.z+vW.y*.8)*.42);float st=smoothstep(.10,.11,d)-smoothstep(.30,.31,d)+smoothstep(.36,.37,d)-smoothstep(.42,.43,d);tC=mix(diffuseColor.rgb*mix(.75,1.,lit),s,.62)+vec3(.16,.17,.18)*st*mix(.5,1.,lit);}`],{uSkyT:{value:skyT}},'glass');
// 木の葉：葉のかたまりの絵を、球に沿った向きで塗る。陰が大きな形になる
const leafT=tex(256,g=>{const L=(x,y,s,a)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(-s,0);g.quadraticCurveTo(0,-s*.62,s,0);g.quadraticCurveTo(0,s*.62,-s,0);g.fill();g.restore()};for(let i=0;i<150;i++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*98,k=.80+Math.random()*.2;g.fillStyle=`rgb(${255*k|0},${255*k|0},${255*k|0})`;L(128+Math.cos(a)*r,128+Math.sin(a)*r,rnd(13,24),rnd(6.28))}},false);
M.leaf=toon({vertexColors:true,map:leafT,alphaTest:.5,side:T.DoubleSide,alphaToCoverage:true},['varying vec3 vW;','{float sw=sin(uTime*1.6+position.x*.7+position.z*.5)*.035+sin(uTime*2.7+position.y*1.3+position.x)*.018;transformed.x+=sw*smoothstep(1.,4.,position.y);transformed.z+=sw*.6*smoothstep(1.,4.,position.y);}vW=position;'],['varying vec3 vW;','tW=vec2(-.12,.10);tBias=-.004;aOut=clamp((diffuseColor.a-.5)/max(fwidth(diffuseColor.a),1e-3)+.5,0.,1.);shK=mix(uShade,uShade*vec3(.86,1.0,.98),.5);',''],{},'leaf');
M.leaf.onBeforeCompile=(f=>s=>{f(s);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;');s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','normal=normalize(vNormal);')})(M.leaf.onBeforeCompile);
// 看板と文字：1枚の大きな絵に全部の文字を描いて、板に貼る。sign=ふつう、neon=光る
const signC=document.createElement('canvas');signC.width=signC.height=2048;const signT=new T.CanvasTexture(signC);signT.colorSpace=T.SRGBColorSpace;signT.anisotropy=8;let signOps=[],signX=0,signY=0,signH=0;
M.sign=toon({map:signT,vertexColors:true,alphaTest:.4,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3},[],['','aOut=1.;']);
M.neon=toon({map:signT,vertexColors:true,alphaTest:.3,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3},[],['','aOut=1.;dE=diffuseColor.rgb*1.35;diffuseColor.rgb*=.0;']);
const FONT='"Dela Gothic One","Zen Maru Gothic","Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif';

/* ===== 形状の結合 ===== */
let acc={};const A=m=>acc[m]||(acc[m]={p:[],n:[],u:[],c:[],e:[]});const col=new T.Color();
function vbox(m,a,c){const o=A(m);col.set(c);const {x0,y0,z0,x1,y1,z1}=a;
 const f=(v,n)=>{const L=(a,b)=>Math.hypot(v[a][0]-v[b][0],v[a][1]-v[b][1],v[a][2]-v[b][2]),ew=L(0,1),eh=L(1,2);for(const i of[0,1,2,0,2,3]){o.e.push(i==1||i==2?ew:0,i>1?eh:0,ew,eh);const q=v[i];o.p.push(...q);o.n.push(...n);o.u.push(i==1||i==2?ew:0,i>1?eh:0);o.c.push(col.r,col.g,col.b)}};
 f([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]);f([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]);
 f([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]);f([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]);
 f([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0]);if(y0>.05)f([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0])}
function vgeo(o,g,c,mx){g=g.index?g.toNonIndexed():g;if(mx)g.applyMatrix4(mx);const n=g.attributes.position.count,P=(a,b)=>{for(let i=0;i<b.length;i++)a.push(b[i])};P(o.p,g.attributes.position.array);P(o.n,g.attributes.normal.array);P(o.u,g.attributes.uv.array);const vc=g.attributes.color;if(vc)P(o.c,vc.array);else{col.set(c);for(let i=0;i<n;i++)o.c.push(col.r,col.g,col.b)}if(o.e){if(g.attributes.edge)P(o.e,g.attributes.edge.array);else for(let i=0;i<n;i++)o.e.push(0,0,0,0)}}
const mx=(x,y,z,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1));
function bake(o){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(o.u,2));g.setAttribute('color',new T.Float32BufferAttribute(o.c,3));if(o.e)g.setAttribute('edge',new T.Float32BufferAttribute(o.e,4));return g}
const newAcc=()=>({p:[],n:[],u:[],c:[]});
const cyl=(r,h,s=20,r2=r)=>new T.CylinderGeometry(r2,r,h,s);

/* ===== マップの部品 =====
 どのマップも180度の回転対称。片側を置くと、反対側にも自動で置かれる（sym=0 で片側だけ）。
 B は当たり判定つきの箱（m が null なら見えない箱）、deco は見た目だけ */
let BX=46,BZ=31;const boxes=[],bars=[];
const ab=(x0,y0,z0,x1,y1,z1)=>({x0:Math.min(x0,x1),y0,z0:Math.min(z0,z1),x1:Math.max(x0,x1),y1,z1:Math.max(z0,z1)});
function one(m,b,c){if(m)vbox(m,b,c);boxes.push(b)}
function B(m,x0,y0,z0,x1,y1,z1,c,sym=1){one(m,ab(x0,y0,z0,x1,y1,z1),c);if(sym)one(m,ab(-x0,y0,-z0,-x1,y1,-z1),c)}
// 見た目だけの箱
const D=(m,x0,y0,z0,x1,y1,z1,c,sym=1)=>{vbox(m,ab(x0,y0,z0,x1,y1,z1),c);if(sym)vbox(m,ab(-x0,y0,-z0,-x1,y1,-z1),c)};
const R180=mx(0,0,0,0,Math.PI,0),deco=(m,g,x,y,z,c,ry=0,sym=1,rx=0,rz=0)=>{vgeo(A(m),g.clone(),c,mx(x,y,z,rx,ry,rz));if(sym)vgeo(A(m),g.clone(),c,R180.clone().multiply(mx(x,y,z,rx,ry,rz)))};
const BXG={};function boxG(w,h,d){const k=w+','+h+','+d;if(BXG[k])return BXG[k];const s=acc;acc={};vbox('t',{x0:-w/2,y0:-h/2+9,z0:-d/2,x1:w/2,y1:h/2+9,z1:d/2},'#fff');const o=acc.t;acc=s;const g=bake(o);g.deleteAttribute('color');g.translate(0,-9,0);return BXG[k]=g}
// 向きを変えて置く組み立て：at(x,y,z,ry,(b)=>{ b.box(材質,幅,高さ,奥行き,x,y,z,色) … })
const at=(x,y,z,ry,fn,sym=1)=>{const Mt=mx(x,y,z,0,ry),put=(m,g,M4,c)=>{vgeo(A(m),g.clone(),c,Mt.clone().multiply(M4));if(sym)vgeo(A(m),g.clone(),c,R180.clone().multiply(Mt).multiply(M4))};
 fn({box:(m,w,h,d,x,y,z,c,rx=0,ry=0,rz=0)=>put(m,boxG(w,h,d),mx(x,y,z,rx,ry,rz),c),geo:(m,g,x,y,z,c,rx=0,ry=0,rz=0)=>put(m,g,mx(x,y,z,rx,ry,rz),c),text:(t,w,h,x,y,z,o={})=>{const g=txtG(t,w,h,o);put(o.neon?'neon':'sign',g,mx(x,y,z,o.rx||0,o.ry||0,o.rz||0),o.tint||'#ffffff')}})};
// 文字の板。t=文字（\n で改行）、w,h=大きさ(m)、o={bg,fg,line,vert,font,round,draw}。同じ内容は使い回す
const TXC={};let txtK=112;function txtG(t,w,h,o){const k=JSON.stringify([t,w,h,o.bg,o.fg,o.line,o.vert,o.neon,o.id]);let r=TXC[k];if(!r){const pw=Math.min(1000,Math.ceil(w*txtK)+4),ph=Math.min(1000,Math.ceil(h*txtK)+4);if(signX+pw>2048){signX=0;signY+=signH;signH=0}if(signY+ph>2048)return new T.PlaneGeometry(.001,.001);r=TXC[k]=[signX,signY,pw,ph];signX+=pw;signH=Math.max(signH,ph);signOps.push([r,t,o])}
 const g=new T.PlaneGeometry(w,h),u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,(r[0]+2+u.getX(i)*(r[2]-4))/2048,1-(r[1]+2+(1-u.getY(i))*(r[3]-4))/2048);return g}
function signDraw(){const g=signC.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,2048,2048);for(const [[x,y,w,h],t,o]of signOps){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);if(o.bg){g.fillStyle=o.bg;g.fillRect(0,0,w,h)}if(o.draw)o.draw(g,w,h);if(o.line){g.strokeStyle=o.line;g.lineWidth=Math.max(3,Math.min(w,h)*.05);const q=g.lineWidth*1.1;g.strokeRect(q,q,w-q*2,h-q*2)}
  g.fillStyle=o.fg||'#fff';g.textAlign='center';g.textBaseline='middle';const L=o.vert?[...t]:t.split('\n'),n=L.length,ls=o.sub?.62:1;if(n&&t){let fs=o.vert?Math.min(w*.74,h*.9/n):h*.82/(n>1?1+(n-1)*ls:1);g.font=`${fs}px ${FONT}`;const mw=Math.max(...L.map((s,i)=>g.measureText(s).width*(i&&!o.vert?ls:1)));if(!o.vert&&mw>w*.88)fs*=w*.88/mw;const tot=o.vert?fs*n:fs*(1+(n-1)*ls);let yy=(h-tot)/2;L.forEach((s,i)=>{const f=fs*(i&&!o.vert?ls:1);g.font=`${f*.9}px ${FONT}`;g.fillText(s,w/2,yy+f*.54);yy+=f})}g.restore()}signT.needsUpdate=true}
// 坂：見た目は坂、当たり判定は細かい段。step=true なら石段の見た目
function ramp(ax,a0,a1,b0,b1,h,c,y0=0,o={}){const L=Math.abs(a1-a0),n=Math.round(h/.18),d=Math.sign(a1-a0);for(let i=0;i<n;i++){const s=a0+d*L*i/n,t=y0+h*(i+1)/n,m=o.step?o.m||'stone':null,lo=o.step?y0:Math.max(y0,t-h/n-.25);ax=='x'?B(m,s,lo<y0+.01?y0:lo,b0,i==n-1?a1:s+d*L/n,t,b1,c):B(m,b0,lo<y0+.01?y0:lo,s,b1,t,i==n-1?a1:s+d*L/n,c)}
 if(o.step)return;const ang=Math.atan2(h,L),len=Math.hypot(L,h),w=Math.abs(b1-b0),mid=(a0+a1)/2,bm=(b0+b1)/2,E=o.edge||'#ffffff';
 const put=(m,G,off,C,dy)=>ax=='x'?deco(m,G,mid,y0+h/2-.06+dy,bm+off,C,0,1,0,d*ang):deco(m,G,bm+off,y0+h/2-.06+dy,mid,C,Math.PI/2,1,0,-d*ang);
 put(o.m||'deck',boxG(len,.22,w),0,c,0);put('plain',boxG(len,.36,.12),w/2,E,.04);put('plain',boxG(len,.36,.12),-w/2,E,.04)}
// 柵：体は通さないが、弾と視線はすき間を通る。動きの判定は1枚の板（soft）、弾の判定は柱と横棒（bars）だけ
const bar=(x0,y0,z0,x1,y1,z1)=>bars.push(ab(x0,y0,z0,x1,y1,z1),ab(-x0,y0,-z0,-x1,y1,-z1));
const rail=(x0,z0,x1,z1,y,cp='#5a6a86',ct='#f3f6fb')=>{const X=x0!=x1;B(null,X?x0:x0-.06,y,X?z0-.06:z0,X?x1:x0+.06,y+1,X?z0+.06:z1);boxes[boxes.length-1].soft=boxes[boxes.length-2].soft=true;const l=Math.abs(X?x1-x0:z1-z0),n=Math.max(1,Math.round(l/2));
 for(let i=0;i<=n;i++){const px=X?lerp(x0,x1,i/n):x0,pz=X?z0:lerp(z0,z1,i/n);deco('plain',boxG(.08,1,.08),px,y+.5,pz,cp);bar(px-.04,y,pz-.04,px+.04,y+1,pz+.04)}
 for(const h of[.5,1]){deco('plain',X?boxG(l,.08,.08):boxG(.08,.08,l),X?(x0+x1)/2:x0,y+h,X?z0:(z0+z1)/2,h==1?ct:cp);X?bar(x0,y+h-.04,z0-.04,x1,y+h+.04,z0+.04):bar(x0-.04,y+h-.04,z0,x0+.04,y+h+.04,z1)}};
// 向き：dir は 'n'(-z) 's'(+z) 'w'(-x) 'e'(+x)。その面の外側を向く回転
const DIR={s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2};
// 窓（枠・ガラス・窓台）。k: 0=引き違い 1=格子 2=丸みのない大窓 3=鎧戸つき。lit=灯りがついている
const win=(x,y,z,dir,w,h,o={})=>at(x,y,z,DIR[dir]??dir,b=>{const f=o.f||'#ffffff',t=.09;b.box(o.lit?'glow':'glass',w-.04,h-.04,.04,0,0,.02,o.lit||o.g||'#9ec7e6');for(const s of[-1,1]){b.box('plain',t,h+t,.13,s*w/2,0,.045,f);b.box('plain',w+t,t,.13,0,s*h/2,.045,f)}if(o.k!=2)b.box('plain',.06,h,.1,0,0,.04,f);if(o.k==1){b.box('plain',w,.05,.09,0,h*.17,.035,f);b.box('plain',w,.05,.09,0,-h*.17,.035,f)}b.box('plain',w+.24,.07,.2,0,-h/2-.06,.07,o.s||f);if(o.k==3)for(const s of[-1,1])for(let i=0;i<1;i++)b.box('woodv',w*.42,h+.06,.06,s*(w*.73),0,.05,o.sh||'#4d7fb8');if(o.box){b.box('wood',w*.96,.2,.22,0,-h/2-.2,.17,'#b9794c');for(let i=0;i<7;i++){const q=(i/6-.5)*w*.84;b.geo('plain',new T.IcosahedronGeometry(.085,1),q,-h/2-.05,.17+((i*7)%3-1)*.03,['#ff6f91','#ffffff','#ffd34d'][i%3]);b.geo('plain',new T.IcosahedronGeometry(.08,1),q+.05,-h/2-.1,.2,'#57a34a')}}},o.sym??1);
// 扉
const door=(x,y,z,dir,w,h,c,o={})=>at(x,y,z,DIR[dir]??dir,b=>{b.box('plain',w+.2,h+.1,.1,0,h/2+.05,.03,o.f||'#ffffff');if(o.k=='slide'){for(const s of[-1,1]){b.box('woodv',w/2-.02,h,.07,s*w/4,h/2,.06+(s>0?.03:0),c);b.box(o.lit?'glow':'glass',w/2-.2,h*.52,.03,s*w/4,h*.62,.095+(s>0?.03:0),o.lit||'#a9cfe8');for(const q of[-.18,0,.18])b.box('plain',.03,h*.52,.02,s*w/4+q*w*.5,h*.62,.115+(s>0?.03:0),c)}}
 else if(o.k=='shut'){b.box('corr',w,h,.07,0,h/2,.06,c);b.box('plain',w,.12,.1,0,.08,.08,'#5a6a86')}else{b.box('wood',w,h,.07,0,h/2,.06,c);b.box('plain',w*.72,h*.34,.03,0,h*.28,.1,mixc(c,'#ffffff',.18));b.box(o.lit?'glow':'glass',w*.6,h*.3,.03,0,h*.72,.1,o.lit||'#a9cfe8');b.geo('plain',new T.SphereGeometry(.045,10,8),w*.36,h*.48,.13,'#ffd34d')}
 b.box('conc',w+.4,.1,.5,0,.05,.25,'#cfd6e2')},o.sym??1);
// 日よけの布：しま模様
const awning=(x,y,z,dir,w,dp,c1,c2='#ffffff')=>at(x,y,z,DIR[dir]??dir,b=>{const n=Math.max(4,Math.round(w/.42)),s=w/n,a=.42,L=dp/Math.cos(a);for(let i=0;i<n;i++){const c=i%2?c2:c1,X=(i+.5)*s-w/2;b.box('plain',s,.05,L,X,-Math.sin(a)*L/2,dp/2,c,a);b.geo('plain',cyl(s/2,.05,12).rotateX(Math.PI/2),X,-Math.sin(a)*L-.03,dp-.01,c)}for(const q of[-1,1])b.box('plain',.04,.04,dp,q*(w/2-.05),-.42*dp*.5-.2,dp/2,'#8d9ab5')});
// 看板（壁に付ける）と、袖看板（通りへ突き出す）
const board=(t,x,y,z,dir,w,h,o={})=>at(x,y,z,DIR[dir]??dir,b=>{b.box('plain',w+.1,h+.1,.12,0,0,.05,o.f||'#ffffff');b.text(t,w,h,0,0,.118,{bg:'#2f6fd6',fg:'#fff',...o})},o.sym??1);
const flag=(t,x,y,z,dir,w,h,o={})=>at(x,y,z,DIR[dir]??dir,b=>{b.box('plain',.14,h+.08,w+.08,0,0,w/2+.18,o.f||'#3a4058');b.box('plain',.06,.06,.2,0,h*.36,.1,'#5a6a86');b.box('plain',.06,.06,.2,0,-h*.36,.1,'#5a6a86');for(const s of[-1,1])b.text(t,w,h,s*.078,0,w/2+.18,{bg:'#ff5a7d',fg:'#fff',vert:1,...o,ry:s*Math.PI/2})},o.sym??1);
// 屋根：切妻（棟は ax の向き）と、寄せた四角い屋根。ov=軒の出
function gable(ax,x0,z0,x1,z1,y,h,c,o={}){const ov=o.ov??.5,X=ax=='x',a0=X?x0:z0,a1=X?x1:z1,b0=X?z0:x0,b1=X?z1:x1,L=a1-a0+ov*2,W=(b1-b0)/2+ov,sl=Math.hypot(W,h*(W/((b1-b0)/2))),H=h*(W/((b1-b0)/2)),am=(a0+a1)/2,bm=(b0+b1)/2;
 for(const s of[-1,1]){const g=new T.PlaneGeometry(L,sl);const u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u.getX(i)*L,(1-u.getY(i))*sl);const M4=new T.Matrix4(),q=new T.Matrix4().makeRotationX(-Math.atan2(W,H)),r=mx(0,y+h-H/2,W/2);let G=g.applyMatrix4(q).applyMatrix4(r);if(s<0)G=G.applyMatrix4(R180);if(!X)G=G.applyMatrix4(mx(0,0,0,0,Math.PI/2));G.translate(X?am:bm,.12,X?bm:am);vgeo(A(o.m||'roof'),G.clone(),c);if(o.sym??1)vgeo(A(o.m||'roof'),G,c,R180.clone());
  // 軒の厚みと鼻隠し
  const g2=boxG(L,.1,.16),y2=y+h-H+.08;X?deco('plain',g2,am,y2,bm+s*(W-.03),o.e||mixc(c,'#ffffff',.25),0,o.sym??1):deco('plain',g2,bm+s*(W-.03),y2,am,o.e||mixc(c,'#ffffff',.25),Math.PI/2,o.sym??1);
  // けらば（妻側の縁）：屋根の面と同じ手順で傾ける
  for(const e of[-1,1]){let g3=boxG(.13,.18,sl+.04).clone().applyMatrix4(mx(0,0,0,Math.atan2(H,W))).applyMatrix4(mx(e*(L/2-.03),y+h-H/2+.10,W/2));if(s<0)g3=g3.applyMatrix4(R180);if(!X)g3=g3.applyMatrix4(mx(0,0,0,0,Math.PI/2));g3.translate(X?am:bm,0,X?bm:am);deco('plain',g3,0,0,0,o.e||mixc(c,'#ffffff',.25),0,o.sym??1)}}
 // 妻壁
 if(o.wall)for(const e of[-1,1]){const s=new T.Shape();s.moveTo(-(b1-b0)/2,0);s.lineTo((b1-b0)/2,0);s.lineTo(0,h);s.closePath();const g=new T.ShapeGeometry(s);X?deco(o.wm||'plaster',g,e>0?a1:a0,y,bm,o.wall,e*Math.PI/2,o.sym??1):deco(o.wm||'plaster',g,bm,y,e>0?a1:a0,o.wall,e>0?0:Math.PI,o.sym??1)}
 const rg=cyl(.13,L+.1,10).rotateZ(Math.PI/2);X?deco('plain',rg,am,y+h+.16,bm,o.r||mixc(c,'#1d2030',.25),0,o.sym??1):deco('plain',rg,bm,y+h+.16,am,o.r||mixc(c,'#1d2030',.25),Math.PI/2,o.sym??1)}
// 木。k: green / sakura / maple / pine。幹だけ当たり判定がある
const LEAF={green:['#4fae4a','#6cc45a','#8ad467'],sakura:['#ff9fc4','#ffb9d3','#ffd3e2'],maple:['#f0643c','#ff8a45','#ffb055'],teal:['#2fae9a','#4cc8ae','#7fe0c2'],white:['#cfe6ff','#e6f2ff','#ffffff']};
function tree(x,z,s=1,k='green',y=0,sym=1){const r=rng(Math.round((x*13+z*7+100)*10)),P=LEAF[k],h=2.6*s;CAN_.push([x,z,h+.6*s,4.3*s]);if(sym)CAN_.push([-x,-z,h+.6*s,4.3*s]);B(null,x-.22*s,y,z-.22*s,x+.22*s,y+h+.6*s,z+.22*s,0,sym);const tr=k=='sakura'?'#7a5560':'#8a6248';
 const tg=new T.CylinderGeometry(.13*s,.24*s,h,9,4);{const p=tg.attributes.position;for(let i=0;i<p.count;i++){const t=(p.getY(i)/h+.5);p.setX(i,p.getX(i)+Math.sin(t*2.6+x)*.14*s*t);p.setZ(i,p.getZ(i)+Math.cos(t*2.2+z)*.1*s*t)}tg.computeVertexNormals()}deco('plain',tg,x,y+h/2,z,tr,0,sym);
 for(let i=0;i<4;i++){const a=i*1.7+x,l=1.2*s;deco('plain',cyl(.09*s,l,6,.045*s).translate(0,l/2,0),x+Math.sin(2.6+x)*.14*s,y+h*.82,z,tr,a,sym,0,.75)}
 const Bl=[[0,h+1.05*s,0,1.35*s]];for(let i=0;i<5;i++){const a=i*1.2566+r(0,.5);Bl.push([Math.cos(a)*1.15*s,h+r(.25,.8)*s,Math.sin(a)*1.15*s,r(.8,1.05)*s])}
 const c=V(0,h+.5*s,0);for(const [bx,by,bz,R]of Bl){const n=Math.round(30*R/s*(R/s>1.2?1.25:1));for(let i=0;i<n;i++){const u=r(-1,1),t=r(0,6.283),q=Math.sqrt(1-u*u),d=V(q*Math.cos(t),u,q*Math.sin(t)),p=V(bx,by,bz).addScaledVector(d,R*r(.62,.98));if(p.y<h*.72)continue;const g=new T.PlaneGeometry(1,1),sz=r(.95,1.35)*s;g.scale(sz,sz,1);g.rotateZ(r(0,6.28));const nn=p.clone().sub(c).normalize().lerp(d,.55).normalize();g.lookAt(d.clone().add(V(r(-.5,.5),r(-.5,.5),r(-.5,.5))));const N=g.attributes.normal;for(let j=0;j<4;j++)N.setXYZ(j,nn.x,nn.y,nn.z);const hh=(p.y-h)/(2*s);deco('leaf',g,x+p.x,y+p.y,z+p.z,P[clamp((hh*2.2+r(-.5,.7))|0,0,2)],0,sym)}}}
// 低い植え込み（丸いかたまり）。当たり判定は箱
function bush(x0,z0,x1,z1,h=.8,k='green',y=0,col=1,sym=1){if(col)B(null,x0,y,z0,x1,y+h,z1,0,sym);const r=rng(Math.round((x0*17+z0*5+200)*10)),P=LEAF[k],n=Math.max(8,((x1-x0)*(z1-z0)*26+((x1-x0)+(z1-z0))*7*h)|0),cx=(x0+x1)/2,cz=(z0+z1)/2;for(let i=0;i<n;i++){const px=r(x0,x1),pz=r(z0,z1),e=Math.min(px-x0,x1-px,pz-z0,z1-pz),py=e<.14?r(.12,h*.9):h*r(.8,.98),g=new T.PlaneGeometry(1,1),sz=r(.42,.6);g.scale(sz,sz,1);g.rotateZ(r(0,6.28));const nn=V((px-cx)/(x1-x0)*1.4,.55+py/h*.6,(pz-cz)/(z1-z0)*1.4).normalize();g.lookAt(nn.clone().add(V(r(-.6,.6),r(-.4,.6),r(-.6,.6))));const N=g.attributes.normal;for(let j=0;j<4;j++)N.setXYZ(j,nn.x,nn.y,nn.z);deco('leaf',g,px,y+py-.06,pz,P[clamp((py/h*2.4+r(-.6,.6))|0,0,2)],0,sym)}}
// 花壇
function planter(x0,z0,x1,z1,h=.5,c='#e9e4dc',k='green',m='brick'){B(m,x0,0,z0,x1,h,z1,c);bush(x0+.12,z0+.12,x1-.12,z1-.12,.42,k,h,0);const r=rng((x0*9+z0*3+99)|0),n=((x1-x0)*(z1-z0)*7)|0;for(let i=0;i<n;i++)deco('plain',new T.IcosahedronGeometry(.07,1),r(x0+.2,x1-.2),h+r(.36,.46),r(z0+.2,z1-.2),['#ff7fa8','#ffffff','#ffd34d','#a98bff'][i%4]);B(null,x0,h,z0,x1,h+.35,z1)}
// 草の束と小さな花（見た目だけ）
function tuft(x,z,s,c='#5fb24d',y=0){for(let i=0;i<5;i++){const a=i*1.256+x*3,g=new T.ConeGeometry(.018,s*(.7+(i%3)*.2),4);g.translate(0,s*.4,0);const n=g.attributes.normal;for(let j=0;j<n.count;j++)n.setXYZ(j,0,1,0);deco('plain',g,x+Math.cos(a)*.05,y,z+Math.sin(a)*.05,c,a,1,.32)}}
// 木箱、樽、赤い三角、ベンチ、自動販売機、街灯、電柱、室外機、軽トラック、低い塀
let crN=0;const crate=(x,y,z,s,c)=>{const q=s/2,k=crN++%2;B('wood',x-q,y,z-q,x+q,y+s,z+q,k?mixc(c,'#ffffff',.12):c);const d=mixc(c,'#3a2a3c',.35),w=s*.1;for(const a of[-1,1])for(const b of[-1,1])deco('plain',boxG(w,s+.02,w),x+a*(q-w*.4),y+q,z+b*(q-w*.4),d);for(const h of[w*.5,s-w*.5])for(const a of[-1,1]){deco('plain',boxG(s+.03,w,.04),x,y+h,z+a*q,d);deco('plain',boxG(.04,w,s+.03),x+a*q,y+h,z,d)}for(const a of[-1,1]){deco('plain',boxG(s*1.22,w*.8,.03),x,y+q,z+a*q,d,0,1,0,Math.PI/4*a);deco('plain',boxG(s*1.22,w*.8,.03),x+a*q,y+q,z,d,Math.PI/2,1,0,Math.PI/4*a)}};
const barrel=(x,z,c='#3f8fe0',y=0)=>{B(null,x-.3,y,z-.3,x+.3,y+.93,z+.3);deco('plain',cyl(.3,.92,20),x,y+.46,z,c);for(const h of[.03,.32,.62,.9])deco('plain',cyl(.318,.045,20),x,y+h,z,mixc(c,'#ffffff',.35));deco('plain',cyl(.05,.03,10),x+.13,y+.94,z,'#ffffff')};
const cone=(x,z,y=0)=>{deco('plain',new T.ConeGeometry(.15,.52,14),x,y+.3,z,'#ff6a3d');deco('plain',cyl(.115,.1,14,.09),x,y+.3,z,'#ffffff');deco('plain',boxG(.38,.05,.38),x,y+.025,z,'#ff6a3d')};
const bench=(x,z,dir,c='#d58a52')=>{const r=DIR[dir]??dir,X=Math.abs(Math.sin(r))>.5;B(null,x-(X?.28:.85),0,z-(X?.85:.28),x+(X?.28:.85),.47,z+(X?.85:.28));at(x,0,z,r,b=>{for(let i=0;i<3;i++){b.box('plain',1.7,.05,.13,0,.45,-.15+i*.15,c);if(i<2)b.box('plain',1.7,.13,.05,0,.64+i*.18,-.27,c)}for(const s of[-1,1]){b.box('plain',.07,.45,.4,s*.68,.22,-.02,'#4a5878');b.box('plain',.07,.5,.06,s*.68,.65,-.28,'#4a5878')}})};
const vend=(x,z,dir,c='#e8484f',y=0)=>{const r=DIR[dir]??dir,X=Math.abs(Math.sin(r))>.5;B(null,x-(X?.38:.52),y,z-(X?.52:.38),x+(X?.38:.52),y+1.9,z+(X?.52:.38));at(x,y,z,r,b=>{b.box('plain',1.04,1.86,.72,0,.97,0,c);b.box('plain',.98,.06,.7,0,.03,0,'#3a4058');b.box('glow',.76,.86,.03,-.08,1.34,.365,'#f4fbff');const C=['#ff6f61','#4aa8ff','#5cc46a','#ffc93d','#a883ff','#ffffff','#ff9f43'];for(let j=0;j<3;j++){for(let i=0;i<6;i++)b.geo('plain',cyl(.042,.17,10),-.40+i*.128,1.06+j*.27,.40,C[(i*3+j*2)%7]);b.box('plain',.76,.03,.06,-.08,.95+j*.27,.39,'#cfd8e6')}b.box('plain',.16,.5,.03,.41,1.2,.365,'#f3f6fb');b.box('glow',.1,.05,.03,.41,1.36,.375,'#7dffa8');b.box('plain',.72,.2,.03,-.08,.42,.365,'#23273a');b.box('plain',.98,.14,.03,0,1.83,.365,mixc(c,'#ffffff',.85))})};
const lamp=(x,z,h=4.2,c='#3f4a68',g='#fff3c4',dir=0)=>{B(null,x-.12,0,z-.12,x+.12,h,z+.12);deco('plain',cyl(.16,.5,10,.12),x,.25,z,c);deco('plain',cyl(.06,h,10,.045),x,h/2,z,c);at(x,h,z,dir,b=>{b.box('plain',.08,.08,1.1,0,.02,.5,c);b.geo('plain',cyl(.26,.12,16,.08),0,-.02,1,c);b.geo('glow',new T.SphereGeometry(.17,14,10),0,-.13,1,g)})};
const pole=(x,z,h=7.6,dir=0)=>{B(null,x-.16,0,z-.16,x+.16,h,z+.16);deco('conc',cyl(.17,h,14,.12),x,h/2,z,'#b9bfca');for(let i=0;i<4;i++)deco('plain',cyl(.172-.002*i,.12,14),x,.5+i*.24,z,i%2?'#23273a':'#ffd34d');at(x,0,z,dir,b=>{for(const y of[h-.5,h-1.2]){b.box('plain',1.9,.1,.1,0,y,.1,'#8c96a8');for(const s of[-.8,-.35,.35,.8])b.geo('plain',cyl(.045,.16,8),s,y+.12,.1,'#ffffff')}b.geo('plain',cyl(.22,.62,14),.42,h-1.9,.12,'#aab4c4');for(let i=0;i<9;i++)b.box('plain',.34,.03,.03,0,1.9+i*.42,.14,'#8c96a8')})};
const wire=(a,b,d=.6,c='#2b3148',n=3)=>{const A0=V(...a),B0=V(...b),s=V(-(b[2]-a[2]),0,b[0]-a[0]).normalize();for(let k=0;k<n;k++){const o=(k-(n-1)/2)*.42,cv=new T.CatmullRomCurve3([0,.25,.5,.75,1].map(t=>A0.clone().lerp(B0,t).addScaledVector(s,o).add(V(0,-d*(1+k*.08)*4*t*(1-t),0))));deco('plain',new T.TubeGeometry(cv,18,.014,4),0,0,0,c)}};
const aircon=(x,y,z,dir,stand=0)=>at(x,y,z,DIR[dir]??dir,b=>{b.box('plain',.82,.6,.32,0,.3,.17,'#eef2f8');b.geo('plain',new T.TorusGeometry(.2,.02,6,22),-.13,.3,.335,'#8c99b4');b.geo('plain',cyl(.19,.01,20).rotateX(Math.PI/2),-.13,.3,.33,'#56648a');for(let i=0;i<4;i++)b.box('plain',.16,.02,.01,.28,.16+i*.08,.335,'#aab4c8');for(const s of[-.3,.3])b.box('plain',.05,.05,.4,s,-.03,.16,'#8c96a8')});
const truck=(x,z,dir,c='#6cc6f2')=>{const r=DIR[dir]??dir,X=Math.abs(Math.sin(r))>.5;const f=X?Math.sign(Math.sin(r)):Math.sign(Math.cos(r)),bb=(a0,a1,w,y0,y1)=>X?B(null,x+f*a0,y0,z-w,x+f*a1,y1,z+w):B(null,x-w,y0,z+f*a0,x+w,y1,z+f*a1);bb(-1.7,.45,.74,0,1.25);bb(.45,1.7,.74,0,1.85);
 at(x,0,z,r,b=>{const G='#2b3148';for(const s of[-1,1])for(const q of[-1.05,1.08]){b.geo('plain',cyl(.29,.2,20).rotateZ(Math.PI/2),s*.62,.29,q,G);b.geo('plain',cyl(.15,.21,14).rotateZ(Math.PI/2),s*.625,.29,q,'#dfe6f0')}b.box('plain',1.42,.26,3.36,0,.5,0,'#e7ecf4');b.box('plain',1.46,.05,2.1,0,.68,-.62,'#cfd8e6');for(const s of[-1,1])b.box('plain',.05,.42,2.1,s*.71,.9,-.62,c);b.box('plain',1.46,.42,.05,0,.9,-1.66,c);b.box('plain',1.46,.62,.06,0,1,.44,c);
  b.box('plain',1.46,.62,1.18,0,.92,1.08,c);b.box('plain',1.36,.60,.98,0,1.50,1.0,c);b.box('glass',1.18,.42,.04,0,1.5,1.50,'#bfe0f2');for(const s of[-1,1]){b.box('glass',.04,.40,.68,s*.69,1.5,1.0,'#bfe0f2');b.box('glow',.22,.15,.04,s*.5,.86,1.68,'#fffbe0');b.box('plain',.1,.16,.08,s*.8,1.36,1.38,G);b.box('plain',.16,.04,.02,s*.735,1.04,.8,G,0,Math.PI/2)}b.box('plain',1.3,.14,.06,0,.62,1.69,'#ffffff');b.box('sign',.001,.001,.001,0,0,0,'#fff');b.box('plain',1.4,.05,1.02,0,1.82,1.0,mixc(c,'#ffffff',.4))})};
// 低い塀・高い壁。cap=笠木の色
const lowW=(x,z,X,l,h=1.15,c='#f1eee8',cap='#6d7fa6',m='plaster',t=.22)=>{B(m,x-(X?l:t),0,z-(X?t:l),x+(X?l:t),h,z+(X?t:l),c);if(cap)B('plain',x-(X?l+.06:t+.06),h,z-(X?t+.06:l+.06),x+(X?l+.06:t+.06),h+.1,z+(X?t+.06:l+.06),cap)};
// 地面に敷く薄い板（道、芝、白線）。重なるので高さを少しずつ変える
let lay=0;const floor=(m,x0,z0,x1,z1,c,sym=1,h)=>{h??=.008+(lay=(lay+1)%30)*.0011;const o=A(m),f=(a,b,d,e)=>{const [X0,X1,Z0,Z1]=[Math.min(a,d),Math.max(a,d),Math.min(b,e),Math.max(b,e)];col.set(c);const w=X1-X0,l=Z1-Z0;for(const [x,z,u,v]of[[X0,Z1,0,0],[X1,Z1,w,0],[X1,Z0,w,l],[X0,Z1,0,0],[X1,Z0,w,l],[X0,Z0,0,l]]){o.p.push(x,h,z);o.n.push(0,1,0);o.u.push(u,v);o.c.push(col.r,col.g,col.b);o.e.push(0,0,0,0)}};f(x0,z0,x1,z1);if(sym)f(-x0,-z0,-x1,-z1)};
const disc=(m,x,z,r,c,sym=1,h,r0=0)=>{h??=.008+(lay=(lay+1)%30)*.0011;const g=r0?new T.RingGeometry(r0,r,56):new T.CircleGeometry(r,48);deco(m,g.rotateX(-Math.PI/2),x,h,z,c,0,sym)};
// 跳躍台とジップライン
const PADS=[],ZIPS=[];
const pad=(x,z,dx,dz,sym=1)=>{for(const [X,Z,a,b]of sym?[[x,z,dx,dz],[-x,-z,-dx,-dz]]:[[x,z,dx,dz]]){const g=new T.Group();g.position.set(X,0,Z);const p=new T.Mesh(cyl(1.15,.14,32),flat('#eef3fb'));p.position.y=.07;p.receiveShadow=true;const q=new T.Mesh(cyl(.92,.02,32),flat('#38c6e8'));q.position.y=.15;const r=new T.Mesh(new T.TorusGeometry(.72,.05,8,40),new T.MeshBasicMaterial({color:0xfff27a}));r.rotation.x=Math.PI/2;r.position.y=.2;g.add(p,q,r);worldG.add(g);PADS.push({x:X,z:Z,dx:a,dz:b,r})}};
const zip=(a,b)=>{for(const s of[1,-1]){const p=V(a[0]*s,a[1],a[2]*s),q=V(b[0]*s,b[1],b[2]*s);ZIPS.push([p,q]);const d=q.clone().sub(p),m=new T.Mesh(cyl(.035,d.length(),6),flat('#ffd34d'));m.position.copy(p).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());worldG.add(m);for(const e of[p,q]){const k=new T.Mesh(cyl(.09,2.9,10),flat('#ff6a5a'));k.position.set(e.x,e.y-1.3,e.z);k.castShadow=true;worldG.add(k)}}};
// 丸い光だまり（夜の地面や壁に、灯りの色を足す）
const poolT=tex(128,(g,n)=>{const G=g.createRadialGradient(64,64,0,64,64,64);G.addColorStop(0,'rgba(255,255,255,.95)');G.addColorStop(.35,'rgba(255,255,255,.42)');G.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=G;g.fillRect(0,0,n,n)},false),pools=[];
const glowAt=(x,y,z,dir,w,h,c,k=.5,sym=1)=>{for(const s of sym?[0,1]:[0]){const g=new T.PlaneGeometry(w,h);dir=='up'?g.rotateX(-Math.PI/2):g.rotateY(DIR[dir]??dir);g.translate(x,y,z);if(s)g.applyMatrix4(R180);pools.push([g,c,k])}};
let worldG=new T.Group();
