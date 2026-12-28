
/* ===== 一人称の銃 ===== */
const V0={kick:0,flash:0,land:0,vig:0,bob:0,sx:0,sy:0,k:0};const vm=new T.Group();vmScene.add(vm);const vmG=new T.Mesh(GUNS.ar.geo,gunM);vm.add(vmG);
const vmF=new T.Sprite(new T.SpriteMaterial({map:radial,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));vm.add(vmF);vmF.visible=false;const dot=new T.Mesh(new T.CircleGeometry(.0022,16),new T.MeshBasicMaterial({color:0xff3a1f,toneMapped:false}));vm.add(dot);let vmA=null;
// 一人称の腕。色は三人称の体に合わせる：[腕, 袖口, 手]。ハヤテとミハリは素肌の腕、イワトは長袖に手袋
const VARM={hayate:['#ba9c79','#ba9c79','#2b2926'],mihari:['#cead86','#cead86','#cead86'],iwato:['#4f535a','#3a3d44','#312e2b']};
function vmArms(cls){if(vmA)vm.remove(vmA);const o=newAcc(),ac=CLASSES[cls].col,[ca,cc,ch]=VARM[cls],cap=(r,l)=>new T.CapsuleGeometry(r,l,4,12);
 // [手の位置, ひじの位置]：右手は銃把、左手は被筒
 for(const [hx,hy,hz,ex,ey,ez]of[[.0,-.1,.05,.15,-.32,.42],[-.01,-.05,-.27,-.26,-.34,.2]]){const h=V(hx,hy,hz),e=V(ex,ey,ez),d=e.clone().sub(h),L=d.length(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()),at=(g,c,k)=>vgeo(o,g,c,new T.Matrix4().compose(h.clone().lerp(e,k),q,V(1,1,1)));
  at(cap(.042,L*.74),ca,.62);at(cyl(.046,.11,14,.043),cc,.3);at(cyl(.048,.02,14),'#25222a',.2);at(cyl(.049,.006,14),ac,.2);at(cyl(.043,.05,14,.038),ch,.12);
  vgeo(o,rbox(.074,.05,.09,.02),ch,mx(h.x,h.y+(hx<0?.0:.01),h.z+(hx<0?0:.01),hx<0?0:.35,0,hx<0?.2:0));vgeo(o,rbox(.03,.03,.06,.012),ch,mx(h.x+(hx<0?.04:-.042),h.y+.015,h.z-.01));
  for(let i=0;i<4;i++)vgeo(o,new T.CapsuleGeometry(.0115,.036,3,6),ch,mx(h.x+(hx<0?.03:-.032),h.y+(hx<0?.022:0)+(hx<0?0:i*-.02+.032),h.z-.02+(hx<0?i*.024-.03:0),0,0,hx<0?.3:0))}vmA=new T.Mesh(bake(o),charM);vm.add(vmA)}
function vmGun(){const g=GUNS[W_(me).id];vmG.geometry=g.geo;vmF.position.set(0,.01,g.mz-.05);dot.position.set(0,g.sy,-.1);dot.visible=W_(me).id!='sr'}
const hookL=new T.Mesh(cyl(.02,1,6),new T.MeshBasicMaterial({color:0xf2b632}));hookL.visible=false;scene.add(hookL);

/* ===== 入力 ===== */
const K={},J={},dn=new Set(),tg={c:false,a:false};let locked=false,freeLook=false,ever=false,paused=true,fireD=false,fireP=false,adsD=false;
const view=$('view'),playing=()=>!!G&&!G.demo&&!G.over&&!paused;
const acts=c=>ACT.filter(a=>S.b[a[0]].includes(c)).map(a=>a[0]);
const press=c=>{const l=acts(c);if(!dn.has(c)){dn.add(c);for(const a of l)K[a]=J[a]=true}return l.length},release=c=>{dn.delete(c);for(const a of acts(c))K[a]=S.b[a].some(x=>dn.has(x))},tap=c=>{for(const a of acts(c))J[a]=true};
function letGo(){dn.clear();for(const k in K)K[k]=false;for(const k in J)J[k]=false;tg.c=tg.a=fireD=fireP=adsD=false}
// キー割り当ての受付（ほかの処理より先に受け取る）
let cap=null,swallow=false;const eat=e=>{e.preventDefault();e.stopImmediatePropagation()};
addEventListener('keydown',e=>{if(!cap)return;eat(e);if(e.code=='Escape')endCap();else if(e.code=='Backspace'||e.code=='Delete')setBind('');else if(e.code)setBind(e.code)},true);
addEventListener('mousedown',e=>{if(!cap)return;eat(e);swallow=true;setBind('Mouse'+e.button)},true);
addEventListener('mouseup',e=>{if(swallow){eat(e);setTimeout(()=>swallow=false,60)}},true);
for(const t of['click','auxclick','contextmenu'])addEventListener(t,e=>{if(swallow)eat(e)},true);
addEventListener('wheel',e=>{if(!cap)return;eat(e);if(e.deltaY)setBind(e.deltaY<0?'WheelUp':'WheelDown')},{capture:true,passive:false});
document.addEventListener('keydown',e=>{if(e.code=='Escape'&&!e.repeat&&inMatch()&&paused){e.preventDefault();if(meas){endMeas(false)}else if(wait){wait=false;paused=false;pause()}else if(performance.now()-pauseT>250)escArm=true;return}if(!playing())return;if(e.code=='Escape'){pause();return}const hit=e.repeat?acts(e.code).length:press(e.code);if(hit||e.ctrlKey||e.altKey||e.code=='Tab'||e.code=='Space')e.preventDefault()});
let escArm=false;document.addEventListener('keyup',e=>{if(e.code=='Escape'&&escArm){escArm=false;setTimeout(escBack,40)} // Escを離す瞬間にもカーソル固定が外れるため、離してから戻る
 if(playing()&&e.code.startsWith('Alt'))e.preventDefault();release(e.code)});addEventListener('blur',()=>{if(cap)endCap();letGo();if(playing()&&performance.now()-fsT>900)pause()});
document.addEventListener('mousedown',e=>{if(!playing())return;if(e.button)e.preventDefault();press('Mouse'+e.button);if(!document.pointerLockElement&&!freeLook)lock()});
document.addEventListener('mouseup',e=>{if(playing()&&e.button>2)e.preventDefault();release('Mouse'+e.button)});document.addEventListener('contextmenu',e=>{if(playing())e.preventDefault()});
document.addEventListener('wheel',e=>{if(!playing())return;e.preventDefault();if(e.deltaY)tap(e.deltaY<0?'WheelUp':'WheelDown')},{passive:false});
// Ctrl+Wなどでタブが閉じないように：全画面＋キーボードロック。使えない環境では閉じる前に確認を出す
let kb='',fsT=-1e9;const inMatch=()=>!!G&&!G.demo&&!G.over;
addEventListener('beforeunload',e=>{if(inMatch()){e.preventDefault();e.returnValue='1'}});
const framed=(()=>{try{return window.top!==window.self}catch(e){return true}})();
async function goFS(){if(!S.fs)return;if(framed||!navigator.keyboard?.lock){kb='ng';if(playing()&&['ControlLeft','ControlRight'].some(c=>acts(c).length))banner('この画面ではCtrl+Wを止められません','ファイル版か、別のしゃがみキーを使ってください');return}fsT=performance.now();try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'});await navigator.keyboard.lock();kb='ok'}catch(e){kb='ng'}fsT=performance.now();}
const leaveFS=()=>{try{navigator.keyboard?.unlock?.()}catch(e){}if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){kb='';if(playing())pause()}});
const kbText=()=>kb=='ok'?'いま有効です。Ctrl+Wでタブは閉じず、Escはメニューの開閉だけに使います。':framed?'Claudeの中の表示ではブラウザがCtrl+Wを譲りません。ファイル版をChromeかEdgeで開くと無効にできます。':!navigator.keyboard?.lock?'このブラウザはCtrl+Wの無効化に対応していません。ChromeかEdgeで開いてください。':'出撃すると全画面になり、Ctrl+Wでタブが閉じなくなります。Escはメニューの開閉だけに使います。';
// 感度：Apexと同じく 1カウント＝0.022度×感度。覗き込み中は画面中央基準の倍率×ADS倍率
const YAW=.022,turnCm=(s=S.asens)=>180/(YAW*s*S.dpi)*2.54,sensOf=cm=>180*2.54/(YAW*cm*S.dpi);
let edge=0,meas=null;document.addEventListener('mousemove',e=>{if(meas){if(document.pointerLockElement&&meas.on&&performance.now()-meas.t>150)meas.x+=e.movementX;return}if(!playing()||!me||!(document.pointerLockElement||freeLook))return;const x=clamp(e.movementX,-4000,4000),y=clamp(e.movementY,-4000,4000),z=me.ads*me.ads*(3-2*me.ads),k=YAW*Math.PI/180*S.asens*lerp(1,W_(me).d.fov*S.adsMul,z);if(me.alive){me.yaw=wrap(me.yaw-x*k);me.pitch=clamp(me.pitch-y*k*(S.inv?-1:1),-1.52,1.52);V0.sx=clamp(V0.sx+x,-300,300);V0.sy=clamp(V0.sy+y,-300,300)}if(freeLook){const u=e.clientX/innerWidth;edge=u<.06?1:u>.94?-1:0}});
let rawNG=false;
async function grab(){if(S.raw&&!rawNG){try{await view.requestPointerLock({unadjustedMovement:true});return}catch(e){if(e.name!='NotSupportedError')throw e;rawNG=true}}await view.requestPointerLock()}
function lock(){grab().catch(e=>{window.__le=String(e);if(!playing())return;if(!ever){freeLook=true;banner('','この画面ではカーソルを固定できません。画面の端で回り続けます')}else pause()})}
document.addEventListener('pointerlockchange',()=>{const l=!!document.pointerLockElement;if(meas){if(l){meas.on=true;meas.t=performance.now()}else if(meas.on)endMeas(false);return}if(l){ever=true;freeLook=false}else if(locked&&playing()){if(performance.now()-fsT<900)setTimeout(()=>{if(playing()&&!document.pointerLockElement)lock()},350);else pause()}locked=l});
// 視野角もApexと同じ4:3基準の数値
const baseFov=()=>2*Math.atan(Math.tan(S.afov*Math.PI/360)*.75)*180/Math.PI;

function playerStep(dt){const a=me;common(a,dt);if(freeLook&&edge)a.yaw+=edge*2.2*dt;const d=W_(a).d,f=(K.fwd||J.fwd?1:0)-(K.back||J.back?1:0),r=(K.right||J.right?1:0)-(K.left||J.left?1:0),s=Math.sin(a.yaw),c=Math.cos(a.yaw);
 if(J.crouchT)tg.c=!tg.c;if(J.jump||J.sprint)tg.c=false;if(J.adsT)tg.a=!tg.a;fireD=!!K.fire;if(J.fire)fireP=true;adsD=!!K.ads||tg.a;const ads=adsD&&!a.zip&&!a.hol&&!(a.rel>0);const sprint=K.sprint&&f>0&&!ads&&!fireD&&now-a.fireT>.2;a.ads=clamp(a.ads+(ads?1:-1)*dt/(d.scope?.3:.19),0,1);a.spr=damp(a.spr||0,sprint&&a.ground&&!a.slide?1:0,10,dt);
 if(J.w1)swap(a,0);if(J.w2)swap(a,1);if(J.next)swap(a,a.hol?a.cur:1-a.cur);if(J.holster)holster(a);if(J.reload)reload(a);if(J.q)tactical(a);if(J.z)ultimate(a);if(J.nade)throwNade(a,aimDir(a.yaw,a.pitch));
 if(J.heal&&a.cells&&a.sh<100&&a.healT<=0){a.healT=1.8;a.rel=0;SND.holster()}
 if(J.melee&&!(a.mel>now)){a.mel=now+.7;V0.mel=1;SND.swing();let B=null,Q=2.6;for(const e of enemies(a)){const q=e.pos.clone().add(V(0,1,0)).sub(eye(a)),L=q.length();if(L<Q&&q.normalize().dot(aimDir(a.yaw,a.pitch))>.6){B=e;Q=L}}if(B){damage(B,45,a,'格闘',false,B.pos.clone().add(V(0,1.2,0)));B.vel.addScaledVector(aimDir(a.yaw,0),5)}}
 let zip=null;if(!a.zip)for(const Z of ZIPS){const d=Z[1].clone().sub(Z[0]),L=d.length();d.divideScalar(L);const e=eye(a),t=clamp(e.clone().sub(Z[0]).dot(d),0,L),p=Z[0].clone().addScaledVector(d,t);if(p.distanceTo(e)<2.3)zip={a:Z[0],b:Z[1],d,L,t}}
 $('prompt').hidden=!zip;if(zip)$('prompt').textContent=keyOf('use')+'　ジップラインに乗る';if(zip&&J.use){const fw=aimDir(a.yaw,0).dot(zip.d)>=0;a.zip=fw?{a:zip.a,d:zip.d,L:zip.L,t:Math.max(.5,zip.t)}:{a:zip.b,d:zip.d.clone().negate(),L:zip.L,t:Math.max(.5,zip.L-zip.t)};a.hook=null;SND.zap(0)}
 move(a,-s*f+c*r,-c*f-s*r,{jump:J.jump,lurch:J.fwd||J.back||J.left||J.right,climb:K.jump&&f>0,crouch:!!K.crouch||tg.c,sprint,ads:a.ads>.5},dt);
 if(a.hol){if(fireP&&!(a.mel>now)){swap(a,a.cur);fireP=!d.auto}}else if((d.auto?fireD:fireP)&&!(a.mel>now)){if(!W_(a).ammo&&a.rel<=0&&a.cool<=0)reload(a);else fire(a)}if(!d.auto&&a.cool<.12&&a.cool>0&&fireP||a.sw>0&&!a.hol&&fireP);else fireP=false;
 if(a.recY>0&&now-a.fireT>.09){const q=Math.min(a.recY,dt*a.recY*9+dt*.01);a.recY-=q;a.pitch-=q}}
function viewStep(dt){const a=me,d=W_(a).d,z=a.ads*a.ads*(3-2*a.ads);
 if(a.alive){const sp=Math.hypot(a.vel.x,a.vel.z);V0.bob+=dt*sp*1.55*(a.ground&&!a.slide?1:0);V0.land=damp(V0.land,0,9,dt);V0.roll=damp(V0.roll||0,a.slide?.045:a.climbing?-.02:0,9,dt);V0.wall=damp(V0.wall||0,0,7,dt);cam.position.copy(eye(a));cam.position.y-=V0.land*.18;cam.rotation.set(a.pitch+rnd(-1,1)*shake*.012,a.yaw+rnd(-1,1)*shake*.012,V0.roll+V0.wall);
  const fast=clamp((sp-7)/8,0,1),tf=2*Math.atan(Math.tan(baseFov()*Math.PI/360)*lerp(1+fast*.09,d.fov,z))*180/Math.PI;cam.fov=damp(cam.fov,tf,18,dt);
  V0.sx=damp(V0.sx,0,12,dt);V0.sy=damp(V0.sy,0,12,dt);V0.kick=damp(V0.kick,0,15,dt);V0.mel=damp(V0.mel||0,0,9,dt);V0.flash-=dt;
  const g=GUNS[W_(a).id],b=(1-z*.92)*clamp(sp/7,0,1),rl=a.rel>0?Math.sin(clamp(1-a.rel/d.rel,0,1)*Math.PI):0,sw=Math.max(0,a.sw)/.38,hl=a.healT>0?1:0;V0.hl=damp(V0.hl||0,hl,10,dt);V0.hol=damp(V0.hol||0,a.hol?1:0,14,dt);
  vm.position.set(lerp(.165,0,z)+Math.sin(V0.bob)*.014*b-V0.sx*.00012,lerp(-.175,-g.sy,z)-Math.abs(Math.cos(V0.bob))*.016*b+V0.sy*.0001-sw*.3-rl*.07-V0.hl*.3-V0.hol*.6-V0.land*.05,lerp(-.47,-.44,z)+V0.kick*(.035+d.kick*.012)*(1-z*.5)-V0.mel*.35);
  vm.rotation.set(V0.kick*.03*(1+d.kick*.5)*(1-z*.8)-rl*.35-a.spr*.25,lerp(.03,0,z)+a.spr*.65-V0.sx*.0004+V0.mel*.6,rl*.55-a.spr*.1+(a.slide?-.18*(1-z):0));vmF.visible=V0.flash>0;if(vmF.visible){vmF.scale.setScalar(rnd(.16,.28)*(d.pel?1.5:1));vmF.material.rotation=rnd(6);flashL.position.copy(muzzle(a));flashL.intensity=14}
  dot.visible=!d.scope&&z>.3;$('scope').hidden=!(d.scope&&a.ads>.92);vm.visible=$('scope').hidden&&V0.hol<.97}
 else{tg.c=tg.a=false;V0.k=Math.min(1,V0.k+dt*.7);const k=a.killer&&a.killer!=a?a.killer.pos:a.pos.clone().add(V(0,0,-1)),d=k.clone().sub(a.pos);d.y=0;d.normalize();const p=a.pos.clone().add(V(0,1.2,0)),q=p.clone().addScaledVector(d,-3.4*V0.k-.6).add(V(0,1.1*V0.k,0)),dr=q.clone().sub(p),L=dr.length(),r=rayWorld(p,dr.normalize(),L+.3);cam.position.copy(p).addScaledVector(dr,Math.max(.2,Math.min(L,r.t-.3)));cam.lookAt(k.x,k.y+1.2,k.z);cam.fov=damp(cam.fov,baseFov(),8,dt);vm.visible=false;$('scope').hidden=true}
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 hookL.visible=!!(a.hook&&a.alive);if(hookL.visible){const s=V(-.22,-.25,-.4).applyQuaternion(cam.quaternion).add(cam.position),q=a.hook.p.clone().sub(s),L=q.length();hookL.position.copy(s).addScaledVector(q,.5);hookL.scale.set(1,L,1);hookL.quaternion.setFromUnitVectors(V(0,1,0),q.divideScalar(L))}}

/* ===== 画面表示 ===== */
const nums=[];function num(n,e,head,sh,p){const el=document.createElement('div');el.className='dn';el.textContent=n;el.style.color=head?'#ffd34d':sh?'#8df1ff':'#ff8f78';if(head)el.style.fontSize='31px';$('nums').append(el);nums.push({el,p:(p||e.pos).clone().add(V(0,.25,0)),t:0,x:rnd(-14,26)});if(nums.length>22){nums.shift().el.remove()}}
let hitT=0;function hitmark(h,brk,k){$('hit').style.setProperty('--h',k?'#ff4b2e':h?'#ffd34d':brk?'#8df1ff':'#fff');hitT=k?.4:.18}
let banT=0;function banner(t,s){$('banner').textContent=t;if(s){const m=document.createElement('small');m.textContent=s;$('banner').append(m)}$('banner').style.opacity=1;banT=2}
const dirs=[];function dirMark(p){let d=dirs.find(q=>q.p.distanceTo(p)<3);if(!d){const el=document.createElement('div');el.className='dir';$('dirs').append(el);d={el};dirs.push(d)}d.p=p.clone();d.t=1.3}
function feed(a,e,how,head){const d=document.createElement('div');if(a.me||e.me)d.className='me';d.innerHTML=`${a==e?'':`<span class="${a.team?'cf':'ca'}">${esc(a.name)}</span>`}<i>${esc(how)}${head?' 頭':''}</i><span class="${e.team?'cf':'ca'}">${esc(e.name)}</span>`;$('feed').prepend(d);while($('feed').children.length>6)$('feed').lastChild.remove();setTimeout(()=>d.remove(),6000)}
const table=()=>[0,1].map(t=>`<table class="${t?'f':'a'}"><thead><tr><th>${t?'敵チーム':'味方チーム'} ${G.sc[t]}</th><th>撃破</th><th>死亡</th><th>補助</th><th>ダメージ</th></tr></thead><tbody>${actors.filter(a=>a.team==t).sort((a,b)=>b.k-a.k||b.dmg-a.dmg).map(a=>`<tr class="${a.me?'me':''}"><td>${esc(a.name)}</td><td class="n">${a.k}</td><td class="n">${a.d}</td><td class="n">${a.as}</td><td class="n">${Math.round(a.dmg)}</td></tr>`).join('')}</tbody></table>`).join('');
const mapC=document.createElement('canvas');mapC.width=(BX+4)*16;mapC.height=(BZ+4)*16;{const g=mapC.getContext('2d');g.scale(8,8);g.translate(BX+4,BZ+4);g.fillStyle='#8e6472';g.fillRect(-48,-33,96,66);for(const b of boxes.slice().sort((a,b)=>a.y1-b.y1)){if(b.y1<.9)continue;g.fillStyle=b.y1>6?'#f6dcd2':b.y1>3.8&&b.y1<4.2?'#b88c93':b.y1>2.4?'#e6bfb6':'#c9a0a0';g.globalAlpha=b.y1>7.3?.75:1;g.fillRect(b.x0,b.z0,b.x1-b.x0,b.z1-b.z0)}}
function drawMap(){const g=$('map').getContext('2d'),s=5.2;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,352,352);g.save();g.beginPath();g.arc(176,176,174,0,7);g.clip();g.translate(176,176);g.rotate(me.yaw);g.scale(s,s);g.translate(-me.pos.x,-me.pos.z);g.globalAlpha=.85;g.drawImage(mapC,-BX-4,-BZ-4,(BX+4)*2,(BZ+4)*2);g.globalAlpha=1;for(const a of actors){if(!a.alive||a.me)continue;if(a.team&&!(now-a.fireT<2.2||a.scanT>now))continue;g.save();g.translate(a.pos.x,a.pos.z);g.rotate(-a.yaw);g.fillStyle=a.team?'#ff3a1c':'#22e0ee';g.strokeStyle='#2a1826';g.lineWidth=.3;g.beginPath();g.moveTo(0,-2);g.lineTo(1.35,1.4);g.lineTo(-1.35,1.4);g.closePath();g.fill();g.stroke();g.restore()}g.restore();g.fillStyle='#fff';g.strokeStyle='#2a1826';g.lineWidth=2;g.beginPath();g.moveTo(176,162);g.lineTo(186,187);g.lineTo(176,182);g.lineTo(166,187);g.closePath();g.fill();g.stroke()}
const txt=(i,t)=>{const e=$(i);if(e._t!==t){e._t=t;e.textContent=t}};const shc=$('shb').children;const _p=V();
function hud(dt){const a=me,w=W_(a),d=w.d,W=innerWidth,H=innerHeight;txt('sa',''+G.sc[0]);txt('sf',''+G.sc[1]);const t=Math.max(0,Math.ceil(G.t));txt('time',(t/60|0)+':'+String(t%60).padStart(2,'0'));
 for(let i=0;i<4;i++)shc[i].style.cssText=`--c:#63e4f0;--v:${clamp(a.sh/25-i,0,1)}`;$('hpb').firstChild.style.cssText=`--c:${a.hp<35?'#ff4b2e':'#fff'};--v:${clamp(a.hp/100,0,1)}`;txt('cells',a.healT>0?'シールド回復中':`回復セル（${keyOf('heal')}）　残り${a.cells}`);
 const am=$('ammo'),s=a.hol?'収納':a.rel>0?'装填':''+w.ammo;if(am._t!==s){am._t=s;am.innerHTML=a.hol?`<small>収納中（${esc(keyOf('holster'))}で取り出す）</small>`:a.rel>0?'<small>リロード中</small>':`${w.ammo}<small> / ${d.mag}</small>`;am.style.color=w.ammo<=d.mag*.25&&!a.hol&&!(a.rel>0)?'#ffb09e':''}txt('gname',d.name);const o=a.w[1-a.cur];txt('gother',`${2-a.cur}　${o.d.name}　${o.ammo}`);
 const c=CLASSES[a.cls],q=Math.max(0,(a.qT||0)-now);const ab=(id,ok,v,t)=>{const e=$(id);e.classList.toggle('ok',ok);e.style.setProperty('--v',v);const sp=e.lastElementChild;if(sp.textContent!=t)sp.textContent=t};ab('aq',!q,1-q/c.qcd,q?c.q+' '+Math.ceil(q):c.q);const z=clamp(a.z/c.zneed,0,1);ab('az',z>=1&&a.ulT<=0,z,a.ulT>.2?`残り ${Math.ceil(a.ulT)}`:z>=1?c.z:`${c.z} ${z*100|0}%`);ab('ag',a.nades>0,0,'投擲 '+(a.nades||0));
 const sp=lerp(d.spread*(1+Math.hypot(a.vel.x,a.vel.z)/7*.6+(a.ground?0:.6)+a.bloom),d.ads,a.ads)*Math.PI/180,g=Math.max(4,Math.tan(sp)/Math.tan(cam.fov*Math.PI/360)*H/2),X=$('x').children,f=(e,x,y,w,h)=>e.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;f(X[0],-1,-g-9,2,9);f(X[1],-1,g,2,9);f(X[2],-g-9,-1,9,2);f(X[3],g,-1,9,2);f(X[4],-1,-1,2,2);for(let i=0;i<4;i++)X[i].style.opacity=a.hol?0:1;$('x').style.opacity=a.alive?1-a.ads*1.6:0;
 hitT-=dt;$('hit').style.opacity=hitT>0?1:0;banT-=dt;if(banT<=0)$('banner').style.opacity=0;V0.vig=damp(V0.vig,a.alive&&a.hp<35?.35:0,2.6,dt);$('vig').style.opacity=V0.vig;
 for(let i=nums.length;i--;){const n=nums[i];n.t+=dt;if(n.t>.85){n.el.remove();nums.splice(i,1);continue}_p.copy(n.p).project(cam);n.el.style.transform=`translate(${(_p.x+1)*W/2+n.x}px,${(1-_p.y)*H/2-n.t*46}px)`;n.el.style.opacity=_p.z<1?1-Math.max(0,n.t-.5)*2.8:0}
 for(let i=dirs.length;i--;){const m=dirs[i];m.t-=dt;if(m.t<=0){m.el.remove();dirs.splice(i,1);continue}m.el.style.transform=`rotate(${wrap(a.yaw-Math.atan2(-(m.p.x-a.pos.x),-(m.p.z-a.pos.z)))}rad)`;m.el.style.opacity=Math.min(1,m.t*1.5)}
 if(!a.alive){const k=a.killer,s=Math.ceil(a.rt)+'';if($('dead')._s!=s+k.name){$('dead')._s=s+k.name;$('dead').innerHTML=(k==a?'自滅':esc(k.name)+' に倒された')+`<small>${s}秒後に復帰</small>`}}
 const B=$('board'),show=!!K.score;if(show&&(B.hidden||Math.random()<.05))B.innerHTML='<div class="tb">'+table()+'</div>';B.hidden=!show;drawMap()}

/* ===== 試合 ===== */
function clearMatch(){for(const a of actors)scene.remove(a.m.root);actors=[];for(const n of nades.splice(0))scene.remove(n.m);for(const s of domes.splice(0))scene.remove(s.m);strikes.length=0;$('feed').textContent='';for(const n of nums.splice(0))n.el.remove();for(const d of dirs.splice(0))d.el.remove();me=null}
function setup(demo){clearMatch();now=0;const n=demo?6:+S.size;G={sc:[0,0],goal:demo?1e9:{3:20,4:30,6:50}[n]||30,t:demo?1e9:n<4?300:n<6?420:540,over:false,demo};const cs=Object.keys(CLASSES),ws=['ar','ar','smg','smg','sg','dmr','sr'],nm=NAMES.slice().sort(()=>Math.random()-.5);
 me=mkActor('あなた',0,S.cls,[S.w1,S.w2],true);if(!demo)actors.push(me);for(let t=0;t<2;t++)for(let i=t||demo?0:1;i<n;i++){const a=mkActor(nm.pop()||'ルカ',t,cs[(i+t)%3],[ws[(i*3+t+(Math.random()*7|0))%7]],false);actors.push(a)}for(const a of actors)spawn(a);if(!demo){vmArms(S.cls);vmGun();labels();$('goal').textContent=`先に${G.goal}撃破で勝利`;$('pname').textContent=CLASSES[S.cls].name}}
function start(){audio();setup(false);music('battle');duck(1);$('menu').hidden=true;$('over').hidden=true;$('hud').hidden=false;paused=false;letGo();enter();banner('出撃',`ダッシュ中に ${keyOf(S.b.crouch.some(Boolean)?'crouch':'crouchT')} でスライディング`)}
function enter(){const t=S.fs&&!framed&&navigator.keyboard?.lock;if(t){fsT=performance.now();goFS().then(()=>{if(playing()&&!freeLook&&!document.pointerLockElement)lock()})}else{if(!freeLook&&!document.pointerLockElement)lock();goFS()}}
function resume(){$('over').hidden=true;$('over').onclick=null;paused=false;letGo();labels();audio();duck(1);enter()}
// Escで戻るとき、ブラウザがクリックを求める場合だけ「クリックで再開」を挟む
async function escBack(){if(cap||meas||!inMatch()||!paused)return;if(freeLook||document.pointerLockElement){resume();return}try{await grab();if(paused)resume()}catch(e){const o=$('over');o.innerHTML='<h2>クリックで再開</h2><p>Escでメニューに戻ります</p>';wait=true;o.onclick=()=>{wait=false;resume()}}}
let wait=false;
let pauseT=0;function pause(){if(paused)return;paused=true;duck(.4);pauseT=performance.now();$('over').onclick=null;letGo();document.exitPointerLock?.();const o=$('over');o.innerHTML='<h2>一時停止</h2><div class="btns"><button class="p" id="res">再開</button><button id="quit">メニューに戻る</button></div><div class="s" id="psets"></div><div class="s"><b>キー割り当て</b><div id="pkeys"></div></div>';o.hidden=false;sets($('psets'));keys($('pkeys'));$('res').onclick=()=>resume();$('quit').onclick=menu}
function finish(){if(G.over||G.demo)return;G.over=true;G.slow=1.6;letGo();document.exitPointerLock?.();const w=G.sc[0]-G.sc[1];music('');SND.end(w>0);setTimeout(()=>{paused=true;const o=$('over'),m=actors.slice().sort((a,b)=>b.k*2+b.as-b.d-(a.k*2+a.as-a.d))[0];o.innerHTML=`<h2>${w>0?'勝利':w<0?'敗北':'引き分け'}</h2><p class="n" style="font-size:34px;line-height:1">${G.sc[0]} − ${G.sc[1]}</p><p>最優秀 ${esc(m.name)}（${m.k}撃破 ${m.d}死亡）</p><div class="tb">${table()}</div><div class="btns"><button class="p" id="res">もう一度</button><button id="quit">メニューに戻る</button></div>`;o.hidden=false;$('hud').hidden=true;$('res').onclick=start;$('quit').onclick=menu},1700)}
function menu(){leaveFS();$('over').hidden=true;$('hud').hidden=true;$('menu').hidden=false;sets($('sets'));keys($('keys'));$('scope').hidden=true;paused=false;setup(true);music('menu');duck(1)}
// メニューの曲は、ブラウザの決まりで最初の操作のあとに鳴らす
for(const t of['pointerdown','keydown'])addEventListener(t,()=>{if(!AC&&G&&G.demo){audio();music('menu')}});

/* ===== 進行 ===== */
function step(dt){now+=dt;if(!G.over)G.t-=dt;if(G.t<=0&&!G.over)finish();
 for(const a of actors){if(!a.alive){a.rt-=dt;if(a.rt<=0&&!G.over){a.scanT=0;spawn(a)}}else if(a.me)playerStep(dt);else{common(a,dt);think(a,dt)}}for(const k in J)J[k]=false;worldStep(dt);fxStep(dt);
 for(const a of actors)if(!a.me||!a.alive)pose(a,dt)}
let last=0,ft=16,pr=1,prT=0,menuT=rnd(6);
function size(){const w=innerWidth,h=innerHeight;ren.setPixelRatio(pr*Math.min(devicePixelRatio||1,S.q==2?1.5:1));ren.setSize(w,h,false);const b=ren.getDrawingBufferSize(new T.Vector2());POST.size(b.x,b.y);cam.aspect=vmCam.aspect=w/h;cam.updateProjectionMatrix();vmCam.updateProjectionMatrix()}addEventListener('resize',size);
function render(){const v=!G.demo&&me.alive&&vm.visible;if(POST.on){POST.draw(v);return}ren.setRenderTarget(null);ren.clear();ren.render(scene,cam);if(v){ren.clearDepth();ren.render(vmScene,vmCam)}}
function quality(){sun.castShadow=S.q>0;const n=S.q==2?4096:2048;if(sun.shadow.mapSize.x!=n){sun.shadow.mapSize.set(n,n);sun.shadow.map?.dispose();sun.shadow.map=null}pr=1;size()}
function frame(t){requestAnimationFrame(frame);const raw=Math.min(100,t-last);last=t;if(!G||document.hidden)return;let dt=Math.min(.05,raw/1000);ft=lerp(ft,raw,.04);prT+=raw;if(prT>1500){prT=0;const o=pr;if(ft>24)pr=Math.max(.5,pr-.12);else if(ft<14&&pr<1)pr=Math.min(1,pr+.06);if(o!=pr)size()}
 sky.material.uniforms.t.value+=dt;if(G.demo){step(dt);menuT+=dt*.05;cam.position.set(Math.cos(menuT)*33,13+Math.sin(menuT*2.3)*3,Math.sin(menuT)*25);cam.lookAt(0,2.5,0);cam.fov=58;if(innerWidth>900){cam.setViewOffset(innerWidth,innerHeight,-innerWidth*.17,0,innerWidth,innerHeight)}cam.updateProjectionMatrix();sky.position.copy(cam.position);render();return}
 if(cam.view)cam.clearViewOffset();if(!paused||G.over&&$('over').hidden){if(G.over)dt*=.3;step(dt);viewStep(dt);hud(dt)}sky.position.copy(cam.position);if(!paused||ft>0)render()}

/* ===== メニュー ===== */
function group(id,items,key,cb){const el=$(id);el.innerHTML=items.map(([v,h])=>`<button type="button" data-v="${v}" aria-pressed="${String(S[key])==v}">${h}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(!b)return;S[key]=b.dataset.v;save();for(const x of el.children)x.setAttribute('aria-pressed',x==b);cb&&cb(b.dataset.v)}}
const winfo=k=>{const w=WEAPONS[k];$('winfo').textContent=`${w.name}（${w.type}）　${w.info}`};
group('cls',Object.entries(CLASSES).map(([k,c])=>[k,`<b>${c.name}</b><small>${c.sub}</small><small>Q ${c.q}　Z ${c.z}</small>`]),'cls');
const wl=Object.entries(WEAPONS).map(([k,w])=>[k,w.type=='マークスマン'?'単発銃':w.type=='ショットガン'?'散弾銃':w.type=='スナイパー'?'狙撃銃':w.type]);group('w1',wl,'w1',winfo);group('w2',wl,'w2',winfo);winfo(S.w1);
group('size',[['3','3対3'],['4','4対4'],['6','6対6']],'size');group('diff',Object.entries(DIFF).map(([k,d])=>[k,d.name]),'diff');
const labels=()=>{for(const [e,k]of[['aq','q'],['az','z'],['ag','nade']])$(e).firstElementChild.textContent=keyOf(k)};
const fmt=(v,n)=>String(+v.toFixed(n));
function sets(el){const p=el.id+'-',num=(k,t,v,s,u='')=>`<label class="s f">${t}<span><input type="number" id="${p+k}" inputmode="decimal" step="${s}" min="0" value="${v}">${u}</span></label>`,chk=(k,t)=>`<label class="s f">${t}<input type="checkbox" id="${p+k}" ${S[k]?'checked':''}></label>`;
 el.innerHTML=`<b>マウス感度</b>`+num('asens','感度（Apexと同じ数値）',fmt(S.asens,3),.1)+num('dpi','マウスのDPI',S.dpi,50)+num('turn','振り向き（180度）',fmt(turnCm(),2),.5,' cm')+`<p class="note" id="${p}full"></p>`+num('adsMul','ADS感度倍率',S.adsMul,.05)+chk('raw','マウス加速を使わない')+chk('inv','上下を反転')+chk('fs','全画面で遊ぶ（Ctrl+W対策）')+`<p class="note">${kbText()}</p>`
 +`<button type="button" class="sub" id="${p}cal">マウスを動かしてDPIを実測</button><p class="note" id="${p}msg" role="status">振り向きの数値を変えると、感度が自動で決まります。</p><b>画面と音</b>`
 +[['afov','視野角（Apexと同じ数値）',70,110,1],['vol','効果音の音量',0,1,.05],['bgm','BGMの音量',0,1,.05]].map(([k,t,a,b,s])=>`<label class="s">${t}<input type="range" id="${p+k}" min="${a}" max="${b}" step="${s}" value="${S[k]}"><span class="n">${S[k]}</span></label>`).join('')+`<div class="row" id="${p}q">${['画質 軽い','画質 標準','画質 高い'].map((t,i)=>`<button type="button" data-v="${i}" aria-pressed="${S.q==i}">${t}</button>`).join('')}</div>`;
 const full=()=>$(p+'full').textContent=`360度で ${fmt(turnCm()*2,2)} cm　eDPI ${fmt(S.asens*S.dpi,0)}`;full();
 const on=(k,f)=>$(p+k).oninput=e=>{const v=parseFloat(e.target.value);if(!(v>0))return;f(v);if(k!='asens')$(p+'asens').value=fmt(S.asens,3);if(k!='turn')$(p+'turn').value=fmt(turnCm(),2);full();save()};
 on('asens',v=>S.asens=clamp(v,.01,100));on('dpi',v=>S.dpi=clamp(v,50,64000));on('turn',v=>S.asens=clamp(sensOf(v),.01,100));on('adsMul',v=>S.adsMul=clamp(v,.05,10));
 for(const k of['asens','dpi','turn','adsMul'])$(p+k).onchange=e=>e.target.value=k=='turn'?fmt(turnCm(),2):fmt(S[k],3);
 for(const k of['raw','inv','fs'])$(p+k).onchange=e=>{S[k]=e.target.checked;save()};
 for(const k of['afov','vol','bgm'])$(p+k).oninput=e=>{S[k]=+e.target.value;e.target.nextElementSibling.textContent=S[k];if(k=='vol'&&AC)master.g.gain.value=S.vol;if(k=='bgm')duck(paused?.4:1);save()};
 $(p+'q').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.q=+b.dataset.v;for(const x of $(p+'q').children)x.setAttribute('aria-pressed',x==b);quality();save()};
 $(p+'cal').onclick=async()=>{meas={x:0,on:false,el,p};$(p+'msg').textContent='マウスを右へちょうど10cm動かして、左クリックしてください。Escで中止します。';try{await grab()}catch(e){meas=null;$(p+'msg').textContent='この画面ではカーソルを固定できず、実測できません。DPIを直接入力してください。'}}}
function endMeas(ok){const m=meas;meas=null;document.exitPointerLock?.();const v=Math.round(Math.abs(m.x)/(10/2.54));if(ok&&v>=50){const t=turnCm();S.dpi=clamp(v,50,64000);S.asens=clamp(S.asens,.01,100);save();sets(m.el);$(m.p+'msg').textContent=`実測DPIは ${S.dpi} です。感度の数値はそのままなので、振り向きは ${fmt(t,2)} cm から ${fmt(turnCm(),2)} cm の表示に変わりました。`}else $(m.p+'msg').textContent=ok?'動きが小さすぎて測れませんでした。もう一度試してください。':'実測を中止しました。'}
addEventListener('mousedown',e=>{if(meas&&meas.on){eat(e);swallow=true;endMeas(true)}},true);
function keys(el,msg){el.innerHTML=`<p class="note" role="status">${esc(msg||'変えたい欄を押してから、キーかマウスボタン、ホイールを入力します。Deleteで空欄、Escで取り消しです。')}</p>`+ACT.map(([k,t])=>`<div class="bd"><span>${t}</span>${[0,1].map(i=>`<button type="button" data-k="${k}" data-i="${i}" aria-label="${t} ${i+1}つ目">${esc(codeName(S.b[k][i])||'—')}</button>`).join('')}</div>`).join('')+'<div class="row" style="margin-top:8px"><button type="button" data-p="0">初期設定に戻す</button><button type="button" data-p="1">Apexの配置にする</button></div><button type="button" class="sub" data-t="1" style="margin-top:6px">ストレイフ用：ホイール上を「前進」にする</button><button type="button" class="sub" data-t="2" style="margin-top:6px">バニホ用：ホイール下を「ジャンプ」にする</button>';
 el.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t){if(cap)endCap();const j=b.dataset.t=='2';cap={el,k:j?'jump':'fwd',i:1};setBind(j?'WheelDown':'WheelUp');return}if(b.dataset.p){const x=b.dataset.p=='1';S.b=binds(x);if(x&&framed)S.b.crouch=['',''];save();keys(el,x?framed?'Apexの配置にしました。この画面ではCtrl+Wでタブが閉じるため、左Ctrlは外してCの切り替えだけにしています。':'Apexの配置にしました。左Ctrlしゃがみを使うときは「全画面で遊ぶ」をオンにしてください。':'初期設定に戻しました。');return}if(cap)endCap();cap={el,k:b.dataset.k,i:+b.dataset.i};const q=el.querySelector(`[data-k="${cap.k}"][data-i="${cap.i}"]`);q.textContent='入力待ち';q.classList.add('w')}}
function endCap(msg){const c=cap;cap=null;keys(c.el,msg);c.el.querySelector(`[data-k="${c.k}"][data-i="${c.i}"]`)?.focus({preventScroll:true})}
function setBind(code){const {k,i}=cap;let m=code?'':'空欄にしました。';if(code){for(const a of ACT)S.b[a[0]].forEach((x,j)=>{if(x==code&&!(a[0]==k&&j==i)){S.b[a[0]][j]='';if(a[0]!=k)m=`${codeName(code)} は「${a[1]}」から外しました。`}});m=m||`${codeName(code)} を割り当てました。`;if(code.startsWith('Control'))m+=framed?' この画面ではCtrl+Wでタブが閉じます。ファイル版なら防げます。':' 「全画面で遊ぶ」をオンにしておくと、Ctrl+Wでタブが閉じるのを防げます。'}S.b[k][i]=code;save();endCap(m)}
sets($('sets'));keys($('keys'));$('touch').hidden=!matchMedia('(hover:none) and (pointer:coarse)').matches;
const signs=()=>{sign('A',-17.83,5.9,-24,Math.PI/2,2);sign('1',-24,1.6,13.27,0,1.9,'#fdeee4');sign('塩',-24,8,-13.6,0,.01)};(document.fonts?Promise.race([document.fonts.load('40px "Dela Gothic One"','A1塩'),new Promise(r=>setTimeout(r,1500))]):Promise.resolve()).catch(()=>{}).then(signs);
quality();setup(true);$('go').disabled=false;$('go').textContent='出撃する';$('go').onclick=start;requestAnimationFrame(t=>{last=t;frame(t)});
window.SALT={RIGS,BM,CM,charGeo,W:WEAPONS,vmGun,GUNS,gunM,vmScene,quality,POST,pose,vm,scene,ren,T,holster,BUF,SND,get ac(){return AC},get bgm(){return bgm&&bgm.n},get bgmGain(){return bgmG&&bgmG.gain.value},step,render,viewStep,hud,start,think,get a(){return actors},get g(){return G},get me(){return me},nodes,path,nodeAt,cam,S,K,J,sky,free,setup,spawn,hold(f){K.fire=f},ads(f){K.ads=f},turnCm,get kb(){return kb},get err(){return window.__le},get paused(){return paused},get dn(){return dn},stop(){G=G;window.requestAnimationFrame=()=>0}};
}
