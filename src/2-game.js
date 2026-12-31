
/* ===== 音（素材は assets/audio。読めないときは合成音で代わる） ===== */
let AC,master,verb,noise,bgmG,bgm=null,bgmWant='',wind=null;const BUF={},AUD=window.SALT_AUDIO||{};
function audio(){if(AC){AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createDynamicsCompressor();const g=AC.createGain();master.connect(g);g.connect(AC.destination);master.g=g;g.gain.value=S.vol;noise=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 {const n=AC.sampleRate*1.5|0,b=AC.createBuffer(2,n,AC.sampleRate),r=[.031,.074,.118,.19,.27];for(let c=0;c<2;c++){const q=b.getChannelData(c);let l=0;for(let i=0;i<n;i++){const t=i/AC.sampleRate;l+=((Math.random()*2-1)-l)*Math.max(.05,.45-t*.4);q[i]=l*Math.exp(-t*4.6)*(t<.025?0:1);for(const k of r){const u=t-k-c*.006;if(u>0&&u<.012)q[i]+=(Math.random()*2-1)*.5*Math.exp(-k*7)}}}verb=AC.createConvolver();verb.buffer=b;const g2=AC.createGain();g2.gain.value=.5;verb.connect(g2).connect(master)}
 bgmG=AC.createGain();bgmG.gain.value=S.bgm;bgmG.connect(AC.destination);
 const w=AC.createBufferSource(),f=AC.createBiquadFilter(),q=AC.createGain();w.buffer=noise;w.loop=true;w.playbackRate.value=.4;f.type='lowpass';f.frequency.value=380;q.gain.value=.05;w.connect(f).connect(q).connect(master);w.start();
 {const w2=AC.createBufferSource(),f2=AC.createBiquadFilter(),q2=AC.createGain();w2.buffer=noise;w2.loop=true;f2.type='bandpass';f2.Q.value=.6;f2.frequency.value=700;q2.gain.value=0;w2.connect(f2).connect(q2).connect(master);w2.start();wind={f:f2,g:q2}}
 for(const k in AUD){const s=atob(AUD[k]),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);AC.decodeAudioData(u.buffer).then(b=>{BUF[k]=b;if(k=='bgm_'+bgmWant)music(bgmWant)}).catch(()=>{})}}catch(e){AC=null}}
// BGM：menu か battle。曲が変わるときは1秒で入れ替える。読み込み中なら終わりしだい鳴らす
function music(n){bgmWant=n;if(!AC||bgm&&bgm.n==n)return;const t=AC.currentTime,b=BUF['bgm_'+n];if(bgm){const o=bgm;o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+1);o.s.stop(t+1.05);bgm=null}if(!n||!b)return;const s=AC.createBufferSource(),g=AC.createGain();s.buffer=b;s.loop=true;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+1);s.connect(g).connect(bgmG);s.start();bgm={n,s,g}}
const duck=k=>{if(AC)bgmG.gain.setTargetAtTime(S.bgm*k,AC.currentTime,.15)};
function out(pos,vol,ref=9){if(!AC||AC.state!='running'||G&&G.demo)return null;const g=AC.createGain();let v=vol,p=0;if(pos){const dx=pos.x-cam.position.x,dz=pos.z-cam.position.z,dy=pos.y-cam.position.y,d=Math.hypot(dx,dy,dz);v*=ref/(ref+d);p=d<.5?0:(dx*Math.cos(cam.rotation.y)-dz*Math.sin(cam.rotation.y))/d*.8}if(v<.006)return null;g.gain.value=v;const n=AC.createStereoPanner();n.pan.value=clamp(p,-1,1);g.connect(n).connect(master);return g}
function ns(o,f0,f1,t,type='lowpass',v=1,q=.7,dl=0){if(!o)return;const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),n=AC.currentTime+dl;s.buffer=noise;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,n);f.frequency.exponentialRampToValueAtTime(f1,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);s.connect(f).connect(g).connect(o);s.start(n,Math.random()*.4);s.stop(n+t)}
function tone(o,f0,f1,t,type='sine',v=1,dl=0){if(!o)return;const s=AC.createOscillator(),g=AC.createGain(),n=AC.currentTime+dl;s.type=type;s.frequency.setValueAtTime(f0,n);s.frequency.exponentialRampToValueAtTime(f1,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);s.connect(g).connect(o);s.start(n);s.stop(n+t)}
// 素材を1つ鳴らす。鳴らせたら true。far を付けると遠いほどこもる
function smp(k,pos,vol,ref=9,rate=1,far=0){const b=BUF[k];if(!b)return false;const o=out(pos,vol,ref);if(!o)return true;const s=AC.createBufferSource();s.buffer=b;s.playbackRate.value=rate*rnd(.96,1.04);if(pos&&far){const f=AC.createBiquadFilter(),d=Math.hypot(pos.x-cam.position.x,pos.y-cam.position.y,pos.z-cam.position.z);f.type='lowpass';f.frequency.value=clamp(18000/(1+d/12),1800,18000);s.connect(f).connect(o)}else s.connect(o);s.start();return true}
// 建物に跳ね返る響き。短い雑音を残響に通す
let echoT=0;function echo(p,v){if(!verb||AC.currentTime-echoT<.05)return;const o=out(p,.5*v,24);if(!o)return;echoT=AC.currentTime;const g=AC.createGain();o.disconnect();o.connect(g);g.connect(verb);ns(o,2600,300,.07,'lowpass',1)}
const n2=k=>k+(Math.random()*2|0);
const SYN={shot(id,p){const o=out(p,p?.7:.42,14),k={ar:[3800,300,.17,150],smg:[5200,600,.11,210],sg:[2600,120,.34,95],dmr:[4200,220,.26,120],sr:[5000,110,.55,80],br:[4000,280,.18,145],lmg:[3000,200,.2,110],db:[2400,110,.4,85],rv:[3600,200,.26,115],rg:[7000,300,.35,70]}[id];ns(o,k[0],k[1],k[2]);tone(o,k[3]*1.6,k[3]*.35,k[2]*.7,'triangle',.9);ns(o,6500,3000,.03,'highpass',.4)},
 hit(h){const o=out(0,.3);tone(o,h?1900:1250,h?1500:900,.055,'square',.35);ns(o,5000,3000,.03,'bandpass',.6)},crack(p){const o=out(p,.6);ns(o,7000,1800,.32,'bandpass',1,2);tone(o,2400,500,.2,'sawtooth',.15)},kill(){const o=out(0,.35);tone(o,700,700,.09,'triangle',1);tone(o,1050,1050,.2,'triangle',1,.08)},
 hurt(){const o=out(0,.4);ns(o,900,200,.12);tone(o,160,70,.12,'sine',.9)},step(p,v){ns(out(p,v,4),1100,350,.07,'bandpass',.8,1.2)},click(n=0){const o=out(0,.3);ns(o,3000-n*600,1500,.05,'bandpass',1,3);tone(o,500-n*80,200,.04,'square',.15)},
 slide(p){ns(out(p,.35,6),1600,400,.55,'bandpass',.8,.8)},jump(p){ns(out(p,.2,4),700,300,.1)},land(p,v){const o=out(p,Math.min(.5,v*.04),5);ns(o,600,120,.14);tone(o,110,50,.12,'sine',.8)},boom(p){const o=out(p,1.4,16);ns(o,1800,60,.95);tone(o,90,28,.6,'sine',1)},
 zap(p){const o=out(p,.4);tone(o,300,1500,.25,'sawtooth',.25);ns(o,1200,6000,.25,'bandpass',.5,2)},pulse(p){const o=out(p,.5);tone(o,1400,350,.6,'sine',.7);tone(o,2100,520,.6,'sine',.3,.06)},pad(p){tone(out(p,.6),180,900,.3,'triangle',.9)},heal(){const o=out(0,.25);tone(o,500,900,.3,'sine',.7);tone(o,750,1350,.3,'sine',.5,.1)},
 ult(){const o=out(0,.4);for(const [f,d]of[[330,0],[495,.08],[660,.16]])tone(o,f,f*1.01,.45,'triangle',.6,d)},end(w){const o=out(0,.45);(w?[392,523,659,784]:[392,349,311,262]).forEach((f,i)=>tone(o,f,f,.6,'triangle',.6,i*.16))}};
const SND={...SYN,
 // 銃声は重ねて作る：素材 ＋ 腹に来る低音 ＋ 動く部分の金属音 ＋ あたりへの響き。残りの弾が少ないと、カチッという音がだんだん高くなる
 shot(id,p,left=1){const d=WEAPONS[id],[f,t,v]=d.thump;smp(n2(id),p,p?.75:.55,14,1,1)||SYN.shot(id,p);
  if(p){const D=Math.hypot(p.x-cam.position.x,p.z-cam.position.z);if(D<30)tone(out(p,v*.5,8),f*1.5,f*.4,t*1.2,'sine',1);if(D>22)echo(p,v);return}
  const o=out(0,1);tone(o,f*2.1,f*.42,t*1.25,'sine',v*.62);ns(o,900,120,t*.8,'lowpass',v*.34);ns(o,5200,2600,.018,'highpass',.16);echo(0,v);
  if(d.bolt){ns(o,2600,1700,.03,'bandpass',.22,3,.035);ns(o,3400,2300,.022,'bandpass',.16,4,.062)}
  if(left<.26)tone(o,1500+(1-left/.26)*1500,1200+(1-left/.26)*1200,.035,'square',.05,.012)},
 cyc(p){smp('loaded',p,p?.3:.38,6,1.15)},charge(p){smp('charge',p,p?.5:.42,8)||tone(out(p,.3),300,1400,.45,'sawtooth',.3)},shell(big){smp('case'+(Math.random()*2|0),0,big?.17:.11,9,big?.7:1)},
 whiz(p){smp('whiz',p,.75,3,rnd(.85,1.2))||ns(out(p,.5,3),5000,900,.09,'bandpass',1,2)},wall(p){const o=out(p,.32,5);ns(o,4200,700,.045,'bandpass',.9,.8);ns(o,1500,500,.12,'bandpass',.28,1,.03)},hit(h){smp(h?'head':'hit',0,h?.5:.45)||SYN.hit(h)},crack(p){smp(n2('crack'),p,.8,9)||SYN.crack(p)},kill(){smp('kill',0,.32)||SYN.kill()},hurt(){smp(n2('hurt'),0,.5)||SYN.hurt()},
 step(p,v,hard){smp((hard?'hard':'salt')+(Math.random()*4|0),p,v*(hard?1:1.3),4)||SYN.step(p,v)},click(n=0){smp(['reload','loaded','swap'][n],0,.4)||SYN.click(n)},holster(){smp('holster',0,.45)||SYN.click(2)},
 slide(p){smp('slide',p,.3,6);SYN.slide(p)},jump(p){smp('jump',p,.16,4)||SYN.jump(p)},land(p,v){smp('land',p,Math.min(.6,v*.045),5)||SYN.land(p,v)},swing(){smp('swing',0,.4)||SYN.jump(0)},
 boom(p){smp(n2('boom'),p,1.1,16,1,1)?smp('low',p,.9,16):SYN.boom(p)},zap(p){smp('hook',p,.45)||SYN.zap(p)},dome(p){smp('dome',p,.4)||SYN.zap(p)},pulse(p){smp('pulse',p,.4)||SYN.pulse(p)},pad(p){smp('launch',p,.6)||SYN.pad(p)},
 heal(){smp('heal',0,.55)||SYN.heal()},healTick(k){smp('loaded',0,.1+.12*k,9,.75+k*.9)},healStart(){smp('cell',0,.5)||smp('swap',0,.4,9,.8)},pin(){smp('pin',0,.45)||SYN.click()},magIn(){smp('swap',0,.5,9,.85)||SYN.click(2)},ult(){smp('ult',0,.32)||SYN.ult()},end(w){smp(w?'win':'lose',0,.6)||SYN.end(w)}};

/* ===== 効果 ===== */
const NP=420,pm=new T.InstancedMesh(new T.OctahedronGeometry(.6),new T.MeshBasicMaterial(),NP),ps=[];pm.frustumCulled=false;scene.add(pm);for(let i=0;i<NP;i++){ps.push({l:0,p:V(),v:V()});pm.setColorAt(i,new T.Color(1,1,1))}let pi=0;const _m=new T.Matrix4(),_c=new T.Color();
function burst(p,n,c,sp,size,life,dir,g=12){for(let i=0;i<n;i++){const k=pi++%NP,q=ps[k];q.p.copy(p);q.v.set(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(sp*rnd(.3,1));if(dir)q.v.addScaledVector(dir,sp*rnd(.3,1));q.l=q.L=life*rnd(.5,1);q.s=size*rnd(.5,1.3);q.g=g;pm.setColorAt(k,_c.set(c))}pm.instanceColor.needsUpdate=true}
const NT=70,tr=new T.InstancedMesh(new T.BoxGeometry(.028,.028,1),new T.MeshBasicMaterial({color:new T.Color(2.6,2.6,2.6),fog:false}),NT),ts=[];tr.frustumCulled=false;for(let i=0;i<NT;i++){ts.push({l:0});tr.setColorAt(i,_c.set(0xffffff))}scene.add(tr);let ti=0;const _q=new T.Quaternion(),_z=V(0,0,1),ZERO=new T.Matrix4().makeScale(0,0,0);
let trId=0;function tracer(a,b,c,v=230,w=1){const d=b.clone().sub(a),L=d.length();if(L<1)return null;const k=ti++%NT;Object.assign(ts[k],{a:a.clone(),d:d.divideScalar(L),L,t:0,l:1,v,w,id:++trId});tr.setColorAt(k,_c.set(c));tr.instanceColor.needsUpdate=true;return ts[k]}
const radial=tex(128,(g,n)=>{const G=g.createRadialGradient(64,64,0,64,64,64);G.addColorStop(0,'#fff');G.addColorStop(.25,'rgba(255,220,150,.9)');G.addColorStop(1,'rgba(255,120,40,0)');g.fillStyle=G;g.fillRect(0,0,n,n)},false);
const puffs=[];for(let i=0;i<26;i++){const s=new T.Sprite(new T.SpriteMaterial({map:radial,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));s.visible=false;scene.add(s);puffs.push({s,l:0})}let pu=0;
function puff(p,size,life,c=0xffffff){const q=puffs[pu++%puffs.length];q.s.position.copy(p);q.s.material.color.set(c);q.s.material.rotation=rnd(6);q.S=size;q.l=q.L=life;q.s.visible=true;q.s.scale.setScalar(size)}
// 弾痕：当たった面に貼る小さな穴。古いものから使い回す
const ND=140,dcM=new T.MeshBasicMaterial({map:tex(128,g=>{const st=(n,r0,r1,c,ro)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<=n*2;i++){const a=ro+i/n*Math.PI,r=(i%2?r0:r1)*(1+.16*Math.sin(i*5+ro*9));g.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r)}g.fill()};st(9,30,58,'rgba(255,255,255,.55)',.2);st(8,20,40,'rgba(120,132,178,.75)',.5);g.fillStyle='rgba(44,48,88,.95)';g.beginPath();g.arc(64,64,14,0,7);g.fill();g.fillStyle='rgba(210,220,250,.9)';g.beginPath();g.arc(60,59,4,0,7);g.fill()},false),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),dc=new T.InstancedMesh(new T.PlaneGeometry(1,1),dcM,ND);dc.frustumCulled=false;for(let i=0;i<ND;i++)dc.setMatrixAt(i,ZERO);scene.add(dc);let di=0;
function decal(p,n,s){_q.setFromUnitVectors(_z,n);_m.compose(p.clone().addScaledVector(n,.006),_q,V(s,s,1));dc.setMatrixAt(di++%ND,_m);dc.instanceMatrix.needsUpdate=true}
function decalClear(){for(let i=0;i<ND;i++)dc.setMatrixAt(i,ZERO);dc.instanceMatrix.needsUpdate=true}
// 着弾の土ぼこり（ふつうの重ね方の、灰色の煙）
const dustT=tex(128,g=>{for(const [x,y,r]of[[64,70,30],[40,74,20],[88,74,21],[52,50,21],[78,48,20]]){g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(x,y,r,0,7);g.fill()}g.globalCompositeOperation='source-atop';for(const [x,y,r]of[[64,88,26],[38,88,18],[92,90,18]]){g.fillStyle='rgba(196,206,236,.9)';g.beginPath();g.arc(x,y,r,0,7);g.fill()}},false),dusts=[];for(let i=0;i<48;i++){const s=new T.Sprite(new T.SpriteMaterial({map:dustT,transparent:true,depthWrite:false,color:0xffffff}));s.visible=false;scene.add(s);dusts.push({s,l:0,v:V()})}let dui=0;
function dust(p,n,size,life=.5,c=0xf4f6ff,o=.8){const q=dusts[dui++%dusts.length];q.s.material.color.set(c);q.s.position.copy(p).addScaledVector(n,.05);q.v.copy(n).multiplyScalar(rnd(.7,1.4)).add(V(rnd(-.3,.3),rnd(.1,.5),rnd(-.3,.3)));q.o=o;q.S=size;q.l=q.L=life*rnd(.8,1.2);q.s.material.rotation=rnd(6);q.s.visible=true}
const flashL=new T.PointLight(0xffd9a0,0,10,1.8);scene.add(flashL);
const rings=[];function ring(p,r,life,c,flat=1){const m=new T.Mesh(flat?new T.RingGeometry(.94,1,64):new T.SphereGeometry(1,32,20),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.7,side:T.DoubleSide,depthWrite:false}));m.position.copy(p);if(flat){m.rotation.x=-Math.PI/2;m.position.y+=.15}scene.add(m);rings.push({m,r,l:life,L:life})}
let shake=0;
function fxStep(dt){for(let i=0;i<NP;i++){const q=ps[i];if(q.l<=0){pm.setMatrixAt(i,ZERO);continue}q.l-=dt;q.v.y-=q.g*dt;q.p.addScaledVector(q.v,dt);if(q.p.y<.02){q.p.y=.02;q.v.set(q.v.x*.5,-q.v.y*.3,q.v.z*.5)}const s=q.s*Math.max(0,q.l/q.L);_m.makeScale(s,s,s);_m.setPosition(q.p);pm.setMatrixAt(i,_m)}pm.instanceMatrix.needsUpdate=true;
 for(let i=0;i<NT;i++){const t=ts[i];if(t.l<=0){tr.setMatrixAt(i,ZERO);continue}t.t+=dt*t.v;const len=Math.min(t.v>300?9:5,t.L);if(t.t>t.L+len*.3){t.l=0;continue}_q.setFromUnitVectors(_z,t.d);const m=Math.min(t.t+len/2,t.L-len/2);_m.compose(t.a.clone().addScaledVector(t.d,m),_q,V(t.w,t.w,len));tr.setMatrixAt(i,_m)}tr.instanceMatrix.needsUpdate=true;
 for(const b of booms)if(b.l>0){b.l-=dt;const k=1-Math.max(0,b.l)/b.L;b.s.scale.setScalar(b.S*(.45+.75*Math.sqrt(k)));b.s.material.opacity=Math.min(1,(1-k)*2.2);if(b.l<=0)b.s.visible=false}for(const q of puffs)if(q.l>0){q.l-=dt;if(q.l<=0)q.s.visible=false;else{const k=q.l/q.L;q.s.material.opacity=k;q.s.scale.setScalar(q.S*(1.5-k*.5))}}flashL.intensity*=Math.exp(-dt*28);for(const q of dusts)if(q.l>0){q.l-=dt;if(q.l<=0)q.s.visible=false;else{const k=q.l/q.L;q.s.position.addScaledVector(q.v,dt);q.v.multiplyScalar(Math.exp(-dt*3));q.s.scale.setScalar(q.S*(1.7-k));q.s.material.opacity=Math.min(1,k*1.5)*k**.3*q.o}}
 for(let i=rings.length;i--;){const r=rings[i];r.l-=dt;if(r.l<=0){scene.remove(r.m);r.m.geometry.dispose();r.m.material.dispose();rings.splice(i,1);continue}const k=1-r.l/r.L;r.m.scale.setScalar(Math.max(.01,r.r*(1-(1-k)**2)));r.m.material.opacity=.7*(1-k)}shake=Math.max(0,shake-dt*2.4)}

/* ===== 隊員 ===== */
let actors=[],me=null,G=null,now=0;const nades=[],strikes=[];
const eyeH=a=>a.h-.18,eye=a=>V(a.pos.x,a.pos.y+eyeH(a)+a.eyeOff,a.pos.z),aimDir=(y,p)=>V(-Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));
function mkActor(name,team,cls,w,isMe,look){const a={name,team,cls,look:cls+(look=='2'?'2':''),me:isMe,w:w.map(id=>({id,d:WEAPONS[id],ammo:WEAPONS[id].mag})),cur:0,pos:V(),vel:V(),yaw:0,pitch:0,h:1.8,eyeOff:0,hp:100,sh:50,lv:0,alive:false,rt:0,k:0,d:0,as:0,dmg:0,z:0,hs:0,best:0,shots:0,hitn:0,ulT:0,scanT:0,streak:0,phase:rnd(6),by:new Map(),hurtT:-9,fireT:-9,anim:0};a.m=makeChar(a);if(isMe){a.m.root.visible=false}return a}
const capS=a=>SHL[a.lv][1];
const enemies=a=>actors.filter(b=>b.team!=a.team&&b.alive);
function spawn(a){let B=null,Q=-1e9;const E=enemies(a);for(let i=0;i<14;i++){const n=pick(SP[a.team]);let q=rnd(6);for(const e of E){const d=Math.hypot(e.pos.x-n.x,e.pos.z-n.z);if(d<26)q-=(26-d)*2}for(const f of actors)if(f!=a&&f.alive&&Math.hypot(f.pos.x-n.x,f.pos.z-n.z)<1.4)q-=30;if(q>Q){Q=q;B=n}}
 a.pos.set(B.x,B.y+.02,B.z);a.vel.set(0,0,0);a.yaw=a.team?Math.PI/2:-Math.PI/2;a.pitch=0;Object.assign(a,{hp:100,sh:capS(a),man:null,mj:-9,rs:0,bq:0,cgT:0,cgL:-9,rcP:0,rcY:0,alive:true,ground:true,foot:B.y,gT:-9,jT:-9,jb:-9,wT:-9,lT:-9,landV:0,lastY:B.y,h:1.8,slide:0,crouch:false,hol:false,eyeOff:0,rel:0,cool:0,sw:0,cells:3,nades:2,gr:0,climb:.75,zip:null,hook:null,ads:0,healT:0,prot:now+1.6,by:new Map(),anim:0,recY:0,bloom:0,spT:now});for(const w of a.w)w.ammo=w.d.mag;a.cur=0;setGun(a);a.m.root.rotation.set(0,0,0);a.m.lq=null;
 if(a.me){a.m.root.visible=false;$('dead').hidden=true;V0.k=0;if(me===a){vmGun();V0.dr=.55}}else a.m.root.visible=true;a.ai={T:null,sense:rnd(.2),react:0,track:0,ex:0,ey:0,tx:0,ty:0,et:0,path:null,pi:0,re:0,str:pick([-1,1]),st:0,stuck:0,lp:a.pos.clone(),goal:null,burst:0,pause:0,nt:rnd(5,14)}}
const W_=a=>a.w[a.cur];function setGun(a){a.m.gun.visible=!a.hol;a.m.gun.geometry=GUNS[W_(a).id].geo;a.m.gun.children[0].geometry=GUNS[W_(a).id].geo}

// 移動の数値はApexの実測値（ハンマー単位、1=2.54cm）
const HU=.0254,PH={walk:173.5*HU,sprint:260*HU,bare:299*HU,g:800*HU,slBoost:150*HU,slCap:400*HU,glide:450*HU};
function move(a,wx,wz,o,dt){ // wx,wz=ワールドの希望方向
 const v=a.vel,c=CLASSES[a.cls],hs=()=>Math.hypot(v.x,v.z),boost=(a.cls=='hayate'&&a.ulT>0?1.3:1)*(a.hol&&a.sw<=0?PH.bare/PH.sprint:1);
 if(a.zip){const Z=a.zip;a.vel.copy(Z.d).multiplyScalar(15);Z.t+=15*dt;a.pos.copy(Z.a).addScaledVector(Z.d,Z.t);a.pos.y-=2.1;a.ground=false;if(o.jump||Z.t>=Z.L-.9){a.zip=null;a.vel.multiplyScalar(.75);a.vel.y=4;a.pos.y+=.3;if(!free(a.pos.x,a.pos.y,a.pos.z,a.h))a.pos.y+=.4}return}
 if(a.man){mantle(a,o,dt);return}
 let sp=hs();if(o.jump)a.jb=now;const MS=PH.sprint*boost;
 // スライディング：入った瞬間に+150（上限400）。2秒に1回
 const slideIn=()=>{a.slide=1;if(now>(a.slT||0)&&sp<PH.slCap&&sp>.1){const k=Math.min(PH.slCap,sp+PH.slBoost)/sp;v.x*=k;v.z*=k;sp*=k}a.slT=now+2;SND.slide(a.me?0:a.pos)};
 if(a.landV){a.lT=now;a.lS=sp;if(o.crouch&&!a.slide&&sp>90*HU&&a.landV>200*HU)slideIn();if(a.landV>4){SND.land(a.me?0:a.pos,a.landV);if(a.me)V0.land=Math.min(1,a.landV/14)}a.landV=0}
 if(o.crouch&&!a.crouch&&a.ground&&!a.slide&&sp>200*HU)slideIn();
 if(!o.crouch||sp<125*HU)a.slide=0;
 const wantH=o.crouch?1.15:1.8;if(wantH>a.h?free(a.pos.x,a.pos.y+.02,a.pos.z,1.8):1){const h=clamp(a.h+(wantH>a.h?6:-7)*dt,1.15,1.8);a.h=h}a.crouch=o.crouch;
 const L=Math.hypot(wx,wz)||1;if(L>1){wx/=L;wz/=L}const wl=Math.hypot(wx,wz),X=wl>.05?wx/wl:0,Z=wl>.05?wz/wl:0,into=n=>wx*n[0]+wz*n[1]<-.35;
 const leap=()=>{ // 着地後0.15秒は低く、0.75秒で元の高さに戻る（連続ジャンプの減衰）
  const t=now-(a.lT??-9),h=a.me?lerp(16.3,56,clamp((t-.15)/.6,0,1)):56;a.jb=a.gT=-9;a.jT=now;a.slide=0;a.ground=false;SND.jump(a.me?0:a.pos);return Math.sqrt(2*PH.g*h*HU)};
 if(a.ground){a.gT=now;a.foot=a.pos.y;a.climbing=false;
  if((o.jump||a.me&&now-a.jb<.1||o.climb&&a.wall&&into(a.wall))&&a.h>1.1){ // バニホ：摩擦の前に跳ぶ。着地1秒以内の連続ジャンプは、ダッシュ速度を超えた分から最大100減る
   const t=now-(a.lT??-9);let s=sp;if(a.me&&t<.1)s=Math.max(s,Math.min(a.lS,30));if(a.me&&t<1&&s>MS)s=Math.max(MS,s-100*HU);if(sp>.1){v.x*=s/sp;v.z*=s/sp}v.y=leap()}
  else if(a.slide){const dy=(a.lastY??a.pos.y)-a.pos.y;let s=sp;if(Math.abs(dy)<.6)s=Math.sqrt(Math.max(0,s*s+2*PH.g*dy));const back=X*v.x+Z*v.z<-.3*sp;s=Math.max(0,s*Math.pow(.7,dt)-(back?400:50)*HU*dt);const k=s/(sp||1);v.x=v.x*k+X*50*HU*dt;v.z=v.z*k+Z*50*HU*dt}
  else{const ms=(a.h<1.5?80*HU*boost:(o.sprint?PH.sprint:PH.walk)*boost)*(o.ads?.62:1)*(a.healT>0?.62:1)*wl,dec=1500*HU*dt;
   if(!wl||sp>ms){const s=Math.max(wl?ms:0,sp-dec),k=sp>0?s/sp:0;v.x*=k;v.z*=k}
   if(wl){const lim=Math.max(hs(),ms);let al=v.x*X+v.z*Z,px=v.x-al*X,pz=v.z-al*Z;const p=Math.hypot(px,pz),q=p>0?Math.max(0,p-dec)/p:0;if(al<ms)al=Math.min(ms,al+2500*HU*dt);v.x=al*X+px*q;v.z=al*Z+pz*q;const h=hs();if(h>lim){v.x*=lim/h;v.z*=lim/h}}}}
 else{let hop=false;const n=now-(a.wT??-9)<.17?a.wN:null,rel=(a.pos.y-(a.foot??0))/HU;
  // 壁ジャン：足の高さで強さが決まる。低め（19〜47）が一番高く跳ね、一度跳ぶと着地まで高くは跳べない
  if(n&&a.me&&rel<147&&(o.jump||now-a.jb<.1&&!into(n))){const p=now-a.wI<.35?a.wV:[v.x,v.z],dn=p[0]*n[0]+p[1]*n[1],mini=rel<19,out=(mini?188:258)*HU,up=mini?28:rel<47?lerp(110,38,(rel-19)/28):0;
   v.x=p[0]-dn*n[0]+n[0]*out;v.z=p[1]-dn*n[1]+n[1]*out;if(up)v.y=Math.sqrt(2*PH.g*up*HU);a.foot-=(mini?128:256)*HU;a.wT=a.jb=a.gT=-9;a.jT=now;a.noC=now+.22;hop=true;V0.wall=(n[0]*Math.cos(a.yaw)-n[1]*Math.sin(a.yaw))*.07;SND.jump(0);SND.land(0,7);burst(V(a.pos.x-n[0]*.4,a.pos.y+.5,a.pos.z-n[1]*.4),10,0xa79f90,3,.022,.4)}
  else if(a.me&&o.jump&&now-(a.gT??-9)<.2){const y=v.y;v.y=leap()+Math.min(0,y);hop=true} // 足場を離れて0.2秒はまだ跳べる
  // ラーチ：ジャンプ後0.2秒は最大、0.5秒で0。方向キーを新しく押すたびに勢いを曲げる
  const s0=hs(),since=now-(a.jT??-9);if(o.lurch&&!hop&&wl&&s0>.5&&s0<1200*HU&&since<.5){const m=.7*PH.sprint*(since<.2?1:1-(since-.2)/.3),x=v.x/s0,z=v.z/s0;let lx=lerp(x,X*1.5,.7)-x,lz=lerp(z,Z*1.5,.7)-z;const l=Math.hypot(lx,lz)||1;v.x+=lx/l*m;v.z+=lz/l*m;const s=hs();if(s>s0){v.x*=s0/s;v.z*=s0/s}}
  // Source式の空中加速（air speed 60 / air acceleration 500）。視点を回しながら横キーで加速できる
  const room=60*HU-(v.x*X+v.z*Z);if(wl&&room>0){const q=Math.min(room,500*HU*dt);v.x+=X*q;v.z+=Z*q}
  // 壁登り：つかんだ位置から100、足場から147まで
  a.climbing=false;if(o.climb&&!(a.noC>now)&&a.wall&&into(a.wall)){if(now-(a.cT??-9)>.2)a.gy=a.pos.y;a.cT=now;if(a.pos.y<Math.min(a.gy+100*HU,(a.foot??0)+147*HU)){a.climbing=true;v.y=Math.max(v.y,225*HU);v.x=-a.wall[0]*2.4+wx*.5;v.z=-a.wall[1]*2.4+wz*.5}}}
 if(a.hook){const H=a.hook;H.t+=dt;const d=H.p.clone().sub(eye(a)),D=d.length();if(D<2.2||H.t>1.5||o.jump&&H.t>.15){a.hook=null;v.y=Math.max(v.y,5)}else{d.divideScalar(D);v.addScaledVector(d,62*dt);v.y+=14*dt;const s=v.length();if(s>21)v.multiplyScalar(21/s);a.ground=false}}
 a.lastY=a.pos.y;v.y-=PH.g*dt;if(v.y<-30)v.y=-30;const px=v.x,pz=v.z;moveBody(a,dt);if(a.me&&a.wall&&!a.ground){if(now-(a.wT??-9)>.12){a.wI=now;a.wV=[px,pz]}a.wT=now;a.wN=a.wall}if(a.me&&a.wall&&!a.ground&&!a.hook&&into(a.wall)&&!(a.noC>now)&&(o.climb?v.y<6:v.y<.3))mantleTry(a);a.eyeOff=damp(clamp(a.eyeOff,-1,.6),0,14,dt);
 for(const p of PADS)if(a.ground&&a.pos.y<.4&&Math.hypot(a.pos.x-p.x,a.pos.z-p.z)<1.2){v.y=13.9;a.foot=2.5;v.x=v.x*.3+p.dx*4;v.z=v.z*.3+p.dz*5;a.ground=false;a.jT=now;SND.pad(a.pos);ring(V(p.x,.1,p.z),2.4,.4,0xfff3c9)}
 sp=hs();if(a.ground&&!a.slide&&sp>2.5){a.phase+=sp*dt*1.55;const s=Math.floor(a.phase/Math.PI);if(s!=a.stp){a.stp=s;SND.step(a.me?0:a.pos,a.me?.1:a.team!=me.team?.55:.2,a.pos.y>.05)}}}

// よじ登り：縁に手が届いたら体を引き上げる（プレイヤーだけ）。最後の0.15秒にジャンプし、すぐしゃがむとスーパーグライド
function mantleTry(a){const n=a.wall,p=a.pos,qx=p.x-n[0]*(R+.2),qz=p.z-n[1]*(R+.2);let top=-1;for(const k of boxes)if(qx>k.x0&&qx<k.x1&&qz>k.z0&&qz<k.z1&&k.y1>p.y&&k.y0<p.y+a.h&&k.y1>top)top=k.y1;
 const h=top-p.y;if(top<0||h<STEP||h>1.25||top>(a.foot??0)+147*HU+STEP)return;const x=p.x-n[0]*(R+.35),z=p.z-n[1]*(R+.35);if(Math.abs(x)>BX||Math.abs(z)>BZ||!free(x,top+.02,z,1.2)||!free(p.x,top+.02,p.z,1.2))return;
 a.man={t:0,D:clamp(.24+h*.24,.36,.55),a:p.clone(),b:V(x,top+.02,z),d:[-n[0],-n[1]]};a.mj=-9;a.vel.set(0,0,0);a.slide=0;a.climbing=false;a.ads=0;SND.holster()}
function mantle(a,o,dt){const M=a.man,s=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};M.t+=dt;const k=M.t/M.D,u=s(k/.65),f=s((k-.4)/.6);a.pos.set(lerp(M.a.x,M.b.x,f),lerp(M.a.y,M.b.y,u),lerp(M.a.z,M.b.z,f));a.vel.set(0,0,0);a.ground=false;a.wall=null;a.landV=0;a.lastY=a.pos.y;a.eyeOff=damp(a.eyeOff,0,14,dt);
 const late=M.t>M.D-.15;if(o.jump&&late&&a.mj<0)a.mj=now;const glide=a.mj>0&&o.crP&&now-a.mj<=.06,hop=a.mj>0&&now-a.mj>.06;if(!glide&&!hop&&(k<1||a.mj>0))return;
 a.man=null;a.pos.copy(M.b);a.foot=M.b.y;a.jT=now;a.gT=a.wT=a.jb=-9;a.lT=-9;const fw=[-Math.sin(a.yaw),-Math.cos(a.yaw)],go=fw[0]*M.d[0]+fw[1]*M.d[1]>.3?fw:M.d,sp=glide?PH.glide:o.sprint?PH.sprint:PH.walk;a.vel.set(go[0]*sp,glide?1.9:hop?Math.sqrt(2*PH.g*56*HU):0,go[1]*sp);
 if(glide){a.slide=1;a.crouch=true;a.h=Math.min(a.h,1.3);a.slT=now+2;SND.slide(0);V0.glide=1;banner('','スーパーグライド')}else if(hop)SND.jump(0)}

/* ===== 戦闘 ===== */
function rayActor(o,d,a,max){const top=a.pos.y+a.h+a.eyeOff,hd=a.slide?.1:0;let best=null;const t=raySphere(o,d,V(a.pos.x-Math.sin(a.yaw)*hd,top-.2,a.pos.z-Math.cos(a.yaw)*hd),.205);if(t<max)best={t,head:true};
 const x=o.x-a.pos.x,z=o.z-a.pos.z,A=d.x*d.x+d.z*d.z,b=x*d.x+z*d.z,D=b*b-A*(x*x+z*z-.34*.34);if(D>0&&A>1e-6){const u=(-b-Math.sqrt(D))/A,y=o.y+d.y*u;if(u>0&&u<max&&(!best||u<best.t)&&y>a.pos.y&&y<top-.36)best={t:u,head:false,leg:y<a.pos.y+a.h*.4}}return best}
function shootRay(a,o,d,max=160){const w=rayWorld(o,d,max);let r={t:w.t,n:w.n};for(const s of domes){const t=raySphere(o,d,s.pos,DOME);if(t<r.t)r={t,dome:s,n:o.clone().addScaledVector(d,t).sub(s.pos).normalize()}}for(const e of actors)if(e.alive&&e.team!=a.team){const h=rayActor(o,d,e,r.t);if(h)r={...h,a:e}}r.p=o.clone().addScaledVector(d,r.t);return r}
const muzzle=a=>{if(a.me){const g=GUNS[W_(a).id],p=V(lerp(.16,0,a.ads),-lerp(.13,g.sy,a.ads),g.mz-.25);return p.applyQuaternion(cam.quaternion).add(cam.position)}const g=a.m.gun;g.updateWorldMatrix(true,false);return V(0,0,GUNS[W_(a).id].mz).applyMatrix4(g.matrixWorld)};
// 弾：速さと落ち方がある。撃った瞬間に1コマ分進めるので、近くではすぐ当たる。1発（散弾は粒の全部）を shot でまとめる
const bullets=[],BG=PH.g*.55;
function bulletMove(b,dt,H){b.v.y-=BG*dt;const v=b.v.length(),L=v*dt,d=_bd.copy(b.v).divideScalar(v),r=shootRay(b.a,b.p,d,L),w=b.w;
 if(!b.a.me&&b.a.team!=me.team&&!b.wz&&me.alive){const q=cam.position.clone().sub(b.p),t=q.dot(d);if(t>0&&t<Math.min(L,r.t)){const m=q.addScaledVector(d,-t).length();if(m<1.7&&b.L+t>5){b.wz=1;SND.whiz(b.p.clone().addScaledVector(d,t))}}}
 if(!r.a&&!r.dome&&!r.n){b.p.addScaledVector(d,L);b.L+=L;return b.L<170&&b.p.y>-2}
 const D=b.L+r.t;if(b.tr&&b.tr.id==b.ti)b.tr.L=Math.min(b.tr.L,Math.max(1,D-.6));
 if(r.a){let k=w.dmg*(r.head?w.head:r.leg?.85:1);if(D>w.far[0])k*=lerp(1,w.far[2],clamp((D-w.far[0])/(w.far[1]-w.far[0]),0,1));let M=H.get(b.s);if(!M)H.set(b.s,M=new Map());const h=M.get(r.a)||{n:0,head:false,p:r.p};h.n+=k;h.head=h.head||r.head;M.set(r.a,h);burst(r.p,w.pel?2:5,r.a.sh>0?+('0x'+SHL[r.a.lv][2].slice(1)):0x7a1a12,3.2,.03,.35)}
 else if(r.dome){burst(r.p,3,0xd9c4ff,3,.05,.3,r.n);r.dome.hit=1}
 else if(!G.demo&&!TR){const near=r.p.distanceTo(cam.position);burst(r.p,w.pel?3:7,Math.random()<.5?0x9b9488:0x5f5a52,3.2,.019,.55,r.n,15);if(near<45){if(!w.pel||Math.random()<.5)burst(r.p,2,w.col||0xffc27a,6,.011,.16,r.n);decal(r.p,r.n,(w.pel?.1:.15)*rnd(.85,1.2));if(!w.pel||Math.random()<.3)dust(r.p,r.n,w.pel?.3:.34+w.kick*.05)}if(near<28&&now-wallT>.045){wallT=now;SND.wall(r.p)}}
 return false}
const _bd=V();let wallT=0;
function hitsApply(H){for(const [s,M]of H){const a=s.a;if(!s.hit){s.hit=1;a.hitn++}for(const [e,h]of M)damage(e,Math.round(h.n*(a.me?1:DIFF[S.diff].dmg**(e.team==0||e.me?1:0))),a,s.how,h.head,h.p)}}
function bulletStep(dt){const H=new Map();for(let i=bullets.length;i--;){const b=bullets[i];if(b.nw){b.nw=0;continue}if(!bulletMove(b,dt,H))bullets.splice(i,1)}hitsApply(H)}
function fire(a){const w=W_(a),d=w.d;if(a.man||a.gr||a.hol||a.cool>0||a.rel>0||a.sw>0||!w.ammo)return false;
 if(d.chg){if(!a.cgT||now-a.cgL>.12){a.cgT=now;SND.charge(a.me?0:a.pos)}a.cgL=now;if(now-a.cgT<d.chg)return false;a.cgT=0} // 電磁銃：呼ばれ続けている間だけたまる
 if(now-a.fireT>.3)a.rs=0;w.ammo--;a.cool=60/d.rpm;a.prot=0;a.fireT=now;a.healT=0;
 if(d.burst){a.bq=a.bq>0?a.bq-1:d.burst-1;if(!w.ammo)a.bq=0;if(!a.bq)a.cool=d.gap}
 const o=eye(a),mv=Math.min(1.4,Math.hypot(a.vel.x,a.vel.z)/7),sp=(lerp(d.spread*(1+mv*.6+(a.ground?0:.6)+a.bloom),d.ads*(1+mv*.4+(a.ground?0:.8)),a.me?a.ads:.75))*(d.tight?1-.55*Math.min(1,a.rs/14):1)*Math.PI/180;a.bloom=Math.min(1,a.bloom+.13);
 const m=muzzle(a),H=new Map(),s={a,how:d.name,hit:0},dt=1/60;for(let i=0;i<(d.pel||1);i++){const an=rnd(6.283),q=Math.sqrt(Math.random())*sp,D=aimDir(a.yaw+Math.cos(an)*q/Math.max(.3,Math.cos(a.pitch)),a.pitch+Math.sin(an)*q),far=o.clone().addScaledVector(D,rayWorld(o,D,150).t);
  const tr=tracer(m,far,d.col||(a.me?0xfff0cc:a.team==me.team?0x8fe8ff:0xff7a5a),d.v,d.col?2.6:a.me?1.15:1),b={a,p:o.clone(),v:D.multiplyScalar(d.v),w:d,L:0,s,tr,ti:tr?tr.id:0,nw:1};if(bulletMove(b,dt,H))bullets.push(b)}
 a.shots++;hitsApply(H);
 SND.shot(w.id,a.me?0:a.pos,w.ammo/d.mag);const [x0,y0]=patAt(w.id,a.rs||0),[x1,y1]=patAt(w.id,a.rs=(a.rs||0)+1);
 if(a.me){const j=(1-a.ads*.35)*Math.PI/180,up=(y1-y0)*j*rnd(.94,1.06);a.rcP+=up;a.rcY-=(x1-x0)*j+rnd(-.06,.06)*j;a.recY+=up*.55;V0.kick=1;V0.flash=.05;vmShot(d)}
 else{puff(m,.55*d.fl,.06,d.col||0xffffff);if(m.distanceTo(cam.position)<25){flashL.color.set(d.col||0xffc27a);flashL.position.copy(m);flashL.intensity=3.2*d.fl}}
 return true}
function damage(e,n,a,how,head,p){if(!e.alive||G.over||now<e.prot||n<=0)return;const had=e.sh>0,s=Math.min(e.sh,n);e.sh-=s;const h=Math.min(e.hp,n-s);e.hp-=h;const real=s+h;e.hurtT=now;if(!e.me)e.healT=0;if(a!=e){a.dmg+=real;a.z+=real;while(a.lv<3&&a.dmg>=SHL[a.lv+1][0]){a.lv++;if(a.alive)a.sh=Math.min(capS(a),a.sh+25);if(a.me)evoUp(a)}}e.by.set(a,now);if(e.ai&&!e.me){e.ai.hit=a;e.ai.hitT=now}
 const brk=had&&e.sh<=0;if(brk){SND.crack(a.me||e.me?0:e.pos);burst(p||e.pos,18,+('0x'+SHL[e.lv][2].slice(1)),5.5,.04,.6)}
 if(a.me&&e!=a){num(n,e,head,had,p);hitmark(head,brk,e.hp<=0);SND.hit(head)}if(e.me){SND.hurt();V0.vig=Math.min(1,V0.vig+n/70);shake=Math.min(.8,shake+n/130);if(a!=e)dirMark(a.pos)}
 if(e.hp<=0)kill(e,a,how,head)}
function kill(e,a,how,head){e.alive=false;e.d++;e.rt=e.me?3.6:rnd(3,4.5);e.streak=0;e.hook=e.zip=e.man=null;e.anim=0;e.killer=a;if(a!=e){a.k++;a.smile=now+1.8;a.streak++;a.best=Math.max(a.best,a.streak);if(head)a.hs++;a.z+=180;G.sc[a.team]++;a.mk=now-(a.lk||-9)<4.5?(a.mk||1)+1:1;a.lk=now}for(const [b,t]of e.by)if(b!=a&&b!=e&&now-t<9){b.as++;if(b.me)banner('アシスト','')}
 e.m.root.visible=true;burst(e.pos.clone().add(V(0,1,0)),30,e.team?0xff6a4a:0x4ad0ee,4.5,.045,.9);burst(e.pos.clone().add(V(0,1.1,0)),14,0xffffff,3.5,.035,.8);feed(a,e,how,head);
 if(a.me&&e!=a){SND.kill();banner(['','撃破','ダブルキル','トリプルキル','クアッドキル'][Math.min(a.mk,4)]+(a.mk>4?' ×'+a.mk:''),e.name+(head?'　ヘッドショット':'')+(a.streak>=5?`　${a.streak}連続撃破`:''))}
 if(a!=e){if(e==G.kl&&a.me)banner('キルリーダーを撃破',e.name);leader(a)}
 if(e.me){$('dead').hidden=false;V0.vig=0;$('prompt').hidden=true}
 if(G.sc[a.team]>=G.goal)finish()}
const boomT=tex(256,g=>{const st=(n,r0,r1,c,ro)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<=n*2;i++){const a=ro+i/n*Math.PI,r=(i%2?r0:r1)*(1+.12*Math.sin(i*7));g.lineTo(128+Math.cos(a)*r,128+Math.sin(a)*r)}g.fill()};st(13,84,122,'#ff7a3c',0);st(12,66,100,'#ffb63c',.2);st(11,46,76,'#ffe682',.4);st(10,28,50,'#ffffff',.1)},false);
const booms=[];for(let i=0;i<5;i++){const s=new T.Sprite(new T.SpriteMaterial({map:boomT,transparent:true,depthWrite:false,fog:false}));s.visible=false;scene.add(s);booms.push({s,l:0})}let bmi=0;
function explode(p,r,n,a,how){SND.boom(p);{const b=booms[bmi++%booms.length];b.s.position.copy(p).y+=.5;b.S=r*1.25;b.l=b.L=.26;b.s.material.rotation=rnd(6);b.s.visible=true}ring(p,r*1.05,.45,0xfff0c0);ring(p,r*.8,.6,a.team?0xff7a5a:0x5ad8f0);burst(p,34,0xffc850,11,.07,.8);burst(p,22,0xff7a3c,12,.05,.6);burst(p,16,0xffffff,9,.05,.7);for(let i=0;i<13;i++)dust(p.clone().add(V(rnd(-1.4,1.4),rnd(.1,1.5),rnd(-1.4,1.4))),V(rnd(-.8,.8),rnd(.4,1.3),rnd(-.8,.8)),r*rnd(.28,.5),rnd(.7,1.5),i%3?0xfff2e0:0xe6d6f2,.95);flashL.position.copy(p).y+=1;flashL.intensity=16;const D=p.distanceTo(cam.position);if(D<20)shake=Math.min(1,shake+(1-D/20)*.8);
 for(const e of actors)if(e.alive&&(e.team!=a.team||e==a)){const c=e.pos.clone();c.y+=.9;const d=c.distanceTo(p);if(d<r&&los(p.clone().add(V(0,.15,0)),c)){damage(e,Math.round(n*(1-d/r*.7)*(e==a?.5:1)),a,how,false,c);const k=c.sub(p).normalize();e.vel.addScaledVector(k,7*(1-d/r));e.vel.y+=2.5}}}
// グレネードの形：卵形の胴に溝、上に信管と安全レバー、輪のついたピン。色は鉄と骨色に、チームの色の帯
const nadeGeo=(()=>{const o=newAcc(),pt=(g,c,k,m)=>{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,.4,k*10+.3);vgeo(o,g,c,m)};
 pt(new T.SphereGeometry(.050,28,20).scale(1,1.08,1),'#f6f4fa',1);for(const y of[-.030,.030])pt(new T.TorusGeometry(.0425,.0042,8,32).rotateX(Math.PI/2),'#f0bd48',3,mx(0,y,0));for(let i=0;i<4;i++){const a=i*Math.PI/2;pt(cyl(.0125,.006,20),'#2c3464',1,mx(Math.sin(a)*.049,0,Math.cos(a)*.049,Math.PI/2,0,-a))}
 pt(cyl(.022,.020,20),'#2c3464',1,mx(0,.058,0));pt(cyl(.0245,.006,20),'#f0bd48',3,mx(0,.069,0));pt(cyl(.013,.018,16),'#f6f4fa',1,mx(0,.080,0));pt(rbox(.014,.004,.046,.0015),'#ff8a4a',1,mx(0,.091,.016));pt(rbox(.014,.075,.004,.0015),'#ff8a4a',1,mx(0,.056,.050,.20));pt(new T.TorusGeometry(.015,.0026,8,20),'#f0bd48',3,mx(-.028,.080,0,0,Math.PI/2));return bake(o)})();
const nadeM=gunM,nadeBand=[0,1].map(t=>new T.MeshBasicMaterial({color:t?0xff5a3a:0x3fd6e2,toneMapped:false})),nadeBandG=new T.TorusGeometry(.0505,.0052,8,36).rotateX(Math.PI/2);
const nadeMesh=team=>{const m=new T.Mesh(nadeGeo,nadeM);m.castShadow=true;m.add(new T.Mesh(nadeBandG,nadeBand[team?1:0]));return m};
// 投げ出す速さ（狙った向きに pow、少し上向きを足し、自分の動きも少し乗る）。軌道の予告も同じ式を使う
const nadeVel=(a,dir,pow=17)=>dir.clone().multiplyScalar(pow).add(V(0,2.5,0)).addScaledVector(a.vel,.4),nadeFrom=(a,dir)=>eye(a).addScaledVector(dir,.5);
function throwNade(a,dir,pow=17){if(!a.nades)return;a.nades--;a.thT=now;const m=nadeMesh(a.team);m.scale.setScalar(1.5);scene.add(m);const p=nadeFrom(a,dir);nades.push({m,p,v:nadeVel(a,dir,pow),t:2.1,a});SND.jump(a.me?0:a.pos)}
function dome(a){const f=a.pos.clone();f.y+=.2;const m=new T.Mesh(new T.SphereGeometry(DOME,40,24),new T.MeshBasicMaterial({color:a.team?0xff9a80:0x9be8f2,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));const w=new T.Mesh(new T.IcosahedronGeometry(DOME*1.002,3),new T.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.16}));m.add(w);m.position.copy(f);scene.add(m);domes.push({m,pos:f,t:9,hit:0});SND.dome(a.pos)}
function tactical(a){if(a.qT>now||!a.alive)return false;const c=CLASSES[a.cls];
 if(a.cls=='hayate'){const o=eye(a),d=aimDir(a.yaw,a.pitch),r=rayWorld(o,d,34);if(!r.n){if(a.me)banner('','フックが届かない');return false}a.hook={p:o.addScaledVector(d,r.t),t:0};a.zip=null;SND.zap(a.me?0:a.pos)}
 if(a.cls=='mihari'){SND.pulse(a.me?0:a.pos);ring(a.pos,38,.9,a.team?0xff8a6a:0xd8f27a);for(const e of enemies(a))if(e.pos.distanceTo(a.pos)<38)e.scanT=now+4}
 if(a.cls=='iwato')dome(a);a.qT=now+c.qcd;a.csT=now;a.csK='q';return true}
function ultimate(a){const c=CLASSES[a.cls];if(a.z<c.zneed||a.ulT>0)return;
 if(a.cls=='iwato'){const o=eye(a),d=aimDir(a.yaw,a.pitch),r=rayWorld(o,d,90);const p=o.addScaledVector(d,r.n?r.t:40);p.y=0;strikes.push({p,t:2.2,n:14,a});for(let i=0;i<3;i++)ring(p.clone().add(V(0,.1*i,0)),8,2.2,0xff4b2e);a.ulT=.1}else a.ulT=a.cls=='mihari'?12:9;a.z=0;a.csT=now;a.csK='z';SND.ult();if(a.me)banner(c.ztext.split('　')[0],c.ztext.split('　')[1])}
const floorAt=p=>{const r=rayWorld(V(p.x,24,p.z),V(0,-1,0),40);return 24-r.t};
function worldStep(dt){bulletStep(dt);for(let i=nades.length;i--;){const n=nades[i];n.t-=dt;n.v.y-=17*dt;const L=n.v.length()*dt,d=n.v.clone().normalize(),r=L>1e-5?rayWorld(n.p,d,L+.1):{};if(r.n){n.p.addScaledVector(d,Math.max(0,r.t-.1));n.v.addScaledVector(r.n,-1.5*n.v.dot(r.n)).multiplyScalar(.62)}else n.p.addScaledVector(n.v,dt);if(n.p.y<.1)n.p.y=.1;n.m.position.copy(n.p);n.m.rotation.x+=dt*n.v.length()*1.4;n.m.rotation.z+=dt*3;n.m.children[0].visible=(n.t*(n.t<.7?12:5)|0)%2==0;if(n.t<=0){scene.remove(n.m);nades.splice(i,1);explode(n.p,6.2,120,n.a,'グレネード')}}
 for(let i=domes.length;i--;){const s=domes[i];s.t-=dt;s.hit=Math.max(0,s.hit-dt*5);s.m.material.opacity=.2+s.hit*.25;s.m.rotation.y+=dt*.2;s.m.scale.setScalar(Math.min(1,(9-s.t)*5));if(s.t<=0){scene.remove(s.m);domes.splice(i,1)}}
 for(let i=strikes.length;i--;){const s=strikes[i];s.t-=dt;if(s.t<=0){const a=rnd(6.283),r=Math.sqrt(Math.random())*7.5,p=V(s.p.x+Math.cos(a)*r,0,s.p.z+Math.sin(a)*r);p.y=floorAt(p)+.2;tracer(p.clone().add(V(4,45,3)),p,0xfff0dc);explode(p,4.6,75,s.a,'塩の雨');s.t=.16;if(--s.n<=0)strikes.splice(i,1)}}
 for(const p of PADS)p.r.position.y=.22+Math.sin(now*4)*.06}
function common(a,dt){a.cool-=dt;a.sw-=dt;if(a.bq>0){if(a.rel>0||a.hol||a.sw>0||a.gr||a.man||!W_(a).ammo)a.bq=0;else if(a.cool<=0)fire(a)}a.bloom=Math.max(0,a.bloom-dt*1.6);a.z+=dt*(a.me?9:6);if(a.ulT>0)a.ulT-=dt;const w=W_(a),q=(a.ulT>0&&a.cls!='iwato')?1.6:1;if(a.rel>0){a.rel-=dt*q;if(a.me&&!a.relM&&a.rel<a.relT*.405){a.relM=1;SND.magIn()}if(a.rel<=0){w.ammo=w.d.mag;if(a.me){SND.click(1);V0.rfx=1}}}
 if(a.cls=='mihari'&&a.ulT>0)for(const e of enemies(a))e.scanT=Math.max(e.scanT,now+.3);
 if(a.healT>0){a.healT-=dt;if(a.healT<=0){a.sh=Math.min(capS(a),a.sh+50);a.cells--;if(a.me){SND.heal();V0.hfx=1}}}
 if(now-a.hurtT>6.5){if(a.hp<100)a.hp=Math.min(100,a.hp+22*dt);else if(a.sh<capS(a))a.sh=Math.min(capS(a),a.sh+16*dt)}}
const reload=a=>{const w=W_(a);if(a.gr||a.hol||a.rel>0||w.ammo>=w.d.mag||a.sw>0||a.me&&a.healT>0)return;a.relE=!w.ammo;a.rel=a.relT=w.d.rel*(a.relE?1.18:1);a.relM=0;a.healT=0;a.cgT=0;if(a.me)SND.click()};
// 武器をしまう：しまい終わると移動が速くなる。撃つか武器を選ぶと取り出す
function holster(a){if(a.me&&a.healT>0||a.gr)return;if(a.hol){swap(a,a.cur);return}a.hol=true;a.rel=0;a.sw=.25;setGun(a);if(a.me)SND.holster()}
function swap(a,i){if(a.gr&&a.gr<3){a.gr=0;a.hol=true}if(i==a.cur&&!a.hol||!a.w[i]||a.me&&a.healT>0)return;a.cur=i;a.hol=false;a.rel=0;a.bq=0;a.cgT=0;a.sw=a.swT=W_(a).d.sw||.38;V0.wasHol=a.me&&!a.m.gun.visible;a.healT=0;setGun(a);if(a.me){SND.click(2);if(V0.wasHol)vmGun()}}

/* ===== ボット ===== */
function think(b,dt){const A=b.ai,D=DIFF[b.team==0?'normal':S.diff],w=W_(b),o={},e0=eye(b);
 A.sense-=dt;if(A.sense<=0){A.sense=rnd(.12,.22);let B=null,Q=1e9;for(const e of enemies(b)){const c=V(e.pos.x,e.pos.y+e.h*.68,e.pos.z),d=c.distanceTo(e0);if(d>80)continue;const an=Math.abs(wrap(Math.atan2(-(c.x-e0.x),-(c.z-e0.z))-b.yaw)),aware=an<1.15||d<5||A.T==e||A.hit==e&&now-A.hitT<1.5||now-e.fireT<.6&&d<30||e.scanT>now;if(!aware||!los(e0,c)&&!los(e0,eye(e)))continue;const q=d-(e==A.T?9:0)-(A.hit==e?6:0);if(q<Q){Q=q;B=e}}
  if(B!=A.T){if(B){A.react=D.react*rnd(.7,1.4);A.track=0;if(!G.demo&&b.team==me.team&&now>(G.pgT||6)){G.pgT=now+rnd(9,15);ping(b,'foe',B.pos.clone().add(V(0,1.1,0)));say(b,'敵がいる')}}else if(A.T){A.goal=A.T.pos.clone();A.path=null}A.T=B}}
 let wx=0,wz=0;const E=A.T&&A.T.alive?A.T:null;let look=null;
 // 移動先
 const low=b.hp+b.sh<75&&b.cells>0;if(E&&low&&!A.flee&&Math.random()<dt*2.5){let B=null,Q=1e9;for(let i=0;i<30;i++){const n=pick(goNodes),d=Math.hypot(n.x-b.pos.x,n.z-b.pos.z);if(d>16||d<3||Math.abs(n.y-b.pos.y)>1)continue;if(d<Q&&!los(V(n.x,n.y+1.3,n.z),eye(E))){Q=d;B=n}}if(B){A.flee=now+3.5;A.goal=V(B.x,B.y,B.z);A.path=null}}
 if(A.flee&&now>A.flee)A.flee=0;
 if(low&&!E&&b.healT<=0&&b.sh<capS(b)*.6&&now-b.hurtT>.8)b.healT=2;
 A.re-=dt;if(!A.path&&A.re<=0){A.re=rnd(.4,.8);if(!A.goal||A.goal.distanceTo(b.pos)<2.5){const F=enemies(b);const t=F.length&&Math.random()<.68?pick(F).pos:null;let n=null;for(let i=0;i<20;i++){n=pick(goNodes);if(t?Math.hypot(n.x-t.x,n.z-t.z)<9:Math.abs(n.x)<24&&n.y<4.2)break}A.goal=V(n.x,n.y,n.z)}A.path=path(nodeAt(b.pos),nodeAt(A.goal));A.pi=0;if(!A.path)A.goal=null}
 if(A.path){let n=A.path[A.pi];while(n&&Math.hypot(n.x-b.pos.x,n.z-b.pos.z)<.55&&Math.abs(n.y-b.pos.y)<.8)n=A.path[++A.pi];if(!n){A.path=null;A.goal=null}else{A.lk=(A.lk||0)-dt;if(A.lk<=0){A.lk=.2;for(let k=Math.min(A.path.length-1,A.pi+7);k>A.pi;k--)if(straight(b.pos,A.path[k])){A.pi=k;n=A.path[k];break}}wx=n.x-b.pos.x;wz=n.z-b.pos.z;const L=Math.hypot(wx,wz)||1;wx/=L;wz/=L;if(n.y>b.pos.y+.6){if(b.ground&&L<1.6)o.jump=true;o.climb=true}look=n}}
 o.sprint=!E;if(E&&!A.flee){const dx=E.pos.x-b.pos.x,dz=E.pos.z-b.pos.z,d=Math.hypot(dx,dz)||1,[r0,r1]=w.d.range;A.st-=dt;if(A.st<=0){A.st=rnd(.35,1.1);A.str=Math.random()<.15?0:-A.str||pick([-1,1]);A.cr=Math.random()<.18}const f=d>r1?1:d<r0?-.8:0,sx=-dz/d*A.str,sz=dx/d*A.str;if(!(f>0&&A.path)){wx=dx/d*f+sx;wz=dz/d*f+sz}else{wx=wx*.8+sx*.5;wz=wz*.8+sz*.5}if(A.cr)o.crouch=true;if(Math.random()<dt*.25&&b.ground)o.jump=true;if(b.pos.y>1){const x=b.pos.x+wx*.9,z=b.pos.z+wz*.9;if(floorAt2(x,b.pos.y+.6,z)<b.pos.y-1.2&&!(f>0&&A.path)){wx=wz=0;A.str=-A.str}}}
 else if(!E&&b.ground&&Math.hypot(b.vel.x,b.vel.z)>6.2&&Math.random()<dt*.22)A.sl=now+.7;if(A.sl>now)o.crouch=true;
 // 詰まり検出
 A.stuck+=dt;if(A.stuck>.8){if((wx||wz)&&!E&&b.pos.distanceTo(A.lp)<.5&&b.healT<=0){o.jump=b.ground;A.path=null;A.goal=Math.random()<.6?null:A.goal;A.jig=now+.35;A.jx=rnd(-1,1);A.jz=rnd(-1,1)}A.lp.copy(b.pos);A.stuck=0}if(A.jig>now){wx=A.jx;wz=A.jz}
 // 視点と射撃
 let ty=b.yaw,tp=0,rate=6;A.et-=dt;if(E){A.track+=dt;A.react-=dt;const c=V(E.pos.x,E.pos.y+E.h*(b.w[0].id=='sr'?.75:.7),E.pos.z),d=c.distanceTo(e0);c.addScaledVector(E.vel,d/w.d.v);c.y+=BG*.5*(d/w.d.v)**2;const er=D.err*(1+Math.hypot(E.vel.x,E.vel.z)/9+(E.ground?0:.4))*Math.max(.4,1.5-A.track*.8)*Math.PI/180*(d<6?1.6:1);if(A.et<=0){A.et=rnd(.18,.4);A.tx=rnd(-er,er);A.ty=rnd(-er,er)*.55}A.ex=damp(A.ex,A.tx,7,dt);A.ey=damp(A.ey,A.ty,7,dt);
  ty=Math.atan2(-(c.x-e0.x),-(c.z-e0.z));tp=Math.asin(clamp((c.y-e0.y)/d,-1,1));rate=D.turn;const off=Math.abs(wrap(ty-b.yaw));ty+=A.ex;tp+=A.ey;
  A.pause-=dt;if(A.react<=0&&off<Math.max(.05,.5/d)+er&&A.pause<=0&&b.healT<=0&&los(e0,c)){if(fire(b)){A.burst++;if(!w.d.auto)A.pause=rnd(.03,.2)*(D.react/.3);else if(A.burst>(d>25?5:12)){A.burst=0;A.pause=rnd(.15,.45)}}}
  A.nt-=dt;if(A.nt<=0&&d>9&&d<24&&b.nades){A.nt=rnd(10,20);const q=c.clone().sub(e0).normalize();q.y+=d*.011;throwNade(b,q.normalize(),Math.min(17,8+d*.45))}
  if(b.cls=='iwato'&&b.hp+b.sh<capS(b)+25&&!(b.qT>now)&&Math.random()<dt*1.5)tactical(b);if(b.cls=='hayate'&&b.z>CLASSES.hayate.zneed)ultimate(b);if(b.cls=='iwato'&&b.z>CLASSES.iwato.zneed&&d>14&&Math.random()<dt)ultimate(b)}
 else{if(A.hit&&now-A.hitT<1.2&&A.hit.alive)look=A.hit.pos;if(look)ty=Math.atan2(-(look.x-b.pos.x),-(look.z-b.pos.z));if(b.cls=='mihari'&&!(b.qT>now)&&Math.random()<dt*.1)tactical(b);if(w.ammo<w.d.mag*.6&&now-b.fireT>1.5)reload(b)}
 b.yaw=wrap(b.yaw+wrap(ty-b.yaw)*(1-Math.exp(-rate*dt)));b.pitch=damp(b.pitch,tp,rate,dt);if(!w.ammo)reload(b);
 move(b,wx,wz,o,dt)}
function floorAt2(x,y,z){const r=rayWorld(V(x,y,z),V(0,-1,0),30);return y-r.t}
