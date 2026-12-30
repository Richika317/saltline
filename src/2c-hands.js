/* ===== 一人称の腕と手 ===== */
// 手首を先に銃（弾倉、セル、グレネード）へ固定し、前腕は手首から逆算してつなぐ。ひじの曲がりを保ち、肩のほうを動かして長さを合わせる。
// 手の座標：手首が原点、指先が -Z、手のひらが -Y、親指が +X。左手の形で作り、右手は左右を反転する。
// 色は三人称の体に合わせる：[腕, 袖, 手]。ハヤテは素肌の腕に手袋、ミハリは素手、イワトは長袖に手袋
const VARM={hayate:['#ba9c79','#1c6f86','#38353c'],mihari:['#cead86','#5b5434','#cead86'],iwato:['#4f535a','#3a3d44','#403b37']};
const _h1=V(),_h2=V(),_h3=V(),_hm=new T.Matrix4(),D2R=Math.PI/180;
// 指の先の向き F と手のひらの向き N から、手の回転を作る
function handQ(F,N){const z=V(...F).normalize().negate(),y=V(...N).negate();y.addScaledVector(z,-y.dot(z)).normalize();const x=y.clone().cross(z);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))}
// [付け根x, y, z, 骨3本の長さ, 太さ]：人差し指、中指、薬指、小指
const FING=[[.029,.001,-.086,[.041,.025,.02],.0096],[.0098,.003,-.091,[.045,.028,.021],.0098],[-.0098,.001,-.087,[.041,.026,.02],.0094],[-.0275,-.003,-.079,[.033,.02,.018],.0084]],THB=[.026,-.009,-.026],THL=[.042,.033,.026],THR=[.0135,.0115,.0098];
// 指の形。f は指ごとの [開き, 付け根, 中, 先]（度）、t は親指の骨3本の向き
const HPOSE={
 grip:{f:[[-3,14,34,22],[0,58,82,42],[1,62,84,44],[3,64,84,44]],t:[[.3,-.62,-.72],[-.1,-.42,-.9],[-.15,-.1,-.98]]},
 under:{f:[[-4,56,34,20],[0,58,36,22],[3,58,38,24],[7,56,40,26]],t:[[.5,-.62,-.6],[.5,-.6,-.6],[.52,-.3,-.78]]},
 mag:{f:[[-4,48,58,30],[0,50,60,32],[2,52,60,32],[5,52,60,32]],t:[[.45,-.45,-.77],[.15,-.6,-.78],[0,-.45,-.89]]},
 open:{f:[[-7,16,18,10],[-1,14,18,10],[4,16,20,10],[10,20,22,12]],t:[[.8,-.25,-.55],[.7,-.3,-.65],[.6,-.3,-.75]]},
 fist:{f:[[-2,86,100,60],[0,88,102,60],[2,88,102,60],[4,88,100,60]],t:[[.45,-.72,-.53],[-.35,-.72,-.6],[-.72,-.45,-.53]]},
 cell:{f:[[-3,52,62,34],[0,54,64,36],[2,56,64,36],[4,58,64,36]],t:[[.4,-.6,-.7],[.05,-.75,-.66],[-.1,-.7,-.7]]},
 ball:{f:[[-9,42,44,26],[-2,42,46,28],[5,44,46,28],[12,46,46,28]],t:[[.6,-.6,-.52],[.35,-.85,-.38],[.05,-.96,-.25]]}};
// 先の細い、両端の丸い骨。根元が原点で -Z へ伸びる
function boneG(r0,r1,L,flat=.9){const p=[];for(let i=0;i<=5;i++){const t=-Math.PI/2+i/5*Math.PI/2;p.push(new T.Vector2(Math.max(.00001,Math.cos(t)*r0),Math.sin(t)*r0))}p.push(new T.Vector2(lerp(r0,r1,.5)*1.02,L*.5));for(let i=0;i<=5;i++){const t=i/5*Math.PI/2;p.push(new T.Vector2(Math.max(.00001,Math.cos(t)*r1),L+Math.sin(t)*r1))}return new T.LatheGeometry(p,14).rotateX(-Math.PI/2).scale(1,flat,1)}
// 断面を前後につないだ、なめらかな胴。r=[z, 横の半分, 上, 下, xずれ]
function palmG(r,n=20){const P=[],I=[];for(const [z,w,u,d,x=0]of r)for(let k=0;k<n;k++){const t=k/n*Math.PI*2,c=Math.cos(t),s=Math.sin(t),q=v=>Math.sign(v)*Math.pow(Math.abs(v),.8);P.push(x+q(c)*w,q(s)*(s>0?u:d),z)}
 for(let i=0;i<r.length-1;i++)for(let k=0;k<n;k++){const a=i*n+k,b=i*n+(k+1)%n;I.push(a,b,a+n,b,b+n,a+n)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setIndex(I);g.computeVertexNormals();return g}
// 前腕と上腕：手首からひじ、肩までを1本のなめらかな管にして毎コマ曲げる。[区間, 進み, 横の半径, 縦の半径, 色の種類]
const ARMR={bare:[[0,0,.026,.0185,0],[0,.1,.0265,.021,0],[0,.24,.031,.027,0],[0,.45,.038,.035,0],[0,.68,.0425,.041,0],[0,.88,.041,.041,0],[1,.02,.041,.042,0],[1,.2,.044,.045,0],[1,.34,.047,.048,0],[1,.35,.052,.053,1],[1,.6,.054,.055,1],[1,1,.058,.058,1]],
 glove:[[0,0,.027,.0195,2],[0,.07,.03,.024,2],[0,.12,.033,.028,2],[0,.135,.0355,.0305,3],[0,.18,.0365,.032,3],[0,.195,.034,.03,2],[0,.23,.034,.031,2],[0,.235,.031,.028,0],[0,.45,.038,.035,0],[0,.68,.0425,.041,0],[0,.88,.041,.041,0],[1,.02,.041,.042,0],[1,.2,.044,.045,0],[1,.34,.047,.048,0],[1,.35,.052,.053,1],[1,.6,.054,.055,1],[1,1,.058,.058,1]],
 long:[[0,0,.027,.0195,2],[0,.07,.03,.024,2],[0,.11,.031,.026,2],[0,.115,.037,.033,1],[0,.13,.039,.035,1],[0,.2,.039,.036,1],[0,.21,.0375,.035,3],[0,.235,.0375,.035,3],[0,.245,.041,.038,0],[0,.45,.045,.043,0],[0,.68,.049,.048,0],[0,.88,.048,.048,0],[1,.02,.048,.05,0],[1,.2,.051,.053,0],[1,.6,.058,.058,0],[1,1,.062,.062,0]]};
const handM=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.02,envMapIntensity:.55});
class FArm{
 constructor(par,side,cls){const [ca,cc,ch]=VARM[cls],glove=ch!=ca,ac='#'+new T.Color(CLASSES[cls].col).getHexString(),dk='#17161a',sk='#'+new T.Color(ch).multiplyScalar(.86).getHexString(),sx=this.sx=side;this.par=par;
  this.root=new T.Group();this.h=new T.Group();par.add(this.root);this.root.add(this.h);const inn=new T.Group();inn.scale.x=sx;this.h.add(inn);
  const o=newAcc();vgeo(o,palmG([[.014,.026,.0175,.0175],[0,.027,.0185,.0185],[-.022,.034,.018,.021,.001],[-.05,.0395,.0165,.02,.001],[-.074,.0395,.0145,.0165,.0005],[-.09,.0375,.0105,.012],[-.098,.032,.005,.006],[-.1,.0001,.0001,.0001]]),ch);
  vgeo(o,new T.SphereGeometry(1,16,12).scale(.0165,.0135,.029),ch,mx(.021,-.011,-.036,0,-.35,0));vgeo(o,new T.SphereGeometry(1,16,12).scale(.013,.011,.031),ch,mx(-.024,-.0105,-.037));
  if(glove){const pl=rbox(.066,.006,.026,.0028);vgeo(o,pl,dk,mx(.0005,.0155,-.07,-.09));vgeo(o,rbox(.05,.004,.006,.0015),ac,mx(.0005,.0178,-.052,-.05));vgeo(o,rbox(.046,.004,.03,.002),dk,mx(0,.0178,-.026))}
  for(const [x,y,z,,r]of FING)vgeo(o,new T.SphereGeometry(r*1.12,12,9),glove?dk:ch,mx(x,y+.0015,z+.003));
  const pm=new T.Mesh(bake(o),handM);inn.add(pm);
  // 指：関節ごとに入れ子にする
  this.fj=FING.map(([x,y,z,L,r])=>{let p=inn;return L.map((l,i)=>{const j=new T.Group();j.rotation.order='YXZ';i?j.position.set(0,0,-L[i-1]):j.position.set(x,y,z);p.add(j);const a=newAcc(),r0=r*(1-i*.08),r1=r*(1-(i+1)*.08);vgeo(a,boneG(r0,r1,l),ch);
    if(glove){if(i<2)vgeo(a,rbox(r*1.35,.004,l*.5,.0018),dk,mx(0,r0*.82,-l*.52));vgeo(a,new T.TorusGeometry(r0*.97,.0007,4,14).scale(1,.92,1),sk,mx(0,0,-.002))}
    else if(i==2)vgeo(a,rbox(r*1.15,.0024,.0105,.0011),'#e6c3a6',mx(0,r1*.82,-l*.95,-.12));
    j.add(new T.Mesh(bake(a),handM));p=j;return j})});
  this.tj=THL.map((l,i)=>{const j=new T.Group(),a=newAcc();vgeo(a,boneG(THR[i],THR[i+1]||THR[i]*.86,l,.95),ch);if(!glove&&i==2)vgeo(a,rbox(.0125,.0024,.012,.0011),'#e6c3a6',mx(0,.0078,-l*.92,-.12));if(glove&&i==1)vgeo(a,rbox(.014,.004,.018,.0018),dk,mx(0,.0092,-l*.5));j.add(new T.Mesh(bake(a),handM));inn.add(j);return j});
  // 腕の管
  const R=this.R=ARMR[!glove?'bare':cls=='iwato'?'long':'glove'],n=this.n=16,N=R.length*n,I=[],C=new Float32Array(N*3),k=new T.Color(),cols=[ca,cc,ch,ac];R.forEach((q,i)=>{k.set(cols[q[4]]);for(let v=0;v<n;v++)k.toArray(C,(i*n+v)*3)});
  for(let i=0;i<R.length-1;i++)for(let v=0;v<n;v++){const a=i*n+v,b=i*n+(v+1)%n;I.push(a,a+n,b,b,a+n,b+n)}
  const g=this.g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('color',new T.BufferAttribute(C,3));g.setIndex(I);this.arm=new T.Mesh(g,handM);this.arm.frustumCulled=false;this.root.add(this.arm);this.cur=null}
 // 2つの形を k で混ぜる。trig は人差し指の引き
 fingers(A,B,k,trig=0){for(let i=0;i<4;i++){const a=A.f[i],b=B.f[i],m=q=>lerp(a[q],b[q],k)*D2R,j=this.fj[i],t=i?0:trig;j[0].rotation.set(-m(1)-t*.1,-m(0),0);j[1].rotation.x=-m(2)-t*.35;j[2].rotation.x=-m(3)-t*.2}
  _h1.set(...THB);for(let i=0;i<3;i++){const j=this.tj[i];_h2.set(...A.t[i]).lerp(_h3.set(...B.t[i]),k).normalize();j.position.copy(_h1);j.quaternion.setFromUnitVectors(_h3.set(0,0,-1),_h2);_h1.addScaledVector(_h2,THL[i])}}
 // 手首の位置 W と向き Q（par の座標）、ひじと肩の目安（カメラの座標）
 set(W,Q,elbow,shoulder){this.h.position.copy(W);this.h.quaternion.copy(Q);_hm.compose(this.par.position,_q.setFromEuler(this.par.rotation),V(1,1,1)).invert();
  const back=V(0,0,1).applyQuaternion(Q),d=V(...elbow).applyMatrix4(_hm).sub(W).normalize(),lim=.62;if(back.dot(d)<Math.cos(lim)){const an=Math.acos(clamp(back.dot(d),-1,1)),ax=back.clone().cross(d).normalize();d.copy(back).applyAxisAngle(ax,lerp(lim,an,.35))}
  const E=W.clone().addScaledVector(d,.26),S=V(...shoulder).applyMatrix4(_hm).sub(E).normalize().multiplyScalar(.27).add(E),tg=S.clone().sub(W).normalize(),c1=[W,W.clone().addScaledVector(back,.085),E.clone().addScaledVector(tg,-.08),E],c2=[E,E.clone().addScaledVector(tg,.08),S.clone().lerp(E,.4),S];
  const bz=(c,t,o)=>{const u=1-t;return o.set(0,0,0).addScaledVector(c[0],u*u*u).addScaledVector(c[1],3*u*u*t).addScaledVector(c[2],3*u*t*t).addScaledVector(c[3],t*t*t)},P=this.g.attributes.position,p=V(),p2=V(),t=V(),up=V(0,1,0).applyQuaternion(Q),x=V();
  // 断面の向きは手から順に引き継ぐ。前腕が手と一緒に回るので、手首だけがねじれることがない
  this.R.forEach(([s,u,rx,ry],i)=>{const c=s?c2:c1;bz(c,u,p);bz(c,Math.min(1,u+.01),p2);t.copy(p2).sub(p);if(t.lengthSq()<1e-10){bz(c,u-.01,p2);t.copy(p).sub(p2)}t.normalize();up.addScaledVector(t,-up.dot(t)).normalize();x.copy(up).cross(t);for(let v=0;v<this.n;v++){const a=v/this.n*Math.PI*2,co=Math.cos(a)*rx,si=Math.sin(a)*ry;P.setXYZ(i*this.n+v,p.x+x.x*co+up.x*si,p.y+x.y*co+up.y*si,p.z+x.z*co+up.z*si)}});P.needsUpdate=true;this.g.computeVertexNormals()}
 free(){this.par.remove(this.root);this.root.traverse(m=>m.geometry&&m.geometry.dispose())}}
// 銃ごとの握る所。g=銃把の前後、sup=[前への距離, 被筒の下の高さ]、mag=[持ち方, 前への距離, 高さ, 弾倉の前後の厚み]
const HOLD={ar:{bolt:[-.043,.043,.1],g:-.046,sup:[.283,-.031],mag:['mag',.142,-.165,.06]},smg:{bolt:[-.041,.036,.1],g:-.044,sup:[.256,-.012],mag:['mag',.097,-.185,.048]},sg:{g:-.056,sup:[.385,-.082],mag:['under',.1,-.152,0]},dmr:{bolt:[-.042,.043,.13],g:-.046,sup:[.35,-.027],mag:['mag',.121,-.145,.056]},sr:{kind:'bolt',g:-.062,sup:[.45,-.029],mag:['under',.105,-.137,0]},br:{bolt:[-.043,.04,.06],g:-.046,sup:[.35,-.031],mag:['mag',.12,-.15,.06]},lmg:{bolt:[-.056,.044,.17],g:-.066,sup:[.35,-.06],mag:['under',.075,-.21,0]},db:{kind:'break',g:-.066,sup:[.2,-.047],mag:['mag',.1,.026,.05]},rv:{kind:'cyl',g:-.046,sup:[-.02,-.16],mag:['mag',.03,-.022,.055]},rg:{g:-.046,sup:[.33,-.063],mag:['under',.12,-.126,0]}};
const QG=handQ([-.3,-.02,-.95],[-.95,0,.3]),QU=handQ([.8,.06,-.6],[-.08,1,0]),QM=handQ([.4,.3,-.87],[.93,-.05,.36]);
const palmAt=(c,Q,l)=>c.clone().sub(V(...l).applyQuaternion(Q));

/* ===== 一人称の動き：鍵になる姿勢を時間でつなぐ ===== */
// K=[[時刻, 値…]…]。行き過ぎない3次曲線でつなぐので、鍵の所で動きが止まらない
const kf=(K,t)=>{const n=K.length;if(t<=K[0][0])return K[0].slice(1);if(t>=K[n-1][0])return K[n-1].slice(1);let i=0;while(t>K[i+1][0])i++;const a=K[i],b=K[i+1],p=K[Math.max(0,i-1)],q=K[Math.min(n-1,i+2)],h=b[0]-a[0],u=(t-a[0])/h,u2=u*u,u3=u2*u,o=[];
 for(let j=1;j<a.length;j++){const va=a[j],vb=b[j],m0=(va-p[j])*(vb-va)<=0?0:(vb-p[j])/(b[0]-p[0]),m1=(vb-va)*(q[j]-vb)<=0?0:(q[j]-va)/(q[0]-a[0]);o.push((2*u3-3*u2+1)*va+(u3-2*u2+u)*h*m0+(3*u2-2*u3)*vb+(u3-u2)*h*m1)}return o};
const Z6=[0,0,0,0,0,0];
// 弾込め。gun=銃 [時刻, x,y,z, 上向き, 横向き, ひねり]、mag=弾倉 [時刻, x,y,z, 上向き, ひねり]、hand=左手の行き先、bolt=動く部分
// どれも 0.6 で弾が入る（音も同じ時刻）。empty は弾切れからの弾込めで、最後にレバーを引く
const G0=[[0,...Z6],[.13,-.015,.045,.02,.2,.06,-.5],[.21,-.01,.032,.02,.11,.05,-.45],[.28,-.02,.058,.02,.25,.07,-.55],[.5,-.02,.05,.02,.2,.06,-.52],[.582,-.015,.03,.02,.14,.05,-.47],[.615,-.015,.08,.01,.3,.06,-.5]];
const M0=[[.18,0,0,0,0,0],[.235,0,-.045,.005,.05,0],[.36,-.15,-.43,.13,.5,-.3],[.41,-.15,-.43,.13,.4,-.25],[.54,-.022,-.08,.02,.13,-.06],[.572,0,-.046,.004,.02,0],[.6,0,0,0,0,0]];
const RLK={
 mag:{gun:[...G0,[.71,-.01,.036,.01,.12,.04,-.34],[.86,0,-.007,0,-.035,0,.045],[1,...Z6]],mag:M0,hand:[[0,'sup'],[.14,'mag'],[.63,'mag'],[.82,'sup']]},
 empty:{gun:[...G0,[.7,-.005,.036,.0,.12,.1,-.2],[.755,.012,.024,.045,.2,.13,-.1],[.81,.0,.03,-.022,.03,.03,-.1],[.9,0,-.004,.004,-.03,0,.03],[1,...Z6]],mag:M0,hand:[[0,'sup'],[.14,'mag'],[.62,'mag'],[.7,'bolt'],[.785,'bolt'],[.93,'sup']],bolt:[[.7,1],[.725,1],[.785,1.5],[.8,0]]},
 pump:{gun:[...G0,[.71,-.01,.036,.01,.12,.04,-.34],[.8,0,.01,.0,.05,0,-.05],[.86,.0,.0,.035,.12,0,-.1],[.93,0,.012,-.02,-.03,0,.03],[1,...Z6]],mag:M0,hand:[[0,'sup'],[.14,'mag'],[.63,'mag'],[.78,'sup']],bolt:[[.8,0],[.86,1],[.925,0]]},
 bolt:{gun:[[0,...Z6],[.1,-.01,.03,.02,.12,.03,-.22],[.2,-.015,.04,.03,.2,.05,-.4],[.28,-.02,.055,.02,.26,.06,-.46],[.5,-.02,.045,.02,.2,.05,-.42],[.582,-.015,.03,.02,.15,.05,-.4],[.615,-.015,.07,.01,.28,.05,-.42],[.76,.0,.03,.02,.14,.0,-.05],[.87,0,.012,-.015,.04,0,.08],[1,...Z6]],mag:M0,hand:[[0,'sup'],[.16,'mag'],[.63,'mag'],[.8,'sup']],bolt:[[.04,0],[.12,1],[.79,1],[.88,0]],right:[[0,0],[.05,1],[.13,1],[.2,0],[.7,0],[.79,1],[.88,1],[.97,0]]},
 'break':{gun:[[0,...Z6],[.1,-.02,.045,.01,.26,.05,-.2],[.21,-.02,.02,.03,.42,.08,-.3],[.3,-.02,.045,.03,.36,.08,-.32],[.5,-.02,.04,.03,.4,.08,-.3],[.585,-.02,.025,.03,.36,.07,-.3],[.615,-.02,.06,.01,.46,.06,-.28],[.72,-.01,.02,.01,.34,.04,-.2],[.795,0,.075,-.02,-.08,0,.1],[.88,0,-.012,.005,.05,0,-.03],[1,...Z6]],
  mag:[[.25,0,0,0,0,0],[.26,-.16,-.34,.3,0,0],[.4,-.16,-.34,.3,0,0],[.53,-.01,.02,.13,.05,0],[.565,0,0,.075,0,0],[.6,0,0,0,0,0]],hide:[.255,.38],hand:[[0,'sup'],[.23,'sup'],[.36,'off'],[.41,'mag'],[.61,'mag'],[.71,'sup']],open:[[.12,0],[.225,-.62],[.25,-.58],[.72,-.58],[.79,0]]},
 cyl:{gun:[[0,...Z6],[.1,-.02,.05,.02,.16,.1,-.62],[.18,-.02,.09,.04,.6,.1,-.45],[.265,-.02,.15,.05,1.08,.1,-.25],[.3,-.02,.125,.05,.98,.1,-.25],[.42,-.03,.05,.03,.18,.15,-.6],[.585,-.03,.045,.03,.12,.15,-.62],[.615,-.03,.07,.02,.2,.15,-.62],[.71,-.02,.05,.02,.2,.1,-.5],[.785,.015,.055,0,.1,-.06,.34],[.88,0,-.008,0,-.03,0,-.05],[1,...Z6]],
  mag:[[.09,0,0,0,0,0],[.16,-.052,-.024,0,0,.6],[.72,-.052,-.024,0,0,.6],[.785,0,0,0,0,0]],load:[[.38,-.2,-.36,.16],[.53,-.056,-.026,.1],[.6,-.052,-.024,.034]],hand:[[0,'sup'],[.09,'mag'],[.17,'mag'],[.32,'off'],[.38,'load'],[.625,'load'],[.7,'mag'],[.785,'mag'],[.92,'sup']]}};
const rlKind=(id,empty)=>{const H=HOLD[id];return RLK[H.kind||(empty?WEAPONS[id].pump?'pump':H.bolt?'empty':'mag':'mag')]};
// 持ち替え：前の銃を下ろす、次の銃を下から回し上げて、少し行き過ぎて止まる。走りと殴りの姿勢も同じ形で書く
const SWDN=[[0,...Z6],[.55,-.02,-.09,.05,-.3,.2,.28],[1,-.02,-.3,.08,-.6,.35,.45]],SWUP=[[0,.03,-.3,.1,-.85,.4,.7],[.3,-.006,-.08,.0,-.05,.06,.1],[.46,-.012,-.02,-.03,.16,-.03,-.16],[.66,.003,.012,.008,-.045,.01,.05],[.84,0,-.004,0,.012,0,-.01],[1,...Z6]];
const MELG=[[0,...Z6],[.14,.05,-.02,.09,.1,-.35,.3],[.3,.075,-.07,.05,-.05,-.5,.42],[.62,.02,-.03,.01,.04,-.12,.08],[1,...Z6]],MELH=[[0,-.17,-.24,-.42],[.12,-.27,-.27,-.26],[.24,-.015,-.07,-.66],[.34,.01,-.08,-.6],[.7,-.2,-.3,-.4]];
