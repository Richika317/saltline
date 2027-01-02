/* ===== 一人称の腕と手 ===== */
// 手首を先に銃（弾倉、セル、グレネード）へ固定し、前腕は手首から逆算してつなぐ。ひじの曲がりを保ち、肩のほうを動かして長さを合わせる。
// 手の座標：手首が原点、指先が -Z、手のひらが -Y、親指が +X。左手の形で作り、右手は左右を反転する。
// 形は、三人称の体（assets/model）から左腕の部分を切り出したもの。だから手袋も袖も、三人称と同じ絵と色になる
const _h1=V(),_h2=V(),_h3=V(),_hm=new T.Matrix4(),D2R=Math.PI/180;
// 指の先の向き F と手のひらの向き N から、手の回転を作る
function handQ(F,N){const z=V(...F).normalize().negate(),y=V(...N).negate();y.addScaledVector(z,-y.dot(z)).normalize();const x=y.clone().cross(z);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))}
// 指の形。f は指ごとの [開き, 付け根, 中, 先]（度）、t は親指の骨3本の向き
const HPOSE={
 grip:{f:[[-3,14,34,22],[0,58,82,42],[1,62,84,44],[3,64,84,44]],t:[[.3,-.62,-.72],[-.1,-.42,-.9],[-.15,-.1,-.98]]},
 under:{f:[[-4,56,34,20],[0,58,36,22],[3,58,38,24],[7,56,40,26]],t:[[.5,-.62,-.6],[.5,-.6,-.6],[.52,-.3,-.78]]},
 mag:{f:[[-4,48,58,30],[0,50,60,32],[2,52,60,32],[5,52,60,32]],t:[[.45,-.45,-.77],[.15,-.6,-.78],[0,-.45,-.89]]},
 open:{f:[[-7,16,18,10],[-1,14,18,10],[4,16,20,10],[10,20,22,12]],t:[[.8,-.25,-.55],[.7,-.3,-.65],[.6,-.3,-.75]]},
 fist:{f:[[-2,86,100,60],[0,88,102,60],[2,88,102,60],[4,88,100,60]],t:[[.45,-.72,-.53],[-.35,-.72,-.6],[-.72,-.45,-.53]]},
 cell:{f:[[-3,52,62,34],[0,54,64,36],[2,56,64,36],[4,58,64,36]],t:[[.4,-.6,-.7],[.05,-.75,-.66],[-.1,-.7,-.7]]},
 ball:{f:[[-9,42,44,26],[-2,42,46,28],[5,44,46,28],[12,46,46,28]],t:[[.6,-.6,-.52],[.35,-.85,-.38],[.05,-.96,-.25]]}};
// 左腕の形：役割ごとに1回だけ作る。両腕を広げた姿勢での骨の置き方（bind）と、三角形、骨の重み。
// 骨の順：0=手のひら、1〜12=指（人差し指から小指へ、付け根から先へ）、13〜15=親指、16〜20=前腕（手首からひじ）、21〜23=上腕
const ARMN=5,ARMU=3,ARMG={};
function armGeo(cls){if(ARMG[cls])return ARMG[cls];const R=RIGS[cls],HK=.186/R.jp(boneI('hand_l')).distanceTo(R.jp(boneI('middle_04_leaf_l'))),jp=n=>R.jp(boneI(n)).multiplyScalar(HK),W=jp('hand_l'),E=jp('lowerarm_l'),U=jp('upperarm_l'),L1=W.distanceTo(E),L2=E.distanceTo(U),FN=['index','middle','ring','pinky'],UP=V(0,1,0);
 const fr=(o,z,up=UP)=>{z=z.clone().normalize();const y=up.clone().addScaledVector(z,-up.dot(z)).normalize(),x=y.clone().cross(z);return new T.Matrix4().makeBasis(x,y,z).setPosition(o)};
 const fwd=jp('middle_01_l').add(jp('ring_01_l')).multiplyScalar(.5).sub(W),HF=fr(W,fwd.clone().negate()),HI=HF.clone().invert(),B=[HF],J=[];   // 手の座標：指先が -Z
 for(const f of FN){const q=[1,2,3].map(i=>jp(f+'_0'+i+'_l'));q.push(jp(f+'_04_leaf_l'));J.push({p:q[0].clone().applyMatrix4(HI),L:[0,1,2].map(i=>q[i].distanceTo(q[i+1]))});for(let i=0;i<3;i++)B.push(fr(q[i],q[i].clone().sub(q[i+1])))}
 const th=[1,2,3].map(i=>jp('thumb_0'+i+'_l'));th.push(jp('thumb_04_leaf_l'));const tl=[0,1,2].map(i=>th[i].distanceTo(th[i+1])),tp=th[0].clone().applyMatrix4(HI),hq=new T.Quaternion().setFromRotationMatrix(HF);
 for(let i=0;i<3;i++){const d=th[i+1].clone().sub(th[i]).applyQuaternion(hq.clone().invert()).normalize();B.push(new T.Matrix4().compose(th[i],hq.clone().multiply(new T.Quaternion().setFromUnitVectors(V(0,0,-1),d)),V(1,1,1)))}
 const T1=[],ax=E.clone().sub(W),ax2=U.clone().sub(E);for(let k=0;k<ARMN;k++){const t=k/(ARMN-1);T1.push([0,t]);B.push(fr(W.clone().addScaledVector(ax,t),ax))}for(let k=1;k<=ARMU;k++){T1.push([1,k/ARMU]);B.push(fr(E.clone().addScaledVector(ax2,k/ARMU),ax2))}
 // 骨の番号の対応
 const mp={};mp[boneI('hand_l')]=0;FN.forEach((f,i)=>{for(let k=1;k<4;k++)mp[boneI(f+'_0'+k+'_l')]=1+i*3+k-1;mp[boneI(f+'_04_leaf_l')]=3+i*3});for(let k=1;k<4;k++)mp[boneI('thumb_0'+k+'_l')]=12+k;mp[boneI('thumb_04_leaf_l')]=15;const la=boneI('lowerarm_l'),ua=boneI('upperarm_l'),G=charGeo(cls)[0],P=G.attributes.position,N=G.attributes.normal,UV=G.attributes.uv,K=G.attributes.kd,raw=(a,k)=>({getComponent:(v,j)=>v<R.d.nv?(k?R.wgt[v*4+j]/255:R.skin[v*4+j]):a.getComponent(v,j)}),SI=raw(G.attributes.skinIndex,0),SW=raw(G.attributes.skinWeight,1),ix=G.index.array;
 const okV=v=>{let w=0;for(let j=0;j<4;j++){const b=SI.getComponent(v,j);if(b in mp||b==la||b==ua)w+=SW.getComponent(v,j)}const pp=V().fromBufferAttribute(P,v).multiplyScalar(HK),q1=pp.clone().sub(W),l1=q1.dot(ax)/L1;if(l1>-.01){const r1=q1.addScaledVector(ax,-l1/L1).length();if(r1>.0865*HK||cls=='iwato'&&l1<L1*.74&&r1>.0415*HK)return false}return w>.55&&P.getX(v)*HK<U.x+.03&&K.getX(v)!=11&&K.getX(v)!=3},m=new Map(),o={p:[],n:[],u:[],k:[],i:[],w:[],x:[],x2:[]};
 const vert=v=>{let j=m.get(v);if(j!==undefined)return j;j=m.size;m.set(v,j);const pv=V().fromBufferAttribute(P,v).multiplyScalar(HK),q={};{const c=pv.clone().sub(W),l=clamp(c.dot(ax)/L1**2,0,2);if(l>0){c.addScaledVector(ax,-l);const r0=c.length(),r1=Math.min(r0*(1-.20*Math.min(1,l*3)),.0497*HK);pv.addScaledVector(c,r1/Math.max(r0,1e-6)-1)}}   // 手は銃に合わせた大きさに戻し、腕は太くしすぎない
  o.p.push(pv.x,pv.y,pv.z);o.n.push(N.getX(v),N.getY(v),N.getZ(v));o.u.push(UV.getX(v),UV.getY(v));o.k.push(K.getX(v));
  for(let j=0;j<4;j++){const b=SI.getComponent(v,j),w=SW.getComponent(v,j);if(w<=0)continue;if(b in mp){q[mp[b]]=(q[mp[b]]||0)+w;continue}
   const s1=clamp(pv.clone().sub(W).dot(ax)/(L1*L1),0,1),s2=clamp(pv.clone().sub(E).dot(ax2)/(L2*L2),0,1),t=s2>0&&s1>.98?(ARMN-1)+s2*ARMU:s1*(ARMN-1),a=Math.min(t|0,ARMN+ARMU-2),f=t-a;q[16+a]=(q[16+a]||0)+w*(1-f);q[17+a]=(q[17+a]||0)+w*f}
  const e=Object.entries(q).sort((a,b)=>b[1]-a[1]).slice(0,4),S=e.reduce((a,b)=>a+b[1],0)||1;for(let j=0;j<4;j++){o.i.push(e[j]?+e[j][0]:0);o.w.push(e[j]?e[j][1]/S:0)}return j};
 for(let f=0;f<ix.length;f+=3){const a=ix[f],b=ix[f+1],c=ix[f+2];if(!okV(a)||!okV(b)||!okV(c))continue;const A=vert(a),B_=vert(b),C=vert(c);o.x.push(A,B_,C);if(K.getX(a)<10||K.getX(a)>15)o.x2.push(A,C,B_)}  // 右手は左右を反転するので、面の向きも逆にする。射出機は左腕だけ
 const mk=x=>{const g=new T.BufferGeometry(),F=(a,n)=>new T.Float32BufferAttribute(a,n);g.setAttribute('position',F(o.p,3));g.setAttribute('normal',F(o.n,3));g.setAttribute('uv',F(o.u,2));g.setAttribute('kd',F(o.k,1));{const n=o.k.length;g.setAttribute('ao',F(new Float32Array(n).fill(.9),1));g.setAttribute('sway',F(new Float32Array(n),1));g.setAttribute('mb',F(new Float32Array(n*4).fill(1),4));g.setAttribute('mj',F(new Float32Array(n*3),3))}g.setAttribute('skinIndex',new T.Uint16BufferAttribute(o.i,4));g.setAttribute('skinWeight',F(o.w,4));g.setIndex(x);return g};
 return ARMG[cls]={l:mk(o.x),r:mk(o.x2),inv:B.map(q=>q.clone().invert()),J,tl,tp,T1,L1,L2}}
class FArm{
 constructor(par,side,cls){const A=this.A=armGeo(cls),sx=this.sx=side;this.par=par;this.root=new T.Group();this.h=new T.Group();par.add(this.root);this.root.add(this.h);const inn=new T.Group();inn.scale.x=sx;this.h.add(inn);
  this.fj=A.J.map(({p,L})=>{let q=inn;return L.map((l,i)=>{const j=new T.Group();j.rotation.order='YXZ';i?j.position.set(0,0,-L[i-1]):j.position.copy(p);q.add(j);q=j;return j})});this.tj=A.tl.map(()=>{const j=new T.Group();inn.add(j);return j});
  this.ab=A.T1.map(()=>{const j=new T.Group();j.matrixAutoUpdate=false;this.root.add(j);return j});
  const m=this.mesh=new T.SkinnedMesh(sx>0?A.l:A.r,bodyMat(0,cls,bodyOwn(0)));m.frustumCulled=false;m.bind(new T.Skeleton([inn,...this.fj.flat(),...this.tj,...this.ab],A.inv),IDM);this.root.add(m);this.cur=null}
 // 2つの形を k で混ぜる。trig は人差し指の引き
 fingers(A,B,k,trig=0){for(let i=0;i<4;i++){const a=A.f[i],b=B.f[i],m=q=>lerp(a[q],b[q],k)*D2R,j=this.fj[i],t=i?0:trig;j[0].rotation.set(-m(1)-t*.1,-m(0),0);j[1].rotation.x=-m(2)-t*.35;j[2].rotation.x=-m(3)-t*.2}
  _h1.copy(this.A.tp);for(let i=0;i<3;i++){const j=this.tj[i];_h2.set(...A.t[i]).lerp(_h3.set(...B.t[i]),k).normalize();j.position.copy(_h1);j.quaternion.setFromUnitVectors(_h3.set(0,0,-1),_h2);_h1.addScaledVector(_h2,this.A.tl[i])}}
 // 手首の位置 W と向き Q（par の座標）、ひじと肩の目安（カメラの座標）
 set(W,Q,elbow,shoulder){const A=this.A;this.h.position.copy(W);this.h.quaternion.copy(Q);_hm.compose(this.par.position,_q.setFromEuler(this.par.rotation),V(1,1,1)).invert();
  const back=V(0,0,1).applyQuaternion(Q),d=V(...elbow).applyMatrix4(_hm).sub(W).normalize(),lim=.62;if(back.dot(d)<Math.cos(lim)){const an=Math.acos(clamp(back.dot(d),-1,1)),ax=back.clone().cross(d).normalize();d.copy(back).applyAxisAngle(ax,lerp(lim,an,.35))}
  const E=W.clone().addScaledVector(d,A.L1),S=V(...shoulder).applyMatrix4(_hm).sub(E).normalize().multiplyScalar(A.L2).add(E),tg=S.clone().sub(W).normalize(),c1=[W,W.clone().addScaledVector(back,.085),E.clone().addScaledVector(tg,-.08),E],c2=[E,E.clone().addScaledVector(tg,.08),S.clone().lerp(E,.4),S];
  const bz=(c,t,o)=>{const u=1-t;return o.set(0,0,0).addScaledVector(c[0],u*u*u).addScaledVector(c[1],3*u*u*t).addScaledVector(c[2],3*u*t*t).addScaledVector(c[3],t*t*t)},p=V(),p2=V(),t=V(),up=V(0,1,0).applyQuaternion(Q),x=V();
  // 断面の向きは手から順に引き継ぐ。前腕が手と一緒に回るので、手首だけがねじれることがない
  A.T1.forEach(([s,u],i)=>{const c=s?c2:c1;bz(c,u,p);bz(c,Math.min(1,u+.01),p2);t.copy(p2).sub(p);if(t.lengthSq()<1e-10){bz(c,u-.01,p2);t.copy(p).sub(p2)}t.normalize();up.addScaledVector(t,-up.dot(t)).normalize();x.copy(up).cross(t).multiplyScalar(this.sx);this.ab[i].matrix.makeBasis(x,up,t).setPosition(p);this.ab[i].matrixWorldNeedsUpdate=true})}
 free(){this.par.remove(this.root);this.mesh.skeleton.dispose()}}
// 銃ごとの握る所。g=銃把の前後、gy=銃把の高さの差（曲がった銃床を握る銃）、kb=ボルトの取っ手、sup=[前への距離, 被筒の下の高さ]、mag=[持ち方, 前への距離, 高さ, 弾倉の前後の厚み]
const HOLD={ar:{bolt:[-.043,.043,.1],g:-.046,sup:[.283,-.031],mag:['mag',.142,-.165,.06]},smg:{bolt:[-.041,.036,.1],g:-.044,sup:[.256,-.012],mag:['mag',.097,-.185,.048]},sg:{g:-.056,sup:[.385,-.082],mag:['under',.1,-.152,0]},dmr:{bolt:[-.042,.043,.13],g:-.046,sup:[.35,-.027],mag:['mag',.121,-.145,.056]},sr:{kind:'bolt',g:-.062,sup:[.45,-.029],mag:['under',.105,-.137,0]},br:{bolt:[-.043,.04,.06],g:-.046,sup:[.35,-.031],mag:['mag',.12,-.15,.06]},lmg:{bolt:[-.056,.044,.17],g:-.066,sup:[.35,-.06],mag:['under',.075,-.21,0]},db:{kind:'break',g:-.066,sup:[.2,-.047],mag:['mag',.1,.026,.05]},rv:{kind:'cyl',g:-.046,sup:[-.02,-.16],mag:['mag',.03,-.022,.055]},rg:{g:-.046,sup:[.33,-.063],mag:['under',.12,-.126,0]}};
// 考えるポーズ（測量士）：右手はこぶしをゆるくにぎり、手の甲を前に向けて、人さし指をあごに添える。左手は手のひらを上にして、右ひじを支える
const QBR=handQ([-.72,.69,-.08],[.10,.02,1]),QCR=handQ([-.34,.90,.26],[-.20,-.20,1]),QCL=handQ([.93,.20,-.25],[-.16,1,.12]);
// しぐさの手の向き：あくびの口をおおう右手、手帳がわりに開いた左手、そこへ書く右手
// 合掌：指を上へ、手のひらを向かい合わせる。スカートをつまむ手：指を下へ、手の甲を外へ
const QPR=handQ([-.10,.97,-.22],[-1,-.08,.02]),QPL=handQ([.10,.97,-.22],[1,-.08,.02]),QSR=handQ([.30,-.90,-.32],[-.92,-.34,-.10]),QSL=handQ([-.30,-.90,-.32],[.92,-.34,-.10]);
const QYA=handQ([-.55,.80,.20],[-.30,.05,1]),QNL=handQ([.80,.16,-.40],[-.10,1,.40]),QNR=handQ([-.80,-.34,-.30],[.15,-1,.25]);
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
