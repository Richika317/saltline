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
function gunModel(id){const o=newAcc(),mg=newAcc();let mz,sy,tg=o;const MAG=f=>{tg=mg;f();tg=o}; // MAG の中で作った部品は弾倉：一人称のリロードで外れる
 const add=(g,c,m,M4)=>{g=g.index?g.toNonIndexed():g;const u=g.attributes.uv,q=GM[m||'poly'];for(let i=0;i<u.count;i++)u.setXY(i,q[0],q[2]*10+q[1]);vgeo(tg,g,c,M4)};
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
  MAG(()=>{ex([[.075,-.06],[.14,-.05],[.15,-.1],[.166,-.15],[.188,-.2],[.132,-.224],[.112,-.17],[.094,-.115]],.027,GR2,'metal',0,.004);for(let i=0;i<3;i++)bx(.03,.0035,.05,0,-.1-i*.035,.123+i*.012,INK,'metal',.26,.001);ex([[.128,-.212],[.19,-.188],[.197,-.204],[.135,-.232]],.033,AC,'paint',0,.004);});
  trig(.02,-.064);grip(-.046,-.062);fore(.35,-.03);lamp(.48,.012,.033);
  cy(.0135,.17,0,.03,-.215,GR2,'metal',16);stock(-.2,.13,.028,LT);for(let i=0;i<4;i++)cy(.0142,.004,0,.03,-.16-i*.014,INK,'metal',16);
  bx(.004,.012,.03,-.0238,.04,-.05,'#7fe7f0','glow',0,.0015);bx(.028,.009,.03,0,.068,-.128,INK,'metal',0,.003);for(const s of[-1,1])bx(.012,.007,.012,s*.02,.068,-.136,MD,'steel',0,.002);ringm(.57,-.03);optic(.02)}
 if(id=='smg'){sy=.112;const AC='#e2a336'; // ミゾレ：琥珀色の外板の小型機関銃。穴あきの放熱筒、細長い弾倉、伸縮式の銃床
  loft([[-.12,.002,.04,.036,.008],[-.1,-.004,.058,.046,.011],[.17,-.004,.058,.046,.011],[.205,.0,.046,.04,.011]],DK,'metal');
  ex([[-.086,.004],[-.086,.036],[-.07,.05],[.07,.05],[.126,.008],[.12,.004]],.054,AC,'paint',0,.003,[[[-.02,.02],[.05,.02],[.05,.038],[-.02,.038]]]);bx(.049,.016,.066,0,.029,.015,'#0c0b0e','steel',0,.002);ex([[.084,.05],[.15,.05],[.19,.014],[.19,.004],[.142,.004]],.054,LT,'paint',0,.003);
  loft([[-.1,-.046,.0,.036,.006],[-.02,-.064,.0,.04,.007],[.11,-.064,.0,.04,.007],[.172,-.04,.0,.036,.006]],GR2,'poly');rail(-.09,.17,.064);bolts(.018,[-.1,.186],.0238);line(-.08,.06,.012,.0275);label(-.078,.044,.0275,INK,2);label(-.078,.044,-.0275,INK,2);stripe(.14,.026,.0275,INK);stripe(.14,.026,-.0275,INK);
  la([[.0001,.19],[.0215,.19],[.0245,.198],[.0245,.3],[.02,.31],[.0001,.31]],.014,DK,'metal');for(let i=0;i<4;i++)for(let a=0;a<8;a++)add(new T.CylinderGeometry(.0042,.0042,.003,10),'#060608','rubber',mx(Math.cos(a*.785)*.0242,.014+Math.sin(a*.785)*.0242,-(.214+i*.024),0,0,a*.785+Math.PI/2));
  la([[.0001,.3],[.0105,.3],[.0105,.37],[.016,.374],[.016,.4],[.012,.404],[.0001,.404]],.014,MD,'steel');mz=-.41;
  MAG(()=>{ex([[.062,-.06],[.108,-.06],[.116,-.15],[.122,-.25],[.076,-.25],[.07,-.15]],.026,GR2,'metal',0,.004);for(let i=0;i<5;i++)cx(.004,.029,0,-.092-i*.032,.09+i*.0015,'#c99a3c','steel',8);ex([[.071,-.244],[.127,-.244],[.13,-.262],[.069,-.262]],.032,AC,'paint',0,.004);});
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
  MAG(()=>{ex([[.06,-.058],[.15,-.05],[.15,-.12],[.06,-.126]],.033,GR2,'metal',0,.005);ex([[.056,-.12],[.154,-.114],[.154,-.13],[.056,-.136]],.039,AC,'paint',0,.004);});trig(.0,-.06);grip(-.062,-.058);legs(.37,-.036);
  loft([[-.39,.008,.03,.022,.005],[-.17,.004,.03,.03,.006]],DK,'metal');loft([[-.39,-.074,-.054,.02,.005],[-.37,-.074,-.05,.02,.005],[-.15,-.03,-.01,.026,.005]],DK,'metal');ex([[-.4,.042],[-.386,.042],[-.386,-.092],[-.4,-.096],[-.414,-.07],[-.414,.02]],.046,INK,'rubber',0,.006);
  ex([[-.2,.036],[-.34,.036],[-.348,.062],[-.332,.076],[-.21,.076],[-.196,.06]],.04,LT,'paint',0,.011);for(const s of[-1,1])cy(.004,.03,s*.012,.03,-.27,MD,'steel',8);cy(.007,.07,0,-.1,-.36,MD,'steel',10);cy(.012,.012,0,-.14,-.36,INK,'rubber',12);
  la([[.0001,-.1],[.023,-.1],[.026,-.092],[.026,-.05],[.0185,-.04],[.0185,.13],[.03,.16],[.034,.168],[.034,.24],[.031,.244],[.0001,.244]],.108,'#17151b','metal');cy(.03,.002,0,.108,.245,'#0e1a22','glass',28);cy(.022,.002,0,.108,-.101,'#0e1a22','glass',24);la([[.0342,.176],[.0352,.178],[.0352,.186],[.0342,.188]],.108,AC,'paint');
  cx(.012,.024,0,.138,.05,DK,'metal',16);cx(.0125,.006,0,.152,.05,MD,'steel',16);cx(.012,.024,.03,.108,.05,DK,'metal',16);cx(.0125,.006,.044,.108,.05,MD,'steel',16);
  for(const f of[-.02,.11]){ex([[f-.012,.058],[f+.012,.058],[f+.014,.094],[f-.014,.094]],.03,DK,'metal',0,.004);la([[.0195,f-.01],[.0215,f-.008],[.0215,f+.008],[.0195,f+.01]],.108,DK,'metal')}bx(.004,.012,.03,.0295,.02,-.09,'#7fe7f0','glow',0,.0015)}
 return{o,mg,mz,sy}}
const GUNS={};for(const k in WEAPONS){const g=gunModel(k);const all=newAcc();for(const q in all)all[q]=g.o[q].concat(g.mg[q]);GUNS[k]={geo:bake(all),body:bake(g.o),mag:bake(g.mg),mz:g.mz,sy:g.sy}}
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
// 体の材質。布の織り目、肌、髪、革は、両腕を広げた姿勢での位置(vOb)から描く。動いても模様は体に付いたまま。
// 種類(pm.z)：0=布 1=肌 2=髪 3=革や樹脂 4=金属 5=目 6=装備の塗装
const BODY_LIB=`uniform vec3 uT;varying vec3 vOb,vPm;varying float vGlow;`;
const BODY_FRAG=`
vec3 p=vOb;float kind=vPm.z,dR=vPm.x,dM=vPm.y,dH=0.,fw=length(fwidth(p))+1e-6,near=smoothstep(.012,.002,fw);vec3 col=diffuseColor.rgb,dE=col*vGlow*1.7;
if(kind<.5){vec2 g=vec2(p.x+p.z*.8,p.y)*700.;float w=sin(g.x)*sin(g.y);dH+=w*.00012*near;col*=.94+.1*w*near;col*=.9+.2*n21(vec2(p.x+p.z,p.y)*14.);}
else if(kind<1.5){float n=n21(p.xy*900.+p.z*700.);dR+=(n-.5)*.12*near;col*=.97+.06*n21(p.xy*60.+p.z*40.);}
else if(kind<2.5){float st=n21(vec2((p.x+p.z)*420.,p.y*26.));col*=.72+.6*st;dR+=(st-.5)*.3;dH+=st*.0004*near;}
else if(kind<3.5){float n=n21(p.xy*1300.+p.z*900.);dH+=n*.00008*near;dR+=(n-.5)*.14;col*=.92+.14*n21(p.xy*30.+p.z*25.);}
else if(kind<4.5){dR+=(n21(vec2(p.y*40.,(p.x+p.z)*1200.))-.5)*.1;}
else if(kind<5.5){dR=.12;}
else{dR+=n21(p.xy*700.+p.z*500.)*.06;}
diffuseColor.rgb=col;`;
const bodyMat=team=>{const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0,envMapIntensity:.8,side:T.DoubleSide});m.userData.uni={uT:{value:new T.Color(TEAMC(team)[0])}};
 // 輪郭に沿って薄く光らせる：背景から浮かせ、チームの色も少し乗せる。肌は光が透けたように赤みを足す
 detail(m,['attribute vec3 pm;attribute float glow;varying vec3 vOb,vPm;varying float vGlow;','vOb=position;vPm=pm;vGlow=glow;'],[BODY_LIB,BODY_FRAG,`{float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.2);dE+=mix(vec3(.45,.6,.9),uT*2.,.4)*f*.3;if(kind>.5&&kind<1.5)dE+=vec3(.5,.12,.06)*diffuseColor.rgb*f*1.4;}`]);return m};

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
 RIGS[c]={d,pos,qpos:q,skin:bin(Uint8Array,d.skin,d.nv*4),wgt:bin(Uint8Array,d.wgt,d.nv*4),mat:bin(Uint8Array,d.mat,d.nv),idx:bin(Uint16Array,d.idx,d.ni),loc,inv,jp,LP:BM.body.map(bi=>loc[bi]),BP,BAX,k:d.k,reach:(BP[slot('lowerarm_l')].distanceTo(BP[slot('upperarm_l')])+BP[slot('hand_l')].distanceTo(BP[slot('lowerarm_l')]))/.55}}
const TEAMC=t=>t?['#c8341a','#6f241b','#e2573a']:['#0e93a2','#125863','#3fb8c4'];
// 服の色：材質の名前ごとに、チームの色（0=主 1=濃い 2=明るい）か決まった色に置き換える。書いていない材質は原データの色のまま
const WEAR={hayate:{LightBlue:0,Blue:1},mihari:{Green:(x,y,z)=>z>.085&&y>1.02?'#57523a':0,LightGreen:(x,y,z)=>z>.085&&y>1.02?'#6b6548':2},iwato:{Swat_Black:(x,y,z)=>y>1.0&&y<1.5&&Math.abs(x)<.26?0:undefined}};
const MATK=n=>/^Skin/.test(n)?[.6,0,1]:/Hair|Eyebrow|Moustache|Beard/.test(n)?[.55,0,2]:/^Eye/.test(n)?[.15,0,5]:/Metal|Gold|Earring/.test(n)?[.35,.9,4]:/Visor/.test(n)?[.08,1,4]:/Black|Grey|Brown/.test(n)?[.72,0,3]:[.86,0,0];
// 面の向き：なだらかな所は丸く、角度のきつい所は折り目にする（同じ場所の頂点は、色が違っても1つとして扱う）
function crease(R,cosT){const {pos:P,qpos:Q,idx:I}=R,nf=I.length/3,FN=new Float32Array(nf*3),FU=new Float32Array(nf*3),key=new Map(),vid=new Int32Array(P.length/3),adj=[],a=V(),b=V(),c=V();
 for(let i=0;i<vid.length;i++){const k=((Q[i*3]+32768)*65536+Q[i*3+1]+32768)*65536+Q[i*3+2]+32768;let j=key.get(k);if(j===undefined){j=adj.length;key.set(k,j);adj.push([])}vid[i]=j}
 for(let f=0;f<nf;f++){a.fromArray(P,I[f*3]*3);b.fromArray(P,I[f*3+1]*3).sub(a);c.fromArray(P,I[f*3+2]*3).sub(a);b.cross(c);b.toArray(FN,f*3);b.normalize().toArray(FU,f*3);for(let j=0;j<3;j++)adj[vid[I[f*3+j]]].push(f)}
 const N=new Float32Array(I.length*3);for(let f=0;f<nf;f++)for(let j=0;j<3;j++){let x=0,y=0,z=0;for(const g of adj[vid[I[f*3+j]]])if(FU[g*3]*FU[f*3]+FU[g*3+1]*FU[f*3+1]+FU[g*3+2]*FU[f*3+2]>cosT){x+=FN[g*3];y+=FN[g*3+1];z+=FN[g*3+2]}const l=Math.hypot(x,y,z)||1;N.set([x/l,y/l,z/l],(f*3+j)*3)}return N}
function charGeo(team,cls){const R=RIGS[cls],TC=TEAMC(team),ac='#'+new T.Color(CLASSES[cls].col).getHexString(),k=new T.Color(),P=[],N=[...(R.nrm||(R.nrm=crease(R,.55)))],SI=[],SW=[],C=[],GL=[],PM=[];
 const mk=R.d.mats.map(m=>MATK(m.n));
 for(const i of R.idx){const x=R.pos[i*3],y=R.pos[i*3+1],z=R.pos[i*3+2],mt=R.d.mats[R.mat[i]],m=mk[R.mat[i]];let w=WEAR[cls][mt.n];if(typeof w=='function')w=w(x,y,z);k.set(w===undefined?mt.c:typeof w=='number'?TC[w]:w);P.push(x,y,z);C.push(k.r,k.g,k.b);PM.push(m[0],m[1],m[2]);GL.push(0);for(let j=0;j<4;j++){SI.push(R.skin[i*4+j]);SW.push(R.wgt[i*4+j]/255)}}
 // 装備：ひとつの骨にだけ付く固い部品。座標は、両腕を横に広げた姿勢での位置。関節の位置は体格ごとに違うので、J('骨の名前') を基準に置く
 const MT={paint:[.42,.3,6],metal:[.3,.95,4],leather:[.72,0,3],cloth:[.86,0,0]},J=n=>R.jp(boneI(n));
 const put=(bone,g,c,m,o,x,y,z,rx=0,ry=0,rz=0,glow=0)=>{g=g.index?g.toNonIndexed():g;g.applyMatrix4(mx(o.x+x,o.y+y,o.z+z,rx,ry,rz));const bi=boneI(bone),p=g.attributes.position.array,n=g.attributes.normal.array,q=MT[m];k.set(c);for(let i=0;i<p.length;i+=3){P.push(p[i],p[i+1],p[i+2]);N.push(n[i],n[i+1],n[i+2]);C.push(k.r,k.g,k.b);GL.push(glow);PM.push(...q);SI.push(bi,0,0,0);SW.push(1,0,0,0)}};
 GEAR[cls]&&GEAR[cls](put,J,TC,ac);
 const g=new T.BufferGeometry(),f=(a,n)=>new T.Float32BufferAttribute(a,n);g.setAttribute('position',f(P,3));g.setAttribute('normal',f(N,3));g.setAttribute('color',f(C,3));g.setAttribute('glow',f(GL,1));g.setAttribute('pm',f(PM,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',f(SW,4));return g}
// 役割ごとの小さな装備。人の姿が主役なので、能力に関わるものを1つか2つだけ付ける
const GEAR={
 // ハヤテ：左の前腕にフックの射出機
 hayate(put,J,TC,ac){const o=J('lowerarm_l').lerp(J('hand_l'),.55);put('lowerarm_l',rbox(.12,.03,.056,.012),'#25222a','paint',o,0,.036,0);put('lowerarm_l',cyl(.011,.13,12),'#9a959c','metal',o,-.02,.058,0,0,0,Math.PI/2);put('lowerarm_l',new T.ConeGeometry(.014,.04,4),ac,'paint',o,-.1,.058,0,0,0,Math.PI/2,1.5);
  for(const x of[-.045,.045])put('lowerarm_l',new T.TorusGeometry(.036,.006,6,18),'#25222a','leather',o,x,.0,0,0,Math.PI/2)},
 // ミハリ：背負い袋に探知機のアンテナと受信機
 mihari(put,J,TC,ac){const o=J('spine_03');put('spine_03',cyl(.004,.42,6),'#25222a','metal',o,.1,.3,.2,-.08);put('spine_03',new T.SphereGeometry(.011,10,8),ac,'paint',o,.1,.515,.183,0,0,0,3);
  put('spine_03',rbox(.1,.06,.03,.01),'#25222a','paint',o,0,.03,.262);put('spine_03',cyl(.018,.008,16),ac,'paint',o,0,.03,.279,Math.PI/2,0,0,2.4);put('spine_03',new T.TorusGeometry(.022,.004,6,18),'#d9d2c7','metal',o,0,.03,.279)},
 // イワト：背中に防壁の発生機、両肩に当て板
 iwato(put,J,TC,ac){const o=J('spine_03');put('spine_03',rbox(.25,.2,.07,.022),'#2b2930','paint',o,0,.06,.165);put('spine_03',rbox(.15,.1,.02,.008),TC[0],'paint',o,0,.07,.205);
  for(const s of[-1,1]){put('spine_03',cyl(.03,.13,16),'#25222a','metal',o,s*.085,.1,.21);for(const y of[-.03,0,.03])put('spine_03',new T.TorusGeometry(.031,.005,6,18),ac,'paint',o,s*.085,.1+y,.21,Math.PI/2,0,0,2.4);
   const u=J(s<0?'upperarm_l':'upperarm_r');put(s<0?'upperarm_l':'upperarm_r',rbox(.15,.035,.15,.016),TC[0],'paint',u,s*.035,.075,0,0,0,s*-.3);put(s<0?'upperarm_l':'upperarm_r',rbox(.1,.012,.09,.005),'#d9d2c7','paint',u,s*.03,.097,0,0,0,s*-.3)}}};
const CG={},CGM={};
function makeChar(a){const R=RIGS[a.cls],geo=CG[a.team+a.cls]||(CG[a.team+a.cls]=charGeo(a.team,a.cls)),mat=CGM[a.team]||(CGM[a.team]=bodyMat(a.team)),m={root:new T.Group(),x:[],ph:rnd(1),tw:0,air:0,sl:0,low:0,back:false,lq:null};
 const bones=BM.bones.map((b,i)=>{const o=new T.Bone();o.position.copy(R.loc[i]);o.quaternion.fromArray(REST,i*7+3);return o});BM.bones.forEach((b,i)=>{if(b.p>=0)bones[b.p].add(bones[i])});BM.fingers.forEach((bi,j)=>{const n=BM.bones[bi].n;if(n.endsWith('_l')){const r=BM.fingers.indexOf(boneI(n.slice(0,-1)+'r'))*4;bones[bi].quaternion.set(GRIP[r],-GRIP[r+1],-GRIP[r+2],GRIP[r+3])}else bones[bi].quaternion.fromArray(GRIP,j*4)});
 const arm=new T.Group();arm.matrixAutoUpdate=false;arm.matrix.copy(CM);arm.add(bones[0]);m.root.add(arm);const sk=new T.Skeleton(bones,R.inv);m.bones=BM.body.map(i=>bones[i]);
 const skin=mat=>{const s=new T.SkinnedMesh(geo,mat);s.bind(sk,IDM);s.frustumCulled=false;m.root.add(s);return s};m.body=skin(mat);m.body.castShadow=true;const xr=skin(xrayM);xr.visible=false;xr.renderOrder=5;m.x.push(xr);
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
const GQ=Q4(),GP=V(),_h=V(),_t=V(),PR=V(.5,-.8,.35).normalize(),PL=V(-.6,-.75,.2).normalize(),KN=V(0,.3,-1).normalize(),DTW=Q4(),DS=Q4(),DN=Q4(),DH=Q4(),DPV=Q4(),_e=new T.Euler();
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
 const p=a.pitch,tw=m.tw;DPV.setFromEuler(_e.set(wS*.55,-tw,0,'YXZ'));DEL[SL.pelvis]=DPV;const bl=.36*(1-m.low)*(1-wS);DS.setFromEuler(_e.set(p*.2-wS*.1,tw/3-bl/3,0,'YXZ'));DEL[SL.spine_01]=DEL[SL.spine_02]=DEL[SL.spine_03]=DS;DN.setFromEuler(_e.set(p*.12,bl*.4,0,'YXZ'));DEL[SL.neck_01]=DN;DH.setFromEuler(_e.set(p*.22-wS*.2,bl*.6,0,'YXZ'));DEL[SL.Head]=DH;
 if(wS>.01){_a.copy(CQ).multiply(LQ[SL.root]).invert();LP[SL.pelvis].add(_t.set(0,-.3*wS,.12*wS).applyQuaternion(_a))}
 fk();
 // 銃の位置：肩の間を基準に、狙う角度で回す。走るときや回復中は下げる
 const firing=now-a.fireT<.5,lowT=a.hol||a.healT>0||a.climbing||a.zip||(sp>5.3&&!firing&&!m.back)?1:0;m.low=damp(m.low,lowT,lowT?8:14,dt);const lw=m.low,rl=a.rel>0?Math.sin(clamp(1-a.rel/d.rel,0,1)*Math.PI):0,kick=Math.max(0,.08-(now-a.fireT))/.08;
 _h.copy(WP[SL.upperarm_l]).add(WP[SL.upperarm_r]).multiplyScalar(.5);GQ.setFromEuler(_e.set(p*(1-lw*.7)-lw*.75+rl*.45+kick*.04,lw*.7+rl*.25,-rl*.5-lw*.2,'YXZ'));
 GP.set(.09-lw*.07,-.115-lw*.14-rl*.03,(-.2+lw*.06)*RA+kick*.025).applyQuaternion(_b.setFromAxisAngle(AX,p*(1-lw*.5))).add(_h);m.gun.visible=!a.hol;
 _t.set(.034,-.07,.135).applyQuaternion(GQ).add(GP);ik2(SL.upperarm_r,SL.lowerarm_r,SL.hand_r,_t,PR);setW(SL.hand_r,_a.copy(GQ).multiply(HR));
 const mz=GUNS[W_(a).id].mz;_t.set(-.1,-.022+(a.hol?-.2:0)-rl*.16,Math.max(mz*.42,-.36*RA)+rl*.16).applyQuaternion(GQ).add(GP);ik2(SL.upperarm_l,SL.lowerarm_l,SL.hand_l,_t,PL);setW(SL.hand_l,_a.copy(GQ).multiply(HL));
 // 滑走中の足：片足を前へ伸ばし、もう片方はひざを立てる
 if(wS>.02){for(const [e,x,y,z]of[['_l',-.1,.1,-.92],['_r',.13,.07,-.5]]){const f=SL['foot'+e];_t.set(x,y,z).lerp(WP[f],1-wS);ik2(SL['thigh'+e],SL['calf'+e],f,_t,KN);setW(f,_a.setFromAxisAngle(AX,.5*wS).multiply(BQ[f]))}}
 for(const k of ARMS)m.lq[k].copy(LQ[k]);write(m);const vis=a.team!=me.team&&a.scanT>now;for(const x of m.x)x.visible=vis;if(m.tag)m.tag.visible=!G.demo}
// 急な切り替わりをなめらかにつなぐ
function smooth(m,dt,k){if(!m.lq){m.lq=LQ.map(q=>q.clone());m.lp=LP[SL.pelvis].clone();return}const u=1-Math.exp(-k*dt);for(let i=0;i<NB;i++)LQ[i].copy(m.lq[i].slerp(LQ[i],u));LP[SL.pelvis].copy(m.lp.lerp(LP[SL.pelvis],u))}
function write(m){for(let k=0;k<NB;k++)m.bones[k].quaternion.copy(LQ[k]);m.bones[SL.pelvis].position.copy(LP[SL.pelvis]);m.gun.position.copy(GP);m.gun.quaternion.copy(GQ)}
