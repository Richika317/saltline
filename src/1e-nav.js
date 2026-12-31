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
// マップを読み込むたびに作り直す
let NW=0,NH=0,gS,fr,st,stamp=0;const cells=[],nodes=[],goNodes=[],SP=[[],[]];
function navBuild(){NW=BX*2;NH=BZ*2;cells.length=nodes.length=goNodes.length=SP[0].length=SP[1].length=0;
for(let j=0;j<NH;j++)for(let i=0;i<NW;i++){const x=i-BX+.5,z=j-BZ+.5,hs=[0],L=[];for(const b of boxes)if(x+.2>b.x0&&x-.2<b.x1&&z+.2>b.z0&&z-.2<b.z1&&b.y1<6.5)hs.push(b.y1);hs.sort((a,b)=>a-b);let last=-9;for(const y of hs){if(y-last<.5&&last>=0){if(!free(x,y+.5,z,1.3))continue}if(free(x,y+.5,z,1.3)){if(y-last<.5&&L.length){nodes[L[L.length-1]].y=y;last=y;continue}nodes.push({x,y,z,i,j,e:[]});L.push(nodes.length-1);last=y}}cells.push(L)}
for(const a of nodes)for(const [di,dj]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const i=a.i+di,j=a.j+dj;if(i<0||j<0||i>=NW||j>=NH)continue;for(const k of cells[j*NW+i]){const b=nodes[k],dy=b.y-a.y,dg=di&&dj;if(dg){const ok=c=>c.some(q=>Math.abs(nodes[q].y-a.y)<.6);if(Math.abs(dy)>.6||!ok(cells[a.j*NW+i])||!ok(cells[j*NW+a.i]))continue}
 if(Math.abs(dy)<=.62)a.e.push(k,dg?1.414:1);else if(dy>0&&dy<2.7&&free(a.x,a.y+.5,a.z,dy+1.2))a.e.push(k,5+dy*2);else if(dy<0&&dy>-5&&free(b.x,b.y+.5,b.z,-dy+1.2))a.e.push(k,2-dy*.4)}}
 // 地面から歩いて（登って）行ける点だけを、ボットの行き先に使う。壁の上や建物の屋根は、行き先にしない
 {let s0=0,D=1e9;nodes.forEach((n,i)=>{const d=Math.abs(n.x+BX-5)+Math.abs(n.z)+(n.y>.1?99:0);if(d<D){D=d;s0=i}});const seen=new Uint8Array(nodes.length),q=[s0];seen[s0]=1;while(q.length){const a=nodes[q.pop()];for(let i=0;i<a.e.length;i+=2)if(!seen[a.e[i]]){seen[a.e[i]]=1;q.push(a.e[i])}}nodes.forEach((n,i)=>{if(seen[i])goNodes.push(n)})}
 for(const n of goNodes)if(n.y<.1&&Math.abs(n.z)<BZ-3){if(n.x<-BX+8&&n.x>-BX+1)SP[0].push(n);else if(n.x>BX-8&&n.x<BX-1)SP[1].push(n)}
 gS=new Float32Array(nodes.length);fr=new Int32Array(nodes.length);st=new Int32Array(nodes.length);stamp=0}
function nodeAt(p){let B=-1,D=1e9;const i0=Math.floor(p.x+BX),j0=Math.floor(p.z+BZ);for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){if(i<0||j<0||i>=NW||j>=NH)continue;for(const k of cells[j*NW+i]){const n=nodes[k],d=(n.x-p.x)**2+(n.z-p.z)**2+(n.y-p.y)**2*4;if(d<D){D=d;B=k}}}return B}
function path(s,t){if(s<0||t<0)return null;stamp+=2;const H=[],F=[],g=nodes[t],hh=n=>Math.hypot(n.x-g.x,n.z-g.z)+Math.abs(n.y-g.y);
 const push=(k,f)=>{let i=H.length;H.push(k);F.push(f);while(i){const p=i-1>>1;if(F[p]<=f)break;H[i]=H[p];F[i]=F[p];i=p}H[i]=k;F[i]=f};
 const pop=()=>{const r=H[0],k=H.pop(),f=F.pop(),n=H.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&F[c+1]<F[c])c++;if(F[c]>=f)break;H[i]=H[c];F[i]=F[c];i=c}H[i]=k;F[i]=f}return r};
 gS[s]=0;st[s]=stamp;fr[s]=-1;push(s,0);while(H.length){const k=pop();if(k==t){const r=[];for(let q=t;q>=0;q=fr[q])r.push(nodes[q]);return r.reverse()}if(st[k]==stamp+1)continue;st[k]=stamp+1;const e=nodes[k].e;for(let i=0;i<e.length;i+=2){const q=e[i],c=gS[k]+e[i+1];if(st[q]==stamp+1||st[q]==stamp&&gS[q]<=c)continue;st[q]=stamp;gS[q]=c;fr[q]=k;push(q,c+hh(nodes[q]))}}return null}
function straight(a,b){const L=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(L/.5);for(let i=1;i<=n;i++){const t=i/n,x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t),y=lerp(a.y,b.y,t);const c=cells[clamp(Math.floor(z+BZ),0,NH-1)*NW+clamp(Math.floor(x+BX),0,NW-1)];if(!c.some(k=>Math.abs(nodes[k].y-y)<.45))return false;if(!free(x,y+.6,z,1.1))return false}return true}

