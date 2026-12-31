'use strict';{
const $=i=>document.getElementById(i),T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z);
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ===== データ ===== */
// v=弾の速さ(m/s)、z=倍率と感度の組、cyc=1発ごとに手で動かす部分 [始まり, 終わり, 動く長さ]、bolt=自動で動く部分の長さ
// thump=重ねる低音 [高さ, 長さ, 強さ]、shell=薬莢 [太さ, 長さ, 色]、fl=発砲炎の大きさ、heat=1発ごとの熱（煙が出る）
const BR='#c99a3c',WEAPONS={
 ar:{name:'ツムジ',type:'アサルト',info:'中距離の万能型。連射で押し切る。',dmg:18,rpm:690,mag:28,rel:1.9,spread:2.2,ads:.22,kick:.62,side:.22,fov:.72,move:.95,far:[35,70,.75],head:1.75,auto:1,range:[8,28],v:690,bolt:.04,thump:[125,.1,.55],shell:[.0046,.026,BR],fl:1,heat:.05},
 smg:{name:'ミゾレ',type:'SMG',info:'近距離で最速。動きながら撃てる。',dmg:14,rpm:960,mag:30,rel:1.6,spread:2.6,ads:.75,kick:.42,side:.3,fov:.82,move:1,far:[16,40,.6],head:1.5,auto:1,range:[4,14],v:520,bolt:.045,thump:[150,.07,.4],shell:[.0045,.017,BR],fl:.8,heat:.035},
 sg:{name:'ドラム',type:'ショットガン',tag:'散弾銃',info:'懐に入れば2発で倒せる。',dmg:11,pel:10,rpm:105,mag:6,rel:2.3,spread:3.3,ads:2.5,kick:3.2,side:.5,fov:.86,move:1,far:[8,22,.35],head:1.25,range:[2,8],v:420,cyc:[.14,.44,.075],pump:1,thump:[95,.2,1],shell:[.0095,.05,'#d4492c'],fl:1.7,heat:.22},
 dmr:{name:'カンナ',type:'マークスマン',tag:'単発銃',info:'1発が重い単発銃。中〜遠距離向き。',dmg:43,rpm:250,mag:12,rel:2.1,spread:2.4,ads:.05,kick:1.6,side:.3,fov:.5,move:.93,far:[60,95,.85],head:1.9,range:[16,45],v:760,z:'dmr',bolt:.05,thump:[110,.14,.7],shell:[.0052,.034,BR],fl:.6,heat:.12},
 sr:{name:'ハクロ',type:'スナイパー',tag:'狙撃銃',info:'頭に当てれば一撃。スコープ付き。',dmg:115,rpm:48,mag:4,rel:2.9,spread:5,ads:0,kick:4.5,side:.6,fov:.24,move:.9,far:[90,120,1],head:2.05,scope:1,range:[24,60],v:820,z:'sr',cyc:[.3,.85,.07],lift:1,thump:[80,.28,1.1],shell:[.0062,.05,BR],fl:1.5,heat:.35},
 br:{name:'ヒバナ',type:'バースト銃',tag:'バースト',info:'1回で3発。3発とも当てると強い。',dmg:22,rpm:900,burst:3,gap:.25,mag:27,rel:2,spread:2.2,ads:.12,kick:.8,side:.2,fov:.62,move:.95,far:[40,80,.8],head:1.8,auto:1,range:[10,32],v:710,bolt:.045,thump:[115,.11,.65],shell:[.0048,.028,BR],fl:1.05,heat:.06},
 lmg:{name:'ナルカミ',type:'軽機関銃',tag:'軽機関銃',info:'54発。撃ち続けるほど弾がまとまる。持ち替えと弾込めは遅い。',dmg:19,rpm:600,mag:54,rel:3.4,spread:3.4,ads:.5,tight:1,kick:.6,side:.3,fov:.74,move:.9,far:[40,80,.8],head:1.6,auto:1,range:[8,32],v:680,sw:.6,bolt:.05,thump:[98,.13,.85],shell:[.0052,.034,BR],fl:1.35,heat:.05},
 db:{name:'フタバ',type:'二連散弾銃',tag:'二連散弾',info:'2発だけ。至近距離なら最強。',dmg:10,pel:13,rpm:230,mag:2,rel:1.7,spread:4,ads:3.4,kick:3.8,side:.7,fov:.88,move:1,far:[7,18,.3],head:1.2,range:[1,7],v:400,sw:.3,thump:[85,.24,1.15],fl:2,heat:.3},
 rv:{name:'シキミ',type:'リボルバー',tag:'リボルバー',info:'小さいのに重い6発。持ち替えが速い。',dmg:45,rpm:165,mag:6,rel:1.8,spread:1.7,ads:.25,kick:2.6,side:.4,fov:.74,move:1,far:[25,55,.7],head:1.9,range:[6,24],v:460,sw:.24,cyl:-.022,bolt:.02,thump:[105,.16,.9],fl:1.25,heat:.16},
 rg:{name:'イナズマ',type:'電磁銃',tag:'電磁銃',info:'押している間に電気をため、0.45秒で放つ。離すと中止。',dmg:88,rpm:85,chg:.45,mag:6,rel:2.4,spread:3,ads:0,kick:3.2,side:.3,fov:.5,move:.92,far:[90,130,1],head:1.6,auto:1,range:[16,50],v:1500,z:'dmr',thump:[70,.22,1],col:0x7fe7ff,fl:1.4,heat:.12}};
// 反動の形：[発数, 横, 縦] を結んだ線（度）。毎回同じ形なので、逆へなぞれば抑えられる
const PAT={ar:[[0,0,0],[6,.5,4.2],[13,-1.6,8],[20,1.8,10.6],[28,.4,13]],smg:[[0,0,0],[8,-.8,3.6],[16,1.5,6.4],[24,-.5,8.4],[30,1.1,9.8]],sg:[[0,0,0],[6,.6,19]],dmr:[[0,0,0],[4,.8,6.2],[8,-.7,12.2],[12,.5,18]],sr:[[0,0,0],[4,.7,18]],br:[[0,0,0],[3,.7,2.6],[6,-.3,4.6],[12,1.2,7.6],[20,-.9,10.6],[27,.6,12.6]],lmg:[[0,0,0],[8,-.7,5],[20,1.7,8.6],[34,-1.7,11.6],[54,1.1,14.5]],db:[[0,0,0],[2,.7,8.5]],rv:[[0,0,0],[3,.7,8],[6,-.5,15]],rg:[[0,0,0],[3,-.5,8.5],[6,.4,16]]};
const patAt=(id,i)=>{const P=PAT[id];for(let k=1;k<P.length;k++)if(i<=P[k][0]||k==P.length-1){const a=P[k-1],b=P[k],t=Math.min(1,(i-a[0])/(b[0]-a[0]));return[a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}};
// シールドの段階：[必要な与ダメージ, 上限, 色, 名前]。試合中に与えたダメージで育つ
const SHL=[[0,50,'#eef1f5','白'],[400,75,'#4aa3ff','青'],[1000,100,'#bb7bff','紫'],[2000,125,'#ff5147','赤']];
const CLASSES={
 hayate:{name:'ハヤテ',sub:'機動役。フックで飛び込む。',q:'フック',z:'疾風',qcd:13,zneed:1300,col:0xf2b632,ztext:'疾風　移動とリロードが加速'},
 mihari:{name:'ミハリ',sub:'索敵役。壁越しに敵を見る。',q:'探知波',z:'千里眼',qcd:20,zneed:1500,col:0xc6e04a,ztext:'千里眼　敵を常時表示'},
 iwato:{name:'イオリ',sub:'防衛役。弾を防ぐ壁を張る。',q:'防壁',z:'塩の雨',qcd:24,zneed:1700,col:0xb58cf0,ztext:'塩の雨　着弾まで離れて'}};
const DIFF={easy:{name:'やさしい',react:.62,err:4.6,turn:4.5,dmg:.6},normal:{name:'ふつう',react:.4,err:3,turn:7,dmg:.8},hard:{name:'つよい',react:.23,err:1.8,turn:11,dmg:1}};
const NAMES=['シオン','ヒナタ','コハル','レンゲ','スズ','クルミ','アサギ','ユズ','ナギ','ホタル','アカリ','ミオ','チトセ','ルカ'];
// 操作：[id, 表示名, 初期キー, Apex配置のキー]
const ACT=[['fwd','前進',['KeyW','ArrowUp']],['back','後退',['KeyS','ArrowDown']],['left','左へ',['KeyA','ArrowLeft']],['right','右へ',['KeyD','ArrowRight']],['sprint','ダッシュ',['ShiftLeft','']],['jump','ジャンプ・壁登り（長押し）',['Space','']],['crouch','しゃがみ・スライディング（長押し）',['KeyC',''],['ControlLeft','']],['crouchT','しゃがみ・スライディング（切り替え）',['',''],['KeyC','']],['fire','撃つ',['Mouse0','']],['ads','狙う（長押し）',['Mouse2','']],['adsT','狙う（切り替え）',['','']],['reload','リロード',['KeyR','']],['w1','メイン武器',['Digit1','']],['w2','サブ武器',['Digit2','']],['holster','武器をしまう・取り出す',['Digit3','']],['next','武器を持ち替える',['WheelUp','WheelDown']],['q','固有アビリティ',['KeyQ','']],['z','アルティメット',['KeyZ','']],['nade','グレネード',['KeyG','']],['heal','シールド回復',['Digit4','']],['melee','格闘',['KeyV','']],['ping','ピン（味方に知らせる）',['Mouse1','']],['use','ジップラインに乗る',['KeyE','']],['score','スコア表（長押し）',['Tab','']]];
const binds=apex=>Object.fromEntries(ACT.map(([k,,x,y])=>[k,[...(apex&&y||x)]]));
const CODES={Space:'Space',Tab:'Tab',ShiftLeft:'左Shift',ShiftRight:'右Shift',ControlLeft:'左Ctrl',ControlRight:'右Ctrl',AltLeft:'左Alt',AltRight:'右Alt',Enter:'Enter',CapsLock:'CapsLock',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Mouse0:'左クリック',Mouse1:'ホイール押し',Mouse2:'右クリック',Mouse3:'マウス4',Mouse4:'マウス5',WheelUp:'ホイール上',WheelDown:'ホイール下',Backquote:'半角/全角',Minus:'-',Equal:'^',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:':',BracketLeft:'@',BracketRight:'['};
const codeName=c=>!c?'':CODES[c]||c.replace(/^Key|^Digit/,'').replace(/^Numpad/,'テンキー');
const keyOf=k=>{const v=S.b[k].filter(Boolean);return v.length?codeName(v[0]):'未設定'};
let S={map:'salt',look:'1',cls:'hayate',w1:'ar',w2:'sg',size:'6',diff:'normal',asens:5,dpi:800,adsMul:1,adsDmr:1,adsSr:1,xc:'#ffffff',xl:9,xt:2,xg:4,xd:true,xo:true,xdyn:true,xa:1,zAr:0,zDmr:2,zSr:4,sk:'cross',sc:'#150a12',st:2,sd:false,sz:37,sv:1,dk:'dot',dc:'#ff3a1f',ds:1,raw:true,inv:false,fs:true,afov:90,vol:.6,bgm:.35,q:1,b:binds()};
// 覗いたときのズーム（tan比）。プレイヤーは設定の倍率、0は銃ごとの標準。3倍以上はスコープの画面になる
const ZF=d=>{const k=d.scope?S.zSr:d.z=='dmr'?S.zDmr:S.zAr;return k>0?1/k:d.fov},SCO=d=>!!d.scope||ZF(d)<=.34;
try{const o=JSON.parse(localStorage.getItem('saltline')||'{}');for(const k in S)if(k!='b'&&typeof o[k]===typeof S[k])S[k]=o[k];if(o.adsDmr==null&&typeof o.adsMul=='number')S.adsDmr=S.adsSr=o.adsMul;if(o.b)for(const k in S.b)if(Array.isArray(o.b[k]))S.b[k]=[0,1].map(i=>typeof o.b[k][i]=='string'?o.b[k][i]:'');
 // 旧版の設定を引き継ぐ
 if(o.b&&!o.b.ping&&Object.values(o.b).some(v=>Array.isArray(v)&&v.includes('Mouse1')))S.b.ping=['',''];
 if(o.b&&!o.b.holster&&Object.keys(o.b).some(k=>Array.isArray(o.b[k])&&o.b[k].includes('Digit3')))S.b.holster=['','']; // あとから増えた操作が、割り当て済みのキーと重ならないようにする
 if(o.asens===undefined&&o.sens>0&&o.sens!=1)S.asens=+(o.sens*5.47).toFixed(2);if(o.afov===undefined&&o.fov>0&&o.fov!=100)S.afov=clamp(Math.round(2*Math.atan(Math.tan(o.fov*Math.PI/360)*.75)*180/Math.PI),70,120)}catch(e){}
if(!CLASSES[S.cls])S.cls='hayate';if(!WEAPONS[S.w1])S.w1='ar';if(!WEAPONS[S.w2])S.w2='sg';if(!DIFF[S.diff])S.diff='normal';if(!+S.size)S.size='6';
const save=()=>{try{localStorage.setItem('saltline',JSON.stringify(S))}catch(e){}};

