"""隊員の体（assets/model/body.json・body.bin の chars と、assets/tex/人_d.webp・人_n.webp）を、MakeHuman の CC0 データから作る。
使い方： python3 tools/make_people.py データのフォルダ
データのフォルダ：npm の ara3d-data（1.4.0、CC0）を展開した package/assets。プログラムは使わず、データだけを読む。
骨と動き（clips、inv、rest、grip）は、いまの body.json・body.bin のものをそのまま使う。先に make_model.mjs で作ってあること。
やること：
  1. 体つきの型（人種、性別、年齢、筋肉、体重）を混ぜて体を作り、服、髪、眉、目、靴を体に合わせる
  2. 少し腕を下ろした姿勢を、両腕を真横に広げた姿勢（動きの骨と同じ）へ組み替える
  3. 骨の重みを、動きの骨（65本）へ移す。服や髪の重みは、下の体から写す
  4. 肌、服、髪、靴、目の絵を、1人1枚（2048）にまとめる。服は灰色にして、ゲーム側で色を塗る
必要なもの：numpy、Pillow
"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

A = Path(sys.argv[1]).resolve(); ROOT = Path(__file__).resolve().parent.parent
TY = {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Int16Array': '<i2'}
def pack(p):
    b = gzip.decompress((A / p).read_bytes()); assert struct.unpack('<I', b[:4])[0] == 827344973
    n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); d = b[8 + n:]
    return h['meta'], {a['name']: np.frombuffer(d, TY[a['type']], a['length'], a['offset']) for a in h['arrays']}
BM, BA = pack('base.pack'); TM, TA = pack('targets.pack'); CAT = json.loads((A / 'catalog.json').read_text())
def target(V, name, w):
    if w == 0: return
    s, n, k = TM['targets'][name]; i = np.cumsum(TA['idx'][s:s + n].astype(np.int64)) & 65535  # 番号も差も「前との差」で入っている
    for c, ax in enumerate('xyz'):
        d = np.cumsum(TA[ax + 'lo'][s:s + n].astype(np.int64) | TA[ax + 'hi'][s:s + n].astype(np.int64) << 8) & 65535
        V[i, c] += np.where(d > 32767, d - 65536, d) * k * w

# 人の設計。mus と wei は -1〜1。top と bottom は服の上下、ゲーム側の色分けに使う
CHARS = {
    'hayate': dict(race='asian', sex='female', skin='young_asian_female', mus=.55, wei=-.25, prop=.6, hair='ponytail01', hairc=(.055, .045, .042), outfit='female_sportsuit01', shoes='shoes02', eye='darkbrown', brow='eyebrow001', lash='eyelashes01'),
    'mihari': dict(race='caucasian', sex='male', skin='middleage_caucasian_male', mus=.35, wei=.05, prop=.5, age=.35, hair='short02', hairc=(.16, .11, .075), outfit='male_casualsuit01', shoes='shoes04', eye='blue', brow='eyebrow010', lash=None),
    'iwato': dict(race='african', sex='male', skin='young_african_male', mus=.95, wei=.35, prop=.4, hair=None, hairc=(.05, .04, .035), outfit='male_casualsuit05', shoes='shoes02', eye='darkbrown', brow='eyebrow007', lash=None),
}
HEAD_Y = 1.57
# 部品の種類。ゲーム側（1b-body.js の KCOL）が、この番号で色と質感を決める
KINDS = ['skin', 'outfit', 'shoes', 'hair', 'eyes', 'brow', 'lash', 'glove', 'inner', 'vest', 'hard', 'patch', 'pants', 'pouch']
# --- 骨の対応
FN = {1: 'thumb', 2: 'index', 3: 'middle', 4: 'ring', 5: 'pinky'}
def bone(n):
    e = {'L': '_l', 'R': '_r'}.get(n[-1], ''); b = n[:-2] if e else n
    if b in ('root', 'pelvis', 'spine05'): return [('pelvis', 1)]
    if b == 'spine04': return [('spine_01', 1)]
    if b == 'spine03': return [('spine_02', 1)]
    if b in ('spine02', 'spine01', 'breast'): return [('spine_03', 1)]
    if b in ('neck01', 'neck02'): return [('neck_01', 1)]
    if b == 'neck03': return [('neck_01', .5), ('Head', .5)]
    if b == 'clavicle': return [('clavicle' + e, 1)]
    if b == 'shoulder01': return [('clavicle' + e, .45), ('upperarm' + e, .55)]
    if b.startswith('upperarm'): return [('upperarm' + e, 1)]
    if b.startswith('lowerarm'): return [('lowerarm' + e, 1)]
    if b == 'wrist' or b.startswith('metacarpal'): return [('hand' + e, 1)]
    if b.startswith('finger'): return [(f'{FN[int(b[6])]}_0{b[8]}{e}', 1)]
    if b.startswith('upperleg'): return [('thigh' + e, 1)]
    if b.startswith('lowerleg'): return [('calf' + e, 1)]
    if b == 'foot': return [('foot' + e, 1)]
    if b.startswith('toe'): return [('ball' + e, 1)]
    return [('Head', 1)]
old = json.loads((ROOT / 'assets/model/body.json').read_text()); obin = (ROOT / 'assets/model/body.bin').read_bytes()
UE = [b['n'] for b in old['bones']]; UP_ = [b['p'] for b in old['bones']]; NB = len(UE); ui = {n: i for i, n in enumerate(UE)}
C4 = np.array([[-1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
UJ = np.array([(C4 @ np.linalg.inv(np.frombuffer(obin, '<f4', 16, old['inv'] + i * 64).reshape(4, 4).T))[:3, 3] for i in range(NB)])
NV = BM['vertexCount']; W = np.zeros((NV, NB))
for v in range(NV):
    for j in range(BA['wOff'][v], BA['wOff'][v + 1]):
        for u, k in bone(BM['bones'][BA['wBone'][j]]['name']): W[v, ui[u]] += BA['wVal'][j] * k
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
JH = {b['name']: b['head'] for b in BM['bones']}; JT = {b['name']: b['tail'] for b in BM['bones']}

norm = lambda v: v / np.linalg.norm(v)
def align(a, b):
    a, b = norm(a), norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def axrot(ax, t):
    ax = norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K

parts = []; off = 0
def put(a):
    global off
    b = a.tobytes(); o = off; parts.append(b); off += len(b); p = -off % 4; parts.append(b'\0' * p); off += p; return o
out = {k: old[k] for k in ('fps', 'bones', 'body')}; out['chars'] = {}; out['clips'] = {}
out['inv'] = put(np.frombuffer(obin, '<f4', NB * 16, old['inv'])); out['rest'] = put(np.frombuffer(obin, '<f4', NB * 7, old['rest'])); out['fingers'] = old['fingers']; out['grip'] = put(np.frombuffer(obin, '<f4', len(old['fingers']) * 4, old['grip']))
for k, c in old['clips'].items(): out['clips'][k] = {**c, 'q': put(np.frombuffer(obin, '<i2', c['n'] * len(old['body']) * 4, c['q'])), 'p': put(np.frombuffer(obin, '<f4', c['n'] * 3, c['p']))}

cat = lambda kind, i: next(x for x in CAT[kind] if x['id'] == i)
tex = lambda n, s=None: (lambda im: im if s is None else im.resize(s, Image.LANCZOS))(Image.open(A / 'textures' / n))
AT = 2048
for cls, D in CHARS.items():
    V = BA['positions'].reshape(-1, 3).astype(float).copy(); sx = D['sex']; age = D.get('age', 0)
    for a, w in (('young', 1 - age), ('old', age)):
        target(V, f"macrodetails/{D['race']}-{sx}-{a}", w); m, g = D['mus'], D['wei']
        for mn, mw in ((('maxmuscle' if m > 0 else 'minmuscle'), abs(m)), ('averagemuscle', 1 - abs(m))):
            for wn, ww in ((('maxweight' if g > 0 else 'minweight'), abs(g)), ('averageweight', 1 - abs(g))):
                k = w * mw * ww; target(V, f'macrodetails/universal-{sx}-{a}-{mn}-{wn}', k); target(V, f'macrodetails/proportions/{sx}-{a}-{mn}-{wn}-idealproportions', k * D['prop'])
    J = lambda n: V[BM['joints'][n]].mean(0)
    # 番号が 13380 から先の点は、服を合わせるための見えない面。大きさ：頭の関節の高さをそろえる。向きはゲームに合わせる（Yが上、-Zが前）
    G = lambda P: np.stack([-P[:, 0], P[:, 1], -P[:, 2]], 1)
    faces = BA['faceVerts'].reshape(-1, 4); fuv = BA['faceUVs'].reshape(-1, 4); reg = BA['regions']; uv0 = BA['uvs'].reshape(-1, 2)
    isbody = (faces < 13380).all(1); bodyv = np.unique(faces[isbody]); floor = V[bodyv, 1].min()
    subs = []; hide = np.zeros(NV, bool)
    def proxy(path, kind):
        m, a = pack(path); n = m['vertexCount']; r = a['refs'].reshape(n, 3); w = a['weights'].reshape(n, 3); sc = np.array([abs(V[p, i] - V[q, i]) / d for i, (p, q, d) in enumerate(m['scale'])])
        P = (V[r] * w[..., None]).sum(1) + a['offsets'].reshape(n, 3) * sc; wt = (W[r] * w[..., None]).sum(1).clip(0); wt /= np.maximum(wt.sum(1, keepdims=True), 1e-9)
        F, U, k = [], [], 0
        for s in a['faceSizes'].tolist(): q = a['faceVerts'][k:k + s]; t = a['faceUVs'][k:k + s]; k += s; [F.append((q[0], q[i], q[i + 1])) or U.append((t[0], t[i], t[i + 1])) for i in range(1, s - 1)]
        # 引き伸ばしすぎる点（眉などで、元の三角形がつぶれている所）は、となりの点の真ん中へ寄せる
        F_ = np.array(F); bad = np.abs(w).max(1) > 2.2
        for v in np.nonzero(bad)[0]: nb = np.unique(F_[(F_ == v).any(1)]); nb = nb[~bad[nb]]; P[v] = P[nb].mean(0) if len(nb) else P[v]; wt[v] = wt[nb].mean(0) if len(nb) else wt[v]
        hide[a['deleteVerts']] = True; subs.append((kind, P, wt, np.array(F), np.array(U), a['uvs'].reshape(-1, 2))); return P
    proxy(cat('outfits', D['outfit'])['file'], 'outfit')
    if D['shoes']: proxy(cat('shoes', D['shoes'])['file'], 'shoes')
    if D['hair']: proxy(cat('hair', D['hair'])['file'], 'hair')
    proxy(CAT['eyeMesh'], 'eyes'); proxy(cat('eyebrows', D['brow'])['file'], 'brow')
    if D['lash']: proxy(cat('eyelashes', D['lash'])['file'], 'lash')
    ok = isbody & ~hide[faces].any(1); q, t = faces[ok], fuv[ok]; tri = lambda a: np.concatenate([a[:, [0, 1, 2]], a[:, [0, 2, 3]]]); subs.insert(0, ('skin', V, W, tri(q), tri(t), uv0))
    low = min(floor, min(P[:, 1].min() for k, P, *_ in subs if k in ('shoes', 'outfit'))); sk = HEAD_Y / (J(JH['head'])[1] - low)
    conv = lambda P: G((P - [0, low, 0]) * sk)
    gear = {}
    # 関節の位置（組み替える前）
    jp = np.full((NB, 3), np.nan); H = lambda n: conv(J(n)[None])[0]
    jp[0] = 0
    for u, n in {'spine_01': 'spine04', 'spine_02': 'spine03', 'spine_03': 'spine02', 'neck_01': 'neck01', 'Head': 'head'}.items(): jp[ui[u]] = H(JH[n])
    for E, e in (('L', '_l'), ('R', '_r')):
        for u, n in {'clavicle': 'clavicle', 'upperarm': 'upperarm01', 'lowerarm': 'lowerarm01', 'hand': 'wrist', 'thigh': 'upperleg01', 'calf': 'lowerleg01', 'foot': 'foot'}.items(): jp[ui[u + e]] = H(JH[f'{n}.{E}'])
        for f, n in FN.items():
            for i in (1, 2, 3): jp[ui[f'{n}_0{i}{e}']] = H(JH[f'finger{f}-{i}.{E}'])
            jp[ui[f'{n}_04_leaf{e}']] = H(JT[f'finger{f}-3.{E}'])
        jp[ui['ball' + e]] = H(JH[f'toe2-1.{E}']); jp[ui['ball_leaf' + e]] = H(JT[f'toe2-3.{E}'])
    hipmid = (jp[ui['thigh_l']] + jp[ui['thigh_r']]) / 2; kk = jp[ui['thigh_l']][1] / UJ[ui['thigh_l']][1]; jp[ui['pelvis']] = hipmid + (UJ[ui['pelvis']] - (UJ[ui['thigh_l']] + UJ[ui['thigh_r']]) / 2) * kk
    for p in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'): jp[ui[p]][0] = 0
    jp[:, 2] -= hipmid[2]; dz = hipmid[2]
    # 組み替え：親から順に、骨の向きを動きの骨の向きへ回す（腕と脚と指だけ）
    R = [np.eye(3) for _ in range(NB)]; nj = jp.copy(); child = {}
    for e in ('_l', '_r'):
        child.update({'upperarm' + e: 'lowerarm' + e, 'lowerarm' + e: 'hand' + e, 'thigh' + e: 'calf' + e, 'calf' + e: 'foot' + e})
        for n in FN.values(): child.update({f'{n}_01{e}': f'{n}_02{e}', f'{n}_02{e}': f'{n}_03{e}', f'{n}_03{e}': f'{n}_04_leaf{e}'})
    for i in range(1, NB):
        p = UP_[i]; Rp = R[p]; nj[i] = nj[p] + Rp @ (jp[i] - jp[p]) if p > 0 or i != 1 else jp[i]; R[i] = Rp; n = UE[i]
        if n in child: c = ui[child[n]]; d = UJ[c] - UJ[i]; d = d * [.35, 1, .35] if n.startswith(('thigh', 'calf')) else d; R[i] = align(Rp @ (jp[c] - jp[i]), d) @ Rp
        elif n.startswith('hand'):  # 手は、指の向きと、人差し指から小指への向きの2つで合わせる
            e = n[-2:]; f = lambda P: norm((P[ui['middle_01' + e]] + P[ui['ring_01' + e]]) / 2 - P[i]); s = lambda P: norm(P[ui['pinky_01' + e]] - P[ui['index_01' + e]])
            def fr(P): x = f(P); y = norm(np.cross(s(P), x)); return np.stack([x, y, np.cross(x, y)], 1)
            R[i] = fr(UJ) @ fr(jp).T
        elif n.startswith('foot'): R[i] = np.eye(3)
    # 前腕のひねり：ひじから手首へ、手の向きへ少しずつ近づける
    def pose(P, wt):
        o = np.zeros_like(P)
        for i in range(NB):
            w = wt[:, i]; k = w > 1e-5
            if not k.any(): continue
            Q = P[k]; X = (Q - jp[i]) @ R[i].T
            if UE[i].startswith('lowerarm'):
                e = UE[i][-2:]; ax = norm(nj[ui['hand' + e]] - nj[i]); L = np.linalg.norm(nj[ui['hand' + e]] - nj[i]); M = R[ui['hand' + e]] @ R[i].T; y = np.array([0, 1, 0]); a = M @ y; a -= ax * (a @ ax); b = y - ax * (y @ ax); tw = np.arctan2(np.cross(b, a) @ ax, b @ a)
                s = np.clip(X @ ax / L, 0, 1) * tw; c = np.cos(s)[:, None]; X = X * c + np.cross(ax, X) * np.sin(s)[:, None] + ax * (X @ ax)[:, None] * (1 - c)
            o[k] += w[k, None] * (X + nj[i])
        return o
    # 1枚の絵の中での置き場所 [x, y, 幅, 高さ]（左上が原点、2048 のうち）。skin は顔だけ大きく取る
    BOX = {'outfit': (0, 0, 1024, 1024), 'head': (1024, 0, 640, 1152), 'skin': (0, 1024, 768, 768), 'hair': (1024, 1152, 1024, 896), 'shoes': (768, 1024, 256, 512), 'eyes': (256, 1792, 256, 256), 'brow': (512, 1792, 256, 256), 'lash': (768, 1792, 256, 256)}
    HC = (.62, .17, .38, .69)  # 肌の絵の中の、顔のある所
    im = Image.new('RGBA', (AT, AT), (255, 255, 255, 255)); nm = Image.new('RGB', (AT, AT), (128, 128, 255)); place = lambda I, k: im.paste(I.convert('RGBA').resize(BOX[k][2:], Image.LANCZOS), BOX[k][:2])
    s = tex(cat('skins', D['skin'])['material']['diffuse']).convert('RGB'); n = s.size[0]; place(s.crop([int(n * v) for v in (HC[0], HC[1], HC[0] + HC[2], HC[1] + HC[3])]), 'head'); place(s, 'skin')
    def grey(I, mean=.5, con=1.0):
        a = (np.asarray(I.convert('RGB'), np.float32) / 255) ** 2.2; L = a @ [.2126, .7152, .0722]; lo = np.asarray(Image.fromarray(np.uint8(np.clip(L, 0, 1) ** (1 / 2.2) * 255)).resize((24, 24), Image.BOX).resize(I.size, Image.BICUBIC), np.float32) / 255; L = L / np.maximum(lo ** 2.2, .012) ** .82; L = mean * (L / np.median(L[L > np.percentile(L, 97) * .08])) ** con
        return Image.fromarray(np.uint8(np.clip(L, 0, 1) ** (1 / 2.2) * 255)).convert('RGB')
    om = cat('outfits', D['outfit'])['material']; place(grey(tex(om['diffuse']), .5, .8), 'outfit')
    if 'normal' in om: nm.paste(tex(om['normal'], BOX['outfit'][2:]).convert('RGB'), BOX['outfit'][:2])
    if D['shoes']: place(grey(tex(cat('shoes', D['shoes'])['material']['diffuse']), .42), 'shoes')
    if D['hair']:
        h = tex(cat('hair', D['hair'])['material']['diffuse']).convert('RGBA').resize(BOX['hair'][2:], Image.LANCZOS); a = np.asarray(h, np.float32) / 255; L = (a[..., :3] ** 2.2) @ [.3, .6, .1]; md = np.median(L[a[..., 3] > .5]); c = np.array(D['hairc'])[None, None] * (L / md)[..., None] ** .8
        al = a[..., 3]; mean = (c * al[..., None]).sum((0, 1)) / al.sum(); c = np.where(al[..., None] < .05, mean, c); h = Image.fromarray(np.uint8(np.dstack([np.clip(c, 0, 1) ** (1 / 2.2), al]) * 255), 'RGBA'); im.paste(h, BOX['hair'][:2])
    place(tex('eyes_' + D['eye'] + '.png'), 'eyes')
    for k, f in (('brow', cat('eyebrows', D['brow'])), ('lash', D['lash'] and cat('eyelashes', D['lash']))):
        if f: a = np.asarray(tex(f['material']['diffuse']).convert('RGBA').resize(BOX[k][2:], Image.LANCZOS)).copy(); a[..., :3] = np.uint8(np.clip(np.array(D['hairc']) * .8, 0, 1) ** (1 / 2.2) * 255); im.paste(Image.fromarray(a, 'RGBA'), BOX[k][:2])
    im.save(ROOT / f'assets/tex/{cls}_d.webp', quality=86, method=6, exact=False); nm.resize((1024, 1024), Image.LANCZOS).save(ROOT / f'assets/tex/{cls}_n.webp', quality=82, method=6)
    # 頂点をまとめる
    KIND = {k: i for i, k in enumerate(KINDS)}; P_, N_, U_, W_, K_, I_ = [], [], [], [], [], []; base = 0; info = []
    # 服は、つながった部品ごとに、上（outfit）と下（pants）に分ける
    def split(n, F):
        r = np.arange(n)
        def f(x):
            while r[x] != x: r[x] = r[r[x]]; x = r[x]
            return x
        for t in F: a, b, c = f(t[0]), f(t[1]), f(t[2]); r[b] = a; r[f(c)] = a
        return np.array([f(i) for i in range(n)])
    handb = np.array([1 if x.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')) else 0 for x in UE]); headb = np.array([1 if x in ('Head', 'neck_01') else 0 for x in UE])
    posed = []
    for kind, P, wt, F, U, uv in subs:
        Q = pose(conv(P) - [0, 0, dz], wt); fk = np.array([kind] * len(F), object)
        if kind == 'skin':
            fk[(wt @ handb)[F].min(1) > .5] = 'glove'
            h_ = len(F) // 2; m = Q[F, 1].mean(1); m = (m[:h_] + m[h_:]) / 2; m = np.r_[m, m]; fk[(fk == 'skin') & (m < nj[ui['neck_01']][1] + .012)] = 'inner'  # 四角形ごとに分けて、えりの境目をそろえる
        if kind == 'outfit':
            c = split(len(Q), F)
            for r in np.unique(c):
                m = c == r; g = m[F[:, 0]]; y = Q[m, 1]; ph = nj[ui['pelvis']][1]
                if y.min() < ph - .2 and y.max() > ph + .3: fk[g & (Q[F, 1].mean(1) < ph + .045)] = 'pants'  # 上下がつながった服は、腰の高さで分ける
                elif y.mean() < ph + .1: fk[g] = 'pants'
        posed.append([kind, Q, wt, F, U, uv, fk])
    # 装備。胴のまわりを角度ごとにはかって、服の外側に沿う筒を作る
    cl = np.concatenate([Q[np.unique(F[np.isin(fk, ['outfit', 'inner', 'pants'])])] for kind, Q, wt, F, U, uv, fk in posed if kind in ('skin', 'outfit')])
    armb = np.array([1 if x.startswith(('upperarm', 'lowerarm')) or handb[i] else 0 for i, x in enumerate(UE)])
    clw = np.concatenate([(wt @ armb)[np.unique(F[np.isin(fk, ['outfit', 'inner', 'pants'])])] for kind, Q, wt, F, U, uv, fk in posed if kind in ('skin', 'outfit')])
    core = cl[clw < .16]; S3, NK, PV, SH = nj[ui['spine_03']], nj[ui['neck_01']], nj[ui['pelvis']], abs(nj[ui['upperarm_l']][0]); ytop = nj[ui['upperarm_l']][1]
    NA = 56; cz = core[(core[:, 1] > PV[1] + .1) & (core[:, 1] < ytop)][:, 2]; cz = (cz.max() + cz.min()) / 2
    def ring(y, h=.03):  # 高さ y での、角度ごとの半径（0度が前、-Z）
        q = core[abs(core[:, 1] - y) < h]; a = np.arctan2(q[:, 0], -(q[:, 2] - cz)); d = np.hypot(q[:, 0], q[:, 2] - cz); i = np.round(a / (2 * np.pi) * NA).astype(int) % NA; r = np.zeros(NA); np.maximum.at(r, i, d)
        g = np.arange(NA); ok = r > .03; r = np.interp(g, np.r_[g[ok] - NA, g[ok], g[ok] + NA], np.tile(r[ok], 3))
        for _ in range(2): r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2)
        return (np.roll(r, 1) + r * 2 + np.roll(r, -1)) / 4
    gP, gF, gU, gK, gW = [], [], [], [], []; bw = lambda **k: np.array([k.get(n, 0) for n in UE], float)
    def tw(p):  # 装備の重み：高さで背骨の骨に分ける
        ys = [nj[ui[n]][1] for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03')]; w = np.zeros(NB); y = p[1]; t = np.interp(y, [ys[0], ys[1] + .03, ys[2] + .05, ys[3] + .08], [0, 1, 2, 3]); i = min(int(t), 2); f = t - i; w[ui[('pelvis', 'spine_01', 'spine_02', 'spine_03')[i]]] = 1 - f; w[ui[('spine_01', 'spine_02', 'spine_03')[i]]] += f; return w
    def mesh(P, F, U, k, W=None): o = sum(len(x) for x in gP); gP.append(np.array(P, float)); gF.append(np.array(F) + o); gU.append(np.array(U, float)); gK.extend([k] * len(F)); gW.append(np.array([tw(p) for p in P]) if W is None else np.tile(W, (len(P), 1)))
    def grid(rows, k, uvs, closed=False, W=None):
        n = len(rows[0]); P = [p for r in rows for p in r]; F = []
        for i in range(len(rows) - 1):
            for j in range(n if closed else n - 1): a, b, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n; F += [(a, c, b), (b, c, d)]
        mesh(P, F, uvs, k, W)
    surf = lambda y, a, o: (lambda r: np.array([np.sin(a) * (np.interp(a % (2 * np.pi), np.arange(NA + 1) / NA * 2 * np.pi, np.r_[r, r[0]]) + o), y, cz - np.cos(a) * (np.interp(a % (2 * np.pi), np.arange(NA + 1) / NA * 2 * np.pi, np.r_[r, r[0]]) + o)]))(ringc(y))
    RC = {}
    def ringc(y):
        k = round(y * 100)
        if k not in RC: RC[k] = ring(k / 100)
        return RC[k]
    def band(y0, y1, th, k, rep_=6, a0=0, a1=2 * np.pi, n=NA):  # 胴に巻く帯（厚みの縁つき）
        cl_ = a1 - a0 > 6.2; A_ = np.linspace(a0, a1, n + 1); H_ = np.linspace(y0, y1, max(2, int((y1 - y0) / .035) + 1)); rows, uv_ = [], []
        prof = [(y0, -.004)] + [(y0 + .001, th * .7)] + [(y, th) for y in H_ + np.r_[.004, np.zeros(len(H_) - 2), -.004]] + [(y1 - .001, th * .7)] + [(y1, -.004)]
        for y, o in prof: rows.append([surf(y, a, o) for a in A_]); uv_ += [((a - a0) / .16, y / .025) for a in A_]
        grid(rows, k, uv_)
        if not cl_:
            for a, s_ in ((a0, 1), (a1, -1)): L_ = [surf(y, a, o) for y, o in prof]; I_n = [surf(y, a, -.004) for y, o in prof]; grid([L_, I_n] if s_ > 0 else [I_n, L_], k, [(0, 0)] * (2 * len(prof)))
    def box(c, hx, hy, hz, R3, k, W=None, b=.006, uvk=1):  # 角を丸めた箱。R3 の列は 右、上、外
        P, F, U = [], [], []
        for ax in range(3):
            for sg in (1, -1):
                u_, v_ = (ax + 1) % 3, (ax + 2) % 3; h = [hx, hy, hz]; o = len(P); g = [-1, -1 + 2 * b / h[u_], 1 - 2 * b / h[u_], 1]; g2 = [-1, -1 + 2 * b / h[v_], 1 - 2 * b / h[v_], 1]
                for i, x in enumerate(g):
                    for j, y in enumerate(g2):
                        q = np.zeros(3); q[ax] = sg * h[ax]; q[u_] = x * h[u_]; q[v_] = y * h[v_]; inn = np.clip(q, [-e + b for e in h], [e - b for e in h]); d = q - inn; l = np.linalg.norm(d); q = inn + d / l * b if l > 1e-9 else q
                        P.append(np.array(c) + R3 @ q); U.append((q[0] / .025 * uvk, q[1] / .025 * uvk))
                for i in range(3):
                    for j in range(3): a, b_, c_, d_ = o + i * 4 + j, o + (i + 1) * 4 + j, o + i * 4 + j + 1, o + (i + 1) * 4 + j + 1; F += [(a, b_, c_), (b_, d_, c_)] if sg > 0 else [(a, c_, b_), (b_, c_, d_)]
        mesh(P, F, U, k, W)
    def frame(y, a, tilt=0): n_ = np.array([np.sin(a), tilt, -np.cos(a)]); n_ /= np.linalg.norm(n_); r_ = np.array([-np.cos(a), 0, -np.sin(a)]); return np.stack([r_, np.cross(n_, r_), n_], 1)
    def pouch(y, a, hx, hy, hz, k='pouch', off_=.012, flap=True):
        R3 = frame(y, a); c = surf(y, a, off_ + hz); box(c, hx, hy, hz, R3, k, W=tw(c))
        if flap: box(c + R3 @ [0, hy * .55, hz * .25], hx + .002, hy * .5, hz + .001, R3, k, W=tw(c)); box(c + R3 @ [0, hy * .0, hz + .0015], hx * .28, hy * .35, .0025, R3, 'hard', W=tw(c), b=.0015)
    def cyl(p0, p1, r0, r1, k, W, n=10):
        p0, p1 = np.array(p0, float), np.array(p1, float); d = norm(p1 - p0); u_ = norm(np.cross(d, [.31, .2, .93])); v_ = np.cross(d, u_); A_ = np.linspace(0, 2 * np.pi, n + 1); cr = lambda p, r: [p + (u_ * np.cos(a) + v_ * np.sin(a)) * r for a in A_]; rows = [cr(p0, 1e-4), cr(p0, r0), cr(p1, r1), cr(p1, 1e-4)]; grid(rows, k, [(0, 0)] * (4 * (n + 1)), W=W)
    yb = PV[1] + (.17 if cls != 'iwato' else .13); ya = ytop - .15; yt = ytop + .005
    band(yb, ya, .012, 'vest'); aa = np.linspace(.3, 1.4, 60); hw = {'hayate': .108, 'mihari': .128, 'iwato': .14}[cls]; fr = float(aa[np.argmax([surf(ya, a, 0)[0] > hw for a in aa])])
    for c0 in (0, np.pi): band(yb + .02, yt, .02 if cls != 'iwato' else .028, 'vest', a0=c0 - fr, a1=c0 + fr, n=22)
    # 肩ひも：前の板の上から肩を越えて後ろの板へ
    allc = np.concatenate([core, cl])
    for sd in (1, -1):
        xs = np.linspace(hw - .062, hw - .012, 4) * sd; zf = surf(yt - .012, .62 * sd, .014)[2]; zb = surf(yt - .012, np.pi - .55 * sd, .014)[2]; Z_ = np.linspace(zf, zb, 13); top, bot = [], []
        for i, z in enumerate(Z_):
            t_, b_ = [], []
            for x in xs:
                q = cl[(abs(cl[:, 0] - x) < .016) & (abs(cl[:, 2] - z) < .016) & (cl[:, 1] > yt - .06)]; y = q[:, 1].max() if len(q) else yt - .02
                if i in (0, 12): y = yt - .02
                t_.append([x, y, z]); b_.append([x, y, z])
            top.append(t_); bot.append(b_)
        T_ = np.array(top)
        for _ in range(2): T_[1:-1, :, 1] = np.maximum(T_[1:-1, :, 1], (T_[:-2, :, 1] + T_[2:, :, 1]) / 2)
        T_[:, :, 1] += .011; e = T_.copy(); e[:, :, 1] -= .014; rows = [np.concatenate([[e[i, 0]], T_[i], [e[i, -1]]]) for i in range(13)]; rows = rows if sd < 0 else [r[::-1] for r in rows]; w_ = tw([0, 1.5, 0]); w_ = w_ * .8 + bw(clavicle_l=.2) if sd * nj[ui['clavicle_l']][0] > 0 else w_ * .8 + bw(clavicle_r=.2)
        grid(rows, 'vest', [(j / 2, i / 1.5) for i in range(13) for j in range(6)], W=w_)
    band(PV[1] + .035, PV[1] + .078, .010, 'pouch')  # 太い腰ベルト
    y1 = yb + .075
    for a in (-.36, 0, .36): pouch(y1, a, .037, .062, .015, off_=.022)          # 弾倉入れ3つ
    pouch(ya + .045, -.1, .062, .036, .010, off_=.022, flap=False); pouch(ya + .046, -.1, .030, .013, .0015, 'patch', off_=.044, flap=False)
    pouch(yt - .085, fr * .8, .02, .045, .013, 'hard', off_=.022, flap=False)       # 無線機
    c = surf(yt - .045, fr * .8, .034); cyl(c, c + [np.sign(c[0]) * .035, .16, -.012], .0045, .0022, 'hard', tw([0, 1.4, 0]))
    for a in (1.25, -1.25): pouch(yb + .055, a, .04, .055, .02)
    pouch(PV[1] + .02, 2.35, .05, .07, .028); pouch(PV[1] + .02, -2.3, .055, .055, .03); pouch(PV[1] + .03, 1.0, .035, .05, .016)
    pouch(yt - .1, np.pi, .06, .025, .0012, 'patch', off_=.021 if cls != 'iwato' else .03, flap=False)  # 背中の所属章
    pouch(yb + .14, np.pi, *((.095, .1, .024) if cls != 'mihari' else (.13, .16, .055)), off_=.02)
    # 右ももの拳銃入れ
    TH, CA = nj[ui['thigh_r']], nj[ui['calf_r']]; q = np.concatenate([Q[np.unique(F)] for kind, Q, wt, F, U, uv, fk in posed if kind == 'outfit']); sx_ = np.sign(TH[0]); yh = TH[1] - .13; m = q[(abs(q[:, 1] - yh) < .04) & (q[:, 0] * sx_ > 0) & (abs(q[:, 2] - TH[2]) < .05)]; xo = abs(m[:, 0]).max(); Rl = np.stack([np.array([0, 0, 1.]), np.array([0, 1., 0]), np.array([sx_, 0, 0])], 1); Rl[:, 0] *= np.sign(np.linalg.det(Rl)); W_t = bw(thigh_r=1)
    box([sx_ * (xo + .016), yh, TH[2]], .042, .085, .014, Rl, 'hard', W_t); box([sx_ * (xo + .02), yh + .105, TH[2] + .012], .02, .035, .012, Rl, 'hard', W_t)
    # ひざ当て
    for e in ('_l', '_r'):
        K_n = nj[ui['calf' + e]]; q2 = q[(abs(q[:, 1] - K_n[1]) < .05) & (abs(q[:, 0] - K_n[0]) < .05)]; z = q2[:, 2].min(); W_k = bw(**{'thigh' + e: .45, 'calf' + e: .55}); rows, uv_ = [], []
        for i, v in enumerate(np.linspace(-1, 1, 9)):
            for_ = []
            for u in np.linspace(-1, 1, 9): k = max(abs(u), abs(v)); for_.append([K_n[0] + u * .058, K_n[1] - .012 + v * .078, z - .022 + .055 * u ** 4 + .022 * u * u + .014 * v ** 4 + (.02 if k == 1 else 0)]); uv_.append((u, v))
            rows.append(for_)
        grid(rows, 'hard' if cls == 'iwato' else 'pouch', uv_, W=W_k)
    # 耳当て式の通信機（口元のマイクつき）
    if cls != 'iwato':
        hq = np.concatenate([Q[np.unique(F)] for kind, Q, *_r in posed if kind in ('skin', 'hair') for F in [_r[1]]]); H_ = nj[ui['Head']]; W_h = bw(Head=1); hq = hq[(hq[:, 1] > H_[1]) & (hq[:, 2] < H_[2] + .1)]; ey = H_[1] + .052; m = hq[(abs(hq[:, 1] - ey) < .03) & (abs(hq[:, 2] - (H_[2] - .005)) < .03)]; xe = abs(m[:, 0]).max(); ze = H_[2] - .004
        for sg in (1, -1): cyl([sg * (xe - .022), ey, ze], [sg * (xe - .004), ey, ze], .036, .036, 'vest', W_h, 18); cyl([sg * (xe - .004), ey, ze], [sg * (xe + .014), ey, ze], .037, .027, 'hard', W_h, 18)
        ht = hq[(abs(hq[:, 0]) < .03) & (abs(hq[:, 2] - ze) < .03)][:, 1].max() + .008; cy = ey + .02; A_ = np.linspace(0, np.pi, 19); rows = [[[np.sign(np.cos(a)) * abs(np.cos(a)) ** .85 * (xe + .001 + o) , cy + np.sin(a) ** .72 * (ht - cy + o) - (0 if 0 < i < 18 else .02), ze + dz_] for o, dz_ in ((-.003, -.012), (.005, -.012), (.005, .012), (-.003, .012), (-.003, -.012))] for i, a in enumerate(A_)]; grid(rows, 'hard', [(0, 0)] * 95, W=W_h)
        fm = np.concatenate([Q[np.unique(F)] for kind, Q, wt, F, *_r in posed if kind == 'skin']); fm = fm[(abs(fm[:, 1] - (H_[1] - .036)) < .02) & (abs(fm[:, 0]) < .05)]; zm = fm[:, 2].min(); sg = 1
        pt = [[sg * (xe + .008), ey - .02, ze - .02], [sg * (xe + .004), ey - .05, ze - .045], [sg * (xe - .022), H_[1] - .032, zm + .035], [sg * .036, H_[1] - .036, zm + .002]]
        for a, b in zip(pt, pt[1:]): cyl(a, b, .0028, .0028, 'hard', W_h, 6)
        cyl(pt[3], [sg * .017, H_[1] - .036, zm - .004], .0075, .0065, 'vest', W_h, 8)
    # 腕章（敵味方の色）
    for e in ('_l', '_r'):
        a, b = nj[ui['upperarm' + e]], nj[ui['lowerarm' + e]]; ax = norm(b - a); q3 = cl[clw > .6]; q3 = q3[q3[:, 0] * a[0] > 0]; t_ = (q3 - a) @ ax / np.linalg.norm(b - a); rows = []; uv_ = []; y_, z_ = np.array([0, 1., 0]), np.array([0, 0, 1.])
        for t in (.42, .425, .475, .525, .53):
            m = q3[abs(t_ - t) < .07]; d = m - a - ((m - a) @ ax)[:, None] * ax; an = np.arctan2(d @ y_, d @ z_); rr = np.linalg.norm(d, axis=1); r_ = [rr[abs((an - g + np.pi) % (2 * np.pi) - np.pi) < .5].max(initial=.03) for g in np.linspace(0, 2 * np.pi, 17)[:-1]]; r_ = np.array(r_); r_ = np.maximum(r_, (np.roll(r_, 1) + np.roll(r_, -1)) / 2); r_ = np.r_[r_, r_[0]] + (.006 if .4225 < t < .5275 else -.004)
            c = a + ax * t * np.linalg.norm(b - a); rows.append([c + (z_ * np.cos(g) + y_ * np.sin(g)) * r_[i] for i, g in enumerate(np.linspace(0, 2 * np.pi, 17))]); uv_ += [(i / 2, t * 8) for i in range(17)]
        grid(rows if ax[0] > 0 else rows[::-1], 'patch', uv_, W=bw(**{'upperarm' + e: 1}))
    gP, gF, gU, gW = (np.concatenate(x) for x in (gP, gF, gU, gW)); posed.append(['gear', gP, gW, gF, gF, gU, np.array(gK, object)])
    for kind, Q, wt, F, U, uv, fk in posed:
        nr = np.zeros_like(Q); a, b, c = (Q[F[:, i]] for i in range(3)); fn = np.cross(b - a, c - a)
        if kind == 'skin':  # 見えない所も使って面の向きを出す（首や手首の境目が折れて見えないように）
            FA = tri(faces[isbody]); a, b, c = (Q[FA[:, i]] for i in range(3)); fa = np.cross(b - a, c - a); [np.add.at(nr, FA[:, i], fa) for i in range(3)]
        elif kind == 'gear': pass
        else: [np.add.at(nr, F[:, i], fn) for i in range(3)]
        if kind == 'gear':  # 角ばった部品は、角度の近い面どうしだけなめらかにする
            fu = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); key = {}; inc = {}
            for f in range(len(F)):
                for v in F[f]: inc.setdefault(tuple(np.round(Q[v], 5)), []).append(f)
        nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); uvf = uv[U]; ishead = kind == 'skin' and (uvf[..., 0].min(1) > HC[0]) & (1 - uvf[..., 1].max(1) > HC[1]) & (1 - uvf[..., 1].min(1) < HC[1] + HC[3]); key = {}
        for f in range(len(F)):
            g = fk[f]; hd = bool(ishead[f]) and g == 'skin' if kind == 'skin' else False
            if kind == 'gear' and np.linalg.norm(fn[f]) < 1e-11: continue
            for c in range(3):
                vi = int(F[f, c])
                if kind == 'gear': m = [x for x in inc[tuple(np.round(Q[vi], 5))] if fu[x] @ fu[f] > .6]; n_ = fn[m].sum(0); n_ = n_ / max(np.linalg.norm(n_), 1e-12); k = (vi, tuple(np.round(n_, 2)), g)
                else: n_ = nr[vi]; k = (vi, int(U[f, c]), g, hd)
                j = key.get(k)
                if j is None:
                    j = key[k] = base + len(key); p = Q[vi] + n_ * (.0022 if g == 'glove' else .0012 if g == 'inner' else 0); u, v = uv[U[f, c]]
                    if kind == 'gear': u, v = u / 40 + .5, v / 40 + .5; U_.append((u % 1, v % 1))   # 装備は絵ではなく、くり返しの座標をそのまま入れる
                    else:
                        v = 1 - v; x, y, w, h = BOX['head' if hd else kind]
                        if hd: u, v = (u - HC[0]) / HC[2], (v - HC[1]) / HC[3]
                        U_.append(((x + np.clip(u, 0, 1) * w) / AT, 1 - (y + np.clip(v, 0, 1) * h) / AT))
                    P_.append(p); N_.append(n_); W_.append(wt[vi]); K_.append(KIND[g])
                I_.append(j)
        base += len(key); info.append(f'{kind} {len(F)}')
    P_ = np.array(P_); lo, hi = P_.min(0), P_.max(0); nv = len(P_); assert nv < 65536; W4 = np.array(W_); si = np.argsort(-W4, 1)[:, :4]; sw = np.take_along_axis(W4, si, 1); sw = np.round(sw / sw.sum(1, keepdims=True) * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); si[sw == 0] = 0
    nj[0] = 0
    out['chars'][cls] = dict(src=D, nv=nv, ni=len(I_), lo=lo.tolist(), hi=hi.tolist(), k=round(float(kk), 4), pos=put(np.round((P_ - lo) / (hi - lo) * 65535 - 32768).astype('<i2')), nor=put(np.c_[np.round(np.array(N_) * 127), np.zeros(nv)].astype('i1')), uv=put(np.round(np.array(U_) * 65535).astype('<u2')), skin=put(si.astype('u1')), wgt=put(sw.astype('u1')), kind=put(np.array(K_, 'u1')), idx=put(np.array(I_, '<u2')), joints=put(nj.astype('<f4')))
    arm = lambda e: np.linalg.norm(nj[ui['lowerarm' + e]] - nj[ui['upperarm' + e]]) + np.linalg.norm(nj[ui['hand' + e]] - nj[ui['lowerarm' + e]])
    print(cls, 'verts', nv, 'tris', len(I_) // 3, 'height %.2f' % hi[1], 'span %.2f' % (hi[0] - lo[0]), 'arm %.2f' % arm('_l'), 'k %.3f' % kk, info)
(ROOT / 'assets/model/body.bin').write_bytes(b''.join(parts)); (ROOT / 'assets/model/body.json').write_text(json.dumps(out, separators=(',', ':'))); print('bytes', off)
