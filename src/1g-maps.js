/* ===== マップ =====
 1枚ごとに：名前、広さ（BX,BZ は中心からの距離）、光と霧、空の描き方、置く物。
 どれも FPS の基本の作りに沿っている：道は3本、真ん中に取り合う高台、高台へは2方向以上から登れる、長い見通しは途中で切る、裏へ回る道を残す */
// 晴れた空の下塗りと太陽
const skyBase=(g,stops,s)=>{const G=g.createLinearGradient(0,0,0,1024);for(const [d,c]of stops)G.addColorStop(clamp(1-d/90,0,1),c);g.fillStyle=G;g.fillRect(0,0,4096,1024);if(s)for(const o of[-4096,0,4096]){const x=s.x+o;for(const [R,a]of[[620,.30],[300,.34],[120,.5]]){const q=g.createRadialGradient(x,s.y,0,x,s.y,R);q.addColorStop(0,s.c.replace('A',a));q.addColorStop(1,s.c.replace('A',0));g.fillStyle=q;g.fillRect(0,0,4096,1024)}g.fillStyle=s.d;g.beginPath();g.arc(x,s.y,s.r||26,0,7);g.fill()}};
// すじ雲
const cirrus=(g,r,n,c,y0=250,y1=620)=>{for(let i=0;i<n;i++){const x=r(0,4096),y=r(y0,y1),l=r(200,620),a=r(-.10,.10);for(const o of[-4096,0,4096]){g.save();g.translate(x+o,y);g.rotate(a);for(let k=0;k<7;k++){const w=l*r(.4,1),h=r(4,15),X=r(-l*.3,l*.3),Y=r(-34,34),G=g.createLinearGradient(X-w/2,0,X+w/2,0);G.addColorStop(0,c.replace('A',0));G.addColorStop(r(.3,.7),c.replace('A',r(.15,.5)));G.addColorStop(1,c.replace('A',0));g.fillStyle=G;g.beginPath();g.ellipse(X,Y,w/2,h,0,0,7);g.fill()}g.restore()}}};
const clouds=(g,r,n,o)=>{const L=[];for(let i=0;i<n;i++)L.push({x:(i+r(.1,.9))/n*4096,y:elY(r(...o.el)),w:r(...o.w),h:r(...o.h),shade:o.shade,mid:o.mid,light:o.light,base:o.base,dir:o.dir??-1,al:o.al,k:o.k});L.sort((a,b)=>a.y-b.y);for(const p of L)cloud(g,r,p)};
const hill=(k,a,b,c=0)=>x=>a+b*(Math.sin(x*k+c)*.5+Math.sin(x*k*2.3+c*1.7)*.3+Math.sin(x*k*5.1+c*3)*.14+Math.sin(x*k*13+c)*.06);
const Q=Math.PI/2;

/* ----- 1. 潮鏡（しおかがみ）：青空を映す塩の湖と、白い精製所 ----- */
MAPS.salt={name:'潮鏡の精製所',sub:'青空を映す塩の湖。広くて遮蔽物の多い、基本の戦場。',tag:'標準・昼',c:['#4db8f0','#f4fbff'],BX:46,BZ:31,seed:11,ground:['salt'],
 light:{dir:[-.55,.62,.5],sun:[1.05,1.02,.97],shade:[.50,.61,.90],rim:[.65,.85,1],fog:'#bfe6fb',near:55,far:430,low:'#a9dcf5',sea:['#8fd8ee','#4fa9e2','#ffffff',1,-.35]},
 sky(g,r,s){skyBase(g,[[90,'#1f63c9'],[60,'#2f83e2'],[32,'#5db1f3'],[14,'#9bd6fb'],[4,'#d3f0fd'],[0,'#e8f8fe']],{...s,c:'rgba(255,250,225,A)',d:'#fffdf2'});cirrus(g,r,9,'rgba(255,255,255,A)');
  clouds(g,r,7,{el:[7,10],w:[330,700],h:[150,330],shade:'#a5c8f0',mid:'#dcedfc',light:'#ffffff',base:'#cfe8fa',k:1});clouds(g,r,13,{el:[2.5,5],w:[260,560],h:[60,150],shade:'#b5d5f4',mid:'#e2f1fd',light:'#ffffff',base:'#dcf1fd'});
  ridge(g,hill(3,2.6,1.6,1),'#8fc1ea','#cfeafa');ridge(g,hill(5,1.5,1.2,4),'#7ab0df','#d6eefb')},
 build(){const W='#f4f3f0',W2='#e6ebf3',BL='#3f7fd6',OR='#ff8a4a',YE='#ffc93d',TE='#38b6b0',DKB='#48567a';
  floor('salt',-60,-45,60,45,'#e9f4fa',0,0);
  // 塩の道（白線と作業場の床）
  for(const [x0,z0,x1,z1]of[[-46,-3.2,-20,3.2],[-46,-29,-41,-3.2]])floor('conc',x0,z0,x1,z1,'#d5dde8');floor('conc',-20,-12.5,20,12.5,'#d5dde8',0);floor('conc',-31.5,-28,-16.5,-12.6,'#cbd5e3');floor('conc',-19,12.6,-3,31,'#dbe2ec');disc('plain',0,0,11.4,'#ffffff',0,.045,11.1);disc('plain',0,0,10.7,YE,0,.045,10.5);for(let z=-2.6;z<3;z+=5.2)floor('plain',-46,z-.06,-20,z+.06,'#ffffff',1,.044);
  for(const [x0,z0,x1,z1]of[[-48,-33,48,-31.4],[-48,-31.4,-46.4,31.4]]){B('conc',x0,0,z0,x1,1.3,z1,W2);B('plain',x0-.05,1.3,z0-.05,x1+.05,1.42,z1+.05,BL)}
  // 中央デッキと塔
  B('deck',-9,3.7,-6,9,4,6,'#c4d0e0',0);B('plain',-9.1,3.62,-6.15,9.1,3.98,-6,YE);B('plain',-9.15,3.62,-6,-9,3.98,6,YE);
  for(const x of[-8.4,0])B('conc',x-.4,0,-5.4,x+.4,3.7,-4.6,W);B('conc',-8.8,0,4.6,-8,3.7,5.4,W);
  B(null,-1.8,0,-1.8,1.8,12,1.8,0,0);deco('plain',cyl(2.05,12,36),0,6,0,W,0,0);deco('plain',new T.SphereGeometry(2.07,36,14,0,7,0,Q),0,12,0,BL,0,0);for(const [y,c,h]of[[1.2,DKB,.24],[5.2,BL,.8],[8.4,BL,1.6],[11.8,DKB,.3]])deco('plain',cyl(2.13,h,36),0,y,0,c,0,0);for(let i=0;i<4;i++){const a=i*Q+.785;at(Math.sin(a)*2.12,8.4,Math.cos(a)*2.12,a,b=>b.text('潮',1.5,1.5,0,0,.08,{fg:'#ffffff'}),0)}
  rail(-9,-6,-1.6,-6,4);rail(6.4,-6,9,-6,4);rail(-9,-6,-9,1.6,4);rail(-9,5.4,-9,6,4);
  B('conc',-6.6,4,-3.4,-4.2,5.1,-2.9,W);B('plain',5,4,-3.6,6.2,5.2,-2.4,TE);ramp('x',-18,-9,2,5,4,'#c4d0e0',0,{edge:YE});
  // 渡り廊下
  B('deck',-18,3.7,-21,1.4,4,-19,'#c4d0e0');B('deck',-1.4,3.7,-19,1.4,4,-6,'#c4d0e0');rail(-18,-21,1.4,-21,4);rail(1.4,-21,1.4,-10,4);rail(-18,-19,-10,-19,4);rail(-7,-19,-1.4,-19,4);rail(-1.4,-19,-1.4,-13,4);
  for(const x of[-14,-6])B('plain',x-.18,0,-20.2,x+.18,3.7,-19.8,DKB);B('plain',-.2,0,-13.2,.2,3.7,-12.8,DKB);
  // 管理棟（中には入れない）
  B('plaster',-30,0,-26,-18,3.7,-14,W);B('conc',-30.15,3.7,-26.15,-17.85,4,-13.85,BL);B('plaster',-29.9,4,-25.9,-18.1,7.4,-14.1,'#eef2f8');B('conc',-30.4,7.4,-26.4,-17.6,7.7,-13.6,W2);D('plain',-30.45,7.55,-26.45,-17.55,7.68,-13.55,BL);
  win(-27,1.75,-13.98,'s',2,1.35);door(-23.4,0,-13.98,'s',2.2,2.5,BL,{k:'shut'});win(-20.2,1.75,-13.98,'s',1.6,1.35);door(-20.8,0,-26.02,'n',2.2,2.5,BL,{k:'shut'});door(-30.02,0,-19.4,'w',2.2,2.5,BL,{k:'shut'});win(-17.98,1.75,-23.8,'e',1.6,1.35);door(-17.98,0,-17.8,'e',2.2,2.5,BL,{k:'shut'});
  for(const x of[-28,-25,-22,-19.8])win(x,5.75,-14.08,'s',1.8,1.5,{k:2});for(const z of[-24,-20])win(-30-.0+.08,5.75,z,'w',2.4,1.5,{k:2});win(-25.5,5.75,-25.92,'n',3,1.5,{k:2});door(-18.08,4,-20,'e',1.9,2.4,'#ff8a4a');win(-18.08,5.75,-16.6,'e',1.8,1.5,{k:2});
  board('潮鏡精製所',-23.8,8.55,-14.2,'s',6.4,1.2,{bg:'#3f7fd6',fg:'#ffffff'});D('plain',-26.6,7.7,-14.3,-26.4,8.2,-14.1,DKB);D('plain',-21.2,7.7,-14.3,-21,8.2,-14.1,DKB);aircon(-17.98,4.6,-24.6,'e');aircon(-28.5,.1,-26.02,'n');
  // コンテナ
  const cont=(x,y,z,al,c,t)=>{const l=3.1,w=1.25,X=al?w:l,Z=al?l:w;B('corr',x-X,y,z-Z,x+X,y+2.6,z+Z,c);const e=mixc(c,'#ffffff',.55);for(const s of[-1,1])for(const h of[.07,2.53]){deco('plain',al?boxG(.18,.16,2*l+.08):boxG(2*l+.08,.16,.18),x+(al?s*w:0),y+h,z+(al?0:s*w),e);deco('plain',al?boxG(2*w+.08,.16,.18):boxG(.18,.16,2*w+.08),x+(al?0:s*l),y+h,z+(al?s*l:0),e)}for(const s of[-1,1])for(const q of[-1,1])deco('plain',boxG(.2,2.6,.2),x+(al?q*w:s*l),y+1.3,z+(al?s*l:q*w),e);for(const s of[-1,1])at(al?x+s*(w+.03):x,y+1.4,al?z:z+s*(w+.03),al?s*Q:s>0?0:Math.PI,b=>b.text(t||'潮鏡\nSHIOKAGAMI',3,1.2,0,0,.03,{fg:'#ffffff',sub:1}))};
  cont(-24,0,12,0,OR);cont(-24,2.6,12,0,BL);cont(-26,0,20,1,'#ef5a63');cont(-17,0,23,0,'#f3f1f4','塩');cont(-14,0,14,1,TE);cont(-6,0,20.5,0,BL);cont(-31,0,-6,1,YE);cont(-12,0,-29.5,0,TE);cont(-23.6,0,-4.5,1,OR);cont(-40,0,-27,1,'#ef5a63');
  // 物見台とスタート地点の壁
  B('deck',-35,3.7,9,-31,4,13,'#c4d0e0');for(const [x,z]of[[-34.8,9.2],[-31.2,9.2],[-34.8,12.8],[-31.2,12.8]])B('plain',x-.15,0,z-.15,x+.15,3.7,z+.15,DKB);rail(-35,9,-31,9,4);rail(-35,9,-35,13,4);rail(-31,9,-31,10,4);rail(-31,12,-31,13,4);ramp('z',22,13,-34.2,-31.8,4,'#c4d0e0',0,{edge:YE});
  const wl=(x,z,X,l,c=BL)=>{B('conc',x-(X?l:.25),0,z-(X?.25:l),x+(X?l:.25),2.6,z+(X?.25:l),W);B('plain',x-(X?l+.04:.29),2.6,z-(X?.29:l+.04),x+(X?l+.04:.29),2.72,z+(X?.29:l+.04),c);for(const s of[-1,1])D('plain',X?x-l:x+s*.25,1.9,X?z+s*.25:z-l,X?x+l:x+s*.262,2.1,X?z+s*.262:z+l,c)};
  for(const [a,b]of[[-31,-25],[-18,-10],[-4,5],[13,17],[24,31]])wl(-37,(a+b)/2,0,(b-a)/2,BL);
  for(const [x,z,X]of[[-12,-9,1],[-20,-2,0],[-25,4,1],[-13,8.6,1],[-6,11,0],[-10,-25,0],[-4,-27,1],[-31,-29,0],[-38.5,-7,0],[-3,14,1],[-20,28,0]]){B('conc',x-(X?1.4:.3),0,z-(X?.3:1.4),x+(X?1.4:.3),1.05,z+(X?.3:1.4),W);B('plain',x-(X?1.44:.34),1.05,z-(X?.34:1.44),x+(X?1.44:.34),1.15,z+(X?.34:1.44),OR);for(const s of[-1,1])for(let i=0;i<4;i++)deco('plain',boxG(X?.3:.012,.34,X?.012:.3),x+(X?-1.05+i*.7:s*.306),.55,z+(X?s*.306:-1.05+i*.7),OR,0,1,X?0:-.5*s,X?-.5*s:0)}
  for(const [x,y,z,s,c]of[[-16,0,-10,1.3,'#e0a468'],[-14.6,0,-10.4,1.3,'#d08f56'],[-15.6,1.3,-10.2,1.1,'#e0a468'],[-22,0,7.6,1.3,'#d08f56'],[-10.5,0,27,1.4,'#e0a468'],[-9,0,27.2,1.4,'#d08f56'],[-5,0,1.6,1.3,'#e0a468'],[-33,0,1,1.4,'#d08f56'],[-33.2,0,2.6,1.4,'#e0a468'],[-41,0,14,1.4,'#e0a468'],[-41,0,-18,1.4,'#d08f56'],[-18,0,-6.5,1.4,'#e0a468'],[-29,0,-10.5,1.4,'#d08f56'],[-28,0,15.5,1.4,'#e0a468'],[-9.5,0,9.5,1.3,'#d08f56'],[-1.5,0,-16,1.4,'#e0a468'],[-1.3,1.4,-16,1.1,'#d08f56'],[-35,0,-22,1.4,'#e0a468'],[-16,0,28,1.4,'#d08f56'],[-27.5,0,24.5,1.3,'#e0a468'],[-7,0,-8.6,1.3,'#d08f56']])crate(x,y,z,s,c);
  // 塩のタンク
  for(const [x,z]of[[-39,25],[-13,-15]]){B(null,x-1.5,0,z-1.5,x+1.5,5,z+1.5);deco('plain',cyl(1.7,4.6,40),x,2.3,z,W);deco('plain',new T.SphereGeometry(1.7,36,12,0,7,0,Q),x,4.6,z,OR);for(const [y,h,c]of[[.25,.5,DKB],[3.5,.5,OR],[2.9,.16,OR]])deco('plain',cyl(1.74,h,40),x,y,z,c);for(let i=0;i<4;i++){const a=i*Q;at(x+Math.sin(a)*1.72,1.75,z+Math.cos(a)*1.72,a,b=>b.text('塩',1.2,1.2,0,0,.06,{fg:'#ff8a4a'}))}}
  for(const [x,z,X,l]of[[-22,-9.6,1,2.5],[-27,1.5,0,2.2],[-12,17.6,1,2.5],[-2,24.5,0,2.2],[-8,-12,0,2],[-30,6,1,2],[-20,17.6,0,2],[-5,-23.6,1,2],[-33.5,-14,1,1.5],[-15,-4,0,1.6],[-36,20,1,1.6],[-18,13,1,1.5],[-12,23.5,0,1.8],[-34,-9.6,1,1.5],[-22,22,1,1.5],[-16,-24,0,1.6]])wl(x,z,X,l,[BL,OR,TE][Math.abs(x+z|0)%3]);
  // 小屋（中には入れない）
  const hut=(x0,z0,x1,z1,h,c,rf)=>{const mxm=(x0+x1)/2,mz=(z0+z1)/2,two=h>5;B('plaster',x0,0,z0,x1,h,z1,c);B('conc',x0-.3,h,z0-.3,x1+.3,h+.26,z1+.3,rf);B(null,mxm-.5,h+.26,mz-.4,mxm+.5,h+.9,mz+.4);deco('plain',boxG(1,.64,.8),mxm,h+.58,mz,W2);deco('plain',cyl(.3,.1,18),mxm,h+.94,mz,DKB);
   for(const y of two?[0,h/2]:[0]){if(y){win(mxm,y+1.75,z1+.02,'s',2.6,1.4,{k:2});win(mxm,y+1.75,z0-.02,'n',2,1.4);win(x0-.02,y+1.75,mz,'w',1.8,1.4);win(x1+.02,y+1.75,mz,'e',1.8,1.4)}else{win(x0+1.4,1.75,z1+.02,'s',1.5,1.3);door(x1-1.2,0,z1+.02,'s',1.3,2.35,rf);win(mxm,1.75,z0-.02,'n',2,1.3);door(x0-.02,0,mz,'w',1.3,2.35,rf);win(x1+.02,1.75,mz,'e',1.8,1.3)}}
   if(two)B('plain',x0-.08,h/2-.12,z0-.08,x1+.08,h/2+.12,z1+.08,rf);awning(mxm+.0,h>5?3.05:2.95,z1+.02,'s',x1-x0-.3,.95,rf);aircon(x0+1,h>5?4.2:.1,z0-.02,'n')};
  hut(-20,6.5,-15.5,10.5,6.6,'#fff3e2',OR);hut(-9.5,-18,-4.5,-14,3.4,'#eaf4ff',BL);hut(-35.5,-20.2,-31.5,-16.4,3.6,'#fff3e2','#ef5a63');hut(-7.2,25,-3.4,29.5,3.6,'#e8faf6',TE);
  // 塩の山（登れる段）
  const lump=(r,h)=>{const g=new T.ConeGeometry(r,h,40,10,true),p=g.attributes.position;g.translate(0,h/2,0);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.05*Math.sin(a*5+y)+.03*Math.sin(a*11),t=y/h;p.setXYZ(i,x*k,y-(t>.85?(t-.85)*h*.6:0),z*k)}g.computeVertexNormals();return g};
  for(const [x,z]of[[-29,28]]){B(null,x-2,0,z-2,x+2,.5,z+2);B(null,x-1.4,.5,z-1.4,x+1.4,1.1,z+1.4);B(null,x-.8,1.1,z-.8,x+.8,1.7,z+.8);deco('plain',lump(3.3,2.6),x,0,z,'#ffffff')}
  for(const [x,z,k]of[[-29.3,-13.2,0],[-28.6,-13.3,1],[-28.95,-12.7,2],[-15.1,9.6,0],[-15,8.9,1],[-31.1,-19.6,1],[-3,26.2,0],[-2.95,26.95,1],[-27.8,-26.8,0],[-41.6,3.4,0],[-41.9,4.1,2],[-41.2,4.05,1],[-10,-17.4,2]])barrel(x,z,[BL,OR,TE][k]);
  for(const [x,z]of[[-20.8,-13.2],[-36.1,-17.6],[-41.8,-9.6],[-9.7,-20.6]])vend(x,z,z<-19?'n':'s',z<-15?'#3f8fe0':'#ff6a5a');
  for(const [x,z]of[[-22.6,14],[-13.2,-9.2],[-31,-10.3],[-3.2,-7.6],[-38,-3.6],[-38,3.6]])cone(x,z);
  // 吹き流しと、つり旗
  for(const [x,z]of[[-37,-31.9],[-10,-31.9],[-26,31.9]]){deco('plain',cyl(.06,5,10),x,2.5,z,'#ffffff');for(let i=0;i<5;i++)deco('plain',cyl(.26-.03*i,.42,16,.23-.03*i),x+.3+i*.42,4.75-i*i*.02,z,i%2?'#ffffff':OR,0,1,0,Q)}
  for(const [a,b]of[[[-18,7.4,-15],[-9.4,3.9,-6]],[[-17.8,7,-13.8],[-17.8,6.7,6.4]],[[-9,4.9,6],[-7,4.1,25]]]){const n=16,A0=V(...a),B0=V(...b),an=Math.atan2(B0.x-A0.x,B0.z-A0.z);wire(a,b,.7,'#8fa3c4',1);for(let i=1;i<n;i++){const t=i/n,p=A0.clone().lerp(B0,t);p.y-=.7*4*t*(1-t);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.17,0,0,.17,0,-.36,0,0,0,.17,0,0,-.17,0,-.36,0],3));g.setAttribute('uv',new T.Float32BufferAttribute(new Array(12).fill(0),2));g.computeVertexNormals();deco('plain',g,p.x,p.y,p.z,[OR,'#ffffff',BL,YE][i%4],an)}}
  pad(3.9,-10.5,0,1);zip([-31.4,6.7,11],[-8.4,6.7,5.7]);
  // 遠景：塩の山と、沖の風車
  for(let i=0;i<20;i++){const a=i/20*6.283+.1,r=80+(i*37%90),h=4+(i*13%7);deco('plain',lump(h*2,h),Math.cos(a)*r,-.5,Math.sin(a)*r,'#ffffff',a,0)}
  for(let i=0;i<9;i++){const a=i*.698+.3,r=150+(i*41%60),x=Math.cos(a)*r,z=Math.sin(a)*r,ry=Math.atan2(-x,-z);deco('plain',cyl(1.5,44,14,.8),x,21,z,'#ffffff',0,0);at(x,43,z,ry,b=>{b.geo('plain',new T.SphereGeometry(1.7,16,10),0,0,1.4,'#ffffff');for(let k=0;k<3;k++)b.geo('plain',new T.ConeGeometry(1.1,20,4).translate(0,10,0).scale(1,1,.2),0,0,2.2,'#f4f8ff',0,0,k*2.094+i)},0)}
 }};
