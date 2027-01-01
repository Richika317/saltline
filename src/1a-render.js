/* ===== 描画の土台 ===== */
const ren=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.NoToneMapping;ren.autoClear=false;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(70,1,.08,900);cam.rotation.order='YXZ';
const vmScene=new T.Scene(),vmCam=new T.PerspectiveCamera(56,1,.01,10);
// 絵（assets/tex）。HTMLの中の文字列から読む
const TEXS=window.SALT_TEX||{};let texWait=0;const texOn=[];
const TX=(k,srgb,rep=true,cb)=>{const t=new T.Texture();if(srgb)t.colorSpace=T.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(!TEXS[k])return t;texWait++;const im=new Image();im.onload=()=>{t.image=im;if(im.width>2048){let q=1;try{q=S.q}catch(e){}if(!q){const c=document.createElement('canvas');c.width=c.height=im.width/2;c.getContext('2d').drawImage(im,0,0,c.width,c.height);t.image=c}}   // 画質「軽い」では、人の絵を半分の大きさにする
 t.needsUpdate=true;cb&&cb(t);if(!--texWait)for(const f of texOn.splice(0))f()};im.onerror=()=>{texWait--};im.src='data:image/webp;base64,'+TEXS[k];return t};
scene.fog=new T.Fog(0xbfe0f5,40,320);
const SUN=V(-.62,.47,.5).normalize();
const sun=new T.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=1.2;scene.add(sun,sun.target);
const vs=new T.DirectionalLight(0xffffff,1);vs.position.set(-1.1,1.6,1.4);vmScene.add(vs);

/* ===== アニメ調の塗り =====
 どの物も同じ決まりで塗る：色 × （日なたの色 か 日かげの色）。境目はくっきり2段。日かげは黒くせず、青や紫を掛ける。
 色の値はマップごとに変わる（LGT）。toon() は材質を作り、body で色（diffuseColor.rgb）を決め、post で光が決まったあとの足し算を書く。
 使える変数：lit（0=日かげ 1=日なた）、Ls（光の向き）、Vd（目の向き）、normal、shK（日かげの色）、tC（塗り上がり） */
const LGT={uSun:{value:new T.Color(1,1,1)},uShade:{value:new T.Color(.6,.66,.95)},uSky:{value:new T.Color(.7,.86,1)},uTime:{value:0},uPt:{value:1}};
const GLSL_LIB=`uniform vec3 uSun,uShade,uSky;uniform float uTime,uPt;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n21(p)*.5+n21(p*2.13+7.)*.27+n21(p*4.7+3.)*.15+n21(p*9.9)*.08;}
float ln(float d,float w){float a=fwidth(d);return 1.-smoothstep(w-a,w+a,abs(d));}`;
const TLIGHT=`float lit=1.,shd=1.;vec3 pL=vec3(0.),Ls=vec3(0.,1.,0.),Vd=normalize(vViewPosition);
#if NUM_DIR_LIGHTS>0
Ls=directionalLights[0].direction;vec3 L0=Ls;if(cL>.5)Ls=normalize(vec3(-.50+Ls.x*.22,.60,.56));   // 人は、いつも見ている人の左上から光が当たったように塗る。正面から当てると陰が出ず、のっぺりする
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
shd=receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias+tBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]):1.;
#endif
if(cL>1.5)shd=1.;else if(cL>.5)shd=mix(1.,shd,smoothstep(.0,.3,dot(normal,L0)));
lit=smoothstep(tW.x,tW.y,dot(normal,Ls))*(cL>.5?mix(.52,1.,smoothstep(.3,.7,shd)):smoothstep(.3,.7,shd));   // 人は、物の影の中でも形の明暗を残す
#endif
#if NUM_POINT_LIGHTS>0
#pragma unroll_loop_start
for(int i=0;i<NUM_POINT_LIGHTS;i++){{vec3 l=pointLights[i].position+vViewPosition;float d=length(l);pL+=pointLights[i].color*getDistanceAttenuation(d,pointLights[i].distance,pointLights[i].decay)*(.3+.7*smoothstep(-.15,.3,dot(normal,l/d)));}}
#pragma unroll_loop_end
#endif
`;
// o: 材質の設定、v: [頂点の宣言, 頂点の計算（begin_vertex のあと）, 骨のあと]、f: [断片の宣言, 色, 塗りのあと, 面の傾き]、uni: 変数、key: 同じ形のシェーダーをまとめる名前
function toon(o,v,f,uni={},key){const m=new T.MeshToonMaterial(o);m.uni=uni;m.onBeforeCompile=s=>{Object.assign(s.uniforms,LGT,uni);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+(v[0]||'')).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(v[1]||'')).replace('#include <displacementmap_vertex>',v[2]||'').replace('#include <project_vertex>','#include <project_vertex>\n'+(v[4]||'')).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(v[3]||''));
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL_LIB+(f[0]||''))
   .replace('#include <color_fragment>','#include <color_fragment>\nvec2 tW=vec2(-.02,.05);float tBias=0.,cL=0.,aOut=opacity;vec3 dE=vec3(0.),shK=uShade;'+(f[1]||''))
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(f[3]||'')).replace('#include <lights_toon_fragment>','').replace('#include <lights_fragment_begin>',TLIGHT).replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','')
   .replace(/vec3 outgoingLight = [^;]+;/,`vec3 tC=diffuseColor.rgb*(mix(shK,uSun,lit)+pL*uPt)+dE;${f[2]||''}\nvec3 outgoingLight=tC;`)
   .replace('#include <opaque_fragment>','gl_FragColor=vec4(outgoingLight,aOut);')};
 m.customProgramCacheKey=()=>'toon'+(key||f.join('')+v.join(''));return m}
// 色だけを塗る、いちばん簡単な材質
const flat=(c,o={})=>toon({color:c,...o},[],[]);

/* ===== 空 ===== */
// 空は1枚の横長の絵（方位×高さ）に描いておく：塗り分けた青、入道雲、遠くの山や街。高さは 0〜90度を上から下へ
const skyC=document.createElement('canvas');skyC.width=4096;skyC.height=1024;
const skyT=new T.CanvasTexture(skyC);skyT.colorSpace=T.SRGBColorSpace;skyT.wrapS=T.RepeatWrapping;skyT.generateMipmaps=false;skyT.minFilter=T.LinearFilter;
const sky=new T.Mesh(new T.SphereGeometry(700,64,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},m:{value:skyT},lo:{value:new T.Color()}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 lo;uniform float t;uniform sampler2D m;
void main(){vec3 v=normalize(d);float el=asin(clamp(v.y,-1.,1.))/1.570796,az=atan(v.z,v.x)/6.28318+.5;vec4 c=textureLod(m,vec2(az,clamp(el,.001,.999)),0.);c.rgb=mix(c.rgb,lo,smoothstep(.004,-.01,v.y));gl_FragColor=vec4(c.rgb,1.);
#include <colorspace_fragment>
}`}));sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
const rng=seed=>{let R=Math.abs(Math.round(seed*7919))%2147483647||7;return(a=1,b)=>{R=R*16807%2147483647;const q=R/2147483647;return b===undefined?q*a:a+q*(b-a)}};
const hx=c=>new T.Color(c),mixc=(a,b,t)=>'#'+hx(a).lerp(hx(b),t).getHexString();
// 入道雲：丸を重ねて形を作り、光の来る方へずらした小さい丸で、中間の色と白を塗り重ねる。p={x,y,w,h,shade,mid,light,dir}
function cloud(g,r,p){const W=Math.ceil(p.w*1.5),H=Math.ceil(p.h*1.5),c=document.createElement('canvas');c.width=W;c.height=H;const q=c.getContext('2d'),bx=W/2,by=H*.86,C=[];
 const n=10+p.w/40|0;for(let i=0;i<n;i++){const t=r(-1,1),e=Math.pow(1-Math.abs(t),.75)*(p.k?1:.55+.45*Math.sin(t*5+p.x)),x=bx+t*p.w*.5,top=e*p.h*r(.65,1),R0=Math.max(6,p.h*(.1+.1*(1-Math.abs(t)))*r(.8,1.3));for(let y=0;y<=top;y+=R0*.8)C.push([x+r(-.3,.3)*R0*(1+y/p.h),by-y,R0*(1.15-.35*y/Math.max(top,1))])}
 const D=C.slice();for(const [x,y,R]of D)if(R>7)for(let k=0;k<5;k++){const a=r(-Math.PI*1.05,.05),s=R*r(.28,.5);C.push([x+Math.cos(a)*R*.92,y+Math.sin(a)*R*.92,s])}
 const pass=(col,dx,dy,k,al=1)=>{q.fillStyle=col;q.globalAlpha=al;q.beginPath();for(const [x,y,R]of C){q.moveTo(x+R*dx+R*k,y+R*dy);q.arc(x+R*dx,y+R*dy,R*k,0,7)}q.fill()};
 pass(p.shade,0,0,1);q.globalCompositeOperation='source-atop';pass(p.mid,p.dir*.16,-.2,.86);pass(p.light,p.dir*.3,-.36,.62);q.filter='blur(3px)';pass(p.light,p.dir*.34,-.42,.5,.9);q.filter='none';q.globalAlpha=1;
 {const G=q.createLinearGradient(0,by-p.h*.42,0,by+p.h*.12);{const b=hx(p.base||p.shade),k=`${parseInt(b.getHexString().slice(0,2),16)},${parseInt(b.getHexString().slice(2,4),16)},${parseInt(b.getHexString().slice(4),16)}`;G.addColorStop(0,`rgba(${k},0)`);G.addColorStop(1,`rgba(${k},1)`)}q.fillStyle=G;q.fillRect(0,0,W,H)}
 q.globalCompositeOperation='destination-out';const G=q.createLinearGradient(0,by-p.h*.16,0,by+p.h*.1);G.addColorStop(0,'rgba(0,0,0,0)');G.addColorStop(1,'rgba(0,0,0,1)');q.fillStyle=G;q.fillRect(0,0,W,H);
 for(const o of[-4096,0,4096]){const X=p.x-bx+o;if(X<4096&&X+W>0){g.globalAlpha=p.al??1;g.drawImage(c,X,p.y-by)}}g.globalAlpha=1}
const elY=d=>1024*(1-d/90); // 高さ（度）から絵の縦の位置
// 山や街の影絵。f(x)=高さ（度）、色は上から下へかすませる
function ridge(g,f,c0,c1,det){g.beginPath();g.moveTo(0,1030);for(let x=0;x<=4096;x+=2)g.lineTo(x,elY(f(x/4096*6.28318)));g.lineTo(4096,1030);g.closePath();let mx=0;for(let x=0;x<4096;x+=16)mx=Math.max(mx,f(x/4096*6.28318));const G=g.createLinearGradient(0,elY(mx),0,1024);G.addColorStop(0,c0);G.addColorStop(1,c1);g.fillStyle=G;g.save();g.fill();if(det){g.clip();det(g)}g.restore()}
