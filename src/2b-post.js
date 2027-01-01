
/* ===== 描画の仕上げ（画質「標準」以上）：物の輪郭線、隅の陰、明るい所のにじみ、色づくり ===== */
// 流れ： 景色を描く → 奥行きから隅の陰を作る → 手元の銃を別に描く → 重ねて、にじみを足し、色を整えて画面へ
const POST=(()=>{const U=v=>({value:v}),v2=()=>new T.Vector2(),VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
 const quad=new T.Mesh(tri,null),qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;qs.add(quad);
 const mat=(fs,u,add)=>new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false,...(add?{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation}:{})});
 const run=(m,rt)=>{quad.material=m;ren.setRenderTarget(rt);ren.render(qs,qc)};
 // 隅の陰：まわりの奥行きを調べ、近くに面があるほど暗くする
 const mAO=mat(`uniform sampler2D tD;uniform vec2 nf,tf,px;varying vec2 vUv;
vec3 P(vec2 u){u=(floor(u/px+.25)+.5)*px;float d=texture2D(tD,u).x,z=nf.x*nf.y/((nf.y-nf.x)*d-nf.y);return vec3((u*2.-1.)*tf*-z,z);}
void main(){if(texture2D(tD,vUv).x>=.99999){gl_FragColor=vec4(1.);return;}
vec3 p=P(vUv),r=P(vUv+vec2(px.x,0.)),l=P(vUv-vec2(px.x,0.)),u=P(vUv+vec2(0.,px.y)),b=P(vUv-vec2(0.,px.y));
vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(u.z-p.z)<abs(p.z-b.z)?u-p:p-b,n=normalize(cross(dx,dy));
float rad=.7,ruv=rad/-p.z/tf.y*.5,a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,an=a+float(i)*2.4;vec2 o=vec2(cos(an),sin(an))*sqrt(k)*ruv;o.x*=tf.y/tf.x;vec3 v=P(vUv+o)-p;float dd=dot(v,v);s+=max(0.,dot(v,n)-.012*-p.z-.015)/(dd+.03)*smoothstep(rad*rad*2.,rad*rad*.6,dd);}
float ao=clamp(1.-s/12.*1.7,0.,1.);gl_FragColor=vec4(mix(ao,1.,smoothstep(45.,90.,-p.z)));}`,{tD:U(null),nf:U(v2()),tf:U(v2()),px:U(v2())});
 const HDR=`uniform sampler2D tS,tV;vec3 hdr(vec2 u){vec4 v=texture2D(tV,u);return texture2D(tS,u).rgb*(1.-min(v.a,1.))+v.rgb;}`;
 // にじみ：明るい部分だけを取り出し、縮めながらぼかして、また重ねる
 const mPre=mat(HDR+`uniform vec2 px;varying vec2 vUv;void main(){vec3 c=(hdr(vUv+px*vec2(.5,.5))+hdr(vUv+px*vec2(-.5,.5))+hdr(vUv+px*vec2(.5,-.5))+hdr(vUv+px*vec2(-.5,-.5)))*.25;c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b)),k=clamp(l-.86,0.,.4);gl_FragColor=vec4(c*max(l-1.02,k*k)/max(l,1e-4),1.);}`,{tS:U(null),tV:U(null),px:U(v2())});
 const BOX=`uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){gl_FragColor=vec4((texture2D(t,vUv+px*vec2(1.,1.))+texture2D(t,vUv+px*vec2(-1.,1.))+texture2D(t,vUv+px*vec2(1.,-1.))+texture2D(t,vUv+px*vec2(-1.,-1.))).rgb*.25,1.);}`;
 const mDown=mat(BOX,{t:U(null),px:U(v2())}),mUp=mat(BOX,{t:U(null),px:U(v2())},true);
 // 仕上げ：輪郭線（奥行きの折れ目。1/奥行きは平らな面の上ではまっすぐ変わるので、その折れ曲がりが形の境目になる）→ 重ねる → にじみ → 色を鮮やかに
 const mFin=mat(HDR+`uniform sampler2D tA,tB,tD,tVD;uniform vec2 pa,px,nf,nv;uniform vec3 aoC,liC,gT;uniform float ex,aoK,bK,liK,dbg,sat,foc;varying vec2 vUv;
float iz(sampler2D t,vec2 u,vec2 n){return ((n.y-n.x)*texture2D(t,u).x-n.y)/(n.x*n.y)*-1.;}
float edge(sampler2D t,vec2 n,float a,float b){vec2 o=px;float c=iz(t,vUv,n),l=iz(t,vUv-vec2(o.x,0.),n),r=iz(t,vUv+vec2(o.x,0.),n),u=iz(t,vUv+vec2(0.,o.y),n),d=iz(t,vUv-vec2(0.,o.y),n);float m=max(c,max(max(l,r),max(u,d)));return smoothstep(a,b,max(abs(l+r-2.*c),abs(u+d-2.*c))/max(m,1e-5))*smoothstep(1./110.,1./45.,m);}
void main(){vec2 cc=vUv-.5;vec3 c=texture2D(tS,vUv).rgb;float ao=(texture2D(tA,vUv).r*2.+texture2D(tA,vUv+pa*vec2(1.5,.5)).r+texture2D(tA,vUv+pa*vec2(-1.5,-.5)).r+texture2D(tA,vUv+pa*vec2(.5,-1.5)).r+texture2D(tA,vUv+pa*vec2(-.5,1.5)).r)/6.;
if(dbg>.5){gl_FragColor=vec4(vec3(ao),1.);return;}
{float zc=1./max(iz(tD,vUv,nf),1e-5);c*=mix(vec3(1.),aoC,smoothstep(.96,.45,ao)*aoK*(foc>0.?smoothstep(foc+.7,foc+1.6,zc):smoothstep(.8,2.2,zc)));}c=mix(c,c*liC,edge(tD,nf,.018,.05)*liK*(foc>0.?1.-smoothstep(foc,foc*1.8,1./max(iz(tD,vUv,nf),1e-5)):1.));
vec4 v=texture2D(tV,vUv);v.rgb=mix(v.rgb,v.rgb*liC,edge(tVD,nv,.030,.075)*.85*step(.5,v.a));c=c*(1.-min(v.a,1.))+v.rgb;
c+=texture2D(tB,vUv).rgb*bK;c*=ex;
float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,sat),0.);c*=gT;
c=mix(c,vec3(.86)+(1.-exp(-(c-.86)/.30))*.17,step(vec3(.86),c));
c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.12);c*=1.-dot(cc,cc)*.16;
gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}`,{tS:U(null),tV:U(null),tA:U(null),tB:U(null),tD:U(null),tVD:U(null),pa:U(v2()),px:U(v2()),nf:U(v2()),nv:U(new T.Vector2(.01,10)),aoC:U(new T.Color(.52,.56,.80)),liC:U(new T.Color(.30,.30,.46)),gT:U(new T.Color(1,1,1)),ex:U(1),aoK:U(.6),bK:U(.07),liK:U(.7),dbg:U(0),foc:U(0),sat:U(1.1)});
 // 背景のぼけ：キャラを見せる画面だけ。ピント（foc）より奥の景色を、奥行きに応じてぼかす。手前の人の色は混ぜない
 const mDof=mat(`uniform sampler2D t,tD;uniform vec2 nf,px;uniform float foc;varying vec2 vUv;
float Z(vec2 u){return nf.x*nf.y/(nf.y-(nf.y-nf.x)*texture2D(tD,u).x);}
float co(float z){return smoothstep(foc,foc*4.5,z);}
void main(){vec3 c=texture2D(t,vUv).rgb;float z=Z(vUv),k=co(z);if(k<.02){gl_FragColor=vec4(c,1.);return;}
vec3 s=c;float w=1.,a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;for(int i=0;i<40;i++){float f=(float(i)+.5)/40.,a=a0+float(i)*2.39996;vec2 u=vUv+vec2(cos(a),sin(a))*sqrt(f)*k*px*9.;float q=co(Z(u));q=min(1.,q*3.);vec3 e=min(texture2D(t,u).rgb,vec3(2.2));q*=1.+dot(e,vec3(.3))*1.4;s+=e*q;w+=q;}gl_FragColor=vec4(s/w,1.);}`,{t:U(null),tD:U(null),nf:U(v2()),px:U(v2()),foc:U(5)});
 let R=null;const none=new T.Scene(),kill=()=>{if(R){for(const t of[R.s,R.v,R.a,...(R.d?[R.d]:[]),...R.b])t.dispose();R.s.depthTexture.dispose();R.v.depthTexture.dispose();R=null}};
 return{get on(){return!!R},kill,fin:mFin,
  size(w,h){kill();if(!S.q||!ren.capabilities.isWebGL2)return;const o={type:T.HalfFloatType,samples:4},rt=(x,y,p)=>new T.WebGLRenderTarget(Math.max(1,x|0),Math.max(1,y|0),p);
   R={w,h,s:rt(w,h,{...o,depthTexture:new T.DepthTexture(w,h,T.FloatType)}),v:rt(w,h,{...o,depthTexture:new T.DepthTexture(w,h,T.FloatType)}),a:rt(w/2,h/2,{depthBuffer:false}),b:[]};for(let i=1;i<=5;i++)R.b.push(rt(w>>i,h>>i,{type:T.HalfFloatType,depthBuffer:false}))},
  foc:0,draw(vmOn){let sT=null;ren.setRenderTarget(R.s);ren.clear();ren.render(scene,cam);ren.setRenderTarget(R.v);ren.setClearAlpha(0);ren.clear();ren.setClearAlpha(1);ren.render(vmOn?vmScene:none,vmCam);
   const t=Math.tan(cam.fov*Math.PI/360);mAO.uniforms.tD.value=R.s.depthTexture;mAO.uniforms.nf.value.set(cam.near,cam.far);mAO.uniforms.tf.value.set(t*cam.aspect,t);mAO.uniforms.px.value.set(1/R.w,1/R.h);run(mAO,R.a);
   if(this.foc>0){R.d=R.d||new T.WebGLRenderTarget(R.w,R.h,{type:T.HalfFloatType,depthBuffer:false});const d=mDof.uniforms;d.t.value=R.s.texture;d.tD.value=R.s.depthTexture;d.nf.value.set(cam.near,cam.far);d.foc.value=this.foc;d.px.value.set(R.h/1080/R.w,R.h/1080/R.h);run(mDof,R.d);sT=R.d.texture}mFin.uniforms.foc.value=this.foc;
   mPre.uniforms.tS.value=sT||R.s.texture;mPre.uniforms.tV.value=R.v.texture;mPre.uniforms.px.value.set(1/R.w,1/R.h);run(mPre,R.b[0]);
   for(let i=1;i<5;i++){mDown.uniforms.t.value=R.b[i-1].texture;mDown.uniforms.px.value.set(1/R.b[i-1].width,1/R.b[i-1].height);run(mDown,R.b[i])}
   for(let i=4;i>0;i--){mUp.uniforms.t.value=R.b[i].texture;mUp.uniforms.px.value.set(.5/R.b[i].width,.5/R.b[i].height);run(mUp,R.b[i-1])}
   const u=mFin.uniforms;u.tS.value=sT||R.s.texture;u.tV.value=R.v.texture;u.tA.value=R.a.texture;u.tB.value=R.b[0].texture;u.pa.value.set(1/R.a.width,1/R.a.height);u.tD.value=R.s.depthTexture;u.tVD.value=R.v.depthTexture;u.nf.value.set(cam.near,cam.far);{const k=Math.max(1,R.h/1080)*.9;u.px.value.set(k/R.w,k/R.h)}run(mFin,null)}}})();
