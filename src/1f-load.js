/* ===== マップの読み込み ===== */
// 海：手前は明るく奥は濃い。細い波の線と、日の光のきらめき
const seaM=toon({},['varying vec3 vW;','vW=(modelMatrix*vec4(position,1.)).xyz;'],[WLIB.replace('varying vec4 vE;varying vec3 vW,vNw;varying vec2 vUw;','varying vec3 vW;')+'uniform vec3 cA,cB,cF;uniform float uGl,uSh;',`
vec2 q=vW.xz;float D=length(vW-cameraPosition),t=uTime;vec2 ou=max(abs(q)-uCB+5.,0.);float dp=length(ou)+(n21(q*.35)-.5)*2.2;vec2 w=q+vec2(sin(q.y*.21+t*.5),cos(q.x*.19-t*.4))*.8;vec2 id;float e=cell(w*.22+vec2(t*.05,0.),id),e2=cell(w*.55-vec2(0.,t*.07),id),a=fwidth(e)+.002,k=smoothstep(150.,15.,D);
// 深さで色が変わる：岸のそばは底の砂がすけて明るく、沖は濃い
vec3 sh=mix(cA,vec3(.93,.95,.84),.42*uSh),c=mix(sh,cA,smoothstep(.5,6.,dp));c=mix(c,mix(cA,cB,.62),smoothstep(5.,24.,dp));c=mix(c,cB,smoothstep(20.,90.,dp));c=mix(c,c*vec3(.80,.90,.97),smoothstep(.49,.55,fb(q*.045+t*.02))*.9);c=mix(c,c*1.07+.015,smoothstep(.53,.50,fb(q*vec2(.03,.11)-t*.03)));
c=mix(c,cF,((1.-smoothstep(.030,.030+a*1.5,e))*.40+(1.-smoothstep(.03,.03+a*3.,e2))*.20*(1.-.6*smoothstep(4.,20.,dp)))*k);
// 岸へ寄せる泡の線
{float s=dp+(n21(q*1.3+t*.1)-.5)*.8,f1=fract(s*.22+t*.06),on=smoothstep(8.,1.,dp)*step(.01,dp)*uSh;c=mix(c,cF,(smoothstep(.90,.95,f1)-smoothstep(.975,1.,f1))*on*.75);}
diffuseColor.rgb=c;`,`{vec3 V=normalize(vW-cameraPosition);vec3 n=normalize(vec3(sin(vW.x*.9+uTime)*.05+sin(vW.z*2.3-uTime*1.4)*.03,1.,cos(vW.z*.8-uTime*.8)*.05));vec3 R=reflect(V,n);float f=.06+.70*pow(1.-max(-V.y,0.),3.5);tC=mix(tC,skyAt(R),f);
float D=length(vW-cameraPosition),al=dot(normalize(R.xz+1e-4),normalize((vec4(Ls,0.)*viewMatrix).xz+1e-4)),sp=glint(vW.xz+vec2(uTime*.12,uTime*-.08),.62,.42)*smoothstep(60.,12.,D)+glint(vW.xz*vec2(.55,1.)+uTime*.2,1.9,.55)*smoothstep(8.,30.,D)*smoothstep(260.,90.,D);tC+=uSun*sp*uGl*(.55+.75*smoothstep(.2,.95,al));}`],{uSkyT:{value:skyT},uCan:CANU,uCB:CANB,cA:{value:hx('#35b6d8')},cB:{value:hx('#1c6fc4')},cF:{value:hx('#e8fbff')},uGl:{value:1},uSh:{value:1}},'sea');
const sea=new T.Mesh(new T.PlaneGeometry(1500,1500).rotateX(-Math.PI/2),seaM);sea.position.y=-.9;sea.receiveShadow=false;scene.add(sea);
// 舞う花びら、光の粒：カメラのまわりだけに、頂点シェーダーだけで動かす
const fallG=new T.InstancedBufferGeometry();{const p=new T.PlaneGeometry(1,1);fallG.setAttribute('position',p.attributes.position);fallG.setAttribute('normal',p.attributes.normal);fallG.setAttribute('uv',p.attributes.uv);fallG.setIndex(p.index);const s=new Float32Array(260*4);for(let i=0;i<s.length;i++)s[i]=Math.random();fallG.setAttribute('sd',new T.InstancedBufferAttribute(s,4))}
const fallM=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:LGT.uTime,sp:{value:V(.5,-.9,.2)},sz:{value:.1},c1:{value:new T.Color()},c2:{value:new T.Color()},kn:{value:0}},vertexShader:`attribute vec4 sd;uniform float t,sz;uniform vec3 sp;varying vec2 u;varying float s;void main(){u=uv;s=sd.w;vec3 B=vec3(34.,15.,34.),p=sd.xyz*B+sp*t*(.6+sd.w*.8)+vec3(sin(t*1.1+sd.w*40.),0.,cos(t*.9+sd.x*30.))*.5;p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;float a=t*(1.+sd.w*2.)+sd.x*6.,b=t*(.7+sd.y)+sd.z*6.;vec3 q=vec3(position.xy,0.)*sz*(.6+sd.w*.8);q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),0.);q=vec3(q.x,q.y*cos(b),q.y*sin(b));gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`,
 fragmentShader:`varying vec2 u;varying float s;uniform vec3 c1,c2;uniform float kn;void main(){vec2 p=u*2.-1.;float r=length(p);if(kn<.5){float d=length(p*vec2(1.35,1.)-vec2(0.,-.05));float nt=length(p-vec2(0.,.98));if(d>.9||nt<.22)discard;gl_FragColor=vec4(mix(c1,c2,s)*(1.-.12*step(0.,p.x)),1.);}else gl_FragColor=vec4(mix(c1,c2,s),smoothstep(1.,.0,r)*.9);
#include <colorspace_fragment>
}`});const fall=new T.Mesh(fallG,fallM);fall.frustumCulled=false;fall.renderOrder=3;scene.add(fall);
const MAPS={},onMap=[];let MAP='';
function loadMap(id){if(!MAPS[id])id='salt';if(MAP===id)return;MAP=id;const D0=MAPS[id];
 scene.remove(worldG);worldG.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!Object.values(M).includes(o.material))o.material.dispose()});worldG=new T.Group();scene.add(worldG);
 acc={};boxes.length=bars.length=PADS.length=ZIPS.length=pools.length=0;for(const k in TXC)delete TXC[k];signOps=[];signX=signY=signH=0;crN=lay=0;BX=D0.BX;BZ=D0.BZ;
 // 光
 const l=D0.light;SUN.set(...l.dir).normalize();LGT.uSun.value.setRGB(...l.sun);LGT.uShade.value.setRGB(...l.shade);LGT.uSky.value.setRGB(...l.rim);LGT.uPt.value=l.pt??1;scene.fog.color.set(l.fog);scene.fog.near=l.near;scene.fog.far=l.far;sky.material.uniforms.lo.value.set(l.low||l.fog);
 sun.position.copy(SUN).multiplyScalar(110);const c=sun.shadow.camera,w=Math.hypot(BX,BZ)*.86+4;Object.assign(c,{left:-w,right:w,top:w*.8,bottom:-w*.8,near:20,far:210});c.updateProjectionMatrix();
 vs.position.set(...(l.vm||[-1.1,1.6,1.4]));sea.visible=!!l.sea;if(l.sea){seaM.uni.cA.value.set(l.sea[0]);seaM.uni.cB.value.set(l.sea[1]);seaM.uni.cF.value.set(l.sea[2]);seaM.uni.uGl.value=l.sea[3]??1;seaM.uni.uSh.value=(l.sea[4]??-.9)>-3?1:0;sea.position.y=l.sea[4]??-.9}
 fall.visible=!!l.fall;if(l.fall){fallM.uniforms.c1.value.set(l.fall[0]);fallM.uniforms.c2.value.set(l.fall[1]);fallM.uniforms.sz.value=l.fall[2];fallM.uniforms.kn.value=l.fall[3];fallM.uniforms.sp.value.set(...l.fall[4]);fallG.instanceCount=l.fall[5]||200}
 // 空の絵
 {const g=skyC.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;const az=Math.atan2(SUN.z,SUN.x)/6.28318+.5;D0.sky(g,rng(D0.seed||7),{x:az*4096,y:elY(Math.asin(SUN.y)*57.3),b:l.bloom});skyT.needsUpdate=true}
 CAN_=[];D0.build();canDraw();
 for(const m in acc){const h=new T.Mesh(bake(acc[m]),M[m]);h.castShadow=!/glow|neon|sign/.test(m)&&!(D0.ground||[]).includes(m);h.receiveShadow=true;if(m=='sign'||m=='neon')h.renderOrder=1;worldG.add(h)}acc={};
 if(pools.length){const o=newAcc();for(const [g,c,k]of pools){const q=g.index?g.toNonIndexed():g;const a=hx(c).multiplyScalar(k);for(const n of['position','normal','uv'])for(const v of q.attributes[n].array)o[n[0]].push(v);for(let i=0;i<6;i++)o.c.push(a.r,a.g,a.b)}const h=new T.Mesh(bake(o),new T.MeshBasicMaterial({map:poolT,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));h.renderOrder=2;worldG.add(h)}
 signDraw();navBuild();for(const f of onMap)f()}
