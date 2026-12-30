/* ===== 銃と人のモデル ===== */
// 角を丸めた箱。角に光が乗るので、ただの箱より金属や樹脂らしく見える
function rbox(w,h,d,r=.01){const H=[w/2,h/2,d/2];r=Math.min(r,H[0]*.98,H[1]*.98,H[2]*.98);const g=new T.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position,n=g.attributes.normal,v=[0,0,0],c=[0,0,0];
 for(let i=0;i<p.count;i++){v[0]=p.getX(i);v[1]=p.getY(i);v[2]=p.getZ(i);for(let k=0;k<3;k++){const s=Math.sign(v[k]);v[k]=Math.abs(v[k])>H[k]*.6?s*H[k]:s*(H[k]-r);c[k]=clamp(v[k],-(H[k]-r),H[k]-r)}
  const L=Math.hypot(v[0]-c[0],v[1]-c[1],v[2]-c[2])||1,x=(v[0]-c[0])/L,y=(v[1]-c[1])/L,z=(v[2]-c[2])/L;p.setXYZ(i,c[0]+x*r,c[1]+y*r,c[2]+z*r);n.setXYZ(i,x,y,z)}return g}
// 銃（オリジナルの10挺）。前が-Z、上が+Y。
// 部品：側面の輪郭を押し出したもの(ex)、旋盤で削ったような回転体(la)、角を丸めた箱(bx)、筒(cy,cx)。
// 材質は uv に入れる（x=粗さ、y=種類×10＋金属らしさ）。細かい傷や模様は gunM のシェーダーが描く
const GM={poly:[.7,.04,0],paint:[.38,.3,1],metal:[.36,.9,2],steel:[.22,1,3],rubber:[.92,0,4],glow:[.5,0,5],glass:[.05,1,6],wood:[.5,0,7]};
// 銃の色は、形を作るときの仮の色（骨色、差し色など）を、ここで現実の銃の色に置き換える。
// 黒染めの鉄、砂色（FDE）や濃い緑の塗装、くるみ材でそろえる。[仮の色]:[本当の色, 材質（省くとそのまま）]。null は「作らない」
const GCOM={'#25222a':['#1b1c1e'],'#9a959c':['#4a4b4e'],'#35323b':['#202123'],'#141217':['#0d0e0f'],'#c99a3c':['#9a7436'],'#b06a3a':['#7d4a2d'],'#7fe7f0':null,'#ffb36b':null,'#15131a':['#111214'],'#e9ae3a':['#1b1c1e'],'#17151b':['#111214'],'#1b191f':['#131416'],'#1f1d23':['#17181a'],'#3a3842':['#232427']},FDE='#76664a',ODG='#454a37',BLK='#242527',GRY='#4a4c4e';
const GCOL={ar:{'#d9d2c7':[FDE],'#d4492c':[BLK]},smg:{'#e2a336':[BLK,'poly'],'#d9d2c7':[GRY]},sg:{'#4f9a92':['#1f2022'],'#d9d2c7':['#8a5a34','wood'],'#d4492c':['#7a1d16','poly']},dmr:{'#e3dccf':[ODG],'#3f8a82':[ODG]},sr:{'#cf8a84':[BLK],'#d9d2c7':[BLK]},br:{'#3f62a8':[BLK],'#cdd2d8':[GRY]},lmg:{'#66703a':['#3d422f'],'#d9d2c7':['#232426','poly']},
 db:{'#8e3546':['#3a3a3c','metal'],'#6b4030':['#84532e','wood'],'#d9d2c7':[BLK],'#d4492c':['#7a1d16','poly']},rv:{'#b9843c':['#2a2b2e','metal'],'#d9d2c7':[BLK]},rg:{'#e6e4ea':['#3b3d40'],'#6a5cc4':['#1f2023'],'#b87a4a':['#8a5630']}};

const DK='#25222a',MD='#9a959c',LT='#d9d2c7',INK='#141217',GR2='#35323b';
function gunModel(id){const o=newAcc(),mg=newAcc(),bt=newAcc();let mz,sy,tg=o;const MAG=f=>{tg=mg;f();tg=o},BOLT=f=>{tg=bt;f();tg=o}; // BOLT は撃つと前後に動く部分。MAG の中で作った部品は弾倉：一人称のリロードで外れる
 const CM_={...GCOM,...GCOL[id]},add=(g,c,m,M4)=>{if(c in CM_){const q=CM_[c];if(!q)return;c=q[0];if(q[1])m=q[1]}g=g.index?g.toNonIndexed():g;const u=g.attributes.uv,q=GM[m||'poly'];for(let i=0;i<u.count;i++)u.setXY(i,q[0],q[2]*10+q[1]);vgeo(tg,g,c,M4)};
 // f=前への距離、y=高さ、x=右。w,h,l は幅、高さ、長さ
 const bx=(w,h,l,x,y,f,c,m,rx=0,r=.004,rz=0)=>add(rbox(w,h,l,r),c,m,mx(x,y,-f,rx,0,rz));
 const cy=(r,l,x,y,f,c,m,s=20,r2=r)=>add(cyl(r,l,s,r2),c,m,mx(x,y,-f,-Math.PI/2));
 const cx=(r,l,x,y,f,c,m,s=16)=>add(cyl(r,l,s),c,m,mx(x,y,-f,0,0,Math.PI/2));
 const la=(pts,y,c,m,x=0,s=28)=>add(new T.LatheGeometry(pts.map(q=>new T.Vector2(q[0],q[1])),s),c,m,mx(x,y,0,-Math.PI/2));   // pts=[半径, 前への距離]
 const ex=(pts,w,c,m,x=0,bev=.003,holes)=>{const s=new T.Shape(pts.map(q=>new T.Vector2(q[0],q[1])));if(holes)for(const h of holes)s.holes.push(new T.Path(h.map(q=>new T.Vector2(q[0],q[1]))));
  const g=new T.ExtrudeGeometry(s,{depth:w-bev*2,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:2,curveSegments:8});g.translate(0,0,-(w-bev*2)/2);add(g,c,m,mx(x,0,0,0,Math.PI/2,0))};
 // loft：八角形の断面を前後につないだ胴体。st=[前への距離, 下端, 上端, 幅, 面取り]
 const loft=(st,c,m,x=0)=>{const P=[],ring=s=>{const [f,yb,yt,w,ch]=s,h=w/2;return[[h-ch,yt],[h,yt-ch],[h,yb+ch],[h-ch,yb],[-h+ch,yb],[-h,yb+ch],[-h,yt-ch],[-h+ch,yt]].map(q=>[q[0]+x,q[1],-f])},tri=(a,b,d)=>P.push(...a,...b,...d);
  for(let i=0;i<st.length-1;i++){const A=ring(st[i]),B=ring(st[i+1]);for(let k=0;k<8;k++){const k2=(k+1)%8;tri(A[k],B[k],B[k2]);tri(A[k],B[k2],A[k2])}}
  for(const [R,fl]of[[ring(st[0]),0],[ring(st[st.length-1]),1]])for(let k=1;k<7;k++)fl?tri(R[0],R[k+1],R[k]):tri(R[0],R[k],R[k+1]);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.computeVertexNormals();add(g,c,m)};
 // hguard：中が空の八角形の被筒。側面の穴から銃身が見える
 const hguard=(f0,f1,y0,y1,w,ch,c,m,holes)=>{const L=f1-f0,fm=(f0+f1)/2,t=.0032;for(const s of[-1,1])ex([[f0,y0+ch-.001],[f1,y0+ch-.001],[f1,y1-ch+.001],[f0,y1-ch+.001]],t,c,m,s*(w/2-t/2),.0008,holes);
  for(const y of[y1-t/2,y0+t/2])bx(w-2*ch+.002,t,L,0,y,fm,c,m,0,.001);for(const sx of[-1,1])for(const sv of[-1,1])bx(ch*1.414+.002,t,L,sx*(w/2-ch/2),(sv>0?y1:y0)-sv*ch/2,fm,c,m,0,.001,-sx*sv*Math.PI/4);
  for(const f of[f0+.004,f1-.004]){for(const y of[y1-.003,y0+.003])bx(w-2*ch+.004,.007,.008,0,y,f,INK,'metal',0,.002);for(const s of[-1,1])bx(.007,y1-y0-2*ch+.004,.008,s*(w/2-.003),(y0+y1)/2,f,INK,'metal',0,.002)}};
 // 飾り：細い溝、文字に見立てた短い棒、注意書きの帯
 const line=(f0,f1,y,x,c=INK)=>{for(const s of(x<0?[-1]:x>0&&x<1?[1]:[-1,1]))bx(.0016,.0022,f1-f0,s*Math.abs(x>=1?x-1:x),y,(f0+f1)/2,c,'rubber',0,.0006)};
 const label=(f,y,x,c=INK,n=3)=>{c='#77787a';for(let i=0;i<n;i++)for(let j=0;j<5-i%2;j++)bx(.0009,.0017,.0026+(j*7+i*5)%3*.0009,x,y-i*.0034,f+j*.0052,c,'rubber',0,.0003)};
 const stripe=(f,y,x,c)=>{return;for(let i=0;i<4;i++)bx(.0012,.016,.005,x,y,f+i*.009,c,'paint',.5,.0004)};
 const slot=(f,y,l,h)=>{const r=h/2,a=[];for(let i=0;i<=6;i++){const t=Math.PI/2+i/6*Math.PI;a.push([f+r+Math.cos(t)*r,y+Math.sin(t)*r])}for(let i=0;i<=6;i++){const t=-Math.PI/2+i/6*Math.PI;a.push([f+l-r+Math.cos(t)*r,y+Math.sin(t)*r])}return a};
 const rail=(f0,f1,y,w=.021)=>{bx(w,.006,f1-f0,0,y,(f0+f1)/2,DK,'metal',0,.0015);for(let f=f0+.005;f<f1-.003;f+=.01)bx(w,.0055,.0052,0,y+.0052,f,DK,'metal',0,.0012)};
 const bolts=(y,fs,x,r=.0042)=>{for(const f of fs)for(const s of[-1,1]){cx(r,.003,s*x,y,f,MD,'steel',6);cx(r*.45,.004,s*x,y,f,INK,'metal',6)}};
 const trig=(f,y)=>{ex([[f-.036,y],[f+.05,y],[f+.05,y-.01],[f+.036,y-.04],[f+.02,y-.048],[f-.026,y-.048],[f-.036,y-.036]],.011,DK,'poly',0,.002,[[[f-.027,y-.007],[f+.04,y-.007],[f+.029,y-.036],[f+.016,y-.041],[f-.022,y-.041],[f-.027,y-.034]]]);ex([[f+.012,y-.004],[f+.018,y-.004],[f+.014,y-.022],[f+.005,y-.032],[f+.001,y-.03],[f+.008,y-.02]],.006,MD,'steel',0,.001)};
 const grip=(f,y,c=INK)=>{ex([[f-.03,y+.004],[f+.024,y],[f+.02,y-.02],[f+.012,y-.03],[f+.012,y-.06],[f+.002,y-.108],[f-.05,y-.104],[f-.058,y-.08],[f-.05,y-.03],[f-.04,y-.006]],.03,c,'rubber',0,.009);bx(.026,.008,.05,0,y-.108,f-.024,DK,'poly',-.08,.003);bx(.012,.01,.012,0,y-.006,f-.046,DK,'poly')};
 const optic=(f,c=DK,ac='#e9ae3a')=>{ // 開放型の光学照準：枠の中心が照準線
  bx(.036,.012,.084,0,sy-.04,f,c,'metal',0,.003);bx(.04,.007,.02,0,sy-.031,f-.028,INK,'metal',0,.002);for(const s of[-1,1]){ex([[f-.03,sy-.034],[f+.038,sy-.034],[f+.04,sy+.022],[f+.03,sy+.031],[f+.012,sy+.033],[f-.016,sy+.016],[f-.03,sy-.016]],.0036,c,'metal',s*.0215,.001,[[[f-.014,sy-.022],[f+.03,sy-.022],[f+.031,sy+.016],[f+.024,sy+.022],[f+.012,sy+.023],[f-.008,sy+.008]]]);cx(.0038,.003,s*.024,sy-.038,f+.03,MD,'steel',6);cx(.0038,.003,s*.024,sy-.038,f-.022,MD,'steel',6)}
  bx(.0466,.0036,.022,0,sy+.031,f+.022,c,'metal',0,.0012);bx(.0466,.004,.07,0,sy-.032,f+.004,c,'metal',0,.0015);bx(.01,.006,.012,0,sy-.028,f-.02,'#ff5a2a','glow',0,.002);cx(.006,.008,.0245,sy-.04,f-.004,ac,'paint',10);cx(.0045,.012,-.0245,sy-.04,f-.004,MD,'steel',8);bx(.03,.003,.03,0,sy+.034,f+.02,ac,'paint',0,.001)};
 const tube=(f0,f1,y,r,c='#15131a')=>{la([[r-.004,f0],[r,f0+.003],[r,f1-.003],[r-.004,f1],[r-.004,f0]],y,c,'metal');}; // 中が抜けた筒
 const muz=(f,y,r,c=INK)=>la([[r*.62,f],[r,f+.006],[r,f+.03],[r*.82,f+.034],[r*.82,f+.042],[r*1.05,f+.046],[r*1.05,f+.074],[r*.85,f+.08],[r*.55,f+.08],[r*.55,f]],y,c,'metal');
 const ringm=(f,y,x=0)=>add(new T.TorusGeometry(.008,.002,6,14),MD,'steel',mx(x,y,-f,0,Math.PI/2,0));
 const fore=(f,y)=>{ex([[f-.022,y],[f+.024,y],[f+.036,y-.02],[f+.03,y-.07],[f+.006,y-.08],[f-.006,y-.03]],.026,INK,'rubber',0,.008);bx(.03,.008,.056,0,y+.002,f,DK,'metal',0,.002)};
 const lamp=(f,y,x,c='#7fe7f0')=>{la([[.0001,f-.036],[.009,f-.034],[.0105,f+.02],[.013,f+.024],[.013,f+.036],[.0001,f+.036]],y,DK,'metal',x,16);cy(.0105,.002,x,y,f+.0365,c,'glow',16);bx(.012,.01,.02,x*.55,y,f-.01,DK,'metal',0,.002)};
 const legs=(f,y)=>{for(const s of[-1,1]){cy(.005,.19,s*.019,y,f+.105,INK,'metal',8);cy(.0065,.03,s*.019,y,f+.2,DK,'rubber',10)}bx(.05,.014,.026,0,y+.004,f,DK,'metal',0,.004);cx(.004,.054,0,y+.004,f,MD,'steel',8)};
 const stock=(f0,L,y0,c,pad=INK)=>{ // 肉抜きの銃床：f0=付け根、L=長さ
  const e=f0-L;ex([[f0,y0+.03],[e+.02,y0+.03],[e,y0+.016],[e,y0-.085],[e+.024,y0-.095],[e+.06,y0-.05],[f0,y0-.02]],.038,c,'paint',0,.009,[[[f0-.03,y0+.012],[e+.03,y0+.012],[e+.022,y0-.058],[e+.062,y0-.03],[f0-.03,y0-.008]]]);for(const s of[-1,1]){bx(.0016,.0022,L*.62,s*.0192,y0+.021,f0-L*.45,INK,'rubber',0,.0006);cx(.004,.003,s*.019,y0+.004,e+.014,MD,'steel',6)}
  ex([[e-.014,y0+.022],[e+.002,y0+.022],[e+.002,y0-.092],[e-.014,y0-.092],[e-.018,y0-.06],[e-.018,y0-.01]],.042,pad,'rubber',0,.006);bx(.03,.014,L*.5,0,y0+.036,f0-L*.55,DK,'rubber',0,.006);ringm(e+.03,y0-.08,.02)};
 const slots2=(f0,n,d,ya,yb,l,h)=>[...Array(n)].map((_,i)=>slot(f0+i*d,ya,l,h)).concat(yb===null?[]:[...Array(n)].map((_,i)=>slot(f0+i*d,yb,l,h)));
 if(id=='ar'){sy=.118;const AC='#d4492c'; // ツムジ：黒鉄の機関部に骨色の外板、朱の差し色。八角形の肉抜き被筒
  loft([[-.15,.0,.044,.036,.008],[-.128,-.004,.064,.046,.011],[.21,-.004,.064,.046,.011],[.248,.002,.056,.04,.011]],DK,'metal');
  ex([[-.112,.006],[-.112,.04],[-.096,.055],[.13,.055],[.186,.012],[.18,.006]],.054,LT,'paint',0,.003,[[[.02,.024],[.098,.024],[.098,.044],[.02,.044]]]);bx(.049,.018,.074,0,.034,.059,'#0c0b0e','steel',0,.002);bx(.003,.014,.036,.0262,.034,.045,MD,'steel',0,.001);
  ex([[.142,.055],[.2,.055],[.236,.02],[.236,.006],[.198,.006]],.054,AC,'paint',0,.003);
  loft([[-.118,-.046,.0,.036,.006],[-.02,-.066,.0,.04,.007],[.07,-.066,.0,.04,.007],[.158,-.05,.0,.038,.007],[.2,-.03,.0,.034,.006]],GR2,'poly');ex([[.06,-.01],[.158,-.01],[.168,-.052],[.062,-.074]],.05,LT,'paint',0,.004);
  rail(-.11,.23,.07);bolts(.02,[-.128,.222],.0238);bolts(-.022,[-.07,.03],.0205,.0032);line(-.1,.12,.012,.0275);label(-.09,.048,.0275);label(-.09,.048,-.0275);stripe(.15,.03,.0275,INK);stripe(.15,.03,-.0275,INK);
  ex([[-.024,-.006],[.002,-.006],[.002,-.02],[-.024,-.02]],.046,AC,'paint',0,.002);bx(.008,.005,.026,.0235,-.013,-.01,MD,'steel',0,.0015);
  hguard(.248,.58,-.03,.054,.046,.013,DK,'metal',slots2(.272,5,.06,.026,-.004,.046,.011));rail(.262,.566,.058,.018);for(const s of[-1,1])bx(.0016,.0022,.29,s*.0236,.011,.415,AC,'paint',0,.0006);
  la([[.0001,.2],[.0118,.2],[.0118,.5],[.017,.506],[.017,.54],[.0118,.546],[.0118,.66],[.0001,.66]],.012,MD,'steel');cy(.0065,.3,0,.038,.36,GR2,'metal',10);muz(.655,.012,.0195);mz=-.74;
  MAG(()=>{ex([[.075,-.06],[.14,-.05],[.15,-.1],[.166,-.15],[.188,-.2],[.132,-.224],[.112,-.17],[.094,-.115]],.027,GR2,'metal',0,.004);for(let i=0;i<3;i++)bx(.03,.0035,.05,0,-.1-i*.035,.123+i*.012,INK,'metal',.26,.001);ex([[.128,-.212],[.19,-.188],[.197,-.204],[.135,-.232]],.033,AC,'paint',0,.004);});
  trig(.02,-.064);grip(-.046,-.062);fore(.35,-.03);lamp(.48,.012,.033);
  cy(.0135,.17,0,.03,-.215,GR2,'metal',16);stock(-.2,.13,.028,LT);for(let i=0;i<4;i++)cy(.0142,.004,0,.03,-.16-i*.014,INK,'metal',16);
  bx(.004,.012,.03,-.0238,.04,-.05,'#7fe7f0','glow',0,.0015);BOLT(()=>{bx(.028,.009,.03,0,.068,-.128,INK,'metal',0,.003);for(const s of[-1,1])bx(.012,.007,.012,s*.02,.068,-.136,MD,'steel',0,.002);cx(.0055,.02,-.032,.043,.1,MD,'steel',10);bx(.012,.014,.02,-.043,.043,.1,INK,'rubber',0,.004)});ringm(.57,-.03);optic(.02)}
 if(id=='smg'){sy=.112;const AC='#e2a336'; // ミゾレ：琥珀色の外板の小型機関銃。穴あきの放熱筒、細長い弾倉、伸縮式の銃床
  loft([[-.12,.002,.04,.036,.008],[-.1,-.004,.058,.046,.011],[.17,-.004,.058,.046,.011],[.205,.0,.046,.04,.011]],DK,'metal');
  ex([[-.086,.004],[-.086,.036],[-.07,.05],[.07,.05],[.126,.008],[.12,.004]],.054,AC,'paint',0,.003,[[[-.02,.02],[.05,.02],[.05,.038],[-.02,.038]]]);bx(.049,.016,.066,0,.029,.015,'#0c0b0e','steel',0,.002);ex([[.084,.05],[.15,.05],[.19,.014],[.19,.004],[.142,.004]],.054,LT,'paint',0,.003);
  loft([[-.1,-.046,.0,.036,.006],[-.02,-.064,.0,.04,.007],[.11,-.064,.0,.04,.007],[.172,-.04,.0,.036,.006]],GR2,'poly');rail(-.09,.17,.064);bolts(.018,[-.1,.186],.0238);line(-.08,.06,.012,.0275);label(-.078,.044,.0275,INK,2);label(-.078,.044,-.0275,INK,2);stripe(.14,.026,.0275,INK);stripe(.14,.026,-.0275,INK);
  la([[.0001,.19],[.0215,.19],[.0245,.198],[.0245,.3],[.02,.31],[.0001,.31]],.014,DK,'metal');for(let i=0;i<4;i++)for(let a=0;a<8;a++)add(new T.CylinderGeometry(.0042,.0042,.003,10),'#060608','rubber',mx(Math.cos(a*.785)*.0242,.014+Math.sin(a*.785)*.0242,-(.214+i*.024),0,0,a*.785+Math.PI/2));
  la([[.0001,.3],[.0105,.3],[.0105,.37],[.016,.374],[.016,.4],[.012,.404],[.0001,.404]],.014,MD,'steel');mz=-.41;
  MAG(()=>{ex([[.062,-.06],[.108,-.06],[.116,-.15],[.122,-.25],[.076,-.25],[.07,-.15]],.026,GR2,'metal',0,.004);for(let i=0;i<5;i++)cx(.004,.029,0,-.092-i*.032,.09+i*.0015,'#c99a3c','steel',8);ex([[.071,-.244],[.127,-.244],[.13,-.262],[.069,-.262]],.032,AC,'paint',0,.004);});
  ex([[.152,-.03],[.196,-.03],[.212,-.06],[.202,-.12],[.172,-.128],[.164,-.07]],.027,INK,'rubber',0,.008);trig(.02,-.062);grip(-.044,-.06);
  for(const s of[-1,1]){cy(.0048,.19,s*.018,.034,-.205,MD,'steel',8);cy(.0072,.034,s*.018,.034,-.13,GR2,'metal',10)}ex([[-.306,.052],[-.292,.052],[-.292,-.06],[-.306,-.066],[-.32,-.04],[-.32,.03]],.05,INK,'rubber',0,.006);bx(.044,.018,.02,0,.034,-.292,GR2,'metal',0,.004);
  bx(.004,.024,.012,-.0238,.03,-.05,'#7fe7f0','glow',0,.0015);BOLT(()=>{cx(.006,.016,-.03,.036,.1,MD,'steel',10);cx(.0095,.008,-.041,.036,.1,INK,'rubber',10)});lamp(.13,-.016,-.033,'#ffb36b');ringm(-.115,.004,.022);optic(.03,INK,LT)}
 if(id=='sg'){sy=.108;const AC='#4f9a92'; // ドラム：太い銃身、肉抜きの放熱板、名前どおりの円い弾倉、側面の予備弾
  loft([[-.12,.0,.04,.04,.009],[-.1,-.008,.058,.052,.012],[.2,-.008,.058,.052,.012],[.215,-.004,.05,.046,.012]],DK,'metal');
  ex([[-.086,-.002],[-.086,.036],[-.07,.05],[.12,.05],[.176,.006],[.17,-.002]],.06,AC,'paint',0,.004);ex([[.134,.05],[.19,.05],[.2,.04],[.2,-.002],[.186,-.002]],.06,LT,'paint',0,.004);
  loft([[-.1,-.05,-.004,.04,.006],[-.02,-.064,-.004,.044,.007],[.172,-.05,-.004,.044,.007],[.19,-.03,-.004,.04,.006]],GR2,'poly');rail(-.09,.14,.064);bolts(.016,[-.1,.2],.0265);line(-.08,.1,.012,.0305,INK);label(-.076,.044,-.0305,INK,2);stripe(.14,.024,.0305,INK);stripe(.14,.024,-.0305,INK);
  la([[.0001,.2],[.0195,.2],[.0195,.6],[.023,.604],[.023,.622],[.017,.626],[.0001,.626]],.03,MD,'steel');la([[.0001,.2],[.0165,.2],[.0165,.57],[.014,.575],[.0001,.575]],-.012,GR2,'metal');
  for(const f of[.565]){ex([[f-.008,-.032],[f+.008,-.032],[f+.01,.0],[f+.008,.052],[f-.008,.052],[f-.01,.0]],.044,INK,'metal',0,.007);cx(.004,.048,0,.009,f,MD,'steel',8)}ex([[.2,-.034],[.23,-.034],[.23,.03],[.2,.03]],.046,INK,'metal',0,.007);
  hguard(.205,.52,.028,.066,.05,.011,DK,'metal',slots2(.226,6,.048,.047,null,.034,.01));bx(.006,.012,.012,0,.074,.5,'#d4492c','glow',0,.002);mz=-.635;
  BOLT(()=>{loft([[.29,-.07,-.034,.05,.012],[.31,-.08,-.03,.058,.014],[.45,-.08,-.03,.058,.014],[.475,-.066,-.034,.05,.012]],LT,'paint');for(let i=0;i<5;i++)for(const s of[-1,1])bx(.003,.026,.008,s*.0285,-.055,.33+i*.026,INK,'rubber',0,.001);bx(.03,.004,.12,0,-.0805,.38,AC,'paint',0,.001)});
  MAG(()=>{add(new T.LatheGeometry([[.0001,-.031],[.046,-.031],[.058,-.024],[.06,-.012],[.06,.012],[.058,.024],[.046,.031],[.0001,.031]].map(q=>new T.Vector2(q[0],q[1])),36),DK,'metal',mx(0,-.09,-.1,0,0,Math.PI/2));
  add(new T.LatheGeometry([[.058,-.008],[.0615,-.006],[.0615,.006],[.058,.008]].map(q=>new T.Vector2(q[0],q[1])),36),AC,'paint',mx(0,-.09,-.1,0,0,Math.PI/2));
  for(const s of[-1,1]){cx(.02,.004,s*.032,-.09,.1,MD,'steel',20);cx(.008,.006,s*.033,-.09,.1,INK,'metal',6);for(let a=0;a<6;a++)cx(.0065,.003,s*.0318,-.09+Math.sin(a*1.047)*.04,.1+Math.cos(a*1.047)*.04,'#060608','rubber',10)}});bx(.04,.03,.05,0,-.04,.1,INK,'metal',0,.004);
  trig(.0,-.062);grip(-.056,-.06);stock(-.12,.19,.012,LT);bx(.044,.02,.1,0,.03,-.2,AC,'paint',-.06,.006);
  bx(.004,.03,.124,-.0315,.02,.03,GR2,'poly',0,.0015);for(let i=0;i<4;i++){cy(.009,.046,-.041,.02,-.01+i*.027,'#d4492c','paint',12);cy(.0093,.012,-.041,.02,-.028+i*.027,'#c99a3c','steel',12)}
  bx(.004,.012,.03,.0315,.03,-.05,'#ffb36b','glow',0,.0015);optic(.02,DK,AC)}
 if(id=='dmr'){sy=.122;const AC='#3f8a82'; // カンナ：細長い肉抜きの被筒と溝を切った銃身、消音器。頬当てつきの精密銃床と二脚
  loft([[-.16,.0,.044,.034,.008],[-.136,-.004,.064,.044,.011],[.24,-.004,.064,.044,.011],[.272,.002,.054,.038,.011]],DK,'metal');
  ex([[-.12,.006],[-.12,.04],[-.104,.055],[.16,.055],[.216,.012],[.21,.006]],.052,'#e3dccf','paint',0,.003,[[[.04,.024],[.124,.024],[.124,.044],[.04,.044]]]);bx(.047,.018,.08,0,.034,.082,'#0c0b0e','steel',0,.002);ex([[.172,.055],[.23,.055],[.262,.022],[.262,.006],[.228,.006]],.052,AC,'paint',0,.003);
  loft([[-.124,-.046,.0,.034,.006],[-.02,-.066,.0,.038,.007],[.07,-.066,.0,.038,.007],[.16,-.05,.0,.036,.007],[.212,-.03,.0,.032,.006]],GR2,'poly');ex([[.068,-.01],[.156,-.01],[.162,-.052],[.072,-.07]],.048,'#e3dccf','paint',0,.004);
  rail(-.12,.26,.07);bolts(.02,[-.136,.25],.0228);line(-.108,.14,.012,.0265);label(-.1,.048,.0265);label(-.1,.048,-.0265);stripe(.178,.03,.0265,INK);stripe(.178,.03,-.0265,INK);
  hguard(.272,.68,-.026,.05,.04,.012,AC,'paint',slots2(.296,7,.054,.026,-.002,.04,.01));rail(.29,.52,.054,.017);
  la([[.0001,.24],[.0125,.24],[.0125,.8],[.0001,.8]],.012,MD,'steel');la([[.0001,.79],[.0185,.792],[.021,.8],[.021,.93],[.0165,.937],[.0001,.937]],.012,'#1b191f','metal');for(let i=0;i<5;i++)la([[.0212,.816+i*.022],[.0222,.818+i*.022],[.0222,.824+i*.022],[.0212,.826+i*.022]],.012,MD,'steel');mz=-.95;
  MAG(()=>{ex([[.082,-.058],[.14,-.05],[.146,-.11],[.152,-.18],[.094,-.186],[.088,-.11]],.027,GR2,'metal',0,.004);for(let i=0;i<3;i++)bx(.03,.0035,.05,0,-.09-i*.03,.118+i*.003,INK,'metal',.06,.001);ex([[.09,-.18],[.156,-.174],[.158,-.19],[.09,-.198]],.033,AC,'paint',0,.004);});
  trig(.02,-.064);grip(-.046,-.062);legs(.44,-.034);BOLT(()=>{cx(.0055,.02,-.031,.043,.13,MD,'steel',10);bx(.012,.014,.022,-.042,.043,.13,INK,'rubber',0,.004)});
  cy(.0135,.12,0,.03,-.2,GR2,'metal',16);stock(-.21,.15,.028,AC);bx(.034,.022,.1,0,.07,-.27,'#e3dccf','paint',0,.009);for(const s of[-1,1])cy(.004,.03,s*.012,.05,-.27,MD,'steel',8);
  bx(.004,.012,.03,-.0228,.04,-.07,'#7fe7f0','glow',0,.0015);
  tube(-.074,.046,sy,.0235);la([[.0205,.046],[.027,.056],[.029,.06],[.029,.084],[.025,.086],[.025,.058],[.0205,.05]],sy,'#15131a','metal');la([[.0235,-.074],[.027,-.07],[.027,-.052],[.0235,-.048]],sy,MD,'steel');
  for(const f of[-.045,.016]){ex([[f-.01,.076],[f+.01,.076],[f+.012,sy-.012],[f-.012,sy-.012]],.03,DK,'metal',0,.004);la([[.0237,f-.008],[.0257,f-.006],[.0257,f+.006],[.0237,f+.008]],sy,DK,'metal')}cx(.009,.016,0,sy+.03,-.014,MD,'steel',12);cx(.009,.016,.03,sy,-.014,MD,'steel',12);}
 if(id=='sr'){sy=.066;mz=-.91; // ハクロ：Poly Haven の古い小銃のモデル（assets/props の bolt_action_rifle_7_62、CC0）。弾倉だけは作ったもの
  const sc=(n,OY=-.02)=>{for(const q of PROPM.meta.bolt_action_rifle_7_62)if(n.includes(q.part)){const g=propGeo(q).toNonIndexed(),u=g.attributes.uv,k=/accesories/.test(q.mat)?110:100,gl=/glass/.test(q.mat);for(let i=0;i<u.count;i++)gl?u.setXY(i,.05,61):u.setXY(i,u.getX(i),k+clamp(u.getY(i),0,.9999));vgeo(tg,g,gl?'#0e1a22':'#ffffff',new T.Matrix4().set(0,0,1,0, 0,1,0,OY, -1,0,0,-.29, 0,0,0,1))}};
  sc(['scope','wrap','body','trigger']);BOLT(()=>sc(['bolt_a','bolt_b']));
  MAG(()=>{ex([[.048,-.07],[.124,-.064],[.126,-.122],[.05,-.13]],.026,GR2,'metal',0,.004);ex([[.046,-.124],[.13,-.117],[.13,-.13],[.046,-.138]],.031,INK,'rubber',0,.003);for(const s of[-1,1])bx(.002,.04,.012,s*.0132,-.094,.086,INK,'metal',0,.0008)})}
 if(id=='br'){sy=.138;const AC='#3f62a8',L2='#cdd2d8'; // ヒバナ：背の高い持ち手がそのまま照準台になる。藍と冷たい白、斜めの切り欠き
  loft([[-.15,.0,.044,.036,.008],[-.13,-.004,.062,.046,.011],[.2,-.004,.062,.046,.011],[.24,.002,.05,.04,.011]],DK,'metal');
  ex([[-.12,.0],[-.12,.034],[-.1,.052],[.04,.052],[.09,.02],[.09,.0]],.054,L2,'paint',0,.003);ex([[.1,.0],[.1,.02],[.056,.052],[.17,.052],[.232,.012],[.226,.0]],.054,AC,'paint',0,.003,[[[.116,.018],[.17,.018],[.146,.04],[.098,.04]]]);
  loft([[-.118,-.046,-.002,.036,.006],[-.02,-.066,-.002,.04,.007],[.08,-.066,-.002,.04,.007],[.17,-.05,-.002,.038,.007],[.21,-.03,-.002,.034,.006]],GR2,'poly');ex([[.066,-.012],[.166,-.012],[.176,-.05],[.07,-.07]],.05,L2,'paint',0,.004);
  ex([[-.1,.056],[-.078,.092],[.2,.092],[.244,.056],[.2,.056],[.176,.076],[-.05,.076],[-.066,.056]],.026,AC,'paint',0,.004);rail(-.074,.196,.094);bolts(.066,[-.08,.21],.0142,.0036);bolts(.014,[-.132,.226],.0238);line(-.11,.02,.006,.0275);label(-.1,.042,.0275);label(-.1,.042,-.0275);stripe(.19,.014,.0275,INK);stripe(.19,.014,-.0275,INK);
  hguard(.24,.5,-.03,.05,.048,.014,L2,'paint',slots2(.262,4,.058,.03,-.006,.046,.013));for(const s of[-1,1])bx(.0016,.0022,.24,s*.0246,.012,.37,AC,'paint',0,.0006);ex([[.47,-.036],[.5,-.036],[.52,-.014],[.52,.036],[.5,.056],[.47,.056]],.052,AC,'paint',0,.005);
  la([[.0001,.2],[.0118,.2],[.0118,.6],[.0001,.6]],.012,MD,'steel');for(let i=0;i<3;i++)la([[.0118,.545+i*.018],[.0162,.548+i*.018],[.0162,.556+i*.018],[.0118,.559+i*.018]],.012,DK,'metal');muz(.6,.012,.02);mz=-.685;
  MAG(()=>{ex([[.078,-.06],[.142,-.05],[.148,-.11],[.158,-.176],[.096,-.19],[.086,-.12]],.028,GR2,'metal',0,.004);for(const s of[-1,1])ex([[.094,-.08],[.128,-.075],[.138,-.155],[.106,-.162]],.003,'#c99a3c','steel',s*.0148,.0008);ex([[.092,-.178],[.164,-.164],[.168,-.182],[.096,-.198]],.034,AC,'paint',0,.004)});
  BOLT(()=>{cx(.0055,.02,-.032,.04,.06,MD,'steel',10);bx(.013,.013,.024,-.043,.04,.06,'#c99a3c','steel',0,.004)});
  trig(.02,-.064);grip(-.046,-.062);cy(.0135,.12,0,.03,-.19,GR2,'metal',16);stock(-.2,.15,.028,L2);bx(.03,.016,.09,0,.068,-.27,AC,'paint',0,.007);lamp(.4,-.012,-.036,'#7fe7f0');bx(.004,.012,.03,-.0238,.036,-.09,'#7fe7f0','glow',0,.0015);optic(.03,DK,L2)}
 if(id=='lmg'){sy=.142;const AC='#66703a'; // ナルカミ：箱形の大きな弾倉と、機関部へ上がる弾の帯。太い放熱筒と二脚、運ぶための持ち手
  loft([[-.2,-.004,.05,.044,.01],[-.176,-.012,.074,.058,.014],[.2,-.012,.074,.058,.014],[.24,-.004,.062,.05,.013]],DK,'metal');
  ex([[-.15,.0],[-.15,.044],[-.13,.064],[.03,.064],[.05,.044],[.05,.0]],.066,AC,'paint',0,.004);ex([[.066,.0],[.066,.03],[.09,.064],[.19,.064],[.226,.026],[.22,.0]],.066,LT,'paint',0,.004);
  ex([[-.13,.07],[-.12,.086],[.13,.086],[.15,.07]],.05,GR2,'metal',0,.005);rail(-.11,.1,.088);bolts(.078,[-.1,.12],.0262,.0036);bolts(.022,[-.17,.215],.0297);line(-.14,.03,.006,.0335);label(-.13,.05,.0335);label(-.13,.05,-.0335);stripe(.16,.03,-.0335,INK);
  loft([[-.13,-.056,-.01,.04,.006],[-.02,-.072,-.01,.044,.007],[.05,-.072,-.01,.044,.007],[.2,-.034,-.01,.044,.007]],GR2,'poly');
  la([[.0001,.2],[.016,.2],[.016,.7],[.0001,.7]],.022,MD,'steel');la([[.022,.235],[.03,.245],[.03,.56],[.024,.57],[.0165,.57]],.022,DK,'metal');for(let i=0;i<8;i++)for(let a=0;a<8;a++)if(a!=6)add(new T.CylinderGeometry(.0056,.0056,.003,10),'#060608','rubber',mx(Math.cos(a*.785+(i%2)*.39)*.0298,.022+Math.sin(a*.785+(i%2)*.39)*.0298,-(.272+i*.036),0,0,a*.785+(i%2)*.39+Math.PI/2));
  cy(.008,.36,0,-.02,.41,GR2,'metal',12);bx(.03,.034,.02,0,-.006,.575,INK,'metal',0,.005);la([[.013,.69],[.02,.696],[.03,.77],[.03,.785],[.024,.785],[.015,.7]],.022,INK,'metal');mz=-.79;
  ex([[.24,-.03],[.24,-.012],[.46,-.012],[.46,-.03],[.43,-.058],[.27,-.058]],.05,LT,'paint',0,.008);for(let i=0;i<5;i++)for(const s of[-1,1])bx(.003,.024,.008,s*.0252,-.036,.29+i*.03,INK,'rubber',0,.001);
  ex([[.27,.05],[.278,.078],[.296,.092],[.38,.092],[.386,.08],[.31,.079],[.296,.07],[.29,.05]],.012,GR2,'metal',-.02,.003);cy(.011,.075,-.02,.086,.345,INK,'rubber',14);legs(.5,-.04);
  MAG(()=>{ex([[.0,-.075],[.0,-.19],[.012,-.2],[.138,-.2],[.15,-.19],[.15,-.086],[.13,-.066],[.02,-.066]],.082,AC,'paint',0,.008);for(const s of[-1,1]){ex([[.018,-.092],[.018,-.18],[.132,-.18],[.132,-.092]],.003,DK,'metal',s*.0415,.001);for(let i=0;i<3;i++)bx(.0016,.0035,.09,s*.0435,-.112-i*.024,.075,LT,'paint',0,.0006)}ex([[.0,-.196],[.15,-.196],[.146,-.208],[.004,-.208]],.088,INK,'rubber',0,.004);
   for(let i=0;i<8;i++){const t=i/7,x=-.047-Math.sin(t*Math.PI)*.012+t*.012,y=-.07+t*.1;cy(.0052,.036,x,y,.086,'#c99a3c','steel',10);cy(.0036,.014,x,y,.111,'#b06a3a','steel',10,.001);bx(.004,.004,.014,x,y+.007,.08,INK,'metal',0,.001)}});
  BOLT(()=>{cx(.0065,.024,-.042,.044,.17,MD,'steel',10);bx(.016,.018,.022,-.056,.044,.17,INK,'rubber',0,.005);bx(.034,.012,.04,0,.068,-.16,MD,'steel',0,.003)});
  trig(.0,-.07);grip(-.066,-.068);loft([[-.42,-.07,.05,.04,.01],[-.4,-.08,.056,.046,.012],[-.3,-.05,.052,.044,.012],[-.19,-.012,.046,.044,.011]],GR2,'poly');ex([[-.38,.02],[-.24,.03],[-.24,.004],[-.36,-.03]],.05,LT,'paint',0,.004);ex([[-.44,.052],[-.42,.052],[-.42,-.082],[-.44,-.086],[-.448,-.05],[-.448,.02]],.05,INK,'rubber',0,.006);
  bx(.004,.012,.04,-.0298,.052,-.165,'#ffb36b','glow',0,.0015);optic(.0,DK,LT)}
 if(id=='db'){sy=.1;mz=-.45;const AC='#8e3546',WD='#6b4030'; // フタバ：横に並んだ2本の短い銃身。葡萄色の外板と木目色の先台、差し込み式の2発
  loft([[-.13,-.004,.036,.046,.01],[-.11,-.012,.056,.066,.014],[.09,-.012,.056,.072,.014],[.115,-.006,.05,.074,.012]],DK,'metal');
  ex([[-.095,-.006],[-.095,.03],[-.075,.048],[.03,.048],[.078,.012],[.072,-.006]],.076,AC,'paint',0,.004);loft([[-.1,-.052,-.008,.042,.006],[-.02,-.064,-.008,.048,.007],[.06,-.05,-.008,.05,.007],[.09,-.03,-.008,.046,.006]],GR2,'poly');
  BOLT(()=>{for(const x of[-.0195,.0195]){la([[.0145,.1],[.0182,.1],[.0182,.42],[.0198,.424],[.0198,.442],[.0145,.442],[.0145,.1]],.026,MD,'steel',x);la([[.0001,.3],[.0143,.3],[.0143,.301],[.0001,.301]],.026,'#050506','rubber',x)}
  bx(.012,.012,.32,0,.041,.27,INK,'metal',0,.003);bx(.006,.012,.01,0,.05,.43,'#ff5a2a','glow',0,.002);for(const f of[.112,.2,.33])ex([[f-.007,.0],[f+.007,.0],[f+.007,.05],[f-.007,.05]],.082,INK,'metal',0,.006);
  loft([[.118,-.038,.012,.058,.012],[.14,-.046,.014,.07,.015],[.26,-.044,.014,.068,.015],[.3,-.026,.01,.056,.012]],WD,'poly');for(let i=0;i<6;i++)for(const s of[-1,1])bx(.003,.022,.006,s*.0345,-.016,.152+i*.018,INK,'rubber',.25,.001)});
  MAG(()=>{for(const x of[-.0195,.0195]){cy(.0118,.044,x,.026,.13,'#d4492c','paint',16);cy(.0134,.012,x,.026,.105,'#c99a3c','steel',16)}});
  bx(.0045,.01,.03,-.0385,.03,-.06,'#ffb36b','glow',0,.0015);for(const x of[-.016,.016])ex([[-.122,.05],[-.104,.05],[-.104,.066],[-.118,.08],[-.134,.082],[-.126,.066]],.01,MD,'steel',x,.002);
  trig(-.005,-.062);grip(-.066,-.058);ex([[-.13,.034],[-.32,.022],[-.33,-.07],[-.3,-.084],[-.2,-.036],[-.13,-.012]],.04,WD,'poly',0,.011);ex([[-.345,.024],[-.328,.024],[-.328,-.078],[-.345,-.082]],.044,INK,'rubber',0,.006);bx(.044,.012,.03,0,.03,-.17,AC,'paint',-.06,.004);bolts(.01,[-.08,.095],.0385);rail(-.07,.05,.06);optic(-.01,DK,AC)}
 if(id=='rv'){sy=.106;const AC='#b9843c'; // シキミ：六角の太い銃身と、1発ごとに回る弾倉。真鍮色の枠と黒い握り
  loft([[-.062,.002,.046,.026,.006],[-.05,-.006,.062,.034,.008],[-.006,-.006,.062,.034,.008]],DK,'metal');bx(.03,.012,.085,0,.0635,.03,DK,'metal',0,.003);bx(.026,.012,.09,0,-.009,.03,DK,'metal',0,.003);loft([[.064,-.012,.068,.034,.008],[.09,-.01,.068,.036,.01],[.1,-.006,.066,.036,.01]],DK,'metal');
  loft([[.095,.012,.068,.034,.01],[.28,.012,.066,.032,.01],[.29,.016,.062,.026,.008]],'#3a3842','metal');ex([[.1,-.012],[.1,.01],[.27,.01],[.262,-.002],[.2,-.016]],.026,AC,'paint',0,.004);for(let i=0;i<4;i++)for(const s of[-1,1])bx(.003,.01,.026,s*.0165,.052,.125+i*.04,'#060608','rubber',0,.001);la([[.0001,.27],[.0105,.27],[.0105,.302],[.0085,.305],[.0001,.305]],.042,MD,'steel');cy(.0082,.002,0,.042,.305,'#050506','rubber',18);mz=-.31;
  ex([[-.052,.004],[-.052,.05],[-.012,.056],[-.012,.004]],.04,AC,'paint',0,.004);line(-.046,-.016,.028,.0208,INK);label(.14,.034,.0175,INK,2);label(.14,.034,-.0175,INK,2);bolts(-.002,[-.03,.082],.0182,.0034);bx(.0045,.008,.03,-.0182,.024,.2,'#7fe7f0','glow',0,.0015);
  MAG(()=>{la([[.0001,-.002],[.027,-.002],[.029,.002],[.029,.05],[.026,.058],[.0001,.058]],.03,MD,'steel',0,36);for(let a=0;a<6;a++){const c=Math.cos(a*1.047+.52),q=Math.sin(a*1.047+.52);cy(.0068,.003,c*.0185,.03+q*.0185,-.0025,'#c99a3c','steel',12);cy(.0066,.002,c*.0185,.03+q*.0185,.0585,'#0a0a0c','rubber',12);const c2=Math.cos(a*1.047),q2=Math.sin(a*1.047);add(rbox(.009,.005,.034,.002),INK,'rubber',mx(c2*.0278,.03+q2*.0278,-.034,0,0,a*1.047+Math.PI/2))}});
  BOLT(()=>{ex([[-.064,.04],[-.052,.044],[-.052,.066],[-.066,.082],[-.082,.08],[-.072,.066]],.011,MD,'steel',0,.002)});
  ex([[-.022,-.008],[.056,-.008],[.05,-.036],[.034,-.046],[-.008,-.046],[-.022,-.036]],.01,DK,'metal',0,.002,[[[-.014,-.013],[.048,-.013],[.042,-.033],[.03,-.04],[-.006,-.04],[-.014,-.033]]]);ex([[.014,-.01],[.02,-.01],[.016,-.026],[.006,-.036],[.002,-.033],[.01,-.024]],.006,MD,'steel',0,.001);
  ex([[-.062,.012],[-.012,-.008],[-.02,-.034],[-.026,-.074],[-.036,-.118],[-.088,-.108],[-.092,-.09],[-.076,-.04],[-.074,-.004]],.03,INK,'rubber',0,.009);for(const s of[-1,1])ex([[-.056,-.03],[-.034,-.036],[-.042,-.082],[-.07,-.078]],.003,AC,'steel',s*.0205,.001);bx(.03,.007,.054,0,-.117,-.063,AC,'paint',-.17,.003);
  rail(-.04,.1,.07);optic(.02,DK,AC)}
 if(id=='rg'){sy=.136;const AC='#6a5cc4',GL='#6fe6ff'; // イナズマ：上下2本の軌条の間に、光る線輪が並ぶ。白い機関部に菫色
  loft([[-.16,-.002,.05,.04,.01],[-.14,-.01,.07,.056,.014],[.2,-.01,.07,.056,.014],[.235,-.006,.064,.05,.014]],DK,'metal');
  ex([[-.12,-.002],[-.12,.04],[-.098,.06],[.12,.06],[.2,.02],[.2,-.002]],.064,'#e6e4ea','paint',0,.004,[[[-.02,.016],[.1,.016],[.076,.042],[-.02,.042]]]);bx(.0585,.02,.09,0,.029,.035,GL,'glow',0,.003);for(let i=0;i<5;i++)bx(.0645,.028,.006,0,.029,.0+i*.02,INK,'metal',0,.001);ex([[.134,.06],[.2,.06],[.23,.04],[.23,.0],[.214,.0],[.214,.026]],.064,AC,'paint',0,.004);
  loft([[-.124,-.05,-.008,.038,.006],[-.02,-.068,-.008,.042,.007],[.08,-.068,-.008,.042,.007],[.2,-.034,-.008,.04,.006]],GR2,'poly');rail(-.11,.18,.076);bolts(.012,[-.14,.215],.0287);line(-.11,.12,.008,.0325);label(-.105,.05,.0325);label(-.105,.05,-.0325);
  for(const y of[.058,-.012]){const u=y>0?1:-1;ex([[.23,y-.012],[.23,y+.012],[.7,y+.01*u+.006],[.74,y+(u>0?.0:.006)],[.74,y-(u>0?.006:.0)],[.7,y+.01*u-.006]],.03,'#e6e4ea','paint',0,.005);bx(.012,.005,.47,0,y-u*.0125,.475,'#b87a4a','steel',0,.001);bx(.0315,.004,.3,0,y,.42,AC,'paint',0,.001)}
  for(let i=0;i<6;i++){const f=.285+i*.066;add(new T.TorusGeometry(.024,.0062,8,24),i%2?DK:'#b87a4a','steel',mx(0,.023,-f));add(new T.TorusGeometry(.0245,.0028,6,24),GL,'glow',mx(0,.023,-f-.012))}cy(.0052,.46,0,.023,.46,GL,'glow',10);
  for(const f of[.25,.68])ex([[f-.01,-.03],[f+.01,-.03],[f+.012,.0],[f+.012,.046],[f+.01,.076],[f-.01,.076],[f-.012,.046],[f-.012,.0]],.036,DK,'metal',0,.005,[[[f-.004,.008],[f+.004,.008],[f+.004,.038],[f-.004,.038]]]);mz=-.76;
  ex([[.26,-.03],[.4,-.03],[.41,-.046],[.38,-.062],[.28,-.062],[.25,-.046]],.042,INK,'rubber',0,.008);
  MAG(()=>{cy(.021,.12,0,-.1,.12,GL,'glow',22);for(const f of[.056,.12,.184])cy(.025,.014,0,-.1,f,DK,'metal',22);for(const x of[-1,1])bx(.006,.012,.13,x*.022,-.1,.12,'#e6e4ea','paint',0,.002);bx(.03,.03,.05,0,-.072,.12,DK,'metal',0,.004)});
  BOLT(()=>{for(const s of[-1,1])bx(.01,.02,.05,s*.0245,.076,-.1,AC,'paint',0,.004)});
  trig(.02,-.066);grip(-.046,-.064);cy(.0145,.1,0,.03,-.19,GR2,'metal',16);stock(-.2,.15,.03,'#e6e4ea');bx(.034,.016,.09,0,.07,-.27,AC,'paint',0,.007);optic(.0,DK,'#e6e4ea')}
 return{o,mg,bt,mz,sy}}
// リボルバーの早込め器：弾6発と、うしろのつまみ
const loaderG=(()=>{const o=newAcc();for(let a=0;a<6;a++){const x=Math.cos(a*1.047+.52)*.0185,y=Math.sin(a*1.047+.52)*.0185;vgeo(o,cyl(.0062,.032,12),'#c99a3c',mx(x,y,-.016,-Math.PI/2));vgeo(o,cyl(.0058,.012,12,.003),'#8a5a3a',mx(x,y,-.038,-Math.PI/2))}vgeo(o,cyl(.027,.012,20),'#25222a',mx(0,0,.006,-Math.PI/2));vgeo(o,cyl(.011,.022,14),'#d9d2c7',mx(0,0,.022,-Math.PI/2));return bake(o)})();
const GUNS={};for(const k in WEAPONS){const g=gunModel(k);if(k=='rv'){for(const a of[g.o,g.mg,g.bt])for(let i=1;i<a.p.length;i+=3)a.p[i]-=.052;g.sy-=.052} // リボルバーは握りの高さをほかの銃にそろえる
 const all=newAcc();for(const q in all)all[q]=g.o[q].concat(g.mg[q],g.bt[q]);GUNS[k]={geo:bake(all),body:bake(g.o),mag:bake(g.mg),bolt:bake(g.bt),mz:g.mz,sy:g.sy}}
const charM=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.18,envMapIntensity:.7});
// 細部を描くシェーダーの共通部品：乱数、でこぼこの陰影（高さ h の変化から面の向きを傾ける）
const GLSL_LIB=`
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 bumpN(vec3 N,float h){vec3 P=-vViewPosition,dx=dFdx(P),dy=dFdy(P);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);return normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2));}`;
const detail=(m,vert,frag)=>{m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vert[0]).replace('#include <begin_vertex>','#include <begin_vertex>\n'+vert[1]);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL_LIB+frag[0]).replace('#include <color_fragment>','#include <color_fragment>\n'+frag[1]).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(dR,.04,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(dM,0.,1.);')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(frag[3]||'')+'normal=bumpN(normal,dH);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(frag[2]||'')+'totalEmissiveRadiance+=dE;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular/=1.+reflectedLight.directSpecular*1.8;');if(m.userData.uni)Object.assign(s.uniforms,m.userData.uni)}};
// 銃の材質。種類ごとに描き分ける：樹脂（梨地）、塗装（角の剥げ）、金属（ヘアライン）、握り（滑り止めの粒）、ガラス、発光、木目、絵つきの小銃モデル（10=小銃 11=照準鏡と布）。
// 手あか、擦り傷、ほこりは、実写の金属の絵（metal_r、metal_d）を3方向から投影して乗せる
const gunM=new T.MeshStandardMaterial({vertexColors:true,envMapIntensity:1.1,side:T.DoubleSide});
{const g=(k,s)=>{const t=TX(k,s);t.flipY=false;return t},v=k=>({value:k});gunM.userData.uni={gS:v(TX('metal_r')),gA:v(TX('metal_d')),rD:v(g('bolt_action_rifle_7_62_d',1)),rN:v(g('bolt_action_rifle_7_62_n')),rR:v(g('bolt_action_rifle_7_62_r')),bD:v(g('bolt_action_rifle_7_62_b_d',1)),bN:v(g('bolt_action_rifle_7_62_b_n'))}}
detail(gunM,['varying vec3 vOb,vNb;varying vec2 vPm;','vOb=position;vNb=normal;vPm=uv;'],[`varying vec3 vOb,vNb;varying vec2 vPm;uniform sampler2D gS,gA,rD,rN,rR,bD,bN;
vec3 tri3(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}`,`
vec3 p=vOb,nb=normalize(vNb);float kind=floor(vPm.y/10.+.001),dM=vPm.y-kind*10.,dR=vPm.x,dH=0.,fw=length(fwidth(p))+1e-6,near=smoothstep(.004,.0007,fw);vec3 dE=vec3(0.);vec2 su=vPm;
vec3 bw=pow(abs(nb),vec3(4.));bw/=bw.x+bw.y+bw.z;float cv=smoothstep(.4,.95,length(fwidth(nb))/fw*.0028),sm=0.,wear=0.;
if(kind<9.5){vec3 s0=tri3(gS,p*4.3,bw),s1=tri3(gS,p.zxy*1.3+.37,bw),a0=tri3(gA,p*2.1+.13,bw);sm=(s0.g-.5)*.7+(s1.g-.5)*.6;float ch=n21(p.zy*210.)*.6+n21(p.zy*52.+p.x*40.)*.5;wear=cv*smoothstep(.38,.72,ch+sm*.8);
if(kind<.5){float g=n21(p.zy*2600.)+n21(p.xy*2600.);dH+=g*.00005*near;dR=dR*.92+sm*.45;diffuseColor.rgb*=.75+a0.g*.5+sm*.4;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.012,wear*.7);}
else if(kind<1.5){float g=n21(p.zy*1900.)+n21(p.xy*1900.);dH+=g*.00003*near;dR=.55+sm*.75;dM=.12;float gr=n21(p.zy*34.)*.6+n21(p.xy*90.+p.z*70.)*.4,sc=smoothstep(.62,.9,n21(vec2(p.z*24.+p.y*60.,p.y*900.-p.z*260.)))*smoothstep(.55,.75,n21(p.zy*26.+9.));diffuseColor.rgb*=(.62+a0.g*.5+sm*.35)*(.8+.34*gr);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.8+.03,sc*.55*near);dR-=sc*.15;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.295,.29),wear*.85);dM=mix(dM,.95,wear*.85);dR=mix(dR,.34,wear*.6);}
else if(kind<3.5){float st=mix(n21(vec2(p.z*40.,p.y*1800.+p.x*1800.)),.5,smoothstep(.2,.5,abs(nb.z)));dH+=st*.000012*near;dR=(kind<2.5?.42:.3)+sm*.5+(st-.5)*.08;dM=.92;diffuseColor.rgb*=1.1+a0.g*.7+sm*.6;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.41,.40),wear*(kind<2.5?.7:.25));}
else if(kind<4.5){vec2 g=fract(vec2(p.z+p.y*.5,p.y)/.0036)-.5;float d=smoothstep(.4,.15,length(g))*near*step(.5,abs(nb.x));dH+=d*.0005;dR=.86+sm*.2;diffuseColor.rgb*=.95+.3*d+a0.g*.3;}
else if(kind<5.5){dE=diffuseColor.rgb*2.6;dR=.4;dM=0.;}
else if(kind<6.5){dR=.04;dM=1.;diffuseColor.rgb=vec3(.03,.05,.07);}
else{vec2 g=vec2(p.z*3.+n21(p.zy*vec2(9.,30.))*.25,p.y*46.+p.x*20.);float r=n21(g*vec2(4.,3.)),f=n21(vec2(p.z*90.,(p.y+p.x*.6)*1500.));diffuseColor.rgb*=mix(.42,1.25,r)*(.78+.4*f)*(.85+a0.g*.3);dR=.42+sm*.5+f*.08;dM=0.;dH+=f*.00004*near;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,cv*.5);}}
else{su=vec2(vPm.x,vPm.y-kind*10.);if(kind<10.5){vec3 r=texture2D(rR,su).rgb;diffuseColor.rgb=texture2D(rD,su).rgb*1.12;dR=r.g;dM=r.b;}else{diffuseColor.rgb=texture2D(bD,su).rgb*1.12;dR=.62;dM=.25;}}`,`if(kind>5.5&&kind<6.5){float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);dE+=vec3(.10,.28,.42)*(.04+f*.4);}`,
`if(kind>9.5){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(su),s1=dFdy(su);vec3 Tn=q0*s1.t-q1*s0.t,Bn=q1*s0.s-q0*s1.s;float d=max(dot(Tn,Tn),dot(Bn,Bn));vec3 t=(kind<10.5?texture2D(rN,su):texture2D(bN,su)).xyz*2.-1.;t.y=-t.y;if(d>0.){float k=inversesqrt(d)*(gl_FrontFacing?1.:-1.);normal=normalize(Tn*k*t.x+Bn*k*t.y+normal*t.z);}}`]);
const xrayM=new T.MeshBasicMaterial({color:0xff4b2e,transparent:true,opacity:.6,depthFunc:T.GreaterDepth,depthWrite:false,fog:false});
// 壁の向こうだけを光らせる：奥行きを0.6m手前にずらして比べるので、自分の腕や装備の裏側は光らない
xrayM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 xq=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.6/length(mvPosition.xyz),.5)),1.);gl_Position.z=xq.z/xq.w*gl_Position.w;}')};
// 体の材質。肌、髪、目は絵の色のまま。服は灰色の絵に、色（uK）と迷彩を掛ける。装備は絵を使わず、くり返しの座標から織り目と帯を描く。
// 種類(kd)は tools/make_people.py の KINDS の番号。14=光る部品 15=鉄 はゲーム側で足す
const BODY_LIB=`uniform vec3 uT,uK[16],uC[3];uniform sampler2D uD,uN;varying vec3 vOb,vN;varying vec2 vU;varying float vK;
float cam(vec3 p,float s){vec2 a=vec2(p.x+p.z*.7,p.y*1.5+p.z*.4)*s;return n21(a+n21(a*2.3)*1.6)*.7+n21(a*3.1+7.)*.3;}`;
const BODY_FRAG=`
vec3 p=vOb;float kind=floor(vK+.5),dR=.8,dM=0.,dH=0.,fw=length(fwidth(p))+1e-6,near=smoothstep(.006,.0012,fw),tn=0.;vec3 dE=vec3(0.),col;
bool gr=kind>8.5&&kind<11.5||kind>12.5;vec4 tx=gr?vec4(1.):texture2D(uD,vU);if(kind>2.5&&kind<6.5&&tx.a<(kind>4.5?.32:.42))discard;
vec3 K=uK[int(kind)];float L=tx.g,dirt=n21(vec2(p.x+p.z,p.y)*9.)*.6+n21(vec2(p.x-p.z,p.y)*31.)*.4;
if(kind<.5){col=tx.rgb*K;float n=n21(p.xy*900.+p.z*700.);dR=.46+(n-.5)*.16*near+dirt*.1;dH+=n*.00008*near+dot(tx.rgb,vec3(.33))*.0006*near;}
else if(kind<1.5||kind>11.5&&kind<12.5){float c=cam(p,15.),c2=cam(p.zyx+3.7,24.);vec3 cc=c>.58?uC[0]:c<.41?uC[1]:K;cc=mix(cc,uC[2],step(.64,c2)*.9);cc*=.93+.14*n21(vec2(p.x+p.z,p.y)*420.);col=cc*(L*1.5+.05);vec2 g=vec2(p.x+p.z*.8,p.y)*900.;dH+=sin(g.x)*sin(g.y)*.00008*near+L*.0016*near;tn=1.;dR=.86;}
else if(kind<2.5){col=K*(L*2.+.1);dR=.62;dH+=L*.0012*near;tn=1.;}
else if(kind<3.5){col=tx.rgb;dR=.48;dH+=L*.001*near;}
else if(kind<4.5){col=tx.rgb*.8;dR=.08;}
else if(kind<6.5){col=tx.rgb;dR=.8;}
else if(kind<7.5){float n=n21(p.xy*1400.+p.z*900.),pd=smoothstep(.25,-.2,vN.y),w=sin((p.x+p.z)*1700.)*sin((p.z-p.x)*1700.);col=K*mix(.95+.12*w*near,.55+.25*n21(p.xz*90.),pd)*(.82+.3*n21(p.xz*46.));dH+=mix(w*.00005,n*.00012,pd)*near;dR=mix(.86,.6,pd);}
else if(kind<8.5){float r=sin((p.x+p.z)*1500.);col=K*(.92+.12*r*near);dH+=r*.00006*near;dR=.82;}
else if(kind<9.5||kind>12.5&&kind<13.5){vec2 u=(vU-.5)*40.;float w=sin(u.x*52.)*sin(u.y*52.);dH+=w*.00006*near;float rw=kind<10.?smoothstep(.36,.3,abs(fract(u.y*.5)-.5)):0.,st=smoothstep(.06,.03,abs(fract(u.x*.66)-.5))*rw;
 dH+=rw*.0011*near-st*.0006*near;col=K*(.9+.13*w*near)*(1.-rw*.12)*(1.-st*.35);dR=.88;}
else if(kind<10.5){float n=n21(p.xy*700.+p.z*500.);col=K*(.9+.2*n);dR=.5+n*.12;}
else if(kind<11.5){float w=sin((p.x+p.z)*900.)*sin(p.y*900.);col=K*(.92+.1*w*near);dR=.8;dE=K*.3;}
else if(kind<14.5){col=K;dE=K*2.6;dR=.4;}
else{col=K;dR=.34;dM=.95;}
if(kind>.5&&kind<2.5||kind>7.5&&kind<14.){float hi=smoothstep(.5,.0,p.y),fd=n21(vec2(p.x+p.z,p.y)*70.)*.5+n21(vec2(p.x-p.z,p.y)*160.)*.5;col*=.86+.26*dirt;col=mix(col,vec3(.36,.32,.27),clamp((hi*.75+.1)*smoothstep(.25,.95,dirt*.5+fd*.5+hi*.25),0.,.6));}
if(kind>.5&&kind<1.5||kind>11.5&&kind<12.5||kind>7.5&&kind<8.5){float nf=smoothstep(.012,.002,fw);vec2 w=vec2(n21(p.xy*19.+p.z*11.),n21(p.yz*17.+p.x*13.));float fo=n21(vec2(p.y*34.+w.x*3.,(p.x+p.z)*15.+w.y*4.))*.65+n21(vec2(p.y*21.-w.y*4.,(p.x-p.z)*46.+w.x*3.))*.35;dH+=fo*(kind>7.5&&kind<8.5?.0014:.0046)*nf;col*=mix(1.,.78+.42*fo,nf*.6);}
diffuseColor.rgb=col;`;
const BODYM={},BODYT={},bodyTx=(k,srgb)=>BODYT[k]||(BODYT[k]=TX(k,srgb,false));   // tag='v' は一人称の腕用（絵は共通）
const bodyMat=(team,cls,tag='')=>BODYM[team+cls+tag]||(BODYM[team+cls+tag]=(()=>{const m=new T.MeshStandardMaterial({roughness:.7,metalness:0,envMapIntensity:.9,side:T.DoubleSide}),c=x=>new T.Color(x),TC=TEAMC(team),W=WEAR[cls],kc=[W.skin||'#ffffff',W.top[team],W.shoes,'#fff','#fff','#fff','#fff',W.glove,W.inner,W.vest,'#17181a',TC[0],W.pants[team],W.pouch||W.vest,'#'+c(CLASSES[cls].col).getHexString(),'#8d8f90'];
 m.userData.uni={uT:{value:c(TC[0])},uK:{value:kc.map(c)},uC:{value:W.camo[team].map(c)},uD:{value:bodyTx(cls+'_d',true)},uN:{value:bodyTx(cls+'_n',false)}};
 // 輪郭に沿ってごく薄く光らせる：背景から浮かせ、チームの色も少し乗せる。肌は光が透けたように赤みを足す
 detail(m,['attribute float kd;varying vec3 vOb,vN;varying vec2 vU;varying float vK;','vOb=position;vN=normal;vU=uv;vK=kd;'],[BODY_LIB,BODY_FRAG,`{float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.4);dE+=mix(vec3(.5,.55,.6),uT*1.6,.6)*f*(uT.r>uT.b?.24:.15);if(kind<.5)dE+=vec3(.45,.11,.05)*diffuseColor.rgb*(f*1.2+.12);}`,
  `if(tn>.5){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);vec3 Tn=q0*s1.t-q1*s0.t,Bn=q1*s0.s-q0*s1.s;float d=max(dot(Tn,Tn),dot(Bn,Bn));vec3 t=texture2D(uN,vU).xyz*2.-1.;if(d>0.){float k=inversesqrt(d)*(gl_FrontFacing?1.:-1.);normal=normalize(Tn*k*t.x+Bn*k*t.y+normal*t.z);}}`]);return m})());

/* ===== 人の体（assets/model。人のモデルと、実際の人の動きをもとにしたアニメーション） ===== */
const BM=window.SALT_MODEL.meta,BB=(()=>{const s=atob(window.SALT_MODEL.bin),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);return u.buffer})();
const bin=(C,o,n)=>new C(BB.slice(o,o+n*C.BYTES_PER_ELEMENT));
const NBONE=BM.bones.length,FPS=BM.fps,NB=BM.body.length,boneI=n=>BM.bones.findIndex(b=>b.n==n),slot=n=>BM.body.indexOf(boneI(n)),PAR=BM.body.map(bi=>BM.body.indexOf(BM.bones[bi].p));
const REST=bin(Float32Array,BM.rest,NBONE*7),GRIP=bin(Float32Array,BM.grip,BM.fingers.length*4),IDM=new T.Matrix4();
// 動きの原データはZが上で手前向き。ゲームはYが上で-Zが前
const CM=new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1),CQ=new T.Quaternion().setFromRotationMatrix(CM);
const INV=[...Array(NBONE)].map((_,i)=>new T.Matrix4().fromArray(bin(Float32Array,BM.inv+i*64,16)));
const BINDP=[],BINDQ=[];for(let i=0;i<NBONE;i++){const w=CM.clone().multiply(INV[i].clone().invert()),p=V(),q=new T.Quaternion();w.decompose(p,q,V());BINDP.push(p);BINDQ.push(q)}
for(const k in BM.clips){const c=BM.clips[k];c.Q=bin(Int16Array,c.q,c.n*NB*4);c.P=bin(Float32Array,c.p,c.n*3);c.T=(c.n-1)/FPS}
// 足が滑らない速さ（m/秒）。原データの足の動きから測った値
const GAIT={walk:.8,jog:4.3,sprint:6.5,sneak:.78};
const CHAIN=[['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r'],['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r']];
// 役割ごとの体格（RIGS）。骨の向きは動きの原データのまま、関節の位置だけをその人の体に合わせてある。
// だから同じ動きを、腕や脚の長さが違う体でもそのまま再生できる。座標はゲームの向き（Yが上、-Zが前）
const RIGS={};for(const c in BM.chars){const d=BM.chars[c],J=bin(Float32Array,d.joints,NBONE*3),jp=i=>V(J[i*3],J[i*3+1],J[i*3+2]),q=bin(Int16Array,d.pos,d.nv*3),pos=new Float32Array(d.nv*3);for(let i=0;i<pos.length;i++)pos[i]=d.lo[i%3]+(q[i]+32768)/65535*(d.hi[i%3]-d.lo[i%3]);
 const loc=BM.bones.map((b,i)=>b.p<0?V():jp(i).sub(jp(b.p)).applyQuaternion(BINDQ[b.p].clone().invert())),inv=BM.bones.map((b,i)=>new T.Matrix4().compose(jp(i),BINDQ[i],V(1,1,1)).invert());
 const BP=BM.body.map(jp),BAX=BM.body.map((bi,k)=>{const ch=PAR.indexOf(k);return ch<0?V(0,1,0):BP[ch].clone().sub(BP[k]).normalize()});for(const [k,ch]of CHAIN)BAX[slot(k)].copy(BP[slot(ch)]).sub(BP[slot(k)]).normalize();
 RIGS[c]={d,pos,qpos:q,skin:bin(Uint8Array,d.skin,d.nv*4),wgt:bin(Uint8Array,d.wgt,d.nv*4),nor:bin(Int8Array,d.nor,d.nv*4),uv:bin(Uint16Array,d.uv,d.nv*2),kind:bin(Uint8Array,d.kind,d.nv),lod:d.lod.map(l=>bin(Uint16Array,l[0],l[1])),idx:bin(Uint16Array,d.idx,d.ni),loc,inv,jp,LP:BM.body.map(bi=>loc[bi]),BP,BAX,k:d.k,reach:(BP[slot('lowerarm_l')].distanceTo(BP[slot('upperarm_l')])+BP[slot('hand_l')].distanceTo(BP[slot('lowerarm_l')]))/.55}}
const TEAMC=t=>t?['#c8341a','#6f241b','#e2573a']:['#0e93a2','#125863','#3fb8c4'];
// 服と装備の色。[青緑チーム, 朱チーム] の順。落ち着いた色にして、敵味方は服の色味、腕章、胸と背中の章で見分ける
const WEAR={hayate:{top:['#34494e','#6a4233'],pants:['#34383a','#3a3431'],camo:[['#50666a','#26363a','#1b2224'],['#935845','#4c2c23','#261c19']],inner:'#1d1f22',glove:'#34332f',vest:'#2b2d2f',shoes:'#2a2623'},
 mihari:{top:['#3d4f4e','#6e4a38'],pants:['#5a5a48','#66593f'],camo:[['#66766f','#2b3c3b','#232a27'],['#a0705a','#573527','#332820']],inner:'#2b2d2a',glove:'#5a4e3a',vest:'#6d6148',pouch:'#5f543e',shoes:'#4a3f30'},
 iwato:{top:['#374c4c','#684234'],pants:['#3f4436','#4a4132'],camo:[['#54696a','#243636','#1b2423'],['#925b47','#4b2d24','#2b201a']],inner:'#1f2021',glove:'#3d3a2c',vest:'#40453a',pouch:'#383d33',shoes:'#2c2824',skin:'#ffffff'}};
function charGeo(team,cls){const R=RIGS[cls];if(R.geo)return R.geo;const n0=R.d.nv,P=[...R.pos],N=[],U=[],K=[...R.kind],SI=[...R.skin],SW=[...R.wgt],EX=[];for(let i=0;i<n0;i++){N.push(R.nor[i*4]/127,R.nor[i*4+1]/127,R.nor[i*4+2]/127);U.push(R.uv[i*2]/65535,R.uv[i*2+1]/65535)}
 // 能力に関わる装備：ひとつの骨にだけ付く固い部品。座標は、両腕を横に広げた姿勢での位置。関節の位置は体格ごとに違うので、J('骨の名前') を基準に置く
 const KN={hard:10,patch:11,cloth:13,glow:14,steel:15},J=n=>R.jp(boneI(n));
 const put=(bone,g,m,o,x,y,z,rx=0,ry=0,rz=0)=>{g.applyMatrix4(mx(o.x+x,o.y+y,o.z+z,rx,ry,rz));const b=P.length/3,bi=boneI(bone),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));U.push(.5,.5);K.push(KN[m]);SI.push(bi,0,0,0);SW.push(255,0,0,0)}if(g.index)for(const i of g.index.array)EX.push(b+i);else for(let i=0;i<p.count;i++)EX.push(b+i)};
 GEAR[cls](put,J);
 const A={position:new T.Float32BufferAttribute(P,3),normal:new T.Float32BufferAttribute(N,3),uv:new T.Float32BufferAttribute(U,2),kd:new T.BufferAttribute(new Uint8Array(K),1),skinIndex:new T.Uint8BufferAttribute(SI,4),skinWeight:new T.BufferAttribute(new Uint8Array(SW),4,true)};
 // 近い順に3段階の細かさ。頂点は共通で、三角形の選び方だけが違う
 R.geo=[R.idx,...R.lod].map(ix=>{const g=new T.BufferGeometry();for(const k in A)g.setAttribute(k,A[k]);g.setIndex(new T.BufferAttribute(new Uint16Array([...ix,...EX]),1));return g});return R.geo}
// 役割ごとの小さな装備。人の姿が主役なので、能力に関わるものを1つか2つだけ付ける
const GEAR={
 // ハヤテ：左の前腕にフックの射出機
 hayate(put,J){const o=J('lowerarm_l').lerp(J('hand_l'),.55);put('lowerarm_l',rbox(.12,.03,.05,.008),'hard',o,0,.036,0);put('lowerarm_l',cyl(.011,.13,12),'steel',o,-.02,.056,0,0,0,Math.PI/2);put('lowerarm_l',new T.ConeGeometry(.011,.04,8),'steel',o,-.1,.056,0,0,0,Math.PI/2);put('lowerarm_l',rbox(.02,.004,.02,.001),'glow',o,.035,.053,0);
  for(const x of[-.045,.045])put('lowerarm_l',cyl(.0385,.016,20,.0365),'hard',o,x,-.002,0,0,0,Math.PI/2)},
 // ミハリ：背負い袋に探知機のアンテナと受信機
 mihari(put,J){const o=J('spine_03');put('spine_03',cyl(.004,.42,6),'hard',o,.1,.26,.2,-.08);put('spine_03',cyl(.0075,.05,8),'hard',o,.1,.47,.183,-.08);
  put('spine_03',rbox(.1,.07,.03,.006),'hard',o,-.02,.08,.255);put('spine_03',cyl(.013,.012,16),'steel',o,-.05,.09,.272,Math.PI/2);put('spine_03',rbox(.03,.012,.004,.001),'glow',o,.0,.09,.271)},
 // イワト：背中に防壁の発生機、両肩に当て板
 iwato(put,J){const o=J('spine_03');put('spine_03',rbox(.24,.2,.07,.012),'hard',o,0,.04,.2);put('spine_03',rbox(.12,.03,.01,.003),'patch',o,0,.1,.236);
  for(const s of[-1,1]){put('spine_03',cyl(.028,.14,16),'steel',o,s*.075,.02,.235);for(const y of[-.045,.045])put('spine_03',cyl(.031,.014,16),'hard',o,s*.075,.02+y,.235);put('spine_03',cyl(.029,.006,16),'glow',o,s*.075,.02,.235);
   const b=s<0?'upperarm_l':'upperarm_r',u=J(b);put(b,rbox(.13,.03,.14,.01),'cloth',u,s*Math.sign(-J('upperarm_l').x)*.045,.062,0,0,0,s*Math.sign(-J('upperarm_l').x)*-.22)}}};
function makeChar(a){const R=RIGS[a.cls],lod=charGeo(a.team,a.cls),geo=lod[0],mat=bodyMat(a.team,a.cls),m={lod,root:new T.Group(),x:[],ph:rnd(1),tw:0,air:0,sl:0,low:0,back:false,lq:null};
 const bones=BM.bones.map((b,i)=>{const o=new T.Bone();o.position.copy(R.loc[i]);o.quaternion.fromArray(REST,i*7+3);return o});BM.bones.forEach((b,i)=>{if(b.p>=0)bones[b.p].add(bones[i])});BM.fingers.forEach((bi,j)=>{const n=BM.bones[bi].n;if(n.endsWith('_l')){const r=BM.fingers.indexOf(boneI(n.slice(0,-1)+'r'))*4;bones[bi].quaternion.set(GRIP[r],-GRIP[r+1],-GRIP[r+2],GRIP[r+3])}else bones[bi].quaternion.fromArray(GRIP,j*4)});
 const arm=new T.Group();arm.matrixAutoUpdate=false;arm.matrix.copy(CM);arm.add(bones[0]);m.root.add(arm);const sk=new T.Skeleton(bones,R.inv);m.bones=BM.body.map(i=>bones[i]);
 const skin=mat=>{const s=new T.SkinnedMesh(geo,mat);s.bind(sk,IDM);s.frustumCulled=false;m.root.add(s);return s};m.body=skin(mat);m.body.castShadow=m.body.receiveShadow=true;const xr=skin(xrayM);m.xr=xr;xr.visible=false;xr.renderOrder=5;m.x.push(xr);
 m.gun=new T.Mesh(GUNS[a.w[0].id].geo,gunM);m.gun.castShadow=true;const gx=new T.Mesh(m.gun.geometry,xrayM);gx.visible=false;gx.renderOrder=5;m.gun.add(gx);m.x.push(gx);m.root.add(m.gun);
 if(!a.team&&!a.me){const s=new T.Sprite(new T.SpriteMaterial({map:tex(256,g=>{g.textAlign='center';g.font='900 46px "Zen Kaku Gothic New",sans-serif';g.lineWidth=8;g.strokeStyle='rgba(20,50,60,.8)';g.strokeText(a.name,128,150);g.fillStyle='#7ff1f8';g.fillText(a.name,128,150);g.beginPath();g.moveTo(108,175);g.lineTo(148,175);g.lineTo(128,198);g.fill()},false),depthTest:false,transparent:true,sizeAttenuation:false,fog:false}));s.scale.set(.13,.13,1);s.position.y=2.15;s.renderOrder=9;m.root.add(s);m.tag=s}
 scene.add(m.root);return m}

/* ===== 体の動き ===== */
// 1. 歩く、走る、しゃがむなどの動きを速さに合わせて混ぜる　2. 腰をひねって進む向きへ足を向ける　3. 背骨を曲げて上下を狙う　4. 両手を銃に合わせる
const Q4=()=>new T.Quaternion(),LQ=[...Array(NB)].map(Q4),WQ=[...Array(NB)].map(Q4),WP=[...Array(NB)].map(()=>V()),LP=BM.body.map(()=>V()),LEN=new Array(NB).fill(0),BP=BM.body.map(()=>V()),BAX=BM.body.map(()=>V(0,1,0)),DEL=new Array(NB).fill(null),ACC=new Float32Array(NB*4),accP=V();let accW=0;
const SL={};for(const n of['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'])SL[n]=slot(n);
const BQ=BM.body.map(bi=>BINDQ[bi]);let RK=1,RA=1;
// これから動かす隊員の体格を入れる（骨の長さ、関節の位置、腰の高さの倍率、腕の長さの比）
function useRig(c){const r=RIGS[c];for(let k=0;k<NB;k++){LP[k].copy(r.LP[k]);LEN[k]=LP[k].length();BP[k].copy(r.BP[k]);BAX[k].copy(r.BAX[k])}RK=r.k;RA=r.reach}
function clipAdd(name,t,w,loop=1){if(w<.002)return;const c=BM.clips[name],n=c.n-1,A=c.Q;let f=t*FPS;f=loop?((f%n)+n)%n:clamp(f,0,n-.001);const i=f|0,u=f-i,h=1-u,o0=i*NB*4,o1=o0+NB*4;
 for(let k=0;k<NB*4;k+=4){const a=o0+k,b=o1+k;let x=A[a],y=A[a+1],z=A[a+2],s=A[a+3];const g=x*A[b]+y*A[b+1]+z*A[b+2]+s*A[b+3]<0?-u:u;x=x*h+A[b]*g;y=y*h+A[b+1]*g;z=z*h+A[b+2]*g;s=s*h+A[b+3]*g;const q=accW&&ACC[k]*x+ACC[k+1]*y+ACC[k+2]*z+ACC[k+3]*s<0?-w:w;ACC[k]+=x*q;ACC[k+1]+=y*q;ACC[k+2]+=z*q;ACC[k+3]+=s*q}
 const P=c.P,p=i*3;accP.x+=w*(P[p]*h+P[p+3]*u);accP.y+=w*(P[p+1]*h+P[p+4]*u);accP.z+=w*(P[p+2]*h+P[p+5]*u);accW+=w}
function clipEnd(){for(let k=0;k<NB;k++)LQ[k].set(ACC[k*4],ACC[k*4+1],ACC[k*4+2],ACC[k*4+3]).normalize();LP[SL.pelvis].copy(accP).multiplyScalar(RK/accW);ACC.fill(0);accW=0;accP.set(0,0,0)}
const _a=Q4(),_b=Q4(),_d1=V(),_e1=V(),_f1=V(),_g1=V(),AX=V(1,0,0),AY=V(0,1,0),AZ=V(0,0,1);
// 骨を親から順にたどって、体の中での向きと位置を出す。DEL に回転を入れた骨は、その分だけ余計に回す
function fk(){for(let k=0;k<NB;k++){const p=PAR[k];if(p<0){WQ[k].copy(CQ).multiply(LQ[k]);WP[k].copy(LP[k]).applyQuaternion(CQ)}else{const D=DEL[k];if(D){_a.copy(WQ[p]).invert();LQ[k].premultiply(_b.copy(_a).multiply(D).multiply(WQ[p]))}WQ[k].multiplyQuaternions(WQ[p],LQ[k]);WP[k].copy(LP[k]).applyQuaternion(WQ[p]).add(WP[p])}}}
const setW=(k,q)=>{LQ[k].copy(WQ[PAR[k]]).invert().multiply(q);WQ[k].copy(q)};
const point=(k,c,dir)=>{setW(k,_a.setFromUnitVectors(BAX[k],dir).multiply(BQ[k]));WP[c].copy(WP[k]).addScaledVector(dir,LEN[c])};
// 2本の骨（上腕と前腕、ももとすね）で、先端を目標に届かせる。pole はひじやひざを向けたい方向
function ik2(a,b,c,H,pole){const S=WP[a],l1=LEN[b],l2=LEN[c];_d1.subVectors(H,S);const L=_d1.length()||1,Lc=clamp(L,Math.abs(l1-l2)+.02,l1+l2-.004);_d1.divideScalar(L);const ca=(l1*l1+Lc*Lc-l2*l2)/(2*l1*Lc),sa=Math.sqrt(Math.max(0,1-ca*ca));
 _e1.copy(pole).addScaledVector(_d1,-pole.dot(_d1)).normalize();_f1.copy(_d1).multiplyScalar(ca).addScaledVector(_e1,sa);point(a,b,_f1);_g1.copy(S).addScaledVector(_d1,Lc).sub(WP[b]).normalize();point(b,c,_g1)}
// 手の向き：右手は銃把を握り、左手は銃身を下から支える
const RGRIP=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,-1),V(1,0,0),V(0,-1,0))).multiply(new T.Quaternion()),LGRIP=new T.Quaternion().setFromAxisAngle(AZ,Math.PI);
const HR=RGRIP.clone().multiply(BQ[SL.hand_r]),HL=new T.Quaternion().setFromAxisAngle(AY,-.5).multiply(LGRIP).multiply(BQ[SL.hand_l]);
const GQ=Q4(),GP=V(),_h=V(),_t=V(),_LM=V(),_LB=V(),PR=V(.5,-.8,.35).normalize(),PL=V(-.6,-.75,.2).normalize(),KN=V(0,.3,-1).normalize(),DTW=Q4(),DS=Q4(),DN=Q4(),DH=Q4(),DPV=Q4(),_e=new T.Euler();
const ARMS=['upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'].map(n=>slot(n)),UP=['spine_01','spine_02','spine_03','neck_01','Head'].map(n=>slot(n));
function pose(a,dt){const m=a.m,R=m.root,vx=a.vel.x,vz=a.vel.z;DEL.fill(null);useRig(a.cls);
 if(!a.alive){a.anim+=dt;if(!a.ground||a.pos.y>0){a.vel.x*=.95;a.vel.z*=.95;a.vel.y-=19*dt;moveBody(a,dt)}R.position.copy(a.pos);if(a.rt<1.2&&!a.me)R.position.y-=(1.2-a.rt)*.6;
  clipAdd('death',a.anim*1.3,1,0);clipEnd();smooth(m,dt,14);fk();GQ.copy(WQ[SL.hand_r]).multiply(_a.copy(HR).invert());GP.set(0,-.07,.05).applyQuaternion(GQ).negate().add(WP[SL.hand_r]);write(m);m.x.forEach(x=>x.visible=false);if(m.tag)m.tag.visible=false;return}
 const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),sp=Math.hypot(vx,vz),fw=-(vx*sn+vz*cs),rt=vx*cs-vz*sn,c=clamp((1.8-a.h)/.65,0,1),d=W_(a).d;
 R.position.set(a.pos.x,a.pos.y+a.eyeOff,a.pos.z);R.rotation.y=a.yaw;
 // 進む向き：後ろへ動くときは、前向きの動きを逆再生する
 let th=sp>.4?Math.atan2(rt,fw):0;m.back=Math.abs(th)>(m.back?1.5:1.95);if(m.back)th-=Math.sign(th)*Math.PI;m.tw=damp(m.tw,clamp(th,-1.15,1.15)*clamp(sp/2,0,1),9,dt);
 const airT=!a.ground&&!a.slide?1:0,slT=a.slide&&a.ground?1:0;m.air=damp(m.air,airT,airT?10:16,dt);m.sl=damp(m.sl,slT,12,dt);
 const wA=m.air*(1-m.sl),wS=m.sl,wG=(1-m.air)*(1-m.sl),wSt=wG*(1-c),wCr=wG*c,t0=now+a.phase;
 // 立ち：止まる、歩く、小走り、全力
 const fwdK=m.back?0:clamp(1.4-Math.abs(th),0,1),wk=sp<GAIT.walk?sp/GAIT.walk:sp<GAIT.jog?1-(sp-GAIT.walk)/(GAIT.jog-GAIT.walk):0,sr=clamp((sp-GAIT.jog)/(GAIT.sprint-GAIT.jog),0,1)*fwdK,jg=sp<GAIT.walk?0:(sp<GAIT.jog?(sp-GAIT.walk)/(GAIT.jog-GAIT.walk):1)-sr,id=sp<GAIT.walk?1-wk:0,sk=clamp(sp/GAIT.sneak,0,1);
 const C_=BM.clips,vn=wSt*(wk*GAIT.walk+jg*GAIT.jog+sr*GAIT.sprint)+wCr*sk*GAIT.sneak,fq=wSt*(wk/C_.walk.T+jg/C_.jog.T+sr/C_.sprint.T)+wCr*sk/C_.sneak.T;
 if(vn>.01)m.ph=(m.ph+dt*fq/(wSt*(wk+jg+sr)+wCr*sk||1)*clamp(sp/(vn/(wSt*(wk+jg+sr)+wCr*sk||1)),.5,1.8)*(m.back?-1:1)+1)%1;
 const at=n=>(m.ph+C_[n].lead)*C_[n].T;
 clipAdd('aim',t0,wSt*id);clipAdd('walk',at('walk'),wSt*wk);clipAdd('jog',at('jog'),wSt*jg);clipAdd('sprint',at('sprint'),wSt*sr);clipAdd('crouch',t0,wCr*(1-sk));clipAdd('sneak',at('sneak'),wCr*sk);clipAdd('air',t0,wA);clipAdd('sit',t0,wS);clipEnd();smooth(m,dt,22);
 // 撃たれたときの身じろぎ（上半身だけ）
 const ht=now-a.hurtT;if(ht<.4){const hc=C_.hit,f=clamp(ht*FPS,0,hc.n-1.001),i=f|0,w=.75*(1-ht/.4);for(const k of UP){_a.set(hc.Q[(i*NB+k)*4],hc.Q[(i*NB+k)*4+1],hc.Q[(i*NB+k)*4+2],hc.Q[(i*NB+k)*4+3]).normalize();LQ[k].slerp(_a,w)}}
 // 腰のひねりと、狙う上下の角度。滑走中は腰を落として後ろへ倒す
 const p=a.pitch,tw=m.tw;DPV.setFromEuler(_e.set(wS*.55,-tw,0,'YXZ'));DEL[SL.pelvis]=DPV;const bl=.36*(1-m.low)*(1-wS);DS.setFromEuler(_e.set(p*.2-wS*.1+(now-a.fireT<.12?(1-(now-a.fireT)/.12)*d.kick*.012:0),tw/3-bl/3,0,'YXZ'));DEL[SL.spine_01]=DEL[SL.spine_02]=DEL[SL.spine_03]=DS;DN.setFromEuler(_e.set(p*.12,bl*.4,0,'YXZ'));DEL[SL.neck_01]=DN;DH.setFromEuler(_e.set(p*.22-wS*.2,bl*.6,0,'YXZ'));DEL[SL.Head]=DH;
 if(wS>.01){_a.copy(CQ).multiply(LQ[SL.root]).invert();LP[SL.pelvis].add(_t.set(0,-.3*wS,.12*wS).applyQuaternion(_a))}
 fk();
 // 顔はいつも狙う方へ向ける（動きの素材は、照準器をのぞき込んで下を向いているため）。首と頭で分けて起こす
 {_t.set(0,0,-1).applyQuaternion(_a.copy(WQ[SL.Head]).multiply(_b.copy(BQ[SL.Head]).invert()));const e=clamp(p*.85+.02-Math.asin(clamp(_t.y,-1,1)),-.8,.8);setW(SL.neck_01,_a.setFromAxisAngle(AX,e*.4).multiply(WQ[SL.neck_01]));setW(SL.Head,_a.setFromAxisAngle(AX,e).multiply(WQ[SL.Head]))}
 // 遠い人は粗い形で描く（スコープで大きく見えるときは細かく）
 const dl=cam.position.distanceTo(R.position)*Math.tan(cam.fov*.00873)/.75,gl=m.lod[dl<5?0:dl<17?1:2];if(m.body.geometry!=gl)m.body.geometry=m.xr.geometry=gl;m.gun.castShadow=dl<20;
 // 銃の位置：肩の間を基準に、狙う角度で回す。走るときや回復中は下げる
 const firing=now-a.fireT<.5,lowT=a.hol||a.healT>0||a.climbing||a.zip||(sp>5.3&&!firing&&!m.back)?1:0;m.low=damp(m.low,lowT,lowT?8:14,dt);const lw=m.low,ss=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},rp=a.rel>0?clamp(1-a.rel/(a.relT||d.rel),0,1):0,rl=rp?ss(rp/.14)*ss((1-rp)/.16):0,hitM=rp?Math.exp(-(((rp-.61)/.03)**2)):0,ft=now-a.fireT,kick=ft<.16?(ft<.02?ft/.02:1-ss((ft-.02)/.14))*(.5+d.kick*.35):0;
 m.swk=damp(m.swk||0,a.sw>0?1:0,a.sw>0?30:11,dt);const dw=m.swk,cu=d.cyc&&!rp?clamp((ft-d.cyc[0])/(d.cyc[1]-d.cyc[0]),0,1):0,cy=Math.sin(cu*Math.PI);
 _h.copy(WP[SL.upperarm_l]).add(WP[SL.upperarm_r]).multiplyScalar(.5);GQ.setFromEuler(_e.set(p*(1-lw*.7)-lw*.75+rl*.42+hitM*.12+kick*.07-dw*.9+cy*.08,lw*.7+rl*.3+dw*.35,-rl*.55-lw*.2-dw*.3-cy*.16,'YXZ'));
 GP.set(.09-lw*.07,-.115-lw*.14-rl*.03+hitM*.02-dw*.16,(-.2+lw*.06)*RA+kick*.032+dw*.05).applyQuaternion(_b.setFromAxisAngle(AX,p*(1-lw*.5))).add(_h);m.gun.visible=!a.hol;
 _t.set(.034,-.07,.135).applyQuaternion(GQ).add(GP);if(d.lift&&cy>0)_t.add(_g1.set(.05*cy,.09*cy,-.04*cy).applyQuaternion(GQ));ik2(SL.upperarm_r,SL.lowerarm_r,SL.hand_r,_t,PR);setW(SL.hand_r,_a.copy(GQ).multiply(HR));
 // 左手：ふだんは被筒。弾込めでは弾倉をつかみ、腰の袋へ行って、新しい弾倉を入れて戻る。投げるときは振りかぶって前へ、壁登りでは縁へ交互に伸ばす
 const HM=HOLD[W_(a).id].mag,mz=GUNS[W_(a).id].mz;_t.set(-.1,-.022+(a.hol?-.2:0),Math.max(mz*.42,-.36*RA)+(d.pump?cy*.09:0)).applyQuaternion(GQ).add(GP);
 if(rp){const mg=_LM.set(-.07,HM[2]-.03,-HM[1]+.07).applyQuaternion(GQ).add(GP),bt=_LB.set(-.2,.02,-.12).add(WP[SL.pelvis]),a1=ss(rp/.13),a2=ss((rp-.2)/.13),a3=ss((rp-.4)/.17),a4=ss((rp-.66)/.17);_t.lerp(mg,a1).lerp(bt,a2).lerp(mg,a3);if(a4>0){_LB.set(-.1,-.022,Math.max(mz*.42,-.36*RA)).applyQuaternion(GQ).add(GP);_t.lerp(_LB,a4)}}
 const th2=now-(a.thT??-9);if(th2<.6){const u=ss(th2/.07)*(1-ss((th2-.32)/.28)),f=ss((th2-.04)/.16);_LM.set(-.3,.22,.24).lerp(_LB.set(-.08,.2,-.55),f).add(_h);_t.lerp(_LM,u)}
 if(a.climbing){const s=Math.sin(now*11);_LM.set(-.17,.36+s*.16,-.36).add(_h);_t.lerp(_LM,lw)}
 ik2(SL.upperarm_l,SL.lowerarm_l,SL.hand_l,_t,PL);setW(SL.hand_l,_a.copy(GQ).multiply(HL));
 // 滑走中の足：片足を前へ伸ばし、もう片方はひざを立てる
 if(wS>.02){for(const [e,x,y,z]of[['_l',-.1,.1,-.92],['_r',.13,.07,-.5]]){const f=SL['foot'+e];_t.set(x,y,z).lerp(WP[f],1-wS);ik2(SL['thigh'+e],SL['calf'+e],f,_t,KN);setW(f,_a.setFromAxisAngle(AX,.5*wS).multiply(BQ[f]))}}
 for(const k of ARMS)m.lq[k].copy(LQ[k]);write(m);const vis=a.team!=me.team&&a.scanT>now;for(const x of m.x)x.visible=vis;if(m.tag)m.tag.visible=!G.demo}
// 急な切り替わりをなめらかにつなぐ
function smooth(m,dt,k){if(!m.lq){m.lq=LQ.map(q=>q.clone());m.lp=LP[SL.pelvis].clone();return}const u=1-Math.exp(-k*dt);for(let i=0;i<NB;i++)LQ[i].copy(m.lq[i].slerp(LQ[i],u));LP[SL.pelvis].copy(m.lp.lerp(LP[SL.pelvis],u))}
function write(m){for(let k=0;k<NB;k++)m.bones[k].quaternion.copy(LQ[k]);m.bones[SL.pelvis].position.copy(LP[SL.pelvis]);m.gun.position.copy(GP);m.gun.quaternion.copy(GQ)}
