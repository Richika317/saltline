/* ===== 銃と人のモデル ===== */
// 角を丸めた箱。角に光が乗るので、ただの箱より金属や樹脂らしく見える
function rbox(w,h,d,r=.01){const H=[w/2,h/2,d/2];r=Math.min(r,H[0]*.98,H[1]*.98,H[2]*.98);const g=new T.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position,n=g.attributes.normal,v=[0,0,0],c=[0,0,0];
 for(let i=0;i<p.count;i++){v[0]=p.getX(i);v[1]=p.getY(i);v[2]=p.getZ(i);for(let k=0;k<3;k++){const s=Math.sign(v[k]);v[k]=Math.abs(v[k])>H[k]*.6?s*H[k]:s*(H[k]-r);c[k]=clamp(v[k],-(H[k]-r),H[k]-r)}
  const L=Math.hypot(v[0]-c[0],v[1]-c[1],v[2]-c[2])||1,x=(v[0]-c[0])/L,y=(v[1]-c[1])/L,z=(v[2]-c[2])/L;p.setXYZ(i,c[0]+x*r,c[1]+y*r,c[2]+z*r);n.setXYZ(i,x,y,z)}return g}
// 銃（オリジナルの5挺）。前が-Z、上が+Y。
// 部品：側面の輪郭を押し出したもの(ex)、旋盤で削ったような回転体(la)、角を丸めた箱(bx)、筒(cy,cx)。
// 材質は uv に入れる（x=粗さ、y=種類×10＋金属らしさ）。細かい傷や模様は gunM のシェーダーが描く
const GM={poly:[.7,.04,0],paint:[.38,.3,1],metal:[.36,.9,2],steel:[.22,1,3],rubber:[.92,0,4],glow:[.5,0,5],glass:[.05,1,6]};
const DK='#25222a',MD='#9a959c',LT='#d9d2c7',INK='#141217',GR2='#35323b';
function gunModel(id){const o=newAcc();let mz,sy;
 const add=(g,c,m,M4)=>{g=g.index?g.toNonIndexed():g;const u=g.attributes.uv,q=GM[m||'poly'];for(let i=0;i<u.count;i++)u.setXY(i,q[0],q[2]*10+q[1]);vgeo(o,g,c,M4)};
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
 const label=(f,y,x,c=INK,n=3)=>{for(let i=0;i<n;i++)bx(.0012,.0034,[.03,.018,.024,.012][i%4],x,y-i*.0062,f+[.015,.009,.012,.006][i%4],c,'rubber',0,.0004)};
 const stripe=(f,y,x,c)=>{for(let i=0;i<4;i++)bx(.0012,.016,.005,x,y,f+i*.009,c,'paint',.5,.0004)};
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
  ex([[.075,-.06],[.14,-.05],[.15,-.1],[.166,-.15],[.188,-.2],[.132,-.224],[.112,-.17],[.094,-.115]],.027,GR2,'metal',0,.004);for(let i=0;i<3;i++)bx(.03,.0035,.05,0,-.1-i*.035,.123+i*.012,INK,'metal',.26,.001);ex([[.128,-.212],[.19,-.188],[.197,-.204],[.135,-.232]],.033,AC,'paint',0,.004);
  trig(.02,-.064);grip(-.046,-.062);fore(.35,-.03);lamp(.48,.012,.033);
  cy(.0135,.17,0,.03,-.215,GR2,'metal',16);stock(-.2,.13,.028,LT);for(let i=0;i<4;i++)cy(.0142,.004,0,.03,-.16-i*.014,INK,'metal',16);
  bx(.004,.012,.03,-.0238,.04,-.05,'#7fe7f0','glow',0,.0015);bx(.028,.009,.03,0,.068,-.128,INK,'metal',0,.003);for(const s of[-1,1])bx(.012,.007,.012,s*.02,.068,-.136,MD,'steel',0,.002);ringm(.57,-.03);optic(.02)}
 if(id=='smg'){sy=.112;const AC='#e2a336'; // ミゾレ：琥珀色の外板の小型機関銃。穴あきの放熱筒、細長い弾倉、伸縮式の銃床
  loft([[-.12,.002,.04,.036,.008],[-.1,-.004,.058,.046,.011],[.17,-.004,.058,.046,.011],[.205,.0,.046,.04,.011]],DK,'metal');
  ex([[-.086,.004],[-.086,.036],[-.07,.05],[.07,.05],[.126,.008],[.12,.004]],.054,AC,'paint',0,.003,[[[-.02,.02],[.05,.02],[.05,.038],[-.02,.038]]]);bx(.049,.016,.066,0,.029,.015,'#0c0b0e','steel',0,.002);ex([[.084,.05],[.15,.05],[.19,.014],[.19,.004],[.142,.004]],.054,LT,'paint',0,.003);
  loft([[-.1,-.046,.0,.036,.006],[-.02,-.064,.0,.04,.007],[.11,-.064,.0,.04,.007],[.172,-.04,.0,.036,.006]],GR2,'poly');rail(-.09,.17,.064);bolts(.018,[-.1,.186],.0238);line(-.08,.06,.012,.0275);label(-.078,.044,.0275,INK,2);label(-.078,.044,-.0275,INK,2);stripe(.14,.026,.0275,INK);stripe(.14,.026,-.0275,INK);
  la([[.0001,.19],[.0215,.19],[.0245,.198],[.0245,.3],[.02,.31],[.0001,.31]],.014,DK,'metal');for(let i=0;i<4;i++)for(let a=0;a<8;a++)add(new T.CylinderGeometry(.0042,.0042,.003,10),'#060608','rubber',mx(Math.cos(a*.785)*.0242,.014+Math.sin(a*.785)*.0242,-(.214+i*.024),0,0,a*.785+Math.PI/2));
  la([[.0001,.3],[.0105,.3],[.0105,.37],[.016,.374],[.016,.4],[.012,.404],[.0001,.404]],.014,MD,'steel');mz=-.41;
  ex([[.062,-.06],[.108,-.06],[.116,-.15],[.122,-.25],[.076,-.25],[.07,-.15]],.026,GR2,'metal',0,.004);for(let i=0;i<5;i++)cx(.004,.029,0,-.092-i*.032,.09+i*.0015,'#c99a3c','steel',8);ex([[.071,-.244],[.127,-.244],[.13,-.262],[.069,-.262]],.032,AC,'paint',0,.004);
  ex([[.152,-.03],[.196,-.03],[.212,-.06],[.202,-.12],[.172,-.128],[.164,-.07]],.027,INK,'rubber',0,.008);trig(.02,-.062);grip(-.044,-.06);
  for(const s of[-1,1]){cy(.0048,.19,s*.018,.034,-.205,MD,'steel',8);cy(.0072,.034,s*.018,.034,-.13,GR2,'metal',10)}ex([[-.306,.052],[-.292,.052],[-.292,-.06],[-.306,-.066],[-.32,-.04],[-.32,.03]],.05,INK,'rubber',0,.006);bx(.044,.018,.02,0,.034,-.292,GR2,'metal',0,.004);
  bx(.004,.024,.012,-.0238,.03,-.05,'#7fe7f0','glow',0,.0015);cx(.006,.016,-.03,.036,.1,MD,'steel',10);cx(.0095,.008,-.041,.036,.1,INK,'rubber',10);lamp(.13,-.016,-.033,'#ffb36b');ringm(-.115,.004,.022);optic(.03,INK,LT)}
 if(id=='sg'){sy=.108;const AC='#4f9a92'; // ドラム：太い銃身、肉抜きの放熱板、名前どおりの円い弾倉、側面の予備弾
  loft([[-.12,.0,.04,.04,.009],[-.1,-.008,.058,.052,.012],[.2,-.008,.058,.052,.012],[.215,-.004,.05,.046,.012]],DK,'metal');
  ex([[-.086,-.002],[-.086,.036],[-.07,.05],[.12,.05],[.176,.006],[.17,-.002]],.06,AC,'paint',0,.004);ex([[.134,.05],[.19,.05],[.2,.04],[.2,-.002],[.186,-.002]],.06,LT,'paint',0,.004);
  loft([[-.1,-.05,-.004,.04,.006],[-.02,-.064,-.004,.044,.007],[.172,-.05,-.004,.044,.007],[.19,-.03,-.004,.04,.006]],GR2,'poly');rail(-.09,.14,.064);bolts(.016,[-.1,.2],.0265);line(-.08,.1,.012,.0305,INK);label(-.076,.044,-.0305,INK,2);stripe(.14,.024,.0305,INK);stripe(.14,.024,-.0305,INK);
  la([[.0001,.2],[.0195,.2],[.0195,.6],[.023,.604],[.023,.622],[.017,.626],[.0001,.626]],.03,MD,'steel');la([[.0001,.2],[.0165,.2],[.0165,.57],[.014,.575],[.0001,.575]],-.012,GR2,'metal');
  for(const f of[.565]){ex([[f-.008,-.032],[f+.008,-.032],[f+.01,.0],[f+.008,.052],[f-.008,.052],[f-.01,.0]],.044,INK,'metal',0,.007);cx(.004,.048,0,.009,f,MD,'steel',8)}ex([[.2,-.034],[.23,-.034],[.23,.03],[.2,.03]],.046,INK,'metal',0,.007);
  hguard(.205,.52,.028,.066,.05,.011,DK,'metal',slots2(.226,6,.048,.047,null,.034,.01));bx(.006,.012,.012,0,.074,.5,'#d4492c','glow',0,.002);mz=-.635;
  loft([[.29,-.07,-.034,.05,.012],[.31,-.08,-.03,.058,.014],[.45,-.08,-.03,.058,.014],[.475,-.066,-.034,.05,.012]],LT,'paint');for(let i=0;i<5;i++)for(const s of[-1,1])bx(.003,.026,.008,s*.0285,-.055,.33+i*.026,INK,'rubber',0,.001);bx(.03,.004,.12,0,-.0805,.38,AC,'paint',0,.001);
  add(new T.LatheGeometry([[.0001,-.031],[.046,-.031],[.058,-.024],[.06,-.012],[.06,.012],[.058,.024],[.046,.031],[.0001,.031]].map(q=>new T.Vector2(q[0],q[1])),36),DK,'metal',mx(0,-.09,-.1,0,0,Math.PI/2));
  add(new T.LatheGeometry([[.058,-.008],[.0615,-.006],[.0615,.006],[.058,.008]].map(q=>new T.Vector2(q[0],q[1])),36),AC,'paint',mx(0,-.09,-.1,0,0,Math.PI/2));
  for(const s of[-1,1]){cx(.02,.004,s*.032,-.09,.1,MD,'steel',20);cx(.008,.006,s*.033,-.09,.1,INK,'metal',6);for(let a=0;a<6;a++)cx(.0065,.003,s*.0318,-.09+Math.sin(a*1.047)*.04,.1+Math.cos(a*1.047)*.04,'#060608','rubber',10)}bx(.04,.03,.05,0,-.04,.1,INK,'metal',0,.004);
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
  ex([[.082,-.058],[.14,-.05],[.146,-.11],[.152,-.18],[.094,-.186],[.088,-.11]],.027,GR2,'metal',0,.004);for(let i=0;i<3;i++)bx(.03,.0035,.05,0,-.09-i*.03,.118+i*.003,INK,'metal',.06,.001);ex([[.09,-.18],[.156,-.174],[.158,-.19],[.09,-.198]],.033,AC,'paint',0,.004);
  trig(.02,-.064);grip(-.046,-.062);legs(.44,-.034);
  cy(.0135,.12,0,.03,-.2,GR2,'metal',16);stock(-.21,.15,.028,AC);bx(.034,.022,.1,0,.07,-.27,'#e3dccf','paint',0,.009);for(const s of[-1,1])cy(.004,.03,s*.012,.05,-.27,MD,'steel',8);
  bx(.004,.012,.03,-.0228,.04,-.07,'#7fe7f0','glow',0,.0015);
  tube(-.074,.046,sy,.0235);la([[.0205,.046],[.027,.056],[.029,.06],[.029,.084],[.025,.086],[.025,.058],[.0205,.05]],sy,'#15131a','metal');la([[.0235,-.074],[.027,-.07],[.027,-.052],[.0235,-.048]],sy,MD,'steel');
  for(const f of[-.045,.016]){ex([[f-.01,.076],[f+.01,.076],[f+.012,sy-.012],[f-.012,sy-.012]],.03,DK,'metal',0,.004);la([[.0237,f-.008],[.0257,f-.006],[.0257,f+.006],[.0237,f+.008]],sy,DK,'metal')}cx(.009,.016,0,sy+.03,-.014,MD,'steel',12);cx(.009,.016,.03,sy,-.014,MD,'steel',12);}
 if(id=='sr'){sy=.1;const AC='#cf8a84'; // ハクロ：骨組みの銃床と太い溝つき銃身、大きな制退器と望遠照準
  loft([[-.18,.0,.03,.036,.008],[-.15,-.006,.05,.05,.012],[.27,-.006,.05,.05,.012],[.305,.0,.04,.042,.012]],DK,'metal');
  ex([[-.13,.0],[-.13,.028],[-.112,.043],[.17,.043],[.226,.004],[.22,.0]],.058,LT,'paint',0,.004,[[[.02,.014],[.124,.014],[.124,.033],[.02,.033]]]);bx(.053,.017,.1,0,.0235,.072,'#0c0b0e','steel',0,.002);ex([[.184,.043],[.25,.043],[.29,.012],[.29,.0],[.24,.0]],.058,AC,'paint',0,.004);
  loft([[-.13,-.05,-.002,.038,.006],[-.02,-.062,-.002,.042,.007],[.2,-.052,-.002,.042,.007],[.245,-.03,-.002,.036,.006]],GR2,'poly');rail(-.13,.27,.057);bolts(.01,[-.15,.286],.0255);line(-.12,.16,.006,.0295);label(-.11,.036,.0295);label(-.11,.036,-.0295);stripe(.196,.02,.0295,INK);stripe(.196,.02,-.0295,INK);
  cx(.006,.05,.052,.024,-.05,MD,'steel',10);add(new T.SphereGeometry(.013,14,10),INK,'rubber',mx(.082,.02,.05));
  hguard(.305,.57,-.028,.042,.046,.013,LT,'paint',slots2(.33,4,.058,.007,null,.044,.014));for(const s of[-1,1])bx(.0016,.0022,.22,s*.0236,.031,.43,AC,'paint',0,.0006);
  la([[.0001,.28],[.0175,.28],[.0175,.6],[.0155,.62],[.0155,.96],[.0001,.96]],.006,'#1f1d23','metal');for(let a=0;a<6;a++)add(rbox(.0035,.0035,.3,.001),'#060608','rubber',mx(Math.cos(a*1.047)*.0155,.006+Math.sin(a*1.047)*.0155,-.79,0,0,a*1.047));
  loft([[.95,-.02,.032,.03,.009],[1.075,-.02,.032,.03,.009],[1.085,-.012,.024,.022,.006]],INK,'metal');for(let i=0;i<3;i++)bx(.034,.02,.022,0,.006,.972+i*.035,'#050506','rubber',0,.006);cy(.019,.012,0,.006,.944,MD,'steel',20);mz=-1.09;
  ex([[.06,-.058],[.15,-.05],[.15,-.12],[.06,-.126]],.033,GR2,'metal',0,.005);ex([[.056,-.12],[.154,-.114],[.154,-.13],[.056,-.136]],.039,AC,'paint',0,.004);trig(.0,-.06);grip(-.062,-.058);legs(.37,-.036);
  loft([[-.39,.008,.03,.022,.005],[-.17,.004,.03,.03,.006]],DK,'metal');loft([[-.39,-.074,-.054,.02,.005],[-.37,-.074,-.05,.02,.005],[-.15,-.03,-.01,.026,.005]],DK,'metal');ex([[-.4,.042],[-.386,.042],[-.386,-.092],[-.4,-.096],[-.414,-.07],[-.414,.02]],.046,INK,'rubber',0,.006);
  ex([[-.2,.036],[-.34,.036],[-.348,.062],[-.332,.076],[-.21,.076],[-.196,.06]],.04,LT,'paint',0,.011);for(const s of[-1,1])cy(.004,.03,s*.012,.03,-.27,MD,'steel',8);cy(.007,.07,0,-.1,-.36,MD,'steel',10);cy(.012,.012,0,-.14,-.36,INK,'rubber',12);
  la([[.0001,-.1],[.023,-.1],[.026,-.092],[.026,-.05],[.0185,-.04],[.0185,.13],[.03,.16],[.034,.168],[.034,.24],[.031,.244],[.0001,.244]],.108,'#17151b','metal');cy(.03,.002,0,.108,.245,'#0e1a22','glass',28);cy(.022,.002,0,.108,-.101,'#0e1a22','glass',24);la([[.0342,.176],[.0352,.178],[.0352,.186],[.0342,.188]],.108,AC,'paint');
  cx(.012,.024,0,.138,.05,DK,'metal',16);cx(.0125,.006,0,.152,.05,MD,'steel',16);cx(.012,.024,.03,.108,.05,DK,'metal',16);cx(.0125,.006,.044,.108,.05,MD,'steel',16);
  for(const f of[-.02,.11]){ex([[f-.012,.058],[f+.012,.058],[f+.014,.094],[f-.014,.094]],.03,DK,'metal',0,.004);la([[.0195,f-.01],[.0215,f-.008],[.0215,f+.008],[.0195,f+.01]],.108,DK,'metal')}bx(.004,.012,.03,.0295,.02,-.09,'#7fe7f0','glow',0,.0015)}
 return{o,mz,sy}}
const GUNS={};for(const k in WEAPONS){const g=gunModel(k);GUNS[k]={geo:bake(g.o),mz:g.mz,sy:g.sy}}
const charM=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.18,envMapIntensity:.7});
// 細部を描くシェーダーの共通部品：乱数、でこぼこの陰影（高さ h の変化から面の向きを傾ける）
const GLSL_LIB=`
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 bumpN(vec3 N,float h){vec3 P=-vViewPosition,dx=dFdx(P),dy=dFdy(P);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);return normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2));}`;
const detail=(m,vert,frag)=>{m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vert[0]).replace('#include <begin_vertex>','#include <begin_vertex>\n'+vert[1]);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+frag[0]+GLSL_LIB).replace('#include <color_fragment>','#include <color_fragment>\n'+frag[1]).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(dR,.04,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(dM,0.,1.);')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=bumpN(normal,dH);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(frag[2]||'')+'totalEmissiveRadiance+=dE;');if(m.userData.uni)Object.assign(s.uniforms,m.userData.uni)}};
// 銃の材質。種類ごとに描き分ける：塗装（角の剥げ、刻印）、金属（ヘアライン）、樹脂（梨地）、握り（滑り止めの粒）、ガラス、発光
const gunM=new T.MeshStandardMaterial({vertexColors:true,envMapIntensity:1.15,side:T.DoubleSide});
detail(gunM,['varying vec3 vOb,vNb;varying vec2 vPm;','vOb=position;vNb=normal;vPm=uv;'],['varying vec3 vOb,vNb;varying vec2 vPm;',`
vec3 p=vOb,nb=normalize(vNb);float kind=floor(vPm.y/10.+.01),dM=vPm.y-kind*10.,dR=vPm.x,dH=0.,fw=length(fwidth(p))+1e-6,near=smoothstep(.006,.001,fw);vec3 dE=vec3(0.);
float cv=smoothstep(.4,.95,length(fwidth(nb))/fw*.0028),wear=cv*smoothstep(.3,.75,n21(p.zy*240.)+n21(p.zy*60.)*.5);
if(kind<.5){dH+=(n21(p.zy*2600.)+n21(p.xy*2600.))*.00005*near;diffuseColor.rgb*=1.+wear*.4;}
else if(kind<1.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.58,.56),wear*.8);dM=mix(dM,.9,wear*.8);dR=mix(dR,.3,wear*.6)+n21(p.zy*900.)*.05;dH+=n21(p.zy*1700.)*.00002*near;}
else if(kind<3.5){float st=n21(vec2(p.z*40.,p.y*1800.+p.x*1800.));dH+=st*.000015*near;dR+=(st-.5)*.1;diffuseColor.rgb*=.95+st*.1;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.65,.64),wear*(kind<2.5?.5:.1));}
else if(kind<4.5){vec2 g=fract(vec2(p.z+p.y*.5,p.y)/.0042)-.5;dH+=smoothstep(.36,.1,length(g))*.0005*near;float pl=step(.5,abs(nb.x));dH+=0.;diffuseColor.rgb*=.9+.2*smoothstep(.36,.1,length(g))*near*pl;}
else if(kind<5.5){dE=diffuseColor.rgb*3.2;dR=.4;dM=0.;}
else{dR=.04;dM=1.;diffuseColor.rgb=vec3(.03,.07,.1);}`,`if(kind>5.5){float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);dE+=vec3(.15,.5,.7)*(.05+f*.5);}`]);
const xrayM=new T.MeshBasicMaterial({color:0xff4b2e,transparent:true,opacity:.6,depthFunc:T.GreaterDepth,depthWrite:false,fog:false});
// 体の材質。装甲の色分け、板の段差、溝、紋章、兜の面は、両腕を広げた姿勢での位置(vOb)から描く。
// だから形の細かさがモデルの頂点の数に縛られず、動いても模様は体に付いたまま。種類(pm.z)：0=下地の服 1=体の装甲 2=金属 3=黒い面 5=布 6=手袋 7=塗装した装備 8=兜
const BODY_FRAG=`
vec3 p=vOb,nb=normalize(vNb);float kind=vPm.z,dR=vPm.x,dM=vPm.y,dH=0.,fw=length(fwidth(p))+1e-6,near=smoothstep(.02,.003,fw),aa=fw*1.1,ax=abs(p.x);vec3 col=diffuseColor.rgb,dE=col*vGlow*1.7,GRA=vec3(.028,.025,.034),INK=vec3(.008,.007,.01);
float cv=smoothstep(.4,.95,length(fwidth(nb))/fw*.004),wear=cv*smoothstep(.3,.75,n21(p.xy*200.+p.z*200.));
if(kind<.5){vec2 g=vec2(p.x+p.z*.7,p.y)*260.;float w=abs(fract(g.x+g.y)-.5)*abs(fract(g.x-g.y)-.5)*4.;dH+=w*.0006*near;col*=.8+.4*w*near;dR=.82;}
else if(kind<1.5){float fr=smoothstep(.2,-.1,nb.z);
 if(p.y>.94&&ax<.215){
  if(p.y>1.195){
   float core=sdB(vec2(p.x,p.y-1.3),vec2(.011,.03),.008);
   if(uC<.5){float s=abs((p.y-1.37)+p.x*.55)-.03;PL(max(s,-(fr-.5)*.1),uW,.003,aa,col,dH);GV(s-.012,.0016,aa,col,dH);float s2=abs((p.y-1.29)+p.x*.55)-.007;PL(max(s2,-(fr-.5)*.1),uA,.002,aa,col,dH);}
   else if(uC<1.5){float d=sdB(vec2(ax-.09,p.y-1.375),vec2(.062,.046),.022);PL(max(d,-(fr-.5)*.1),uW,.0035,aa,col,dH);GV(sdB(vec2(ax-.09,p.y-1.375),vec2(.046,.03),.014),.0014,aa,col,dH);}
   else{float d=sdB(vec2(p.x,p.y-1.37),vec2(.165,.058),.03);PL(max(d,-(fr-.5)*.1),uW,.004,aa,col,dH);PL(max(abs(p.x)-.03,-(fr-.5)*.1),uT,.0045,aa,col,dH);GV(abs(p.x)-.03,.0016,aa,col,dH);}
   if(fr>.5){PL(core,INK,.0,aa,col,dH);float cm=smoothstep(aa,-aa,core+.004);dE+=uA*2.6*cm;GV(p.y-1.245+ax*.3,.0016,aa,col,dH);}
   else{GV(p.x,.004,aa,col,dH);float d=sdB(vec2(ax-.085,p.y-1.37),vec2(.05,.07),.02);PL(d,GRA,.003,aa,col,dH);float e=ICON(vec2(p.x,p.y-1.385)/.05,uC)*.05;PL(max(e,ax-.07),uW,.003,aa,col,dH);for(int i=0;i<3;i++){float y=1.255+float(i)*.012;PL(sdB(vec2(p.x,p.y-y),vec2(.03-float(i)*.007,.0028),.002),uA,.002,aa,col,dH);}}
   PL(1.468-p.y+ax*.12,GRA,.002,aa,col,dH);
  }else{GV(p.y-1.075,.0018,aa,col,dH);GV(p.y-1.135,.0018,aa,col,dH);if(fr>.5){GV(ax-.055,.0016,aa,col,dH);PL(sdB(vec2(p.x,p.y-1.105),vec2(.04,.02),.008),uT,.002,aa,col,dH);}PL(max(.985-p.y+ax*.2,p.y-1.0),GRA,.0,aa,col,dH);}
 }else if(p.y>1.3&&ax>=.215){
  if(ax<.46){PL(abs(ax-.335)-.02,uT,.0025,aa,col,dH);GV(ax-.372,.0018,aa,col,dH);PL(abs(ax-.4)-.004,uW,.002,aa,col,dH);}
  else{float d=max(abs(ax-.585)-.075,(.15-nb.y)*.08);PL(d,uW,.0035,aa,col,dH);PL(max(abs(ax-.585)-.05,abs(p.z)-.012+(.3-nb.y)*.1),uT,.004,aa,col,dH);GV(ax-.5,.0018,aa,col,dH);GV(ax-.672,.0018,aa,col,dH);}
 }else if(p.y<.93){float lx=ax-.089,frl=smoothstep(.1,-.2,nb.z);
  if(p.y>.5){float d=max(max(.565-p.y,p.y-.875+lx*.6),.012-lx);PL(d,uT,.0035,aa,col,dH);GV(d+.012,.0015,aa,col,dH);PL(max(abs(p.y-.62)-.006,.012-lx),uW,.004,aa,col,dH);if(frl>.5)GV(lx+.012,.0016,aa,col,dH);}
  else if(p.y>.12){float d=max(max(.15-p.y,p.y-.455),(nb.z+.2)*.06);PL(d,uW,.0035,aa,col,dH);PL(max(abs(p.y-.4)-.012,(nb.z+.2)*.06),uT,.004,aa,col,dH);GV(d+.01,.0014,aa,col,dH);PL(max(abs(p.y-.2)-.004,(-nb.z-.2)*.06),uA,.001,aa,col,dH);dE+=uA*.9*smoothstep(aa,-aa,max(abs(p.y-.2)-.004,(-nb.z-.2)*.06));}
  else{PL(p.z+.105,GRA*1.6,.002,aa,col,dH);PL(p.y-.028,INK,.0,aa,col,dH);}
 }
 col=mix(col,vec3(.5,.49,.48),wear*.7);dM=mix(dM,.85,wear*.7);dR+=n21(p.xy*700.+p.z*500.)*.07;dH+=n21(p.xy*1500.+p.z*900.)*.00003*near;}
else if(kind<2.5){float st=n21(vec2(p.y*40.,(p.x+p.z)*1500.));dR+=(st-.5)*.1;col=mix(col,vec3(.6),wear*.4);}
else if(kind<3.5){dR=.06;dM=1.;col=vec3(.012,.014,.02);}
else if(kind<5.5){vec2 g=vec2(p.x+p.z,p.y)*900.;float w=sin(g.x)*sin(g.y);dH+=w*.00012*near;col*=.9+.12*w*near;dR=.95;}
else if(kind<6.5){vec2 g=fract(vec2(p.x*.7+p.z,p.y+p.x*.7)/.006)-.5;dH+=smoothstep(.4,.1,length(g))*.0003*near;dR=.8;}
else if(kind<7.5){col=mix(col,vec3(.55,.54,.53),wear*.75);dM=mix(dM,.85,wear*.7);dR+=n21(p.xy*700.+p.z*500.)*.06;}
else{vec3 q=p-vec3(0.,1.7,0.);float fr=smoothstep(.02,-.03,q.z),aq=abs(q.x),v;
 if(uC<.5)v=max(abs(q.y+.004-aq*.32)-.019,aq-.092);else if(uC<1.5)v=max(abs(q.y-.002)-.026,aq-.098);else v=min(max(abs(q.y-.012)-.012,aq-.084),max(aq-.011,max(q.y-.012,-.058-q.y)));
 v=max(v,-(fr-.5)*.2);PL(abs(q.x)-.016+max(0.,-q.z)*.0,uW,.002,aa,col,dH);GV(abs(q.x)-.026,.0014,aa,col,dH);if(q.y<-.05&&fr>.5){PL(-.05-q.y,GRA,.001,aa,col,dH);for(int i=0;i<3;i++)GV(q.y+.066+float(i)*.012,.0018,aa,col,dH);}
 PL(v-.006,GRA,.0025,aa,col,dH);float vm=smoothstep(aa,-aa,v);col=mix(col,vec3(.01,.012,.018),vm);dR=mix(dR,.05,vm);dM=mix(dM,1.,vm);dH=mix(dH,.0005,smoothstep(.003,-.003,v));
 float rim=smoothstep(.0035+aa,.0015,abs(v+.004))*step(v,.002);dE+=uA*2.3*rim;if(uC>.5&&uC<1.5){float l=length(q.xy-vec2(.034,.002));float lm=smoothstep(aa,-aa,l-.015)*fr;dE+=uA*(smoothstep(.017,.0,l)*3.+.4)*lm;dE+=uA*2.4*smoothstep(.003,.001,abs(l-.0195))*fr;}
 vHelm=vm;col=mix(col,vec3(.5,.49,.48),wear*.7*(1.-vm));dR+=n21(p.xy*700.+p.z*500.)*.05*(1.-vm);}
diffuseColor.rgb=col;`;
const BODY_LIB=`uniform vec3 uT,uA,uW;uniform float uC;varying vec3 vOb,vNb,vPm;varying float vGlow;float vHelm=0.;
float sdB(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void PL(float d,vec3 c2,float hh,float aa,inout vec3 c,inout float h){c=mix(c,c2,smoothstep(aa,-aa,d));h=mix(h,hh,smoothstep(.004,-.004,d));}
void GV(float d,float w,float aa,inout vec3 c,inout float h){c*=1.-.62*smoothstep(w+aa,w*.4,abs(d));h-=smoothstep(w*2.5,0.,abs(d))*.0018;}
// 役割の紋章：0=三本の斜線 1=輪と点 2=六角形
float ICON(vec2 q,float k){if(k<.5){q=vec2(q.x+q.y*.6,q.y);return max(min(min(abs(q.x)-.1,abs(q.x-.34)-.1),abs(q.x+.34)-.1),abs(q.y)-.55);}if(k<1.5){float l=length(q);return min(abs(l-.42)-.08,l-.14);}
 q=abs(q);float h=max(q.x*.866+q.y*.5,q.y)-.5;return max(abs(h)-.09,-1.)*1.+min(0.,0.)+0.*h+ (abs(h)<.09?0.:0.);}`;
const bodyMat=(team,cls)=>{const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.1,envMapIntensity:.9,side:T.DoubleSide});m.userData.uni={uT:{value:new T.Color(TEAMC(team)[0])},uA:{value:new T.Color(CLASSES[cls].col)},uW:{value:new T.Color('#d8d2c8')},uC:{value:['hayate','mihari','iwato'].indexOf(cls)}};
 detail(m,['attribute vec3 pm;attribute float glow;varying vec3 vOb,vNb,vPm;varying float vGlow;','vOb=vec3(-position.x,position.z,position.y);vNb=vec3(-normal.x,normal.z,normal.y);vPm=pm;vGlow=glow;'],[BODY_LIB,BODY_FRAG,`{float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.2);dE+=mix(vec3(.45,.6,.9),uT*2.,.35)*f*.4+uA*f*vHelm*1.2;}`]);return m};

/* ===== 人の体（assets/model。骨つきのモデルと、実際の人の動きをもとにしたアニメーション） ===== */
const BM=window.SALT_MODEL.meta,BB=(()=>{const s=atob(window.SALT_MODEL.bin),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);return u.buffer})();
const bin=(C,o,n)=>new C(BB.slice(o,o+n*C.BYTES_PER_ELEMENT));
const NBONE=BM.bones.length,FPS=BM.fps,NB=BM.body.length,boneI=n=>BM.bones.findIndex(b=>b.n==n),slot=n=>BM.body.indexOf(boneI(n)),PAR=BM.body.map(bi=>BM.body.indexOf(BM.bones[bi].p));
const REST=bin(Float32Array,BM.rest,NBONE*7),GRIP=bin(Float32Array,BM.grip,BM.fingers.length*4),IDM=new T.Matrix4();
// 原データはZが上で手前向き。ゲームはYが上で-Zが前
const CM=new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1),CQ=new T.Quaternion().setFromRotationMatrix(CM);
const INV=[...Array(NBONE)].map((_,i)=>new T.Matrix4().fromArray(bin(Float32Array,BM.inv+i*64,16)));
const BINDP=[],BINDQ=[];for(let i=0;i<NBONE;i++){const w=CM.clone().multiply(INV[i].clone().invert()),p=V(),q=new T.Quaternion();w.decompose(p,q,V());BINDP.push(p);BINDQ.push(q)}
for(const k in BM.clips){const c=BM.clips[k];c.Q=bin(Int16Array,c.q,c.n*NB*4);c.P=bin(Float32Array,c.p,c.n*3);c.T=(c.n-1)/FPS}
// 足が滑らない速さ（m/秒）。原データの足の動きから測った値
const GAIT={walk:.8,jog:4.3,sprint:6.5,sneak:.78};
const BASE={pos:(()=>{const q=bin(Int16Array,BM.pos,BM.nv*3),o=new Float32Array(BM.nv*3);for(let i=0;i<o.length;i++)o[i]=BM.lo[i%3]+(q[i]+32768)/65535*(BM.hi[i%3]-BM.lo[i%3]);return o})(),nrm:Float32Array.from(bin(Int8Array,BM.nrm,BM.nv*3),v=>v/127),skin:bin(Uint8Array,BM.skin,BM.nv*4),wgt:bin(Uint8Array,BM.wgt,BM.nv*4),mat:bin(Uint8Array,BM.mat,BM.nv),idx:bin(Uint16Array,BM.idx,BM.ni)};
const TEAMC=t=>t?['#d63a1c','#6f241b']:['#0e9aa8','#125863'];
function charGeo(team,cls){const [tc,td]=TEAMC(team),ac='#'+new T.Color(CLASSES[cls].col).getHexString(),P=[...BASE.pos],N=[...BASE.nrm],SI=[...BASE.skin],SW=Array.from(BASE.wgt,v=>v/255),C=[],GL=new Array(BM.nv).fill(0),PM=[],I=[...BASE.idx],k=new T.Color();
 const GRA='#2e2b34',UND='#19171d',WH='#d8d2c8',BK='#121015',H=cls=='hayate',M_=cls=='mihari',I_=cls=='iwato';
 // 体：節ごとに色と種類を決める（細かい色分けはシェーダーが描く）
 const dom=i=>{let b=0;for(let j=1;j<4;j++)if(SW[i*4+j]>SW[i*4+b])b=j;return BM.bones[SI[i*4+b]].n};
 // 頭は兜で隠れるので、はみ出さないよう面を外す
 for(let i=I.length-3;i>=0;i-=3)if(dom(I[i])=='Head'&&dom(I[i+1])=='Head'&&dom(I[i+2])=='Head')I.splice(i,3);
 for(let i=0;i<BM.nv;i++){const n=dom(i);let c=GRA,m=[.42,.35,1];if(BASE.mat[i]||/^(Head|neck)/.test(n)){c=UND;m=[.85,0,0]}else if(/^(hand|index|thumb|pinky|middle|ring)/.test(n)){c='#1a171d';m=[.8,0,6]}else if(/^(spine_02|spine_03|clavicle)/.test(n))c=tc;else if(/^(foot|ball)/.test(n))c='#1c1a20';k.set(c);C.push(k.r,k.g,k.b);PM.push(...m)}
 // 装備：ひとつの骨にだけ付く固い部品。座標は、両腕を横に広げた姿勢での位置（Yが上、-Zが前）
 const MT={paint:[.4,.35,7],metal:[.3,.95,2],glass:[.06,1,3],cloth:[.95,0,5],helm:[.36,.4,8],rubber:[.9,0,6]};
 const put=(bone,g,c,m,x,y,z,rx=0,ry=0,rz=0,glow=0)=>{g=g.index?g.toNonIndexed():g;g.applyMatrix4(mx(x,y,z,rx,ry,rz)).applyMatrix4(CM);const bi=boneI(bone),p=g.attributes.position.array,n=g.attributes.normal.array,v0=P.length/3,q=MT[m];k.set(c);for(let i=0;i<p.length;i+=3){P.push(p[i],p[i+1],p[i+2]);N.push(n[i],n[i+1],n[i+2]);C.push(k.r,k.g,k.b);GL.push(glow);PM.push(...q);SI.push(bi,0,0,0);SW.push(1,0,0,0);I.push(v0+i/3)}};
 const sph=(r,sx=1,sy=1,sz=1,ws=28,hs=20,t0=0,t1=Math.PI)=>new T.SphereGeometry(r,ws,hs,0,Math.PI*2,t0,t1-t0).scale(sx,sy,sz),lat=(pts,s=24)=>new T.LatheGeometry(pts.map(q=>new T.Vector2(q[0],q[1])),s),tor=(R,r,s=28)=>new T.TorusGeometry(R,r,10,s),big=I_?1.1:H?.94:1;
 // 兜：丸い殻と顎の覆い。面（バイザー）や線はシェーダーが描く
 put('Head',sph(.108,.97,1.08,1.22,36,26),tc,'helm',0,1.7,.012);put('Head',rbox(.142,.074,.15,.034),GRA,'helm',0,1.64,-.03,.16);put('Head',lat([[.058,-.012],[.07,-.008],[.074,.006],[.066,.014],[.058,.014]],28).scale(1,1,1.2),GRA,'metal',0,1.586,.006);
 for(const s of[-1,1]){put('Head',lat([[.0001,-.01],[.028,-.01],[.033,-.003],[.033,.005],[.025,.01],[.0001,.01]],20),GRA,'metal',s*.108,1.69,.014,0,0,Math.PI/2);put('Head',lat([[.018,.009],[.022,.012],[.018,.0125]],20),ac,'paint',s*.108,1.69,.014,0,0,s*-Math.PI/2,1.6)}
 // 首回り、肩、腰、ひざ
 put('neck_01',lat([[.06,-.02],[.085,-.016],[.092,-.002],[.08,.014],[.06,.018]],28).scale(1.12,1,1.22),GRA,'paint',0,1.538,.004);
 for(const [s,e]of[[1,'_r'],[-1,'_l']]){put('upperarm'+e,rbox(.15*big,.05,.16*big,.022),tc,'paint',s*.245,1.502,0,0,0,s*-.34);put('upperarm'+e,rbox(.1*big,.05,.17*big,.02),tc,'paint',s*.315,1.462,0,0,0,s*-.95);put('upperarm'+e,rbox(.13*big,.012,.12*big,.005),WH,'paint',s*.238,1.531,0,0,0,s*-.34);put('upperarm'+e,rbox(.016,.02,.175*big,.006),GRA,'metal',s*.283,1.488,0,0,0,s*-.6);
  put('calf'+e,rbox(.078,.085,.03,.014),WH,'paint',s*.089,.512,-.062,.12);put('calf'+e,rbox(.05,.03,.012,.004),GRA,'metal',s*.089,.512,-.08,.12);put('thigh'+e,rbox(.026,.09,.08,.012),GRA,'paint',s*.166,.77,.01);put('thigh'+e,rbox(.004,.012,.05,.0015),ac,'paint',s*.18,.795,.01,0,0,0,1.2);
  put('foot'+e,rbox(.1,.03,.25,.012),BK,'rubber',s*.089,.014,-.062);put('foot'+e,rbox(.09,.05,.09,.02),GRA,'paint',s*.089,.11,.03,-.3)}
 put('pelvis',lat([[.13,-.026],[.154,-.022],[.158,.0],[.154,.022],[.13,.026]],32).scale(big,1,.74),'#211e26','paint',0,.985,.008);put('pelvis',rbox(.07,.046,.03,.01),GRA,'metal',0,.985,-.118);put('pelvis',rbox(.03,.008,.032,.003),ac,'paint',0,.985,-.12,0,0,0,1.6);
 for(const s of[-1,1])put('pelvis',rbox(.05,.085,.075,.016),GRA,'paint',s*.172,.93,.0,0,0,s*.08);put('pelvis',rbox(.11,.06,.05,.016),GRA,'paint',0,.975,.13);
 if(H){ // ハヤテ：細身。背中に小さな推進器、首から長い襟巻き、左腕にフックの射出機、兜に羽根
  put('Head',new T.ExtrudeGeometry(new T.Shape([[-.02,0],[.1,.0],[.19,.07],[.17,.085],[.06,.03],[-.04,.02]].map(q=>new T.Vector2(q[0],q[1]))),{depth:.008,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:1}).translate(0,0,-.004),ac,'paint',0,1.79,.0,0,-Math.PI/2,0);
  put('neck_01',tor(.08,.024).scale(1.08,1.2,1.5),ac,'cloth',0,1.55,.0,Math.PI/2);put('neck_01',tor(.074,.02).scale(1.1,1.2,1.4),ac,'cloth',0,1.575,.008,Math.PI/2+.12);put('spine_03',rbox(.075,.34,.012,.005),ac,'cloth',-.055,1.38,.118,.1,0,.12);put('spine_03',rbox(.06,.46,.012,.005),ac,'cloth',.03,1.31,.13,.16,0,-.06);
  for(const s of[-1,1]){put('spine_03',lat([[.0001,-.1],[.022,-.1],[.03,-.07],[.03,.05],[.024,.09],[.0001,.1]],18),GRA,'metal',s*.07,1.33,.135,.1);put('spine_03',lat([[.0001,-.104],[.018,-.104],[.018,-.1],[.0001,-.1]],18),ac,'paint',s*.07,1.33,.135,.1,0,0,3)}put('spine_03',rbox(.2,.1,.05,.02),tc,'paint',0,1.36,.115);
  put('lowerarm_l',rbox(.15,.05,.075,.018),GRA,'paint',-.575,1.492,0);put('lowerarm_l',lat([[.0001,-.07],[.02,-.07],[.022,-.05],[.022,.05],[.014,.07],[.0001,.07]],16),WH,'metal',-.59,1.512,0,0,0,Math.PI/2);put('lowerarm_l',new T.ConeGeometry(.02,.05,4),ac,'paint',-.675,1.512,0,0,0,Math.PI/2,1.4)}
 if(M_){ // ミハリ：背中に探知機とアンテナ、皿。左肩に短い外套、左腕に表示板
  put('spine_03',rbox(.25,.26,.1,.035),GRA,'paint',0,1.34,.135);put('spine_03',rbox(.17,.14,.03,.012),tc,'paint',0,1.37,.19);put('spine_03',lat([[.0001,-.004],[.03,-.004],[.03,.004],[.0001,.004]],20),ac,'paint',0,1.37,.208,Math.PI/2,0,0,2.6);put('spine_03',lat([[.036,-.006],[.04,0],[.036,.006]],20),WH,'metal',0,1.37,.206,Math.PI/2);
  put('spine_03',lat([[.0001,-.26],[.008,-.26],[.006,.26],[.0001,.262]],8),GRA,'metal',.095,1.66,.16);put('spine_03',lat([[.0001,0],[.03,.004],[.062,.02],[.066,.026],[.03,.012],[.0001,.008]],24),WH,'paint',.095,1.9,.16,-.6);put('spine_03',sph(.012),ac,'paint',.095,1.915,.14,0,0,0,3);
  put('spine_03',lat([[.0001,-.2],[.005,-.2],[.004,.2],[.0001,.2]],6),ac,'paint',-.1,1.6,.17,0,0,.06,.8);
  put('upperarm_l',sph(.098,1.3,.72,1.2,24,12,0,Math.PI*.5),GRA,'paint',-.25,1.5,0,0,0,.42);put('upperarm_l',lat([[.0001,-.03],[.02,-.03],[.024,-.02],[.024,.03],[.0001,.03]],16),GRA,'metal',-.3,1.56,.02,Math.PI/2);put('upperarm_l',lat([[.0001,.03],[.018,.03],[.018,.034],[.0001,.034]],16),ac,'paint',-.3,1.56,.02,-Math.PI/2,0,0,2.2);
  put('lowerarm_l',rbox(.085,.012,.06,.005),BK,'glass',-.6,1.49,0);put('lowerarm_l',rbox(.07,.002,.045,.0008),ac,'paint',-.6,1.4965,0,0,0,0,.9)}
 if(I_){ // イワト：大柄。二重の肩当て、厚い胸甲の縁、背中に防壁の発生機、左腕に盾、兜に角ばった峰
  put('Head',new T.ExtrudeGeometry(new T.Shape([[-.13,0],[.1,.0],[.13,.03],[.06,.05],[-.1,.04]].map(q=>new T.Vector2(q[0],q[1]))),{depth:.03,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1}).translate(0,0,-.015),ac,'paint',0,1.81,.01,0,-Math.PI/2,0);
  for(const [s,e]of[[1,'_r'],[-1,'_l']]){put('upperarm'+e,rbox(.2,.06,.22,.026),tc,'paint',s*.255,1.522,0,0,0,s*-.3);put('upperarm'+e,rbox(.12,.06,.23,.024),tc,'paint',s*.35,1.466,0,0,0,s*-1.0);put('upperarm'+e,rbox(.17,.012,.1,.005),WH,'paint',s*.25,1.556,0,0,0,s*-.3);put('upperarm'+e,rbox(.02,.02,.235,.006),ac,'paint',s*.302,1.5,0,0,0,s*-.65,.8);put('calf'+e,rbox(.1,.2,.03,.014),tc,'paint',s*.089,.31,-.058,-.07);put('calf'+e,rbox(.06,.16,.01,.004),WH,'paint',s*.089,.31,-.076,-.07)}
  put('spine_03',rbox(.36,.06,.2,.025),GRA,'paint',0,1.49,.01);put('spine_03',rbox(.33,.3,.14,.05),GRA,'paint',0,1.34,.15);put('spine_03',rbox(.2,.2,.03,.012),tc,'paint',0,1.34,.225);
  for(const s of[-1,1]){put('spine_03',lat([[.0001,-.09],[.04,-.09],[.048,-.07],[.048,.07],[.04,.09],[.0001,.09]],20),GRA,'metal',s*.1,1.44,.24);for(const y of[-.04,0,.04])put('spine_03',lat([[.049,y-.007],[.053,y],[.049,y+.007]],20),ac,'paint',s*.1,1.44,.24,0,0,0,2.6)}
  for(const s of[-1,1]){const e=s>0?'_r':'_l';put('lowerarm'+e,lat([[.05,-.07],[.058,-.062],[.058,.062],[.05,.07]],20),tc,'paint',s*.585,1.441,0,0,0,Math.PI/2);put('lowerarm'+e,lat([[.058,-.02],[.062,-.016],[.062,.016],[.058,.02]],20),WH,'paint',s*.585,1.441,0,0,0,Math.PI/2)}put('lowerarm_l',lat([[.062,-.004],[.064,0],[.062,.004]],20),ac,'paint',-.585,1.441,0,0,0,Math.PI/2,1.6)}
 const g=new T.BufferGeometry(),f=(a,n)=>new T.Float32BufferAttribute(a,n);g.setAttribute('position',f(P,3));g.setAttribute('normal',f(N,3));g.setAttribute('color',f(C,3));g.setAttribute('glow',f(GL,1));g.setAttribute('pm',f(PM,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',f(SW,4));g.setIndex(I);return g}
const CG={},CGM={};
function makeChar(a){const geo=CG[a.team+a.cls]||(CG[a.team+a.cls]=charGeo(a.team,a.cls)),mat=CGM[a.team+a.cls]||(CGM[a.team+a.cls]=bodyMat(a.team,a.cls)),m={root:new T.Group(),x:[],ph:rnd(1),tw:0,air:0,sl:0,low:0,back:false,lq:null};
 const bones=BM.bones.map((b,i)=>{const o=new T.Bone();o.position.fromArray(REST,i*7);o.quaternion.fromArray(REST,i*7+3);return o});BM.bones.forEach((b,i)=>{if(b.p>=0)bones[b.p].add(bones[i])});BM.fingers.forEach((bi,j)=>{const n=BM.bones[bi].n;if(n.endsWith('_l')){const r=BM.fingers.indexOf(boneI(n.slice(0,-1)+'r'))*4;bones[bi].quaternion.set(GRIP[r],-GRIP[r+1],-GRIP[r+2],GRIP[r+3])}else bones[bi].quaternion.fromArray(GRIP,j*4)});
 const arm=new T.Group();arm.matrixAutoUpdate=false;arm.matrix.copy(CM);arm.add(bones[0]);m.root.add(arm);const sk=new T.Skeleton(bones,INV);m.bones=BM.body.map(i=>bones[i]);
 const skin=mat=>{const s=new T.SkinnedMesh(geo,mat);s.bind(sk,IDM);s.frustumCulled=false;m.root.add(s);return s};m.body=skin(mat);m.body.castShadow=true;const xr=skin(xrayM);xr.visible=false;xr.renderOrder=5;m.x.push(xr);
 m.gun=new T.Mesh(GUNS[a.w[0].id].geo,gunM);m.gun.castShadow=true;const gx=new T.Mesh(m.gun.geometry,xrayM);gx.visible=false;gx.renderOrder=5;m.gun.add(gx);m.x.push(gx);m.root.add(m.gun);
 if(!a.team&&!a.me){const s=new T.Sprite(new T.SpriteMaterial({map:tex(256,g=>{g.textAlign='center';g.font='900 46px "Zen Kaku Gothic New",sans-serif';g.lineWidth=8;g.strokeStyle='rgba(20,50,60,.8)';g.strokeText(a.name,128,150);g.fillStyle='#7ff1f8';g.fillText(a.name,128,150);g.beginPath();g.moveTo(108,175);g.lineTo(148,175);g.lineTo(128,198);g.fill()},false),depthTest:false,transparent:true,sizeAttenuation:false,fog:false}));s.scale.set(.13,.13,1);s.position.y=2.15;s.renderOrder=9;m.root.add(s);m.tag=s}
 const sc={hayate:.95,mihari:1,iwato:1.09}[a.cls];m.root.scale.set(sc,1,sc);scene.add(m.root);return m}

/* ===== 体の動き ===== */
// 1. 歩く、走る、しゃがむなどの動きを速さに合わせて混ぜる　2. 腰をひねって進む向きへ足を向ける　3. 背骨を曲げて上下を狙う　4. 両手を銃に合わせる
const Q4=()=>new T.Quaternion(),LQ=[...Array(NB)].map(Q4),WQ=[...Array(NB)].map(Q4),WP=[...Array(NB)].map(()=>V()),LP=BM.body.map(bi=>V().fromArray(REST,bi*7)),LEN=LP.map(p=>p.length()),DEL=new Array(NB).fill(null),ACC=new Float32Array(NB*4),accP=V();let accW=0;
const SL={};for(const n of['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'])SL[n]=slot(n);
const BQ=BM.body.map(bi=>BINDQ[bi]),BP=BM.body.map(bi=>BINDP[bi]),BAX=BM.body.map((bi,k)=>{const c=PAR.indexOf(k);return c<0?V(0,1,0):BP[c].clone().sub(BP[k]).normalize()});
for(const [k,c]of[['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r'],['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r']])BAX[SL[k]].copy(BP[SL[c]]).sub(BP[SL[k]]).normalize();
function clipAdd(name,t,w,loop=1){if(w<.002)return;const c=BM.clips[name],n=c.n-1,A=c.Q;let f=t*FPS;f=loop?((f%n)+n)%n:clamp(f,0,n-.001);const i=f|0,u=f-i,h=1-u,o0=i*NB*4,o1=o0+NB*4;
 for(let k=0;k<NB*4;k+=4){const a=o0+k,b=o1+k;let x=A[a],y=A[a+1],z=A[a+2],s=A[a+3];const g=x*A[b]+y*A[b+1]+z*A[b+2]+s*A[b+3]<0?-u:u;x=x*h+A[b]*g;y=y*h+A[b+1]*g;z=z*h+A[b+2]*g;s=s*h+A[b+3]*g;const q=accW&&ACC[k]*x+ACC[k+1]*y+ACC[k+2]*z+ACC[k+3]*s<0?-w:w;ACC[k]+=x*q;ACC[k+1]+=y*q;ACC[k+2]+=z*q;ACC[k+3]+=s*q}
 const P=c.P,p=i*3;accP.x+=w*(P[p]*h+P[p+3]*u);accP.y+=w*(P[p+1]*h+P[p+4]*u);accP.z+=w*(P[p+2]*h+P[p+5]*u);accW+=w}
function clipEnd(){for(let k=0;k<NB;k++)LQ[k].set(ACC[k*4],ACC[k*4+1],ACC[k*4+2],ACC[k*4+3]).normalize();LP[SL.pelvis].copy(accP).divideScalar(accW);ACC.fill(0);accW=0;accP.set(0,0,0)}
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
const GQ=Q4(),GP=V(),_h=V(),_t=V(),PR=V(.5,-.8,.35).normalize(),PL=V(-.6,-.75,.2).normalize(),KN=V(0,.3,-1).normalize(),DTW=Q4(),DS=Q4(),DN=Q4(),DH=Q4(),DPV=Q4(),_e=new T.Euler();
const ARMS=['upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'].map(n=>slot(n)),UP=['spine_01','spine_02','spine_03','neck_01','Head'].map(n=>slot(n));
function pose(a,dt){const m=a.m,R=m.root,vx=a.vel.x,vz=a.vel.z;DEL.fill(null);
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
 const p=a.pitch,tw=m.tw;DPV.setFromEuler(_e.set(wS*.55,-tw,0,'YXZ'));DEL[SL.pelvis]=DPV;DS.setFromEuler(_e.set(p*.2-wS*.1,tw/3,0,'YXZ'));DEL[SL.spine_01]=DEL[SL.spine_02]=DEL[SL.spine_03]=DS;DN.setFromAxisAngle(AX,p*.12);DEL[SL.neck_01]=DN;DH.setFromAxisAngle(AX,p*.22-wS*.2);DEL[SL.Head]=DH;
 if(wS>.01){_a.copy(CQ).multiply(LQ[SL.root]).invert();LP[SL.pelvis].add(_t.set(0,-.3*wS,.12*wS).applyQuaternion(_a))}
 fk();
 // 銃の位置：肩の間を基準に、狙う角度で回す。走るときや回復中は下げる
 const firing=now-a.fireT<.5,lowT=a.hol||a.healT>0||a.climbing||a.zip||(sp>5.3&&!firing&&!m.back)?1:0;m.low=damp(m.low,lowT,lowT?8:14,dt);const lw=m.low,rl=a.rel>0?Math.sin(clamp(1-a.rel/d.rel,0,1)*Math.PI):0,kick=Math.max(0,.08-(now-a.fireT))/.08;
 _h.copy(WP[SL.upperarm_l]).add(WP[SL.upperarm_r]).multiplyScalar(.5);GQ.setFromEuler(_e.set(p*(1-lw*.7)-lw*.75+rl*.45+kick*.04,lw*.7+rl*.25,-rl*.5-lw*.2,'YXZ'));
 GP.set(.12-lw*.1,-.115-lw*.14-rl*.03,-.2+lw*.06+kick*.025).applyQuaternion(_b.setFromAxisAngle(AX,p*(1-lw*.5))).add(_h);m.gun.visible=!a.hol;
 _t.set(.012,-.075,.055).applyQuaternion(GQ).add(GP);ik2(SL.upperarm_r,SL.lowerarm_r,SL.hand_r,_t,PR);setW(SL.hand_r,_a.copy(GQ).multiply(HR));
 const mz=GUNS[W_(a).id].mz;_t.set(-.015,-.06+(a.hol?-.2:0)-rl*.16,mz*.42+rl*.16).applyQuaternion(GQ).add(GP);ik2(SL.upperarm_l,SL.lowerarm_l,SL.hand_l,_t,PL);setW(SL.hand_l,_a.copy(GQ).multiply(HL));
 // 滑走中の足：片足を前へ伸ばし、もう片方はひざを立てる
 if(wS>.02){for(const [e,x,y,z]of[['_l',-.1,.1,-.92],['_r',.13,.07,-.5]]){const f=SL['foot'+e];_t.set(x,y,z).lerp(WP[f],1-wS);ik2(SL['thigh'+e],SL['calf'+e],f,_t,KN);setW(f,_a.setFromAxisAngle(AX,.5*wS).multiply(BQ[f]))}}
 for(const k of ARMS)m.lq[k].copy(LQ[k]);write(m);const vis=a.team!=me.team&&a.scanT>now;for(const x of m.x)x.visible=vis;if(m.tag)m.tag.visible=!G.demo}
// 急な切り替わりをなめらかにつなぐ
function smooth(m,dt,k){if(!m.lq){m.lq=LQ.map(q=>q.clone());m.lp=LP[SL.pelvis].clone();return}const u=1-Math.exp(-k*dt);for(let i=0;i<NB;i++)LQ[i].copy(m.lq[i].slerp(LQ[i],u));LP[SL.pelvis].copy(m.lp.lerp(LP[SL.pelvis],u))}
function write(m){for(let k=0;k<NB;k++)m.bones[k].quaternion.copy(LQ[k]);m.bones[SL.pelvis].position.copy(LP[SL.pelvis]);m.gun.position.copy(GP);m.gun.quaternion.copy(GQ)}
