"""隊員6人の体・顔・髪・服（assets/model の chars と、assets/tex の 人_d.webp・人_m.webp）を、数式だけで一から作る。
使い方： python3 tools/make_chars.py [人の名前…]   （そのあと必ず node tools/make_lod.mjs）
ほかの人が作ったモデルや絵は、いっさい使っていない。骨の並びと指の曲がり（inv、rest、grip）だけは、いまの body.json・body.bin のものをそのまま使う（出典は assets/model/CREDITS.md）。
流れ：
  1. 関節の位置（joints）を決める。骨の向きは動きの骨のまま、長さだけを変える
  2. 頭（head）は、横顔の線・幅の表・断面の丸さから作る。目、まつげ、眉、口は、顔の面に沿わせた薄い板で、絵は図形で描く
  3. 髪は、1房ずつ道筋を決めて、先の細い房（lock）を植える
  4. 体と服は、輪切りの大きさの表をつないで作る（tube）。色や模様は、面の上の位置から塗る（paint）
  5. 差し色は青緑で塗り、マスク（_m の白い所）を付ける。朱チームの色はゲーム側で入れ替える
  6. まばたきと笑顔の差分（blink、joy）、髪とすそのゆれやすさ（sway）も入れる
必要なもの：numpy、scipy、Pillow
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import PchipInterpolator, LinearNDInterpolator, NearestNDInterpolator
ROOT = Path(__file__).resolve().parent.parent
KINDS = ['face', 'cloth', 'shoes', 'hair', 'eyes', 'lash', 'light', 'glove', 'body', 'strap', 'hard', 'patch', 'mouth', 'pouch', 'glow', 'steel', 'metal', 'tights', 'halo', 'float', 'coat']  # ゲーム側（1b-body.js）と番号を合わせる
KI = {k: i for i, k in enumerate(KINDS)}
AT = 3072; PX = 1.62   # 絵の大きさと、細かさの倍率
old = json.loads((ROOT / 'assets/model/body.json').read_text()); obin = (ROOT / 'assets/model/body.bin').read_bytes()
UE = [b['n'] for b in old['bones']]; PAR = [b['p'] for b in old['bones']]; NB0 = len(UE); CLN = 10; HCN = 5; CAN = 16; UE += [f'cl{k}_{j}' for k in range(CLN) for j in range(3)] + [f'hr{k}_{j}' for k in range(HCN) for j in range(3)] + [f'ca{k}_{j}' for k in range(CAN) for j in range(3)]; PAR += [1] * ((CLN + HCN + CAN) * 3); NB = len(UE); ui = {n: i for i, n in enumerate(UE)}
C4 = np.array([[-1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
UJ = np.array([(C4 @ np.linalg.inv(np.frombuffer(obin, '<f4', 16, old['inv'] + i * 64).reshape(4, 4).T))[:3, 3] for i in range(NB0)] + [[0, .9, 0]] * ((CLN + HCN + CAN) * 3))
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
S = .0005  # 線の境目のぼかし（m）
band = lambda x, a, b, s=S: ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x))
below = lambda x, a, s=S: 1 - ss(a - s, a + s, x)
above = lambda x, a, s=S: ss(a - s, a + s, x)
tab = lambda T: (lambda x: PchipInterpolator(*zip(*T))(np.clip(x, T[0][0], T[-1][0])))
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) if isinstance(h, str) else np.array(h, float)
mix = lambda a, b, t: hexc(a) * (1 - t) + hexc(b) * t
METAL = {'#c9963c', '#f4cf8a', '#ffc247', '#f2b93b', '#f0c14a', '#e8b84a', '#e9b949', '#f0c04f', '#e6b858', '#cfd6e6'}   # この色で塗った所は、金属として光らせる（絵の透け具合 .8 が目印）
SKC = [None]
GLOW = {'#8ff3ff': 1., '#ffe27a': 1., '#ffa9e6': 1., '#c9a4ff': 1., '#c8ff8a': 1., '#ffb45e': 1., '#ff8a5c': 1., '#e9fbff': 1.}   # この色で塗った所は、自分で光る（マスクの2枚目に入る）
KM = lambda kind, col: 'metal' if kind == 'cloth' and isinstance(col, str) and col in METAL else kind
ACC = '#22a9dc'   # 差し色（青緑チーム）

parts = []; off = 0
class Off(int): pass   # body.bin の中の位置。6人を同時に作ったあと、つなぐときにずらす
def put(a):
    global off
    b = a.tobytes(); o = Off(off); parts.append(b); off += len(b); p = -off % 4; parts.append(b'\0' * p); off += p; return o
out = {k: old[k] for k in ('bones', 'body')}; out['chars'] = {}
out['inv'] = put(np.frombuffer(obin, '<f4', NB0 * 16, old['inv'])); out['rest'] = put(np.frombuffer(obin, '<f4', NB0 * 7, old['rest'])); out['fingers'] = old['fingers']; out['grip'] = put(np.frombuffer(obin, '<f4', len(old['fingers']) * 4, old['grip']))

# ---------- 関節。左が -X、前が -Z ----------
def _fing(m, L, dz, dy=-.0016): return [(m[0] + sum(L[:k]) * (1 - dz * dz * .5), m[1] + dy * k, m[2] + sum(L[:k]) * dz) for k in range(4)]
HANDJ = dict(index=_fing((.0845, .0015, -.0245), (.0440, .0255, .0225), -.045), middle=_fing((.0875, .0030, -.0060), (.0485, .0295, .0235), .004), ring=_fing((.0830, .0020, .0115), (.0450, .0275, .0235), .045), pinky=_fing((.0755, -.0010, .0275), (.0355, .0205, .0205), .090),
    thumb=[(.0170, -.0085, -.0185), (.0500, -.0205, -.0400), (.0800, -.0315, -.0545), (.1040, -.0405, -.0650)])   # 手首から見た、指の関節（x=指先、y=手の甲、z=小指の側）。長さは、人の手の骨の割合に合わせる（手のひら46%、中指54%）
CHIN = 1.424; HH = .232   # あごの高さと、頭の高さ
def joints():
    J = UJ.copy()
    fix = dict(root=(0, 0, 0), pelvis=(0, .905, .012), spine_01=(0, 1.0, .004), spine_02=(0, 1.095, .0), spine_03=(0, 1.205, .008), neck_01=(0, 1.385, .022), Head=(0, 1.452, .010))
    for n, p in fix.items(): J[ui[n]] = p
    for s, e in ((-1, '_l'), (1, '_r')):
        side = dict(clavicle=(.018, 1.352, .0), upperarm=(.120, 1.342, .016), lowerarm=(.338, 1.345, .018), hand=(.546, 1.345, .016), thigh=(.078, .885, .006), calf=(.080, .478, .010), foot=(.080, .083, .030), ball=(.080, .017, -.068), ball_leaf=(.080, .017, -.125))
        for n, p in side.items(): J[ui[n + e]] = (p[0] * s, p[1], p[2])
        h = J[ui['hand' + e]]   # 手：手首から指の付け根までより、指のほうが長い。中指がいちばん長く、小指の付け根は手首寄り。親指は手首のすぐ先の関節から動く
        for n, P_ in HANDJ.items():
            for q, p in zip(('_01', '_02', '_03', '_04_leaf'), P_): J[ui[n + q + e]] = h + np.array([p[0] * s, p[1], p[2]])
    return J

HR = .010   # 高さの絵の幅（-5mm〜+5mm）
# ---------- 部品をためる入れ物 ----------
class Body:
    def __init__(s, name): s.name = name; s.J = joints(); s.g = {k: [] for k in 'P N U W K S B J F L'.split()}; s.n = 0; s.im = np.zeros((AT, AT, 4)); s.mk = np.zeros((AT, AT, 2)); s.hm = np.full((AT, AT), .5, np.float32); s.fl = None; s.hc = [0, 1.3, .2]; s.sky = np.zeros(AT // 8, int); s.info = {}
    j = lambda s, n: s.J[ui[n]]
    def rect(s, w, h):  # 絵の置き場所をもらう（いちばん低い所へ、すき間なく積む）
        w, h = int(w), int(h); n = -(-w // 8); sk = s.sky; M = np.lib.stride_tricks.sliding_window_view(sk, n).max(1); i = int(np.argmin(M)); y = int(M[i])
        assert y + h <= AT, f'絵が足りない {s.name} {w}x{h}'
        sk[i:i + n] = y + h + 1; return i * 8, y, w, h
    def image(s, r, rgb, m=None, al=None):
        x, y, w, h = r; s.last = r; s.im[y:y + h, x:x + w, :3] = np.clip(rgb, 0, 1); s.im[y:y + h, x:x + w, 3] = 1 if al is None else al; s.mk[y:y + h, x:x + w] = 0 if m is None else m if np.ndim(m) == 3 else np.stack([np.broadcast_to(m, (h, w)), np.zeros((h, w))], 2)
    def height(s, r, h): x, y, w, h_ = r; s.hm[y:y + h_, x:x + w] = np.clip(.5 + h / HR, 0, 1)   # 凹凸の高さ（m）。ゲーム側が、面の傾きに直して光を当てる
    def add(s, P, N, U, W, F, kind, sway=0, blink=None, joy=None):
        n = len(P); P = np.asarray(P, float); g = s.g; kind = s.fl if s.fl and kind in ('cloth', 'metal', 'coat') else kind; g['P'].append(P); g['N'].append(norm(np.asarray(N, float))); g['U'].append(np.asarray(U, float)); g['W'].append(np.broadcast_to(W, (n, NB))); g['K'].append(np.full(n, KI[kind])); g['S'].append(np.broadcast_to(np.asarray(sway, float), (n,))); g['B'].append(np.zeros((n, 3)) if blink is None else blink); g['J'].append(np.zeros((n, 3)) if joy is None else joy); g['L'].append(np.full(n, 0. if kind in ('eyes', 'lash', 'mouth') else 1.)); g['F'].append(np.asarray(F) + s.n); s.n += n; s.info[kind] = s.info.get(kind, 0) + len(F)

def bw(**k):
    w = np.zeros(NB)
    for n, v in k.items(): w[ui[n]] = v
    return w
# 重み：胴（高さで分ける）、腕（x）、脚（y）
def w_torso(b, P):
    P = np.asarray(P); y = P[:, 1]; ks = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01']; ys = [.93, 1.01, 1.10, 1.21, 1.40]; W = np.zeros((len(P), NB)); t = np.interp(y, ys, range(5)); i = np.minimum(t.astype(int), 3); f = ss(0, 1, t - i)
    for a in range(5): W[:, ui[ks[a]]] = np.where(i == a, 1 - f, 0) + np.where(i == a - 1, f, 0)
    return sh_mix(P, W, ss(1.20, 1.31, y), ss(1.23, 1.33, y))
def sh_mix(P, W, ku=1., kc=1.):   # 肩：胴、鎖骨、上腕の混ぜ方。胴の服も袖も同じ式を使う（別々の式にすると、腕を動かしたとき肩に切れ目が出る）
    ax = np.abs(P[:, 0]); u = ss(.080, .172, ax) * ku; c = .60 * ss(.030, .100, ax) * kc * (1 - u); W = W * (1 - u - c)[:, None]
    for s, e in ((-1, '_l'), (1, '_r')): o = P[:, 0] * s > 0; W[:, ui['upperarm' + e]] += u * o; W[:, ui['clavicle' + e]] += c * o
    return W
def w_arm(b, P, e, r=.035):   # r=ひじの曲がりの幅。広い袖は広くして、角ばらせない
    P = np.asarray(P); x = np.abs(P[:, 0]); el, h = (abs(b.j(n + e)[0]) for n in ('lowerarm', 'hand')); W = np.zeros((len(P), NB)); W[:, ui['spine_03']] = 1; W = sh_mix(P, W); a = W[:, ui['upperarm' + e]].copy(); k = ss(el - r, el + r, x); q = ss(h - .02, h + .012, x)
    W[:, ui['upperarm' + e]] = a * (1 - k); W[:, ui['lowerarm' + e]] = a * k * (1 - q); W[:, ui['hand' + e]] = a * k * q; return W
def w_leg(b, P, e):
    P = np.asarray(P); y = P[:, 1]; W = np.zeros((len(P), NB)); a = ss(.965, .84, y); k = ss(.548, .408, y); f = ss(.122, .072, y); t = ss(-.045, -.085, P[:, 2]) * f
    W[:, ui['pelvis']] = 1 - a; W[:, ui['thigh' + e]] = a * (1 - k); W[:, ui['calf' + e]] = a * k * (1 - f); W[:, ui['foot' + e]] = a * k * f * (1 - t); W[:, ui['ball' + e]] = a * k * f * t; return W
def w_skirt0(b, P, y0, y1):  # 肌に沿う下ばきなど：ももの動きに半分ついていく
    P = np.asarray(P); t = np.clip((y0 - P[:, 1]) / (y0 - y1), 0, 1); W = np.zeros((len(P), NB)); k = .12 + .46 * t; r = ss(-.075, .075, P[:, 0]); W[:, ui['pelvis']] = 1 - k; W[:, ui['thigh_l']] = k * (1 - r); W[:, ui['thigh_r']] = k * r; return W
# すその骨：腰のまわりに10本（18度から36度おき）、上から下へ3つずつ。ゲームが、重力と風と脚とのぶつかりを計算して動かす（1b-body.js の cloth）
CLY = [.945, .740, .540, .330]; CLR = [(.146, .114, .124, .008), (.182, .160, .184, .012), (.212, .196, .242, .020), (.254, .238, .322, .030)]   # 高さと、そこでの（横の半幅, 前, 後ろ, 中心z）
def cl_joints():
    A = np.radians((np.arange(CLN) + .5) * 36); s, c = np.sin(A), np.cos(A); return np.array([[[s[k] * w, y, cz - c[k] * (f if c[k] > 0 else bk)] for y, (w, f, bk, cz) in zip(CLY, CLR)] for k in range(CLN)])
def w_cl(P, side=0):   # どの骨に付くか：角度でとなりの2本、高さで上下。side（左右）を渡すと、真後ろで反対側の骨を混ぜない（コートの後ろの切れ目が開く）
    P = np.asarray(P); W = np.zeros((len(P), NB)); a = np.degrees(np.arctan2(P[:, 0], -(P[:, 2] - .008))) % 360; q = a / 36 - .5; k0 = np.floor(q).astype(int); f = q - k0; f = f * f * (3 - 2 * f); f = np.where(k0 == 4, 0 if side > 0 else 1 if side < 0 else f, f); y = P[:, 1]
    t = np.interp(-y, [-v for v in CLY], [0, 1, 2, 3]); i = np.clip(np.floor(t).astype(int), 0, 2); g = np.clip(t - i, 0, 1); up = np.where((g < .32) & (i > 0), .5 * (1 - g / .32), 0); dn = np.where((g > .68) & (i < 2), .5 * (g - .68) / .32, 0); top = ss(.895, .985, y); r = np.arange(len(P)); c0 = ui['cl0_0']
    for kk, wk in ((k0 % CLN, 1 - f), ((k0 + 1) % CLN, f)):
        for jj, wj in ((i, 1 - up - dn), (np.maximum(i - 1, 0), up), (np.minimum(i + 1, 2), dn)): np.add.at(W, (r, c0 + kk * 3 + jj), wk * wj * (1 - top))
    W[:, ui['pelvis']] += top; return W
def w_skirt(b, P, y0=0, y1=0): return w_cl(P)
# ケープの骨：首のまわりから下がる布。開いている角度の間に16本、上から下へ3つずつ。ゲームが、上腕とのぶつかりを計算して動かす（1b-body.js の capeRun）
def ca_set(b, G, a, H):   # G=ケープの面（上から下の列 × 角度）、a=列の角度、H=節の高さ4つ（上から）
    A = a[0] + (np.arange(CAN) + .5) / CAN * (a[-1] - a[0]); b.caa = (a[0], a[-1]); b.cah = H; J = np.zeros((CAN, 4, 3))
    for k, t in enumerate(A):
        C = np.stack([[np.interp(t, a, G[i, :, q]) for q in range(3)] for i in range(len(G))]); y = C[:, 1]; o = np.argsort(y)
        for j, h in enumerate(H): hh = max(h, y.min() + (.001 if j == 3 else .012 * (3 - j))); J[k, j] = [np.interp(hh, y[o], C[o, q]) for q in range(3)]
    b.caj = J
def w_ca(b, P, W0):
    P = np.asarray(P); W = np.zeros((len(P), NB)); a0, a1 = b.caa; m = (a0 + a1) / 2; an = np.arctan2(P[:, 0], -(P[:, 2] - .008)); an = m + (an - m + np.pi) % (2 * np.pi) - np.pi; q = np.clip((an - a0) / (a1 - a0) * CAN - .5, 0, CAN - 1.001); k0 = np.floor(q).astype(int); f = q - k0; f = f * f * (3 - 2 * f) * .5 + f * .5; y = P[:, 1]
    t = np.interp(-y, [-v for v in b.cah], [0, 1, 2, 3]); i = np.clip(np.floor(t).astype(int), 0, 2); g = np.clip(t - i, 0, 1); up = np.where((g < .4) & (i > 0), .5 * (1 - g / .4), 0); dn = np.where((g > .6) & (i < 2), .5 * (g - .6) / .4, 0); top = ss(b.cah[0] - .020, b.cah[0] + .022, y); r = np.arange(len(P)); c0 = ui['ca0_0']
    for kk, wk in ((k0, 1 - f), (k0 + 1, f)):
        for jj, wj in ((i, 1 - up - dn), (np.maximum(i - 1, 0), up), (np.minimum(i + 1, 2), dn)): np.add.at(W, (r, c0 + kk * 3 + jj), wk * wj * (1 - top))
    W0 = np.array(W0)
    for e in ('_l', '_r'): u = W0[:, ui['upperarm' + e]].copy(); W0[:, ui['upperarm' + e]] = 0; W0[:, ui['clavicle' + e]] += u * .9; W0[:, ui['spine_03']] += u * .1   # 上の端は、腕と一緒に回さない（回すと肩にとがりが出る）
    return W + W0 * top[:, None]
def w_hang(b, P, W0, y0=.86, y1=1.06):   # 肩から長く下がる布：上は胴、下はすその骨
    t = ss(y1, y0, np.asarray(P)[:, 1])[:, None]; return W0 * (1 - t) + w_cl(P) * t

# ---------- 柄と帯の模様（人ごとに1つ） ----------
MOT, TRM = ['wind'], ['wave']
LNW = [0]
ln = lambda d, w=.016: ss(max(w, LNW[0]) * 1.8, max(w, LNW[0]) * .5, np.abs(d))
def leafk(x, y, a, L, W, rib=.10):   # 葉の形（根もとが原点、向き a）と、葉脈
    X, Y = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a); t = np.clip(X / L, 0, 1); h = W * np.sin(t ** .75 * np.pi) ** .9; k = ss(W * .10, -W * .10, np.abs(Y) - h) * (X > 0) * (X < L); return k * (1 - ss(rib * W, rib * W * .3, np.abs(Y)) * (t > .12) * (t < .9)) if rib else k
def spiralk(x, y, R, turns=1.6, w=.016, flip=1, a0=0.):   # うず（中心から外へ）
    q = np.hypot(x, y); a = (np.arctan2(y * flip, x) - a0) / (2 * np.pi) % 1; g = R / turns; d = np.min([np.abs(q - (a + m) * g) + 9 * ((a + m) > turns) for m in range(3)], 0); return ln(d, w)
def spark4(x, y, r): k = (np.abs(x) / (r * .80)) ** .62 + (np.abs(y) / (r * 1.12)) ** .62; return ss(1.05, .88, k)   # きらめき：まん中が太く、先がすっと細い4つの光
def sakurak(x, y, r, rot=0.):   # 桜：先が割れた5枚の花びら。(花びら, 根もとの濃さ, しべ) を返す
    an = np.arctan2(y, x) + rot; q = np.hypot(x, y) / r; f = ((an / (2 * np.pi) * 5) % 1 - .5) * 2 * np.pi / 5; px, py = q * np.sin(f), q * np.cos(f); w_ = .345 * (1 + .28 * (py - .55) / .45); d = np.maximum(((py - .55) / .45) ** 2 + (px / w_) ** 2 - 1, (py - (.86 + np.abs(px) * 1.35)) * 9); e = max(.02, .0004 / r); k = ss(e * 5, -e * 5, d); st = np.maximum(ss(.030, .012, np.abs(px)) * band(q, .08, .40, .03), ss(.055, .03, np.hypot(px, py - .42))); return k, ss(.85, .15, q) * k, np.maximum(st, ss(.12, .07, q))
def motif(kind, x, y):
    if kind == 'wind':   # 風：大小のうずと、流れる線
        k = 0.; Y = y / .86; row = np.floor(Y); X = x + (row % 2) * .5; fx, fy = X % 1 - .5, (Y % 1 - .5) * .86; k = np.maximum(spiralk(fx + .10, fy, .21, 1.5, .013), spiralk(fx - .23, fy + .10, .12, 1.2, .012, -1, .5)); return np.maximum(k, ss(.030, .018, np.hypot(fx - .30, fy - .20)))
    if kind == 'asa':   # 麻の葉
        h = 3 ** .5 / 2; v = y / h; u = x - v * .5; a, c = u % 1, v % 1; up = a + c < 1; l1 = np.where(up, a, 1 - a); l2 = np.where(up, c, 1 - c); l0 = 1 - l1 - l2; w = .020; e = np.minimum(np.minimum(l0, l1), l2) * h; k = ss(w * 1.4, w * .5, e)
        for p, q, r in ((l0, l1, l2), (l1, l2, l0), (l2, l0, l1)): k = np.maximum(k, ss(w * 1.4, w * .5, np.abs(q - r) * h) * (p > .32))
        return k
    if kind == 'sei':   # 青海波
        k = 0. * x; Y = y * 2.; 
        for d in (3, 2, 1, 0): r_ = np.floor(Y) - 1 + d; cx = (x + (r_ % 2) * .5) % 1 - .5; q = np.hypot(cx, (Y - r_) * .5 - 1.0 + .0) if 0 else np.hypot(cx, (r_ + 1 - Y) * .5) ; inside = q < .52; k = np.where(inside, np.max([ln(q - t, .018) for t in (.50, .38, .26, .14)], 0), k)
        return k
    if kind == 'orbit':   # 天体：三日月、だ円の軌道、星
        X = x + (np.floor(y) % 2) * .5; fx, fy = X % 1 - .5, y % 1 - .5; m = ss(.012, -.004, np.hypot(fx + .20, fy + .16) - .125) * ss(-.004, .012, np.hypot(fx + .145, fy + .185) - .108); ex, ey = (fx - .14) * .9 + (fy - .12) * .43, -(fx - .14) * .43 + (fy - .12) * .9; k = np.maximum(m, ln(np.hypot(ex, ey * 2.4) - .235, .014)); k = np.maximum(k, ss(.062, .046, np.hypot(ex, ey))); k = np.maximum(k, ss(.034, .022, np.hypot(ex - .20, ey - .055)))
        for a, c, r in ((.12, -.32, .085), (-.33, .28, .070), (.40, -.12, .045), (-.02, .42, .045)): k = np.maximum(k, spark4(fx - a, fy - c, r))
        return np.clip(k, 0, 1)
    if kind == 'leaf':   # 葉のつる
        X = x * 1.15; Y = y; fx = X % 1 - .5; s_ = np.where(np.floor(X) % 2 > 0, 1, -1); st = .10 * np.sin(Y * 2 * np.pi) * s_; k = ln(fx - st, .012); 
        for t, sg in ((.10, 1), (.35, -1), (.60, 1), (.85, -1)):
            for o in (-1, 0, 1): yy = (Y % 1) - t - o; xx = fx - .10 * np.sin((t) * 2 * np.pi) * s_; k = np.maximum(k, leafk(xx, yy, (.62 if sg > 0 else np.pi - .62), .30, .075))
        return np.maximum(k, ss(.030, .02, np.hypot(fx + st * 1.6, (Y * 2) % 1 / 2 - .25)))
    if kind == 'shippo':   # 七宝つなぎ
        k = 0.
        for ox, oy in ((0, 0), (.5, .5)): fx, fy = (x + ox) % 1 - .5, (y + oy) % 1 - .5; q = np.hypot(fx, fy); k = np.maximum(k, ln(q - .5, .016)); f = sakurak(fx, fy, .20)[0] - sakurak(fx, fy, .20)[2] * .8; k = np.maximum(k, np.clip(f, 0, 1))
        for ox, oy in ((.5, 0), (0, .5)): fx, fy = (x + ox) % 1 - .5, (y + oy) % 1 - .5; k = np.maximum(k, ln(np.hypot(fx, fy) - .5, .016))
        return k
    if kind == 'quilt':   # キルト：二重のななめ線と、小さなハートと玉
        a, c = (x + y) % 1 - .5, (x - y) % 1 - .5; k = np.maximum(ln(np.abs(a) - .47, .014), ln(np.abs(c) - .47, .014)); fx, fy = (a + c) / 2, (a - c) / 2; k = np.maximum(k, ss(.055, .040, np.hypot(np.abs(a) - .5, np.abs(c) - .5))); hx, hy = np.abs(fx) / .13, -fy / .13; return np.maximum(k, ss(.12, -.12, hx ** 2 + (hy * 1.05 - .62 * np.sqrt(hx) + .15) ** 2 - 1))
    return 0. * x
def border(kind, x, a):   # 帯の模様。x は 1.5 で1周（帯の半幅が 1）
    t = (x / 1.5) % 1 - .5; X = t * 1.5; ed = ss(.10, .05, np.abs(np.abs(a) - .93))
    if kind == 'wave': f = np.hypot(X, a + .12); an = np.arctan2(a + .12, X); k = np.maximum(ln(f - .50 * (((an + np.pi) / (2 * np.pi)) ** .8), .085) * (f < .60), ln(a - .60 + 1.18 * np.exp(-(X / .42) ** 2), .075)); return np.maximum(k, ed)
    if kind == 'tri': y_ = (a + 1) / 2; z = np.abs(((x / .75) % 1) - .5) * 2; k = ss(.05, -.05, y_ - (1 - z) * .62) ; k = k * (1 - ss(.05, -.05, y_ + .22 - (1 - z) * .62) * ss(.02, .10, y_)); return np.maximum(np.maximum(k, ss(.15, .08, np.hypot(((x / .75 + .5) % 1 - .5) * .75, a - .52))), ed)
    if kind == 'star': X2 = ((x / .75) % 1 - .5) * .75; o = np.floor(x / .75) % 2; return np.maximum(np.where(o > 0, spark4(X2, a, .62) * (np.hypot(X2, a) < .7), np.clip(ss(.03, -.03, np.hypot(X2, a) - .30) * ss(-.03, .03, np.hypot(X2 - .13, a + .04) - .25), 0, 1)), ed)
    if kind == 'laurel': z = np.where(a > 0, 1, -1); X2 = (x / .5) % 1 * .5; return np.maximum(np.maximum(leafk(X2, np.abs(a), .75, .72, .15, .0), ln(a, .05)), ed)
    if kind == 'kikko': X2 = np.abs(((x / 1.2) % 1 - .5) * 1.2); A_ = np.abs(a); q = np.maximum(X2 * .866 + A_ * .5, A_) ; return np.maximum(np.maximum(ln(q - .60, .055), sakurak(((x / 1.2) % 1 - .5) * 1.2, a, .42)[0]), ed)
    if kind == 'scal': X2 = ((x / .8) % 1 - .5) * .8; q = np.hypot(X2, a + .85); k = np.maximum(ln(q - .52, .06), ss(.14, .07, np.hypot(X2, a + .62))); hx, hy = np.abs(((x / .8 + .5) % 1 - .5) * .8) / .22, (a - .30) / .24; return np.maximum(np.maximum(k, ss(.15, -.15, hx ** 2 + (hy - .60 * np.sqrt(hx) + .1) ** 2 - 1)), ed)
    return ed
# ---------- 色の決まり：1人につき、地の濃淡・差し色1系統・金・光の色だけにそろえる（色数を増やさない） ----------
PALS = dict(
  hayate =dict(l='#27365e', n=('#2b3350', '#3c4870', '#5a6793', '#969db2', '#d3d4dc', '#ece9e6'), a=('#12304a', '#1b4a6c', '#2b7096', '#5f9fbd', '#cfe6ee'), g='#c4ecff'),
  hayate2=dict(l='#5a2a16', n=('#332a2c', '#463a3b', '#685554', '#a0918a', '#d8cec4', '#ece5dc'), a=('#4a2011', '#6e3217', '#9c5228', '#c98a55', '#f2dcc0'), g='#ffd9a0'),
  mihari =dict(l='#3b3a7c', n=('#2b2f4e', '#3a4068', '#5b608c', '#989dbd', '#d2d3e2', '#ebeaf0'), a=('#2f2b5c', '#433e7c', '#655fa2', '#9794cc', '#dedcf4'), g='#dcd8ff'),
  mihari2=dict(l='#24453a', n=('#25332d', '#34463d', '#57685b', '#979d8e', '#d6d3c4', '#ebe7db'), a=('#17392d', '#23503f', '#3c7661', '#7ba48e', '#d8e8da'), g='#f3efc0'),
  iwato  =dict(l='#4a2f66', n=('#2e2838', '#40384e', '#635971', '#9b93a1', '#d9d3db', '#ece8e9'), a=('#371d4e', '#50306e', '#774e96', '#a583c0', '#e8daf1'), g='#f0dcff'),
  iwato2 =dict(l='#5e3340', n=('#35292a', '#4a3a36', '#6e5750', '#a28f86', '#dbcfc4', '#ece5db'), a=('#45222f', '#643546', '#90566a', '#bd8c96', '#f1dde0'), g='#ffe9d8'))
PAL = [None]
def ramp(cs, x): C = np.array([hexc(c) for c in cs]); t = np.linspace(0, 1, len(cs)); return np.stack([np.interp(x, t, C[:, k]) for k in range(3)], -1)
def grade(c, m, al, gl, keep=None):
    if PAL[0] is None: return c
    P = PALS[PAL[0]]; c = np.clip(c, 0, 1); L = c @ np.array([.30, .59, .11]); sat = (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), 1e-3); x = np.clip(L * (1 - .30 * sat), 0, 1); x = np.clip(x + .10 * np.sin((x - .5) * 2 * np.pi) * (x > 0), 0, 1)   # 中間の濃さを避けて、明暗をはっきりさせる
    o = ramp(P['n'], x); a = ramp(P['a'], np.clip(L * 1.02, 0, 1)); m = np.clip(m, 0, 1)[..., None]; o = o * (1 - m) + a * m
    k = ss(.93, .86, al)[..., None]; gd = np.clip(L / .82, 0, 1.15)[..., None] * hexc('#ecca92'); o = o * (1 - k) + np.clip(gd, 0, 1) * k; g = np.clip(gl, 0, 1)[..., None]; o = o * (1 - g) + hexc(P['g']) * g
    if keep is not None: o = np.where(keep[..., None], c, o)
    return o
GKIND = ('cloth', 'coat', 'shoes', 'glove', 'tights', 'halo', 'float', 'metal', 'strap')
def _vol(p0, c1, cx, cy, R, a0, turns, sg, w, n=34):   # 茎から入って、うずに巻く枝。w は根もとの太さで、先へ細くなる
    u = np.linspace(0, 1, n); r = R * ((1 - u) ** .85 * .88 + .12); a = a0 + sg * u * 2 * np.pi * turns; V = np.stack([cx + r * np.cos(a), cy + r * np.sin(a)], 1); t = np.linspace(0, 1, 13)[:-1, None]; q0, q1, q2 = np.array(p0, float), np.array(c1, float), V[0]; B = q0 * (1 - t) ** 2 + 2 * q1 * t * (1 - t) + q2 * t ** 2; P = np.r_[B, V]; k = np.linspace(0, 1, len(P)); return P, w * (.55 + 1.1 * np.sin(np.clip(k * 1.6, 0, 1) * np.pi) * .55 + .25 * (1 - k)) * (1 - .45 * k)
FIL = [_vol((.02, -.12), (.18, -.22), .60, .10, .30, -2.0, 1.45, 1, .036), _vol((.02, .18), (.05, .52), .33, .72, .205, 2.6, 1.40, -1, .030), _vol((.02, -.30), (.05, -.52), .29, -.60, .16, -2.6, 1.30, 1, .027), _vol((.30, -.13), (.52, -.32), .80, -.30, .125, -2.2, 1.25, 1, .022), _vol((.16, .42), (.40, .36), .66, .56, .13, -2.4, 1.25, 1, .022)]
FLF = [(.90, .20, .55, .24, .055), (.93, -.02, -.10, .20, .048), (.55, .92, 1.15, .22, .050), (.46, -.74, -.80, .18, .044), (.50, .40, .95, .15, .036), (.12, 1.02, 1.30, .22, .046), (.14, -.86, -1.25, .20, .042)]
_FV = dict(lo=_vol((.02, -.30), (.24, -.46), .62, -.16, .26, -2.0, 1.45, 1, .036), lo2=FIL[2], sm=_vol((.02, -.16), (.40, -.36), .80, -.40, .15, -2.2, 1.35, 1, .026), up=_vol((.30, .05), (.62, .10), .86, .34, .15, -2.0, 1.3, 1, .024), cu=_vol((.56, .02), (.80, -.12), .90, -.34, .13, -1.6, 1.3, -1, .024))
def _seg(x, y, ax, ay, bx, by, w, e): vx, vy = bx - ax, by - ay; t = np.clip(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1); return ss(w + e, w - e, np.hypot(x - ax - t * vx, y - ay - t * vy))
def _filv(kind, x, y, e, s):   # 1人ずつちがう紋の形。x は中心からの距離（左右対称）。使う枝（_FV の名前）と、描いた濃さを返す
    m = max(.016, .0011 / s); dot = lambda cx, cy, r: ss(r + e, r - e, np.hypot(x - cx, y - cy)); R = []
    if kind == 'hayate':   # 風切り羽を広げた翼
        pb = lambda t: np.array([.07 * (1 - t) ** 2 + 2 * .14 * t * (1 - t) + .56 * t * t, -.02 * (1 - t) ** 2 + 2 * .95 * t * (1 - t) + .98 * t * t]); q = [pb(t) for t in np.linspace(0, 1, 13)]; R += [_seg(x, y, *a, *b, max(.034 - .0016 * n, m), e) for n, (a, b) in enumerate(zip(q, q[1:]))]
        for n, t in enumerate(np.linspace(.16, .97, 7)): c = pb(t); R.append(leafk(x - c[0], y - c[1], -1.02 + .92 * t, .30 + .30 * np.sin(t * 1.9), .056 + .012 * t, .16))
        for n, t in enumerate(np.linspace(.30, .92, 5)): c = pb(t); R.append(leafk(x - c[0], y - c[1], -.10 + .95 * t, .17, .036, 0))
        f = x / .13 + np.abs(y + .06) / .26; R += [band(f, .70, 1., e * 6), ss(.36, .28, f), dot(0, .40, .036), dot(0, .58, .024), dot(0, -.46, .040), dot(0, -.64, .028), dot(0, -.78, .018)]; return ('sm',), R
    if kind == 'hayate2':   # 開いた花火
        for i, a in enumerate(np.linspace(-.72, np.pi / 2, 13)): L = (.98, .60, .80, .60)[i % 4]; c, d = np.cos(a), np.sin(a); R += [_seg(x, y - .26, .24 * c, .24 * d, L * c, L * d, max(.014, m * .8), e), dot(L * c, .26 + L * d, (.052, .030, .040, .030)[i % 4])]
        R += [ss(.13 + e, .13 - e, np.hypot(x, y - .26)) * ss(.055, .075, np.hypot(x, y - .26))]; return ('lo2',), R
    if kind == 'mihari':   # 三日月と星、めぐる軌道
        q = np.hypot(x, y - .22); R += [ss(.64 + e, .64 - e, q) * ss(.50 - e, .50 + e, np.hypot(x, y - .40)), spark4(x, y - .46, .36), ln(q - .86, m * .7) * ss(.62, .50, y), dot(.86 * np.cos(.30), .22 + .86 * np.sin(.30), .055), dot(.86 * np.cos(-.55), .22 + .86 * np.sin(-.55), .040), spark4(x, y + 1.02, .20), spark4(x - .62, y - .98, .17)]; return ('lo2',), R
    if kind == 'iwato':   # 咲いた桜と唐草
        p, _, c = sakurak(x, y - .52, .46); an = np.arctan2(x, y - .52); R += [p * ss(.05, .09, np.hypot(x, y - .52)) * (1 - .0 * c)]; p2 = sakurak(x - .74, y - .50, .19)[0]; R += [p2, leafk(x - .40, y - .12, .55, .34, .070), leafk(x - .30, y - 1.02, .75, .26, .055), dot(.88, .16, .032), dot(.60, .98, .030)]; return ('lo', 'lo2'), R
    if kind == 'iwato2':   # ばらを抱いたハート
        hx, hy = x / .56, (y - .34) / .56; h = hx ** 2 + (hy * 1.05 - .62 * np.sqrt(np.abs(hx)) + .12) ** 2 - 1; g = 2.1 / .56; R += [ss(m * g + e * 4, m * g - e * 4, np.abs(h)), (lambda rr, th: np.maximum(ss(m * .9 + e, m * .9 - e, np.abs(rr - .25 * (.74 + .26 * np.abs(np.cos(2.5 * th))))), np.maximum(ss(.085 + e, .085 - e, rr), ss(m * .6 + e, m * .6 - e, np.abs(rr - .145)) * (np.abs(np.cos(2.5 * th)) > .5))))(np.hypot(x, y - .40), np.arctan2(x, y - .40)), leafk(x - .20, y - .10, -.25, .26, .070), dot(.76, .98, .040), dot(.90, .70, .030), dot(.86, .20, .030)]; return ('lo', 'lo2'), R
    return None, R
def fil(x, y, s):   # 金のすかし模様（左右対称）。s=半分の幅。形は PAL の名前ごとに違う。決まりのない子（森の測量士）は、若木の唐草
    X, Y = np.abs(x) / s, y / s; k = np.zeros(X.shape); I = (X < 1.2) & (np.abs(Y) < 1.65)
    if not I.any(): return k
    xi, yi = X[I], Y[I]; r = np.zeros(xi.shape); e = max(.010, .0006 / s); vs, rs = _filv(PAL[0], xi, yi, e, s)
    for P, w in (FIL if vs is None else [_FV[v] for v in vs]):
        w = np.maximum(w, .0011 / s)
        for a, b, wa in zip(P, P[1:], w): v = b - a; t = np.clip(((xi - a[0]) * v[0] + (yi - a[1]) * v[1]) / max(v @ v, 1e-9), 0, 1); r = np.maximum(r, ss(wa + e, wa - e, np.hypot(xi - a[0] - t * v[0], yi - a[1] - t * v[1])))
        q = P[-1]; r = np.maximum(r, ss(.034 + e, .034 - e, np.hypot(xi - q[0], yi - q[1])))
    for q in rs: r = np.maximum(r, q)
    if vs is None:
        for lx, ly, la, L, W in FLF: r = np.maximum(r, leafk(xi - lx, yi - ly, la, L, W))
        f = xi / .11 + np.abs(yi - .02) / .20; r = np.maximum(r, band(f, .72, 1., e * 6)); r = np.maximum(r, ss(.34, .28, f)); r = np.maximum(r, leafk(xi, yi - 1.18, np.pi / 2, .40, .070))
    ax = .030 * np.clip(1.2 - np.abs(yi) / 1.25, 0, 1); r = np.maximum(r, ss(ax + e, ax - e, xi) * (np.abs(yi) < 1.20) * (yi < (9. if vs is None else -9. if PAL[0] == 'hayate' else -.28))); r = np.maximum(r, leafk(xi, yi + 1.18, -np.pi / 2, .40, .070) if PAL[0] not in ('mihari', 'hayate') else 0); k[I] = r; return k
# ---------- 塗り ----------
def a_keep(p, kind): return (np.abs(p.c - hexc(SKC[0])).max(-1) < .10) if kind == 'glove' and SKC[0] is not None else None
class Paint:
    def __init__(s, A): s.__dict__.update(A); s.kp = None; s.c = np.ones(s.X.shape + (3,)); s.m = np.zeros(s.X.shape); s.al = np.ones(s.X.shape); s.gl = np.zeros(s.X.shape)
    def fill(s, col, team=0): s.c[:] = hexc(col); s.m[:] = team; s.al[:] = .8 if isinstance(col, str) and col in METAL else 1.; s.gl[:] = GLOW.get(col, 0.) if isinstance(col, str) else 0.; return s
    def put(s, k, col, team=0): k = np.clip(k, 0, 1); k3 = k[..., None]; s.c = s.c * (1 - k3) + hexc(col) * k3; s.m = s.m * (1 - k) + team * k; s.gl = s.gl * (1 - k) + (GLOW.get(col, 0.) if isinstance(col, str) else 0.) * k; s.al = s.al * (1 - k) + (.8 if isinstance(col, str) and col in METAL else 1.) * k; return s
    def acc(s, t, deep='#2257cf', k=.62): s.fill(ACC, 1); s.lite(ss(.45, .0, t), .16); s.put(ss(.25, 1., t) * k, deep, 1); return s   # 差し色を、上は明るく下は深い色へ
    def scroll(s, sz, col=None, al=.5, w=.052, off=(0, 0), team=0, m=1.):   # 布の地模様。柄は、人ごとに MOT で決める
        tx = getattr(s, 'tx', 0); sz = max(sz, tx * 62); LNW[0] = tx * .95 / sz; k = motif(MOT[0], s.u * s.LU / sz + off[0], s.v * s.LV / sz + off[1]) * m; LNW[0] = 0; al = al * (.40 if MOT[0] == 'shippo' else .7); return s.put(k * al * .85, col, team) if col is not None else s.dark(k * al, .2)
    def braid(s, x, a, col, w=.20, al=1., team=0):   # すその帯の模様。x=帯に沿った長さ、a=帯の幅の中の位置（-1〜1）。形は人ごとに TRM で決める
        return s.put(border(TRM[0], (x * 2.1 / np.pi) * 1.5, a) * (np.abs(a) < 1.02) * al, col, team)
    def lace(s, x, e, h, col='#ffffff', n=1.):  # すそのレース。x=すそに沿った長さ、e=ふちからの距離（m）、h=幅
        z = np.abs(((x / h * .55) % 1) - .5) * 2; top = 1 - .30 * z ** 2; t = e / h; k = ss(top + .04, top - .04, t); s.put(k, col); hx = (((x / h * .55) % 1) - .5) / .55; ho = np.hypot(hx, t - .50) / .20 if h < .0225 else np.minimum(np.hypot(hx, t - .52) / .17, np.minimum(np.hypot(np.abs(hx) - .52, t - .44) / .12, np.hypot(np.abs(hx) - .30, t - .22) / .09)); s.dark(ss(1.15, .85, ho) * k, .42); s.dark(band(np.abs(t - top + .10), -1, .030, .02) * k, .16); return s
    def dark(s, k, t=.2, tint=(.72, .74, .92)): s.c = s.c * (1 - np.clip(k, 0, 1)[..., None] * (1 - np.array(tint)) * t / .2 * .7); return s   # 青みのある陰を重ねる
    def lite(s, k, t=.15): k3 = np.clip(k, 0, 1)[..., None] * t; s.c = s.c + (1 - s.c) * k3; return s
def crease(ph, m, sh=.07):   # 折れ目：片側はくっきり、反対側へぼける。m（0〜1）が小さくなるほど細くなって消える。返すのは (陰, 折れ山の明るみ, 高さ)
    i = np.floor(ph); t = ph - i; v = np.sin(i * 12.9898 + 4.1) * 43758.5453; v = v - np.floor(v); m = np.clip(m * (.45 + .85 * v), 0, .85); return ss(m, m * .12, t) * ss(.0, sh, t) * ss(.03, .16, m), ss(1 - .34 * m, 1 - .05, t) * ss(1., .985, t) * ss(.05, .22, m), (np.clip(t / .84, 0, 1) ** 1.6 * ss(1., .84, t) - .30) * ss(.0, .5, m)
def wedge(x, y, L, per=0.):   # 手描きの絵のような、くさび形のしわ。L=[(始点x, 始点y, 終点x, 終点y, 幅)…]。始点で太く、先へ細く消える。片側の縁だけをくっきりさせる。返すのは (陰, 折れ山の明るみ, 高さ)
    D, H, Z = np.zeros(x.shape), np.zeros(x.shape), np.zeros(x.shape)
    for x0, y0, x1, y1, w0 in L:
        dx = x - x0; dx = (dx + per / 2) % per - per / 2 if per else dx; vx, vy = x1 - x0, y1 - y0; l = np.hypot(vx, vy); t = (dx * vx + (y - y0) * vy) / l ** 2; n = ((y - y0) * vx - dx * vy) / l; n = (n + .10 * l * np.sin(np.clip(t, 0, 1) * np.pi)) * np.sign(w0); w0 = abs(w0)   # 少し弓なり
        w = w0 * np.clip(1 - t, 0, 1) ** .85 * ss(-.10, .10, t) + 1e-6; on = (t > -.10) & (t < 1); e = .0006
        D = np.maximum(D, ss(w, w * .15, n) * ss(-e, e, n) * on * ss(1., .55, t)); H = np.maximum(H, ss(-w * .55, -w * .12, n) * ss(e, -e, n) * on * ss(1., .4, t)); Z = Z + (np.where(n < 0, ss(-w * 1.1, 0, n), ss(w * .75, 0, n)) * w * .34) * on
    return D, H, Z
ARMW = [(.340, 2.15, .300, .85, .0085), (.338, 2.25, .296, 3.45, -.0080), (.342, 2.10, .380, .95, -.0085), (.340, 2.30, .386, 3.40, .0075), (.172, -1.7, .232, -.75, .0080), (.170, -1.5, .226, -2.60, -.0080), (.460, 2.0, .402, 1.1, .0062)]
BODW = [(.158, 1.292, .078, 1.262, .0095), (.162, 1.274, .096, 1.214, .0095), (.182, 1.082, .066, 1.104, -.0105), (.178, 1.050, .078, 1.014, .0100), (.198, 1.080, .304, 1.108, -.0100), (.192, 1.268, .272, 1.212, .0090)]
def wrinkle(p, LU, LV, kind):   # 服のしわを、体の場所に合わせて描く：ひじ、袖口、わき、腰、胸の下、すそ、足首
    X, Y, Z = p.X, p.Y, p.Z; ax = np.abs(X); D = np.zeros(X.shape); H = np.zeros(X.shape); Z_ = np.zeros(X.shape); g = lambda q, c, w: np.exp(-((q - c) / w) ** 2)
    def add(ph, m, k=1., A=.0032): nonlocal D, H, Z_; d, h, z = crease(ph, m); D = np.maximum(D, d * k); H = np.maximum(H, h * k); Z_ = Z_ + z * A
    if kind in ('shoes',):
        q = np.arctan2(ax - .08, -(Z - .02)); d, h, z = wedge(q * .034, Y, [(-.004, .112, .058, .126, .0055), (.004, .124, -.054, .134, -.0050), (.060, .104, .104, .118, .0045), (-.060, .110, -.104, .102, -.0040)], 2 * np.pi * .034); k = ss(.085, .100, Y); return d * k, h * k, z * k
    arm = (ax > .150) & (np.abs(Y - 1.345) < .15)
    if arm.mean() > .7:
        q = np.arctan2(Z - .017, Y - 1.345); wd_ = .30 if np.hypot(Z - .017, Y - 1.345).mean() > .052 else 1.   # ひろい袖は、曲げじわを弱くする
        d, h, z = wedge(q * .040, ax, [(y0 * .040, x0, y1 * .040, x1, w) for x0, y0, x1, y1, w in ARMW], 2 * np.pi * .040); return d * wd_, h * wd_, z * wd_
    a = np.arctan2(X, -(Z - .008)); aa = np.abs(a)
    ym_ = Y.mean(); th = np.abs(np.median(ax) - .08) < .025 and ax.max() < .175 and X.min() * X.max() > -1e-5 and Y.max() < .99
    if ym_ < .56 and kind != 'coat' and LU < .62 or Z.mean() > .125 and LU < .7: return D, H, Z_   # すね当て、背負った物は、しわを付けない
    if kind == 'coat' or (ym_ < 1.0 and not th):   # すそや長い布：下へ広がる縦のひだ
        y1, y0 = Y.min(), Y.max(); t = np.clip((y0 - Y) / max(y0 - y1, 1e-3), 0, 1); add(a * 1.75 + .12 * np.sin(Y * 4 + a * 1.7) + .28 * np.sin(a * 2.2 + .7), (.14 + .44 * t) * ss(.0, .25, t), .85, A=.0100); add(a * 3.1 + .16 * np.sin(Y * 5 + a) + 3., .42 * ss(.35, .0, t) * ss(.0, .03, t), .8, A=.0050); return D, H, Z_
    if th:   # ももまわり
        d, h, z = wedge(ax, Y, [(.022, .884, .104, .856, .0080), (.026, .866, .088, .828, .0070)]); k = ss(.02, -.01, Z); return d * k, h * k, z * k
    return wedge(aa * .115, Y + np.where(X < 0, .008, 0.), BODW)
def shade_cloth(c, D, H, al):   # しわの色：明るい布は青みのある陰、暗い布は折れ山の照り
    L = (c @ np.array([.30, .59, .11]))[..., None]; k = (al > .9)[..., None]; c = c * (1 - D[..., None] * k * (1 - np.array([.735, .725, .835])) * (.55 + .55 * L)); return np.clip(c + H[..., None] * k * (.030 + .030 * ss(.55, .05, L)) * (.55 + .45 * c / np.maximum(c.max(-1, keepdims=True), .05)), 0, 1)
def grid_paint(b, G, px, fn, extra=None, wmin=24, rmax=900, kind='cloth'):  # 面の格子 G（縦×横×3）の絵を描いて、置き場所を返す
    nv, nu = G.shape[:2]; du = np.linalg.norm(np.diff(G, axis=1), axis=2); dv = np.linalg.norm(np.diff(G, axis=0), axis=2); LU = du.sum(1).max(); LV = dv.sum(0).max(); w0, h0 = int(np.clip(LU * px * PX, wmin, rmax * PX)), int(np.clip(LV * px * PX, wmin, rmax * PX)); r = b.rect(w0, h0); w, h = w0 * 2, h0 * 2   # 縦横2倍で描いて、あとで縮める（境目がギザギザにならない）
    cu = np.r_[0, np.cumsum(du.mean(0))]; cu /= cu[-1]; cv = np.r_[0, np.cumsum(dv.mean(1))]; cv /= cv[-1]; uu = np.interp((np.arange(w) + .5) / w * (1 + 2 / w0) - 1 / w0, cu, np.arange(nu)); vv = np.interp((np.arange(h) + .5) / h * (1 + 2 / h0) - 1 / h0, cv, np.arange(nv)); i = np.minimum(uu.astype(int), nu - 2); fu = uu - i; j = np.minimum(vv.astype(int), nv - 2); fv = vv - j
    def smp(A): a = A[j][:, i]; bb = A[j][:, i + 1]; c = A[j + 1][:, i]; d = A[j + 1][:, i + 1]; fu_ = fu[None, :, None] if A.ndim == 3 else fu[None, :]; fv_ = fv[:, None, None] if A.ndim == 3 else fv[:, None]; return (a * (1 - fu_) + bb * fu_) * (1 - fv_) + (c * (1 - fu_) + d * fu_) * fv_
    Q = smp(G); A = dict(X=Q[..., 0], Y=Q[..., 1], Z=Q[..., 2], u=np.broadcast_to(((np.arange(w) + .5) / w)[None], (h, w)), v=np.broadcast_to(((np.arange(h) + .5) / h)[:, None], (h, w)), LU=LU, LV=LV)
    for k, v in (extra or {}).items(): A[k] = smp(v)
    p = Paint(A); p.tx = LU / w0; fn(p); p.c = p.c * (1 - .10 * np.clip(p.v, 0, 1)[..., None] ** 1.5 * (1 - np.array([.80, .84, 1.]))/.2 * (p.al > .9)[..., None]) if kind in ('cloth', 'coat', 'shoes', 'glove') else p.c; p.c = grade(p.c, p.m, p.al, p.gl, p.kp > .5 if p.kp is not None else a_keep(p, kind)) if (b.fl or kind) in GKIND else p.c; WR = wrinkle(p, LU, LV, kind) if kind in ('cloth', 'coat', 'shoes') and LU * LV > .010 and not b.fl else None; p.c = shade_cloth(p.c, WR[0] * .80, WR[1] * .8, p.al) if WR else p.c; zz = (WR[2] if WR else 0) + .00045 * np.clip((1 - p.al) * 5, 0, 1); hv = lambda A: A.reshape(h0, 2, w0, 2, *A.shape[2:]).mean((1, 3)); b.image(r, hv(p.c), hv(np.stack([p.m, p.gl], 2)), hv(p.al)); b.height(r, hv(np.broadcast_to(zz, p.al.shape))); x, y, w, h = r; U = np.stack(np.meshgrid(x + 1 + cu * (w - 2), y + 1 + cv * (h - 2)), 2) / AT; U[..., 1] = 1 - U[..., 1]; return U
def grid_mesh(G, closed=False, flip=False):
    nv, nu = G.shape[:2]; a = np.roll(G[:, :-1], -1, 1) if closed else None
    if closed: E = np.concatenate([G[:, -2:-1], G, G[:, 1:2]], 1); du = E[:, 2:] - E[:, :-2]
    else: du = np.gradient(G, axis=1)
    dv = np.gradient(G, axis=0); N = np.cross(dv, du); ln = np.linalg.norm(N, axis=2); bad = ln < 1e-10
    if bad.any():
        for i, k in zip(*np.nonzero(bad)): j = min(max(i, 1), nv - 2); N[i, k] = N[j if j != i else (i + 1 if i + 1 < nv else i - 1), k]
    N = norm(N); idx = np.arange(nv * nu).reshape(nv, nu); a, b_, c, d = idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(); F = np.concatenate([np.c_[a, c, b_], np.c_[b_, c, d]])
    fn = np.cross(G.reshape(-1, 3)[F[:, 1]] - G.reshape(-1, 3)[F[:, 0]], G.reshape(-1, 3)[F[:, 2]] - G.reshape(-1, 3)[F[:, 0]]); F = F[np.linalg.norm(fn, axis=1) > 1e-11]
    if flip: N = -N; F = F[:, ::-1]
    return N, F
def orient(G, N, F, ctr):  # 面が外を向くようにそろえる
    if ((G.reshape(-1, 3) - ctr) * N.reshape(-1, 3)).sum() < 0: return -N, F[:, ::-1]
    return N, F
def surf(b, G, kind, fn, W, px=900, closed=False, ctr=None, sway=0, out_=None, nrm=None, extra=None, rmax=900, two=False, blink=None, joy=None, share=None):
    N, F = grid_mesh(G, closed); 
    if ctr is not None: N, F = orient(G, N, F, ctr)
    elif out_ is not None and (N.reshape(-1, 3) @ np.array(out_, float)).sum() < 0: N, F = -N, F[:, ::-1]
    if nrm is not None: N = nrm(G, N)
    key = (fn.__code__, G.shape, kind) + tuple((share or ())[2:]); sh = b.__dict__.setdefault('sh', {})   # 左右で同じ絵は、1枚を使い回す（share=(左右の印, 裏返すか)）
    if share and share[0] > 0 and key in sh: U = sh[key].pop(0) if len(sh[key]) > 1 else sh[key][0]; U = U[:, ::-1] if share[1] else U
    else:
        U = grid_paint(b, G, px, fn, extra, rmax=rmax, kind=kind)
        if share and share[0] < 0: sh.setdefault(key, []).append(U)
    P = G.reshape(-1, 3); w = W(P) if callable(W) else W; b.add(P, N.reshape(-1, 3), U.reshape(-1, 2), w, F, kind, sway(P) if callable(sway) else sway, blink, joy); return U
# 輪切りをつないだ筒。T=[(y, 半幅, 前, 後ろ, 中心z, 前の丸さ, 後ろの丸さ)…]。角度0が前、右回り。継ぎ目は後ろ
def ring(a, f, bk, cz, y, nf=2., nb=2., n=48, cx=0):
    t = np.linspace(-np.pi, np.pi, n + 1); s, c = np.sin(t), np.cos(t); e = np.where(c > 0, 2 / nf, 2 / nb); x = np.sign(s) * np.abs(s) ** e * a; z = np.where(c > 0, -np.abs(c) ** e * f, np.abs(c) ** e * bk); return np.stack([cx + x, np.full(n + 1, y) if np.isscalar(y) else y, cz + z], 1)
def tube(T, ny=24, n=48, cx=0, off_=0., y0=None, y1=None, mod=None):
    T = sorted(T); ys = [t[0] for t in T]; fn = [PchipInterpolator(ys, [t[k] for t in T]) for k in range(1, len(T[0]))]; a, z = (ys[0] if y0 is None else y0), (ys[-1] if y1 is None else y1); rows = []
    for y in np.linspace(z, a, ny):
        q = [float(f(y)) for f in fn]; r = ring(q[0] + off_, q[1] + off_, q[2] + off_, q[3], y, q[4] if len(q) > 4 else 2., q[5] if len(q) > 5 else 2., n, cx)
        rows.append(r)
    G = np.array(rows); return mod(G) if mod else G
ang = lambda G, cz=.005: np.arctan2(G[..., 0], -(G[..., 2] - cz))

# ---------- 細かい部品 ----------
def flatpaint(col, team=0): return lambda p: p.fill(col, team)
def box(b, c, h, R, kind, W, bev=.004, col=None):  # 角を丸めた箱。R の行が 右・上・外
    c, h, R = np.array(c, float), np.array(h, float), np.array(R, float); r = min(bev, *(h * .9)); P, N, F = [], [], []
    for ax in range(3):
        for sg in (1, -1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; o = len(P); gu = [-1, -1 + r / h[u], 1 - r / h[u], 1]; gv = [-1, -1 + r / h[v], 1 - r / h[v], 1]
            for i in gu:
                for j in gv:
                    q = np.zeros(3); q[ax] = sg * h[ax]; q[u] = i * h[u]; q[v] = j * h[v]; inn = np.clip(q, -(h - r), h - r); d = q - inn; d = d / max(np.linalg.norm(d), 1e-9); P.append(c + (inn + d * r) @ R); N.append(d @ R)
            for i in range(3):
                for j in range(3): a, b_, c_, d_ = o + i * 4 + j, o + (i + 1) * 4 + j, o + i * 4 + j + 1, o + (i + 1) * 4 + j + 1; F += [(a, b_, c_), (b_, d_, c_)]
    P, N, F = np.array(P), np.array(N), np.array(F); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); k = (fn * N[F[:, 0]]).sum(1) < 0; F[k] = F[k][:, ::-1]; uv = swatch(b, col) if col is not None else (.5, .5); b.add(P, N, np.broadcast_to(uv, (len(P), 2)), W(P) if callable(W) else W, F, KM(kind, col))
def swatch(b, col, team=0):  # 1色だけの小さな絵
    k = (str(col), team)
    if not hasattr(b, 'sw'): b.sw = {}
    if k not in b.sw: r = b.rect(10, 10); f_ = np.ones((10, 10)); mt = isinstance(col, str) and col in METAL; b.image(r, grade(np.broadcast_to(hexc(col), (10, 10, 3)), f_ * float(team), f_ * (.8 if mt else 1.), f_ * (GLOW.get(col, 0.) if isinstance(col, str) else 0.)), np.stack([np.full((10, 10), float(team)), np.full((10, 10), GLOW.get(col, 0.) if isinstance(col, str) else 0.)], 2)); b.sw[k] = ((r[0] + 5) / AT, 1 - (r[1] + 5) / AT)
    return b.sw[k]
def rod(b, pts, rad, kind, W, n=10, col=None, team=0, cap=True, flat_=1., up=(0, 0, 1), sway=0, uvn=None):  # 曲がった棒。rad は一定か、点ごとの太さ
    P_ = np.array(pts, float); m = len(P_); rad = np.broadcast_to(np.asarray(rad, float), (m,)); T = norm(np.gradient(P_, axis=0)); u = np.array(up, float); rows = []
    if cap: P_ = np.r_[P_[:1], P_, P_[-1:]]; rad = np.r_[1e-4, rad, 1e-4]; T = np.r_[T[:1], T, T[-1:]]
    for p, r, t in zip(P_, rad, T):
        x = u - t * (u @ t); x = x / max(np.linalg.norm(x), 1e-9); y = np.cross(t, x); u = x; a = np.linspace(0, 2 * np.pi, n + 1)[:, None]; rows.append(p + x * np.cos(a) * r * flat_ + y * np.sin(a) * r)
    G = np.array(rows); N, F = grid_mesh(G, True); cen = np.repeat(P_[:, None], n + 1, 1)
    if ((G - cen) * N).sum() < 0: N, F = -N, F[:, ::-1]
    P = G.reshape(-1, 3); uv = np.broadcast_to(swatch(b, col, team) if col is not None else (.5, .5), (len(P), 2)) if uvn is None else uvn(G); b.add(P, N.reshape(-1, 3), uv, W(P) if callable(W) else W, F, KM(kind, col), sway(P) if callable(sway) else sway)
def ball(b, c, r, kind, W, col=None, team=0, n=14, sc=(1, 1, 1), sway=0):
    v = np.linspace(0, np.pi, n // 2 + 2)[:, None]; a = np.linspace(0, 2 * np.pi, n + 1)[None]; D = np.stack([np.sin(v) * np.cos(a), np.cos(v) * np.ones_like(a), np.sin(v) * np.sin(a)], 2); G = np.array(c) + D * r * np.array(sc); N, F = grid_mesh(G, True); N, F = orient(G, D / np.array(sc), F, np.array(c)); fn = np.cross(G.reshape(-1, 3)[F[:, 1]] - G.reshape(-1, 3)[F[:, 0]], G.reshape(-1, 3)[F[:, 2]] - G.reshape(-1, 3)[F[:, 0]])
    if (fn * D.reshape(-1, 3)[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    P = G.reshape(-1, 3); b.add(P, D.reshape(-1, 3) / np.array(sc), np.broadcast_to(swatch(b, col, team) if col is not None else (.5, .5), (len(P), 2)), W(P) if callable(W) else W, F, KM(kind, col), sway)
def torus(b, c, R0, r, ax, kind, W, col=None, team=0, n=28, m=8, sc=(1, 1)):
    ax = norm(np.array(ax, float)); u = norm(np.cross(ax, [.3, .9, .1])); v = np.cross(ax, u); A = np.linspace(0, 2 * np.pi, n + 1); pts = [np.array(c) + (u * np.cos(a) + v * np.sin(a)) * R0 for a in A]; rows = []
    for p in pts: d = norm(p - np.array(c)); rows.append([p + (d * np.cos(q) + ax * np.sin(q)) * r for q in np.linspace(0, 2 * np.pi, m + 1)])
    G = np.array(rows); N, F = grid_mesh(G, True); cen = np.repeat(np.array(pts)[:, None], m + 1, 1)
    if ((G - cen) * N).sum() < 0: N, F = -N, F[:, ::-1]
    P = G.reshape(-1, 3); b.add(P, N.reshape(-1, 3), np.broadcast_to(swatch(b, col, team) if col is not None else (.5, .5), (len(P), 2)), W(P) if callable(W) else W, F, KM(kind, col))

# ---------- 頭 ----------
# 高さ y はあごの先からの距離。W=半分の幅、F=前への出（顔の中心線の横顔）、B=後ろへの出、NF=前側の断面の平たさ、YB=顔の下の縁の高さ（前から後ろへ上がる＝あごの線）
# 顔の下半分は短く、ほおは丸く、あご先は小さく。目の高さは、あごから頭のてっぺんまでの下から3割弱
hW = tab([(0.0, 0.0072), (0.003, 0.023), (0.008, 0.0342), (0.015, 0.0444), (0.024, 0.0532), (0.035, 0.0594), (0.048, 0.0658), (0.062, 0.0705), (0.078, 0.0746), (0.098, 0.0775), (0.12, 0.0788), (.145, .0786), (.168, .0730), (.190, .0610), (.209, .0430), (.223, .0235), (.232, .0005)])
hF = tab([(0, .0640), (.004, .0702), (.010, .0752), (.018, .0796), (.027, .0828), (.036, .0847), (.046, .0856), (.056, .0859), (.066, .0860), (.080, .0864), (.100, .0871), (.122, .0866), (.143, .0832), (.163, .0765), (.183, .0650), (.202, .0490), (.217, .0320), (.227, .0165), (.232, .0005)])
hB = tab([(0, .030), (.03, .046), (.055, .062), (.08, .078), (.11, .092), (.14, .0985), (.172, .0920), (.196, .0745), (.215, .0490), (.227, .0235), (.232, .0005)])
hNF = tab([(0, 1.9), (.02, 2.1), (.035, 2.45), (.05, 2.7), (.08, 2.75), (.13, 2.45), (.18, 2.08), (.232, 2.)])
hRG = tab([(-.060, 0), (-.034, .0004), (-.026, .0016), (-.016, .0044), (-.007, .0078), (0, .0100), (.0035, .0086), (.008, .0044), (.013, .0017), (.024, .0006), (.045, 0)])   # 顔のまん中の線：口の上から鼻先まで、まっすぐ前へ出る。鼻の下にくぼみを作らない（作ると大人の顔に見える）
hYB = tab([(0, 0), (.35, .0008), (.7, .0060), (1.05, .0175), (1.4, .0340), (1.9, .050), (3.1416, .056)])
NY, MY, EY = .0510, .0265, .0722   # 鼻先、口、目の高さ
EX, EW, EH = .0386, .0192, .0170   # 目の中心と、横・縦の単位
def head_at(phi, y, bump=True):  # phi=前から測った角度、y=あごからの高さ
    phi, y = np.broadcast_arrays(np.asarray(phi, float), np.asarray(y, float)); s, c = np.sin(phi), np.cos(phi); e = np.where(c > 0, 2 / hNF(y), 1.); x = np.sign(s) * np.abs(s) ** e * hW(y); f = hF(y); ax = np.abs(x)
    if bump:  # 鼻（小さく上向き）、鼻すじ、くちびる、ほおのふくらみ、目のくぼみ
        g = lambda cx, cy, rx, ru, rd: np.exp(-((ax - cx) / rx) ** 2 - ((y - cy) / np.where(y > cy, ru, rd)) ** 2)
        f = f + hRG(np.clip(y - NY, -.06, .045)) * np.exp(-(ax / (.0062 + .10 * np.clip(NY - y, 0, .03))) ** 2) + .0004 * g(0, MY - .0050, .0085, .0026, .0032) + .0034 * g(.035, .045, .020, .017, .019) - .0022 * g(EX, EY + .004, .020, .020, .017)
    z = np.where(c > 0, -np.abs(c) ** e * f, np.abs(c) * hB(y)); return np.stack([x, y + CHIN, z], -1)
_p, _y = np.meshgrid(np.linspace(-1.35, 1.35, 221), np.linspace(0, .195, 171)); _q = head_at(_p, _y); _fz = LinearNDInterpolator(_q[..., [0, 1]].reshape(-1, 2), _q[..., 2].ravel()); _fn = NearestNDInterpolator(_q[..., [0, 1]].reshape(-1, 2), _q[..., 2].ravel())
def face_z(x, y): z = _fz(x, y + CHIN); return np.where(np.isnan(z), _fn(x, y + CHIN), z)
HC = np.array([0, CHIN + .108, .004])   # 頭の中心。顔と髪は、ここから見た丸い面として陰を付ける
def round_n(k): return lambda G, N: norm(norm(G - HC) * k + N * (1 - k))
W_HEAD = bw(Head=1.)

_hW0 = hW
def set_face(w=1., jaw=1., chin=1., ex=.0386, ew=.0192, eh=.0170, ey=.0722, ny=.0510, my=.0265, cheek=1.):   # 1人ずつの顔立ち：輪郭（w=全体の幅、jaw=ほおからあご、chin=あご先、cheek=ほお骨のふくらみ）と、目・鼻・口の位置と大きさ
    g = globals(); g['hW'] = lambda y: _hW0(y) * w * (1 + (jaw - 1) * ss(.085, .030, y)) * (1 + (chin - 1) * ss(.026, .006, y)) * (1 + (cheek - 1) * np.exp(-((np.asarray(y) - .052) / .022) ** 2)); g.update(EX=ex, EW=ew, EH=eh, EY=ey, NY=ny, MY=my); p_, y_ = np.meshgrid(np.linspace(-1.35, 1.35, 221), np.linspace(0, .195, 171)); q = head_at(p_, y_); g['_fz'] = LinearNDInterpolator(q[..., [0, 1]].reshape(-1, 2), q[..., 2].ravel()); g['_fn'] = NearestNDInterpolator(q[..., [0, 1]].reshape(-1, 2), q[..., 2].ravel())
def face(b, D):
    set_face(**D.get('face', {}))
    ph = np.r_[np.linspace(-np.pi, -1.30, 15), np.linspace(-1.22, 1.22, 73), np.linspace(1.30, np.pi, 15)]; st = np.r_[np.linspace(0, .045, 6), np.linspace(.06, .50, 38), np.linspace(.54, 1, 12)]
    yb = hYB(np.abs(ph)); Yg = yb[None] * (1 - st[:, None]) + HH * st[:, None]; G = head_at(np.broadcast_to(ph[None], Yg.shape), Yg); und = []   # あごの下は、丸めて首へ向けて閉じる
    cf = np.clip(np.cos(ph), 0, 1)
    for t, dy in ((1, .0150), (.66, .0095), (.36, .0035), (.14, -.0008), (.04, -.0012)): r = G[0].copy(); c = np.array([0, CHIN + .026, .012]); r = c + (r - c) * np.array([1 - .58 * t, 1, 1 - .46 * t]); r[:, 1] = G[0][:, 1] + dy * (.45 + .75 * cf) ; und.append(r)
    G = np.concatenate([np.array(und), G])[::-1]; sk = D['skin']
    def paint(p):
        b.fp = (p.X, p.Y, p.Z); x, y = p.X, p.Y - CHIN; ax = np.abs(x); fr = p.Z < .0; p.fill(sk[0]); d = lambda cx, cy, rx, ry: np.exp(-((ax - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) * fr
        bl = D.get('blush', 1.); bl = bl ** .55; p.put(d(EX + .0075, EY - .0262, .0165, .0098) * .40 * bl, sk[2]); p.put(d(EX + .0110, EY - .0235, .024, .018) * .11 * bl, sk[2])   # ほおの赤み（うすく広く）
        p.put(d(0, NY - .0016, .0013, .0012) * .66, mix(sk[1], sk[2], .25)); p.put(d(0, NY + .0030, .0016, .0019) * .34, '#ffffff')
        p.put(d(0, MY - .0062, .0045, .0011) * .32, sk[1]); p.put(d(EX, EY + .0275, .020, .0045) * .16, sk[1])
        for fx, fy, fr_ in D.get('dots', ()): p.put(ss(fr_ * 1.25, fr_ * .75, np.hypot((x if fx < 0 or D.get('dot1') else ax) - fx, y - fy)) * fr * D.get('dotal', .55), D.get('dotc', sk[1]))   # そばかす、ほくろ
        if D.get('shadow'): c_, a_ = D['shadow']; p.put(np.exp(-((ax - EX - EW * 1.02) / (EW * .46)) ** 2 - ((y - EY - EH * .34 - (ax - EX - EW) * .55) / (EH * .42)) ** 2) * fr * a_, c_)   # 目じりの色
        if D.get('hatch'): p.put(ss(.0009, .0004, np.abs((((ax - EX - .010) * 1. + (y - EY + .0225) * .55) / .0058 % 1) - .5) * .0058) * ss(1.1, .8, np.hypot((ax - EX - .0115) / .0095, (y - EY + .0225) / .0042)) * fr * .55, sk[2])   # 照れたほおの斜線
        if D.get('lip'): p.put(np.exp(-(x / .0072) ** 2 - ((y - MY + .0016) / .0022) ** 2) * fr * .32, D['lip'])
        p.put((1 - ss(.0, .007, y - hYB(np.abs(np.arctan2(x, -p.Z))))) * .24, sk[1]); p.put((p.Z > .0) * ss(.11, .04, y) * .35, sk[1]); hl = D.get('hairline', .150); p.put(ss(hl - .050, hl, y + ax * ax * 6.) * fr * .16, mix(sk[1], sk[2], .25))   # 前髪の落とす影
    surf(b, G, 'face', paint, W_HEAD, px=2200, ctr=HC, nrm=round_n(.82), rmax=900); b.fr = b.last; L_ = np.ones(G.shape[:2]); L_[-len(und):, np.abs(ph) > 1.0] = 0; b.g['L'][-1] = L_.ravel()   # あごの裏の折り返しには線を出さない
    for s in (-1, 1):  # 耳：外の縁と、中のくぼみ
        c = np.array([s * (float(hW(.078)) + .0018), CHIN + .078, .014]); v = np.linspace(0, np.pi, 13)[:, None]; a = np.linspace(0, 2 * np.pi, 21)[None]; X = np.cos(a) * np.sin(v); Yy = np.cos(v) * np.ones_like(a); Zz = np.sin(a) * np.sin(v); dn = np.exp(-((Zz + .10) / .5) ** 2 - ((Yy - .1) / .55) ** 2) * (X > 0); G = np.stack([c[0] + s * (X * .0066 * (1 - .75 * dn) + Zz * .0060), c[1] + Yy * .0205 - Zz * .002, c[2] + Zz * .0125 * (1 + .28 * Yy)], 2)
        surf(b, G, 'face', lambda p: p.fill(sk[0]).put(np.exp(-((p.Y - c[1] - .001) / .0115) ** 2 - ((p.Z - c[2] + .001) / .0060) ** 2) * .55, sk[1]).put(np.exp(-((p.Y - c[1] - .001) / .0060) ** 2 - ((p.Z - c[2] + .002) / .0030) ** 2) * .35, sk[2]), W_HEAD, px=700, ctr=c)
    G = np.array([ring(.0285 + .016 * t ** 2.4, .0290 + .008 * t ** 2, .031 + .018 * t ** 2, .020 + .006 * t, y, n=28) for t, y in [(1 - i / 9, CHIN - .100 + i / 9 * .124) for i in range(10)]] + [ring(.0285 + .010 * k, .0290, .031 + .020 * k, .022 + .010 * k, CHIN + .024 + .036 * k, n=28) for k in (.5, 1.)])[::-1]   # 首（上の端は頭の中まで入れて、耳の後ろにすき間を見せない）
    surf(b, G, 'body', lambda p: p.fill(sk[0]).put(ss(CHIN - .060, CHIN - .005, p.Y) * .72 * ss(.04, -.01, p.Z), sk[1]).put(np.exp(-((np.abs(p.X) - .012 - (p.Y - CHIN + .09) * .22) / .0035) ** 2) * (p.Z < 0) * ss(CHIN - .02, CHIN - .06, p.Y) * .22, sk[1]), lambda P: (lambda k: k[:, None] * W_HEAD + (1 - k[:, None]) * bw(neck_01=1.) * 1.)(ss(CHIN - .07, CHIN + .010, P[:, 1])), px=500, ctr=np.array([0, CHIN - .04, .02]))

# ---------- 目・まつげ・眉・口 ----------
class Draw:  # 拡大して描いて縮める図形描き。座標は目の単位（x は外向き、y は上）
    def __init__(s, x0, x1, y0, y1, w, h, k=4): s.b = (x0, x1, y0, y1); s.w, s.h, s.k = w, h, k; s.im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0))
    def xy(s, P): x0, x1, y0, y1 = s.b; return [((x - x0) / (x1 - x0) * s.w * s.k, (y1 - y) / (y1 - y0) * s.h * s.k) for x, y in P]
    def mask(s, P): m = Image.new('L', s.im.size, 0); ImageDraw.Draw(m).polygon(s.xy(P), fill=255); return m
    def grid(s): x0, x1, y0, y1 = s.b; return np.meshgrid(x0 + (np.arange(s.w * s.k) + .5) / (s.w * s.k) * (x1 - x0), y1 - (np.arange(s.h * s.k) + .5) / (s.h * s.k) * (y1 - y0))
    def lay(s, rgb, m, al=1.):  # rgb は色か、絵と同じ大きさの配列
        A = np.asarray(s.im, np.float32) / 255; m = (np.asarray(m, np.float32) / 255 if isinstance(m, Image.Image) else m) * al; c = np.broadcast_to(hexc(rgb) if not isinstance(rgb, np.ndarray) or rgb.ndim == 1 else rgb, A[..., :3].shape); a2 = m + A[..., 3] * (1 - m); o = (c * m[..., None] + A[..., :3] * (A[..., 3] * (1 - m))[..., None]) / np.maximum(a2, 1e-6)[..., None]; s.im = Image.fromarray(np.uint8(np.clip(np.dstack([o, a2]), 0, 1) * 255), 'RGBA')
    def out(s, bleed='#000000'):  # 縮める。透けた所の色は、まわりの色でうめる
        A = np.asarray(s.im, np.float32) / 255; A = np.dstack([A[..., :3] * A[..., 3:], A[..., 3]]); A = A.reshape(s.h, s.k, s.w, s.k, 4).mean((1, 3)); a = A[..., 3:]; c = A[..., :3] / np.maximum(a, 1e-4); return np.where(a > .02, c, hexc(bleed)), a[..., 0]
def curve(P, n=60): P = np.array(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = np.linspace(0, t[-1], n); return np.stack([PchipInterpolator(t, P[:, 0])(q), PchipInterpolator(t, P[:, 1])(q)], 1)
def stroke(P, w0): # 太さの変わる線の形。w0=[(位置0〜1, 太さ)…]
    P = np.asarray(P); T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); N = np.stack([-T[:, 1], T[:, 0]], 1); w = tab(w0)(np.linspace(0, 1, len(P)))[:, None]; return np.r_[P + N * w, (P - N * w)[::-1]]
SHAPES = {
    'tsuri': ([(-0.98, -0.12), (-0.8, 0.24), (-0.42, 0.56), (0.04, 0.72), (0.5, 0.74), (0.9, 0.56), (1.1, 0.3)], [(-0.98, -0.12), (-0.84, -0.5), (-0.46, -0.8), (0.04, -0.88), (0.52, -0.72), (0.9, -0.28), (1.1, 0.3)]),   # つり目
    'maru': ([(-0.96, 0), (-0.8, 0.4), (-0.46, 0.72), (0.02, 0.84), (0.48, 0.74), (0.84, 0.44), (1.02, 0.04)], [(-0.96, 0), (-0.84, -0.46), (-0.48, -0.8), (0.02, -0.92), (0.5, -0.8), (0.84, -0.46), (1.02, 0.04)]),   # まるい目
    'tare': ([(-0.98, 0.08), (-0.8, 0.42), (-0.42, 0.66), (0.02, 0.7), (0.46, 0.58), (0.84, 0.26), (1.06, -0.14)], [(-0.98, 0.08), (-0.86, -0.36), (-0.48, -0.72), (0.04, -0.9), (0.52, -0.86), (0.86, -0.6), (1.06, -0.14)]),   # たれ目
    'jito': ([(-0.98, -0.02), (-0.82, 0.24), (-0.46, 0.4), (0.02, 0.44), (0.5, 0.38), (0.88, 0.2), (1.06, -0.06)], [(-0.98, -0.02), (-0.84, -0.46), (-0.46, -0.78), (0.04, -0.9), (0.52, -0.82), (0.86, -0.5), (1.06, -0.06)]),   # 眠たげな半目
    'kire': ([(-1.0, -0.06), (-0.82, 0.22), (-0.42, 0.5), (0.06, 0.63), (0.56, 0.62), (0.96, 0.44), (1.2, 0.24)], [(-1.0, -0.06), (-0.84, -0.44), (-0.46, -0.72), (0.06, -0.8), (0.54, -0.66), (0.94, -0.24), (1.22, 0.24)]),   # 切れ長
    'koi': ([(-0.96, 0.06), (-0.8, 0.44), (-0.44, 0.74), (0.02, 0.82), (0.48, 0.68), (0.84, 0.32), (1.04, -0.1)], [(-0.96, 0.06), (-0.84, -0.4), (-0.48, -0.78), (0.02, -0.93), (0.5, -0.87), (0.84, -0.58), (1.04, -0.1)]),   # 大きめのたれ目。目の形：上まぶた（目頭→目じり）と下まぶた
    'round': ([(-.98, -.30), (-.84, .14), (-.52, .56), (-.08, .76), (.40, .72), (.80, .42), (1.02, .00)], [(-.98, -.30), (-.80, -.60), (-.42, -.83), (.05, -.90), (.50, -.78), (.84, -.44), (1.02, .00)]),
    'cat': ([(-1.02, -.40), (-.84, .02), (-.48, .43), (-.02, .67), (.48, .71), (.88, .51), (1.08, .20)], [(-1.02, -.40), (-.78, -.64), (-.38, -.83), (.10, -.87), (.56, -.68), (.90, -.27), (1.08, .20)]),
    'soft': ([(-.98, -.22), (-.82, .24), (-.46, .58), (.0, .70), (.46, .60), (.82, .26), (1.02, -.18)], [(-.98, -.22), (-.84, -.54), (-.48, -.80), (.0, -.89), (.46, -.83), (.84, -.58), (1.02, -.18)]),
    'cool': ([(-1.02, -.30), (-.82, .06), (-.42, .36), (.06, .52), (.54, .52), (.90, .34), (1.08, .06)], [(-1.02, -.30), (-.80, -.56), (-.42, -.77), (.06, -.83), (.52, -.71), (.88, -.37), (1.08, .06)])}
def eyes(b, D):
    e = D['eye']; up, lo = (curve(P, 90) for P in SHAPES[e['shape']]); top = lambda x: np.interp(x, up[:, 0], up[:, 1]); bot = lambda x: np.interp(x, lo[:, 0], lo[:, 1]); c0, c1, c2, ln = (hexc(e[k]) for k in ('dark', 'main', 'glow', 'line')); X0, X1, Y0, Y1 = -1.35, 1.65, -1.25, 1.45; w, h = 440, 396; warm = mix(e['line'], D['skin'][2], .42)
    for s in (-1, 1):
        d = Draw(X0, X1, Y0, Y1, w, h, 4); di = Draw(X0, X1, Y0, Y1, w, h, 4); do = Draw(X0, X1, Y0, Y1, w, h, 4); dh = Draw(X0, X1, Y0, Y1, w, h, 4); gx, gy = d.grid(); M = np.asarray(d.mask(np.r_[up, lo[::-1]]), np.float32) / 255
        # 白目：上まぶたの影と、目頭・目じりの赤み
        wh = hexc('#fbfaff') * np.ones(gx.shape + (3,)); sh = (ss(top(gx) - .36, top(gx) - .30, gy) * .75 + ss(top(gx) - .72, top(gx) - .2, gy) * .25)[..., None]; wh = wh * (1 - sh * (1 - np.array([.80, .74, .86]))); bw_ = np.maximum(ss(.30, .0, gy - bot(gx)) * .16, ss(.66, 1.02, np.abs(gx)) * .26)[..., None]; wh = wh * (1 - bw_ * (1 - np.array([.74, .70, .86]))); k = (ss(.70, 1.0, np.abs(gx)) * .26)[..., None]; wh = wh * (1 - k) + mix(D['skin'][1], '#ffffff', .25) * k; d.lay(wh, M); d_, d = d, di
        # 虹彩：上は暗く、下へ明るい。ふちは細く濃い線。下側に光がたまる
        k_ = e.get('iris', 1.) * 1.055; cx, cy = e.get('pos', (-.13, .0)); rx, ry = .0113 * k_ / EW, .0144 * k_ / EH; X_, Y_ = (gx - cx) / rx, (gy - cy) / ry; r = (np.abs(X_) ** 2.5 + np.abs(Y_) ** 2.5) ** (1 / 2.5); I = ss(1.010, .990, r); t = np.clip(Y_ * .5 + .5, 0, 1); a = np.arctan2(Y_, X_); mx_ = lambda A, B, k: A * (1 - k[..., None]) + B * k[..., None]
        col = mx_(mx_(mix(e['main'], e['glow'], .50) * np.ones(gx.shape + (3,)), c1, ss(.02, .42, t)), c0, ss(.44, .90, t) * .94)   # 下は明るく、まん中は鮮やかに、上は深く沈む
        rg = np.random.default_rng(7); hi_ = mix(e['glow'], '#ffffff', .35); lt_, dk_ = np.zeros(r.shape), np.zeros(r.shape); dw_ = lambda q: np.abs((a - q + np.pi) % (2 * np.pi) - np.pi)   # 瞳から外へ走る、長さのそろわない光の筋と影の筋
        for j_ in range(64): q = (j_ + rg.uniform(-.42, .42)) / 64 * 2 * np.pi; wd_ = rg.uniform(.030, .075); l_ = rg.uniform(.60, .90); m_ = ss(wd_, .0, dw_(q) * r) * ss(.30, .42, r) * ss(l_ + .07, l_ - .10, r) * rg.uniform(.35, 1.); lt_, dk_ = (np.maximum(lt_, m_), dk_) if j_ % 2 else (lt_, np.maximum(dk_, m_))
        col = mx_(col, c0, dk_ * (.34 + .10 * t)); col = mx_(col, hi_, lt_ * (.10 + .50 * ss(.72, .10, t)))
        col = mx_(col, hi_, np.exp(-((r - .46) / .085) ** 2) * ss(.85, .15, t) * .34)   # 瞳のまわりの明るい輪
        col = mx_(col, mx_(np.ones(gx.shape + (3,)) * (c1 * .72), c0 * .80, ss(.25, .70, t)), ss(.82, .97, r) * (.30 + .58 * ss(.10, .75, t)))   # ふちの線
        col = mx_(col, hi_, np.exp(-((r - .68) / .17) ** 2) * ss(-.02, -.66, Y_) * .78)   # 下にたまる光
        col = mx_(col, mix('#a9c8ff', e['glow'], .30), np.exp(-((r - .70) / .12) ** 2) * ss(.25, .80, Y_) * .20)   # 上のふちに映る空
        d.lay(np.clip(col, 0, 1), I); pr = np.hypot(X_ / .30, (Y_ - .02) / .34); d.lay(c0 * .50, ss(1.25, .85, pr) * I, .82)   # 瞳はやわらかい丸
        if e.get('star'): d.lay(c2, ss(1.12, .9, np.abs(X_ / .27) ** .62 + np.abs((Y_ - .03) / .34) ** .62) * I * .95)
        d = do; sh = ss(top(gx) - .34, top(gx) - .24, gy); d.lay(c0 * .35, sh * I * M, .50)   # まぶたの影
        hx_ = -s * .46; d = dh   # 光は左右の目で同じ側に。瞳より手前の膜に乗るので、別の絵にする
        for (px, py, qx, qy, al, pw) in ((hx_, .32, .172, .200, 1., 2.2), (-hx_ * .95, -.40, .078, .094, .85, 2.), (-hx_ * .62, -.62, .040, .046, .55, 2.)): d.lay('#ffffff', ss(1.10, .90, (np.abs((X_ - px) / (qx / rx)) ** pw + np.abs((Y_ - py) / (qy / ry)) ** pw) ** (1 / pw)) * M, al)
        if e.get('heart'):   # ハート形の光
            hx, hy = (X_ - hx_ * .2) / .30, (Y_ + .46) / .24; d.lay('#ffffff', ss(.10, -.10, hx ** 2 + (hy * 1.05 - .62 * np.sqrt(np.abs(hx))) ** 2 - 1) * M, .80)
        if e.get('spark'): [d.lay('#ffffff', ss(1.15, .85, np.abs((X_ - px) / q_) ** .6 + np.abs((Y_ - py) / (q_ * .8)) ** .6) * M, .95) for px, py, q_ in ((hx_, .30, .42), (-hx_ * 1.2, -.42, .26))]
        rgb, al = d_.out('#ffffff'); r1, a1_ = di.out(c1 * .5); r2, a2_ = do.out(c0 * .35); r3, a3_ = dh.out('#ffffff'); rgb = np.concatenate([rgb, r1, r2, r3][::s], 1); al = np.concatenate([al, a1_, a2_, a3_][::s], 1)   # 左目は、あとで左右を裏返す
        # まつげ：細い線から太い線へ。目じりは2本だけ短くはねる。色は目頭と目じりで少し赤茶に
        q = Draw(X0, X1, Y0, Y1, w, h, 4); lw = e.get('lash', 1.); lc = lambda: np.clip(ln + (warm - ln) * np.clip(ss(-.35, -1.0, gx) * .85 + ss(.75, 1.35, gx) * .55 + ss(.0, .16, gy - top(np.clip(gx, -1, 1)) - .10) * .25, 0, 1)[..., None], 0, 1); LC = lc()
        up2 = up.copy(); q.lay(LC, q.mask(stroke(up2 + [0, .082 * lw], [(0, .012), (.10, .072 * lw), (.38, .150 * lw), (.72, .188 * lw), (1, .095 * lw)]))); ox, oy = up[-1]
        for (dx, dy, wd, back) in e.get('wing', ((.33, .19, .135, .74), (.27, -.05, .070, .90))): i = int(back * 89); p0 = up[i]; q.lay(LC, q.mask(stroke(curve([p0 + [-.12, .035], p0 + [(ox + dx - p0[0]) * .55, (oy + dy - p0[1]) * .40 + .05], [ox + dx, oy + dy]], 30), [(0, wd * .7), (.32, wd), (1, .003)])))
        for t_, l_ in e.get('tufts', ()): i = int(t_ * 89); p0 = up[i] + [0, .07]; q.lay(LC, q.mask(stroke(curve([p0 + [-.05, 0], p0 + [.05, l_ * .55], p0 + [.14, l_]], 14), [(0, .05), (1, .003)])))
        cr = up[14:74] + np.stack([.02 * np.ones(60), .36 + .03 * np.sin(np.linspace(0, 3.1, 60))], 1); q.lay(mix(D['skin'][1], e['line'], .45), q.mask(stroke(cr, [(0, .002), (.55, .017), (1, .004)])), .9)
        q.lay(LC, q.mask(stroke(lo[42:76] + [0, -.012], [(0, .002), (.60, .016), (.88, .026), (1, .003)])), .85); q.lay(mix(D['skin'][1], e['line'], .35), q.mask(stroke(lo[14:52] + [0, -.012], [(0, .002), (.5, .009), (1, .006)])), .55)
        q.lay(mix(D['skin'][0], '#ffffff', .55), q.mask(stroke(lo[16:74] + [0, -.085], [(0, .004), (.5, .052), (1, .004)])), .50); q.lay(mix(D['skin'][1], D['skin'][2], .45), q.mask(stroke(lo[20:72] * [.90, 1.] + [.01, -.185], [(0, .002), (.5, .020), (1, .002)])), .50)   # 涙袋
        for t_ in e.get('low', ()): i = int(t_ * 89); p0 = lo[i]; q.lay(LC, q.mask(stroke(curve([p0, p0 + [.06, -.06], p0 + [.13, -.09]], 10), [(0, .028), (1, .003)])))
        rg2, al2 = q.out(ln)
        nx, ny = 26, 22; gx, gy = np.meshgrid(np.linspace(X0, X1, nx), np.linspace(Y1, Y0, ny)); tilt = e.get('tilt', .05)
        def pos(x, y, lift, dy=0): Xw = s * (EX + x * EW); Yw = EY + (y + tilt * x) * EH + dy; return np.stack([Xw, Yw + CHIN, face_z(Xw, Yw) - lift], -1)
        shut = lambda x: -.56 + .20 * x ** 2 - .02 * x; arc = lambda x: .22 - .50 * x ** 2 - .06 * x; xc = np.clip(gx, -1, 1.05)
        for (c_, al_, lift, kind) in ((rgb, al, .0007, 'eyes'), (rg2, al2, .0015, 'lash')):
            r = b.rect(w * (4 if kind == 'eyes' else 1), h); f = (lambda A: A) if s > 0 else (lambda A: A[:, ::-1]); b.image(r, f(c_), None, f(al_)); base = pos(gx, gy, lift)
            if kind == 'eyes': y1 = shut(xc) + (gy - shut(xc)) * .02; y2 = arc(xc) + (gy - arc(xc)) * .02; B = pos(gx, y1, -.004); je = D.get('joyeye', 1.); J = pos(gx, y2, -.004) if je == 1 else pos(gx, gy + (y2 - gy) * je, lift)
            else: k = ss(-.62, -.18, gy); y1 = shut(xc) + (gy - top(xc)) * .62; y2 = arc(xc) + (gy - top(xc)) * .72; y1 = gy * (1 - k) + y1 * k; lowk = 1 - k; y2 = gy * (1 - k) + y2 * k; B = pos(gx, y1, lift); J = pos(gx, y2, lift - lowk * .006) if je == 1 else pos(gx, gy + (y2 - gy) * je, lift)
            u = (gx - X0) / (X1 - X0); u = u if s > 0 else 1 - u; v = (Y1 - gy) / (Y1 - Y0); UV = np.stack([(r[0] + 4 + u * (w - 8)) / AT, 1 - (r[1] + 4 + v * (h - 8)) / AT], 2); N, F = grid_mesh(base)
            if N[..., 2].sum() > 0: N, F = -N, F[:, ::-1]
            b.add(base.reshape(-1, 3), round_n(.8)(base, N).reshape(-1, 3), UV.reshape(-1, 2), W_HEAD, F, kind, 0, (B - base).reshape(-1, 3), (J - base).reshape(-1, 3))
    b.ic = e.get('pos', (-.13, .0)); b.eu = (X0, X1, Y0, Y1, w, h)
    # 眉
    P = curve(e.get('brow', [(-.95, 1.70), (-.3, 1.86), (.45, 1.88), (1.18, 1.60)])); bx = (-1.4, 1.6, 1.05, 2.45); d = Draw(*bx, 260, 122); d.lay(e.get('browc', ln), d.mask(stroke(P, [(t_, w_ * e.get('browk', 1.)) for t_, w_ in e.get('browt', [(0, .020), (.22, .052), (.65, .042), (1, .003)])]))); rgb, al = d.out(e.get('browc', ln)); r = b.rect(260, 122); b.image(r, rgb, None, al); gx, gy = np.meshgrid(np.linspace(bx[0], bx[1], 14), np.linspace(bx[3], bx[2], 4))
    for s in (-1, 1):
        def pos(y): Xw = s * (EX + gx * EW); Yw = EY + y * EH; return np.stack([Xw, Yw + CHIN, face_z(Xw, Yw) - .0014], -1)
        G = pos(gy); J = pos(gy + .16); N, F = grid_mesh(G); (N, F) = (-N, F[:, ::-1]) if N[..., 2].sum() > 0 else (N, F); u = (gx - bx[0]) / (bx[1] - bx[0]); v = (bx[3] - gy) / (bx[3] - bx[2]); UV = np.stack([(r[0] + 4 + u * (r[2] - 8)) / AT, 1 - (r[1] + 4 + v * (r[3] - 8)) / AT], 2); b.add(G.reshape(-1, 3), round_n(.8)(G, N).reshape(-1, 3), UV.reshape(-1, 2), W_HEAD, F, 'lash', 0, None, (J - G).reshape(-1, 3))
    # 口：ふだんは小さな線、笑うと開く
    sk = D['skin']; bx = (-1.2, 1.2, -1, .6); d = Draw(*bx, 168, 112); P = curve([(x_, y_ * 1.28) for x_, y_ in D.get('mouth', [(-.88, .16), (-.45, -.08), (0, -.15), (.45, -.08), (.88, .16)])]); d.lay(mix('#a03c44', sk[1], .06), d.mask(stroke(P, [(0, .016), (.10, .078), (.5, .050), (.90, .078), (1, .016)]))); d.lay(mix(sk[1], '#e8747c', .5), d.mask(stroke(curve([(-.24, -.46), (0, -.51), (.24, -.46)]), [(0, .004), (.5, .038), (1, .004)])), .8); d2 = Draw(*bx, 168, 144)
    U_ = curve([(-.98, .40), (-.5, .27), (0, .25), (.5, .27), (.98, .40)]); L_ = curve([(-.98, .40), (-.80, -.14), (-.38, -.68), (0, -.82), (.38, -.68), (.80, -.14), (.98, .40)]); sh = np.r_[U_, L_[::-1]]; M = np.asarray(d2.mask(sh), np.float32) / 255; gx, gy = d2.grid(); d2.lay('#b8404c', M); d2.lay('#ff9c9c', ss(1.05, .95, np.hypot(gx / .52, (gy + .78) / .42)) * M); d2.lay('#ffffff', ss(-.02, .02, gy - np.interp(gx, U_[:, 0], U_[:, 1]) + .17) * ss(.70, .64, np.abs(gx)) * M); q = d2.mask(stroke(np.r_[U_, L_[::-1][1:-1], U_[:1]], [(0, .035), (.5, .04), (1, .035)])); d2.lay('#963440', q)
    gx, gy = np.meshgrid(np.linspace(bx[0], bx[1], 13), np.linspace(bx[3], bx[2], 9))
    jy = D.get('joy')
    if jy:   # 笑った口の形も1人ずつ：line=閉じたままほほえむ、small=小さく開く
        d2 = Draw(*bx, 168, 112)
        if jy[0] == 'line': d2.lay(mix('#8c2f3c', sk[1], .10), d2.mask(stroke(curve(jy[1]), [(0, .01), (.12, .060), (.5, .044), (.88, .060), (1, .01)]))); d2.lay(mix(sk[1], D.get('lip', '#e8747c'), .5), d2.mask(stroke(curve([(-.26, -.56), (0, -.62), (.26, -.56)]), [(0, .004), (.5, .042), (1, .004)])), .8)
        else: sh = curve(jy[1]); M = np.asarray(d2.mask(sh), np.float32) / 255; gx, gy = d2.grid(); d2.lay('#b8404c', M); d2.lay('#ff9c9c', ss(1.05, .95, np.hypot(gx / .40, (gy - sh[:, 1].min() - .02) / .26)) * M); d2.lay('#963440', d2.mask(stroke(np.r_[sh, sh[:2]], [(0, .026), (1, .026)])))
        gx, gy = np.meshgrid(np.linspace(bx[0], bx[1], 13), np.linspace(bx[3], bx[2], 9))
    if D.get('mopen'):   # ふだんから少し開いた口
        d = d2
    if D.get('fang'): q_ = D['fang']; y0_ = float(np.interp(q_, P[:, 0], P[:, 1])); d.lay('#ffffff', d.mask([(q_ - .12, y0_ - .03), (q_ + .12, y0_ + .03), (q_ + .01, y0_ - .24)])); d.lay('#8c2f3c', d.mask(stroke(curve([(q_ - .12, y0_ - .03), (q_ + .01, y0_ - .25), (q_ + .12, y0_ + .03)]), [(0, .012), (.5, .020), (1, .012)])), .8)
    for dr, sc, op in ((d, .0140 * D.get('mouthw', 1.), 0), (d2, .0165 * D.get('joyw', 1.), 1)):
        def pos(k, lift, sc=sc): Xw = gx * sc * k; Yw = MY + gy * sc * k * .92 - (.002 if op and not (jy and jy[0] == 'line') else 0); return np.stack([Xw, Yw + CHIN, face_z(Xw, Yw) - lift], -1)
        rgb, al = dr.out('#8c2f3c'); r = b.rect(dr.w, dr.h); b.image(r, rgb, None, al); G, J = (pos(.02, -.006), pos(1, .0012)) if op else (pos(1, .0012), pos(1, -.006)); N, F = grid_mesh(pos(1, 0)); (N, F) = (-N, F[:, ::-1]) if N[..., 2].sum() > 0 else (N, F); u = (gx - bx[0]) / (bx[1] - bx[0]); v = (bx[3] - gy) / (bx[3] - bx[2]); UV = np.stack([(r[0] + 4 + u * (r[2] - 8)) / AT, 1 - (r[1] + 4 + v * (r[3] - 8)) / AT], 2); b.add(G.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2), W_HEAD, F, 'mouth', 0, None, (J - G).reshape(-1, 3))

# ---------- 髪 ----------
# 髪は「大きな束（clump）」で作る。1束は、頭の丸みに沿って曲がった幅広の板で、先が2〜4本の房に割れる。房ごとに先の長さと向きが違う。
# 頂上（つむじ）と分け目から生え、外へふくらんでから落ち、毛先は内か外へ巻く。陰は丸い面として付け、細かい筋は絵で描く
class Hair:
    def __init__(s, b, D, seed=1):
        s.b, s.h, s.tk, s.tp = b, D['hair'], 1.22, .94; s.bv = D['hair'].get('bv', 1.); s.R = np.random.default_rng(seed); w, h = 896, 1180; s.r = b.rect(w, h); u, v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); R = s.R; c0, c1, c2, c3 = (hexc(s.h[k]) for k in ('root', 'main', 'tip', 'line'))
        # u の横4つに、房の模様を1つずつ描く。中は明るく、両端は濃い。根元→毛先の色のうつりかわり
        k = ss(.0, .30, v)[..., None]; col = c0 * (1 - k) + c1 * k; tp = s.h.get('tipat', .72); wob = .035 * np.sin(u * 41) + .02 * np.sin(u * 97 + 1); k = ss(tp - .20, tp + .20, v + wob)[..., None]; col = col * (1 - k) + c2 * k
        U = u * 4 % 1; ed = np.minimum(U, 1 - U); dark = c3; hz = np.zeros(u.shape)
        def lay(m, c): nonlocal col; m = np.clip(m, 0, 1)[..., None]; col = col * (1 - m) + c * m
        fd = ss(1.0, .62, v); lite = np.clip(c1 * 1.12 + .07, 0, 1)   # 筋は毛先へ向けて消す（束の先は細いので、筋を残すと集まって、木彫りの溝のように見える）
        lay((1 - ss(.0, .20, ed)) * .30 * ss(.12, .55, v) * (.35 + .65 * fd), dark); lay(ss(.20, .50, ed) * .16 * ss(.10, .4, v), lite); lay(ss(.55, 1., v) * .16, dark)   # 両端と毛先をゆるく沈め、山を明るくして、束の丸みを絵で見せる
        for c in range(4):
            on = (u * 4).astype(int) == c; W_ = lambda x0, k_: np.abs(U - x0 - k_ * np.sin(v * 2.6 + x0 * 9) * (.3 + v))
            for _ in range(5): x0, y0, l = R.uniform(.12, .88), R.uniform(.02, .40), R.uniform(.35, .60); q = ss(.085, .0, W_(x0, .03)) * np.sin(np.clip((v - y0) / l, 0, 1) * np.pi) ** 1.2 * on * fd; lay(q * (.13 if _ % 2 else .16), dark if _ % 2 else lite)   # 幅の広い、やわらかい濃淡
            for n_ in range(7):   # 細い筋：中ほどが太く、両端へ消える
                x0, y0, l = R.uniform(.10, .90), R.uniform(-.05, .42), R.uniform(.30, .62); t = np.clip((v - y0) / l, 0, 1); wd = .0095 * np.sin(t * np.pi) ** .9; lay(ss(wd + .0035, wd * .35, W_(x0, .035)) * (wd > 1e-4) * on * (.30 if n_ % 3 else .24) * fd, dark if n_ % 3 else lite)
        q = ((u * 4).astype(int) == 3)[..., None] * .55; col = col * (1 - q) + (col * .80 * (1 - .25) + dark * .25) * q   # 4つめは、奥に見える束のための暗い色
        if s.h.get('inner'): q = ((u * 4).astype(int) == 3)[..., None] * ss(.10, .55, v)[..., None] * .80; col = col * (1 - q) + hexc(s.h['inner']) * (1 - .22 * ss(.0, .16, ed)[..., None] * 0 - .16 * (1 - ss(.0, .2, ed))[..., None]) * q   # 内側の髪の色（インナーカラー）
        b.image(s.r, col, None); b.height(s.r, hz)
    def uv(s, u, v): x, y, w, h = s.r; return np.stack([(x + 2 + np.clip(u, 0, 1) * (w - 4)) / AT, 1 - (y + 2 + np.clip(v, 0, 1) * (h - 4)) / AT], -1)
    def at(s, az, y, r):  # 頭の面から r 離れた点。az=前から右回りの角度（度）、y=あごからの高さ
        a = np.radians(az); y = np.interp(np.asarray(y, float), [-1, 0, .0665, .2442, .2445], [-1.06, 0, .0800, .2317, .2320]); p = head_at(a, np.clip(y, .050, .2317), False); p[..., 1] = CHIN + y; n = norm(np.stack([p[..., 0], np.maximum(p[..., 1] - (CHIN + .112), 0) * 1.0, p[..., 2] - .004], -1)); return p + n * np.asarray(r, float)[..., None]
    def cap(s, line, off_=.010):  # 地肌をかくす髪の土台。line=[(角度, 生えぎわの高さ)…]
        L = tab([(np.radians(a), y) for a, y in line]); ph = np.linspace(-np.pi, np.pi, 73); t = np.linspace(0, 1, 18); yl = L(np.abs(ph)); Y = yl[None] + (.2442 - yl[None]) * (1 - (1 - t[:, None]) ** 1.5); G = s.at(np.degrees(np.broadcast_to(ph[None], Y.shape)), Y, off_ * (.25 + .75 * ss(0, .22, t))[:, None] * np.ones_like(Y))[::-1]; N, F = grid_mesh(G, True); N, F = orient(G, N, F, HC); uu = .75 + np.abs((np.arange(73) * .125) % 2 - 1) * .25; U = s.uv(uu[None] * np.ones_like(Y), np.broadcast_to(t[:, None], Y.shape) * .12); s.b.add(G.reshape(-1, 3), round_n(.6)(G, N).reshape(-1, 3), U.reshape(-1, 2), W_HEAD, F, 'hair')
    def clump(s, pts, w=.03, th=.22, n=16, tips=None, prof=None, xyz=False, kn=.55, sway=1., vr=(0, 1), arch=1., bend=0., root=.35, up=None, W=None, smooth=2, dark=False, lw_=1.):
        """pts=[(角度, 高さ, 浮き)…]（xyz=True なら座標そのまま）。w=幅の半分。tips=[(左端, 右端, 割れ始め, 終わり, 横へのずれ, 外へのずれ)…]（-1〜1、位置は0〜1、ずれは m）"""
        P = np.array(pts, float) if xyz else s.at(*np.array(pts, float).T); t0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L = t0[-1]; t0 /= L; t = np.linspace(0, 1, n); n = int(round(n * 1.3)); t = np.linspace(0, 1, n); m = 90; tm = np.linspace(0, 1, m); C = np.stack([PchipInterpolator(t0, P[:, k])(tm) for k in range(3)], 1) if len(P) > 2 else np.stack([np.interp(tm, t0, P[:, k]) for k in range(3)], 1)
        for _ in range(int(smooth * 6 * np.clip((L / .26) ** 1.4, 1, 5))): C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4
        T_ = norm(np.gradient(C, axis=0)); cn = np.stack([0 * C[:, 0], np.minimum(C[:, 1], CHIN + .112), .010 + 0 * C[:, 0]], 1); O = C - cn if up is None else np.broadcast_to(np.array(up, float), C.shape).copy(); O = norm(O - T_ * (O * T_).sum(1, keepdims=True)); Sd = np.cross(T_, O); q = bend * tm[:, None]; O, Sd = O * np.cos(q) + Sd * np.sin(q), Sd * np.cos(q) - O * np.sin(q)
        R0 = np.maximum(np.linalg.norm(C - cn, axis=1), .045); wp = tab(prof or [(0, root), (.30, .92), (.55, 1.), (1, .86)])(tm) * w; tips = tips or [(-1, 1, .35, 1., 0, 0)]
        for a, b_, ts, te, dx, do in tips:
            tq = te * (1 - (1 - t) ** 1.12); g = lambda A: np.stack([np.interp(tq, tm, A[:, k]) for k in range(3)], 1); c, sd, o = g(C), norm(g(Sd)), norm(g(O)); ww = np.interp(tq, tm, wp); rr = np.interp(tq, tm, R0); k = np.clip((tq - ts) / max(te - ts, 1e-6), 0, 1); tap = np.maximum(1 - k ** s.tk, 0) ** s.tp; tap[-1] = 0; u0, h0 = (a + b_) / 2, (b_ - a) / 2 * 1.04; dev = k ** 1.7
            sec = np.array([-1, -.72, -.36, 0, .36, .72, 1]); U_ = u0 + h0 * tap[:, None] * sec[None]; x = U_ * ww[:, None]; dome = th * 1.45 * ww[:, None] * arch * np.clip(1 - U_ ** 2, 0, 1) ** .8 * (1 - .4 * k[:, None]); fd = th * .62 * ww[:, None] * h0 * tap[:, None] * np.sqrt(np.clip(1 - sec[None] ** 2, 0, 1)); wrap = x ** 2 / (2 * rr[:, None])
            top_ = c[:, None] + sd[:, None] * (x + dx * dev[:, None])[..., None] + o[:, None] * (dome + fd - wrap + do * dev[:, None])[..., None]; ub = u0 * np.ones(n); xb = ub * ww; back = c + sd * (xb + dx * dev)[:, None] + o * (th * ww * arch * np.clip(1 - ub ** 2, 0, 1) ** .8 * .55 - xb ** 2 / (2 * rr) + do * dev - th * ww * h0 * tap * .40)[:, None]
            G = np.concatenate([top_, back[:, None], top_[:, :1]], 1); N, F = grid_mesh(G, True); cen = np.repeat(((top_.mean(1) + back) / 2)[:, None], G.shape[1], 1)
            if ((G - cen) * N)[1:-2].sum() < 0: N, F = -N, F[:, ::-1]
            vr = (vr[0], vr[0] + (vr[1] - vr[0]) * s.bv) if vr == (0, 1) and not xyz and len(pts) < 10 and s.bv < 1 and np.array(pts, float)[-1][1] > -.10 else vr; cel = 3 if dark else s.R.integers(0, 3); uu = np.r_[.02, .16, .34, .5, .66, .84, .98, .02, .02]; uu = uu if s.R.random() < .5 else 1 - uu; U = s.uv((cel + uu[None] * np.ones((n, 1))) / 4, vr[0] + (vr[1] - vr[0]) * tq[:, None] * np.ones((1, 9))); Pp = G.reshape(-1, 3); y = Pp[:, 1] - CHIN; tt = np.repeat(tq, 9); sw = np.clip(ss(.08, -.22, y) * .85 + tt ** 2 * .20, 0, 1) * sway
            if W is None: kk = ss(-.02, -.20, y) * .5 * (1 if sway else 0); WW = (1 - kk)[:, None] * W_HEAD + kk[:, None] * bw(spine_03=1.)
            else: WW = W(Pp) if callable(W) else W
            cc = np.stack([0 * Pp[:, 0], np.minimum(Pp[:, 1], HC[1]), HC[2] + 0 * Pp[:, 0]], 1) if up is None else np.repeat(c - o * .06, 9, 0); Ns = norm(Pp - cc); kn_ = np.clip(kn * 1.25, 0, .78); Nn = norm(Ns * kn_ + N.reshape(-1, 3) * (1 - kn_)); lw = np.ones((n, 9)); ke = ss(ts - .02, ts + .16, tq); lw[:, [0, 7, 8]] = np.minimum(lw[:, [0, 7, 8]], (ke if a > -.99 else np.ones(n))[:, None]); lw[:, 6] = np.minimum(lw[:, 6], ke if b_ < .99 else 1); lw[:, 7] = np.minimum(lw[:, 7], ke if len(tips) > 1 else 1); kr = ss(.10, .55, tq); lw[:, [0, 6, 7, 8]] *= kr[:, None]; lw[:, [1, 5]] *= .35 + .65 * kr[:, None]; s.b.add(Pp, Nn, U.reshape(-1, 2), WW, F, 'hair', sw); s.b.g['L'][-1] = lw.ravel() * lw_
    def split(s, k, ts=.55, var=.12, spread=.006, out_=0., te=1.):  # 毛先の割れ方を、ばらつきをつけて作る
        R = s.R; e = np.linspace(-1, 1, k + 1); e[1:-1] += R.uniform(-.28, .28, k - 1) / k; L = te - R.uniform(0, var, k); L[R.integers(0, k)] = te; return [(e[i], e[i + 1], ts + R.uniform(-.06, .10), L[i], ((e[i] + e[i + 1]) / 2 + R.uniform(-.25, .25)) * spread * 2, out_ * R.uniform(.4, 1.4)) for i in range(k)]
    def bang(s, az1, az2, y2, w, tips=None, r=.027, az0=None, y1=.150, curl=.010, dark=False, th=.24, n=18, **k):  # つむじから前へ越えて、ひたいへ落ちる前髪。az1=ひたいでの角度、az2,y2=毛先
        a0 = az1 * .45 if az0 is None else az0; s.clump([(176, .238, .008), (a0 * .6, .2430, .019 if not dark else .010), ((a0 + az1) / 2 , .222, r * .95), (az1, (y1 + .222) / 2 + .004, r), (az1 + (az2 - az1) * .35, y1 * .78 + y2 * .22, r * .84), (az1 + (az2 - az1) * .72, y1 * .34 + y2 * .66, r * .58), (az2, y2, curl)], w, th, n, tips, [(0, .30), (.25, .72), (.5, 1), (1, .95)], dark=dark, **k)
    def fr(s, a1, a2, y2, w, a0=None, ts=.74, r=.026, curl=.006, y1=.160, bow=0., th=.20, n=26, dark=False, **k):  # 前髪の1枚の刃。a0=分け目での角度、a1=ひたいでの角度、a2,y2=毛先、bow=横へのふくらみ
        y2 = y2 + .003 * np.exp(-(a2 / 42) ** 4); a0 = a1 * .5 if a0 is None else a0; L = lambda t: a1 + (a2 - a1) * t + bow * np.sin(np.pi * t); s.clump([(177, .236, .006), (a0 * .5, .2430, .014), ((a0 * .6 + a1 * .4), .226, r * .82), (a1, .196, r), (L(.25), y1 * .80 + y2 * .20, r * .96), (L(.60), y1 * .42 + y2 * .58, r * .78), (L(.85), y1 * .14 + y2 * .86, r * .55), (a2, y2, curl)], w, th, n, [(-1, 1, ts, 1., 0, 0)], [(0, .26), (.25, .70), (.48, 1), (1, 1)], dark=dark, **k)
    def lock(s, pts, w=.012, th=.36, n=11, taper=1.5, root=.55, u=None, sway=1., xyz=False, vr=(0, 1), sharp=1., bend=0., kn=.5, wpts=None, belly=0.): s.clump(pts, w, th, n + 3, [(-1, 1, .30, 1., 0, 0)], [(0, root), (.35, 1.), (1, 1.)], xyz, kn, sway, vr, .6, bend, root)

# ---------- 体と服の型（高さごとの輪切り） ----------
TORSO = [(.800, .146, .082, .100, .012), (.84, .153, .086, .110, .012), (.88, .153, .087, .111, .011), (.92, .145, .084, .100, .009), (.98, .121, .076, .079, .006), (1.035, .1045, .069, .066, .004), (1.075, .1005, .067, .063, .003), (1.12, .104, .071, .067, .004), (1.165, .1145, .083, .073, .005), (1.20, .1220, .093, .078, .006), (1.24, .1265, .0895, .081, .008), (1.285, .1245, .0745, .081, .010), (1.322, .1130, .0610, .074, .013), (1.348, .0950, .0500, .064, .017), (1.370, .0735, .0425, .054, .020), (1.388, .0580, .0385, .045, .022), (1.402, .0455, .0365, .041, .022)]
_wt = tab([(.80, .95), (.90, .945), (.98, .92), (1.06, .90), (1.12, .91), (1.20, .945), (1.30, .95), (1.40, .97)]); TORSO = [(y, w * float(_wt(y)), f * (.5 + .5 * float(_wt(y))), bk * (.4 + .6 * float(_wt(y))), z) for y, w, f, bk, z in TORSO]   # 腰は細く、肩は小さめに
LEG = [(.040, .025, .032, .032, .030), (.085, .0250, .029, .034, .030), (.13, .0265, .029, .034, .028), (.20, .032, .033, .041, .025), (.30, .0420, .038, .053, .021), (.37, .0455, .042, .058, .018), (.43, .0445, .045, .050, .013), (.48, .0445, .050, .043, .009), (.53, .0480, .052, .047, .007), (.62, .058, .060, .060, .007), (.72, .0695, .070, .074, .010), (.80, .0775, .077, .088, .012), (.86, .080, .080, .095, .012), (.91, .078, .078, .090, .010)]
_wl = tab([(.04, .92), (.13, .83), (.22, .90), (.34, .98), (.45, .89), (.52, .88), (.62, .92), (.75, .93), (.91, .95)]); LEG = [(y, w * float(_wl(y)), f * float(_wl(y)), bk * float(_wl(y)), z) for y, w, f, bk, z in LEG]   # ひざと足首を細く、ふくらはぎに丸みを
ARM = [(.085, .050, .048), (.12, .0485, .047), (.16, .0430, .0425), (.21, .0375, .0375), (.29, .0330, .0335), (.345, .0318, .0322), (.39, .0325, .0325), (.44, .0305, .0305), (.50, .0250, .0265), (.545, .0208, .0235), (.575, .0195, .0245)]
ARM = [(x, a * .92, c * .92) for x, a, c in ARM]
AY, AZ = 1.345, .017
def torso(b, y0, y1, off_, fn, kind='cloth', px=620, ny=26, n=56, T=TORSO, mod=None, W=None, sway=0): G = tube(T, ny, n, off_=off_, y0=y0, y1=y1, mod=mod); surf(b, G, kind, fn, W or (lambda P: w_torso(b, P)), px, True, np.array([0, (y0 + y1) / 2, .008]), extra=dict(a=ang(G)), sway=sway); return G
def leg(b, s, y0, y1, off_, fn, kind='body', px=560, ny=26, n=28, T=LEG, cap0=False, grow=None):
    e = '_l' if s < 0 else '_r'; G = tube(T, ny, n, off_=off_, y0=y0, y1=y1, cx=s * .080)
    if grow is not None: c = np.stack([np.full(ny, s * .080), G[:, 0, 1], np.full(ny, .012)], 1)[:, None]; k = grow(G[:, :1, 1])[..., None]; G = c + (G - c) * np.concatenate([1 + k, np.ones_like(k), 1 + k], 2)
    surf(b, G, kind, fn, lambda P: w_leg(b, P, e), px, True, np.array([s * .08, (y0 + y1) / 2, .01]), extra=dict(a=np.arctan2((G[..., 0] - s * .08) * s, -(G[..., 2] - .012))), share=(s, 1)); return G   # a: 0=前、+ が外側
def sleeve(b, s, T, fn, kind='cloth', px=560, nx=36, n=34, open_=True, sway=0, thick=.004):  # T=[(x, 縦の半径, 前後の半径, 中心の高さの差)…]
    e = '_l' if s < 0 else '_r'; T = [t if len(t) > 3 else (*t, 0.) for t in T]; T = [(.048, T[0][1] * .55, T[0][2] * .55, T[0][3] - .004)] + T if .07 < T[0][0] < .13 and kind != 'body' else T; xs = [t[0] for t in T]; f = [PchipInterpolator(xs, [t[k] for t in T]) for k in (1, 2, 3)]; X = np.linspace(xs[0], xs[-1], nx); q = np.linspace(-np.pi, np.pi, n + 1); K_ = lambda x: 1 - ss(.090, .185, x); wb = np.clip(-np.cos(q), 0, 1) if kind != 'body' else q * 0; D_ = lambda x: 1 - ss(.092, .225, x); rows = [np.stack([np.full(n + 1, s * x), AY + f[2](x) - .010 * K_(x) + np.cos(q) * f[0](x) * (1 - .22 * K_(x)) - .064 * D_(x) * wb ** .8, AZ + np.sin(q) * f[1](x) * (1 + .30 * D_(x) * np.sqrt(wb))], 1) for x in X]   # q=0 が上、±π が下
    if open_:  # 袖口の厚みと内側
        x = X[-1]
        for dx, k in ((.0015, -thick * .5), (.0, -thick), (-.012, -thick * 1.6), (-.03, -thick * 2.4)): xx = x + min(dx, 0); rows.append(np.stack([np.full(n + 1, s * (x + dx)), AY + f[2](xx) + np.cos(q) * (f[0](xx) + k), AZ + np.sin(q) * (f[1](xx) + k)], 1))
    G = np.array(rows); inn = np.zeros(G.shape[:2]); inn[nx + 1:] = 1; r_ = float(max(.035, min(f[0](.338), .09) * 1.05)) if xs[0] < .30 and xs[-1] > .38 else .035; surf(b, G, kind, fn, lambda P: w_arm(b, P, e, r_), px, True, np.array([s * (xs[0] + xs[-1]) / 2, AY, AZ]), extra=dict(q=np.broadcast_to(q[None], G.shape[:2]).copy(), x=np.abs(G[..., 0]), inn=inn), sway=sway, share=(s, 0)); return G
def _cap(P, a, b, ra, rb): a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)   # 太さの変わる棒までの距離
def _smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)   # なめらかにつなぐ
FINR = dict(index=(.0088, .0078, .0068, .0056), middle=(.0091, .0080, .0070, .0058), ring=(.0088, .0077, .0067, .0056), pinky=(.0080, .0068, .0060, .0050), thumb=(.0125, .0102, .0088, .0066))
def _finger(P, nm):   # 指1本：骨3本。関節はわずかに太く、先は細い
    J, r = HANDJ[nm], FINR[nm]; n = norm(np.array(J[3]) - J[2]); e = np.array(J[3]) - n * r[3]; return _smin(_smin(_cap(P, J[0], J[1], r[0], r[1]), _cap(P, J[1], J[2], r[1], r[2]), .002), _cap(P, J[2], e, r[2], r[3]), .002)
def _palm(P):   # 手のひら：手の甲の骨4本、親指の付け根のふくらみ、小指側のふくらみ、指の間の水かき
    d = _smin(_cap(P, (-.045, 0, -.0050), (.010, 0, -.0070), .0152, .0150), _cap(P, (-.045, 0, .0050), (.010, 0, .0070), .0152, .0150), .008)
    for nm, w, r0, r1 in (('index', -.0085, .0122, .0098), ('middle', -.003, .0126, .0102), ('ring', .003, .0124, .0098), ('pinky', .0085, .0112, .0090)): d = _smin(d, _cap(P, (.010, .0003, w), HANDJ[nm][0], r0, r1), .014)
    d = _smin(d, _cap(P, (.014, -.0070, -.0110), (.0440, -.0150, -.0300), .0125, .0120), .012); d = _smin(d, _cap(P, (.014, -.0065, .0110), (.052, -.0060, .0205), .0115, .0105), .010)
    d = _smin(d, _cap(P, (.040, -.0080, -.024), (.066, -.0035, -.026), .0060, .0060), .012)   # 親指と人差し指の間の膜
    for a, c, w in (('index', 'middle', .016), ('middle', 'ring', .016), ('ring', 'pinky', .014)): A, B = np.array(HANDJ[a][0]), np.array(HANDJ[c][0]); m = (A + B) / 2; d = _smin(d, _cap(P, m - [.006, 0, 0], m + [w, -.0030, 0], .0078, .0040), .007)
    return d
def _proj(P, f, ax, n=14, mx=.006):   # 面の上へ寄せる（ax の向きには動かさない）
    P = P.copy(); h = 2e-4
    for _ in range(n): g = np.stack([(f(P + h * np.eye(3)[k]) - f(P - h * np.eye(3)[k])) / (2 * h) for k in range(3)], -1); g = g - ax * (g * ax).sum(-1, keepdims=True); P = P - g * np.clip(f(P) / np.maximum((g * g).sum(-1), .12), -mx, mx)[..., None]
    return P
def _grad(P, f, h=3e-4): return norm(np.stack([f(P + h * np.eye(3)[k]) - f(P - h * np.eye(3)[k]) for k in range(3)], -1))
def hand(b, s, fn, kind='glove', off_=0., nail=None, bare=.60):  # 手：骨と肉のある1つのつながった形。指は手のひらとなめらかにつながり、間に水かきがある。bare=指の出る手袋の、布の終わり。nail=爪の色
    e = '_l' if s < 0 else '_r'; h = b.j('hand' + e); mir = np.array([s, 1., 1.]); FN = ('index', 'middle', 'ring', 'pinky', 'thumb'); mz = np.array([HANDJ[n][0][2] for n in FN[:4]]); mx_ = PchipInterpolator(np.r_[-.045, mz, .045], np.r_[.080, [HANDJ[n][0][0] for n in FN[:4]], .068])
    fa = lambda P: _palm(P) - off_
    def fp(P):
        d = _palm(P)
        for n in FN: d = _smin(d, _finger(P, n), .009)
        return d - off_
    m = 33; q = np.linspace(-np.pi, np.pi, m); rows = []; U = np.r_[np.linspace(-.40, .0, 5), np.linspace(.09, 1., 13), 1.045, 1.08, 1.10]; X0 = np.array([1., 0, 0])
    for u in U:
        z = np.sin(q) * (.018 + .018 * ss(0, .8, u) + .026 * (np.sin(q) < 0) * ss(.0, .2, u) * ss(.66, .46, u)) + .0015 * ss(0, 1, u); y = np.cos(q) * .013; x = np.where(u < 0, u * .0875, u * (mx_(np.clip(z, -.035, .035)) + .008)); P = np.stack([x, y, z], -1); rows.append(P)
    P = np.array(rows); P[:-3] = _proj(P[:-3], fa, X0)
    wb = ss(.0, .25, U[:-3])[:, None, None] * ss(-.012, -.026, P[:-3, :, 2:3])   # 親指の付け根は、網の目をならしてから面へ寄せ直す（折れた三角が、黒い欠けに見える）
    for _ in range(10):
        A = P[:-3].copy(); A[1:-1, 1:-1] = (P[:-5, 1:-1] + P[2:-3, 1:-1] + P[1:-4, :-2] + P[1:-4, 2:]) / 4; P[:-3] = P[:-3] * (1 - wb * .8) + A * wb * .8; P[:-3] = P[:-3] + (_proj(P[:-3], fa, X0 * 0, 3) - P[:-3]) * np.minimum(wb * 4, 1)
    P[:-3] = P[:-3] - _grad(P[:-3], fp) * (ss(.0015, -.0015, _finger(P[:-3], 'thumb') - _palm(P[:-3])) * .0014)[..., None]
    for _ in range(3):
        A = P[:-3]; Ng = _grad(A, fp); cr = np.cross(A[1:, :-1] - A[:-1, :-1], A[:-1, 1:] - A[:-1, :-1]); cr2 = np.cross(A[:-1, 1:] - A[1:, 1:], A[1:, :-1] - A[1:, 1:]); d1, d2 = (cr * Ng[:-1, :-1]).sum(-1), (cr2 * Ng[1:, 1:]).sum(-1); sg = np.sign(np.median(d1)); bad = (d1 * sg <= 0) | (d2 * sg <= 0); mk = np.zeros(A.shape[:2]); mk[:-1, :-1] += bad; mk[1:, :-1] += bad; mk[:-1, 1:] += bad; mk[1:, 1:] += bad; P[:-3] = A - Ng * (np.minimum(mk, 1) * .0022)[..., None]
    c = P[-4].mean(0) * [1, 1, 1]
    for k, t in ((-3, .82), (-2, .5), (-1, .03)): P[k] = c * [0, 1 - t, 0] + P[-4] * [1, t, 1]; P[k][:, 0] += (1 - t) * .009
    N = _grad(P, fp); N[-3:] = norm(N[-3:] * .3 + [1, 0, 0]); wf = np.zeros((m * len(U), NB)); Q = P.reshape(-1, 3); k = ss(-.010, .012, Q[:, 0] - mx_(np.clip(Q[:, 2], -.035, .035))) * .85; t = np.interp(Q[:, 2], mz, np.arange(4)); i = np.minimum(t.astype(int), 2); f = ss(.25, .75, t - i)
    for a in range(4): wf[:, ui[f'{FN[a]}_01{e}']] = k * ((i == a) * (1 - f) + (i + 1 == a) * f)
    tb = ss(.018, -.004, np.linalg.norm(Q - np.clip(((Q - HANDJ['thumb'][0]) @ (np.array(HANDJ['thumb'][1]) - HANDJ['thumb'][0]) / (np.linalg.norm(np.array(HANDJ['thumb'][1]) - HANDJ['thumb'][0]) ** 2)), 0, 1)[:, None] * (np.array(HANDJ['thumb'][1]) - HANDJ['thumb'][0]) - HANDJ['thumb'][0], axis=1) - .012) * ss(.006, .040, Q[:, 0]) * .75 * (1 - k); wf[:, ui['thumb_01' + e]] = tb
    G = P * mir + h; WP_ = w_arm(b, G.reshape(-1, 3), e); WP_ = WP_ * (1 - wf.sum(1, keepdims=True)) + wf
    def fn2(p):   # 手の甲：骨の間の浅いくぼみ。指：節のしわ、爪
        fn(p); pl = p.fi < .5; p.kp = ((np.abs(p.c - hexc(nail)).max(-1) < .02) & ~pl) * 1. if nail else pl * 0.   # 肌のままの所は、服の色に置き換えない
        X = p.hx; Zz = p.hz; bk = ss(.2, .8, p.hn)
        for a, c_ in ((0, 1), (1, 2), (2, 3)): zc = (mz[a] + mz[c_]) / 2 * ss(.0, .085, X) ; p.dark(pl * bk * np.exp(-((Zz - zc) / .0022) ** 2) * ss(.030, .060, X) * ss(.100, .085, X) * .35, .10)
        p.dark(pl * ss(-.1, -.7, p.hn) * np.exp(-((np.hypot(X - .012, Zz + .046) - .042) / .0011) ** 2) * .5, .20)
        for a in range(5):
            o = np.abs(p.fi - a - 1) < .5; L_ = CUTS[a]
            for c_ in L_[1:3]: p.dark(o * np.exp(-((p.x - c_) / .010) ** 2) * ss(.0, -.6, np.cos(p.q)) * .7, .18); p.lite(o * np.exp(-((p.x - c_ + .01) / .030) ** 2) * ss(.3, .9, np.cos(p.q)) * .35, .06)
            if nail: x_ = (p.x - .905) / .060; y_ = p.q / (.95 if a < 4 else 1.0); d_ = (np.abs(x_) ** 2.6 + np.abs(y_) ** 2.6) * o + 9 * (1 - o); p.put(ss(1.35, 1.05, d_) * .85, '#dc8f92'); p.put(ss(1.02, .88, d_), '#f7b9bd'); p.put(ss(.55, .85, x_) * ss(1.02, .88, d_) * .75, '#fff0ec'); p.lite(ss(.16, .06, (x_ - .15) ** 2 + (y_ + .35) ** 2 * 1.6) * (d_ < 1), .6)
    CUTS = []; FG = []
    for fi, nm in enumerate(FN):
        J, r = np.array(HANDJ[nm]), FINR[nm]; d0 = norm(J[1] - J[0]); st = .013 if fi < 4 else -.004; C = np.array([J[0] - d0 * st] + list(J[(0 if fi < 4 else 0):])) if fi < 4 else np.array([J[0] + d0 * .001, J[1], J[2], J[3]]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; L = t[-1]; cj = t[1:4] if fi < 4 else t[1:3]; ts = np.unique(np.round(np.r_[np.linspace(0, L - r[3], 9), (cj[cj < L - r[3]][:, None] + np.array([-.009, -.0055, -.002, .002, .0055, .009])).ravel()], 5)); ts = ts[(ts >= 0) & (ts <= L - r[3])]; ts = np.r_[np.interp(np.linspace(0, len(ts) - 1, 23), np.arange(len(ts)), ts), L - r[3] * .66, L - r[3] * .36, L - r[3] * .12, L]
        Cc = np.stack([np.interp(ts, t, C[:, k]) for k in range(3)], 1); Tn = norm(np.gradient(Cc, axis=0)); Tn[-4:] = Tn[-5]; up = np.array([0, 1., 0]) if fi < 4 else norm(np.array([.1, .62, -.78])); a = np.linspace(-np.pi, np.pi, 17); R0 = np.interp(ts / L, [0, .5, .8, 1], r); end = np.sqrt(np.clip(1 - (np.clip(ts - (L - r[3]), 0, None) / r[3]) ** 2, 0, 1)); rows = []
        for c, tt, rr in zip(Cc, Tn, R0 * np.maximum(end, .02)): u = norm(up - tt * (up @ tt)); v = np.cross(tt, u); rows.append(c + u * np.cos(a)[:, None] * rr + v * np.sin(a)[:, None] * rr)
        G = np.array(rows); ff = lambda P, nm=nm: _smin(_palm(P), _finger(P, nm), .009) - off_; n_ = len(ts) - 4; Gp = _proj(G[:n_], ff, Tn[:n_, None, :]); w0 = ss(.000, .020, ts[:n_])[:, None, None] if fi == 4 else 1.; G[:n_] = (Cc[:n_, None] + (G[:n_] - Cc[:n_, None]) * .62) * (1 - w0) + Gp * w0; N = _grad(G, ff); N[-1] = Tn[-1]; dp = _finger(G, nm) - _palm(G); G = G - N * (ss(.001, .005, dp) * .0016)[..., None]
        cu = t[1:4] if fi < 4 else np.array([-.012, t[1], t[2]]); CUTS.append(cu / L); W = np.zeros((len(ts), NB)); bn = [ui['hand' + e]] + [ui[f'{nm}_0{i}{e}'] for i in (1, 2, 3)]; W[:, bn[0]] = 1; wd = (.011, .0075, .0065)
        for i, c in enumerate(cu): k = ss(c - wd[i], c + wd[i], ts); W *= 1 - k[:, None]; W[:, bn[i + 1]] += k
        FG.append((G, N, W, a, ts / L))
    X3 = lambda G, N: dict(hx=G[..., 0], hz=G[..., 2], hn=N[..., 1])
    surf(b, P * mir + h, kind, fn2, WP_, 900, True, h + [s * .04, 0, 0], nrm=lambda G_, N_, N=N0_(P, fp): N * mir, extra=dict(q=np.broadcast_to(q[None], P.shape[:2]).copy(), x=P[..., 0], fi=np.zeros(P.shape[:2]), **X3(P, N0_(P, fp))), share=(s, 0))
    for fi, (G, N, W, a, t) in enumerate(FG): surf(b, G * mir + h, kind, fn2, np.repeat(W, 17, 0), 760, True, (G * mir + h).mean((0, 1)), nrm=lambda G_, N_, N=N: N * mir, extra=dict(q=np.broadcast_to(a[None], G.shape[:2]).copy(), x=np.broadcast_to(t[:, None], G.shape[:2]).copy(), fi=np.full(G.shape[:2], fi + 1.), **X3(G, N)), share=(s, 0))
def N0_(P, f): N = _grad(P, f); N[-3:] = norm(N[-3:] * .3 + [1, 0, 0]); return N
SHOE = [(z, w * .93, h * (1 if z > -.02 else .95)) for z, w, h in [(.0735, .012, .050), (.070, .021, .064), (.055, .0315, .084), (.030, .0355, .098), (.0, .0370, .100), (-.030, .0385, .085), (-.060, .0400, .063), (-.090, .0395, .0490), (-.118, .0345, .0400), (-.142, .0240, .0335), (-.156, .0130, .0285), (-.1605, .0030, .024)]]
SHW = tab([(-.140, .030), (-.112, .0385), (-.088, .0420), (-.064, .0415), (-.038, .0365), (-.012, .0335), (.014, .0335), (.040, .0340), (.070, .0330)]); SHT = tab([(-.140, .0560), (-.118, .0600), (-.098, .0630), (-.080, .0670), (-.060, .0750), (-.040, .0880), (-.018, .1030), (.010, .1120), (.040, .1100), (.070, .1000)])   # 上から見た半幅と、甲の高さ（かかとの持ち上げを足す前）
SHZ = (-.140, .0655)   # つま先とかかとの端
def sh_r(z, a=.042, c=.030): u = np.clip((SHZ[0] + a - z) / a, 0, 1); v = np.clip((z - SHZ[1] + c) / c, 0, 1); return np.sqrt(np.maximum(1 - u ** 2, 0)) * np.sqrt(np.maximum(1 - v ** 2, 0))   # 端を丸める
def sh_top(z, lift): return SHT(z) + lift * .55 * ss(-.060, .020, z)   # 甲の高さ
def shoe(b, s, fn, sole, W=None, T=None, sole_h=.019, k=1., lift=.030):  # 靴：先の丸い厚底のブーツ。足の長さは短め、つま先は丸くふくらみ、底は厚い。lift=かかとの高さ
    e = '_l' if s < 0 else '_r'; W = W or (lambda P: w_leg(b, np.minimum(P, [9, .07, 9]), e)); z0, z1 = SHZ; t = np.linspace(0, 1, 40); Z = z0 + (z1 - z0) * (t - .115 * np.sin(2 * np.pi * t)); q = np.linspace(-np.pi, np.pi, 45); rows = []; yb = lambda z: sole_h + lift * ss(-.062, .024, z); xo = lambda z: -s * .005 * ss(-.03, -.13, z)
    for z in Z: r = max(float(sh_r(z)), .02); w = float(SHW(z)) * k * r ** .92; b0 = float(yb(z)) - .002; h = b0 + (float(sh_top(z, lift)) - b0) * (r ** .62); c, sn = np.cos(q), np.sin(q); rows.append(np.stack([s * .080 + xo(z) + np.sign(sn) * np.abs(sn) ** np.where(c < 0, .5, .92) * w * (1 + .05 * np.exp(-((c - .25) / .3) ** 2)), np.where(c > 0, b0 + np.abs(c) ** .80 * (h - b0), b0 - np.abs(c) ** .5 * .004), np.full(45, z)], 1))
    def fn_(p):   # 甲の細部：底のすぐ上の縫い目、甲が曲がる所のしわ、かかとの当て革の線
        fn(p); hb = p.Y - (sole_h + lift * ss(-.062, .024, p.Z)); nz = ss(-.105, -.125, p.Z); ph = p.Z * (1 - nz) + np.abs(p.X - s * .08) * nz; p.dark(band(hb, .0028, .0040, .0005), .34); p.lite(band(hb, .0058, .0070, .0004) * (((ph / .0062) % 1) < .62), .30)
        c_ = p.Z - .040 + .30 * (hb - .012); p.dark(band(c_, -.0007, .0007, .0004) * (hb < .058), .34); p.lite(band(c_, -.0036, -.0026, .0003) * (((p.Y / .0060) % 1) < .62) * (hb < .056), .26)
        for z_, a_ in ((-.052, .5), (-.064, .34)): p.dark(ss(.0030, .0, np.abs(p.Z - z_ - .25 * np.abs(p.X - s * .08))) * ss(.034, .012, np.abs(p.X - s * .08)) * (hb > .020), a_ * .5)
    G = np.array(rows); surf(b, G, 'shoes', fn_, W, 760, True, np.array([s * .08, .045, -.03]), extra=dict(q=np.broadcast_to(q[None], G.shape[:2]).copy()), share=(s, 1)); rows = []
    m = 64; tt = np.linspace(-np.pi, np.pi, m + 1); zc, zr = (z0 + z1) / 2, (z1 - z0) / 2   # 厚い底：ふちは甲より少し張り出す
    def outl(o): z = zc - np.cos(tt) * zr; d = np.stack([np.sin(tt), -np.cos(tt)], 1); w = np.array([float(SHW(v)) * k * max(float(sh_r(v)), .0) ** .92 for v in z]) * (1 - .14 * np.exp(-((z - .002) / .024) ** 2)); return s * .080 + xo(z) + np.sign(d[:, 0]) * (w + o * np.abs(d[:, 0]) ** .5), z + d[:, 1] * o
    for y, o in ((.0, -.012), (.0, .0006), (.0016, .0032), (sole_h * .55, .0038), (sole_h - .0022, .0034), (sole_h, .0016), (sole_h + .0004, -.008)): x, z = outl(o); rows.append(np.stack([x, y + yb(z) - sole_h, z], 1))
    surf(b, np.array(rows)[::-1], 'shoes', sole, W, 520, True, np.array([s * .08, sole_h / 2 + lift * .4, -.04]), share=(s, 1))
# すそ広がりのスカートや上着のすそ。R=[(高さ, 半幅, 前, 後ろ)…]。pleat=(ひだの数, 深さ)
def skirt(b, y0, y1, T, fn, pleat=None, n=96, ny=12, px=520, sway=.7, open_=0., kind='cloth', hem=None, W=None, thick=.003, side=0, soft=0.):
    kk = lambda y: 1 - (1 - float(_wt(y))) * float(ss(.82, .96, y)); T = [(t[0], t[1] * kk(t[0]), t[2] * (.5 + .5 * kk(t[0])), t[3] * (.4 + .6 * kk(t[0])), *t[4:]) for t in T]   # 腰まわりは、細くした胴に合わせる
    def mk(o):
        G = tube(T, ny, n, y0=y1, y1=y0, off_=o); a = ang(G, .008); t = ((y0 - G[..., 1]) / (y0 - y1))[..., None]; c = np.array([0, 0, .008]); d = (G - c) * [1, 0, 1]
        if pleat: k = pleat[1] * np.clip(t * 1.6, .15, 1) * (np.abs(((a * pleat[0] / (2 * np.pi)) % 1) - .5) * 2 - .5)[..., None]; G = G + d * k
        elif soft: k = soft * 2.7 * np.clip(t, 0, 1) ** 1.15 * (np.abs(np.sin(a * 5.5 + .55 * np.sin(a * 3 + .5))) ** .8 * .9 + np.sin(a * 5 - .8) * .25 - .95)[..., None]; G = G + d * k   # やわらかい折り目：すそへ向けて深くなる
        else: k = 0 * a[..., None]
        if hem is not None: G[..., 1] += hem(a) * t[..., 0] ** 2
        if not open_ and getattr(b, 'tuck', None): G = G - norm(d) * (b.tuck[1] * ss(b.tuck[0] - .10, b.tuck[0] + .22, np.abs(a)) * ss(0, .35, t[..., 0]))[..., None]   # コートの下になる所は、内側へ寄せる（突き抜けを防ぐ）
        return G, a, k[..., 0]
    G, a, pl = mk(0); pl = pl / max(abs(pl).max(), 1e-6); inn = np.zeros(G.shape[:2]); vv = np.linspace(0, .5, len(G))[:, None] * np.ones(G.shape[1])   # 布は1枚。裏から見えた所は、ゲーム側が裏地の色で塗る（kind = coat）
    if open_:  # 前を開ける（ロングコート）
        sel = np.abs(a[0]) >= open_ - 1e-6; i0 = np.nonzero(sel)[0]; mid = len(a[0]) // 2; R_ = np.r_[np.arange(i0[i0 > mid][0], len(a[0])), np.arange(1, i0[i0 < mid][-1] + 1)]; R_ = np.arange(i0[i0 > mid][0], len(a[0])) if side > 0 else np.arange(0, i0[i0 < mid][-1] + 1) if side < 0 else R_; ex = (1 if side > 0 else -2) if side else None; X_ = None if ex is None else (G[:, [ex]], a[:, [ex]]); G, a, inn, pl, vv = G[:, R_], a[:, R_], inn[:, R_], pl[:, R_], vv[:, R_]
        if X_ is not None:   # 左右2枚の合わせ目：ごくわずかに重ねて、真後ろの継ぎ目の線を消す
            e_ = -1 if side > 0 else 0; cg, ca = G[:, [e_]] * .84 + X_[0] * .16, np.where(side > 0, -np.pi, np.pi) * .84 + X_[1] * .16; cat = (lambda A, c: np.concatenate([A, c], 1)) if side > 0 else (lambda A, c: np.concatenate([c, A], 1)); G, a, inn, pl, vv = cat(G, cg), cat(a, ca), cat(inn, inn[:, [e_]]), cat(pl, pl[:, [e_]]), cat(vv, vv[:, [e_]])
    def fn2(p): fn(p); o = 1 - p.inn; p.dark(ss(.10, -.95, p.pl) * o * .95, .30); p.lite(ss(.35, 1., p.pl) * o, .10)   # ひだの谷は暗く、山は明るく
    surf(b, G, 'coat' if kind == 'cloth' else kind, fn2 if pleat or soft else fn, W or (lambda P: w_skirt(b, P, y0, y1)), px, not open_, np.array([0, y0 + .1, .008]) if not open_ else None, extra=dict(a=a, inn=inn, pl=pl, v=vv), sway=lambda P: np.clip((y0 - P[:, 1]) / (y0 - y1), 0, 1) ** 1.3 * sway * .35, out_=None if not open_ else (side * .6, 0, 1)); return G

def bake_ao(P, N, F, K, res=.0036, nd=72, far=.20):   # くぼみの陰（重なった布の下、えりの中、髪の内側）：いろいろな向きから見て、近くの面にかくれる割合を頂点ごとに出す
    ok = ~np.isin(K[F[:, 0]], [KI['eyes'], KI['lash'], KI['mouth']]); T = P[F[ok]]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; n = np.clip(np.ceil(ar / (res * .8) ** 2), 1, 400).astype(int); i = np.repeat(np.arange(len(T)), n); R = np.random.default_rng(0); u, v = R.random((2, len(i))); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]; S_ = np.r_[T[i, 0] + (T[i, 1] - T[i, 0]) * u[:, None] + (T[i, 2] - T[i, 0]) * v[:, None], P]
    k = np.arange(nd) + .5; ph = np.arccos(1 - 2 * k / nd); th = np.pi * (1 + 5 ** .5) * k; D = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]; acc = np.zeros(len(P)); wt = np.zeros(len(P)) + 1e-6; Q0 = P + N * .0045
    for d in D:
        a = norm(np.cross(d, [.13, .9, .4])); c = np.cross(d, a); xy = np.floor(np.c_[S_ @ a, S_ @ c] / res).astype(int); mn = xy.min(0) - 2; xy -= mn; W_ = xy.max(0) + 4; key = xy[:, 0] * W_[1] + xy[:, 1]; z = S_ @ d; Z = np.full(W_[0] * W_[1], -9.); np.maximum.at(Z, key, z); q = np.floor(np.c_[Q0 @ a, Q0 @ c] / res).astype(int) - mn; q = np.clip(q, 0, W_ - 1); gap = Z[q[:, 0] * W_[1] + q[:, 1]] - Q0 @ d; oc = ss(.004, .010, gap) * (1 - ss(far * .4, far, gap)); w = np.clip((N * d).sum(1), 0, 1); up = .75 + .25 * d[1]; acc += w * up * (1 - oc); wt += w * up
    ao = acc / wt; E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); 
    for _ in range(2): s_ = np.bincount(np.r_[E[:, 0], E[:, 1]], np.r_[ao[E[:, 1]], ao[E[:, 0]]], len(P)); c_ = np.bincount(np.r_[E[:, 0], E[:, 1]], minlength=len(P)); ao = (ao + s_ / np.maximum(c_, 1) * (c_ > 0) + ao * (c_ == 0)) / 2
    return np.clip(ao, 0, 1)
def bang_shadow(b, res=.0009):   # 前髪が顔に落とす影：上前からの光で髪を影絵にして、顔の絵にはっきりした影として描き込む
    P = np.concatenate(b.g['P']); F = np.concatenate(b.g['F']); K = np.concatenate(b.g['K']); T = P[F[K[F[:, 0]] == KI['hair']]]; c = T.mean(1); T = T[(c[:, 2] < .03) & (c[:, 1] > CHIN - .02)]; d = norm(np.array([-.20, .52, -1.])); a = norm(np.cross(d, [0, 1., 0])); e = np.cross(d, a)
    ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; n = np.clip(np.ceil(ar / (res * .7) ** 2), 1, 4000).astype(int); i = np.repeat(np.arange(len(T)), n); R = np.random.default_rng(1); u, v = R.random((2, len(i))); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]; S_ = T[i, 0] + (T[i, 1] - T[i, 0]) * u[:, None] + (T[i, 2] - T[i, 0]) * v[:, None]
    X, Y, Z = (A.reshape(A.shape[0] // 2, 2, A.shape[1] // 2, 2).mean((1, 3)) for A in b.fp); Q = np.stack([X, Y, Z], -1); mn = np.array([-.13, -.0]); o = np.array([0, CHIN, 0]) ; uv = lambda V: np.stack([(V - o) @ a, (V - o) @ e], -1); s = np.floor((uv(S_) + .3) / res).astype(int); N_ = int(.7 / res); ok = ((s >= 0) & (s < N_)).all(1); Zb = np.full(N_ * N_, -9.); np.maximum.at(Zb, s[ok, 0] * N_ + s[ok, 1], (S_ @ d)[ok]); Zb = Zb.reshape(N_, N_); t = np.clip(np.floor((uv(Q) + .3) / res).astype(int), 0, N_ - 1); k = (Zb[t[..., 0], t[..., 1]] > Q @ d + .0035) * 1.
    k = np.asarray(Image.fromarray(np.uint8(k * 255)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.MinFilter(13)).filter(ImageFilter.GaussianBlur(3.2)), float) / 255; k = ss(.36, .64, k) * ss(.002, -.022, Z); x, y, w, h = b.fr; I = b.im[y:y + h, x:x + w, :3]; b.im[y:y + h, x:x + w, :3] = I * (1 - k[..., None] * (1 - np.array([.965, .800, .775])))
SC = dict(   # ゼヴ（10の試練）の胴と手足を高さごとに測って合わせた倍率：胸郭は細い筒、尻は後ろへ出しすぎない、ひざは前後に厚く、ふくらはぎはゆるやか、手首は細すぎない
    tx=tab([(.78, 1.), (.86, 1.01), (.93, 1.00), (.985, .965), (1.04, .950), (1.09, .935), (1.14, .905), (1.19, .895), (1.24, .915), (1.30, .96), (1.36, 1.)]), tf=tab([(.78, 1.), (.90, 1.), (1.0, .96), (1.06, .93), (1.11, .95), (1.16, 1.05), (1.20, 1.08), (1.25, 1.03), (1.30, 1.)]), tb=tab([(.74, 1.), (.79, .98), (.84, .965), (.89, .97), (.95, .94), (1.03, .88), (1.09, .88), (1.20, .95), (1.30, .97)]),
    lo=tab([(.05, 1.), (.10, .96), (.14, .95), (.22, .98), (.30, 1.06), (.365, 1.11), (.42, 1.06), (.470, .98), (.51, .96), (.60, 1.01), (.72, .99), (.82, .96), (.92, .98)]), li=tab([(.05, 1.), (.10, .95), (.14, .94), (.22, .99), (.31, 1.09), (.37, 1.07), (.43, 1.01), (.47, .99), (.52, .97), (.62, 1.0), (.74, .99), (.84, .97), (.92, 1.)]), lf=tab([(.05, 1.), (.14, .96), (.28, .97), (.40, 1.04), (.465, 1.18), (.52, 1.10), (.64, 1.10), (.76, 1.06), (.90, 1.)]), lb=tab([(.05, 1.), (.10, .98), (.15, .95), (.24, 1.0), (.345, 1.14), (.41, 1.10), (.470, 1.06), (.54, 1.06), (.66, 1.04), (.78, 1.0), (.90, .97)]),
    lx=tab([(.05, 0), (.16, .001), (.32, .001), (.46, -.0060), (.60, -.0040), (.76, 0), (.90, 0)]), lz=tab([(.05, 0), (.15, .003), (.34, .006), (.47, -.003), (.66, -.004), (.90, 0)]),
    ar=tab([(.10, 1.), (.16, .99), (.24, 1.0), (.31, 1.02), (.345, 1.04), (.39, 1.06), (.44, 1.06), (.50, 1.03), (.540, 1.02), (.575, 1.04)]))
def sculpt(P, N, wA, wL, off):   # 胴のくびれと腰、ももとひざとふくらはぎ、ひじと手首。服も一緒に動く。法線も同じだけ傾ける
    k0 = np.clip(1 - off, 0, 1)
    def f(Q):
        x, y, z = Q.T; kt = k0 * (1 - ss(.0, .6, wA)) * ss(.27, .18, np.hypot(x, z - .008)) * (y < 1.42); X = x * (1 + (SC['tx'](y) - 1) * kt); z0 = z - .008; Z = z0 * (1 + (np.where(z0 < 0, SC['tf'](y), SC['tb'](y)) - 1) * kt) + .008
        sg = np.where(x < 0, -1., 1.); kl = k0 * ss(.0, .7, wL) * ss(.93, .80, y); d = X - sg * .08; d = np.where(d * sg > 0, d * (1 + (SC['lo'](y) - 1) * kl), d * (1 + (SC['li'](y) - 1) * kl)); X = sg * .08 + d + sg * SC['lx'](y) * kl; e = Z - .012; Z = .012 + e * (1 + (np.where(e < 0, SC['lf'](y), SC['lb'](y)) - 1) * kl) + SC['lz'](y) * kl
        ka = k0 * ss(.3, .9, wA); r = 1 + (SC['ar'](np.abs(x)) - 1) * ka; return np.stack([X, AY + (y - AY) * r, AZ + (Z - AZ) * r], 1)
    R = f(P); u = norm(np.cross(N, np.where(np.abs(N[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]))); v = np.cross(N, u); h = 5e-4; M = norm(np.cross(f(P + u * h) - f(P - u * h), f(P + v * h) - f(P - v * h))); return R, M * np.sign((M * N).sum(1, keepdims=True) + 1e-12)
HDK = .28   # 頭の大きさの足し分。ゼヴの立ち絵と同じ 5.6〜5.7 頭身（前は .11 で、6.3 頭身だった）
VOL = dict(hayate=.035, hayate2=.072, mihari=.005, mihari2=.050, iwato=.015, iwato2=.010)
def vol(Q, k):   # 髪のふくらみ：耳の高さで横と後ろへ広げる（頭に張りついた髪は、ヘルメットに見え、顔も大きく見える）
    x, y, z = Q.T; g = k * ss(CHIN - .13, CHIN + .045, y) * ss(CHIN + .240, CHIN + .125, y); return np.stack([x * (1 + g * ss(.055, .095, np.abs(x))), y, z + (z - .004) * g * .7 * (z > .004) * ss(.0, .04, z)], 1)
def export(b, cls):
    if hasattr(b, 'fp'): bang_shadow(b)
    g = {k: np.concatenate(v) for k, v in b.g.items()}; P, N, F = g['P'], g['N'], g['F']; nv = len(P); kv_ = VOL.get(cls, .02); hv_ = (g['W'][:, ui['Head']] > .9 * g['W'].sum(1)) & ~np.isin(g['K'], [KI[q] for q in ('face', 'eyes', 'lash', 'mouth', 'light')]); P = P.copy(); P[hv_] = vol(P[hv_], kv_); g['P'] = P; fc = np.isin(g['K'][F[:, 0]], [KI['coat'], KI['cloth']]); fn_ = np.einsum('ij,ij->i', np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), N[F].sum(1)); F = F.copy(); q_ = fc & (fn_ < 0); F[q_] = F[q_][:, ::-1]; g['F'] = F; kh = g['W'][:, ui['Head']] / np.maximum(g['W'].sum(1), 1e-9) * HDK; pv = np.array([0, CHIN + .004, .018]); P = P + (P - pv) * kh[:, None]; g['B'] = g['B'] * (1 + kh[:, None]); g['J'] = g['J'] * (1 + kh[:, None]); assert nv < 135000 and not np.isnan(P).any() and not np.isnan(N).any(), (nv, np.isnan(P).sum())
    HJ = []   # 長い髪の骨：道筋（b.hch。1本に4点）の近くにある髪の頂点を、道筋の骨へ付ける
    if getattr(b, 'hch', None):
        H4 = [vol(np.array(c, float), kv_) for c in b.hch]; H4 = [c + (c - pv) * HDK for c in H4]; HJ = H4; W = g['W'] = g['W'].copy(); K = g['K']; ok = np.nonzero(((W[:, ui['Head']] > .9) | (K == KI['hair'])) & np.isin(K, [KI['hair'], KI['cloth'], KI['metal'], KI['coat']]) & (P[:, 1] < max(c[0, 1] for c in H4) + .02))[0]; Q = P[ok]; T_, D_ = [], []
        for c in H4:
            yk = c[:, 1] + np.arange(4) * -1e-4; tt = PchipInterpolator(yk[::-1], np.arange(4.)[::-1])(np.clip(Q[:, 1], yk[-1], yk[0])); tt = np.where(Q[:, 1] > yk[0], -(Q[:, 1] - yk[0]) / (yk[0] - yk[1]), tt)   # 高さで決める：角で値が飛ばず、なめらかに曲がる
            ce = np.stack([PchipInterpolator(np.arange(4.), c[:, q])(np.clip(tt, 0, 3)) for q in range(3)], 1); T_.append(np.clip(tt, -1, 2.999)); D_.append(np.linalg.norm(Q - ce, axis=1))
        T_, D_ = np.array(T_), np.array(D_); G_ = np.exp(-(D_ / .050) ** 2) + 1e-9; G_ /= G_.sum(0); lim = np.where(K[ok] == KI['hair'], getattr(b, 'hlim', .22), .075); near = ss(1., .75, D_.min(0) / lim); cl = np.zeros((len(ok), NB)); tot = np.zeros(len(ok)); r = np.arange(len(ok))
        for k in range(len(H4)):
            t = T_[k]; w = G_[k] * ss(-.05, .75, t) * near; tot += w; e = np.clip(t - .5, 0, 2); i = np.minimum(np.floor(e).astype(int), 1); f = ss(0, 1, e - i)
            for jj, wj in ((i, 1 - f), (i + 1, f)): np.add.at(cl, (r, ui[f'hr{k}_0'] + jj), w * wj)
        W[ok] = W[ok] * (1 - tot)[:, None] + cl
        if cls == 'iwato': q = np.isin(K, [KI['halo'], KI['float']]); W[q] = 0; W[q, ui['hr1_1']] = 1   # 背中の輪は、後ろ髪と一緒に動く
        g['S'] = g['S'].copy(); g['S'][ok] *= 1 - .70 * tot   # 骨で動く分、頂点のゆれは小さくする
    # 全体のバランス：参考のキャラ（10の試練）をはかった比率に合わせて、場所ごとに伸び縮みさせる。関節も同じ式で動かす
    KA = g['K']; W0_ = g['W'] / np.maximum(g['W'].sum(1, keepdims=True), 1e-9); AR_ = np.array([n.split('_')[0] in ('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb') for n in UE]); LG_ = np.array([n.split('_')[0] in ('thigh', 'calf', 'foot') for n in UE]); HD_ = W0_[:, ui['Head']] + W0_[:, NB0 + CLN * 3:NB0 + (CLN + HCN) * 3].sum(1)
    P, g['N'] = sculpt(P, g['N'], W0_[:, AR_].sum(1), W0_[:, LG_].sum(1), np.clip(HD_ * 1.6, 0, 1) + np.isin(KA, [KI['halo'], KI['float'], KI['hair']]))
    # 肩の付け根：袖の面の向きを、胴の丸みへなじませる（ずれていると、つなぎ目の後ろが光を拾って灰色の帯になる）
    q_ = np.isin(KA, [KI['cloth']]) & (W0_[:, AR_].sum(1) + W0_[:, [ui['clavicle_l'], ui['clavicle_r']]].sum(1) > .03); ax_ = np.abs(P[:, 0]); k_ = (ss(.135, .092, ax_) * ss(1.20, 1.25, P[:, 1]) * .85 * q_)[:, None]; N_ = np.array(g['N']); ny_ = np.clip(N_[:, 1:2], -.35, 1); r_ = norm(np.c_[P[:, 0] / .0150, P[:, 1] * 0, (P[:, 2] - .008) / .0060]); g['N'] = norm(N_ * (1 - k_) + np.c_[r_[:, 0:1] * np.sqrt(1 - ny_ ** 2), ny_, r_[:, 2:3] * np.sqrt(1 - ny_ ** 2)] * k_)
    HS = .84; xm = tab([(0, 0), (.045, .047), (.120, .105), (.338, .313), (.546, .501), (.746, .501 + .2 * HS), (.946, .501 + .4 * HS)]); ym = tab([(0, 0), (.083, .083), (.130, .136), (.300, .336), (.478, .540), (.680, .696), (.885, .855), (1.04, 1.040), (1.20, 1.176), (1.342, 1.294), (1.424, 1.366), (1.6, 1.542), (2.2, 2.142)])   # 比率は、持ち主のゼヴ（10の試練）をはかって合わせた：あごの高さを1として、ひざ .395、もものつけ根 .625、くびれ .78、肩 .947、上腕 .152、前腕 .138
    AB = np.array([n.split('_')[0] in ('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb') for n in UE]); FB = np.array([n.split('_')[0] in ('foot', 'ball') for n in UE])
    def bal(Q, wA, wF):
        x, y, z = Q.T; ax = np.abs(x); sg = np.sign(x); wa = ss(.15, .75, wA); x0 = ax - .002 * ss(.045, .118, ax) * ss(1.08, 1.22, y) * (1 - ss(1.385, 1.415, y)); hd = ss(.525, .562, ax) * wa; X = x0 * (1 - wa) + xm(np.minimum(ax, .94)) * wa; Y = AY + (y - AY) * (1 - (1 - HS) * hd); Z = AZ + (z - AZ) * (1 - (1 - HS) * hd)
        Z = Z + (.03 + (Z - .03) * .93 - Z) * wF; X = X + (.08 + (X - .08) * .95 - X) * wF; return np.c_[sg * X, np.where(Y > 0, ym(np.maximum(Y, 0)), Y), Z]
    Wn = g['W'] / np.maximum(g['W'].sum(1, keepdims=True), 1e-9); wA, wF = Wn[:, AB].sum(1), Wn[:, FB].sum(1); J = bal(b.J, AB * 1., FB * 1.); J[0] = 0
    P = bal(P, wA, wF); N = g['N']; lo, hi = P.min(0), P.max(0); W = g['W'] / np.maximum(g['W'].sum(1, keepdims=True), 1e-9); si = np.argsort(-W, 1)[:, :4]; sw = np.take_along_axis(W, si, 1); sw = np.round(sw / sw.sum(1, keepdims=True) * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); si[sw == 0] = 0
    mo = np.c_[g['B'], g['J']]; ms = float(abs(mo).max()) or 1; mq = np.round(mo / ms * 127).astype('i1'); fv = np.nonzero(abs(mq).max(1))[0]
    ey = []   # 瞳：顔の面より少し奥にある平らな円盤として描くための数（中心、外への向き、絵の1mあたりの長さ、絵の中の中心）
    for sg in (1, -1):
        q = (KA == KI['eyes']) & (P[:, 0] * sg > 0); Q, Uq = P[q], g['U'][q]; A_ = np.c_[Q[:, :2], np.ones(len(Q))]; mu, mv_ = np.linalg.lstsq(A_, Uq[:, 0], rcond=None)[0], np.linalg.lstsq(A_, Uq[:, 1], rcond=None)[0]; X0, X1, Y0, Y1, w_, h_ = b.eu; u0, v1 = Uq[:, 0].min(), Uq[:, 1].max(); fx = (b.ic[0] - X0) / (X1 - X0); fx = fx if sg > 0 else 1 - fx
        uc = u0 + fx * (w_ - 8) / AT; vc = v1 - (Y1 - b.ic[1]) / (Y1 - Y0) * (h_ - 8) / AT; c_ = np.linalg.solve([mu[:2], mv_[:2]], [uc - mu[2], vc - mv_[2]]); near = np.abs(Q[:, :2] - c_).max(1) < .013; zf = np.linalg.lstsq(np.c_[Q[near][:, :2] - c_, np.ones(near.sum())], Q[near][:, 2], rcond=None)[0]; ey.append([c_[0], c_[1], zf[2], zf[0] * sg, mu[0], mv_[1], uc, vc])
    print(cls, '瞳', np.round(ey, 4).tolist()); HK_ = (KA == KI['glove']) & (Wn[:, [i for i, n in enumerate(UE) if n.split('_')[0] in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')]].sum(1) > .5); AO_ = np.maximum(bake_ao(P, N, F, g['K']), .66 * ss(.25, .6, Wn[:, NB0 + CLN * 3:NB0 + (CLN + HCN) * 3].sum(1))); AO_[HK_] = np.maximum(AO_[HK_], .90); ax_ = np.abs(P[:, 0]); AO_ = AO_ * (1 - .42 * ss(.068, .088, ax_) * ss(.172, .126, ax_) * ss(1.290, 1.262, P[:, 1]) * ss(1.185, 1.235, P[:, 1]) * (Wn[:, AB].sum(1) + Wn[:, [ui['clavicle_l'], ui['clavicle_r']]].sum(1) > .04));   # わきのくぼみは、腕を動かしても暗いまま
    cp_ = Wn[:, NB0 + (CLN + HCN) * 3:].sum(1) > .3; AO_[cp_] = np.maximum(AO_[cp_], .84)   # ケープの表：はじめの姿勢では腕がケープに触れていて、そのまま焼くと肩に黒い丸が残る
    out['chars'][cls] = dict(ey=[round(float(v), 5) for v in (abs(ey[0][0]), ey[0][1], ey[0][2], ey[0][3], ey[0][4], ey[0][5], ey[0][6], ey[0][7], ey[1][6], ey[1][7])], nv=nv, ni=int(F.size), ca=[round(float(v), 4) for v in bal(b.caj.reshape(-1, 3), np.zeros(CAN * 4), np.zeros(CAN * 4)).ravel()] if getattr(b, 'caj', None) is not None else [], hj=[round(float(v), 4) for v in bal(np.concatenate(HJ), np.zeros(4 * len(HJ)), np.zeros(4 * len(HJ))).ravel()] if len(HJ) else [], ln=PALS[cls]['l'], cj=[round(float(v), 4) for v in bal(cl_joints().reshape(-1, 3), np.zeros(CLN * 4), np.zeros(CLN * 4)).ravel()], hc=[round(float(v), 4) for v in bal(np.array([b.hc]), np.zeros(1), np.zeros(1))[0]], lo=lo.tolist(), hi=hi.tolist(), k=round(float(J[ui['thigh_l']][1] / UJ[ui['thigh_l']][1]), 4), pos=put(np.round((P - lo) / (hi - lo) * 65535 - 32768).astype('<i2')), nor=put(np.round(N * 32767).astype('<i2')), uv=put(np.round(np.clip(g['U'], 0, 1) * 65535).astype('<u2')), skin=put(si.astype('u1')), wgt=put(sw.astype('u1')), kind=put(g['K'].astype('u1')), ao=put(np.round(AO_ * 255).astype('u1')), line=put(np.round(np.clip(g['L'], 0, 1) * 127).astype('u1')), sway=put(np.round(np.clip(g['S'], 0, 1) * 255).astype('u1')), nm=len(fv), ms=ms, mi=put(fv.astype('<u4')), mo=put(mq[fv]), idx=put(F.astype('<u4').ravel()), joints=put(J.astype('<f4').ravel()))
    al = b.im[..., 3]; im = b.im.copy(); Image.fromarray(np.uint8(np.clip(im, 0, 1) * 255), 'RGBA').save(ROOT / f'assets/tex/{cls}_d.webp', quality=90, method=6, exact=True); hm = b.hm.reshape(AT // 2, 2, AT // 2, 2).mean((1, 3)); mm = np.asarray(Image.fromarray(np.uint8(np.clip(np.dstack([b.mk, b.mk[..., :1] * 0]), 0, 1) * 255)).resize((AT // 2, AT // 2), Image.LANCZOS)); Image.fromarray(np.dstack([mm, np.uint8(np.round(hm * 255))]), 'RGBA').save(ROOT / f'assets/tex/{cls}_m.webp', quality=84, method=6, exact=True, alpha_quality=100); print(cls, '頂点', nv, '三角', len(F), '高さ %.3f' % (hi[1] - lo[1]), '絵の高さ', b.sky.max(), b.info)

# ---------- 服飾の部品（リボン、フリル、縁取り、ベルト、ブーツ、ケープ） ----------
W1 = lambda b, c: w_torso(b, np.array([c]))[0]
def spl(P, n):  # なめらかな線
    P = np.array(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = np.linspace(0, t[-1], n); return np.stack([PchipInterpolator(t, P[:, k])(q) for k in range(3)], 1)
def trim(b, pts, r, W, col, team=0, n=None, sway=0, k=6): rod(b, spl(pts, n) if n else pts, r * .74, 'cloth', W, k, col, team, sway=sway)   # 縁取りのひも
def ribbon(b, pts, w, nrm, col, W, team=0, n=12, th=.0022, end=None, sway=0, edge=None, wave=0., px=520):  # 厚みのある帯。nrm=面の向き、end='v' で先を切り込む
    C = spl(pts, n); T = norm(np.gradient(C, axis=0)); Nn = np.broadcast_to(np.array(nrm, float), C.shape); S_ = norm(np.cross(T, Nn)); Nn = norm(np.cross(S_, T)); ww = tab(w)(np.linspace(0, 1, n))[:, None]; t = np.linspace(0, 1, n)[:, None]
    if wave: C = C + Nn * np.sin(t * 9) * wave * t
    sec = [(-1, 1), (-.5, 1.15), (0, 1.2), (.5, 1.15), (1, 1), (1, -1), (0, -1), (-1, -1), (-1, 1)]; G = np.stack([C + S_ * a * ww + Nn * q * th * .5 for a, q in sec], 1)
    if end == 'v': G[-1] = G[-1] - T[-1] * (1 - np.abs(np.array([s[0] for s in sec])))[:, None] * ww[-1] * .9
    cen = np.repeat(C[:, None], len(sec), 1); N, F = grid_mesh(G, True)
    if ((G - cen) * N).sum() < 0: N, F = -N, F[:, ::-1]
    U = np.broadcast_to(np.array([abs(s[0]) for s in sec]), G.shape[:2]).copy(); fn = lambda p: (p.fill(col, team), p.put(ss(.25, 1., p.v) * .55, '#2257cf', 1) if team else p.dark(ss(.4, 1., p.v) * .35, .2), p.dark(band(p.e, -1, .06, .05) * .8, .16), p.lite(band(p.e, .25, .6, .1), .12), p.put(above(p.e, .80, .04), edge[0], edge[1]) if edge else None, p.dark(band(p.e, -1, .10, .05), .10))
    UV = grid_paint(b, G, px, fn, dict(e=U), wmin=12); P = G.reshape(-1, 3); b.add(P, N.reshape(-1, 3), UV.reshape(-1, 2), W(P) if callable(W) else W, F, 'cloth', np.repeat(np.linspace(0, 1, n) ** 1.3 * sway, len(sec)) if sway else 0)
def puff(b, a0, d, u, L, h, th, col, W, team=0, edge=None, n=22, m=40, sway=0):  # ふくらんだ輪（リボンの片羽）。d=伸びる向き、u=広がる向き。結び目から放射状にひだが走る
    d, u = norm(np.array(d, float)), np.array(u, float); u = norm(u - d * (u @ d)); o = np.cross(d, u); t = np.linspace(0, 1, n); H = h * tab([(0, .17), (.18, .46), (.45, .86), (.70, 1.02), (.88, .98), (1, .80)])(t); K = th * 1.15 * np.sin(np.clip(t * 1.06, 0, 1) * np.pi) ** .6 + .0016; a = np.linspace(0, 2 * np.pi, m + 1); ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]; rows = []
    for tt, hh, kk in zip(t, H, K): pl = (.5 + .5 * np.cos(ca * 7.2 + .6)) * 1.5 * np.sign(sa) * np.abs(sa) ** .5 * th * .20 * np.clip(1 - tt, 0, 1) ** .7; rows.append(np.array(a0) + d * L * (tt - .07 * ss(.55, 1, tt) * ca ** 2 + .035 * ss(.7, 1, tt) * np.cos(ca * 4.5)) + u * ca * hh + o * (np.sign(sa) * np.abs(sa) ** .8 * kk + pl) - u * .10 * L * tt ** 2)
    g_ = rows[-1]; c_ = np.array(a0) @ o; rows += [g_ - o * ((g_ @ o - c_) * .5)[:, None] + d * L * .012, g_ - o * (g_ @ o - c_)[:, None] + d * L * .016]; G = np.array(rows); e = np.r_[t, 1, 1][:, None] * np.ones(m + 1); f = np.cos(a)[None] * np.ones((n + 2, 1)); q = 0 * e   # 端は、布を折り返した丸いふち
    def fn(p):
        p.fill(col, team); p.put(ss(.75, .0, p.e) * .45, '#2257cf', 1) if team else p.dark(ss(.5, .0, p.e) * .5, .2); D, H_, _ = wedge(p.e, p.f * .5, [(.03, .02, .74, .10, .085), (.03, -.05, .66, -.17, -.085), (.03, .12, .52, .31, .065), (.03, -.13, .48, -.35, -.065), (.97, -.10, .60, -.06, .045)]); p.dark(D, .42); p.lite(H_, .16); p.lite(ss(.45, .78, p.e) * ss(1., .80, p.e) * band(p.f, -.2, .7, .3), .10)
        if edge: p.put(above(p.e, .945, .012) * (p.q < .1), edge[0], edge[1]); p.put(band(p.e, .895, .915, .008), edge[0], edge[1])
        p.dark(above(p.q, .05, .03), .5)
    surf(b, G, 'cloth', fn, W, 620, True, G.mean((0, 1)), extra=dict(e=e, f=f, q=q), sway=sway)
def bow(b, c, n_, up, s, col, W, team=0, tails=1.6, edge=None, knot=None, tilt=.18, sway=.5, droop=.0, tw=1.):  # 蝶結び。n_=手前の向き、s=片羽の長さ
    n_, up = norm(np.array(n_, float)), np.array(up, float); up = norm(up - n_ * (up @ n_)); r = np.cross(up, n_); c = np.array(c, float)
    if tails:
        for k in (-1, 1): d = -up * tails * s; ribbon(b, [c, c + r * k * s * .22 + d * .35 + n_ * s * .10, c + r * k * s * .42 + d * .72 + n_ * s * .04, c + r * k * s * .55 * tw + d + n_ * s * .02], [(0, s * .10), (.4, s * .20), (1, s * .26)], n_, col, W, team, 10, end='v', sway=sway, edge=edge)
    for k in (-1, 1): puff(b, c + n_ * s * .06, r * k + up * (tilt - droop) + n_ * .12, up, s, s * .50, s * .17, col, W, team, edge)
    kc = c + n_ * s * .13; rod(b, [kc + up * s * q for q in (-.17, -.13, -.05, .05, .13, .17)], [s * q for q in (.055, .105, .120, .120, .105, .055)], 'cloth', W, 16, col, team)   # 結び目：角のない、巻いた布
    if knot: [rod(b, [kc + up * s * q + r * k * s * w_ + n_ * s * o_ for q, w_, o_ in ((-.15, .085, .015), (-.09, .100, .060), (0, .106, .072), (.09, .100, .060), (.15, .085, .015))], s * .0125, 'cloth', W, 6, knot) for k in (-1, 1)]   # 結び目の両わきの細い金
def buckle(b, c, o, up, w, h, col, W, r=.0022): o, up = norm(np.array(o, float)), np.array(up, float); x = np.cross(up, o); q = [c + x * a * w + up * e * h for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]; [rod(b, [a, e], r, 'cloth', W, 6, col) for a, e in zip(q, q[1:])]; rod(b, [c - x * w, c + x * w * .8 + o * .002], r * .8, 'cloth', W, 6, col)
def on_torso(y, a, off_=.012, T=TORSO):  # 胴の面の上の点と外向き。a=前から右回り（ラジアン）
    G = tube(T, 2, 96, off_=off_, y0=y, y1=y + 1e-4)[0]; A = np.arctan2(G[:, 0], -(G[:, 2] - .008)); o = np.argsort(A); p = np.array([np.interp(a, A[o], G[o, k]) for k in range(3)]); q = np.array([np.interp(a + .06, A[o], G[o, k]) for k in range(3)]) - np.array([np.interp(a - .06, A[o], G[o, k]) for k in range(3)]); n_ = norm(np.cross([0, 1, 0], q)); n_ = n_ if n_ @ (p - [0, y, .008]) > 0 else -n_; return p, n_
def button(b, y, a, r, col, off_=.012, T=TORSO): p, n_ = on_torso(y, a, off_, T); W = W1(b, p); rod(b, [p - n_ * .001, p + n_ * r * .5, p + n_ * r * .62], [r, r * .92, r * .55], 'cloth', W, 10, col)
def belt(b, y, h, off_, col, gold, W=None, holes=True, T=TORSO, slant=0.):
    G = tube(T, 4, 56, y0=y - h, y1=y + h, off_=off_); d = np.array([-.003, 0, 0, -.003]); a = ang(G); n_ = norm((G - [0, 0, .008]) * [1, 0, 1]); G = G + n_ * d[:, None, None]; G[..., 1] += slant * np.sin(a) ; WW = W or (lambda P: w_torso(b, P)); surf(b, G, 'cloth', lambda p: (p.fill(col), p.put(np.maximum(band(p.v, .08, .13, .02), band(p.v, .87, .92, .02)), mix(col, '#ffffff', .25)), p.put((np.hypot((np.abs(p.a) % .22 - .11) * .1, p.Y - y) < .0022) * (np.abs(p.a) < 1.), gold) if holes else None), WW, 620, True, np.array([0, y, .008]), extra=dict(a=a)); q, o = on_torso(y, 0, off_ + .003, T); buckle(b, q, o, [0, 1, 0], h * 1.15, h * 1.05, gold, W1(b, q) if W is None else W(q[None])[0])
def cape(b, y0, y1, a0, a1, off0, off1, fn, n=44, ny=14, sway=.8, flare=None, hem=None, wavy=(9, .10), T=TORSO, W=None, two=.0035, top=None, arm=.0, sim=None):  # 肩から下がる布。角度 a0〜a1（前=0）
    a = np.linspace(a0, a1, n); rows = []; F0 = top or [on_torso(min(y0, 1.372), x if abs(x) <= np.pi else x - 2 * np.pi * np.sign(x), off0)[0] for x in a]; F0 = np.array(F0); F0[:, 1] = y0 + (F0[:, 1] - min(y0, 1.372)); d = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1); sh = .30 + .70 * np.exp(-((np.abs(np.sin(a)) - 1) / .62) ** 2) if arm > .05 else np.exp(-((np.abs(np.sin(a)) - 1) / .45) ** 2)
    for t in np.linspace(0, 1, ny) ** 1.12: r = off1 * (t ** (flare or 1.)) + arm * sh * np.sin(np.clip(t * 1.62, 0, 1) * np.pi / 2) ** .96; cw_ = np.cos(a * wavy[0] + .6 * np.sin(a * 2.3 + .4)); w = cw_ * wavy[1] * 1.75 * off1 * t ** 1.15; ce_ = np.exp(-(np.minimum(a - a0, a1 - a) / .13) ** 2) * .018 * min(1., (y0 - y1) / .20) * ss(.55, 1., t); rows.append(F0 + d * (r + w)[:, None] - np.array([0, 1, 0]) * ((y0 - y1) * t + (hem(a) if hem else 0) * t ** 2 - ce_ + .0055 * cw_ * t ** 3 - (.013 + .22 * arm) * sh * np.sin(np.clip(t * 1.25, 0, 1) * np.pi))[..., None])
    G = np.array(rows); inn = np.zeros(G.shape[:2]); tt = np.linspace(0, 1, ny)[:, None] * np.ones(n); A = np.broadcast_to(a, G.shape[:2]).copy()
    if sim == 1: ca_set(b, G, a, [1.338, 1.338 - (1.338 - y1) * .34, 1.338 - (1.338 - y1) * .68, y1 - .004])
    if sim: W = lambda P: w_ca(b, P, w_torso(b, P)); sway = sway * .3
    e = np.minimum(np.arange(n), np.arange(n)[::-1])[None] / n * abs(a1 - a0) * np.ones((len(G), 1))
    surf(b, G, 'coat', fn, W or (lambda P: w_hang(b, P, w_torso(b, np.maximum(P, [-9, 1.16, -9]) * [.80 if arm > .05 else .62, 1, 1]))), 560, extra=dict(a=A, t=tt, inn=inn, e=e), sway=lambda P: np.clip((y0 - .05 - P[:, 1]) / (y0 - y1), 0, 1) ** 1.2 * sway, ctr=np.array([0, G[..., 1].mean() - .10, .02]) if a1 - a0 > 4.6 else None, out_=(0, 0, 1) if a0 > 0 else (0, 0, -1)); return G
def standc(b, fn, y0=1.350, y1=1.412, w0=(.062, .050, .064), w1=(.050, .046, .050), gap=.35, z=(.018, .016), thick=.0035, n=41, tilt=.010):  # 立ちえり
    a = np.linspace(gap, 2 * np.pi - gap, n); R = []
    for t in np.linspace(0, 1, 7): w = [p * (1 - t) + q * t for p, q in zip(w0, w1)]; c = np.cos(a); R.append(np.stack([np.sin(a) * w[0], y0 + (y1 - y0) * t + tilt * -c * -1 * t + 0 * a, z[0] * (1 - t) + z[1] * t - c * np.where(c > 0, w[1], w[2])], 1))
    O = np.array(R)[::-1]; cc = np.array([0, 0, .016]); d = norm((O - cc) * [1, 0, 1]); I = O - d * thick; G = np.concatenate([I[::-1], O]); inn = np.zeros(G.shape[:2]); inn[:7] = 1; v = np.r_[np.linspace(0, 1, 7), np.linspace(1, 0, 7)][:, None] * np.ones(n); e = np.minimum(np.arange(n), np.arange(n)[::-1])[None] / n * np.ones((14, 1)); surf(b, G, 'cloth', fn, lambda P: w_torso(b, P), 700, extra=dict(inn=inn, h=v, e=e), out_=None, ctr=np.array([0, 1.38, .016]))
def lapel(b, pts, col, team=0, edge=None, th=.004, lift=.0035, n=8):  # えりの羽根や前立ての板：胴の面の角度と高さで輪郭を書く。pts=[(角度, 高さ)…] を内側と外側の2本
    A_, B_ = (np.array(p, float) for p in pts); q = np.linspace(0, 1, n); ia = np.linspace(0, 1, len(A_)); s = np.linspace(0, 1, 9); G = np.array([[on_torso(np.interp(t, ia, A_[:, 1]) * (1 - u) + np.interp(t, ia, B_[:, 1]) * u, np.interp(t, ia, A_[:, 0]) * (1 - u) + np.interp(t, ia, B_[:, 0]) * u, lift + th * (np.sin(np.clip(u, .0, 1) * np.pi) ** .3) + .010)[0] for u in s] for t in q]); u = np.broadcast_to(s, G.shape[:2]).copy(); v = np.broadcast_to(q[:, None], G.shape[:2]).copy(); surf(b, G, 'cloth', lambda p: (p.fill(col, team), p.put(np.maximum(above(p.uu, .84, .03), np.maximum(above(p.vv, .93, .02), below(p.vv, .0))), edge[0], edge[1]) if edge else None), lambda P: w_torso(b, P), 700, extra=dict(uu=u, vv=v), ctr=np.array([0, G[..., 1].mean(), .01]))
def boot(b, s, top, fn, sole, k=1., sole_h=.016, heel=.034, laces=None, cuff=None, grow=.0055, T=None, strap='#2b3052'):  # 編み上げブーツ：甲、筒、厚い底、かかと
    e = '_l' if s < 0 else '_r'; x0 = s * .080; T_ = T or [(z, w * k, h) for z, w, h in SHOE]; Wf = lambda P: w_leg(b, np.minimum(P, [9, .07, 9]), e)
    lift = float(np.clip(heel * .85, .020, .034)); sole_h = .019; shoe(b, s, fn, sole, sole_h=sole_h, lift=lift)
    z0 = .0365; H_ = lift + .004; qh = np.linspace(-np.pi, np.pi, 33); G = np.array([np.stack([x0 + np.sign(np.sin(qh)) * np.abs(np.sin(qh)) ** .55 * w, np.full(33, y), z0 + (1 - y / H_) * -.001 - np.sign(np.cos(qh)) * np.abs(np.cos(qh)) ** .55 * w * .92], 1) for y, w in ((H_, .0325), (H_ * .6, .0312), (H_ * .25, .0305), (.0052, .0306), (.0045, .0318), (.0008, .0318), (.0, .0305), (.0, .001))]); surf(b, G, 'shoes', sole, Wf, 420, True, np.array([x0, .012, z0]), share=(s, 1))   # 太いかかと
    if top: G = tube([(y, a + grow, f + grow, bk + grow, z) for y, a, f, bk, z in LEG if y <= top + .1], 16, 30, y0=.075, y1=top, cx=x0); c = np.stack([np.full(16, x0), G[:, 0, 1], np.full(16, .022)], 1)[:, None]; k_ = (ss(.15, .08, G[:, :1, 1]) * .06)[..., None]; G = c + (G - c) * np.concatenate([1 + k_, np.ones_like(k_), 1 + k_], 2); lid = c[:1] + (G[:1] - c[:1]) * [.90, 1, .90]; G = np.concatenate([lid - [0, .02, 0], lid, G]); surf(b, G, 'shoes', fn, lambda P: w_leg(b, P, e), 600, True, np.array([x0, .15, .02]), extra=dict(), share=(s, 1))
    if strap:   # 足首の革帯：筒と甲のつなぎ目をかくす。外側に小さな留め具
        f = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; q = np.linspace(0, 1, 7); rows = []
        for h_, o_ in ((-.0085, .0), (-.0080, .0045), (-.0062, .0052), (.0062, .0052), (.0080, .0045), (.0085, .0)):
            R_ = ring(f[0](.104) + grow + .0020 + o_, f[1](.104) + grow + .0035 + o_, f[2](.104) + grow + .0020 + o_, f[3](.104), .100, n=44, cx=x0); R_[:, 1] += h_ + .30 * np.clip(.022 - R_[:, 2], -.05, .06); rows.append(R_)
        G = np.array(rows); wv = np.broadcast_to(np.array([0, .04, .16, .84, .96, 1.])[:, None], G.shape[:2]).copy(); surf(b, G, 'shoes', lambda p: (p.fill(strap), p.put(np.maximum(band(p.wv, -1, .20, .03), band(p.wv, .80, 2, .03)), '#f4cf8a')), lambda P: w_leg(b, P, e), 520, True, np.array([x0, .1, .02]), extra=dict(wv=wv), share=(s, 1))
        c = G[2:4].mean(0); i_ = int(np.argmax(s * c[:, 0])); o = np.array([s, 0., 0.]); buckle(b, c[i_] + o * .0012, o, [0, 1, 0], .0085, .0100, '#f4cf8a', w_leg(b, c[i_][None], e)[0], r=.0016)
    if laces:  # 前の編み上げ
        y0, y1, col = laces; n = int((y1 - y0) / .022); f = PchipInterpolator([t[0] for t in LEG], [t[2] + grow for t in LEG]); cz = PchipInterpolator([t[0] for t in LEG], [t[4] for t in LEG]); P = lambda y, o: np.array([x0 + o * .013, y, cz(y) - f(y) * (1 + .06 * ss(.15, .08, y)) - .0015])
        for i in range(n): a, c = y0 + i * .022, y0 + (i + 1) * .022; [rod(b, [P(a, o), P((a + c) / 2, 0) - [0, 0, .002], P(c, -o)], .0016, 'cloth', w_leg(b, P(a, 0)[None], e)[0], 5, col) for o in (-1, 1)]
        q = P(y1 + .004, 0); bow(b, q - [0, 0, .003], (0, 0, -1), (0, 1, 0), .022, col, w_leg(b, q[None], e)[0], tails=1.3, sway=.3)
    if cuff: y, h, r, col, tm = cuff; f = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; q = np.linspace(-np.pi, np.pi, 31); v = np.linspace(0, 2 * np.pi, 11); G = np.array([ring(f[0](y) + grow + r * (1 + np.cos(t)) - .002, f[1](y) + grow + r * (1 + np.cos(t)) - .002, f[2](y) + grow + r * (1 + np.cos(t)) - .002, f[3](y), y + h * np.sin(t), n=30, cx=x0) for t in v]); surf(b, G, 'cloth', lambda p: p.fill(col, tm), w_leg(b, np.array([[x0, y, .02]]), e)[0], 300, True, np.array([x0, y, .02]), nrm=lambda G, N: N, share=(s, 1))
def frill(b, y0, y1, T, col, waves=22, dep=.10, edge=None, W=None, sway=.7, off_=0., n=176): return skirt(b, y0, y1, [(t[0], *(v + off_ for v in t[1:4]), *t[4:]) for t in T], lambda p: (p.fill(col), p.dark(ss(.25, .0, p.v) * .8, .22), p.put(p.inn * .0, col), p.put(band(p.Y, y1 + .021, y1 + .0245) * (1 - p.inn), edge[0], edge[1]) if edge else None, p.lace(p.a * .20, np.where(p.inn > 0, 1., p.Y - y1), .0185, mix(col, '#ffffff', .55)), p.dark(p.inn, .2)), (waves, dep), n, 7, 520, sway, W=W, thick=.0015)
def blossom(p, cx, cy, x, y, r, col, core='#f4cf8a', m=1., n=5, rot=0., al=1., deep='#ec6f9f'):   # 桜の花：根もとほど濃く、金のしべ
    k, d, st = sakurak(x - cx, y - cy, r, rot); p.put(ss(1.25, 1.02, np.hypot(x - cx, y - cy) / r / np.maximum(k, .3)) * 0, col); p.put(k * m * al, col); p.put(d * m * al * .62, mix(col, deep, .75)); p.put(st * m * al, core)
def diamonds(p, x, y, s, col, w=.5, al=1.): f = np.abs(((y / s) % 1) - .5) * 2 + np.abs(x) / (s * w); p.put(ss(.92, .78, f) * al, col); p.dark(ss(.45, .30, f) * al, .25)   # ひし形を縦に並べた模様
def plaid(p, x, y, s, c0, c1, c2, c3):   # 格子の布
    p.fill(c0); X, Y = (x / s) % 1, (y / s) % 1
    for q in (X, Y): p.put(band(q, .10, .42, .01) * .55, c1); p.put(band(q, .22, .30, .008) * .60, c0); p.put(band(q, .62, .655, .006) * .85, c2); p.put(band(q, .74, .765, .006) * .7, c3)
def underlace(b, y0, y1, a0, a1, off0, off1, col, sway=.5, **k):   # ケープの下からのぞくレースの段
    def fn(p): L = y0 - y1; p.fill(col); p.put(ss(.80, .72, p.t) * (1 - p.inn), ACC, 1); p.dark(band((np.abs(p.a) * 13) % 1, -.1, .25, .12) * .5, .14); p.lace(p.a * .22, np.where(p.inn > 0, 1., (1 - p.t) * L), .022); p.dark(p.inn, .18)
    return cape(b, y0, y1, a0, a1, off0, off1, fn, 100, 12, sway, **k)
def star(b, c, n_, r, col, W, team=0, k=5, inner=.45, th=.0035, up=(0, 1, 0)):  # 星の飾り
    n_ = norm(np.array(n_, float)); u = np.array(up, float); u = norm(u - n_ * (u @ n_)); x = np.cross(u, n_); a = np.arange(2 * k) * np.pi / k; R_ = np.where(np.arange(2 * k) % 2 == 0, r, r * inner); P = np.array(c) + (x * np.sin(a)[:, None] + u * np.cos(a)[:, None]) * R_[:, None]; V_ = [np.array(c) + n_ * th]; F = []; m = 2 * k
    V_ = np.r_[V_, P, [np.array(c) - n_ * th * .3]]; F = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [(m + 1, 1 + (i + 1) % m, 1 + i) for i in range(m)]; Vv = V_[np.array(F).ravel()]; fn = np.cross(Vv[1::3] - Vv[::3], Vv[2::3] - Vv[::3]); s_ = np.sign(fn[:m] @ n_); f = np.arange(len(Vv)).reshape(-1, 3); s_ = np.r_[s_, -s_ * -1]; bad = np.r_[(fn[:m] @ n_) < 0, (fn[m:] @ n_) > 0]; f[bad] = f[bad][:, ::-1]; fn[bad] *= -1; b.add(Vv, np.repeat(norm(fn), 3, 0), np.broadcast_to(swatch(b, col, team), (len(Vv), 2)), W, f, 'cloth')
def openjacket(b, G, op, fn, W=None, thick=.0045, sway=0, px=640, m=61):  # 前を開けた上着。op=(高さの列, 開きの角度の列)
    rows = []
    for r in G: y = r[0, 1]; o = float(np.interp(y, op[0], op[1])); t = np.linspace(o, 2 * np.pi - o, m); A = np.arctan2(r[:, 0], -(r[:, 2] - .008)); A = np.where(A < 0, A + 2 * np.pi, A)[:-1]; i = np.argsort(A); q = A[i]; rr = r[:-1][i]; rows.append(np.stack([np.interp(t, np.r_[q - 2 * np.pi, q, q + 2 * np.pi], np.tile(rr[:, k], 3)) for k in range(3)], 1))
    O = np.array(rows); c = O.mean(1, keepdims=True); d = norm((O - c) * [1, 0, 1]); I = O - d * thick; R = np.concatenate([I[:, 3:0:-1], O, I[:, -2:-5:-1]], 1); lo = R[-1:] - np.concatenate([d[-1:, 3:0:-1], d[-1:], d[-1:, -2:-5:-1]], 1) * thick; inn = np.zeros(R.shape[:2]); inn[:, :3] = inn[:, -3:] = 1; I2 = np.concatenate([R, lo, lo + [0, .05, 0]]); inn = np.concatenate([inn, np.ones((2, R.shape[1]))]); A = np.arctan2(I2[..., 0], -(I2[..., 2] - .008)); e = np.minimum(np.arange(R.shape[1]), np.arange(R.shape[1])[::-1])[None] * np.ones((len(I2), 1)) * 1.
    surf(b, I2, 'cloth', fn, W or (lambda P: w_torso(b, P)), px, extra=dict(a=A, inn=inn, e=e), ctr=np.array([0, G[..., 1].mean(), .008]), sway=sway); return O
def _wrap(a): return (a + np.pi) % (2 * np.pi) - np.pi
def panel(b, y0, L, a0, a1, fn, flare=.05, off_=.014, n=17, ny=14, sway=.6, W=None, wavy=(2, .006), edge=None, thick=.0035, T=TORSO, r=.0019, curl=0., px=560, off0=None):
    """腰から下がる布（上着のすそ、飾り布）。L=長さ、または横の位置 u(0〜1) の関数。角度 a0〜a1（前=0、+ が右）。edge=(色, 差し色か) でふちを立体の線にする"""
    Lf = L if callable(L) else (lambda u: L + 0 * u); u = np.linspace(0, 1, n); a = a0 + (a1 - a0) * u; d = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1); rows = []; t_ = np.linspace(0, 1, ny)
    for t in t_: y = y0 - Lf(u) * t; base = np.array([on_torso(max(yy, .85), _wrap(aa), off_, T)[0] for yy, aa in zip(y, a)]); base[:, 1] = y; rows.append(base + d * ((0 if off0 is None else (off0 - off_) * (1 - float(ss(.02, .22, t)))) + flare * t ** 1.1 + wavy[1] * t * np.cos(u * np.pi * 2 * wavy[0]) + curl * t ** 3)[:, None])
    G = np.array(rows); I = G - d[None] * thick; Gf = np.concatenate([I[::-1], G]); inn = np.zeros(Gf.shape[:2]); inn[:ny] = 1; tt = np.r_[t_[::-1], t_][:, None] * np.ones(n); uu = np.ones((2 * ny, 1)) * u[None]; Le = (Lf(u)[None] * np.ones((2 * ny, 1)))
    c = np.array([0, G[..., 1].mean(), .01]); WW = W or (lambda P: w_skirt(b, P, y0, y0 - max(Lf(u)))); surf(b, Gf, 'cloth', fn, WW, px, extra=dict(t=tt, uu=uu, inn=inn, L=Le), ctr=c, sway=lambda P: np.clip((y0 - P[:, 1]) / max(Lf(u)), 0, 1) ** 1.3 * sway * .45)
    if edge: E = np.concatenate([G[:, 0], G[-1, 1:-1], G[::-1, -1]]) ; k = np.clip((y0 - E[:, 1]) / max(Lf(u)), 0, 1) ** 1.3 * sway; rod(b, E, r, 'cloth', WW, 5, edge[0], edge[1], sway=lambda P: np.clip((y0 - P[:, 1]) / max(Lf(u)), 0, 1) ** 1.3 * sway * .45)
    return G
def legband(b, s, y, h, off_, col, edge=None, team=0, T=LEG, tilt=0.):  # ももの帯
    G = tube([(yy, *q) for yy, *q in T], 5, 32, off_=off_, y0=y - h, y1=y + h, cx=s * .080); G = G + np.array([-.002, 0, 0, 0, -.002])[:, None, None] * norm((G - [s * .08, 0, .01]) * [1, 0, 1]); G[..., 1] += tilt * (G[..., 0] - s * .08); surf(b, G, 'cloth', lambda p: (p.fill(col, team), p.put(np.maximum(band(p.v, -.1, .16, .03), band(p.v, .84, 1.1, .03)), edge) if edge else None), lambda P: w_leg(b, P, '_l' if s < 0 else '_r'), 560, True, np.array([s * .08, y, .01])); return G
def gem(b, c, n_, r, W, col=None, team=1, rim='#f4cf8a', sc=(1, 1), sway=0):  # 金の台座に、面取りした宝石
    c, n_ = np.array(c, float), norm(np.array(n_, float)); torus(b, c, r, r * .20, n_, 'cloth', W, rim, n=24, m=7); u = norm(np.cross([0, 1, 0], n_)); v = np.cross(n_, u); a = np.linspace(0, 2 * np.pi, 25); rows = [c + (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * r * k + n_ * h * r for k, h in ((.98, .0), (.86, .28), (.55, .44), (.001, .50))]; G = np.array(rows)
    def fn(p):   # 宝石：上は深い色、下に光がたまり、左上に白い照り
        t_ = team if not col else 0; q = 1 - p.v; x, y = np.cos(p.u * 2 * np.pi) * q, np.sin(p.u * 2 * np.pi) * q; p.fill(col or ACC, t_); p.put(ss(-.35, .75, y) * .80, mix(col or '#2257cf', '#101a5a', .35), t_); p.lite(np.exp(-((np.hypot(x, y) - .62) / .20) ** 2) * ss(-.05, -.6, y), .80); a_ = np.abs(((np.arctan2(y, x) / np.pi * 4) % 1) - .5) * 2; p.lite(ss(.80, .95, a_) * band(q, .42, .92, .03), .22); p.lite(ss(.46, .42, q) * ss(.36, .42, q), .35); p.lite(ss(1.1, .8, np.hypot((x + .34) / .24, (y - .42) / .16)), .96); p.lite(ss(1.1, .8, np.hypot((x - .40) / .09, (y + .34) / .09)), .85)
    surf(b, G, 'cloth', fn, W, 1500, True, c - n_ * r, sway=sway)
def skinarm(b, s, x0, x1, col): sleeve(b, s, [(x, a, c) for x, a, c in ARM], lambda p: (p.fill(col[0]), p.put(ss(1.6, 3.0, np.abs(p.q)) * .28, col[1])), kind='body', open_=False, nx=22) if x0 is None else sleeve(b, s, [t for t in ARM if x0 - .02 <= t[0] <= x1 + .06], lambda p: (p.fill(col[0]), p.put(ss(1.6, 3.0, np.abs(p.q)) * .28, col[1])), kind='body', open_=False, nx=18)
def ringtrim(b, G, i, r, col, team=0, W=None, sway=0, o=.001): R_ = G[i] + norm((G[i] - G[i].mean(0)) * [1, 0, 1]) * o; rod(b, R_, r * .76, 'cloth', W or (lambda P: w_torso(b, P)), 6, col, team, cap=False, sway=sway)

# ---------- 長い飾り布、耳飾り、腕輪など（どの子にも使う小物） ----------
def sash(b, pts, w, nrm, W, c0, c1, tm=(0, 0), pat=None, gold='#f4cf8a', n=30, m=9, sway=1., tip=.55, wave=.012, tassel=True, px=430, hem='braid', sh=None):
    """長くたれる飾り布。上の色 c0 から下の色 c1 へ変わり、ふちは金の線。先はとがり、しずくの飾りが付く。w=[(位置, 半幅)…]"""
    C = spl(pts, n); t = np.linspace(0, 1, n)[:, None]; T_ = norm(np.gradient(C, axis=0)); Nn = np.broadcast_to(np.array(nrm, float), C.shape); S_ = norm(np.cross(T_, Nn)); Nn = norm(np.cross(S_, T_)); ww = tab(w)(t[:, 0])[:, None]; C = C + Nn * np.sin(t * 8.5 + 1) * wave * t; q = np.linspace(-1, 1, m); G = C[:, None] + S_[:, None] * (q[None] * ww)[..., None] + Nn[:, None] * ((np.cos(q * 1.5) * .22 + .07 * np.sin(q * 6 + t * 5)) * ww)[..., None]; e = ww[-1] * tip * 2; G = G + T_[:, None] * ((1 - np.abs(q))[None] * e * ss(.80, 1., t))[..., None]
    L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum(); th = .0016; O = np.concatenate([(G - Nn[:, None] * th)[::-1], G + Nn[:, None] * th]); inn = np.zeros(O.shape[:2]); inn[:n] = 1; tt = np.r_[t[::-1, 0], t[:, 0]][:, None] * np.ones(m); qq = np.ones((2 * n, 1)) * q[None]
    def fn(p):
        z = 1 - p.inn; ed = (1 - p.t) * L; a_ = np.abs(p.q); p.fill(c0, tm[0]); p.put(ss(.10, .95, p.t), c1, tm[1]); p.dark(ss(.20, .0, np.abs(p.q - .25 + .25 * np.sin(p.t * 7))) * .8, .16); p.lite(ss(.16, .0, np.abs(p.q + .38 - .2 * np.sin(p.t * 6))), .16)
        if pat: pat(p, p.q * float(ww.max()), p.t * L, z)
        if hem == 'braid': p.put(band(ed, .016, .040, .001) * z * (a_ < .86), mix(c1, '#101a4a', .55)); p.braid(p.q * 3.4, (ed - .028) / .010, gold, .19, band(ed, .017, .039, .001) * (a_ < .84))
        p.put(ss(.80, .84, a_), gold); p.put(below(ed, .006, .001), gold)
    sf = lambda P: np.clip(np.linalg.norm(P - C[0], axis=1) / L, 0, 1) ** 1.25 * sway; surf(b, O, 'cloth', fn, W, px, extra=dict(t=tt, q=qq, inn=inn), out_=tuple(Nn[n // 2]), sway=sf, share=sh)
    if tassel: p0 = G[-1, m // 2]; d = T_[-1]; ball(b, p0 + d * .004, .0046, 'cloth', W, gold, sway=sway, n=9); rod(b, [p0 + d * .006, p0 + d * .015, p0 + d * .028, p0 + d * .033], [.0014, .0052, .0036, .0004], 'cloth', W, 9, ACC, 1, sway=sway)
def earring(b, s, col, team=0, L=.052, star_=False, kind='drop'):   # ゆれる耳飾り
    c = np.array([s * (float(hW(.066)) + .0055), CHIN + .056, .006]); torus(b, c, .0042, .0011, (0, 0, 1), 'cloth', W_HEAD, '#f4cf8a', n=14, m=6); trim(b, [c + [0, -.004, 0], c + [s * .001, -L * .5, -.002]], .0009, W_HEAD, '#f4cf8a', sway=.2)
    q = c + [s * .001, -L * .5, -.002]
    if star_: star(b, q + [0, -.006, 0], (s * .5, 0, -1), .0095, '#f4cf8a', W_HEAD, k=4, inner=.32, th=.0035); q = q + [0, -.014, 0]; trim(b, [q, q + [0, -.010, 0]], .0008, W_HEAD, '#f4cf8a', sway=.25); q = q + [0, -.008, 0]
    if kind == 'feather':
        for i, (a, l) in enumerate(((-.35, .8), (.32, .75), (0, 1.))): ribbon(b, [q, q + [s * .003 + np.sin(a) * L * .3, -L * .45 * l, .001 * i], q + [s * .004 + np.sin(a) * L * .55, -L * .95 * l, .002 * i]], [(0, .0012), (.45, .0062), (.8, .0044), (1, .0006)], (s * .5, 0, -1), ('#ffffff', '#ffffff', ACC)[i], W_HEAD, i == 2, 9, th=.0022, sway=.35)
    elif kind == 'tassel': ball(b, q, .0046, 'cloth', W_HEAD, col, team, sway=.25, n=9); rod(b, [q - [0, .004, 0], q - [0, .010, 0], q - [0, L * .75, 0]], [.0024, .0046, .0062], 'cloth', W_HEAD, 10, col, team, sway=.4)
    else: rod(b, [q, q - [0, .007, 0], q - [0, .017, 0], q - [0, .023, 0]], [.0008, .0046, .0060, .0006], 'cloth', W_HEAD, 12, col, team, sway=.3)
def armring(b, s, x, r, col, team=0, w=.0026, dy=0.): q_ = np.linspace(0, 2 * np.pi, 29); rod(b, np.stack([np.full(29, s * x) + s * .0, AY + dy + np.cos(q_) * r, AZ + np.sin(q_) * r], 1), w, 'cloth', lambda P: w_arm(b, P, '_l' if s < 0 else '_r'), 7, col, team, cap=False)
def garter(b, s, y, col, team=0, bw_=None, gm=True, rib=None, h=.0065): legband(b, s, y, h, .0040, col, '#f4cf8a', team); W = w_leg(b, np.array([[s * .08, y, 0]]), '_l' if s < 0 else '_r')[0]; f_ = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 4)]; c = np.array([s * (.08 + .0 * float(f_[0](y))), y, float(f_[2](y)) - float(f_[1](y)) - .0065]); o = np.array([0, 0, -1.]); (gem(b, c, o, .0085, W) if gm else None); (bow(b, c - [0, 0, .001], o, (0, 1, 0), .030, rib, W, tails=1.6, edge=('#f4cf8a', 0), sway=.3) if rib else None)
def beads(b, P, W, col='#f4cf8a', c2='#ffffff', r=.0024, n=13, sway=0.): Q = spl(P, n); rod(b, Q, r * .32, 'cloth', W, 5, col, sway=sway); [ball(b, q, r * (1.25 if i % 4 == 2 else .8), 'cloth', W, c2 if i % 4 == 2 else col, sway=sway, n=7) for i, q in enumerate(Q)]
def W_waist(b, k=.5): return lambda P: (lambda A: A)(w_skirt(b, P, 1.0, 1.0 - .9 / k * .5))
def ptn_flower(cs, seed=1, n=9, r=(.010, .017)):   # 花を散らした柄
    R = np.random.default_rng(seed); Q = [(R.uniform(-.8, .8), (i + R.uniform(.2, .8)) / n, R.uniform(*r), cs[i % len(cs)], R.uniform(0, 1.2)) for i in range(n)]
    return lambda p, x, y, z: [blossom(p, a * .03, .12 + t_ * .42, x, y, r_, c, m=z, rot=ro) for a, t_, r_, c, ro in Q]
def ptn_star(col, seed=2, n=16):
    R = np.random.default_rng(seed); Q = [(R.uniform(-.03, .03), R.uniform(.06, .55), R.choice([.0035, .005, .009])) for i in range(n)]; return lambda p, x, y, z: [star_at(p, a, t_, x, y, r_, col) for a, t_, r_ in Q]
def hang(b, a, L, off_=.03, y0=.985, out_=.05, side=0., n=5):   # 腰の面から下へたれる道筋
    p0, o = on_torso(y0, (a + np.pi) % (2 * np.pi) - np.pi, off_); return [p0 + o * (out_ * t ** 1.2 + .01 * np.sin(t * 3)) + np.array([side * t, -L * t, 0]) for t in np.linspace(0, 1, n)], o

# ---------- 細工の部品：金の紋章、フリル、よりひも、飾り板 ----------
def frame_(n_, up=(0, 1, 0)): n_ = norm(np.array(n_, float)); u = np.array(up, float); u = norm(u - n_ * (u @ n_)); return np.cross(u, n_), u, n_
def cur2(x, y, a, L, tw, n=16, p=1.5):   # 平らな所で巻いていく線（はじめの向き a、巻く強さ tw）
    t = np.linspace(0, 1, n); h = a + tw * t ** p; st = L / (n - 1); return np.stack([x + np.r_[0, np.cumsum(np.cos(h[:-1]) * st)], y + np.r_[0, np.cumsum(np.sin(h[:-1]) * st)]], 1)
def crest(b, c, n_, s, W, kind='wing', gold='#f4cf8a', col=None, team=1, up=(0, 1, 0), sway=0, dome=.16, g=.27):
    """金線のうずと宝石の紋章。s=大きさ（半幅）。kind で、まわりの形が変わる（wing 羽、spark 火花、moon 月と星、leaf 葉、sakura 桜、heart ハート）"""
    r, u, o = frame_(n_, up); c = np.array(c, float); at = lambda P, h=0.: c + (r * P[:, :1] + u * P[:, 1:2]) * s + o * ((dome * (1 - np.clip((P ** 2).sum(1), 0, 1.4)) + h)[:, None] * s); w = lambda P, R0, R1=.35: rod(b, at(P), np.linspace(R0, R0 * R1, len(P)) * s, 'cloth', W, 6, gold, sway=sway)
    fl = lambda P2, wd, cl, tm=0, h=.02, ed=True: ribbon(b, at(np.array(P2, float), h), [(0, wd * .35 * s), (.45, wd * s), (.8, wd * .7 * s), (1, wd * .06 * s)], o, cl, W, tm, 9, th=.05 * s, edge=(gold, 0) if ed else None, sway=sway)
    for z in (-1, 1):
        m = np.array([z, 1.]); 
        if kind != 'moon': w(cur2(.26, .06, .55, 1.05, 4.2) * m, .055); w(cur2(.24, -.12, -.70, .95, -4.4) * m, .050)
        w(cur2(.10, .26, 1.25, .62, -3.6) * m, .042)
        if kind == 'wing': [fl([(.22 * z, .02), ((.22 + np.cos(a) * L * .5) * z, .02 + np.sin(a) * L * .5 + .05), ((.22 + np.cos(a) * L) * z, .02 + np.sin(a) * L)], .15, cl, tm, .03 * k_) for k_, (a, L, cl, tm) in enumerate(((.62, .95, '#ffffff', 0), (.28, .90, ACC, 1), (-.05, .74, '#ffffff', 0)))]
        if kind == 'leaf': [fl([(.20 * z, .0), ((.20 + np.cos(a) * L * .5) * z, np.sin(a) * L * .5 + .04), ((.20 + np.cos(a) * L) * z, np.sin(a) * L)], .17, cl, 0, .03 * k_) for k_, (a, L, cl) in enumerate(((.85, .80, '#7fbf6a'), (.30, .95, '#4f9a5c'), (-.35, .70, '#7fbf6a')))]
        if kind == 'heart': q = np.linspace(0, np.pi, 26); H = np.stack([.062 * 16 * np.sin(q) ** 3, .062 * (13 * np.cos(q) - 5 * np.cos(2 * q) - 2 * np.cos(3 * q) - np.cos(4 * q)) + .06], 1); w(H * m, .060, 1.)
    if kind == 'spark': [w(np.array([[np.cos(a) * .34, np.sin(a) * .34], [np.cos(a) * L, np.sin(a) * L]]), .060, .25) for i, a in enumerate(np.arange(16) * np.pi / 8 + np.pi / 16) for L in ((.98, .70)[i % 2],)]
    if kind == 'sakura':
        for i in range(5): a = i * 1.2566 + np.pi / 2; d = np.array([np.cos(a), np.sin(a)]); fl([d * .16, d * .45, d * .74], .25, '#ffd3e4', 0, .06); w(np.array([d * .20, d * .60]), .028, .4)
    if kind == 'moon':
        a = np.linspace(-3.6, .75, 34); P = np.stack([np.cos(a), np.sin(a)], 1) * .82; rod(b, at(P), (.012 + .125 * np.sin(np.linspace(0, np.pi, 34)) ** 1.4) * s, 'cloth', W, 8, gold, sway=sway); star(b, at(np.array([[.52, .62]]), .1)[0], o, .30 * s, '#fff6c8', W, k=4, inner=.30, th=.10 * s); star(b, at(np.array([[.86, .18]]), .06)[0], o, .15 * s, gold, W, k=4, inner=.30, th=.06 * s); [w(np.array([[np.cos(q) * .95, np.sin(q) * .95], [np.cos(q) * 1.18, np.sin(q) * 1.18]]), .035, .3) for q in np.linspace(-2.9, -.25, 7)]
    gem(b, c + o * dome * s * .9, o, g * s, W, col, team, rim=gold)
def ruffle(b, pts, w, nrm, W, col, waves=9, amp=.38, n=None, side=1, edge=None, sway=0, px=520, layers=1, lace=True, drop=0.):
    """波うつフリル。pts=ぬいつける線、nrm=外向き（1つか、点ごと）、side=広がる側（1 か -1）"""
    n = max(n or 0, int(waves * 12 + 1)); C = spl(pts, n); T_ = norm(np.gradient(C, axis=0)); Nn = np.array(nrm, float); Nn = np.broadcast_to(Nn, C.shape) if Nn.ndim == 1 else np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(Nn)), Nn[:, k]) for k in range(3)], 1); S_ = norm(np.cross(T_, Nn)) * side; Nn = norm(np.cross(S_, T_)) * side; Nn = Nn * np.sign((Nn * (np.array(nrm, float) if np.ndim(nrm) == 1 else Nn)).sum(-1, keepdims=True) + 1e-9); q = np.linspace(0, 1, 6); t = np.linspace(0, 1, n); L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum(); ph = t * waves * 2 * np.pi
    for l in range(layers):
        ww = w * (1 - .28 * l); G = C[:, None] + S_[:, None] * (q * ww)[None, :, None] + Nn[:, None] * (((.5 + .5 * np.sin(ph + l * 1.4))[:, None] * amp * 1.5 * q ** 1.05 + .10 * np.sin(q * np.pi) + drop * q ** 2) * ww + .0022 * l + .0006)[..., None]; G = G.transpose(1, 0, 2); qq = q[:, None] * np.ones(n); sn = np.sin(ph + l * 1.4)[None] * np.ones((6, 1)); tt = t[None] * np.ones((6, 1)); Nl = Nn
        if (np.asarray(grid_mesh(G, False)[0]).reshape(G.shape) * Nn[None]).sum() < 0: G, sn, tt, Nl = G[:, ::-1], sn[:, ::-1], tt[:, ::-1], Nn[::-1]   # 面の表を外へ向ける
        def fn(p, ww=ww): p.fill(col); p.dark(ss(.1, -1., p.sn) * ss(.02, .5, p.q) * .8 + ss(.25, .0, p.q) * .5, .16); p.lite(ss(.3, 1., p.sn) * p.q, .16); (p.lace(p.t * L, (1 - p.q) * ww, min(.012, ww * .45), mix(col, '#ffffff', .6)) if lace else None); (p.put(above(p.q, .93, .02), edge[0], edge[1]) if edge else None)
        surf(b, G, 'cloth', fn, W, px, extra=dict(q=qq, sn=sn, t=tt), nrm=lambda G, N, Nl=Nl: norm(np.asarray(N).reshape(G.shape) * .5 + Nl[None] * .9), sway=np.repeat(q, n) * sway if sway else 0)
def armruffle(b, s, x, r, w, col, W=None, side=1, waves=9, amp=.35, edge=None, layers=1, dy=0.):   # 手首やひじのまわりのフリル。side=1 で手のほうへ広がる
    a = np.linspace(-np.pi, np.pi, 41); O = np.stack([np.zeros(41), np.cos(a), np.sin(a)], 1); P = np.array([s * x, AY + dy, AZ]) + O * r; T_ = np.gradient(P, axis=0)[0]; sg = np.sign(np.cross(T_, O[0])[0]) or 1; ruffle(b, P, w, O + np.array([s * side * .25, 0, 0]), lambda Q: w_arm(b, Q, '_l' if s < 0 else '_r'), col, waves, amp, 85, int(sg * s * side), edge, layers=layers, drop=.35)
def shoebit(b, s, kind, gd, col='#ffffff'):   # 靴の甲の小さな飾り
    z_ = -.070; W = w_leg(b, np.array([[s * .08, .05, z_]]), '_l' if s < 0 else '_r')[0]; k_ = (sh_top(z_ + .004, .03) - sh_top(z_ - .004, .03)) / .008; n_ = norm(np.array([0, 1., -float(k_)])); c = np.array([s * .0785, float(sh_top(z_, .03)) + .0005, z_]) + n_ * .001; up_ = norm(np.array([0, float(k_), 1.]))
    if kind == 'bow': bow(b, c, n_, up_, .030, col, W, tails=.8, edge=(gd, 0), knot=gd)
    else: crest(b, c, n_, .0165, W, kind, up=up_)
def legruffle(b, s, y, off_, w, col, waves=11, amp=.35, up=False, edge=None, layers=1):
    f = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; P = ring(f[0](y) + off_, f[1](y) + off_, f[2](y) + off_, f[3](y), y, n=48, cx=s * .08); O = norm((P - [s * .08, 0, float(f[3](y))]) * [1, 0, 1]); T_ = np.gradient(P, axis=0)[1]; sg = np.sign(np.cross(T_, O[1])[1]) or 1; ruffle(b, P, w, O, w_leg(b, np.array([[s * .08, y, .02]]), '_l' if s < 0 else '_r')[0], col, waves, amp, 97, int(sg * (1 if up else -1)), edge, layers=layers, drop=.4)
def cord(b, pts, r, W, c1='#f4cf8a', c2=None, n=60, tw=9., team=(0, 0), sway=0):   # 2本をより合わせたひも
    C = spl(pts, n); T_ = norm(np.gradient(C, axis=0)); u = norm(np.cross(T_, [.3, .2, .9])); v = np.cross(T_, u); q = np.linspace(0, 1, n)[:, None] * tw * 2 * np.pi
    for k, cl in enumerate((c1, c2 or c1)): rod(b, C + (u * np.cos(q + k * np.pi) + v * np.sin(q + k * np.pi)) * r * .55, r * .62, 'cloth', W, 6, cl, team[k], sway=sway)
def tassel(b, p, L, col, W, team=0, cap_='#f4cf8a', sway=.5, r=.0065): p = np.array(p, float); ball(b, p, r * .75, 'cloth', W, cap_, sway=sway * .8, n=10); rod(b, [p - [0, r * .5, 0], p - [0, r * 1.4, 0], p - [0, L, 0]], [r * .5, r * .85, r * 1.15], 'cloth', W, 10, col, team, sway=sway); rod(b, [p - [0, r * 1.4, 0], p - [0, r * 1.75, 0]], r * .95, 'cloth', W, 10, cap_, sway=sway)
def legplate(b, s, y0, y1, a0, a1, off_, fn, top=None, bot=None, gold='#f4cf8a', n=17, ny=11, r=.0024, bulge=.0, tag=0, px=640):
    """脚にそう飾り板（ひざ当て、すね当て、もも当て）。a=前が0で外側が+。top / bot は、u(-1〜1) の関数で上下のふちの形"""
    f = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; u = np.linspace(-1, 1, n); a = (a0 + a1) / 2 + u * (a1 - a0) / 2; rows = []
    for v in np.linspace(0, 1, ny):
        y = (y1 + (top(u) if top else 0 * u)) * (1 - v) + (y0 + (bot(u) if bot else 0 * u)) * v; o = off_ + bulge * np.sin(v * np.pi) * np.cos(u * 1.4); rows.append(np.stack([s * (.08 + np.sin(a) * (f[0](y) + o)), y, f[3](y) - np.cos(a) * (np.where(np.cos(a) > 0, f[1](y), f[2](y)) + o)], 1))
    G = np.array(rows); uu = np.broadcast_to(u, G.shape[:2]).copy(); vv = np.linspace(0, 1, ny)[:, None] * np.ones(n); W = lambda P: w_leg(b, P, '_l' if s < 0 else '_r'); surf(b, G, 'cloth', fn, W, px, extra=dict(q=uu, h=vv), ctr=np.array([s * .08, (y0 + y1) / 2, .01]), share=(s, 0, 'lp%s' % tag)); E = np.concatenate([G[0], G[1:, -1], G[-1, -2::-1], G[-2::-1, 0]]); rod(b, E, r, 'cloth', W, 6, gold)
    return G
def pauldron(b, s, L, W=None, n=25, spread=1.30):   # 重ねた肩の板。L=[(x0, x1, 内の半径, 外の半径, 下げ, 塗り, ふちの色, すその形)…]
    W = W or (lambda P: w_arm(b, P, '_l' if s < 0 else '_r'))
    for k, (x0, x1, r0, r1, dy, fn, gold, hem) in enumerate(L):
        q_ = np.linspace(-spread, spread, n); H = hem(q_ / spread) if hem else 0 * q_; rows = []
        for v in np.linspace(0, 1, 7): x = x0 + (x1 + H - x0) * v; r = r0 + (r1 - r0) * v + .004 * np.sin(v * np.pi); rows.append(np.stack([s * x, AY - dy + np.cos(q_) * r, AZ + np.sin(q_) * r], 1))
        G = np.array(rows); surf(b, G, 'cloth', fn, W, 660, extra=dict(q=np.broadcast_to(q_ / spread, G.shape[:2]).copy(), h=np.linspace(0, 1, 7)[:, None] * np.ones(n)), ctr=np.array([s * .15, AY - .08, AZ])); E = np.concatenate([G[1:, 0], G[-1, 1:-1], G[:0:-1, -1]]); rod(b, E + [0, .0006, 0], .0024, 'cloth', W, 6, gold)
def pinwheel(b, c, n_, s, W, cols, sway=0):   # 風車
    r, u, o = frame_(n_)
    for i in range(6): a = i * np.pi / 3; d = r * np.cos(a) + u * np.sin(a); e = -r * np.sin(a) + u * np.cos(a); cl, tm = cols[i % len(cols)]; ribbon(b, [c + o * s * .05, c + d * s * .5 + e * s * .10 + o * s * .22, c + d * s * .98 + e * s * .30 + o * s * .06], [(0, s * .05), (.5, s * .30), (1, s * .10)], o + e * .5, cl, W, tm, 8, th=.05 * s, edge=('#f4cf8a', 0), sway=sway)
    ball(b, c + o * s * .14, s * .13, 'cloth', W, '#f4cf8a', n=10, sway=sway)

# ---------- 派手な形：光る柄の大きな布、羽、背中に浮く輪 ----------
class floating:   # この中で作った部品は、体から離れて浮く（halo=輪になって回る、float=羽のようにゆれる）。敵には付かない
    def __init__(s, b, kind): s.b, s.k = b, kind
    def __enter__(s): s.b.fl = s.k
    def __exit__(s, *a): s.b.fl = None
def sheet(b, pts, w, nrm, fn, W, inner=('#28325a', '#5a3fc0', 0, '#8ff3ff', 0, 1), gold='#f4cf8a', n=24, m=11, cup=.16, wave=.010, tip='point', sway=1., px=560, r=.0026, sh=None, tl=.5, ph=0.):
    """大きな布や羽の1枚。w=[(位置, 半幅)…]。tip は先の形（point とがる、swallow 切れ込み、round 丸い、slant ななめ）。
    fn では p.t（根もと0〜先1）、p.q（-1〜1）、p.x p.y（幅と長さの m）、p.e（先からの m）、p.d（横のふちからの m）、p.o（表なら1）が使える"""
    C = spl(pts, n); t = np.linspace(0, 1, n)[:, None]; T_ = norm(np.gradient(C, axis=0)); Nn = np.broadcast_to(np.array(nrm, float), C.shape); S_ = norm(np.cross(T_, Nn)); Nn = norm(np.cross(S_, T_)); ww = tab(w)(t[:, 0])[:, None]; C = C + Nn * np.sin(t * 7.5 + ph) * wave * t
    q = np.linspace(-1, 1, m); aq = np.abs(q); we = float(ww.max()); f = dict(point=1 - aq, swallow=aq * .9 - .2, round=np.sqrt(np.clip(1 - q ** 2, 0, 1)), slant=(1 - q) * .8)[tip]
    G = C[:, None] + S_[:, None] * (q[None] * ww)[..., None] + Nn[:, None] * (((np.cos(q * 1.5) - .5) * cup + .05 * np.sin(q * 5 + t * 5 + ph)) * ww)[..., None] + T_[:, None] * (f[None] * we * tl * 2 * ss(.74, 1., t))[..., None]
    L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum(); th = .0015; O = np.concatenate([(G - Nn[:, None] * th)[::-1], G + Nn[:, None] * th]); inn = np.zeros(O.shape[:2]); inn[:n] = 1; tt = np.r_[t[::-1, 0], t[:, 0]][:, None] * np.ones(m); qq = np.ones((2 * n, 1)) * q[None]; wd = np.r_[ww[::-1], ww] * np.ones(m)
    def paint(p): p.o = 1 - p.inn if inner else np.ones(p.t.shape); p.x = p.q * p.wd; p.y = p.t * L; p.e = (1 - p.t) * L; p.d = (1 - np.abs(p.q)) * p.wd; p.L = L; fn(p); (p.put(p.inn, inner[0], inner[2]), p.put(p.inn * ss(.10, .95, p.t), inner[1], inner[2]), p.put(p.inn * ln(p.d - .012, .0012) * (p.e > .012), inner[3], inner[4]), stars(p, p.x, p.y, -.12, .12, .05, L, 34, inner[3], 8, (.002, .0035, .0065)) if inner[5] else None) if inner else None
    sf = lambda P: np.clip(np.linalg.norm(P - C[0], axis=1) / L, 0, 1) ** 1.25 * sway; surf(b, O, 'cloth', paint, W, px, extra=dict(t=tt, q=qq, inn=inn, wd=wd), out_=tuple(Nn[n // 2]), sway=sf, share=sh)
    if gold: rod(b, np.concatenate([G[:, 0], G[-1, 1:-1], G[::-1, -1]]), r, 'cloth', W, 5, *(gold if isinstance(gold, tuple) else (gold, 0)), sway=sf)
    return G
def pt_feather(c0, c1, gl, tm=(0, 0), gt=0, step=.0105):   # 羽の柄：軸、ななめの筋、先の光
    def f(p):
        p.fill(c0, tm[0]); p.put(ss(.38, .80, p.t + np.abs(p.q) * .10), c1, tm[1]); s_ = ((p.y - np.abs(p.x) * 1.9) / step) % 1; p.dark(band(s_, -.1, .20, .10) * ss(.002, .006, np.abs(p.x)), .20); p.lite(band(s_, .45, .75, .12) * ss(.002, .006, np.abs(p.x)), .16)
        k = ss(.42, .62, p.t); p.put(ss(.0075, .0045, p.d) * k * above(p.d, .0028, .0006), gl, gt); p.put(ln(p.x, .0024) * below(p.t, .90, .05), '#f4cf8a'); p.put(spark4(p.x, p.y - p.L * .60, .012), '#ffffff')
    return f
def pt_night(c0, c1, c2, gl, fig, tm=(0, 0, 0), hem=None, gt=0, sz=.052, trim_=('#f4cf8a', '#26305c')):   # 3色に移り変わる長い布。上に大きな絵（fig）、すそに帯
    def f(p):
        p.fill(c0, tm[0]); p.put(ss(.05, .55, p.t), c1, tm[1]); p.put(ss(.50, 1., p.t), c2, tm[2]); p.scroll(sz, mix(c2 if isinstance(c2, str) else c1, '#ffffff', .35), .40, m=p.o * (p.e > .052)); fig(p) if fig else None
        q = np.minimum(p.d, 9); p.put(band(q, .0065, .0085, .0006) * p.o * (p.e > .050), trim_[0]); e = p.e; p.put(band(e, .008, .040, .001) * p.o * (p.d > .008), trim_[1]); p.braid(p.x * 34, (e - .024) / .0135, trim_[0], .2, band(e, .009, .039, .001) * p.o * (p.d > .009)); p.put(np.maximum(band(e, .042, .0445, .0006), band(e, .0480, .0495, .0006)) * p.o * (p.d > .008), gl, gt)
    return f
def tails(b, L, W=None, y0=.990, off_=.028, sway=.9):   # 腰から広がって下がる長い布の組。L=[(角度, 長さ, 広がり, 横ずれ, 幅の表, 塗り, 裏の色, 先の形, 柄の番号)…]
    for i, (a, Ln, ou, sd, w, fn, inner, tip, tg) in enumerate(L):
        P_, o = hang(b, a, Ln, off_ + .004 * (i % 2), y0, ou, sd, n=6); sheet(b, P_, w, o, fn, W or W_waist(b), inner, tip=tip, sway=sway, sh=(-1 if tg is None else np.sign(np.sin(a)) or 1, 0, tg) if tg is not None else None, ph=a, wave=.014)
def disc(b, c, n_, R0, R1, fn, W, up=(0, 1, 0), n=72, th=.0016, px=760):   # 平たい輪の板（すかし彫りの輪など）。p.r（半径 m）、p.an（角度）
    r, u, o = frame_(n_, up); a = np.linspace(-np.pi, np.pi, n + 1); c = np.array(c, float); D = r * np.cos(a)[:, None] + u * np.sin(a)[:, None]; G = np.array([c + D * R0 - o * th, c + D * R1 - o * th, c + D * R1 + o * th, c + D * R0 + o * th, c + D * R0 - o * th]); rr = np.array([R0, R1, R1, R0, R0])[:, None] * np.ones(n + 1); sd = np.array([0, 0, 1, 1, 1.])[:, None] * np.ones(n + 1); surf(b, G, 'cloth', fn, W, px, extra=dict(r=rr, an=np.ones((5, 1)) * a[None], sd=sd), ctr=c, rmax=1700)
def rays(b, c, n_, L, W, up=(0, 1, 0)):   # 輪から放射に出る棒。L=[(角度, 内, 外, 太さ, 色, 先の玉の半径, 玉の色)…]
    r, u, o = frame_(n_, up); c = np.array(c, float)
    for a, r0, r1, w, cl, rb, cb in L:
        d = r * np.cos(a) + u * np.sin(a); rod(b, [c + d * r0, c + d * (r0 + r1) / 2, c + d * r1], [w * .7, w, w * .25], 'cloth', W, 6, cl)
        if rb: ball(b, c + d * (r1 + rb * .8), rb, 'cloth', W, cb, n=10)

GC, GY, GP, GV, GG, GO = '#8ff3ff', '#ffe27a', '#ffa9e6', '#c9a4ff', '#c8ff8a', '#ffb45e'   # 光る色（core の GLOW と同じ）
W_BACK = bw(spine_03=1.)
def flower5(b, c, n_, R1, cl, W, core='#f4cf8a', rot=0., edge=None, k=5, wd=.42, cup=.30, sway=0):   # 花びらを重ねた花
    r, u, o = frame_(n_); c = np.array(c, float)
    for i in range(k): a = rot + i * 2 * np.pi / k; d = r * np.cos(a) + u * np.sin(a); ribbon(b, [c + o * R1 * .05, c + d * R1 * .5 + o * R1 * cup * .5, c + d * R1 + o * R1 * cup], [(0, R1 * .10), (.55, R1 * wd), (.85, R1 * wd * .8), (1, R1 * wd * .25)], o, cl, W, 0, 7, th=R1 * .07, edge=edge, sway=sway)
    ball(b, c + o * R1 * .16, R1 * .16, 'cloth', W, core, n=8, sway=sway)
def mantle_w(b, y=1.16): return lambda P: w_hang(b, P, w_torso(b, np.maximum(P, [-9, y, -9]) * [.4, 1, 1]))   # 肩から長く垂れる布の重み（背中に付いて動く）
# ---------- 落ち着いた豪華さ：地色のつや、金の唐草、長いコート ----------
def satin(p, c0, c1, t, tm=0, tone=.42, sz=.060, m=1.):   # 地：上から下へ深くなるつやのある布と、同じ色の濃淡だけの織り模様
    p.fill(c0, tm); p.put(ss(0, 1, t), c1, tm); p.scroll(sz, '#ffffff', tone * .30, team=tm, m=m)
def hemfil(p, x, e, per, s, gd='#f4cf8a', o=1., y0=None, line=(.007, .0095, .013, .0142), big=0):   # すその金の唐草：くり返しの間隔 per、大きさ s。ふちに2本の線
    y0 = s * 1.62 + .017 if y0 is None else y0; X_ = ((x / per + .5) % 1 - .5) * per; k = fil(X_, e - y0, s); X2 = ((x / per) % 1 - .5) * per; yb = e - .019; k = np.maximum.reduce([k] + [leafk(X2, yb - s * .16, np.pi / 2, s * .78, s * .12)] + [ss(.0004, -.0004, np.hypot(np.abs(X2) - s * .22, yb - s * .22) - s * .050)] + [ss(.0004, -.0004, np.hypot(X2, yb - s * 1.25) - s * .055)]); p.put(k * o, gd); [p.put(band(e, a, b, .0005) * o, gd) for a, b in zip(line[::2], line[1::2])]
def coat(b, y1, op, T, fn, hem=None, inner=('#28325a', 0), gold=('#f4cf8a', 0), sway=.85, px=560, n=132, ny=20, y0=.996, soft=.027, r=.0034, W=None, slit=.333):
    """腰から下の長いコート。op=前の開き（角度）。fn では p.o（表）、p.e（すそから m）、p.t（上0〜下1）、p.x（横の長さ m。真後ろが0）、p.fe（前の開きのふちから m）"""
    hm = hem or (lambda a: 0 * a); rp = lambda a: .0145 * (np.abs(np.sin(a * 5.5 + .55 * np.sin(a * 3 + .5))) ** .8 - .55) * ss(.30, .55, np.pi - np.abs(a) + .30)   # すそは、折り目の山で少し下がり谷で上がる（まっすぐ切ったすそは紙に見える）
    def paint(p):
        a = np.arctan2(p.X, -(p.Z - .008)); b_ = np.where(a > 0, a - np.pi, a + np.pi); p.o = 1 - p.inn; p.e = p.Y - (y1 + hm(a) - rp(a)); p.t = np.clip((y0 - p.Y) / (y0 - y1), 0, 1); rr = np.hypot(p.X, p.Z - .02); ds = np.hypot(np.gradient(p.X, axis=1), np.gradient(p.Z, axis=1)); ds = np.minimum(ds, np.median(ds, 1, keepdims=True) * 2); cs = np.cumsum(ds, 1); k0_ = np.argmin(np.abs(b_), 1)[:, None]; p.x = np.where(b_ > 0, 1., -1.) * np.abs(cs - np.take_along_axis(cs, k0_, 1));   # 布に沿った本当の長さ（角度から出すと、腰の横で模様が横に伸びる）
        hy = hm(a); dx_ = np.gradient(p.x, axis=1); m_ = np.clip(np.gradient(np.broadcast_to(hy, p.x.shape), axis=1) / np.where(np.abs(dx_) < 1e-7, 1e-7, dx_), -1.2, 1.2); m_[:, [0, -1]] = m_[:, [1, -2]]; m_ = np.where(np.abs(b_) < .02, 0, m_); th_ = np.arctan(m_); cS = np.cumsum(ds / np.cos(th_), 1); S_ = np.abs(cS - np.take_along_axis(cS, k0_, 1)); p.x = np.where(b_ > 0, 1., -1.) * S_ + p.e * np.sin(th_); p.e = p.e * np.cos(th_)   # すそが斜めに上がる横でも、模様がゆがまないように、すその線に沿った座標に直す
        p.fe = (np.abs(a) - op) * rr; fn(p)
        for q in (p.fe,): p.put(band(q, .010, .0125, .0005) * p.o, gold[0]); p.put(band(q, .0155, .0166, .0004) * p.o, gold[0])
        p.put(p.inn, inner[0], inner[1]); p.scroll(.05, '#ffffff', .10, team=inner[1], m=p.inn); p.put(p.inn * band(p.e, .008, .011, .0006), gold[0])
    for sd in (-1, 1):   # 左右2枚。真後ろの下半分は切れ目になっていて、走ると開く
        G = skirt(b, y0, y1, T, paint, None, n, ny, px, sway, op, hem=lambda a: hm(a) - rp(a), W=W or (lambda P: w_cl(P, sd)), thick=.004, side=sd, soft=soft); O = G[:ny]; f_, bk = (0, -2) if sd > 0 else (-1, 1); k = int(ny * slit); E = np.concatenate([O[:, f_], O[-1, 1:-1][::1 if sd > 0 else -1], O[::-1, bk][:ny - k]]); rod(b, E, r, 'cloth', W or (lambda P: w_cl(P, sd)), 5, *gold, sway=lambda P: np.clip((y0 - P[:, 1]) / (y0 - y1), 0, 1) ** 1.3 * sway * .35)
    return O
G2 = '#c9963c'   # 白い布の上に使う、少し濃い金
def legline(p, a0, gd):   # 脚の外側に走る、細い縦の飾り
    x = (p.a - a0) * .062; y = p.Y; k = np.maximum.reduce([band(np.abs(x), -1, .0008, .0003), leafk(np.abs(x) - .0010, ((y / .020) % 1 - .5) * .020 + .004, .95, .0125, .0028)] ) * band(y, .44, .74, .002); p.put(k, gd); p.put(fil(x, y - .800, .030), gd)
CT = [(.30, .280, .262, .352, .030), (.45, .242, .228, .292, .026), (.62, .208, .190, .232, .018), (.78, .179, .158, .180, .012), (.90, .158, .130, .143, .009), (.96, .144, .113, .124, .008), (1.0, .134, .102, .107, .006)]   # 腰から下へまっすぐ落ち、すそでふわっと広がる形（腰でふくらむと釣鐘に見える）
def blades(b, c, n_, L, W, base=0., cl='#f4cf8a', edge=None, up=(0, 1, 0), bend=.0):   # 扇のように開く金の刃。L=[(角度, 長さ, 半幅)…]
    r, u, o = frame_(n_, up); c = np.array(c, float)
    for i, (a, ln_, w) in enumerate(L):
        d = r * np.cos(a) + u * np.sin(a); t = -r * np.sin(a) + u * np.cos(a); p0 = c + d * base + o * .002 * (i % 2); ribbon(b, [p0, p0 + d * ln_ * .5 + t * bend * ln_, p0 + d * ln_], [(0, w * .45), (.42, w), (.80, w * .55), (1, .0007)], o, cl if i % 2 == 0 or not isinstance(cl, tuple) else cl[1], W, 0, 9, th=.0045, edge=edge)

# ---------- 6人の髪 ----------
SKIN = dict(fair=('#fce5de', '#eeaea8', '#f58f92'), warm=('#fbe0d4', '#e8a496', '#f2887c'), tan=('#f6d6b8', '#d9a382', '#f0826c'))
def skin(k): SKC[0] = SKIN[k][0]; return tuple(SKIN[k])
arc3 = lambda c, P: [np.array(c) + np.array(p) for p in P]
def lerp_(a, b, t): return a + (b - a) * t
CAP = [(0, .170), (30, .166), (55, .146), (75, .108), (95, .085), (125, .050), (180, .022)]
T1 = lambda a=.9, d=.004, o=0, t=.42: [(-1, .10, t, 1., -d, o), (.10, 1, t - .04, a, d, o)]
T2 = lambda a=.9, d=.004, o=0, t=.42: [(-1, -.10, t - .04, a, -d, o), (-.10, 1, t, 1., d, o)]
def crown(h, y=.075, w=.066): h.clump([(178, .241, .012), (180, .232, .018), (180, .170, .022), (180, y + .03, .019), (180, y, .012)], w, th=.10, tips=[(-1, 1, .8, 1., 0, 0)], kn=.9, vr=(0, .5))   # 後頭部の丸み
def fringe_under(h, y=.085, w=.048): h.clump([(0, .240, .012), (0, .205, .019), (0, .150, .016), (0, y, .008)], w, th=.10, tips=h.split(5, .55, .16, .004), dark=False); [h.clump([(q * 50, .225, .010), (q * 62, .190, .018), (q * 68, .120, .015), (q * 74, .040, .010)], .030, th=.10, tips=h.split(2, .6, .2, .004), dark=False) for q in (1, -1)]
def back(h, y0=-.026, dy=.016, r=.033, flip=8, out_=.026, n=7, w=.037, mid=.019):   # 後ろの短い髪：つむじから放射状に
    for i, a in enumerate(np.linspace(98, 262, n)): L = y0 - dy * (i % 2); h.clump([(178, .2410, .012), (a, .2350, .023), (a, .205, r - .004), (a, .155, r), (a, .095, r - .001), (a + flip * .2, .040, mid), (a + flip * .5, .002, mid * .65), (a + flip, L, out_)], w, n=20, tips=T1(.92, .005, .004, .62) if i % 2 else T2(.92, .005, .004, .62))
def back2(h, As=(112, 146, 180, 214, 248), r=.039, y=.014, sw_=14, w=.023):   # 上に重なる短い房
    for i, a in enumerate(As): q = (-1) ** i; h.clump([(a, .222, .022), (a, .170, r - .001), (a, .108, r), (a + 3 * q, .058, r - .008), (a + sw_ * q, y, r - .003)], w, tips=T1(.90, .005, 0, .55) if i % 2 else T2(.90, .005, 0, .55))
def nape(h, L=-.075, As=(112, 146, 180, 214, 248)):   # えり足
    for i, a in enumerate(As): h.clump([(a, .12, .005), (a, .05, .004), (a, .0, .002), (a + 5, L + .016 * abs(np.cos(np.radians(a - 90))) , .007)], .034, tips=[(-1, 1, .55, 1., 0, 0)], dark=True)
def sidelock(h, q, L=-.056, w=.026, az=74, r=.028, tip=54, inn=.002, k=.88, mid=None): h.clump([(q * 150, .2405, .014), (q * (az - 10), .226, .024), (q * (az - 2), .180, r + .003), (q * az, .115, r), (q * (az - 3), .045, r - .006), (q * (az - 9), min(-.010, L * .4), r - .012), (q * tip, L, inn)], w, n=22, tips=[(-1, .1, .60, 1. if q > 0 else k, -.003, 0), (.1, 1, .56, k if q > 0 else 1., .003, 0)])
def blade(h, pts, w, ts=.55, th=.20, n=22, prof=None, **k): h.clump(pts, w, th, n, [(-1, 1, ts, 1., 0, 0)], prof or [(0, .28), (.25, .75), (.5, 1), (1, 1)], **k)   # 先が1つにとがる束
def sides(h, q, L=-.050, r=.026, w=.0215, tip=50, back_=True, inn=.002):   # 顔の横：ほおにかかる束、耳の前の長い束、耳の後ろの束
    blade(h, [(q * 150, .2405, .010), (q * 56, .222, .020), (q * 60, .175, r + .002), (q * 61, .120, r), (q * 58, .070, r - .006), (q * 51, .030, r - .013), (q * 43, .012, .003)], w * .80, .52)
    blade(h, [(q * 150, .2405, .010), (q * 66, .224, .021), (q * 74, .175, r + .001), (q * 75, .110, r), (q * 72, .045, r - .004), (q * 66, L * .35, r - .010), (q * tip, L, inn)], w * 1.12, .50)
    if back_: blade(h, [(178, .2405, .010), (q * 90, .226, .021), (q * 92, .175, r), (q * 91, .110, r + .001), (q * 89, .045, r - .003), (q * 86, .000, r - .008), (q * 80, L - .008, r + .002)], w * 1.25, .52)
def bob(h, L=-.028, r=.034, As=(108, 134, 158, 180, 202, 226, 252), w=.036, flick=.012, dy=.012, seed=7):   # 後ろの丸い短い髪：下でしぼみ、毛先が軽くはねる
    R = np.random.default_rng(seed)
    for i, a in enumerate(As): q = 1 if a < 180 else -1; s_ = R.choice([-1, 1]); y = L - dy * (i % 2) - R.uniform(0, .006); blade(h, [(178, .2405, .010), (a, .2340, .020), (a, .200, r - .003), (a, .150, r), (a, .095, r - .002), (a, .045, max(r - .012, .020)), (a + 2 * s_, .008, max(r - .020, .0165)), (a + 7 * s_, y, max(r - .022, .010) + flick)], w, .62, .15)
    for i, a in enumerate((120, 147, 171, 193, 215, 240)): s_ = R.choice([-1, 1]); y = .014 + R.uniform(-.012, .012); blade(h, [(178, .2395, .012), (a, .2300, .024), (a, .195, r + .003), (a, .140, r + .005), (a, .085, r + .001), (a + 3 * s_, .045, r - .006), (a + 11 * s_, y, r - .006 + flick * .6)], w * .72, .55, .18)
def wisps(h, A, seed=3, w=.0040):   # 前髪や横髪の上にかかる、細い後れ毛
    R = np.random.default_rng(seed)
    for a1, a2, y, r in A: y = max(y, .112); blade(h, [(a1 * .5, .236, .018), (a1, .200, r + .004), (a1 + (a2 - a1) * .4, .200 + (y - .200) * .45, r + .005), (a2, y, r - .004)], w * R.uniform(.8, 1.3), .30, .4, 18, [(0, .5), (.4, 1), (1, .9)], lw_=.25)
def ahoge(h, k=1., s=1, L=1.): h.clump(arc3([-.004, CHIN + .240, .004], [(0, 0, 0), (.004 * s, .016 * k, .002), (.016 * s, .031 * k, .001), (.036 * s, .036 * k, -.004), (.056 * s * L, .027 * k, -.010), (.068 * s * L, .010 * k, -.014)]), .0050, th=.5, n=22, kn=.2, xyz=True, up=(0, 0, 1), sway=.3, dark=False)
def over(h, As, y=.02, r=.040, w=.0095, seed=1, out=.014, sw=9, top=.226):   # 上に重なる細い束：太さも長さもばらばらで、毛先は外へはねる（これがないと、頭がヘルメットに見える）
    R = np.random.default_rng(seed)
    for i, a in enumerate(As): q = 1 if R.random() < .5 else -1; y_ = y + R.uniform(-.022, .030); k = R.uniform(.55, 1.5); blade(h, [(a - 5 * q, top, .022), (a - 2 * q, .196, r - .005), (a, .145, r), (a + 2 * q, lerp_(.145, y_, .5), r + .001), (a + sw * .5 * q, y_ + .026, r - .001), (a + sw * q, y_, r + out * R.uniform(.5, 1.2))], w * k, R.uniform(.25, .45), .30, 20, [(0, .15), (.30, .8), (.6, 1), (1, .9)], sway=.6)
def stray(h, q, P, n=4, w=.0052, r=.07, seed=3, wave=.03, xw=1.1): tail(h, q, P, w=w, k=n, r=r, seed=seed, n=26, wave=wave, xw=xw, th=.5)   # 結んだ髪からこぼれる細い毛
def tail(h, q, pts, w=.030, k=6, r=.022, seed=0, n=24, wave=.0, th=.34, xw=1.):   # 結んだ長い髪。pts=中心の道筋（座標）
    P = np.array(pts, float); m = len(P); R = np.random.default_rng(seed)
    for i in range(k):
        a = i / k * 6.283 + .4; t = np.linspace(0, 1, m); env = np.sin(np.clip(t ** .80 * 1.02 + .05, 0, 1) * np.pi) ** .85; o = np.stack([np.cos(a) * r * env * xw, 0 * t, np.sin(a) * r * env], 1) + np.stack([np.sin(t * 7 + i * 1.7) * wave * t, 0 * t, np.cos(t * 6 + i * 2.1) * wave * t * .7], 1); C = P + o; L = 1 - .16 * ((i * 2) % 3) / 2; C[-1] = C[-2] + (C[-1] - C[-2]) * (L * 1.0 - .12); u = np.array([np.cos(a), .0, np.sin(a)]); h.clump(C, w, th, n, [(-1, .1, .70, 1., -.004, .0), (.1, 1, .64, .93, .005, 0)] if i % 2 else [(-1, -.1, .66, .94, -.005, 0), (-.1, 1, .72, 1., .004, 0)], [(0, .30), (.12, .82), (.34, 1.), (.66, .78), (.88, .52), (1, .36)], xyz=True, kn=.35, sway=1., up=u)

def H_hayate(b):  # 蜂蜜色の、外へはねる短い髪。右の高い所で小さく結ぶ
    D = dict(skin=skin('warm'), face=dict(w=0.945, jaw=0.96, chin=0.97, ex=0.0384, ew=0.0192, eh=0.0168, ey=0.0726), blush=.8, mouth=[(-.95, .02), (-.5, -.14), (0, -.14), (.5, .00), (.98, .26)], fang=.56, mouthw=1.02,
        eye=dict(shape='tsuri', dark='#8a4218', main='#e8a038', glow='#ffe6a8', hue='#ffc24a', line='#43232c', browc='#9a6f3c', lash=1.05, brow=[(-1.0, 1.52), (-.4, 1.72), (.3, 1.90), (1.15, 1.92)], browk=1.2), hair=dict(root='#c89a6e', main='#e8cdae', tip='#ecbfa8', inner='#cf9f78', line='#8a5838', tipat=.86, bv=.80))
    face(b, D); eyes(b, D); h = Hair(b, D, 3); h.cap(CAP); crown(h); fringe_under(h, .100, .040)
    # 分け目は少し左。右へ大きく流れる束、真ん中の束、左へ払う束
    h.fr(20, 15, .074, .0235, 2, r=.0265); h.fr(38, 41, .062, .0235, 6, r=.0262); h.fr(7, 1, .066, .0200, -2, r=.0280, bow=2); h.fr(29, 28, .070, .0140, 4, r=.0290, ts=.66); h.fr(-6, -11, .080, .0190, -8, r=.0265)
    h.fr(-26, -52, .050, .0240, -12, r=.0290, bow=-5, ts=.62); h.fr(-18, -27, .092, .0170, -10, r=.0262, bow=-3)
    for q in (1, -1): sides(h, q)
    bob(h, r=.028); nape(h, -.066); ahoge(h); layers(h, (96, 122, 148, 178, 206, 234), (.052, .022, .072, .036), .0200, 5, -.018); over(h, (84, 101, 118, 133, 149, 166, 181, 197, 214, 231, 246, 262, 277), .006, .0300, .0080, 11, .012, 10)
    wisps(h, [(12, 8, .060, .031), (-12, -20, .072, .031), (34, 44, .040, .031), (-34, -50, .030, .032)])
    q = h.at(122, .182, .034); d = norm(q - HC + [0, .0, 0])   # 右うしろの、短い結び髪
    tail(h, q, [q, q + d * .026 + [0, .006, 0], q + d * .046 + [0, -.018, .002], q + d * .054 + [0, -.065, .006], q + d * .050 + [.002, -.115, .008], q + d * .066 + [.008, -.165, .014]], w=.0165, k=7, r=.014, seed=1, n=26, th=.42, wave=.008)
    return D, h, q, d
def H_hayate2(b):  # 夕焼け色の長い一つ結び。前髪は軽く、左右に細い束
    D = dict(skin=skin('warm'), face=dict(w=0.955, jaw=0.98, chin=1.02, cheek=1.02, ex=0.039, ew=0.019, eh=0.0167, ey=0.0714, ny=0.0507, my=0.0258), blush=1.25, mopen=1, joyw=.86, mouthw=.92, joy=('small', [(-.80, .26), (-.40, .16), (0, .13), (.40, .16), (.80, .26), (.58, -.26), (.26, -.56), (0, -.62), (-.26, -.56), (-.58, -.26), (-.80, .26)]), dots=[(.029, .0560, .00080), (.0350, .0535, .0009), (.0405, .0565, .00075), (.0450, .0538, .00085)], dotc='#d98a62', dotal=.62,
        eye=dict(shape='maru', spark=1, dark='#0f5244', main='#35b088', glow='#cdf0c0', hue='#7ff0b0', line='#4a1f1c', browc='#9a5238', brow=[(-.72, 1.90), (-.25, 2.16), (.35, 2.20), (.92, 1.98)], browk=1.25), hair=dict(root='#8a4534', main='#c27358', tip='#e6a884', inner='#8c4a40', line='#6a2a1e', tipat=.70, bv=.80))
    face(b, D); eyes(b, D); h = Hair(b, D, 12); h.cap([(0, .170), (30, .164), (55, .140), (72, .108), (95, .078), (125, .046), (180, .020)], .013); S = h.split
    fringe_under(h, .104, .040)
    # 分け目は右寄り。左へ長く流れる前髪と、右へ払う束
    h.fr(-10, -20, .070, .0235, 6, r=.0275, bow=-2); h.fr(-28, -40, .066, .0225, 2, r=.0265, bow=-3); h.fr(6, -3, .070, .0190, 9, r=.0285); h.fr(-19, -29, .076, .0130, 4, r=.0300, ts=.62)
    h.fr(20, 32, .086, .0190, 13, r=.0275, bow=2); h.fr(32, 53, .052, .0230, 15, r=.0290, bow=5, ts=.60); h.fr(-42, -58, .040, .0180, -8, r=.0262, bow=-3, ts=.58)
    q = h.at(180, .216, .030)
    def flow_(p0, bul, n_=7):   # 生えぎわから結び目まで、頭の丸みに沿う道筋
        a, c = p0 - HC, q - HC; ra, rc = np.linalg.norm(a), np.linalg.norm(c); a, c = a / ra, c / rc; w_ = np.arccos(np.clip(a @ c, -1, 1)); t = np.linspace(0, 1, n_)[:, None]; return list(HC + (a * np.sin((1 - t) * w_) + c * np.sin(t * w_)) / np.sin(w_) * (ra + (rc - ra) * t + bul * np.sin(t * np.pi) ** .7))
    for i, a in enumerate(np.linspace(54, 306, 15)): e = a if a < 180 else 360 - a; y0 = np.interp(e, [56, 70, 84, 100, 125, 180], [.146, .106, .088, .070, .042, .014]); h.clump(flow_(h.at(a, y0, .004), .016), .0330, th=.16, n=18, tips=[(-1, 1, .86, 1., 0, 0)], prof=[(0, .06), (.05, .45), (.16, .92), (.45, 1), (.85, .55), (1, .4)], xyz=True, vr=(.55, .05), sway=0)   # 結び目へ集まる流れ
    for i, a in enumerate((-58, -36, -13, 13, 36, 58)): h.clump(flow_(h.at(a, .205, .014), .016), .0330, th=.15, n=18, tips=[(-1, 1, .88, 1., 0, 0)], prof=[(0, .5), (.2, .95), (.7, .8), (1, .4)], xyz=True, vr=(.5, .05), sway=0)
    for i, a in enumerate((-44, -27, -14, -3, 9, 20, 31, 46)): h.clump(flow_(h.at(a, .206 - .007 * (i % 3), .0235), .0185), .0090 + .005 * (i % 2), th=.20, n=20, tips=[(-1, 1, .80, 1., 0, 0)], prof=[(0, .01), (.22, .50), (.50, 1), (.8, .7), (1, .4)], xyz=True, vr=(.5, .05), sway=0)   # 前髪の付け根の段差をかくす、後ろへ流れる細い束
    for z in (1, -1): blade(h, [(z * 50, .222, .016), (z * 62, .170, .024), (z * 66, .105, .022), (z * 64, .045, .017), (z * 58, -.020, .011), (z * 50, -.092, .004)], .0150, .45, .26); blade(h, [(z * 70, .180, .016), (z * 75, .120, .021), (z * 74, .060, .018), (z * 70, .005, .014), (z * 64, -.040, .012)], .0110, .42, .26)
    for z in (1, -1): h.clump([(z * 46, .214, .018), (z * 60, .176, .024), (z * 74, .138, .025), (z * 90, .104, .022), (z * 106, .078, .020)], .0240, th=.16, n=18, tips=[(-1, 1, .80, 1., 0, 0)], prof=[(0, .4), (.3, 1), (.7, 1), (1, .6)], vr=(0, .6), sway=0)   # こめかみから耳の上を通って後ろへ流す束（耳の前のすき間をふさぐ）
    for z in (1, -1): blade(h, [(z * 58, .208, .020), (z * 74, .168, .031), (z * 85, .122, .033), (z * 88, .080, .029), (z * 85, .040, .026), (z * 80, .010, .030)], .0150, .42, .26); blade(h, [(z * 66, .196, .021), (z * 84, .150, .031), (z * 95, .105, .031), (z * 98, .065, .028), (z * 94, .030, .032)], .0105, .40, .28)   # 耳の上にかかる束（こめかみの流れの下の切れ目をかくす）
    for i, a in enumerate((128, 150, 172, 188, 210, 232)): h.clump([(a, .125, .006), (a, .075, .009), (a, .030, .010), (a + 3 * (-1) ** i, -.002, .010), (a + 8 * (-1) ** i, -.036 - .012 * (i % 2), .016)], .0150, th=.3, tips=[(-1, 1, .30, 1., 0, 0)])   # えり足の後れ毛
    for z in (1, -1): blade(h, [(z * 88, .165, .026), (z * 98, .125, .031), (z * 105, .080, .029), (z * 107, .035, .022), (z * 103, -.010, .017), (z * 97, -.055, .020)], .0190, .46, .22)   # 耳の後ろへ落ちる束（えり足の根もとをかくす）
    d = norm(np.array([0, .50, .85])); tail(h, q, [q, q + d * .032 + [0, .006, 0], q + d * .060 + [0, -.010, .006], q + [.003, -.090, .078], q + [-.014, -.220, .086], q + [.012, -.350, .078], q + [-.010, -.470, .092], q + [.022, -.590, .104]], w=.0290, k=8, r=.029, seed=2, n=40, wave=.016, xw=1.05); tail(h, q, [q, q + d * .036 + [0, .008, 0], q + d * .068 + [0, -.006, .008], q + [.008, -.100, .092], q + [-.018, -.240, .104], q + [.018, -.360, .096], q + [-.016, -.490, .120]], w=.0105, k=4, r=.034, seed=8, n=30, wave=.018, xw=1.1); stray(h, q, [q, q + d * .040 + [0, .010, 0], q + d * .072 + [0, -.008, .010], q + [-.014, -.110, .098], q + [.020, -.220, .100], q + [-.018, -.340, .102], q + [.026, -.450, .118]], 3, .0060, .036, 31, .008); ahoge(h, .8, -1); wisps(h, [(-4, -12, .058, .032), (26, 40, .050, .032), (-36, -48, .040, .031)])
    b.hch = [[q + d * .048, q + [0, -.095, .079], q + [0, -.300, .081], q + [.010, -.560, .101]]]; return D, h, q, d
def H_mihari(b):  # 藤色の長い髪を、低い位置で二つに結ぶ。毛先はゆるく波打つ
    D = dict(skin=skin('fair'), face=dict(w=0.95, jaw=0.97, chin=0.96, ex=0.0386, ew=0.0196, eh=0.0168, ey=0.072), joy=('small', [(-.52, .22), (0, .14), (.52, .22), (.40, -.22), (0, -.46), (-.40, -.22), (-.52, .22)]), blush=1.1, mouth=[(-.74, .18), (-.38, -.06), (0, -.14), (.38, -.06), (.74, .18)], mouthw=.92, dot1=1, dots=[(-.0500, .0555, .0012)], dotc='#5a3a44', dotal=.95, lip='#ff9fb0',
        eye=dict(shape='tare', dark='#3c2a8a', main='#8a70e2', glow='#f0c8ee', hue='#b8a0ff', line='#38224c', browc='#8f7cc0', lash=.95, brow=[(-1.0, 2.02), (-.4, 2.10), (.35, 1.92), (1.25, 1.46)], browk=.72), hair=dict(root='#8f88c2', main='#c6bfe9', tip='#98a2de', inner='#7d70b8', line='#5c5292', tipat=.66, bv=.82))
    face(b, D); eyes(b, D); h = Hair(b, D, 21); h.cap(CAP[:-2] + [(125, .035), (180, -.004)]); fringe_under(h, .100, .040); crown(h, .04)
    h.fr(2, 0, .066, .0225, 0, r=.0275); h.fr(17, 17, .080, .0190, 6, r=.0262); h.fr(-14, -15, .084, .0190, -5, r=.0262); h.fr(9, 9, .074, .0120, 3, r=.0292, ts=.64)
    h.fr(30, 36, .068, .0210, 10, r=.0272, bow=2); h.fr(-28, -35, .070, .0210, -10, r=.0272, bow=-2); h.fr(43, 53, .044, .0205, 15, r=.0268, bow=3, ts=.60); h.fr(-42, -53, .044, .0205, -15, r=.0268, bow=-3, ts=.60)
    out_ = []
    for z in (1, -1):
        sides(h, z, -.125, .0255, .0205, 54, back_=False, inn=.010)
        for i, a in enumerate((92, 112, 134, 156, 176)): h.clump([(178, .241, .012), (z * a, .232, .022), (z * a, .195, .029), (z * lerp_(a, 122, .18), .130, .029), (z * lerp_(a, 122, .55), .070, .024), (z * 122, .024, .022)], .0330, th=.18, tips=[(-1, 1, .90, 1., 0, 0)], prof=[(0, .3), (.3, .9), (.6, .9), (1, .42)], vr=(0, .55), sway=0, n=18)
        h.clump([(z * 183, .205, .0255), (z * 179, .150, .0280), (z * 168, .095, .0270), (z * 148, .054, .0250), (z * 122, .026, .0230)], .0300, th=.17, tips=[(-1, 1, .90, 1., 0, 0)], prof=[(0, .5), (.35, 1), (.7, .8), (1, .42)], vr=(0, .55), sway=0, n=18)
        h.clump([(z * 185, .135, .0240), (z * 178, .088, .0245), (z * 162, .052, .0235), (z * 142, .032, .0215), (z * 122, .018, .0210)], .0270, th=.17, tips=[(-1, 1, .90, 1., 0, 0)], prof=[(0, .6), (.35, 1), (.7, .8), (1, .45)], vr=(0, .55), sway=0, n=18)   # 後ろの真ん中で左右に分け、結び目へ流す
        h.clump([(z * 176, .150, .020), (z * 172, .100, .022), (z * 160, .055, .018), (z * 140, .024, .016), (z * 122, .018, .020)], .030, th=.14, tips=[(-1, 1, .85, 1., 0, 0)], sway=0, vr=(.1, .6)); q = h.at(122 * z, .022, .024); tail(h, q, [q, q + [z * .014, -.026, .020], q + [z * .040, -.078, .058], q + [z * .056, -.190, .092], q + [z * .060, -.310, .100], q + [z * .078, -.440, .080], q + [z * .060, -.540, .084], q + [z * .088, -.630, .068]], w=.0280, k=7, r=.024, seed=5 if z > 0 else 9, n=40, wave=.014); tail(h, q, [q, q + [z * .018, -.026, .020], q + [z * .052, -.086, .056], q + [z * .072, -.200, .084], q + [z * .072, -.320, .090], q + [z * .086, -.450, .066]], w=.0140, k=2, r=.018, seed=15 if z > 0 else 19, n=30, wave=.010); stray(h, q, [q, q + [z * .018, -.030, .022], q + [z * .052, -.100, .066], q + [z * .070, -.220, .100], q + [z * .066, -.350, .094], q + [z * .090, -.490, .078]], 4, .0048, .028, 41 if z > 0 else 47); out_.append(q)
    for z in (1, -1):   # 耳の後ろのすき間をふさぐ束と、うなじの生えぎわ
        h.clump([(178, .2405, .010), (z * 84, .230, .017), (z * 85, .180, .024), (z * 88, .125, .024), (z * 100, .068, .020), (z * 120, .022, .018)], .0300, th=.16, tips=[(-1, 1, .92, 1., 0, 0)], prof=[(0, .3), (.3, .9), (.7, .8), (1, .40)], vr=(0, .55), sway=0, n=20)
        h.clump([(z * 183, .040, .012), (z * 172, .014, .012), (z * 154, .000, .011), (z * 136, .000, .013), (z * 122, .010, .018)], .024, th=.14, tips=[(-1, 1, .85, 1., 0, 0)], sway=0, vr=(.2, .6))
    b.hch = [[q, q + [z * .048, -.130, .078], q + [z * .063, -.330, .098], q + [z * .074, -.570, .078]] for q, z in zip(out_, (1, -1))]; ahoge(h, .7, 1, .8); wisps(h, [(4, 5, .054, .031), (-20, -24, .062, .031), (24, 30, .060, .031)]); return D, h, out_, None
def layers(h, A, ye, w=.0225, seed=1, r=.0):   # 段を入れた髪：頭のなかほどで毛先が浮く、幅広の束。短い髪の後ろ姿が、つるっとした半球に見えないように
    r_ = np.random.RandomState(seed)
    for i, a in enumerate(A): q = (-1) ** i; e = ye[i % len(ye)]; d = r_.uniform(-4, 4); blade(h, [(a + d, .212, .026 + r), (a + d + 1 * q, .165, .041 + r), (a + d + 3 * q, e + .050, .048 + r), (a + d + 5.5 * q, e + .014, .050 + r), (a + d + 9 * q, e - .014, .055 + r)], w * r_.uniform(.85, 1.15), .50, .24)
def H_mihari2(b):  # 若草色の、ふわふわ丸い短い髪
    D = dict(skin=skin('fair'), face=dict(w=0.965, jaw=1.0, chin=1.06, cheek=1.02, ex=0.0392, ew=0.0194, eh=0.0176, ey=0.0708, ny=0.0503, my=0.0262), joyeye=.42, joy=('line', [(-.78, .24), (-.56, -.02), (-.2, -.16), (.2, -.16), (.56, -.02), (.78, .24)]), blush=1.0, mouth=[(-.50, .08), (-.24, -.06), (0, -.09), (.24, -.06), (.50, .08)], mouthw=.86,
        eye=dict(shape='jito', dark='#77481a', main='#d9a53c', glow='#fbefb8', hue='#ffd070', line='#3a2f22', browc='#748a70', lash=1.15, brow=[(-.42, 1.66), (-.1, 1.76), (.25, 1.74), (.52, 1.60)], browk=2.1, browt=[(0, .030), (.3, .052), (.7, .050), (1, .026)]), hair=dict(root='#728c7c', main='#a9c0b0', tip='#dde2c8', inner='#94ac9a', line='#55705c', tipat=.80))
    face(b, D); eyes(b, D); h = Hair(b, D, 33); h.cap(CAP); crown(h); fringe_under(h, .100, .040)
    h.fr(-6, -16, .072, .0225, 2, r=.0310, bow=-4, curl=.012); h.fr(10, 2, .078, .0200, 6, r=.0300, bow=4, curl=.012); h.fr(-24, -38, .062, .0225, -4, r=.0305, bow=-4, curl=.012); h.fr(24, 34, .068, .0225, 10, r=.0305, bow=-3, curl=.012); h.fr(3, -5, .082, .0120, 4, r=.0330, ts=.60, curl=.014)
    h.fr(40, 55, .044, .0220, 15, r=.0300, bow=5, curl=.010, ts=.60); h.fr(-40, -56, .042, .0220, -12, r=.0300, bow=-5, curl=.010, ts=.60)
    for z in (1, -1):
        blade(h, [(z * 150, .2405, .012), (z * 62, .226, .026), (z * 70, .178, .028), (z * 72, .115, .029), (z * 69, .055, .024), (z * 60, .004, .015), (z * 46, -.026, .004)], .0225, .60, .22); blade(h, [(z * 150, .2405, .012), (z * 82, .224, .028), (z * 90, .175, .029), (z * 92, .110, .031), (z * 90, .050, .026), (z * 84, .004, .017), (z * 72, -.032, .010)], .0260, .60, .22); blade(h, [(z * 74, .150, .030), (z * 80, .095, .033), (z * 80, .045, .029), (z * 72, .010, .026), (z * 64, .004, .031)], .0105, .40, .28)
    bob(h, -.026, .033, flick=.019, dy=.014, w=.033, seed=4); over(h, (88, 104, 121, 137, 152, 168, 184, 199, 216, 233, 250, 268), .014, .0370, .0084, 5, .011, 11)
    for i, a in enumerate((112, 140, 168, 200, 228, 250)): q = (-1) ** i; blade(h, [(a, .150, .033), (a, .095, .036), (a + 3 * q, .045, .031), (a + 6 * q, .000, .027), (a + 9 * q, -.040, .027)], .0145, .42, .26)
    layers(h, (98, 126, 150, 176, 205, 232, 260), (.066, .030, .082, .044), .0205, 7, -.012)
    wisps(h, [(-2, -12, .056, .035), (18, 26, .056, .035), (-32, -46, .044, .034)]); nape(h, -.050); ahoge(h, 1.0, 1, 1.); ahoge(h, .7, -1, .7); return D, h, None, None
C_ = lambda a, k: 180 + (a - 180) * k   # 背中の真ん中へ寄せる
def H_iwato(b):  # 黒くまっすぐな長い髪。ほおの横で切りそろえた姫カット
    D = dict(skin=skin('fair'), face=dict(w=0.935, jaw=0.95, chin=0.93, ex=0.0378, ew=0.019, eh=0.0172, ey=0.0722, ny=0.0515, my=0.0276), joyeye=.30, joy=('line', [(-.86, .30), (-.42, -.10), (0, -.20), (.42, -.10), (.86, .30)]), blush=.35, mouth=[(-.85, .16), (-.42, -.05), (0, -.10), (.42, -.05), (.85, .16)], mouthw=.88, lip='#e2606e', shadow=('#e8566a', .36),
        eye=dict(shape='kire', dark='#560f2c', main='#d6405c', glow='#ffc4ac', hue='#ff7a80', line='#201624', browc='#2a2038', lash=1.05, brow=[(-1.0, 1.46), (-.4, 1.60), (.4, 1.64), (1.3, 1.44)], browk=.78), hair=dict(root='#2e2950', main='#4c447c', tip='#7e5296', inner='#5a3a72', line='#17122c', tipat=.74, bv=.66))
    face(b, D); eyes(b, D); h = Hair(b, D, 44); h.cap(CAP); fringe_under(h, .100, .042); h.clump([(178, .241, .012), (180, .233, .022), (180, .180, .034), (180, .100, .038), (180, .000, .045), (180, -.120, .072), (180, -.240, .084), (180, -.330, .084)], .078, th=.10, n=26, tips=h.split(3, .72, .16, .006), kn=.8)
    for i, (a, w_) in enumerate(((0, .0150), (13, .0150), (-13, .0150), (26, .0150), (-26, .0150), (38, .0140), (-38, .0140))): h.fr(a, a * 1.02, .089 - .0025 * (i % 3), w_, a * .55, r=.0268 + .0010 * (i % 2), ts=.965, curl=.0095, th=.16)   # 切りそろえた前髪
    for a in (7, -19, 32): h.fr(a, a * 1.02, .086, .0075, a * .55, r=.0288, ts=.93, curl=.0115, th=.16)
    for z in (1, -1):
        for a, w_, y_ in ((50, .0150, -.016), (59, .0150, -.021)): h.clump([(z * a * .7, .228, .014), (z * a, .190, .026), (z * (a + 2), .125, .0265), (z * (a + 1), .060, .021), (z * a, .012, .015), (z * (a - 2), y_, .011)], w_, th=.18, n=20, tips=[(-1, 1, .90, 1., 0, 0)], prof=[(0, .4), (.4, .95), (1, 1)])   # ほおの横で切りそろえた束
        blade(h, [(z * 150, .2405, .010), (z * 70, .224, .021), (z * 78, .175, .027), (z * 79, .110, .026), (z * 75, .045, .027), (z * 71, -.060, .034), (z * 70, -.190, .051), (z * 64, -.340, .057)], .0200, .66, .18, 26)
    for i, a in enumerate(np.linspace(116, 244, 8)): h.clump([(178, .2410, .012), (a, .2350, .023), (a, .195, .030), (a, .130, .031), (a, .040, .030), (C_(a, .95), -.07, .047), (C_(a, .88), -.16, .064), (C_(a, .80), -.27, .066), (C_(a, .72) + 1.5 * (-1) ** i, -.43, .062), (C_(a, .62) + 2 * (-1) ** i, -.58 - .035 * (i % 2), .062)], .0360, th=.14, n=26, tips=[(-1, .1, .74, .95 + .05 * (i % 2), -.010, 0), (.1, 1, .78, 1. - .05 * (i % 2), .010, 0)])
    for i, a in enumerate((132, 150, 170, 190, 210, 228)): q = (-1) ** i; h.clump([(178, .2410, .014), (a, .2350, .027), (a, .190, .032), (a, .110, .033), (a + 1 * q, .000, .037), (C_(a, .92) - 1 * q, -.13, .062), (C_(a, .84) + 2 * q, -.27, .076), (C_(a, .76) - 1 * q, -.40, .072), (C_(a, .68) + 4 * q, -.54 - .05 * (i % 3), .084)], .0145, th=.24, n=30, tips=[(-1, 1, .55, 1., .012 * q, .010)])   # 上に重なる、ゆるく流れる束
    for i, a in enumerate((108, 124, 141, 159, 176, 192, 207, 222, 239, 254)): q = (-1) ** i; h.clump([(a, .222, .024), (a + 1 * q, .185, .032), (a - 1 * q, .100, .035), (a + 1 * q, .000, .041), (C_(a, .92) - 1 * q, -.120, .068), (C_(a, .84) + 2 * q, -.240 - .03 * (i % 4), .078), (C_(a, .78), -.330 - .05 * (i % 3), .082)], .0052 + .0030 * (i % 3), th=.34, n=28, tips=[(-1, 1, .35, 1., .010 * q, .008)], prof=[(0, .2), (.3, .8), (.6, 1), (1, .9)])   # 細い束：長さをそろえない
    for i, a in enumerate((122, 142, 163, 184, 204, 224, 242)): q = (-1) ** i; e = -.085 - .062 * ((i * 2) % 3); blade(h, [(178, .2410, .014), (a, .232, .027), (a, .180, .037), (a, .100, .040), (a + q, .010, .047), (a - q, e + .060, .060 - .11 * (e + .06)), (a + 5 * q, e, .076 - .11 * e)], .0235, .46, .24, 28)   # 長さの違う段：まっすぐな長い髪が、1枚の幕に見えないように
    for z in (1, -1): h.clump([(178, .2405, .010), (z * 92, .230, .016), (z * 94, .190, .025), (z * 95, .125, .026), (z * 96, .040, .027), (z * 103, -.07, .040), (z * 113, -.17, .052), (z * 124, -.30, .056), (z * 134, -.44, .056)], .0280, th=.15, n=30, tips=[(-1, .1, .78, 1., -.006, 0), (.1, 1, .74, .95, .006, 0)])   # 耳をかくす束
    for z in (1, -1): h.clump([(178, .2410, .013), (z * 106, .233, .024), (z * 107, .190, .0315), (z * 108, .125, .0325), (z * 109, .040, .033), (z * 112, -.07, .046), (z * 120, -.18, .058)], .0300, th=.15, n=26, tips=[(-1, 1, .60, 1., 0, 0)])   # 横と後ろの境目のすき間をふさぐ束
    b.hch = [[h.at(C_(a, c), y, r) for y, r, c in ((.045, .030, 1), (-.150, .063, .88), (-.350, .066, .76), (-.600, .066, .62))] for a in (135, 180, 225)] + [[h.at(z * a, y, r) for a, y, r in ((75, .045, .027), (71, -.075, .038), (71, -.195, .056), (66, -.325, .064))] for z in (1, -1)]; return D, h, None, None
def H_iwato2(b):  # 桃色のふわふわの髪。二つのおだんごと、内巻きの波
    D = dict(skin=skin('fair'), face=dict(w=0.965, jaw=0.995, chin=1.02, cheek=1.02, ex=0.0394, ew=0.0198, eh=0.017, ey=0.0704, ny=0.0497, my=0.0256), blush=1.7, hatch=1, joy=('small', [(-.80, .30), (-.42, .02), (0, .20), (.42, .02), (.80, .30), (.52, -.30), (0, -.62), (-.52, -.30), (-.80, .30)]), mouth=[(-.80, .26), (-.42, -.12), (0, .06), (.42, -.12), (.80, .26)], mouthw=.86,
        eye=dict(shape='koi', heart=1, dark='#1c468c', main='#4f9fe6', glow='#cdf2f0', hue='#7ad0ff', line='#4e2438', browc='#bd8492', brow=[(-.80, 2.16), (-.3, 2.12), (.25, 1.98), (.80, 1.72)], browk=1.05), hair=dict(root='#b87c88', main='#e3b2b8', tip='#c8a8da', inner='#c8929e', line='#94565f', tipat=.78, bv=.80))
    face(b, D); eyes(b, D); h = Hair(b, D, 55); h.cap(CAP); crown(h); fringe_under(h, .100, .040)
    h.fr(-4, -14, .070, .0235, 8, r=.0290, bow=-4, curl=.010); h.fr(-20, -34, .066, .0225, 4, r=.0282, bow=-4, curl=.010); h.fr(10, 4, .080, .0185, 12, r=.0290, curl=.010); h.fr(-12, -23, .076, .0130, 6, r=.0315, ts=.60, curl=.012)
    h.fr(25, 38, .070, .0215, 16, r=.0288, bow=-3, curl=.010); h.fr(39, 55, .044, .0210, 18, r=.0282, bow=4, ts=.60); h.fr(-38, -56, .042, .0210, -4, r=.0282, bow=-4, ts=.60)
    def curl_(z, a, pts, w, k, ts=.60):   # つむじから落ちて、下で波打つ束。pts=耳から下の（角度のずれ, 高さ, 浮き）
        h.clump([(z * 150 if a < 95 else 178, .2405, .012), (z * (a - 5), .226, .022), (z * a, .180, .031), (z * a, .118, .033), (z * a, .055, .028)] + [(z * (a + d * 1.25), y, r) for d, y, r in pts], w, n=42, th=.20, tips=[(-1, .3, ts + .06, 1., -.004, 0), (.3, 1, ts, .92, .008, 0)] if k else [(-1, -.3, ts, .92, -.008, 0), (-.3, 1, ts + .06, 1., .004, 0)])
    for z in (1, -1):
        curl_(z, 66, [(-3, .000, .022), (-8, -.050, .034), (-13, -.105, .060), (-20, -.160, .082), (-17, -.215, .096)], .0215, z > 0); blade(h, [(z * 62, .160, .030), (z * 61, .095, .028), (z * 57, .035, .022), (z * 49, -.015, .014), (z * 47, -.060, .024)], .0100, .4, .3)
        curl_(z, 86, [(0, .005, .022), (0, -.016, .023), (-1, -.034, .025), (-2, -.050, .028)], .0290, z < 0)
    for i, a in enumerate((106, 128, 152)):
        for z in (1, -1): k = (i + (z > 0)) % 2; e_ = .014 * (a < 140); g_ = 1. * (a < 110); curl_(z, a, [(4 * g_, .000, .042 + e_ * .5), (2 - 4 * k + 12 * g_, -.050, .072 + e_), (-3 + 6 * k + 18 * g_, -.105, .096 + e_), (3 - 6 * k + 22 * g_, -.165 - .012 * k, .106 + e_), (5 - 9 * k + 24 * g_, -.215 - .015 * k, .114 + e_)], .0290, k)
    curl_(1, 178, [(0, .000, .042), (-3, -.050, .074), (3, -.110, .097), (-3, -.180, .106), (4, -.235, .114)], .0300, 1); [h.clump([(178, .2405, .012), (a, .226, .018), (a, .150, .026), (a, .055, .024), (a, .000, .034), (a, -.055, .072), (a, -.085, .092)], .0300, th=.14, n=24, tips=[(-1, 1, .8, 1., 0, 0)]) for a in (140, 165, 192, 220)]   # えり足のすき間をうめる、下の段
    wisps(h, [(0, -8, .056, .033), (20, 30, .058, .033), (-30, -46, .040, .032)])
    for z in (1, -1): q = h.at(96 * z, .150, .030); tail(h, q, [q, q + [z * .024, -.036, .014], q + [z * .044, -.125, .044], q + [z * .050, -.235, .092], q + [z * .056, -.350, .128], q + [z * .042, -.455, .122], q + [z * .060, -.535, .108]], w=.0175, k=6, r=.018, seed=21 if z > 0 else 25, n=46, wave=.010); stray(h, q, [q, q + [z * .028, -.040, .014], q + [z * .050, -.135, .052], q + [z * .054, -.250, .104], q + [z * .064, -.365, .134], q + [z * .048, -.470, .124]], 3, .0046, .024, 51 if z > 0 else 57)
    b.hch = [[h.at(96 * z, .150, .030) + np.array(v) * [z, 1, 1] for v in ((.024, -.036, .014), (.047, -.170, .064), (.055, -.335, .124), (.053, -.505, .115))] for z in (1, -1)] + [[h.at(180, y, r) for y, r in ((.030, .034), (-.060, .078), (-.140, .102), (-.235, .113))]]
    Q_ = []
    for z in (1, -1):  # おだんご：帯を巻きつけた丸
        q = h.at(66 * z, .222, .022); o = norm(q - HC + [0, .030, .01]); u = norm(np.cross(o, [0, 0, 1])); v = np.cross(o, u); c = q + o * .020; ball(b, c if z < 0 else q - o * .03, .033 if z < 0 else .012, 'hair', W_HEAD, n=20); b.g['U'][-1] = h.uv(np.full(len(b.g['P'][-1]), .85), np.full(len(b.g['P'][-1]), .15))
        for i in range(8 if z < 0 else 0): a0 = i / 8 * 6.283; P = [c + o * (.040 * np.sin(t)) + (u * np.cos(a0 + t * .9) + v * np.sin(a0 + t * .9)) * .040 * np.cos(t) for t in np.linspace(-.75, 1.50, 12)]; h.clump(P, .0170, th=.34, n=14, tips=[(-1, 1, .80, 1., 0, 0)], prof=[(0, .6), (.35, 1), (1, .5)], xyz=True, kn=.1, sway=0, vr=(.1, .6))
        Q_.append((q, o))
    ahoge(h, .8, -1, .8); return D, h, Q_, None
HAIRS = dict(hayate=H_hayate, hayate2=H_hayate2, mihari=H_mihari, mihari2=H_mihari2, iwato=H_iwato, iwato2=H_iwato2)

# ---------- 服 ----------
def fold(p, u, v, cu, cv, n, l, w, sp, tilt=0., al=.5):  # 布のしわ：曲がる所に、先の細い陰をいくつか
    for i in range(n): dv = (i - (n - 1) / 2) * sp; x = (u - cu) / l; y = v - cv - dv - tilt * (u - cu); p.dark((np.abs(x) < 1) * np.sqrt(np.clip(1 - x ** 2, 0, 1)) * ss(w, w * .3, np.abs(y) / np.maximum(np.sqrt(np.clip(1 - x ** 2, .02, 1)), .1)) * al, .2)
def seams(p, col=None): p.dark(band(np.abs(np.abs(p.a) - np.pi / 2), -1, .010, .008), .22)   # わきの縫い目
SOLE = lambda c, l=None, t=0: lambda p: p.fill(c).put(band(p.Y, .010, .016), l or mix(c, '#000000', .25), t)
SD = lambda s: '_l' if s < 0 else '_r'
def tights(b, s, col, y0=.05, y1=.93, fn=None, brief=False):
    leg(b, s, y0, y1, .0015, lambda p: (p.fill(col), fn(p) if fn else None), 'tights', grow=lambda y: -.17 * ss(.855, .905, y))
    if s < 0 and brief: torso(b, .842, .975, -.007, lambda p: p.fill(col), 'tights', 300, 9, 40, W=lambda P: w_skirt0(b, P, .98, .70))   # 腰まわりの下ばき（スカートが上がっても、すき間が見えないように）

def hayate(b):  # ハヤテ：風の運び屋。白い上着と青いマント、羽のブーツ
    MOT[0], TRM[0] = 'wind', 'laurel'
    D, h, q, d = H_hayate(b); WH, NV, GD, LE = '#f7f4ef', '#28325a', '#f4cf8a', '#8a5a3c'; WT = lambda P: w_torso(b, P)
    # 髪の結び目：金の輪と、風切り羽の飾り
    torus(b, q + d * .012, .0150, .0055, d, 'cloth', W_HEAD, GD); u = norm(np.cross(d, [0, 1, 0])); v = np.cross(u, d)
    for i, (an, L) in enumerate(((.42, .150), (.05, .125), (-.35, .095))): dr = u * -np.cos(an) + v * np.sin(an); c0 = q + d * .020; ribbon(b, [c0, c0 + dr * L * .45 + d * .010, c0 + dr * L], [(0, .004), (.40, .0150), (.8, .0095), (1, .001)], d, '#ffffff' if i != 1 else ACC, W_HEAD, 0 if i != 1 else 1, 12, th=.004, edge=(ACC, 1) if i != 1 else ('#ffffff', 0))
    # 胴：紺の服に、白い胴着。胴着のすそは前で尖る
    torso(b, .96, 1.392, .0030, lambda p: (p.fill(NV), p.put(band(p.Y, 1.366, 1.371), GD), p.dark(band(np.abs(p.X), -1, .0009) * (p.Z < 0), .4), p.put(band(np.abs(p.X), .013, .0155) * (p.Z < 0), mix(NV, '#ffffff', .22))))
    G = tube(TORSO, 24, 80, off_=.0095, y0=1.062, y1=1.352); A = ang(G); lo = ss(1.20, 1.062, G[..., 1]); G[..., 1] -= lo * (.036 * np.exp(-(A / .34) ** 2) - .012 * np.cos(A * 2) - .010)
    def vest(p):
        ax = np.abs(p.X); fr = np.abs(p.a) < 1.5; p.fill(WH); p.put(ss(1.16, 1.03, p.Y) * .55, '#c9d8f6'); p.scroll(.046, '#aebfe6', .55); sx = .052 + .030 * ss(1.10, 1.30, p.Y) - .012 * ss(1.20, 1.10, p.Y); p.put((ax > sx + .010) * fr * above(1.0 * p.Y, 1.02), mix(WH, '#c3cce6', .55)); p.dark(band(ax, sx + .0085, sx + .0100) * fr, .5); p.put(band(ax, sx + .001, sx + .0035) * fr, GD)
        bk = ~fr; p.dark(band(ax, .044 + .02 * ss(1.1, 1.3, p.Y), .0455 + .02 * ss(1.1, 1.3, p.Y)) * bk, .5)
        for i in range(3): p.put(band(p.Y + ax * .55, 1.262 - i * .024, 1.272 - i * .024) * (ax < .040 - i * .006) * bk, ACC if not i else NV, 0 if i else 1)
        fold(p, ax, p.Y, .085, 1.105, 3, .03, .0035, .018, .5); p.put(ss(.72, .80, p.a) * above(p.Y, 1.265, .01), ACC, 1); p.put(p.inn, NV)   # 右肩はケープの下：同じ色にする
    O = openjacket(b, G, ([1.02, 1.10, 1.20, 1.30, 1.36], [.10, .13, .20, .42, .70]), vest)
    for k in (0, -1): trim(b, O[:, k] + norm((O[:, k] - [0, 0, .008]) * [1, 0, 1]) * .001, .0030, WT, GD, n=26)
    trim(b, O[-1], .0030, WT, GD, n=70)
    for y in (1.105, 1.145): [trim(b, [on_torso(y, -.17, .0125)[0], on_torso(y, 0, .0150)[0], on_torso(y, .17, .0125)[0]], .0024, W1(b, [0, y, 0]), GD), [button(b, y, z * .22, .0058, GD, .0115) for z in (-1, 1)]]
    # えり：立てえりと、青いタイ、宝石のとめ具
    standc(b, lambda p: (p.fill(WH), p.put(p.inn, NV), p.put(above(p.h, .86, .03) * (1 - p.inn), GD), p.put(band(p.e, -1, .022, .004) * (1 - p.inn), GD)), 1.350, 1.420, (.066, .052, .066), (.056, .054, .056), gap=.42, tilt=.012)
    c, n_ = on_torso(1.338, 0, .020)
    for z in (-1, 1): ribbon(b, [c, c + [z * .016, -.030, -.012], c + [z * .024, -.078, -.014]], [(0, .007), (.5, .014), (1, .017)], n_, ACC, W1(b, c), 1, 10, end='v', edge=('#ffffff', 0), sway=.25)
    crest(b, c + n_ * .012, n_, .036, W1(b, c), 'wing')
    for z in (-1, 1):   # 二重の広いえり：白の下に紺
        lapel(b, [[(z * .40, 1.356), (z * .27, 1.300), (z * .17, 1.225), (z * .115, 1.150)], [(z * (1.12 if z < 0 else .66), 1.346), (z * (1.02 if z < 0 else .64), 1.292), (z * (.78 if z < 0 else .60), 1.236), (z * .13, 1.142)]], NV, 0, (GD, 0), lift=.0015, n=12); lapel(b, [[(z * .40, 1.358), (z * .27, 1.302), (z * .17, 1.230), (z * .115, 1.160)], [(z * (.98 if z < 0 else .60), 1.350), (z * (.88 if z < 0 else .58), 1.298), (z * (.66 if z < 0 else .54), 1.246), (z * .13, 1.153)]], WH, 0, (GD, 0), lift=.0050, n=12)
    for k, (dy, a1) in enumerate(((.0, 1.00), (.030, 1.04))): cord(b, [on_torso(1.350, -a1, .040)[0], on_torso(1.292 - dy, -.88, .036)[0], on_torso(1.238 - dy, -.52, .034)[0], on_torso(1.232 - dy * .6, -.22, .030)[0], on_torso(1.268, -.03, .028)[0]], .0034, WT, GD, ('#ffffff', GD)[k], n=70, tw=16)   # 肩から胸へかかる金の飾りひも
    c1, n1 = on_torso(1.262, -.05, .030); [tassel(b, c1 + np.array([x, -.004, -.002]), .046 + .010 * k, ACC, W1(b, c1), 1, sway=.3, r=.0048) for k, x in enumerate((-.007, .008))]
    pauldron(b, -1, [(.098, .150, .060, .070, .000, lambda p: (p.fill(WH), p.put(ss(.2, 1., p.h) * .5, '#b9cdf6'), p.scroll(.034, '#aebfe6', .6)), GD, lambda q: .010 * np.cos(q * 4.7) ** 2), (.128, .176, .066, .074, .006, lambda p: (p.acc(p.h * .8), p.lite(band((p.q * 4.5) % 1, .46, .54, .03), .35)), GD, lambda q: .014 * np.abs(np.sin(q * 7.07))), (.158, .200, .068, .076, .013, lambda p: (p.fill(NV), p.put(band(p.h, .55, .68, .02), GD)), GD, lambda q: .014 * np.abs(np.sin(q * 7.07 + 1.57)))])
    # 左肩から背中へ回る短いマントと、長い2本の帯
    def cp(p): p.acc(p.t); p.scroll(.058, '#d6f1ff', .42, m=ss(.76, .70, p.t)); [p.put(ss(1.1, .9, np.hypot(((p.a - np.pi) * z * .17 - .020 - .030 * np.cos(an_)) * np.cos(an_) + ((.42 - p.t) * .24 - .030 * np.sin(an_)) * np.sin(an_), 0) / l_) * ss(1.1, .9, np.abs(-((p.a - np.pi) * z * .17 - .020) * np.sin(an_) + (.42 - p.t) * .24 * np.cos(an_)) / .0075), '#ffffff') for z in (-1, 1) for an_, l_ in ((.95, .034), (.45, .040), (-.05, .036), (-.50, .028))]; p.put(band(p.t, .805, .945, .004), '#f7f4ef'); p.braid(p.a * 11.5, (p.t - .875) / .060, NV, .17); p.put(np.maximum(band(p.t, .795, .808, .003), above(p.t, .945, .004)), GD); [fold(p, p.a, p.t, x, .55, 1, .10, .30, .1, 0, .30) for x in (.8, 1.6, 2.3, 3.0, 3.7)]; p.put(p.inn, NV); p.put(below(p.e, .05, .01) * (1 - p.inn), GD)
    cape(b, 1.374, 1.130, .55, 2 * np.pi - 1.60, .016, .052, cp, 96, 16, .5, flare=.85, wavy=(8, .13), arm=.042, hem=lambda a: .050 * np.cos(a - np.pi) ** 2 * (np.cos(a - np.pi) > 0) + .03 * np.sin(a), sim=1)
    underlace(b, 1.372, 1.100, .57, 2 * np.pi - 1.62, .006, .044, '#fbf8f2', flare=.85, wavy=(8, .13), arm=.040, hem=lambda a: .050 * np.cos(a - np.pi) ** 2 * (np.cos(a - np.pi) > 0) + .03 * np.sin(a), sim=2)
    for z, L, w in ((-1, .60, .030), (1, .50, .026)): ribbon(b, [(z * .018, 1.392, .066), (z * .032, 1.350, .112), (z * .050, 1.250, .142), (z * .072, 1.390 - L * .62, .168), (z * .092, 1.390 - L, .215)], [(0, w * .5), (.25, w * .9), (.8, w * 1.15), (1, w * 1.05)], (0, .15, 1), ACC, lambda P: w_hang(b, P, w_torso(b, np.maximum(P, [-9, 1.16, -9]) * [.4, 1, 1])), 1, 22, th=.004, sway=.8, edge=(GD, 0), wave=.010, end='v')
    # 腕：短いふくらみ袖、素肌、長い手袋
    for s in (-1, 1):
        skinarm(b, s, .13 if s < 0 else .18, .32, D['skin'])
        sleeve(b, s, [(.080, .043, .046, -.006), (.108, .050, .053, -.004), (.142, .055, .056, -.004), (.165, .049, .049, -.002), (.176, .0445, .0445)] if s < 0 else [(.080, .034, .038, -.012), (.108, .041, .044, -.009), (.142, .046, .048, -.006), (.165, .0455, .0465, -.003), (.176, .0445, .0445)],   # 右はケープの下なので、ふくらませない
            (lambda p: (p.acc(.35 + 0 * p.x), p.put(p.inn, NV))) if s > 0 else lambda p: (p.fill(WH), p.put(below(p.x, .100), mix(WH, '#c3cce6', .5)), p.dark(band((p.q * 3.2 + .3) % 1, .30, .70, .22) * ss(.125, .165, p.x), .30), p.put(above(p.x, .160), NV), p.put(band(p.x, .1635, .1675), GD), p.put(above(p.x, .1725), ACC, 1), p.put(p.inn, NV)))
        sleeve(b, s, [(.258, .0500, .0500, -.001), (.275, .0425, .0430), (.31, .0375, .0385), (.36, .0360, .0375, -.001), (.42, .0355, .0365, -.002), (.48, .0320, .0335, -.001), (.525, .0275, .0300)][::1], lambda p: (p.fill(NV), p.put(ss(.44, .30, p.x) * .5, '#46579c'), p.scroll(.036, GD, .75, m=band(p.x, .282, .352, .01) * (np.abs(p.q) > .5)), p.put(below(p.x, .272), WH), p.put(band(p.x, .272, .2765), GD), p.put(band(np.abs(p.q), -1, .34 - ss(.30, .50, p.x) * .22, .03) * above(p.x, .285), WH), p.put(band(np.abs(p.q), .34 - ss(.30, .50, p.x) * .22, .41 - ss(.30, .50, p.x) * .22, .03) * above(p.x, .285), GD), p.put(band(p.x, .492, .504), ACC, 1), fold(p, p.q, p.x, 2.2, .335, 3, .8, .0035, .014)), open_=False)
        x = s * .258; q_ = np.linspace(0, 2 * np.pi, 29); rod(b, np.stack([np.full(29, x), AY + np.cos(q_) * .0500 - .001, AZ + np.sin(q_) * .0500], 1), .0026, 'cloth', lambda P: w_arm(b, P, SD(s)), 6, GD, cap=False)
        WA = w_arm(b, np.array([[s * .300, 0, 0]]), SD(s))[0]   # 手袋の口の羽
        for i, (L, an) in enumerate(((.088, .62), (.074, .34), (.058, .08))): c0 = np.array([s * (.292 + i * .012), AY + .039, AZ - .004]); dr = np.array([-s * np.cos(an), np.sin(an), .10]); ribbon(b, [c0, c0 + dr * L * .5 + [0, .008, 0], c0 + dr * L], [(0, .005), (.42, .0125), (.8, .0085), (1, .001)], (0, .3, -1), ('#ffffff', ACC, '#ffffff')[i], WA, i == 1, 10, th=.004, edge=(GD, 0))
        gem(b, [s * .300, AY + .041, AZ - .006], (0, 1, -.35), .0085, WA)
        hand(b, s, lambda p: p.fill(NV).put((p.fi < .5) * band(p.x, -.020, -.014), GD).put((p.fi > .5) * above(p.x, .58, .01), D['skin'][0]).put((p.fi > .5) * band(p.x, .55, .59, .01), GD) and gmark(p, 'wing', WH, ACC, 1), nail=D['skin'][0])
        tights(b, s, '#2b3054', fn=lambda p: (p.put(ss(.76, .44, p.Y) * .55, '#3f6fb8'), p.put(motif('wind', p.a * .062 / .040, -p.Y / .040) * band(p.Y, .47, .70, .05) * band(p.a, .55, 2.6, .25) * .75, '#bfe9f7')))
        leg(b, s, .755, .94, .0075, lambda p: (p.fill(NV), p.put(ss(.90, .76, p.Y) * .45, '#46579c'), p.put(below(p.Y, .784), WH), p.braid(p.a * 14, (p.Y - .7690) / .0125, NV, .20, below(p.Y, .784)), p.put(band(p.Y, .784, .788), GD), p.put(band(np.abs(p.a - 1.55), -1, .16, .02) * above(p.Y, .788), ACC, 1), p.put(band(np.abs(p.a - 1.55), .16, .20, .015) * above(p.Y, .788), GD), p.put(ss(.0030, .0018, np.abs(np.abs(((p.Y * 45) % 1) - .5) * .022 - np.abs(p.a - 1.55) * .05)) * (np.abs(p.a - 1.55) < .16) * above(p.Y, .79), WH), fold(p, p.a, p.Y, -1.2, .85, 3, 1., .004, .018, .02), fold(p, p.a, p.Y, .6, .88, 2, .7, .004, .02, -.02)), 'cloth', grow=lambda y: .13 * ss(.88, .755, y))
        boot(b, s, .425, lambda p: (p.fill(WH), p.put(ss(.30, .06, p.Y) * .60, '#bfd0f4'), p.scroll(.040, '#aebfe6', .5, m=above(p.Y, .10)), p.put((p.Z < -.100) * below(p.Y, .064), NV), p.put(band(p.Z, -.100, -.094) * below(p.Y, .07), GD), p.put(band(np.abs(p.X - s * .08), -1, .0135 + .010 * ss(.10, .40, p.Y)) * (p.Z < .01) * band(p.Y, .058, .40), NV), p.put(band(np.abs(p.X - s * .08) - .010 * ss(.10, .40, p.Y), .0135, .0165) * (p.Z < .01) * band(p.Y, .058, .40), GD), [p.put(leafk(np.abs(p.X - s * .08) - .0012, p.Y - y_, 1.02, .0125 + .005 * (y_ - .1) / .25, .0036) * (p.Z < .01), GD) for y_ in np.arange(.150, .345, .020)], p.put(above(p.Y, .382), ACC, 1), p.braid(p.u * 46, (p.Y - .4015) / .013, '#ffffff', .18, above(p.Y, .384)), p.put(band(p.Y, .376, .382), GD), p.dark(band(np.abs(p.Z - .025), -1, .0010) * band(p.Y, .07, .37), .5), p.put(band(p.Y, .120, .136) * (p.Z > -.03), LE), fold(p, p.Z, p.Y, .05, .11, 3, .04, .004, .014, 0, .5)), SOLE('#e9e6f0', ACC, 1), heel=.044, sole_h=.013, cuff=(.425, .0036, .0026, GD, 0))
        shoebit(b, s, 'wing', GD)
        legplate(b, s, .395, .490, -1.05, 1.05, .0150, lambda p: (p.fill(WH), p.put(ss(.2, 1., p.h) * .5, '#b9cdf6'), p.put(ss(.62, .56, np.abs(p.q) + p.h * .35), NV), p.put(band(np.abs(p.q) + p.h * .35, .56, .62, .01), GD)), top=lambda u: .034 * (1 - np.abs(u)) ** 1.2 - .012 * np.abs(u), bot=lambda u: -.030 * (1 - np.abs(u)) ** 1.1, bulge=.006)   # ひざ当て
        zk = -.0520; crest(b, [s * .08, .452, zk - .006], (0, .05, -1), .024, w_leg(b, np.array([[s * .08, .45, .0]]), SD(s))[0], 'wing')
        W_ = w_leg(b, np.array([[s * .08, .30, .03]]), SD(s))[0]
        for i in range(4): a0 = np.array([s * (.127), .372 - i * .018, .030]); L = 1 - i * .16; ribbon(b, [a0 - [s * .006, 0, .012], a0 + [s * .014, .016 * L, .030 * L], a0 + [s * .016, .048 * L, .078 * L]], [(0, .006), (.45, .0125), (.8, .009), (1, .001)], (s, .20, -.15), '#ffffff' if i % 2 == 0 else ACC, W_, i % 2, 11, th=.004, edge=(GD, 0))   # 羽
        gem(b, [s * .1265, .366, .012], (s, 0, -.1), .0105, W_)
    legband(b, -1, .655, .0075, .0045, LE, GD, tilt=.12); buckle(b, [-.080 - .066, .652, .004], (-1, 0, -.1), [0, 1, 0], .009, .010, GD, w_leg(b, np.array([[-.08, .65, .0]]), '_l')[0])
    # 上着の長いすそ：後ろに2枚、横に短い1枚ずつ。裏は青
    def tl(p): o = 1 - p.inn; e_ = (1 - p.t) * p.L; p.fill(WH); p.put(ss(.30, 1., p.t) * .75, '#b9cdf6'); p.scroll(.052, '#9fb4e2', .55, m=(e_ > .040) * o); p.put(band(e_, .008, .034, .001) * o, NV); p.braid(p.uu * 26, (e_ - .021) / .0105, GD, .18, band(e_, .009, .033) * o); p.put(np.maximum(band(p.uu, .07, .085, .006), band(p.uu, .915, .93, .006)) * o * (e_ > .034), GD); p.put(p.inn, ACC, 1); p.put(p.inn * ss(.2, 1, p.t) * .6, '#2257cf', 1); fold(p, p.uu, p.t, .5, .5, 1, .16, .45, .1, 0, .35); p.put(o * ss(1.15, .85, np.hypot((p.uu - .5) / .16, (p.t - .80) / .055)) * 0, GD)
    torso(b, .990, 1.066, .0062, lambda p: (p.fill('#3a477e'), p.dark(band(np.abs(((p.a * 3.2) % 1) - .5), -1, .025, .02), .45), p.put(np.maximum(above(p.Y, 1.060), below(p.Y, .994)), GD), p.scroll(.034, GD, .55, m=(np.abs(p.a) > .42) * band(p.Y, 1.0, 1.054))), ny=10)
    for i in range(3): y_ = 1.004 + i * .017; [trim(b, [on_torso(y_, k * .20, .0085)[0], on_torso(y_ + .0085, 0, .0100)[0], on_torso(y_ + .017, -k * .20, .0085)[0]], .0019, WT, WH) for k in (-1, 1)]
    belt(b, .982, .0145, .0165, LE, GD); belt(b, .948, .0085, .0215, LE, GD, holes=False, slant=.020)
    p_, o = on_torso(.925, -.62, .030); R = np.stack([np.cross([0, 1, 0], o), [0, 1, 0], o]); W = W1(b, p_); box(b, p_ + o * .010, (.030, .032, .014), R, 'cloth', W, .006, LE); box(b, p_ + o * .013 + [0, .014, 0], (.032, .020, .014), R, 'cloth', W, .006, mix(LE, '#ffffff', .12)); gem(b, p_ + o * .0275 + [0, .004, 0], o, .0060, W)
    # 飾り：羽の耳飾り、腕の輪と帯、右ももの輪、腰から流れる長い布
    earring(b, 1, ACC, 1, .056, kind='feather'); earring(b, -1, ACC, 1, .040)
    for s in (-1, 1): armring(b, s, .205, .0385, GD, w=.0024); armring(b, s, .214, .0382, ACC, 1, w=.0034); armring(b, s, .223, .0378, GD, w=.0024)
    garter(b, 1, .640, NV); c, n_ = on_torso(1.300, .92, .040); W = (lambda q: w_ca(b, q, w_torso(b, q))[0])((c + np.array([.030, -.004, .020]))[None])   # ケープの上の飾りは、ケープの骨の1か所に付ける（点ごとに付けると、先が角のように立つ）
    for i, (an, L) in enumerate(((.22, .100), (-.16, .118), (-.56, .096))): dr = np.array([np.cos(an), np.sin(an), .30]); ribbon(b, [c, c + dr * L * .5 + n_ * .016, c + dr * L + n_ * .002], [(0, .006), (.4, .0170), (.8, .0110), (1, .001)], n_ + [0, .2, 0], '#ffffff' if i != 1 else ACC, W, i == 1, 13, th=.004, edge=(GD, 0))
    gem(b, c + n_ * .006, n_, .0120, W); beads(b, [c + n_ * .008, on_torso(1.285, .55, .032)[0], on_torso(1.300, .20, .030)[0]], W)
    # ---- 長い上着のすそ（左後ろが長い）、背中へ流れる半分のマント、風の刃 ----
    hm = lambda a: .085 * np.cos(a) + .075 * np.sin(a) * (np.abs(a) < 9)
    def ct(p): satin(p, WH, '#dde5f4', p.t * .8, 0, .9); hemfil(p, p.x, p.e, .205, .058, G2, o=p.o); p.put(fil(p.x, p.e - .300, .085) * p.o * 0, G2); p.put(fil(p.fe - .075, p.e - .290, .048) * p.o, G2)
    coat(b, .470, .86, [(t[0], *(v + .021 * float(ss(1.0, .93, t[0]) * ss(.48, .70, t[0])) for v in t[1:4]), t[4]) for t in CT], ct, hm, (NV, 0), slit=.72)
    def cp2(p): o = 1 - p.inn; p.acc(p.t, '#1d3f8f', .8); p.scroll(.070, '#8fb8ff', .35, team=1, m=o); e = (1 - p.t) * .66; x = (p.a - np.pi) * .235; hemfil(p, x, e, .200, .054, o=o); p.put(fil(x, e - .360, .110) * o, GD); p.put(p.inn, NV); p.put(band(p.e, .03, .04, .004) * o, GD)
    cape(b, 1.360, .700, 1.55, 2 * np.pi - 2.05, .020, .165, cp2, 72, 22, .95, flare=.90, wavy=(6, .11), arm=.030, hem=lambda a: .10 * np.sin(a - .5))
    b.hc = [0, 1.25, .16]
    with floating(b, 'float'):
        for z in (-1, 1):
            for i, (x0, y0, x1, y1, w0) in enumerate(((.030, 1.268, .170, 1.030, .019), (.026, 1.245, .118, .950, .021), (.020, 1.220, .058, .900, .019))):
                p0, p1 = np.array([z * x0, y0, .158 + .010 * i]), np.array([z * x1, y1, .200 + .012 * i]); m_ = (p0 + p1) / 2 + np.array([z * .026, .020, .020])
                sheet(b, [p0, m_, p1], [(0, .005), (.14, w0 * .8), (.45, w0 * 1.1), (.75, w0 * .85), (.93, w0 * .35), (1, .001)], (z * .25, .15, 1), lambda p: (p.fill('#ffffff'), p.put(ss(.35, .9, p.t), NV), p.put(ln(p.x, .0020), GD), p.put(ss(.0055, .0040, p.d) * above(p.d, .0026, .0004) * ss(.3, .6, p.t), GC), p.dark(band(((p.y - np.abs(p.x) * 2.) / .0125) % 1, -.1, .22, .1) * ss(.002, .005, np.abs(p.x)), .2)), lambda P: w_hang(b, P, w_torso(b, np.maximum(P, [-9, 1.16, -9]) * [.62, 1, 1])), None, n=16, m=7, cup=.22, wave=0, sway=0, tl=.1, sh=(z, 0, 'wf%d' % i), r=.0020)
        crest(b, [0, 1.262, .170], (0, .1, 1), .040, W_BACK, 'wing')

def hayate2(b):  # ハヤテ（別の姿）：祭りの花火師。短い羽織、たすき、帯の大きな結び、広がった短いはかま
    MOT[0], TRM[0] = 'asa', 'tri'
    D, h, q, d = H_hayate2(b); WH, NV, GD, OR, BG = '#fbf6ec', '#2b3052', '#f4cf8a', '#8a3a22', '#f1dcc0'; WT = lambda P: w_torso(b, P)
    # 髪：金の輪と青い組みひも、右に花火の花かざり
    torus(b, q + d * .014, .0310, .0065, d, 'cloth', W_HEAD, GD); torus(b, q + d * .027, .0300, .0055, d, 'cloth', W_HEAD, ACC, 1); bow(b, q + d * .024 + [0, .026, -.020], (0, .35, -1), (0, 1, .3), .066, NV, W_HEAD, tails=0, edge=(GD, 0), knot=GD, tilt=.42, sway=0); [ribbon(b, [q + d * .02 + [z * .014, .01, .0], q + d * .03 + [z * .050, .0, .010], q + d * .04 + [z * .072, -.080, .016], q + d * .05 + [z * .064, -.200, .030]], [(0, .008), (.4, .015), (1, .019)], (z * .6, .1, .8), NV, W_HEAD, 0, 14, end='v', edge=(GD, 0), sway=.6) for z in (-1, 1)]
    f = h.at(-64, .196, .032); o = norm(f - HC); up = norm(np.array([0, 1, 0]) - o * o[1]); r = np.cross(up, o)
    for k, (R1, cl, tm) in enumerate(((.036, OR, 0), (.025, '#ffe2a0', 0))):
        for i in range(9): a = i * .698 + k * .35; u = up * np.cos(a) + r * np.sin(a); ribbon(b, [f + o * (.004 + k * .004), f + u * R1 * .5 + o * (.010 + k * .005), f + u * R1 + o * (.007 + k * .007)], [(0, .002), (.65, .0060), (1, .001)], o, cl, W_HEAD, tm, 7, th=.003)
    gem(b, f + o * .013, o, .0072, W_HEAD); [trim(b, [f - up * .02 + r * x, f - up * .030 + r * x * 1.3 + o * .004 + [0, -.03, 0], f - up * .030 + o * .004 + [0, -.075 - .012 * (x == 0), 0] + r * x * 1.4], .0016, W_HEAD, ACC if x else GD, 1 if x else 0, n=8, sway=.3) for x in (-.010, 0, .010)]
    # 胴：黒の肌着、白い合わせえり
    torso(b, .96, 1.388, .0030, lambda p: (p.fill(NV), p.scroll(.030, '#b08a58', .5, m=(p.Z < 0) * 1.), p.put(band(p.Y, 1.362, 1.367), GD)))
    c, n_ = on_torso(1.262, 0, .0120); W = W1(b, c); crest(b, c + n_ * .004, n_, .027, W, 'spark')   # 胸元：組みひもで下げた、火花の首飾り
    for z in (-1, 1): cord(b, [on_torso(y, z * a, .0075)[0] for y, a in ((1.366, .46), (1.335, .30), (1.302, .16), (1.276, .055))], .0024, WT, GD, '#8a4a2c', n=30, tw=14)
    G = tube(TORSO, 22, 80, off_=.0085, y0=1.020, y1=1.346)
    def kim(p):
        ax = np.abs(p.X); fr = np.abs(p.a) < 1.6; p.fill(WH); p.put(ss(1.16, 1.02, p.Y) * .6, '#ffdcae'); p.scroll(.046, '#e3b98a', .5); p.put(ss(.10, .16, np.abs(p.a) - np.interp(p.Y, [1.05, 1.15, 1.25, 1.36], [.95, .78, .70, .66])) * above(p.Y, 1.10, .01), NV); g = ax * .92 + (p.Y - 1.352) * .60 + .004; dl = p.X * .92 + (p.Y - 1.352) * .60; e = np.where(p.X > 0, dl, -p.X * .92 + (p.Y - 1.352) * .60)
        p.put(ss(.32, .0, np.abs((p.a * 2.2) % 1 - .5)) * .12 * below(p.Y, 1.2), '#c9b8a0'); fold(p, ax, p.Y, .08, 1.12, 3, .035, .0035, .020, .5); p.put(p.inn, NV)
    O = openjacket(b, G, ([1.02, 1.10, 1.18, 1.26, 1.346], [.02, .06, .20, .44, .80]), kim)
    for k, sg in ((0, 1), (-1, -1)):   # 重ねえり（2色）
        E_ = O[::2, k]; nn = norm((E_ - [0, 0, .008]) * [1, 0, 1]); ribbon(b, E_ + nn * .004 + np.array([sg * .003, 0, 0]), [(0, .0125), (1, .0115)], nn[len(nn) // 2] + [0, .2, 0], ACC, WT, 1, 16, th=.004, edge=(GD, 0)); ribbon(b, E_ + nn * .0015 - np.array([sg * .010, 0, 0]), [(0, .0100), (1, .0095)], nn[len(nn) // 2] + [0, .2, 0], OR, WT, 0, 16, th=.003)
    # 短い羽織：すそと袖に波と火花の柄
    G = tube(TORSO, 22, 80, off_=.0185, y0=1.078, y1=1.362); lo = ss(1.2, 1.078, G[..., 1]); A = ang(G); G = np.array([0, 0, .008]) * [1, 0, 1] + (G - [0, 0, .008]) * (1 + lo[..., None] * np.array([.10, 0, .10])); G[..., 1] -= lo * (.020 * ss(1.1, 1.7, np.abs(A)) + .010 * np.cos(A))
    def hp(p):
        ax = np.abs(p.X); bk = np.abs(p.a) > 1.7; p.fill(NV); p.put(ss(.25, 1., p.v) * .8, '#5b3f9c'); p.scroll(.050, '#7d6cc4', .45, m=ss(.72, .66, p.v)); w_ = np.abs(((p.a * 5.5 + (p.v > .90) * .5) % 1) - .5) * 2; e_ = (1 - p.v) * p.LV; p.put(band(e_, -1, .040, .001), ACC, 1); p.put(band(e_, -1, .039, .001) * motif('sei', p.a * .125 / .030, p.v * p.LV / .030) * .9, '#ffffff'); p.put(band(e_, .040, .0435, .001), GD); p.put(band(p.v, .868 - .055 * np.sqrt(np.clip(1 - w_ ** 2, 0, 1)) + .04, .885 - .055 * np.sqrt(np.clip(1 - w_ ** 2, 0, 1)) + .04, .004) * 0, GD); 
        cy = 1.245; rr = np.hypot(p.X, p.Y - cy); an = np.arctan2(p.Y - cy, p.X)
        for R0, n_, cl, w0 in ((.050, 16, GD, .0022), (.034, 12, OR, .0024), (.020, 8, WH, .0024)): k = np.abs((an * n_ / (2 * np.pi)) % 1 - .5) * 2 * np.pi / n_ * rr; p.put(bk * (k > 0) * ss(w0 * 1.2, w0 * .5, np.pi / n_ * rr - k) * band(rr, R0 * .45, R0), cl); p.put(bk * ss(w0 * 1.5, w0 * .8, np.hypot(np.pi / n_ * rr - k, rr - R0 * 1.1)), cl)   # 背中の花火
        p.put(fil(p.a * .12 - np.sign(p.a) * .175, p.Y - 1.200, .046) * (np.abs(p.a) < 1.9), GD); p.put(band(np.minimum(np.abs(p.a) - np.interp(p.Y, [1.05, 1.15, 1.25, 1.36], [.95, .78, .70, .66]), 9) * .12, .004, .017, .001) * (p.v < .985), ACC, 1); p.put(band((np.abs(p.a) - np.interp(p.Y, [1.05, 1.15, 1.25, 1.36], [.95, .78, .70, .66])) * .12, .0185, .0205, .0006), GD); p.put(p.inn, mix(OR, '#ffffff', .1)); fold(p, ax, p.Y, .10, 1.14, 2, .035, .004, .020, .45)
    O = openjacket(b, G, ([1.05, 1.15, 1.25, 1.36], [.95, .78, .70, .66]), hp)
    for k in (0, -1): trim(b, O[2:, k] + norm((O[2:, k] - [0, 0, .008]) * [1, 0, 1]) * .001, .0032, WT, GD, n=24)
    standc(b, lambda p: (p.fill(WH), p.put(p.inn, OR), p.put(above(p.h, .84, .03) * (1 - p.inn), ACC, 1), p.put(band(p.h, .76, .84, .02) * (1 - p.inn), GD)), 1.346, 1.398, (.070, .056, .072), (.061, .056, .066), gap=.50, tilt=.012)
    trim(b, O[-1], .0030, WT, GD, n=70)
    for z in (-1, 1): p0, n0 = on_torso(1.205, z * .80, .024); [ball(b, p0 + [0, k * .010, 0], .0048, 'cloth', W1(b, p0), (OR, GD)[k]) for k in (0, 1)]; trim(b, [p0, p0 + n0 * .010 + [0, -.028, 0], p0 + n0 * .004 + [z * .006, -.070, 0]], .0022, W1(b, p0), ACC, 1, sway=.3)
    for s in (-1, 1):
        # 広い短い袖と、素肌、手甲
        sleeve(b, s, [(.078, .038, .044, -.008), (.105, .0455, .051, -.006), (.14, .0525, .058, -.006), (.18, .061, .068, -.012), (.235, .080, .086, -.028), (.268, .092, .094, -.040)], lambda p: (satin(p, NV, '#1c2038', ss(.09, .24, p.x)), hemfil(p, p.q * .080, .232 - p.x, .126, .040, line=(9, 9)), p.put(above(p.x, .240), ACC, 1), p.braid(p.q * 6.5, (p.x - .2545) / .0115, '#ffffff', .18, above(p.x, .242)), p.put(band(p.x, .234, .239), GD), p.put(p.inn, OR)), sway=.10)
        skinarm(b, s, .17, .36, D['skin'])
        sleeve(b, s, [(.335, .0370, .0380), (.36, .0355, .0370, -.001), (.42, .0345, .0355, -.002), (.48, .0310, .0325, -.001), (.525, .0275, .0300)], lambda p: (p.fill(NV), p.scroll(.030, GD, .8, m=band(p.x, .352, .500)), p.put(below(p.x, .346), GD), p.put(above(p.x, .512), ACC, 1), p.put(band(p.x, .505, .511), GD)), open_=False)
        hand(b, s, lambda p: p.fill(WH).put((p.fi < .5) * band(p.x, -.020, -.014), GD).put((p.fi > .5) * above(p.x, .50, .01), D['skin'][0]).put((p.fi > .5) * band(p.x, .47, .51, .01), ACC, 1) and gmark(p, 'spark', OR, GD), nail=D['skin'][0])
        # 足：格子の入ったタイツ、ふくらんだ短いはかま、足袋ブーツ
        tights(b, s, '#43264f', fn=lambda p: (legline(p, 1.0, GD)))
        leg(b, s, .700, .955, .0110, lambda p: (satin(p, NV, '#1c2038', ss(.95, .72, p.Y)), p.put(below(p.Y, .722), OR), p.put(np.maximum(band(p.Y, .722, .726), band(p.Y, .731, .7325)), GD), hemfil(p, (p.a - 1.1) * .115, p.Y - .7325, .180, .048, line=(9, 9)), p.dark(ss(.30, .0, np.abs((p.a * 2.6) % 1 - .5)) * below(p.Y, .92), .28)), 'cloth', grow=lambda y: .25 * ss(.88, .74, y) - .14 * ss(.89, .945, y) - .22 * ss(.735, .705, y), n=48, ny=30)
        boot(b, s, .345, lambda p: (p.fill(NV), p.put(ss(.30, .08, p.Y) * .5, '#46507c'), p.put(fil(p.X - s * .08, p.Y - .205, .040) * (p.Z < .0), GD), p.scroll(.030, '#ffffff', .15), p.put((np.abs(p.X - s * .066) < .0014) * (p.Z < -.06) * below(p.Y, .075), GD), p.put(above(p.Y, .318), ACC, 1), p.put(band(p.Y, .310, .318), GD)), SOLE('#7a4430', GD), heel=.020, sole_h=.020, cuff=(.345, .0038, .0028, GD, 0), strap=None)
        ya = .118; f_ = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; cord(b, ring(f_[0](ya) + .013, f_[1](ya) + .013, f_[2](ya) + .013, f_[3](ya), ya, n=44, cx=s * .08), .0052, w_leg(b, np.array([[s * .08, ya, .02]]), SD(s))[0], OR, WH, n=70, tw=13); ball(b, [s * .124, ya - .012, .010], .0085, 'cloth', w_leg(b, np.array([[s * .08, ya, .02]]), SD(s))[0], GD, n=12)
        W_ = w_leg(b, np.array([[s * .08, .33, .02]]), SD(s))[0]; bow(b, [s * .1315, .322, .018], (s, 0, -.1), (0, 1, 0), .036, OR, W_, tails=1.9, edge=(GD, 0), knot=GD, sway=.4)
    # 前後の飾り布、太い帯、組みひも、背中の結び
    def tl(p): o = 1 - p.inn; p.fill(WH); p.scroll(.034, '#e3b98a', .5, m=(p.t < .70) * o); w_ = np.abs(((p.uu * 3.) % 1) - .5) * 2; e_ = (1 - p.t) * p.L; p.put(band(e_, -1, .045, .001) * o, ACC, 1); p.put(band(e_, -1, .044, .001) * o * motif('sei', p.uu * .10 / .028, p.t * p.L / .028) * .9, '#ffffff'); p.put(band(e_, .045, .049, .001) * o, GD); firework(p, (p.uu - .5) * .095, p.t * p.L - .092, .040, ((1., 18, OR), (.66, 13, GD), (.36, 8, '#e0506a')), o); p.put(p.inn, OR)
    panel(b, .985, .235, -.34, .34, tl, flare=.092, off_=.0300, edge=(GD, 0), sway=.45, wavy=(1, .002))
    torso(b, .955, 1.055, .0180, lambda p: (p.fill(OR), p.put(ss(1.03, .955, p.Y) * .65, '#c9355a'), p.scroll(.026, '#ffe2b0', .75, m=band(p.Y, .975, 1.036)), p.put(np.maximum(band(p.Y, .967, .9715), band(p.Y, 1.0395, 1.044)), GD), p.put(np.maximum(below(p.Y, .967), above(p.Y, 1.044)), WH), p.put(np.maximum(band(p.Y, .955, .960), band(p.Y, 1.051, 1.056)), GD)))
    for y_ in (1.005,): q_ = tube(TORSO, 2, 56, off_=.0245, y0=y_, y1=y_ + 1e-3)[0]; cord(b, q_[:-1], .0072, WT, ACC, WH, n=150, tw=34, team=(1, 0))
    c, n_ = on_torso(1.005, 0, .031); crest(b, c, n_, .046, W1(b, c), 'spark'); c, n_ = on_torso(.965, -1.20, .070); 0; [tassel(b, c + np.array([x, -.030, -.004]), .062 + .012 * i, (OR, ACC)[i], W1(b, c), i, sway=.5) for i, x in enumerate((-.008, .010))]; c, n_ = on_torso(1.014, np.pi, .046); bow(b, c, n_, (0, 1, 0), .118, ACC, W1(b, c), 1, tails=0, edge=(GD, 0), knot=GD, tilt=.16, sway=.7)
    for i, a in enumerate((1.34, 1.58, 1.82)): p_, o = on_torso(.950, a, .0455); W = W1(b, p_); rod(b, [p_ + [0, -.036, 0] + o * .024, p_ + [0, .030, 0]], .0110, 'cloth', W, 14, (OR, GD, WH)[i]); [torus(b, p_ + [0, yy, 0] + o * (.030 - yy) * .30, .0110, .0016, (0, 1, 0), 'cloth', W, NV, n=14, m=5) for yy in (-.030, .020)]; trim(b, [p_ + [0, .030, 0], p_ + [.004, .046, .002], p_ + [.012, .052, .004]], .0016, W, BG)
    # 飾り：房の耳飾り、太いしめ縄の腕輪、背中の結びから流れる長い帯、鈴
    earring(b, 1, OR, 0, .050, kind='tassel'); earring(b, -1, OR, 0, .050, kind='tassel')
    for k in range(2): q_ = np.linspace(0, 2 * np.pi, 61); r_ = .0405 + .0030 * np.cos(q_ * 9 + k * np.pi); rod(b, np.stack([.290 + .0032 * np.sin(q_ * 9 + k * np.pi), AY + np.cos(q_) * r_, AZ + np.sin(q_) * r_], 1), .0036, 'cloth', lambda P: w_arm(b, P, '_r'), 7, (WH, OR)[k], cap=False)
    garter(b, -1, .560, OR); garter(b, 1, .560, OR)
    for z in (-1, 1): c, n_ = on_torso(.985, z * .55, .034); trim(b, [c, c + n_ * .010 + [0, -.030, 0], c + n_ * .012 + [0, -.058, 0]], .0020, W1(b, c), OR, sway=.3); ball(b, c + n_ * .012 + [0, -.066, 0], .0100, 'cloth', W1(b, c), GD, sway=.35, n=14)
    # ---- 長い羽織のすそ、背中の花火の紋、大きな扇のかんざし ----
    hm = lambda a: .100 * np.cos(a)
    def ct(p):
        satin(p, NV, '#12141f', p.t); p.put(ss(.55, 1.05, p.t) * .75 * p.o, ACC, 1); hemfil(p, p.x, p.e, .215, .058, o=p.o); firework(p, p.x, p.e - .335, .125, ((1., 28, GY), (.74, 22, GD), (.50, 16, '#ffffff'), (.28, 10, GD)), p.o); [firework(p, np.abs(p.x) - x_, p.e - y_, R_, ((1., 18, GD), (.62, 12, GY)), p.o) for x_, y_, R_ in ((.205, .235, .060), (.250, .400, .044), (.120, .185, .034))]; stars(p, np.abs(p.x), p.e, .0, .45, .15, .52, 60, GY, 4, (.0018, .0026, .005))
    coat(b, .400, .74, [(t[0], *(v + .016 * float(ss(1.0, .90, t[0])) for v in t[1:4]), t[4]) for t in CT], ct, hm, (OR, 0))
    f_ = q + d * .010 + np.array([0, -.004, .010]); blades(b, f_, (0, .10, 1), [(np.pi / 2 + a_, L_, w_) for a_, L_, w_ in ((0, .064, .0080), (.32, .054, .0056), (-.32, .054, .0056), (.64, .060, .0076), (-.64, .060, .0076), (.96, .048, .0056), (-.96, .048, .0056), (1.28, .054, .0070), (-1.28, .054, .0070))], W_HEAD, base=.034, edge=None); [ball(b, f_ + np.array([np.sin(a_), np.cos(a_), 0]) * (.034 + L_ + .003), .0036, 'cloth', W_HEAD, GY, n=9) for a_, L_ in ((0, .064), (.64, .060), (-.64, .060), (1.28, .054), (-1.28, .054))]
    for z in (-1, 1): p0 = f_ + np.array([z * .084, .024, 0]); [beads(b, [p0 + [z * .008 * k, 0, 0], p0 + [z * .010 * k, -.034 - .012 * k, .004], p0 + [z * .011 * k, -.066 - .022 * k, .002]], W_HEAD, r=.0020, n=11) for k in range(3)]

def kasumi(p, x, y, L, col, m=1., w=.0016):   # 金のかすみ雲：両はしの丸い横長の帯を重ねる。L=[(中心x, 中心y, 半分の長さ, 太さ)…]
    d = np.min([np.hypot(np.maximum(np.abs(x - cx) - hl, 0), y - cy) - h for cx, cy, hl, h in L], 0); p.put(ss(.0006, -.0006, d) * m * .34, col); p.put(ss(w, w * .4, np.abs(d)) * m, col)
def mon(p, x, y, r, m, gd):   # 社の紋：金の二重の輪と桜
    d = np.hypot(x, y); w = .0011; p.put(ss(w, w * .5, np.abs(d - r)) * m, gd); p.put(ss(w * .7, w * .3, np.abs(d - r * .90)) * m, gd); k, q, st = sakurak(x, y, r * .82); p.put(k * m, ACC, 1); p.lite(k * ss(.4, 1., d / r) * m, .35); p.dark(q * k * m, .25); p.put(st * m, gd)
def drip(x, seed=0.): return .5 + .5 * np.sin(x * 6.28) * .55 + .28 * np.sin(x * 14.1 + 1 + seed) + .20 * np.sin(x * 23.7 + seed * 2)   # とろりとたれるクリームのふち（0〜1くらい）
def sprinkles(p, x, y, m, n=60, seed=1, cols=('#ffffff', '#ffd34d', '#8fe0ee', '#ff6f9c'), rx=(-1, 1), ry=(0, 1), s=.0042):   # 小さな砂糖菓子の粒
    Q = np.random.default_rng(seed)
    for i in range(n): cx, cy, a = Q.uniform(*rx), Q.uniform(*ry), Q.uniform(0, 3.14); X, Y = (x - cx) * np.cos(a) + (y - cy) * np.sin(a), -(x - cx) * np.sin(a) + (y - cy) * np.cos(a); p.put(ss(.0013, .0006, np.hypot(np.maximum(np.abs(X) - s * .6, 0), Y)) * m, cols[i % len(cols)])
def firework(p, x, y, R_, cols, m=1.):   # 花火：中心から広がる点と線
    q = np.hypot(x, y); an = np.arctan2(y, x)
    for r, n_, c in cols: k = np.abs(((an * n_ / 6.2832) % 1) - .5) * 6.2832 / n_ * q; w = .0011 * R_ / .05; p.put(ss(w * 1.7, w * .6, k) * band(q, r * R_ * .42, r * R_ * .92) * m, c); p.put(ss(w * 3.0, w * 1.9, np.hypot(k, q - r * R_)) * m, c)
def tail2(p):   # 花火師の後ろの布：夜空から紫へ、花火と青い帯
    o = 1 - p.inn; e = (1 - p.t) * p.L; p.fill('#2b3052'); p.put(ss(.2, 1., p.t) * .85, '#6a45aa'); p.scroll(.055, '#8f7bd6', .40, m=(e > .045) * o)
    for cx, cy, R_, cs in ((.40, .125, .062, ((1., 18, '#f4cf8a'), (.66, 14, '#f4763e'), (.36, 9, '#ffffff'))), (.74, .215, .044, ((1., 14, '#ffb0d0'), (.6, 10, '#f4cf8a')))): firework(p, (p.uu - cx) * .21, p.t * p.L - cy, R_, cs, o * (e > .040))
    p.put(band(e, .008, .034, .001) * o, ACC, 1); p.braid(p.uu * 24, (e - .021) / .0105, '#ffffff', .18, band(e, .009, .033, .001) * o); p.put(band(e, .034, .038, .001) * o, '#f4cf8a'); p.put(p.inn, '#f4763e'); p.put(p.inn * ss(.2, 1, p.t) * .5, '#c9355a')
def star_at(p, cx, cy, x, y, r, col): p.put(spark4(x - cx, y - cy, r * 1.15), col)
def gmark(p, kind, c1, c2=None, team=0):   # 手の甲の紋
    X, Y = p.q * .0235, p.x - .036; o = (p.fi < .5) * (np.abs(p.q) < 1.2)
    if kind == 'wing': [p.put(leafk(X - z * .001, Y + .010 - k * .004, np.pi / 2 - z * (.95 - k * .33), .017 - k * .002, .0036) * o, c1 if k % 2 == 0 else c2, 0 if k % 2 == 0 else team) for z in (-1, 1) for k in range(3)]
    elif kind == 'spark': firework(p, X, Y, .0130, ((1., 12, c1), (.55, 8, c2)), o)
    elif kind == 'moon': d = np.hypot(X, Y); p.put(ss(.0125, .0117, d) * ss(.0092, .0100, np.hypot(X - .0030, Y - .0040)) * o, c1); p.put(spark4(X - .0035, Y - .0045, .0060) * o, c1)
    elif kind == 'leaf': [p.put(leafk(X - z * .0012, Y + .012, np.pi / 2 - z * .75, .016 if z else .022, .0030 if z else .0042) * o, c1) for z in (-1, 0, 1)]; p.dark(ss(.0006, .0002, np.abs(X)) * band(Y, -.010, .006, .002) * o, .5)
    elif kind == 'sakura': k, d, st = sakurak(X, Y, .0125); p.put(ss(.0010, .0004, np.abs(np.hypot(X, Y) - .0150)) * o, c1); p.put(k * o, c2); p.put(d * k * .5 * o, '#ee7fb0'); p.put(st * o, c1)
    elif kind == 'heart': xh, yh = X / .0105, Y / .0105; f = xh ** 2 + (yh * 1.05 - .62 * np.sqrt(np.abs(xh)) + .10) ** 2 - 1; p.put(ss(.10, -.10, f) * o, c1); p.put(ss(.16, .06, np.abs(f - .55)) * o, c1)
def stars(p, x, y, x0, x1, y0, y1, n, col, seed=5, sz=(.0035, .0050, .0085)):
    R = np.random.default_rng(seed); [star_at(p, R.uniform(x0, x1), R.uniform(y0, y1), x, y, R.choice(sz), col) for _ in range(n)]
def constel(p, x, y, P, col, r=.006, w=.0011):  # 星座：点と線
    P = np.array(P, float)
    for a, c in zip(P, P[1:]): d_ = c - a; L = np.hypot(*d_); t = np.clip(((x - a[0]) * d_[0] + (y - a[1]) * d_[1]) / L ** 2, 0, 1); p.put(ss(w, w * .4, np.hypot(x - a[0] - t * d_[0], y - a[1] - t * d_[1])) * .8, col)
    [star_at(p, *a, x, y, r, col) for a in P]

def mihari(b):  # ミハリ：星見の案内人。星座のケープ、ベレー帽、夜空のひだスカート
    b.tuck = (1.22, 0.026)
    MOT[0], TRM[0] = 'orbit', 'star'
    D, h, Q_, _ = H_mihari(b); IV, NV, GD, VI = '#fbf6ee', '#2c3068', '#f4cf8a', '#6a55b8'; WT = lambda P: w_torso(b, P)
    for q, z in zip(Q_, (1, -1)): torus(b, q + [z * .005, -.012, .003], .0235, .0060, (z * .35, -1, .2), 'cloth', W_HEAD, GD); bow(b, q + [z * .014, -.010, -.018], (z * .75, 0, -.7), (0, 1, 0), .058, ACC, W_HEAD, 1, tails=1.25, edge=(GD, 0), knot=GD, sway=.5); star(b, q + [z * .032, -.010, -.036], (z * .75, 0, -.7), .0125, '#fff6c8', W_HEAD, k=4, inner=.36, th=.006)
    # ベレー帽：斜めにかぶる、やわらかくふくらんだ帽子
    HP = np.array(((-.014, .094, 0), (-.012, .1035, 0), (.004, .1045, 0), (.008, .1065, 0), (.016, .124, .3), (.030, .138, .7), (.046, .137, 1), (.060, .120, 1), (.069, .088, 1), (.073, .045, 1), (.074, .0005, 1))); ht = np.r_[0, np.cumsum(np.hypot(np.diff(HP[:, 0]), np.diff(HP[:, 1])))]; hq = np.linspace(0, ht[-1], 30); HP = np.stack([PchipInterpolator(ht, HP[:, k])(hq) for k in range(3)], 1); c0 = np.array([.012, CHIN + .198, .022]); ax_ = norm(np.array([.30, 1, .22])); u = norm(np.cross(ax_, [0, 0, 1])); v = np.cross(u, ax_); a = np.linspace(-np.pi, np.pi, 91); rows = []; sh_ = np.array([.030, 0, .012])
    for hh, r, k in HP: rows.append(c0 + ax_ * hh + (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * r * (1 + (.025 * np.sin(a * 5) + .035 * np.cos(a * 2 + 1)) * k * (r > .02))[:, None] + sh_ * k)
    G = np.array(rows)[::-1]
    def br(p): p.fill(NV); p.put(above(p.v, .845, .006), GD); p.put(band(p.v, .865, .955, .006), IV); p.put(above(p.v, .958, .006), NV); p.dark(band((p.u * 10) % 1, -.1, .05, .03) * below(p.v, .66), .25); p.lite(ss(.45, .1, p.v), .10); constel(p, p.u * 6, p.v * 3, [(.6, 1.1), (1.0, 1.4), (1.5, 1.2), (1.9, 1.5), (2.3, 1.25)], GD, .11, .018); constel(p, p.u * 6, p.v * 3, [(3.6, 1.5), (4.1, 1.15), (4.6, 1.45), (5.2, 1.2)], GD, .11, .018)
    surf(b, G, 'cloth', br, W_HEAD, 520, True, c0); n_ = norm(-v * .80 + u * .20 + ax_ * .15); p_ = c0 + ax_ * -.002 + norm(-v * .80 + u * .20) * .106; gem(b, p_ + n_ * .002, n_, .0130, W_HEAD)
    for k in range(3): dr = norm(u * (.9 - .1 * k) + ax_ * (.55 + .35 * k)); c1 = p_ + n_ * .001 + u * .010; ribbon(b, [c1, c1 + dr * .036 + n_ * .006, c1 + dr * (.080 - k * .012) - n_ * .008], [(0, .003), (.45, .0095), (1, .001)], n_, ('#ffffff', ACC, '#ffffff')[k], W_HEAD, k == 1, 11, th=.0035, edge=(GD, 0))
    n_h = n_
    # 胴：白いブラウス、紺の編み上げ胴着、青いタイ
    torso(b, .96, 1.385, .0045, lambda p: (p.fill(IV), p.scroll(.034, '#c8c0ea', .5, m=(np.abs(p.X) > .046) * 1.), p.dark(band((np.abs(p.X) * 80) % 1, -.1, .14, .05) * band(np.abs(p.X), .010, .046) * (p.Z < 0) * above(p.Y, 1.17), .16), fold(p, np.abs(p.X), p.Y, .07, 1.26, 2, .04, .003, .02, .4)))
    G = tube(TORSO, 20, 80, off_=.0110, y0=1.000, y1=1.196); A = ang(G); G[..., 1] += ss(1.12, 1.196, G[..., 1]) * (-.022 * np.exp(-(A / .38) ** 2) + .012 * np.exp(-((np.abs(A) - .85) / .4) ** 2)) - ss(1.05, 1.0, G[..., 1]) * .030 * np.exp(-(A / .34) ** 2)
    surf(b, G, 'cloth', lambda p: (p.fill(NV), p.scroll(.034, '#5a62b4', .7, m=(np.abs(p.a) > .32) * 1.), p.put((np.abs(p.a) < .26) * 1., '#3d4488'), p.put(band(np.abs(p.a), .26, .30, .008), GD), p.dark(band(np.abs(np.abs(p.a) - .95), -1, .010, .008), .5), p.dark(band(np.abs(np.abs(p.a) - 1.75), -1, .010, .008), .5), p.put(np.maximum(below(p.v, .045, .008), above(p.v, .955, .008)), GD), stars(p, p.a * .10, p.Y, -.30, -.04, 1.02, 1.17, 6, GD, 3), stars(p, p.a * .10, p.Y, .04, .30, 1.02, 1.17, 6, GD, 4)), WT, 640, True, np.array([0, 1.1, .008]), extra=dict(a=A))
    for z in (-1, 1): ruffle(b, [on_torso(y, z * a, .0125)[0] for y, a in ((1.325, .03), (1.27, .06), (1.215, .05), (1.180, .03))], .034, on_torso(1.25, z * .2, .01)[1], WT, IV, 6, .30, side=z, edge=(GD, 0))   # 胸もとの縦のフリル
    for i in range(6): y = 1.012 + i * .026; [trim(b, [on_torso(y, k * .23, .0130)[0], on_torso(y + .013, 0, .0160)[0], on_torso(y + .026, -k * .23, .0130)[0]], .0016, W1(b, [0, y, 0]), IV) for k in (-1, 1)]
    # スカート：夜空の色が下へ明るくなる。下に白いフリルを2段
    SK = [(.655, .218, .204, .226, .010), (.72, .202, .182, .204, .010), (.80, .183, .151, .172, .010), (.90, .158, .110, .126, .009), (1.0, .122, .087, .088, .006)]; sub = lambda k: [(t[0], t[1] + k, t[2] + k, t[3] + k, t[4]) for t in SK]
    frill(b, .780, .655, sub(-.040), IV, waves=30, dep=.040, edge=(GD, 0)); frill(b, .800, .690, sub(-.028), '#e3dcff', waves=26, dep=.032, edge=(ACC, 1))
    def sk(p): t = np.clip((1.0 - p.Y) / .28, 0, 1); o = 1 - p.inn; p.fill(NV); p.put(ss(.35, 1.0, t) * .85, '#7a5ed0'); p.put(ss(.75, 1.0, t) * .45, '#c08af0'); [constel(p, p.a * .19, p.Y, [(x0, .800), (x0 + .035, .835), (x0 + .075, .812), (x0 + .105, .850)], GD, .0070, .0011) for x0 in np.arange(-.58, .5, .165)]; p.put(band(p.Y, .7285, .7565) * o, ACC, 1); p.braid(p.a * 17, (p.Y - .7425) / .0110, '#ffffff', .17, band(p.Y, .730, .755) * o); p.put(band(p.Y, .7575, .7610) * o, GD); p.put(band(p.Y, .7245, .728) * o, GD); stars(p, p.a * .19, p.Y, -.62, .62, .765, .95, 34, GD, 8, (.003, .005, .008)); p.put(p.inn, '#23264e')
    G = skirt(b, 1.0, .718, SK, sk, (20, .060), 160, 14, 520, .7); 
    # 右前の飾り布と、腰の帯、望遠鏡
    panel(b, .992, lambda u: .15 + .14 * u, .30, 1.12, lambda p: (p.fill(IV), p.put(ss(.3, 1., p.t) * .6, '#d6ccf8'), p.scroll(.050, '#bcb0e6', .5, m=(1 - p.inn)), p.put(band((1 - p.t) * p.L, .008, .032, .001) * (1 - p.inn), NV), p.braid(p.uu * 24, ((1 - p.t) * p.L - .020) / .0100, GD, .18, band((1 - p.t) * p.L, .009, .031, .001) * (1 - p.inn)), p.put(band(p.uu, .07, .10, .008) * (1 - p.inn), GD), constel(p, p.uu, p.t, [(.3, .3), (.55, .42), (.42, .6), (.7, .74)], GD, .07, .012), p.put(p.inn, ACC, 1)), flare=.115, off_=.0320, edge=(GD, 0), sway=.55, wavy=(1, .006))
    belt(b, .995, .0130, .0185, '#7a4a3c', GD, holes=False); c, n_ = on_torso(.995, .30, .026); star(b, c, n_, .020, GD, W1(b, c), th=.006); gem(b, c + n_ * .005, n_, .0065, W1(b, c))
    for i in range(3): P_ = [on_torso(.985 - .030 * np.sin(t * np.pi) * (1 + i * .5), .35 + t * (.62 + i * .06), .030 + .012 * np.sin(t * np.pi))[0] for t in np.linspace(0, 1, 12)]; trim(b, P_, .0016, WT, GD)
    c, n_ = on_torso(.935, 1.60, .068); W = W1(b, c); trim(b, [c + [-.002, .038, 0], c + [-.022, .062, .0]], .0022, W, GD); rod(b, [c + [0, .040, 0], c + [.003, -.015, .004]], [.0120, .0120], 'cloth', W, 16, '#7a4a3c'); rod(b, [c + [.003, -.015, .004], c + [.008, -.085, .010]], [.0145, .0160], 'cloth', W, 16, NV); [rod(b, [c + [.0005 - y_ * .06, y_, .001 - y_ * .07], c + [.0005 - y_ * .06, y_ - .007, .001 - y_ * .07]], r, 'cloth', W, 16, GD) for y_, r in ((.040, .0138), (-.012, .0158), (-.080, .0178))]
    # ケープ：外は青、すそに星座の帯。えりは白の立てえり
    def cp(p):
        o = 1 - p.inn; p.acc(p.t); p.scroll(.060, '#c9ecff', .30, m=ss(.66, .60, p.t) * o); p.put(band(p.t, .70, .945, .005) * o, NV); p.put(np.maximum(band(p.t, .690, .706, .004), band(p.t, .935, .950, .004)) * o, GD); p.put(above(p.t, .950, .004) * o, IV); X = p.a * 1.0; Y = p.t * 1.3
        for i in range(8): x0 = .45 + i * .70; constel(p, X, Y, [(x0, 1.00), (x0 + .14, 1.13), (x0 + .30, 1.02), (x0 + .46, 1.12)], GD, .040, .007)
        stars(p, X, Y, .4, 6., .25, .82, 26, '#ffffff', 11, (.018, .026, .038)); p.put(p.inn, IV); p.put(p.inn * ss(.80, .72, p.t), ACC, 1); p.put(below(p.e, .05, .01) * o, GD)
    cape(b, 1.372, 1.150, .42, 2 * np.pi - .42, .012, .060, cp, 110, 16, .45, flare=.8, wavy=(11, .10), arm=.074, hem=lambda a: .030 * np.cos(a - np.pi) ** 2 * (np.cos(a - np.pi) > 0) - .012 * np.exp(-((np.abs(np.sin(a)) - 1) / .3) ** 2), sim=1)
    underlace(b, 1.370, 1.118, .44, 2 * np.pi - .44, .005, .052, '#fbf8ff', .45, flare=.8, wavy=(11, .10), arm=.060, hem=lambda a: .030 * np.cos(a - np.pi) ** 2 * (np.cos(a - np.pi) > 0) - .012 * np.exp(-((np.abs(np.sin(a)) - 1) / .3) ** 2), sim=2)
    standc(b, lambda p: (p.fill(IV), p.put(above(p.h, .88, .02) * (1 - p.inn), GD), p.put(band(p.e, -1, .02, .004) * (1 - p.inn), GD)), 1.350, 1.408, gap=.26)
    c, n_ = on_torso(1.340, 0, .024); bow(b, c + [0, .006, 0], n_, (0, 1, 0), .062, NV, W1(b, c), tails=2.0, edge=(GD, 0), knot=GD, sway=.35); crest(b, c + n_ * .018 + [0, .004, 0], n_, .032, W1(b, c), 'moon'); trim(b, [on_torso(1.335, z, .028)[0] for z in np.linspace(-.6, .6, 13)] , .0018, W1(b, c), GD)
    for s in (-1, 1):
        sleeve(b, s, [(.075, .038, .041, -.006), (.120, .0425, .0450, -.004), (.170, .0390, .0420, -.003), (.215, .0370, .0400, -.003), (.28, .041, .044, -.002), (.34, .048, .052, -.006), (.42, .056, .061, -.013), (.456, .0545, .0595, -.014), (.473, .040, .043, -.006), (.482, .031, .033, -.002)], lambda p: (p.fill(IV), p.put(below(p.x, .318), ACC, 1), p.scroll(.060, '#c9ecff', .30, m=below(p.x, .300)), stars(p, p.q * .05, p.x, -.16, .16, .345, .47, 7, GD, 12, (.005, .007)), fold(p, p.q, p.x, 2.0, .34, 4, 1., .004, .016), fold(p, p.q, p.x, -2.0, .34, 3, 1., .004, .018), p.dark(band((p.q * 3.4) % 1, .30, .70, .22) * ss(.40, .485, p.x), .34), p.put(band(p.x, .318, .323), GD)), open_=False)
        sleeve(b, s, [(.470, .0450, .0470, -.002), (.480, .0385, .0405), (.492, .0315, .0330), (.505, .0290, .0305), (.522, .0290, .0305), (.532, .0330, .0345), (.540, .0360, .0375)], lambda p: (p.fill(NV), p.put(np.maximum(below(p.x, .4745), above(p.x, .536)), GD), p.put(band(p.x, .508, .518), ACC, 1), p.put(p.inn, IV)), nx=12)
        hand(b, s, lambda p: p.fill('#f8f4ee').put((p.fi < .5) * band(p.x, .000, .006), GD) and gmark(p, 'moon', '#e0b45c'))
        tights(b, s, '#2f2b5e', fn=lambda p: (p.put(ss(.78, .42, p.Y) * .85, '#8a6fd6'), stars(p, p.a * .06, p.Y, -.17, .17, .42, .78, 46, '#efe9ff', 9, (.0018, .0025, .0055)), [constel(p, p.a * .062, p.Y, [(x0 + a, y0 + d) for a, d in ((0, 0), (.022, .030), (.010, .062), (.040, .090), (.062, .070))], GD, .0050, .0008) for x0, y0 in ((.035, .56), (-.085, .48))]), brief=True)
        boot(b, s, .385, lambda p: (p.fill('#4c3f86'), p.put(ss(.32, .06, p.Y) * .6, '#2f2a62'), p.scroll(.034, '#a99be8', .8, m=above(p.Y, .10)), [(p.put(ss(.0100, .0092, np.hypot(np.abs(p.X - s * .08) * 0 + (p.Z - .012), p.Y - y_)) * (np.abs(p.X - s * .08) > .02), GD), p.put(ss(.0092, .0084, np.hypot(p.Z - .012 - dx, p.Y - y_)) * (np.abs(p.X - s * .08) > .02), '#4c3f86')) for y_, dx in ((.270, .0045), (.236, .010), (.202, .030), (.168, -.010))], p.put(band(np.abs(p.X - s * .08), -1, .016) * (p.Z < .01) * band(p.Y, .055, .37), IV), p.put(band(np.abs(p.X - s * .08), .016, .0185) * (p.Z < .01) * band(p.Y, .055, .37), GD), p.put(above(p.Y, .352), NV), p.put(band(p.Y, .345, .352), GD), p.put((p.Z < -.096) * below(p.Y, .062), NV), p.put(band(p.Z, -.096, -.090) * below(p.Y, .07), GD), p.dark(band(np.abs(p.Z - .025), -1, .0010) * band(p.Y, .07, .34), .5), fold(p, p.Z, p.Y, .05, .11, 3, .04, .004, .014, 0, .5)), SOLE('#2f2858', GD), heel=.046, sole_h=.012, laces=(.095, .325, NV))
        legruffle(b, s, .384, .0100, .030, IV, 11, .25, edge=(GD, 0), layers=2); q_ = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; rod(b, ring(q_[0](.387) + .010, q_[1](.387) + .010, q_[2](.387) + .010, q_[3](.387), .387, n=36, cx=s * .08), .0032, 'cloth', w_leg(b, np.array([[s * .08, .387, .02]]), SD(s))[0], 7, GD, cap=False); armruffle(b, s, .536, .0345, .026, IV, waves=8, amp=.34, edge=(GD, 0), layers=2)
        shoebit(b, s, 'moon', GD); W_ = w_leg(b, np.array([[s * .08, .35, .02]]), SD(s))[0]; crest(b, [s * .1300, .330, .012], (s, 0, -.1), .022, W_, 'moon')
    # 飾り：星の耳飾り、帽子のまわりをめぐる金の輪、帽子から流れる布、星の鎖
    for s in (-1, 1): earring(b, s, ACC, 1, .046, star_=True)
    c1 = c0 + ax_ * .022 + sh_ * .75; t_ax = norm(ax_ + u * .16 + v * .05); u2 = norm(np.cross(t_ax, [0, 0, 1])); v2 = np.cross(u2, t_ax); q_ = np.linspace(0, 2 * np.pi, 73); [rod(b, c1 + (u2 * np.cos(q_)[:, None] + v2 * np.sin(q_)[:, None]) * R0, r0, 'cloth', W_HEAD, 7, cl, tm, cap=False) for R0, r0, cl, tm in ((.147, .0022, GD, 0), (.153, .0013, ACC, 1))]
    for a_, r_ in ((2.2, .0115), (4.0, .0080), (5.6, .0095)): e_ = u2 * np.cos(a_) + v2 * np.sin(a_); star(b, c1 + e_ * .150, e_, r_ * 1.2, '#fff6c8', W_HEAD, k=4, inner=.34, th=.006)
    a_ = 3.1; e_ = u2 * np.cos(a_) + v2 * np.sin(a_); ball(b, c1 + e_ * .170, .0105, 'cloth', W_HEAD, ACC, 1, n=16)
    p1 = c0 + u * .088 + v * .060 - ax_ * .004
    for k, L in ((0, .36), (1, .28)): sash(b, [p1 + [-.0, 0, 0], p1 + [.002 - k * .018, -.05, .030 + k * .008], p1 + [-.010 - k * .030, -L * .5, .062 + k * .010], p1 + [-.016 - k * .040, -L, .092]], [(0, .006), (.3, .012), (1, .016)], (.6, 0, .8), W_HEAD, NV, '#8f6ae0', pat=ptn_star(GD, 6 + k, 14), sway=.7, tassel=k == 0)
    beads(b, [on_torso(.992, -.28, .030)[0], on_torso(.948, -.46, .050)[0], on_torso(.934, -.70, .060)[0], on_torso(.950, -.94, .056)[0], on_torso(.992, -1.12, .030)[0]], WT, n=21); [ball(b, on_torso(.992, a_, .031)[0], .0050, 'cloth', WT, GD, n=10) for a_ in (-.28, -1.12)]; star(b, on_torso(.934, -.70, .066)[0] - [0, .012, 0], (-.6, 0, -.8), .0140, GD, W1(b, on_torso(.934, -.70, .066)[0]), k=4, inner=.32, th=.004)
    garter(b, -1, .600, NV, rib=None)
    # ---- 夜空の長いすそ、背中に浮く天球儀、帽子の三日月 ----
    hm = lambda a: .150 * np.cos(a) + .02
    def ct(p):
        satin(p, NV, '#10122e', p.t); p.put(ss(.45, 1.05, p.t) * .55 * p.o, '#5a55a8'); hemfil(p, p.x, p.e, .210, .054, o=p.o)
        [constel(p, np.abs(p.x), p.e, [(x0 + dx, y0 + dy) for dx, dy in Q_], GY, .0105, .0012) for x0, y0, Q_ in ((.045, .200, ((0, 0), (.040, .060), (.010, .115), (.070, .160), (.120, .120))), (.215, .185, ((0, .02), (.050, .0), (.090, .060), (.050, .110), (.100, .170))))]; stars(p, np.abs(p.x), p.e, .0, .46, .14, .62, 150, GY, 4, (.0014, .0020, .0030, .0065)); r_ = np.hypot(p.x, p.e - .300); [p.put(ss(.0009, .0004, np.abs(r_ - R_)) * p.o, GD) for R_ in (.030, .0345)]; p.put(spark4(p.x, p.e - .300, .027) * p.o, GD)
    coat(b, .330, 1.22, CT, ct, hm, ('#4a4790', 0))
    b.hc = [0, 1.215, .185]; C_ = np.array(b.hc); N_ = np.array([0, 0, 1.])
    with floating(b, 'halo'):
        def rg(p): p.fill(NV); f3 = (((p.an / (2 * np.pi) * 12 + .5) % 1) - .5) * 2 * np.pi / 12 * p.r; p.put(spark4(f3, p.r - .0935, .0075), GY); f_ = np.abs(((p.an / (2 * np.pi) * 48) % 1) - .5) * 2 * np.pi / 48 * p.r; p.put((f_ > np.pi / 48 * p.r - .0006) * (np.abs(p.r - .1005) < .0022), GD)
        disc(b, C_, N_, .084, .104, rg, W_BACK, px=1500); [torus(b, C_, R_, r_, N_, 'cloth', W_BACK, GD, n=48, m=6) for R_, r_ in ((.084, .0020), (.104, .0024), (.058, .0014))]
        blades(b, C_, N_, [(i * np.pi / 8, (.024, .010)[i % 2], (.0046, .0030)[i % 2]) for i in range(16)], W_BACK, base=.105); star(b, C_, N_, .040, GD, W_BACK, k=4, inner=.24, th=.008); star(b, C_ + [0, 0, .003], N_, .026, GD, W_BACK, k=4, inner=.30, th=.008, up=(1, 1, 0)); gem(b, C_ + [0, 0, .009], N_, .0085, W_BACK)
        for a, R_ in ((.6, .0070), (2.7, .0050), (4.5, .0060)): ball(b, C_ + np.array([np.cos(a), np.sin(a), 0]) * .058, R_, 'cloth', W_BACK, GY, n=12)
    with floating(b, 'float'): [torus(b, C_, R_, r_, ax, 'cloth', W_BACK, GD, n=48, m=6) for R_, r_, ax in ((.074, .0016, (.55, .35, 1)), (.070, .0014, (-.45, .60, 1)))]
    crest(b, p_ + n_h * .012 + u * .012, n_h, .040, W_HEAD, 'moon')

def mihari2(b):  # ミハリ（別の姿）：森の測量士。葉の耳のついたフード、編み物の服、地図とかばん
    MOT[0], TRM[0] = 'leaf', 'laurel'
    D, h, _, _ = H_mihari2(b); CR, OL, BR, GD, DG, LB = '#f3ecdc', '#33453a', '#3a332c', '#f4cf8a', '#26352d', '#4a4036'; WT = lambda P: w_torso(b, P); knit = lambda p, k=14: p.dark(band((np.abs(p.a) * k + .15 * np.sin(p.Y * 700)) % 1, -.1, .16, .06), .13)
    q = h.at(50, .205, .034); o = norm(q - HC)   # 葉と木の実の髪かざり
    for a, L in ((.45, .060), (-.30, .068), (-1.05, .050)): u = np.array([np.cos(a) * .6, np.sin(a), .5]); u = norm(u - o * (u @ o)); ribbon(b, [q, q + u * L * .5 + o * .010, q + u * L - o * .004], [(0, .003), (.4, .0155), (.8, .007), (1, .001)], o, '#4fa866', W_HEAD, 0, 13, th=.004, edge=('#a8e58a', 0))
    for k in (-1, 0, 1): ball(b, q + o * .010 + np.array([k * .008, -.004 - abs(k) * .003, 0]), .0075, 'cloth', W_HEAD, '#ff705e')
    # 胴：編み物のタートルネック、深緑のつなぎ
    torso(b, .96, 1.388, .0050, lambda p: (p.fill(CR), knit(p)))
    G = np.array([ring(.044 + r, .041 + r, .047 + r, .018, y, n=48) for y, r in ((1.412, .003), (1.418, .008), (1.414, .0125), (1.400, .0145), (1.384, .013), (1.366, .012))]); surf(b, G, 'cloth', lambda p: (p.fill(CR), p.dark(band((p.u * 44) % 1, -.1, .22, .08), .18), p.put(band(p.v, .46, .54, .02), ACC, 1)), WT, 800, True, np.array([0, 1.39, .018]))
    G = tube(TORSO, 24, 80, off_=.0105, y0=.90, y1=1.225); A = ang(G); G[..., 1] += ss(1.13, 1.225, G[..., 1]) * (-.045 * np.exp(-(A / .75) ** 6) - .050 * (1 - np.exp(-(A / .95) ** 6)) + .035 * np.exp(-((np.abs(A) - np.pi) / .5) ** 2))
    def ov(p): ax = np.abs(p.X); fr = np.abs(p.a) < 1.5; p.fill(DG); p.put(ss(1.0, 1.2, p.Y) * .35, '#5f8a62'); p.scroll(.044, '#86ad76', .50, m=(ax > .046) * 1.); p.dark(above(p.v, .955, .008), .3); seams(p); p.dark(band(ax, -1, .0010) * fr * below(p.Y, 1.10), .4); p.put(band(ax, .0, .044) * band(p.Y, 1.115, 1.180) * fr, mix(DG, '#ffffff', .14)); p.put(band(ax, .0, .044) * band(p.Y, 1.172, 1.180) * fr, GD); p.dark(band(np.maximum(np.abs(ax) - .040, np.abs(p.Y - 1.147) - .029), -.0008, .0008) * fr, .5); [p.put(leafk(p.X - z * .003, p.Y - 1.126 - k * .011, .95 if z > 0 else np.pi - .95, .019 - k * .003, .0050) * fr, '#cfe39a') for k in range(3) for z in (-1, 1)]; p.put(ln(p.X, .0009) * band(p.Y, 1.124, 1.162) * fr, '#cfe39a'); p.put(ss(.0042, .0032, np.hypot(p.X, p.Y - 1.165)) * fr, '#ff8f7a'); fold(p, ax, p.Y, .08, 1.06, 3, .035, .0035, .018, .4)
    surf(b, G, 'cloth', ov, WT, 640, True, np.array([0, 1.05, .008]), extra=dict(a=A))
    for z in (-1, 1): ribbon(b, [on_torso(y, z * a, .0150)[0] for y, a in ((1.225, .42), (1.27, .47), (1.32, .58), (1.352, .85))], [(0, .0115), (1, .0115)], (z * .2, 0, -1), DG, WT, 0, 12, th=.004, edge=(GD, 0)); button(b, 1.225, z * .42, .0085, GD, .0175)
    for z in (-1, 1): panel(b, .984, lambda u: .097 + .085 * np.sin(np.clip(u, 0, 1) * np.pi) ** .8, z * 1.72, z * .62, lambda p: (p.fill('#5f9a7f', 1), p.put(ss(.1, 1., p.t) * .8, '#1d3a2d', 1), p.put(ln((p.uu - .5) * .20, .0011) * (1 - p.inn), GD), [p.put(ln(np.abs(p.uu - .5) * .20 * .8 - (p.t * p.L - t0), .0009) * (p.t * p.L > t0) * (1 - p.inn), GD) for t0 in (.012, .040, .068, .096)], p.put(p.inn, DG)), flare=.046, off_=.0265, off0=.0130, edge=(GD, 0), sway=.4, wavy=(.5, .010))   # 腰の葉
    belt(b, .985, .0150, .0165, BR, GD); belt(b, .955, .0075, .0210, LB, GD, holes=False, slant=-.030)
    # 肩のポンチョ：毛糸の山形もようと、ふさ飾り
    def pon(p):
        o = 1 - p.inn; z = np.abs(((p.a * 4.4) % 1) - .5) * 2; p.fill(CR); p.put(above(p.t, .84, .005) * o, ACC, 1); p.put(band(p.t, .70 + z * .060, .745 + z * .060, .005) * o, ACC, 1); p.put(band(p.t, .60 + z * .060, .625 + z * .060, .005) * o, OL); p.put(band(p.t, .815, .840, .004) * o, GD); d_ = np.abs(((p.a * 4.4 + .5) % 1) - .5) * .20 + np.abs(p.t - .50); p.put(ss(.062, .054, d_) * o, OL); p.put(ss(.030, .022, d_) * o, GD); kx = ((p.a * 4.4) % 1 - .5) * 2; ky = p.t * 7.5
        for sg in (-1, 1): st = .20 * np.sin(ky * 2 * np.pi) * sg; dd = np.abs(kx - st); up = (np.cos(ky * 2 * np.pi) * sg > 0); p.dark(band(dd, .10, .165, .02) * below(p.t, .56, .01) * o, .30); p.lite(ss(.10, .02, dd) * below(p.t, .56, .01) * o * up, .5)   # なわ編み
        for q0 in (.40, .52, .64, .76): p.dark(ss(.035, .015, np.abs(np.abs(kx) - q0)) * below(p.t, .56, .01) * o, .16)
        p.braid(p.a * 9.5, (p.t - .888) / .034, CR, .2, band(p.t, .848, .928, .004) * o); p.put(p.inn, mix(CR, OL, .4))
    def pon(p): o = 1 - p.inn; satin(p, '#2f5a48', '#16271f', p.t, 1); e = (1 - p.t) * .222; x = (((p.a - np.pi) * .175)); hemfil(p, x, e, .1571, .043, o=o); fe = .55 - np.abs(x); [p.put(band(fe, a_, c_, .0005) * o, GD) for a_, c_ in ((.012, .0150), (.0185, .0198))]; p.dark(band(((p.a - np.pi) * 12 / np.pi) % 1, .46, .54, .05) * band(p.t, .08, .50, .06) * o, .22); p.put(band(p.t, .0, .05, .01) * o, GD); 0; p.put(p.inn, CR)
    G = cape(b, 1.372, 1.150, .05, 2 * np.pi - .05, .013, .070, pon, 128, 16, .5, flare=.75, wavy=(8, .10), arm=.076, hem=lambda a: .050 * np.exp(-((a - np.pi) / .9) ** 2) + .040 * (np.exp(-(a / .6) ** 2) + np.exp(-((a - 2 * np.pi) / .6) ** 2)), sim=1)
    R_ = G[15]; WC = lambda P: np.broadcast_to(w_ca(b, P, w_torso(b, P)).mean(0), (len(P), NB))
    for i in range(10, 119, 4): c = R_[i]; ball(b, c + [0, -.004, 0], .0052, 'cloth', WC, CR, sway=.5, n=8); rod(b, [c + [0, -.006, 0], c + [0, -.024, 0]], [.0032, .0055], 'cloth', WC, 7, CR, sway=.55)
    c, n_ = on_torso(1.348, 0, .034); W = W1(b, c)
    for z in (-1, 1): trim(b, [c, c + [z * .012, -.012, -.004], c + [z * .016, -.060, -.008], c + [z * .020, -.110, -.012]], .0024, W, BR, sway=.2); ball(b, c + [z * .020, -.118, -.012], .0110, 'cloth', W, ACC, 1, sway=.25); None
    crest(b, c + n_ * .010, n_, .038, W, 'leaf')
    # 背中にたらしたフード：葉の耳つき
    t = np.linspace(-1, 1, 49); rows = []
    for v in np.linspace(0, 1, 18): th = v * np.pi * 1.2; a = t * 2.55 + np.pi; w = .064 * np.cos(t * 1.50) ** 1.7 + .010 + .020 * np.exp(-(t / .30) ** 2) * v + .0042 * np.sin(t * 15 + .6) * np.sin(v * np.pi) * ss(1., .6, np.abs(t)); c = np.stack([np.sin(a) * .076, 1.368 - .022 * np.cos(t * 1.4) * v, .030 - np.cos(a) * .076], 1); od = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1); rows.append(c + od * (w * (1 - np.cos(th)) * .76 + (.008 + .010 * ss(.1, .5, np.abs(t))) * v)[:, None] + np.array([0, 1, 0]) * (w * np.sin(th) * .85 - (.018 * np.cos(t * 1.5) ** 2 + .074 * np.exp(-(t / .36) ** 2)) * v ** 1.6 + .010 * ss(.25, .7, np.abs(t)) * v)[:, None])
    G = np.array(rows); inn = np.zeros(G.shape[:2]); inn[:6] = 1; surf(b, G, 'cloth', lambda p: (p.fill(CR), p.put(p.inn, OL), p.put(band(p.v, .36, .42, .01), ACC, 1), p.put(band(p.v, .42, .435, .006), GD), p.put(ss(.45, 1., p.v) * .55, '#d8cdbb'), p.dark(ss(.34, .02, np.abs(((p.u - .5) * 11 + .25 * np.sin(p.v * 5)) % 1 - .5)) * ss(.44, .62, p.v) * ss(.36, .22, np.abs(p.u - .5)), .10), p.put(band(np.abs(p.u - .5), -1, .0035, .0012) * above(p.v, .44, .004), ACC, 1), p.put(band(np.abs(p.u - .5), .0060, .0072, .0006) * above(p.v, .44, .004), GD)), WT, 520, extra=dict(inn=inn), out_=(0, 1, 0))
    c = G[:, 24][int(np.argmin(G[:, 24, 1]))]; ball(b, c + [0, -.002, .004], .0075, 'cloth', WT, GD); tassel(b, c + [0, -.008, .004], .046, ACC, WT, 1, sway=.4)   # フードの先の房
    for s in (-1, 1):
        sleeve(b, s, [(.075, .038, .041, -.006), (.120, .0425, .0450, -.004), (.170, .0390, .0420, -.003), (.215, .0370, .0400, -.003), (.28, .041, .043, -.003), (.34, .045, .048, -.005), (.42, .052, .056, -.012), (.452, .0505, .0545, -.012), (.468, .038, .040, -.005), (.478, .030, .032, -.002)], lambda p: (p.fill(CR), p.dark(band((np.abs(p.q) * 5) % 1, -.1, .16, .06), .12), p.put(below(p.x, .285), '#26493b', 1), p.put(band(p.x, .285, .290), GD), p.put(band(p.x, .345, .379), ACC, 1), p.braid(p.q * 5.2, (p.x - .362) / .0135, CR, .2, band(p.x, .347, .377)), p.put(np.maximum(band(p.x, .341, .345), band(p.x, .379, .383)), GD), fold(p, p.q, p.x, 2.0, .36, 4, 1., .004, .016)), open_=False)
        sleeve(b, s, [(.465, .0430, .0445, -.002), (.475, .0365, .0380), (.490, .0320, .0335), (.515, .0290, .0305), (.532, .0300, .0320)], lambda p: (p.fill(LB), p.put(np.maximum(below(p.x, .4695), above(p.x, .527)), GD), p.dark(band((p.q * 2.4) % 1, -.1, .08, .04), .3)), open_=False, nx=9)
        hand(b, s, lambda p: p.fill(BR).put((p.fi < .5) * band(p.x, .004, .010), GD).put((p.fi > .5) * above(p.x, .55, .01), D['skin'][0]).put((p.fi > .5) * band(p.x, .52, .56, .01), LB) and gmark(p, 'leaf', GD), nail=D['skin'][0])
        tights(b, s, '#5d4334', fn=lambda p: (p.dark(band((np.abs(p.a) * 5) % 1, -.1, .14, .05), .18), legline(p, .85, GD)))
        leg(b, s, .740, .93, .0090, lambda p: (satin(p, DG, '#17211b', ss(.93, .74, p.Y)), p.put(below(p.Y, .762), CR), p.lace(p.a * .10, p.Y - .7405, .020), p.put(band(p.Y, .762, .766), GD), hemfil(p, (p.a - 1.1) * .105, p.Y - .766, .165, .040, line=(9, 9)), seams(p)), 'cloth', grow=lambda y: .13 * ss(.89, .75, y))
        boot(b, s, .315, lambda p: (p.fill(LB), p.put(ss(.28, .06, p.Y) * .5, '#8a5638'), p.scroll(.036, '#d9a878', .5, m=above(p.Y, .10)), p.put((p.Z < -.094) * below(p.Y, .064), BR), p.put(band(p.Z, -.094, -.088) * below(p.Y, .07), GD), p.put(band(np.abs(p.X - s * .08), -1, .017) * (p.Z < .0) * band(p.Y, .055, .30), CR), p.put(above(p.Y, .292), BR), p.put(band(p.Y, .286, .292), GD), p.put(band(p.Y, .120, .138) * (p.Z > -.03), BR), p.dark(band(np.abs(p.Z - .025), -1, .0010) * band(p.Y, .07, .28), .5)), SOLE('#57382a', GD), heel=.026, sole_h=.020, k=1.06, laces=(.090, .270, BR))
        shoebit(b, s, 'leaf', GD); leg(b, s, .305, .440, .0065, lambda p: (p.fill(CR), p.dark(band((np.abs(p.a) * 6) % 1, -.1, .18, .06), .16), p.put(band(p.Y, .372, .408), ACC, 1), p.braid(p.a * 5, (p.Y - .390) / .0125, CR, .2, band(p.Y, .374, .406)), p.put(np.maximum(band(p.Y, .367, .371), band(p.Y, .409, .413)), OL)), 'cloth', ny=14, grow=lambda y: .10 * ss(.36, .32, y)); q_ = np.linspace(-np.pi, np.pi, 31); f_ = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; rod(b, ring(f_[0](.440) + .008, f_[1](.440) + .008, f_[2](.440) + .008, f_[3](.440), .440, n=30, cx=s * .08), .0065, 'cloth', w_leg(b, np.array([[s * .08, .44, .02]]), SD(s))[0], 9, CR, cap=False)
    # 腰の布、肩かけかばんと巻いた地図、葉のかざり
    # 飾り：木の実の耳飾り、三つ編み、フードから流れる葉の布、ももの革帯と小物入れ
    earring(b, 1, '#ff705e', 0, .044); earring(b, -1, '#ff705e', 0, .044)
    P_ = np.array([h.at(-62, .150, .040), h.at(-64, .080, .040), h.at(-60, .010, .039), h.at(-54, -.055, .058), h.at(-50, -.108, .083)])
    for k in range(3): t = np.linspace(0, 1, 40); C = np.stack([PchipInterpolator(np.linspace(0, 1, 5), P_[:, j])(t) for j in range(3)], 1); w_ = .0062 * (1 - .35 * t); C = C + np.stack([np.sin(t * 26 + k * 2.094) * w_, 0 * t, np.sin(t * 52 + k * 4.188) * w_ * .5], 1); h.clump(C, .0074, th=.62, n=44, tips=[(-1, 1, .97, 1., 0, 0)], prof=[(0, .9), (1, .75)], xyz=True, kn=.25, sway=.7, smooth=0, vr=(.2, .95))
    _p = np.array(P_, float); _s = spl(_p, 40); b.hch = [[_s[4], _s[15], _s[27], _s[39] + [0, -.035, 0]]]; b.hlim = .040   # ゆれるのは三つ編みだけ（広くすると、そばの短い髪まで横へのびる）
    e_ = P_[-1]; torus(b, e_ + [0, .006, 0], .0075, .0028, (0, 1, 0), 'cloth', W_HEAD, ACC, 1, sway=.4, n=14, m=6) if 0 else bow(b, e_ + [0, .004, -.008], (0, 0, -1), (0, 1, 0), .026, ACC, W_HEAD, 1, tails=1.4, edge=(CR, 0), sway=.5); h.clump([e_, e_ + [0, -.018, 0], e_ + [.004, -.044, .002]], .0085, th=.6, n=12, xyz=True, sway=.7, vr=(.7, 1))
    legband(b, 1, .640, .0085, .0060, BR, GD); W = w_leg(b, np.array([[.08, .64, 0]]), '_r')[0]; box(b, [.080 + .068, .632, .004], (.009, .026, .020), np.eye(3), 'cloth', W, .006, LB); box(b, [.080 + .070, .646, .004], (.0095, .012, .021), np.eye(3), 'cloth', W, .005, BR); ball(b, [.080 + .080, .640, .004], .0040, 'cloth', W, GD, n=8)
    # ---- 金の枝角、葉を重ねた長いマント ----
    for z in (-1, 1):
        b0 = h.at(z * 36, .222, .006); M = [b0 - [0, .02, 0], b0 + [z * .018, .016, .006], b0 + [z * .034, .038, .020], b0 + [z * .034, .062, .038], b0 + [z * .022, .084, .050]]; rod(b, spl(M, 20), np.linspace(.0060, .0010, 20), 'cloth', W_HEAD, 8, GD); torus(b, b0 + [z * .012, .014, .001], .0098, .0028, (z * .6, 1, 0), 'cloth', W_HEAD, GD, n=16, m=6)
        for t_, d_, L in ((.38, (.95, .40, .10), .030), (.66, (.90, .60, .30), .028)):
            p0 = spl(M, 41)[int(t_ * 40)]; d_ = norm(np.array(d_) * [z, 1, 1]); rod(b, spl([p0, p0 + d_ * L * .55, p0 + d_ * L + [0, L * .28, 0]], 9), np.linspace(.0036, .0008, 9), 'cloth', W_HEAD, 7, GD)
        for t_, L in ((.42, .030),): p0 = spl(M, 41)[int(t_ * 40)] + [z * .008, .002, -.002]; beads(b, [p0, p0 - [0, L * .5, 0], p0 - [0, L, 0]], W_HEAD, r=.0018, n=9); star(b, p0 - [0, L + .010, 0], (0, 0, -1), .0065, GY, W_HEAD, k=4, inner=.35, th=.004)
        for a_, L in (): u_ = norm(np.array([z * np.cos(a_), np.sin(a_), .15])); q_ = b0 + [z * .010, -.006, -.010]; ribbon(b, [q_, q_ + u_ * L * .5 + [0, 0, -.008], q_ + u_ * L], [(0, .003), (.42, .0125), (.8, .006), (1, .0006)], (z * .3, .1, -1), '#7fbf9a', W_HEAD, 0, 10, th=.0035, edge=(GD, 0))
        gem(b, b0 + [z * .010, -.004, -.018], (z * .35, .1, -1), .0085, W_HEAD)
    def lf(k):
        def f(p):
            p.fill('#4d8068', 1); p.put(ss(.0, .75, p.t), '#1d3a2d', 1); v_ = p.y - np.abs(p.x) * 1.05; g = np.abs(((v_ / .062) % 1) - .5) * .062; p.dark(ss(.012, .0, g) * .8, .2); p.put(ss(.0013, .0007, g) * (np.abs(p.x) > .003) * (p.d > .011) * p.o, GD); p.put(ln(p.x, .0026) * (p.e > .012) * p.o, GD); g2 = np.abs((((p.y + np.abs(p.x) * .7) / .0145) % 1) - .5); p.lite(ss(.12, .05, g2) * .8, .08); p.put(band(p.d, .0075, .0092, .0005) * p.o, GD)
        return f
    LFW = [(0, .010), (.22, .024), (.34, .056), (.50, .086), (.72, .070), (.92, .026), (1, .003)]
    for pts, w_ in (([(-.104, 1.262, .106), (-.158, 1.12, .122), (-.210, .90, .185), (-.225, .68, .205)], .74), ([(.104, 1.262, .106), (.158, 1.12, .122), (.210, .90, .185), (.225, .68, .205)], .74), ([(-.066, 1.275, .118), (-.098, 1.10, .146), (-.130, .80, .225), (-.140, .48, .255)], .94), ([(.066, 1.275, .118), (.098, 1.10, .146), (.130, .80, .225), (.140, .48, .255)], .94), ([(0, 1.368, .110), (0, 1.08, .168), (0, .72, .255), (0, .30, .295)], 1.10)):
        sheet(b, pts, [(a, v_ * w_) for a, v_ in LFW], (pts[1][0] * 2.2, .2, 1), lf(0), mantle_w(b), ('#16271f', '#2f5a48', 0, GD, 0, 0), n=24, cup=.30, tl=.1, sway=.9, ph=pts[1][0] * 9, sh=(np.sign(pts[0][0]), 0, 'lf%.2f' % w_) if pts[0][0] else None)

def iwato(b):  # イオリ：社を守る巫女の盾役。白い広袖、金の胸当てと肩当て、すみれ色の長いはかま
    b.tuck = (1.05, 0.022)
    MOT[0], TRM[0] = 'shippo', 'kikko'
    D, h, _, _ = H_iwato(b); IV, GD, VI, PU, DK, RD = '#fbf8f3', '#f4cf8a', '#6a4cb0', '#46348a', '#2b2742', '#e0506a'; WT = lambda P: w_torso(b, P)
    # 髪かざり：花と金のたれ飾り、後ろの大きな青いリボン、両わきの組みひも
    for z in (1, -1):
        q = h.at(z * 60, .186, .034); o = norm(q - HC); up = norm(np.array([0, 1, 0]) - o * o[1]); r = np.cross(up, o)
        if z > 0:
            for k, (R1, cl) in enumerate(((.040, '#ffffff'), (.026, '#ffd3e2'))):
                for i in range(5): a = i * 1.2566 + k * .63; u = up * np.cos(a) + r * np.sin(a); ribbon(b, [q + o * (.003 + k * .004), q + u * R1 * .5 + o * (.013 + k * .003), q + u * R1 + o * (.006 + k * .006)], [(0, .004), (.5, R1 * .42), (.85, R1 * .34), (1, R1 * .12)], o + u * -.3, cl, W_HEAD, 0, 10, th=.0035)
            gem(b, q + o * .015, o, .0062, W_HEAD, '#ffd34d')
            for k in (-1, 0, 1): p0 = q + r * k * .012 - up * .026; L = .034 + .012 * (k == 0); trim(b, [p0, p0 - [0, L, 0]], .0014, W_HEAD, GD, sway=.2); ribbon(b, [p0 - [0, L, 0], p0 - [0, L + .012, 0], p0 - [0, L + .026, 0]], [(0, .003), (.6, .0075), (1, .002)], o, GD, W_HEAD, 0, 6, th=.003, sway=.2)
        else: torus(b, q, .0120, .0040, o, 'cloth', W_HEAD, GD)
        for k in (0, 1): trim(b, [q + r * (k - .5) * .012, q + [z * .012, -.050, -.004] + r * (k - .5) * .016, q + [z * .016, -.120, -.002] + r * (k - .5) * .010, q + [z * .010, -.190 - k * .02, .002] + r * (k - .5) * .014], .0026, W_HEAD, ACC, 1, n=16, sway=.5); ball(b, q + [z * .010, -.196 - k * .02, .002] + r * (k - .5) * .014, .0055, 'cloth', W_HEAD, GD, sway=.55, n=10)
    q = h.at(180, .206, .040); bow(b, q + [0, -.030, 0], (0, .25, 1), (0, 1, 0), .074, ACC, W_HEAD, 1, tails=3.6, edge=(IV, 0), knot=GD, tilt=.26, sway=.75)
    # 白い小袖と重ねえり
    torso(b, .96, 1.384, .0040, lambda p: (p.fill(IV), p.scroll(.044, '#cdbfe8', .5), p.put(fil(np.abs(p.X) - .086, p.Y - 1.292, .046) * (p.Z < 0), '#c9963c'), fold(p, np.abs(p.X), p.Y, .07, 1.12, 3, .05, .004, .02, .4)))
    for z in (-1, 1):   # えり（左前）
        for k, (cl, tm, w) in enumerate(((RD, 0, .0100), (IV, 0, .0100), (ACC, 1, .0115))): P_ = [on_torso(y, z * a - .02 * k * z, .0075 + k * .0030 + (.002 if z < 0 else 0))[0] + np.array([z * (.004 + k * .008), 0, 0]) for y, a in ((1.372, .95), (1.340, .62), (1.290, .34), (1.235, .10), (1.200, -.06))]; ribbon(b, P_, [(0, w), (1, w)], (z * .3, .3, -1), cl, WT, tm, 16, th=.0035, edge=(GD, 0) if k == 2 else None)
    G = np.array([ring(.047 + r, .043 + r, .050 + r, .020, y, n=44) for y, r in ((1.404, .000), (1.406, .004), (1.390, .008), (1.366, .012))]); surf(b, G, 'cloth', lambda p: (p.fill(DK), p.put(below(p.v, .30, .03), GD)), WT, 600, True, np.array([0, 1.38, .02]))
    # 金の胸当て：花のもよう、わきのひも
    G = tube(TORSO, 20, 80, off_=.0170, y0=1.072, y1=1.232); a = ang(G); G[..., 1] += ss(1.15, 1.232, G[..., 1]) * (-.034 * np.exp(-(a / .36) ** 2) + .016 * np.exp(-((np.abs(a) - .75) / .4) ** 2) - .020 * ss(1.15, 1.75, np.abs(a))); G[..., 1] -= ss(1.13, 1.072, G[..., 1]) * (.030 * np.exp(-(a / .32) ** 2))
    def ar(p):
        p.fill(IV); p.put(ss(.35, 1., p.v) * .5, '#e2d3fa'); p.scroll(.030, GD, .55, m=(np.abs(p.a) < .96) * (np.abs(np.abs(p.X) - .056) > .022) * band(p.v, .16, .84, .01)); p.put(np.maximum(above(p.v, .93, .01), below(p.v, .07, .01)), GD); p.put(band(p.v, .115, .135, .005), GD); p.put(band(p.v, .865, .885, .005), GD); p.put(band(np.abs(p.a), .98, 1.04, .012), GD); p.put((np.abs(p.a) > 1.04) * band(p.v, .135, .865, .005), DK); p.put((np.abs(p.a) > 1.04) * band((p.v * 5) % 1, -.1, .12, .03) * band(p.v, .135, .865, .005), GD)
        for z in ():
            for i in range(5): an = i * 1.2566 + .3; x0, y0 = z * .056 + .015 * np.cos(an), 1.160 + .015 * np.sin(an); p.put(ss(1.1, .9, np.hypot(p.X - x0, p.Y - y0) / .0095) * (p.Z < 0), GD); p.put(ss(1.1, .9, np.hypot(p.X - x0, p.Y - y0) / .0070) * (p.Z < 0), '#efe7ff')
            p.put(ss(1.1, .9, np.hypot(p.X - z * .056, p.Y - 1.160) / .0058) * (p.Z < 0), GD)
    WA = lambda P: w_torso(b, np.asarray(P) * [.5, 1, 1]); surf(b, G, 'cloth', ar, WA, 760, True, np.array([0, 1.15, .008]), extra=dict(a=a)); [ringtrim(b, G, i, .0040, GD, W=WA) for i in (0, 19)]; c, n_ = on_torso(1.152, 0, .0225); crest(b, c, n_, .056, W1(b, c), 'sakura', g=.24)
    # はかま：深いひだ。前は短く、後ろは足首近くまで。下に青いすそ
    HK = [(.46, .238, .240, .262, .016), (.56, .228, .218, .244, .014), (.70, .208, .180, .208, .012), (.84, .178, .134, .154, .010), (.94, .152, .105, .115, .008), (1.02, .126, .092, .090, .005)]
    def hk(p): o = 1 - p.inn; t = p.v * 2; satin(p, PU, '#17131f', t); e = p.Y - (.640 + .110 * np.cos(p.a) - .055); hemfil(p, p.a * .24, e, .188, .050, o=o); p.put(p.inn, '#33245e')
    skirt(b, 1.020, .640, HK, hk, (18, .062), 168, 18, 440, .8, hem=lambda a: .110 * np.cos(a) - .055)
    skirt(b, 1.015, .650, [(t[0], *(v - .020 for v in t[1:4]), t[4]) for t in HK], lambda p: (p.fill(IV), p.put(above(p.v * 2, .90, .006) * (1 - p.inn), ACC, 1), p.put(band(p.v * 2, .875, .893, .004) * (1 - p.inn), GD), p.put(p.inn, '#d8d2ee')), (18, .045), 120, 10, 300, .8, hem=lambda a: .105 * np.cos(a) - .085)
    # 前垂れ（社の紋）、帯と結び
    panel(b, 1.000, lambda u: .255 + .035 * np.sin(u * np.pi), -.30, .30, lambda p: (p.fill(IV), p.put(np.maximum(band(p.uu, .09, .13, .006), band(p.uu, .87, .91, .006)) * (1 - p.inn), GD), p.put(ss(.2, 1., p.t) * .6, '#dcc6fb'), p.scroll(.034, '#c3aef0', .5, m=(1 - p.inn) * band(p.uu, .14, .86, .01)), p.put(above(p.t, .875, .004) * (1 - p.inn), ACC, 1), p.braid(p.uu * 16, (p.t - .937) / .046, '#ffffff', .18, above(p.t, .888, .003) * (1 - p.inn)), p.put(band(p.t, .862, .875, .003) * (1 - p.inn), GD), mon(p, (p.uu - .5) * .145, .155 - p.t * .275, .036, 1 - p.inn, GD), kasumi(p, (p.uu - .5) * .145, .275 - p.t * .275, [(-.02, .222, .022, .0035), (.012, .214, .026, .0035), (.03, .058, .018, .0035), (.004, .050, .026, .0035)], GD, 0 * (1 - p.inn) * band(p.uu, .15, .85, .01)), p.put(p.inn, VI)), flare=.135, off_=.0230, edge=(GD, 0), sway=.55, wavy=(1, .002))
    torso(b, .985, 1.075, .0185, lambda p: (p.fill(DK), p.put(np.maximum(band(p.Y, .985, .991), band(p.Y, 1.069, 1.076)), GD)))
    for y_, cl, c2, tm in ((1.040, RD, IV, (0, 0)), (1.022, ACC, GD, (1, 0))): cord(b, tube(TORSO, 2, 56, off_=.0245, y0=y_, y1=y_ + 1e-3)[0][:-1], .0068, WT, cl, c2, n=150, tw=34, team=tm)
    c, n_ = on_torso(1.030, 0, .030); bow(b, c, n_, (0, 1, 0), .042, ACC, W1(b, c), 1, tails=4.2, edge=(GD, 0), knot=GD, tilt=.10, sway=.5)
    for s in (-1, 1):
        sleeve(b, s, [(.088, .048, .048), (.15, .050, .052, -.003), (.24, .058, .058, -.012), (.32, .072, .066, -.028), (.40, .090, .074, -.048), (.455, .104, .079, -.063)], lambda p: (satin(p, IV, '#e6dcf6', ss(.20, .42, p.x), 0, 1.), p.put(band(p.x, .398, .4005), GD), p.put(above(p.x, .418), ACC, 1), p.braid(p.q * 9, (p.x - .4365) / .0140, '#ffffff', .17, above(p.x, .421)), p.put(band(p.x, .410, .4145), GD), fold(p, p.q, p.x, 2.4, .20, 4, 1., .004, .02), fold(p, p.q, p.x, -2.0, .22, 3, 1., .004, .02), p.put(p.inn, PU)), sway=lambda P: np.clip((1.29 - P[:, 1]) / .16, 0, 1) * .5, thick=.005)
        for k in range(5): x = s * (.250 + k * .040); trim(b, [[x - s * .008, AY + .046 + k * .006 * 0, AZ - .052 - k * .003], [x, AY + .040, AZ - .056 - k * .003]], .0001, W_HEAD, GD) if 0 else None
        sleeve(b, s, [(.36, .0345, .036), (.45, .0315, .033), (.528, .0290, .031)], lambda p: (p.fill(DK), p.put(band(np.abs(((p.x * 22) + np.abs(p.q) * .16) % 1 - .5), -.1, .06, .03), GD), p.put(above(p.x, .512), ACC, 1), p.put(band(p.x, .505, .511), GD)), open_=False, nx=12)
        hand(b, s, lambda p: p.fill(DK).put((p.fi < .5) * band(p.x, .004, .010), GD).put((p.fi > .5) * above(p.x, .55, .01), D['skin'][0]).put((p.fi > .5) * band(p.x, .52, .56, .01), GD) and gmark(p, 'sakura', GD, '#ffe3ef'), nail=D['skin'][0])
        W = lambda P, s=s: w_arm(b, P, SD(s))   # 肩の大袖：板を3枚重ねる（付け方は袖と同じ。板だけ硬く回すと、腕を前へ出したとき角のように立つ）
        for k in range(3): q_ = np.linspace(-1.30, 1.30, 25); x0, x1 = (.074, .118, .153)[k], .134 + k * .036; r0, r1 = (.048, .0610, .0705)[k], .074 + k * .0098; G = np.array([np.stack([np.full(25, s * x) + s * .010 * np.cos(q_ * 1.2) * (j > 1), AY - .002 - k * .007 + np.cos(q_) * r - (.005 if j in (0, 3) else 0), AZ + np.sin(q_) * r], 1) for j, (x, r) in enumerate(((x0, r0), (x0 + .002, r0 + .004), (x1, r1 + .003), (x1 + .002, r1)))]); surf(b, G, 'cloth', lambda p, k=k: (p.fill(IV if k != 1 else ACC, 0 if k != 1 else 1), p.put(np.maximum(above(p.v, .78, .02), np.maximum(below(p.u, .05, .01), above(p.u, .95, .01))), GD), p.put(band(np.abs((p.u * 16) % 1 - .5), .17, .30, .03) * band(p.v, .40, .70, .01), RD if k != 1 else IV), p.put(np.maximum(band(p.v, .37, .40, .006), band(p.v, .70, .73, .006)), GD), p.put(ss(1.15, .9, np.hypot((((p.u * 8) % 1) - .5) * .9, (p.v - .86) * 1.6) / .12) * 0, GD)), W, 640, ctr=np.array([s * .15, AY - .08, AZ])); rod(b, G[2] + [0, .001, 0], .0032, 'cloth', W, 6, GD)
        crest(b, [s * .122, AY + .078, AZ - .004], (s * .3, 1, 0), .030, W, 'sakura', up=(s, 0, 0))
        tights(b, s, '#f6f1fb', fn=lambda p: (p.put(ss(.76, .42, p.Y) * .35, '#cdb6f2'), legline(p, .80, G2)), brief=True)
        boot(b, s, .385, lambda p: (p.fill(DK), p.put(band(np.abs(p.X - s * .08), -1, .018 + .010 * ss(.10, .38, p.Y)) * (p.Z < .01) * band(p.Y, .055, .365), PU), p.put(band(np.abs(p.X - s * .08) - .010 * ss(.10, .38, p.Y), .018, .0208) * (p.Z < .01) * band(p.Y, .055, .365), GD), p.put((p.Z < -.094) * below(p.Y, .064), IV), p.put(band(p.Z, -.094, -.088) * below(p.Y, .07), GD), p.put(above(p.Y, .352), IV), p.put(band(p.Y, .345, .352), GD)), SOLE('#1f1b34', GD), heel=.036, sole_h=.018, laces=(.095, .325, ACC and '#cbbcf0'), cuff=(.388, .0042, .0030, GD, 0))
    for s in (-1, 1):   # すね当て
        legplate(b, s, .150, .372, -1.0, 1.0, .0165, lambda p: (p.fill(IV), p.put(ss(.2, 1., p.h) * .45, '#dcc6fb'), p.put(motif('shippo', p.q * 2.1, p.h * 7.) * .6, '#c3aef0'), p.put(ss(.40, .36, np.abs(p.q)), PU), p.put(band(np.abs(p.q), .36, .41, .01), GD), p.put(border('kikko', p.h * 9.5, p.q / .33) * (np.abs(p.q) < .34), GD)), top=lambda u: .034 * (1 - np.abs(u)) ** 1.1 - .010 * np.abs(u), bot=lambda u: -.016 * (1 - np.abs(u)), bulge=.004)
        shoebit(b, s, 'sakura', GD); crest(b, [s * .08, .352, -.0465], (0, .05, -1), .026, w_leg(b, np.array([[s * .08, .35, .0]]), SD(s))[0], 'sakura')
    # 飾り：房の耳飾り、両わきの長い飾り布、背中へ回る水引の輪、鈴
    for s in (-1, 1): earring(b, s, RD, 0, .056, kind='tassel')
    for z in (-1, 1):
        for k in range(3): a_ = np.linspace(0, 2 * np.pi, 33); R0 = .030 + k * .0055; c, o = on_torso(1.030, z * .92, .034); x_ = norm(np.cross([0, 1, 0], o)); rod(b, c + x_ * (np.sin(a_) * R0 * .62)[:, None] + np.array([0, 1, 0]) * ((np.cos(a_) - 1) * R0)[:, None] + o * (.004 + k * .002), .0021, 'cloth', W1(b, c), 6, (GD, RD, IV)[k], cap=False)
        c, o = on_torso(1.030, z * .92, .040); ball(b, c + [0, .002, 0], .0100, 'cloth', W1(b, c), GD, n=14)
    beads(b, [on_torso(1.225, -.62, .030)[0], on_torso(1.205, -.32, .034)[0], on_torso(1.186, 0, .038)[0], on_torso(1.205, .32, .034)[0], on_torso(1.225, .62, .030)[0]], WT, c2=RD, n=25)
    # ---- 長い裾、金の光背、天冠 ----
    hm = lambda a: .120 * np.cos(a)
    def ct(p):
        satin(p, DK, '#17131f', p.t); p.put(ss(.50, 1.05, p.t) * .85 * p.o, ACC, 1); hemfil(p, p.x, p.e, .215, .058, o=p.o); p.put(fil(p.x, p.e - .375, .115) * p.o, GD); [blossom(p, x_, y_, np.abs(p.x), p.e, r_, cl, m=p.o, rot=ro) for x_, y_, r_, cl, ro in ((.180, .235, .030, '#ffffff', .2), (.235, .300, .022, GP, .8), (.155, .330, .018, '#ffffff', 1.1), (.275, .215, .020, '#ffffff', .5), (.205, .400, .016, GP, .3), (.290, .370, .024, '#ffffff', .9))]
    coat(b, .345, 1.05, CT, ct, hm, ('#6a3f8a', 0))
    b.hc = [0, 1.225, .178]; C_ = np.array(b.hc); N_ = np.array([0, 0, 1.])
    with floating(b, 'halo'):
        def rg(p): p.fill(DK); s_ = 2 * np.pi / 8; f2 = ((p.an / s_) % 1 - .5) * s_ * p.r; f_ = ((p.an / s_ + .5) % 1 - .5) * s_ * p.r; p.put(border('laurel', p.an / (2 * np.pi) * 28, (p.r - .088) / .0125) * (np.abs(p.r - .088) < .0125) * (np.abs(f_) < s_ * p.r * .5 - .009), GD); p.put(spark4(f2, p.r - .088, .0095), GP)
        disc(b, C_, N_, .072, .104, rg, W_BACK, px=1500); [torus(b, C_, R_, r_, N_, 'cloth', W_BACK, GD, n=48, m=6) for R_, r_ in ((.072, .0022), (.104, .0026))]; blades(b, C_, N_, [(i * np.pi / 8, (.026, .011)[i % 2], (.0056, .0034)[i % 2]) for i in range(16)], W_BACK, base=.105, bend=.03); crest(b, C_ + [0, 0, .002], N_, .046, W_BACK, 'sakura')
    A_ = np.linspace(-46, 46, 21); band_ = np.array([h.at(a, .186 + .010 * np.cos(np.radians(a * 2)), .040) for a in A_]); rod(b, band_, .0034, 'cloth', W_HEAD, 7, GD); rod(b, band_ + [0, .011, 0], .0018, 'cloth', W_HEAD, 6, GD)   # 天冠
    def cp(a, y, r=.041): p_ = h.at(a, .196, r); return p_ + np.array([0, 1., 0]) * y + norm((p_ - HC) * [1, 0, 1]) * y * .10   # まっすぐ上へ立てる
    for a, w_, L in ((0, 7.5, .046), (-14, 6.5, .035), (14, 6.5, .035), (-27, 6., .026), (27, 6., .026), (-38.5, 5., .017), (38.5, 5., .017)):   # 花びら形の輪を並べ、先に真珠をのせる
        q_ = np.linspace(0, 1, 25); xa = a + w_ * np.sin(q_ * 2 * np.pi) * np.sin(q_ * np.pi) ** .6 * 1.05; ya = -.006 + (L + .006) * np.sin(q_ * np.pi) ** 1.15; rod(b, np.array([cp(x, y) for x, y in zip(xa, ya)]), .00135, 'cloth', W_HEAD, 6, GD, cap=False)
        rod(b, np.array([cp(a, y) for y in np.linspace(-.006, L * .62, 8)]), np.linspace(.0012, .0006, 8), 'cloth', W_HEAD, 6, GD); ball(b, cp(a, L + .0022), .0026 if a else .0034, 'cloth', W_HEAD, '#f6f0ff', n=12); o = norm((cp(a, 0) - HC) * [1, .3, 1]); gem(b, cp(a, L * .60, .0425), o, .0034 if a else .0052, W_HEAD)
    for a in (-7, 7, -20.5, 20.5, -33, 33): rod(b, np.array([cp(a + 3.2 * np.sin(k * np.pi), -.006 + .012 * k) for k in np.linspace(0, 1, 9)]), np.linspace(.0013, .0007, 9), 'cloth', W_HEAD, 6, GD); ball(b, cp(a, .0075), .0018, 'cloth', W_HEAD, GD, n=10)
    c_ = cp(0, .004, .046); crest(b, c_, norm((c_ - HC) * [1, .3, 1]), .030, W_HEAD, 'sakura')
    for z in (-1, 1):
        q = h.at(z * 47, .190, .044)
        for k in range(3): p0 = q + [z * .005 * k, 0, .010 * k]; L = .085 + .024 * k; beads(b, [p0, p0 - [z * -.003, L * .5, 0], p0 - [0, L, 0]], W_HEAD, r=.0019, n=11); blades(b, p0 - [0, L, 0], (z * .5, 0, -1), [(-np.pi / 2, .022, .0042)], W_HEAD)

def iwato2(b):  # イオリ（別の姿）：菓子職人の盾役。二列ボタンの上着、段々フリルのスカートと前掛け
    b.tuck = (0.98, 0.026)
    MOT[0], TRM[0] = 'shippo', 'wave'
    D, h, Q_, _ = H_iwato2(b); IV, GD, CH, CR, MT = '#fffaf4', '#f4cf8a', '#4a2a22', '#f6ead8', '#3a221d'; WT = lambda P: w_torso(b, P)
    for (q, o), s in zip(Q_, (1, -1)): torus(b, q + o * .000, .0350, .0070, o, 'cloth', W_HEAD, IV); torus(b, q + o * .007, .0375, .0030, o, 'cloth', W_HEAD, GD); bow(b, q - o * .002 + np.array([s * .020, -.006, -.034]), (s * .55, .1, -.85), (0, 1, 0), .050, ACC, W_HEAD, 1, tails=0, edge=(IV, 0), knot=GD, sway=0)
    torso(b, .96, 1.386, .0055, lambda p: (p.fill(IV), p.dark(band(np.abs(p.X), .050, .0512) * (p.Z < 0), .4), seams(p), fold(p, np.abs(p.X), p.Y, .09, 1.24, 2, .04, .003, .02, .4)))
    for y in (1.215, 1.255, 1.295): [button(b, y, s * (.36 + .02 * (y > 1.25)), .0072, GD, .0075) for s in (-1, 1)]
    G = tube(TORSO, 20, 80, off_=.0120, y0=.995, y1=1.185); A = ang(G); G[..., 1] += ss(1.11, 1.185, G[..., 1]) * (.022 * np.exp(-(np.abs(A) / .16) ** 2) - .016 * np.exp(-((np.abs(A) - .50) / .28) ** 2) + .006); G[..., 1] -= ss(1.05, .995, G[..., 1]) * .028 * np.exp(-(A / .34) ** 2)
    surf(b, G, 'cloth', lambda p: (p.fill(CH), p.put(ss(1.02, 1.18, p.Y) * .35, '#a2664c'), p.put(np.maximum(below(p.v, .045, .008), above(p.v, .955, .008)), GD), p.put(band(np.abs(np.abs(p.a) - .42), -1, .015, .008), GD), p.put((np.abs(p.a) < .40) * band((np.abs(p.a) * 9) % 1, .0, .5, .06) * band(p.v, .05, .95, .008), MT), p.dark(band(np.abs(np.abs(p.a) - 1.1), -1, .010, .008), .5), p.put((np.abs(p.a) > .46) * (np.abs(np.sin(p.a * 26 + p.Y * 210)) * np.abs(np.sin(p.a * 26 - p.Y * 210)) > .90), mix(CH, '#ffffff', .35))), WT, 640, True, np.array([0, 1.1, .008]), extra=dict(a=A))
    def cp(p): o = 1 - p.inn; satin(p, ACC, '#1d3f8f', p.t, 1); e = (1 - p.t) * .157; x = (p.a - np.pi) * .165; hemfil(p, x, e - .012, .128, .035, o=o, line=(.004, .006)); p.lace(x, np.where(p.inn > 0, 1., e), .016); p.put(band(e, .0165, .019, .0006) * o, GD); p.put(p.inn, CR)
    cape(b, 1.372, 1.215, .34, 2 * np.pi - .34, .012, .058, cp, 100, 12, .32, flare=.7, wavy=(14, .14), arm=.070, sim=1)
    standc(b, lambda p: (p.fill(IV), p.put(above(p.h, .88, .02) * (1 - p.inn), GD)), 1.350, 1.406, gap=.24); c, n_ = on_torso(1.345, 0, .026); bow(b, c, n_, (0, 1, 0), .072, MT, W1(b, c), tails=1.7, edge=(IV, 0), knot=GD, sway=.35); crest(b, c + n_ * .022, n_, .026, W1(b, c), 'heart', g=.30)
    for z in (-1, 1): ruffle(b, [on_torso(y, z * a, .0125)[0] for y, a in ((1.320, .03), (1.27, .07), (1.215, .06), (1.185, .03))], .036, on_torso(1.25, z * .2, .01)[1], WT, IV, 6, .30, side=z, edge=(MT, 0))
    SK = [(.665, .212, .208, .216, .010), (.74, .193, .184, .196, .010), (.82, .172, .150, .162, .010), (.92, .160, .110, .126, .009), (1.0, .122, .087, .088, .006)]; sub = lambda k: [(t[0], t[1] + k, t[2] + k, t[3] + k, t[4]) for t in SK]
    frill(b, .840, .700, sub(-.022), IV, waves=24, dep=.040, edge=(ACC, 1)); frill(b, .890, .757, sub(-.012), IV, waves=24, dep=.032, edge=(GD, 0))
    skirt(b, 1.0, .815, sub(.006), lambda p: (satin(p, CH, '#1c100d', ss(1., .82, p.Y)), hemfil(p, p.a * .19, p.Y - .8155, .149, .036, o=1 - p.inn), p.put(p.inn, '#4a2a22')), (20, .034), 160, 10, 480, .5)
    heart = lambda p, x, y, r: ss(.1, -.1, ((p.uu - x) / r) ** 2 + (-(p.t - y) / r * 1.05 - .62 * np.sqrt(np.abs((p.uu - x) / r))) ** 2 - 1)
    G = panel(b, .995, lambda u: .165 + .055 * np.sin(u * np.pi) ** .7, -.78, .78, lambda p: (p.fill(IV), p.put(ss(.3, 1., p.t) * .45, '#ffd6e2'), p.scroll(.046, '#f3b9cc', .45, m=(1 - p.inn) * (p.t < .30)), p.put(band((1 - p.t) * p.L, .024, .034, .001) * (1 - p.inn), ACC, 1), p.lace(p.uu * .36, np.where(p.inn > 0, 1., (1 - p.t) * p.L), .024), p.put(band((1 - p.t) * p.L, .0355, .0385, .001) * (1 - p.inn), GD), p.put(fil((p.uu - .5) * .30, (.62 - p.t) * p.L, .046) * (1 - p.inn), G2), p.put(fil(np.abs(p.uu - .5) * .30 - .098, (.66 - p.t) * p.L, .026) * (1 - p.inn), G2), p.put(p.inn, CR)), flare=.108, off_=.0190, n=29, edge=(GD, 0), sway=.4, wavy=(2, .005))
    belt(b, .998, .0135, .0195, IV, GD, holes=False); c, n_ = on_torso(1.000, np.pi, .032); bow(b, c + [0, .01, .008], n_, (0, 1, 0), .175, ACC, W1(b, c), 1, tails=0, edge=(GD, 0), knot=GD, tilt=.18, sway=.6); 0
    for s in (-1, 1):
        sleeve(b, s, [(.088, .032, .036), (.15, .038, .042, -.004), (.205, .047, .050, -.008), (.240, .048, .050, -.005), (.252, .039, .040)], lambda p: (p.fill(IV), p.put(below(p.x, .170), ACC, 1), p.dark(band((p.q * 3.2) % 1, .30, .70, .22) * np.maximum(ss(.205, .235, p.x), ss(.12, .09, p.x)), .34), p.put(above(p.x, .240), ACC, 1), p.put(band(p.x, .235, .240), GD)), open_=False)
        sleeve(b, s, [(.245, .0385, .0395), (.28, .0385, .040, -.002), (.36, .0385, .041, -.004), (.43, .0390, .0415, -.005), (.470, .0400, .0425, -.005), (.485, .0440, .0465, -.005)], lambda p: (p.fill(IV), p.put(above(p.x, .452), ACC, 1), p.put(band(p.x, .446, .4515), GD), fold(p, p.q, p.x, 2., .335, 4, 1., .004, .016), p.put(p.inn, CR)))
        sleeve(b, s, [(.43, .0300, .0315), (.49, .0275, .0295), (.545, .0265, .0290)], lambda p: (p.fill(IV), p.dark(band((p.q * 4) % 1, -.1, .2, .08), .12)), open_=False, nx=8)   # 手首
        [ball(b, [s * x, AY + .041 - (x - .39) * .02, AZ - .006], .0050, 'cloth', w_arm(b, np.array([[s * x, 0, 0]]), SD(s))[0], GD, n=9) for x in (.395, .415, .435)]
        hand(b, s, lambda p: (p.fill(CH), p.put((p.fi < .5) * below(p.x, .004), IV), p.put((p.fi < .5) * band(p.x, .002, .007), GD), gmark(p, 'heart', IV)), off_=.0025)
        tights(b, s, '#fff0dc', fn=lambda p: (p.fill('#33201c'), p.put(ss(.80, .45, p.Y) * .4, '#5c3c34'), legline(p, .80, GD)), brief=True)
        boot(b, s, .350, lambda p: (p.fill(CH), p.put((p.Z < -.094) * below(p.Y, .064), MT), p.put(band(p.Z, -.094, -.088) * below(p.Y, .07), GD), p.put(band(np.abs(p.X - s * .08), -1, .017) * (p.Z < .0) * band(p.Y, .055, .335), CR), p.put(above(p.Y, .322), MT), p.put(band(p.Y, .315, .322), GD), p.dark(band(np.abs(p.Z - .025), -1, .0010) * band(p.Y, .07, .31), .5)), SOLE(CR, GD), heel=.044, sole_h=.013, laces=(.095, .290, ACC and '#7cd4ea'))
        shoebit(b, s, 'bow', GD, MT); legruffle(b, s, .350, .0100, .032, IV, 11, .24, edge=(MT, 0), layers=2); legruffle(b, s, .350, .0095, .015, IV, 11, .20, up=True, edge=(MT, 0)); armruffle(b, s, .484, .0440, .026, IV, waves=9, amp=.32, edge=(MT, 0), layers=2)
    # 飾り：いちごの耳飾り、ももの飾り、背中の結びから流れる長い布、真珠
    for s in (-1, 1): earring(b, s, '#ff5a7c', 0, .044)
    garter(b, 1, .600, IV, gm=False, rib=MT)
    beads(b, [on_torso(.985, -.75, .036)[0], on_torso(.945, -.40, .056)[0], on_torso(.935, 0, .062)[0], on_torso(.945, .40, .056)[0], on_torso(.985, .75, .036)[0]], WT, col='#fff6ee', c2='#ff92b2', r=.0032, n=29)
    for z in (1, -1): q = h.at(96 * z, .150, .030) + np.array([z * .010, -.006, .002]); o = norm(np.array([z * 1., .15, -.25])); bow(b, q + o * .013, o, (0, 1, 0), .046, ACC, W_HEAD, 1, tails=0, edge=(GD, 0), knot=GD, tilt=.16, sway=.4)   # 二つ結びの根もとのリボン
    # ---- 夜会のコート、斜めにのせた小さな帽子 ----
    hm = lambda a: .130 * np.cos(a) + .015
    def ct(p): satin(p, CH, '#1a0f0c', p.t); p.put(ss(.55, 1.05, p.t) * .8 * p.o, ACC, 1); hemfil(p, p.x, p.e - .020, .210, .054, o=p.o, line=(.004, .0065, .010, .0112)); p.put(fil(p.x, p.e - .375, .110) * p.o, GD); [p.put(fil(np.abs(p.x) - .245, p.e - .330, .055) * 0 * p.o, GD)]; p.lace(p.x, np.where(p.inn > 0, 1., p.e), .024)
    coat(b, .390, .98, CT, ct, hm, ('#7c4656', 0), soft=.026)
    q = h.at(30, .226, .030); ax = norm(np.array([.42, 1, -.30])); u_ = norm(np.cross(ax, [0, 0, 1])); v_ = np.cross(u_, ax); at_ = lambda a, r_, y_: q + ax * y_ + (u_ * np.cos(a) + v_ * np.sin(a)) * r_
    A_ = np.linspace(0, 2 * np.pi, 41); G = np.array([[at_(a, r_ * (1 + .05 * np.cos(2 * a) * (r_ > .06)), y_ + .010 * np.cos(2 * a) * (r_ > .06)) for a in A_] for r_, y_ in ((.0005, .082), (.040, .083), (.0475, .080), (.0465, .074), (.041, .040), (.0415, .006), (.050, .001), (.082, .004), (.0835, .000), (.080, -.004), (.045, -.006), (.0005, -.006))])
    surf(b, G, 'cloth', lambda p: (p.fill(CH), p.put(band((np.stack([p.X, p.Y, p.Z], -1) - q) @ ax, .009, .026, .0006), ACC, 1), p.scroll(.022, GD, .5, m=band((np.stack([p.X, p.Y, p.Z], -1) - q) @ ax, .032, .072)), p.put(np.maximum(band((np.stack([p.X, p.Y, p.Z], -1) - q) @ ax, .026, .0285, .0004), band((np.stack([p.X, p.Y, p.Z], -1) - q) @ ax, .0065, .009, .0004)), GD)), W_HEAD, 900, True, q + ax * .03); [rod(b, np.array([at_(a, r_ * (1 + .05 * np.cos(2 * a) * (r_ > .06)), y_ + .010 * np.cos(2 * a) * (r_ > .06)) for a in A_]), .0022, 'cloth', W_HEAD, 6, GD, cap=False) for r_, y_ in ((.083, .000), (.0475, .080))]
    f0 = at_(-2.2, .046, .018); fo = norm(f0 - q - ax * .018)
    for a_, L in ((.55, .082), (.25, .072), (.85, .068)): d_ = norm(ax * np.sin(a_) + np.cross(ax, fo) * np.cos(a_) + fo * .25); sheet(b, [f0, f0 + d_ * L * .5 + fo * .014, f0 + d_ * L - ax * .014], [(0, .003), (.35, .0145), (.75, .0120), (1, .001)], fo, lambda p: (p.fill(IV), p.put(ss(.3, 1., p.t), CH), p.put(ln(p.x, .0014), GD), p.dark(band(((p.y - np.abs(p.x) * 2.) / .008) % 1, -.1, .22, .1), .22)), W_HEAD, None, n=12, m=7, cup=.3, wave=0, sway=.1, tl=.1, r=.0014)
    for k, (R1, n_p) in enumerate(((.034, 6), (.024, 5), (.014, 4))): [ribbon(b, [f0 + fo * .004, f0 + fo * (.008 + k * .006) + (ax * np.cos(a) + np.cross(ax, fo) * np.sin(a)) * R1 * .6, f0 + fo * (.012 + k * .008) + (ax * np.cos(a) + np.cross(ax, fo) * np.sin(a)) * R1], [(0, .004), (.55, R1 * .52), (1, R1 * .30)], fo, ACC, W_HEAD, 1, 7, th=.003, edge=(GD, 0) if k == 0 else None) for a in np.arange(n_p) * 2 * np.pi / n_p + k * .5]; gem(b, f0 + fo * .026, fo, .0060, W_HEAD)

CHARS = dict(hayate=hayate, hayate2=hayate2, mihari=mihari, mihari2=mihari2, iwato=iwato, iwato2=iwato2)

PXC = dict(hayate=1.35, hayate2=1.50, mihari=1.31, mihari2=1.26, iwato=1.44, iwato2=1.32)   # はじめから入りきる細かさ（ためし直しの時間を省く）
def make(cls):   # 1人分を作る。返すのは、その人の表と、body.bin に足す中身
    global PX, parts, off
    parts, off = [], 0; PX = PXC.get(cls, PX)
    while True:   # 絵が1枚に入りきらない子は、入るまで少しずつ粗くする
        try: PAL[0] = cls; b = Body(cls); CHARS[cls](b); break
        except AssertionError as e: PX *= .96; print(e, '→ 細かさ %.2f' % PX, flush=True)
    export(b, cls); return cls, out['chars'][cls], b''.join(parts)
def shift(v, o): return Off(v + o) if isinstance(v, Off) else {k: shift(x, o) for k, x in v.items()} if isinstance(v, dict) else [shift(x, o) for x in v] if isinstance(v, (list, tuple)) else v
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    import os
    names = sys.argv[1:] or list(CHARS); base, o0 = list(parts), off
    with ProcessPoolExecutor(min(len(names), max(1, (os.cpu_count() or 2)), 3)) as ex: res = list(ex.map(make, names))
    parts, off = base, o0
    for cls, d, bb in res: out['chars'][cls] = shift(d, off); parts.append(bb); off += len(bb)
    (ROOT / 'assets/model/body.bin').write_bytes(b''.join(parts)); (ROOT / 'assets/model/body.json').write_text(json.dumps(out, separators=(',', ':'))); print('bytes', off)
