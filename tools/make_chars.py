"""隊員6人の体・顔・髪・服（assets/model の chars と、assets/tex の 人_d.webp・人_m.webp）を、数式だけで一から作る。
使い方： python3 tools/make_chars.py [人の名前…]   （そのあと必ず node tools/make_lod.mjs）
ほかの人が作ったモデルや絵は、いっさい使っていない。骨の並びと動き（clips、inv、rest、grip）だけは、いまの body.json・body.bin のものをそのまま使う（出典は assets/model/CREDITS.md）。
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
KINDS = ['face', 'cloth', 'shoes', 'hair', 'eyes', 'lash', 'light', 'glove', 'body', 'strap', 'hard', 'patch', 'mouth', 'pouch']  # ゲーム側（1b-body.js）と番号を合わせる
KI = {k: i for i, k in enumerate(KINDS)}
AT = 2048
old = json.loads((ROOT / 'assets/model/body.json').read_text()); obin = (ROOT / 'assets/model/body.bin').read_bytes()
UE = [b['n'] for b in old['bones']]; PAR = [b['p'] for b in old['bones']]; NB = len(UE); ui = {n: i for i, n in enumerate(UE)}
C4 = np.array([[-1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
UJ = np.array([(C4 @ np.linalg.inv(np.frombuffer(obin, '<f4', 16, old['inv'] + i * 64).reshape(4, 4).T))[:3, 3] for i in range(NB)])
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
S = .0011  # 線の境目のぼかし（m）
band = lambda x, a, b, s=S: ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x))
below = lambda x, a, s=S: 1 - ss(a - s, a + s, x)
above = lambda x, a, s=S: ss(a - s, a + s, x)
tab = lambda T: (lambda x: PchipInterpolator(*zip(*T))(np.clip(x, T[0][0], T[-1][0])))
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) if isinstance(h, str) else np.array(h, float)
mix = lambda a, b, t: hexc(a) * (1 - t) + hexc(b) * t
ACC = '#1fbfe0'   # 差し色（青緑チーム）

parts = []; off = 0
def put(a):
    global off
    b = a.tobytes(); o = off; parts.append(b); off += len(b); p = -off % 4; parts.append(b'\0' * p); off += p; return o
out = {k: old[k] for k in ('fps', 'bones', 'body')}; out['chars'] = {}; out['clips'] = {}
out['inv'] = put(np.frombuffer(obin, '<f4', NB * 16, old['inv'])); out['rest'] = put(np.frombuffer(obin, '<f4', NB * 7, old['rest'])); out['fingers'] = old['fingers']; out['grip'] = put(np.frombuffer(obin, '<f4', len(old['fingers']) * 4, old['grip']))
for k, c in old['clips'].items(): out['clips'][k] = {**c, 'q': put(np.frombuffer(obin, '<i2', c['n'] * len(old['body']) * 4, c['q'])), 'p': put(np.frombuffer(obin, '<f4', c['n'] * 3, c['p']))}

# ---------- 関節。左が -X、前が -Z ----------
CHIN = 1.441; HH = .268   # あごの高さと、頭の高さ
def joints():
    J = UJ.copy()
    fix = dict(root=(0, 0, 0), pelvis=(0, .905, .012), spine_01=(0, 1.0, .004), spine_02=(0, 1.095, .0), spine_03=(0, 1.205, .008), neck_01=(0, 1.385, .022), Head=(0, 1.452, .010))
    for n, p in fix.items(): J[ui[n]] = p
    for s, e in ((-1, '_l'), (1, '_r')):
        side = dict(clavicle=(.018, 1.352, .0), upperarm=(.128, 1.345, .016), lowerarm=(.352, 1.345, .018), hand=(.566, 1.345, .016), thigh=(.078, .885, .006), calf=(.080, .478, .010), foot=(.080, .083, .030), ball=(.080, .017, -.068), ball_leaf=(.080, .017, -.125))
        for n, p in side.items(): J[ui[n + e]] = (p[0] * s, p[1], p[2])
        h, uh = J[ui['hand' + e]], UJ[ui['hand' + e]]
        for i, n in enumerate(UE):
            if n.endswith(e) and n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb'): J[i] = h + (UJ[i] - uh) * [.80, .80, .74]
    return J

# ---------- 部品をためる入れ物 ----------
class Body:
    def __init__(s, name): s.name = name; s.J = joints(); s.g = {k: [] for k in 'P N U W K S B J F'.split()}; s.n = 0; s.im = np.zeros((AT, AT, 4)); s.mk = np.zeros((AT, AT)); s.sky = np.zeros(AT // 8, int); s.info = {}
    j = lambda s, n: s.J[ui[n]]
    def rect(s, w, h):  # 絵の置き場所をもらう（いちばん低い所へ、すき間なく積む）
        w, h = int(w), int(h); n = -(-w // 8); sk = s.sky; M = np.lib.stride_tricks.sliding_window_view(sk, n).max(1); i = int(np.argmin(M)); y = int(M[i])
        assert y + h <= AT, f'絵が足りない {s.name} {w}x{h}'
        sk[i:i + n] = y + h + 1; return i * 8, y, w, h
    def image(s, r, rgb, m=None, al=None):
        x, y, w, h = r; s.im[y:y + h, x:x + w, :3] = np.clip(rgb, 0, 1); s.im[y:y + h, x:x + w, 3] = 1 if al is None else al; s.mk[y:y + h, x:x + w] = 0 if m is None else m
    def add(s, P, N, U, W, F, kind, sway=0, blink=None, joy=None):
        n = len(P); P = np.asarray(P, float); g = s.g; g['P'].append(P); g['N'].append(norm(np.asarray(N, float))); g['U'].append(np.asarray(U, float)); g['W'].append(np.broadcast_to(W, (n, NB))); g['K'].append(np.full(n, KI[kind])); g['S'].append(np.broadcast_to(np.asarray(sway, float), (n,))); g['B'].append(np.zeros((n, 3)) if blink is None else blink); g['J'].append(np.zeros((n, 3)) if joy is None else joy); g['F'].append(np.asarray(F) + s.n); s.n += n; s.info[kind] = s.info.get(kind, 0) + len(F)

def bw(**k):
    w = np.zeros(NB)
    for n, v in k.items(): w[ui[n]] = v
    return w
# 重み：胴（高さで分ける）、腕（x）、脚（y）
def w_torso(b, P):
    P = np.asarray(P); y = P[:, 1]; ks = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01']; ys = [.93, 1.01, 1.10, 1.21, 1.40]; W = np.zeros((len(P), NB)); t = np.interp(y, ys, range(5)); i = np.minimum(t.astype(int), 3); f = ss(0, 1, t - i)
    for a in range(5): W[:, ui[ks[a]]] = np.where(i == a, 1 - f, 0) + np.where(i == a - 1, f, 0)
    ax = np.abs(P[:, 0]); k = ss(.075, .150, ax) * ss(1.20, 1.30, y) * .62
    for s, e in ((-1, '_l'), (1, '_r')): q = k * (P[:, 0] * s > 0); W *= 1 - q[:, None]; W[:, ui['upperarm' + e]] += q * .72; W[:, ui['clavicle' + e]] += q * .28
    return W
def w_arm(b, P, e):
    P = np.asarray(P); x = np.abs(P[:, 0]); s, el, h = (abs(b.j(n + e)[0]) for n in ('upperarm', 'lowerarm', 'hand')); W = np.zeros((len(P), NB)); a = ss(s - .035, s + .05, x) * .82 + .18; k = ss(el - .035, el + .035, x); q = ss(h - .02, h + .012, x)
    W[:, ui['clavicle' + e]] = 1 - a; W[:, ui['upperarm' + e]] = a * (1 - k); W[:, ui['lowerarm' + e]] = a * k * (1 - q); W[:, ui['hand' + e]] = a * k * q; return W
def w_leg(b, P, e):
    P = np.asarray(P); y = P[:, 1]; W = np.zeros((len(P), NB)); a = ss(.965, .84, y); k = ss(.525, .43, y); f = ss(.115, .075, y); t = ss(-.045, -.085, P[:, 2]) * f
    W[:, ui['pelvis']] = 1 - a; W[:, ui['thigh' + e]] = a * (1 - k); W[:, ui['calf' + e]] = a * k * (1 - f); W[:, ui['foot' + e]] = a * k * f * (1 - t); W[:, ui['ball' + e]] = a * k * f * t; return W
def w_skirt(b, P, y0, y1):  # スカートとすそ：ももの動きに半分ついていき、先へ行くほどゆれる
    P = np.asarray(P); t = np.clip((y0 - P[:, 1]) / (y0 - y1), 0, 1); W = np.zeros((len(P), NB)); k = .12 + .46 * t; r = ss(-.075, .075, P[:, 0]); W[:, ui['pelvis']] = 1 - k; W[:, ui['thigh_l']] = k * (1 - r); W[:, ui['thigh_r']] = k * r; return W

# ---------- 塗り ----------
class Paint:
    def __init__(s, A): s.__dict__.update(A); s.c = np.ones(s.X.shape + (3,)); s.m = np.zeros(s.X.shape); s.a = np.ones(s.X.shape)
    def fill(s, col, team=0): s.c[:] = hexc(col); s.m[:] = team; return s
    def put(s, k, col, team=0): k = np.clip(k, 0, 1); k3 = k[..., None]; s.c = s.c * (1 - k3) + hexc(col) * k3; s.m = s.m * (1 - k) + team * k; return s
    def dark(s, k, t=.2, tint=(.72, .74, .92)): s.c = s.c * (1 - np.clip(k, 0, 1)[..., None] * (1 - np.array(tint)) * t / .2 * .7); return s   # 青みのある陰を重ねる
    def lite(s, k, t=.15): k3 = np.clip(k, 0, 1)[..., None] * t; s.c = s.c + (1 - s.c) * k3; return s
def grid_paint(b, G, px, fn, extra=None, wmin=24, rmax=900):  # 面の格子 G（縦×横×3）の絵を描いて、置き場所を返す
    nv, nu = G.shape[:2]; du = np.linalg.norm(np.diff(G, axis=1), axis=2); dv = np.linalg.norm(np.diff(G, axis=0), axis=2); LU = du.sum(1).max(); LV = dv.sum(0).max(); w, h = int(np.clip(LU * px, wmin, rmax)), int(np.clip(LV * px, wmin, rmax)); r = b.rect(w, h)
    cu = np.r_[0, np.cumsum(du.mean(0))]; cu /= cu[-1]; cv = np.r_[0, np.cumsum(dv.mean(1))]; cv /= cv[-1]; uu = np.interp((np.arange(w) + .5) / w * (1 + 2 / w) - 1 / w, cu, np.arange(nu)); vv = np.interp((np.arange(h) + .5) / h * (1 + 2 / h) - 1 / h, cv, np.arange(nv)); i = np.minimum(uu.astype(int), nu - 2); fu = uu - i; j = np.minimum(vv.astype(int), nv - 2); fv = vv - j
    def smp(A): a = A[j][:, i]; bb = A[j][:, i + 1]; c = A[j + 1][:, i]; d = A[j + 1][:, i + 1]; fu_ = fu[None, :, None] if A.ndim == 3 else fu[None, :]; fv_ = fv[:, None, None] if A.ndim == 3 else fv[:, None]; return (a * (1 - fu_) + bb * fu_) * (1 - fv_) + (c * (1 - fu_) + d * fu_) * fv_
    Q = smp(G); A = dict(X=Q[..., 0], Y=Q[..., 1], Z=Q[..., 2], u=np.broadcast_to(((np.arange(w) + .5) / w)[None], (h, w)), v=np.broadcast_to(((np.arange(h) + .5) / h)[:, None], (h, w)), LU=LU, LV=LV)
    for k, v in (extra or {}).items(): A[k] = smp(v)
    p = Paint(A); fn(p); b.image(r, p.c, p.m, p.a); x, y, w, h = r; U = np.stack(np.meshgrid(x + 1 + cu * (w - 2), y + 1 + cv * (h - 2)), 2) / AT; U[..., 1] = 1 - U[..., 1]; return U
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
def surf(b, G, kind, fn, W, px=900, closed=False, ctr=None, sway=0, out_=None, nrm=None, extra=None, rmax=900, two=False, blink=None, joy=None):
    N, F = grid_mesh(G, closed); 
    if ctr is not None: N, F = orient(G, N, F, ctr)
    elif out_ is not None and (N.reshape(-1, 3) @ np.array(out_, float)).sum() < 0: N, F = -N, F[:, ::-1]
    if nrm is not None: N = nrm(G, N)
    U = grid_paint(b, G, px, fn, extra, rmax=rmax); P = G.reshape(-1, 3); w = W(P) if callable(W) else W; b.add(P, N.reshape(-1, 3), U.reshape(-1, 2), w, F, kind, sway(P) if callable(sway) else sway, blink, joy); return U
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
    P, N, F = np.array(P), np.array(N), np.array(F); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); k = (fn * N[F[:, 0]]).sum(1) < 0; F[k] = F[k][:, ::-1]; uv = swatch(b, col) if col else (.5, .5); b.add(P, N, np.broadcast_to(uv, (len(P), 2)), W(P) if callable(W) else W, F, kind)
def swatch(b, col, team=0):  # 1色だけの小さな絵
    k = (str(col), team)
    if not hasattr(b, 'sw'): b.sw = {}
    if k not in b.sw: r = b.rect(10, 10); b.image(r, np.broadcast_to(hexc(col), (10, 10, 3)), team); b.sw[k] = ((r[0] + 5) / AT, 1 - (r[1] + 5) / AT)
    return b.sw[k]
def rod(b, pts, rad, kind, W, n=10, col=None, team=0, cap=True, flat_=1., up=(0, 0, 1), sway=0, uvn=None):  # 曲がった棒。rad は一定か、点ごとの太さ
    P_ = np.array(pts, float); m = len(P_); rad = np.broadcast_to(np.asarray(rad, float), (m,)); T = norm(np.gradient(P_, axis=0)); u = np.array(up, float); rows = []
    if cap: P_ = np.r_[P_[:1], P_, P_[-1:]]; rad = np.r_[1e-4, rad, 1e-4]; T = np.r_[T[:1], T, T[-1:]]
    for p, r, t in zip(P_, rad, T):
        x = u - t * (u @ t); x = x / max(np.linalg.norm(x), 1e-9); y = np.cross(t, x); u = x; a = np.linspace(0, 2 * np.pi, n + 1)[:, None]; rows.append(p + x * np.cos(a) * r * flat_ + y * np.sin(a) * r)
    G = np.array(rows); N, F = grid_mesh(G, True); cen = np.repeat(P_[:, None], n + 1, 1)
    if ((G - cen) * N).sum() < 0: N, F = -N, F[:, ::-1]
    P = G.reshape(-1, 3); uv = np.broadcast_to(swatch(b, col, team) if col else (.5, .5), (len(P), 2)) if uvn is None else uvn(G); b.add(P, N.reshape(-1, 3), uv, W(P) if callable(W) else W, F, kind, sway(P) if callable(sway) else sway)
def ball(b, c, r, kind, W, col=None, team=0, n=14, sc=(1, 1, 1), sway=0):
    v = np.linspace(0, np.pi, n // 2 + 2)[:, None]; a = np.linspace(0, 2 * np.pi, n + 1)[None]; D = np.stack([np.sin(v) * np.cos(a), np.cos(v) * np.ones_like(a), np.sin(v) * np.sin(a)], 2); G = np.array(c) + D * r * np.array(sc); N, F = grid_mesh(G, True); N, F = orient(G, D / np.array(sc), F, np.array(c)); fn = np.cross(G.reshape(-1, 3)[F[:, 1]] - G.reshape(-1, 3)[F[:, 0]], G.reshape(-1, 3)[F[:, 2]] - G.reshape(-1, 3)[F[:, 0]])
    if (fn * D.reshape(-1, 3)[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    P = G.reshape(-1, 3); b.add(P, D.reshape(-1, 3) / np.array(sc), np.broadcast_to(swatch(b, col, team) if col else (.5, .5), (len(P), 2)), W(P) if callable(W) else W, F, kind, sway)
def torus(b, c, R0, r, ax, kind, W, col=None, team=0, n=28, m=8, sc=(1, 1)):
    ax = norm(np.array(ax, float)); u = norm(np.cross(ax, [.3, .9, .1])); v = np.cross(ax, u); A = np.linspace(0, 2 * np.pi, n + 1); pts = [np.array(c) + (u * np.cos(a) + v * np.sin(a)) * R0 for a in A]; rows = []
    for p in pts: d = norm(p - np.array(c)); rows.append([p + (d * np.cos(q) + ax * np.sin(q)) * r for q in np.linspace(0, 2 * np.pi, m + 1)])
    G = np.array(rows); N, F = grid_mesh(G, True); cen = np.repeat(np.array(pts)[:, None], m + 1, 1)
    if ((G - cen) * N).sum() < 0: N, F = -N, F[:, ::-1]
    P = G.reshape(-1, 3); b.add(P, N.reshape(-1, 3), np.broadcast_to(swatch(b, col, team) if col else (.5, .5), (len(P), 2)), W(P) if callable(W) else W, F, kind)

# ---------- 頭 ----------
# 高さ y はあごの先からの距離。W=半分の幅、FR=前への出、BK=後ろへの出、NF=前側の断面の平たさ、YB=顔の下の縁の高さ（前から後ろへ上がる＝あごの線）
hW = tab([(0, .017), (.006, .0335), (.016, .0480), (.032, .0605), (.052, .0695), (.075, .0765), (.100, .0815), (.13, .0850), (.165, .0855), (.20, .0780), (.228, .0630), (.249, .0415), (.262, .019), (.268, .0005)])
hF = tab([(0, .0715), (.009, .0750), (.020, .0745), (.031, .0768), (.040, .0778), (.052, .0788), (.070, .0792), (.092, .0792), (.112, .0808), (.13, .0850), (.165, .0885), (.20, .0830), (.228, .0675), (.249, .0445), (.262, .020), (.268, .0005)])
hB = tab([(0, .030), (.03, .046), (.055, .062), (.08, .078), (.11, .094), (.155, .1035), (.20, .0955), (.228, .078), (.249, .052), (.262, .023), (.268, .0005)])
hNF = tab([(0, 1.85), (.03, 2.02), (.07, 2.2), (.11, 2.35), (.155, 2.3), (.21, 2.1), (.268, 2.)])
hYB = tab([(0, 0), (.35, .0015), (.7, .009), (1.05, .025), (1.4, .044), (1.9, .058), (3.1416, .064)])
def head_at(phi, y, bump=True):  # phi=前から測った角度、y=あごからの高さ
    phi, y = np.broadcast_arrays(np.asarray(phi, float), np.asarray(y, float)); s, c = np.sin(phi), np.cos(phi); e = np.where(c > 0, 2 / hNF(y), 1.); x = np.sign(s) * np.abs(s) ** e * hW(y); f = hF(y)
    if bump:  # 鼻、鼻すじ、くちびる、ほお、目のくぼみ
        f = f + .0118 * np.exp(-(x / .0062) ** 2 - ((y - .0555) / np.where(y > .0555, .0135, .0055)) ** 2) + .0028 * np.exp(-(x / .0055) ** 2 - ((y - .077) / .018) ** 2) + .0016 * np.exp(-(x / .010) ** 2 - ((y - .0310) / .0035) ** 2) + .0018 * np.exp(-((np.abs(x) - .036) / .017) ** 2 - ((y - .054) / .016) ** 2) - .0022 * np.exp(-((np.abs(x) - .036) / .018) ** 2 - ((y - .096) / .015) ** 2)
    z = np.where(c > 0, -np.abs(c) ** e * f, np.abs(c) * hB(y)); return np.stack([x, y + CHIN, z], -1)
_p, _y = np.meshgrid(np.linspace(-1.35, 1.35, 181), np.linspace(0, .215, 151)); _q = head_at(_p, _y); _fz = LinearNDInterpolator(_q[..., [0, 1]].reshape(-1, 2), _q[..., 2].ravel()); _fn = NearestNDInterpolator(_q[..., [0, 1]].reshape(-1, 2), _q[..., 2].ravel())
def face_z(x, y): z = _fz(x, y + CHIN); return np.where(np.isnan(z), _fn(x, y + CHIN), z)
HC = np.array([0, CHIN + .122, .004])   # 頭の中心。顔と髪は、ここから見た丸い面として陰を付ける
def round_n(k): return lambda G, N: norm(norm(G - HC) * k + N * (1 - k))
W_HEAD = bw(Head=1.)

def face(b, D):
    ph = np.r_[np.linspace(-np.pi, -1.25, 13), np.linspace(-1.12, -.30, 13), np.linspace(-.24, .24, 13), np.linspace(.30, 1.12, 13), np.linspace(1.25, np.pi, 13)]; st = np.r_[np.linspace(0, .10, 7), np.linspace(.13, .52, 26), np.linspace(.57, 1, 10)]
    yb = hYB(np.abs(ph)); Yg = yb[None] * (1 - st[:, None]) + HH * st[:, None]; G = head_at(np.broadcast_to(ph[None], Yg.shape), Yg); und = []   # あごの下は、首へ向けて閉じる
    for t in (1, .55, .2): r = G[0].copy(); c = np.array([0, CHIN + .026, .014]); r = c + (r - c) * np.array([1 - .52 * t, 1, 1 - .42 * t]); r[:, 1] = G[0][:, 1] + t * (.010 + .012 * np.cos(ph) * (np.cos(ph) > 0)); und.append(r)
    G = np.concatenate([np.array(und), G])[::-1]; sk = D['skin']
    def paint(p):
        x, y = p.X, p.Y - CHIN; ax = np.abs(x); fr = p.Z < .0; p.fill(sk[0]); d = lambda cx, cy, rx, ry: np.exp(-((ax - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) * fr
        p.put(d(.0465, .0545, .0140, .0085) * .60, sk[2]); p.put(d(.052, .0545, .02, .015) * .20, sk[2])   # ほおの赤み
        for i in range(3): q = (ax - (.0400 + i * .0055)) - (y - .0545) * .45; p.put(np.exp(-(q / .0007) ** 2) * (np.abs(y - .0545) < .0031) * fr * .55, mix(sk[2], '#d84a5a', .35))   # ほおの細い斜線
        p.put(d(0, .0515, .0042, .0016) * .75, sk[1]); p.put(d(.0014, .0577, .0016, .0017) * (x < 0) * .9, '#ffffff'); p.put(d(0, .0225, .0075, .0018) * .35, sk[1])
        p.put(d(.037, .115, .018, .0045) * .28, sk[1]); p.put(d(0, .0325, .0075, .0022) * .22, sk[2])
        p.put((1 - ss(.0, .010, y - hYB(np.abs(np.arctan2(x, -p.Z))))) * .30, sk[1]); p.put((p.Z > .0) * ss(.12, .04, y) * .35, sk[1])
    surf(b, G, 'face', paint, W_HEAD, px=1900, ctr=HC, nrm=round_n(.80), rmax=620)
    for s in (-1, 1):  # 耳
        c = np.array([s * .0845, CHIN + .086, .016]); v = np.linspace(0, np.pi, 9)[:, None]; a = np.linspace(0, 2 * np.pi, 15)[None]; X = np.cos(a) * np.sin(v); Yy = np.cos(v) * np.ones_like(a); Zz = np.sin(a) * np.sin(v); G = np.stack([c[0] + s * (X * .0068 + Zz * .0045), c[1] + Yy * .0235 - Zz * .003, c[2] + Zz * .0135 * (1 + .25 * Yy)], 2)
        surf(b, G, 'face', lambda p: p.fill(sk[0]).put(np.exp(-((p.Y - c[1]) / .013) ** 2 - ((p.Z - c[2]) / .0065) ** 2) * .55, sk[1]), W_HEAD, px=600, ctr=c)
    G = np.array([ring(.0315 + .014 * t ** 2.2, .0315 + .008 * t ** 2, .034 + .016 * t ** 2, .020 + .006 * t, y, n=24) for t, y in [(1 - i / 7, CHIN - .080 + i / 7 * .104) for i in range(8)]])[::-1]   # 首
    surf(b, G, 'body', lambda p: p.fill(sk[0]).put(ss(CHIN - .055, CHIN + .0, p.Y) * .8, sk[1]), lambda P: (lambda k: k[:, None] * W_HEAD + (1 - k[:, None]) * bw(neck_01=1.) * 1.)(ss(CHIN - .06, CHIN + .015, P[:, 1])), px=500, ctr=np.array([0, CHIN - .04, .02]))

# ---------- 目・まつげ・眉・口 ----------
EX, EY, EW, EH = .0382, .0905, .0272, .0240   # 目の中心と、横・縦の単位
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
SHAPES = {  # 目の形：上まぶた（目頭→目じり）と下まぶた
    'round': ([(-.95, .02), (-.80, .42), (-.42, .80), (.05, .93), (.50, .84), (.86, .50), (1.00, .10)], [(-.95, .02), (-.84, -.40), (-.52, -.78), (-.05, -.93), (.42, -.88), (.80, -.55), (1.00, .10)]),
    'cat': ([(-.98, -.12), (-.80, .28), (-.40, .66), (.10, .84), (.58, .82), (.92, .60), (1.08, .30)], [(-.98, -.12), (-.80, -.48), (-.45, -.76), (.02, -.88), (.48, -.78), (.86, -.36), (1.08, .30)]),
    'soft': ([(-.95, .10), (-.78, .46), (-.40, .74), (.06, .82), (.52, .70), (.86, .34), (1.00, -.10)], [(-.95, .10), (-.86, -.34), (-.55, -.74), (-.05, -.92), (.42, -.90), (.82, -.62), (1.00, -.10)]),
    'cool': ([(-.98, -.02), (-.78, .34), (-.38, .58), (.12, .66), (.60, .60), (.94, .40), (1.08, .14)], [(-.98, -.02), (-.82, -.42), (-.48, -.74), (.0, -.86), (.46, -.78), (.86, -.42), (1.08, .14)])}
def eyes(b, D):
    e = D['eye']; up, lo = (curve(P) for P in SHAPES[e['shape']]); top = lambda x: np.interp(x, up[:, 0], up[:, 1]); bot = lambda x: np.interp(x, lo[:, 0], lo[:, 1]); c0, c1, c2, ln = (hexc(e[k]) for k in ('dark', 'main', 'glow', 'line')); X0, X1, Y0, Y1 = -1.35, 1.75, -1.25, 1.55; w, h = 420, 352
    for s in (-1, 1):
        d = Draw(X0, X1, Y0, Y1, w, h); gx, gy = d.grid(); open_ = d.mask(np.r_[up, lo[::-1]]); M = np.asarray(open_, np.float32) / 255
        wh = hexc('#ffffff') * np.ones(gx.shape + (3,)); sh = ss(top(gx) - .52, top(gx) - .22, gy)[..., None]; wh = wh * (1 - sh * .42 * (1 - np.array([.62, .66, .88]))) ; wh = wh * (1 - (ss(.55, .95, np.abs(gx)) * .12)[..., None] * np.array([.3, .8, .7])); d.lay(wh, M)
        cx, cy, rx, ry = e.get('pos', (.03, -.03)) + e.get('size', (.66, .90)); r = np.hypot((gx - cx) / rx, (gy - cy) / ry); t = np.clip((gy - cy) / ry * .5 + .5, 0, 1); im = np.clip((r - .0) / .03, 0, 1); I = ss(1.012, .988, r) * M
        col = c0 * ss(.50, .92, t)[..., None] + c1 * (1 - ss(.50, .92, t))[..., None]; k = (ss(.46, .06, t) * ss(1., .62, r))[..., None]; col = col * (1 - k) + c2 * k
        a = np.arctan2(gy - cy, gx - cx); ray = (.5 + .5 * np.sin(a * 23 + np.sin(a * 7) * 2)) * ss(.42, .62, r) * ss(.98, .80, r); col = col + (ray * .12 * (1 - t))[..., None]
        col = col * (1 - (ss(.80, .97, r) * .72)[..., None]) + c0 * .45 * (ss(.80, .97, r) * .72)[..., None]; d.lay(np.clip(col, 0, 1), I)
        pr = np.hypot((gx - cx) / (rx * .36), (gy - cy - .03) / (ry * .40)); pup = ss(1.08, .94, pr); 
        if e.get('slit'): pup = ss(1.1, .9, np.hypot((gx - cx) / (rx * .17), (gy - cy - .03) / (ry * .52)))
        d.lay(c0 * .30, pup * I)
        if e.get('star'): q = np.abs(gx - cx) / (rx * .16) ; d.lay(c2, ss(1.1, .9, (np.abs((gx - cx) / (rx * .26)) ** .62 + np.abs((gy - cy - .03) / (ry * .34)) ** .62)) * I * .95)
        sh = ss(top(gx) - .40, top(gx) - .28, gy); d.lay(c0 * .22, sh * I, .55)
        hx_ = -s * .24; 
        for (px, py, qx, qy, al) in ((hx_, .36, .20, .235, 1.), (-hx_ * 1.25, -.46, .115, .13, .95), (hx_ * .2, -.62, .30, .07, .45), (hx_ * 1.9, .05, .05, .07, .8)): d.lay('#ffffff', ss(1.08, .92, np.hypot((gx - px - cx) / qx, (gy - py) / qy)) * M, al)
        rgb, al = d.out(c1 * .5)
        # まつげ：上の太い線と、目じりのはね、二重の線、下まつげ
        q = Draw(X0, X1, Y0, Y1, w, h); lw = e.get('lash', 1.); U = up.copy(); q.lay(ln, q.mask(stroke(U + [0, .045 * lw], [(0, .035), (.18, .07 * lw), (.55, .10 * lw), (.85, .135 * lw), (1, .10 * lw)])))
        ox, oy = up[-1]
        for (dx, dy, wd, back) in e.get('wing', ((.34, .20, .11, .86), (.30, -.04, .085, .93), (.16, -.20, .06, .985))): i = int(back * 59); p0 = up[i]; q.lay(ln, q.mask(stroke(curve([p0 + [-.10, .03], p0 + [dx * .45, dy * .25], [ox + dx, oy + dy]], 24), [(0, wd * .8), (.35, wd), (1, .004)])))
        for t_, l_ in ((.16, .13), (.30, .12)): i = int(t_ * 59); p0 = up[i] + [0, .06]; q.lay(ln, q.mask(stroke(curve([p0 + [.06, 0], p0 + [-.02, l_ * .6], p0 + [-.13, l_]], 14), [(0, .05), (1, .003)])))
        cr = up[8:56] + np.stack([np.zeros(48), .30 + .03 * np.sin(np.linspace(0, 3.1, 48))], 1); q.lay(mix(D['skin'][1], '#8a3a48', .55), q.mask(stroke(cr, [(0, .004), (.4, .022), (1, .006)])), .95)
        L_ = lo[14:55]; q.lay(ln, q.mask(stroke(L_ + [0, -.02], [(0, .003), (.55, .014), (.9, .034), (1, .012)])), .9)
        for t_ in e.get('low', (.80, .88)): i = int(t_ * 59); p0 = lo[i]; q.lay(ln, q.mask(stroke(curve([p0, p0 + [.05, -.07], p0 + [.12, -.12]], 10), [(0, .032), (1, .003)])))
        rg2, al2 = q.out(ln)
        nx, ny = 24, 20; gx, gy = np.meshgrid(np.linspace(X0, X1, nx), np.linspace(Y1, Y0, ny)); tilt = e.get('tilt', 0.)
        def pos(x, y, lift, dy=0): Xw = s * (EX + x * EW); Yw = EY + (y + tilt * x) * EH + dy; return np.stack([Xw, Yw + CHIN, face_z(Xw, Yw) - lift], -1)
        shut = lambda x: -.50 + .20 * x ** 2 - .02 * x; arc = lambda x: .30 - .52 * x ** 2 - .06 * x; xc = np.clip(gx, -1, 1.05)
        for (c_, al_, lift, kind) in ((rgb, al, .0010, 'eyes'), (rg2, al2, .0019, 'lash')):
            r = b.rect(w, h); f = (lambda A: A) if s > 0 else (lambda A: A[:, ::-1]); b.image(r, f(c_), None, f(al_)); base = pos(gx, gy, lift)
            if kind == 'eyes': y1 = shut(xc) + (gy - shut(xc)) * .02; y2 = arc(xc) + (gy - arc(xc)) * .02; B = pos(gx, y1, -.004); J = pos(gx, y2, -.004)
            else: k = ss(-.62, -.18, gy); y1 = shut(xc) + (gy - top(xc)) * .62; y2 = arc(xc) + (gy - top(xc)) * .72; y1 = gy * (1 - k) + y1 * k; lowk = 1 - k; y2 = gy * (1 - k) + y2 * k; B = pos(gx, y1, lift); J = pos(gx, y2, lift - lowk * .006)
            u = (gx - X0) / (X1 - X0); u = u if s > 0 else 1 - u; v = (Y1 - gy) / (Y1 - Y0); UV = np.stack([(r[0] + .5 + u * (w - 1)) / AT, 1 - (r[1] + .5 + v * (h - 1)) / AT], 2); N, F = grid_mesh(base)
            if N[..., 2].sum() > 0: N, F = -N, F[:, ::-1]
            b.add(base.reshape(-1, 3), round_n(.8)(base, N).reshape(-1, 3), UV.reshape(-1, 2), W_HEAD, F, kind, 0, (B - base).reshape(-1, 3), (J - base).reshape(-1, 3))
    # 眉
    P = curve(e.get('brow', [(-.95, 1.72), (-.3, 1.96), (.45, 1.98), (1.18, 1.62)])); bx = (-1.3, 1.5, 1.3, 2.3); d = Draw(*bx, 200, 72); d.lay(e.get('browc', ln), d.mask(stroke(P, [(0, .045), (.25, .075), (.7, .055), (1, .006)]))); rgb, al = d.out(e.get('browc', ln)); r = b.rect(200, 72); b.image(r, rgb, None, al); gx, gy = np.meshgrid(np.linspace(bx[0], bx[1], 14), np.linspace(bx[3], bx[2], 4))
    for s in (-1, 1):
        def pos(y): Xw = s * (EX + gx * EW); Yw = EY + y * EH; return np.stack([Xw, Yw + CHIN, face_z(Xw, Yw) - .0014], -1)
        G = pos(gy); J = pos(gy + .16); N, F = grid_mesh(G); (N, F) = (-N, F[:, ::-1]) if N[..., 2].sum() > 0 else (N, F); u = (gx - bx[0]) / (bx[1] - bx[0]); v = (bx[3] - gy) / (bx[3] - bx[2]); UV = np.stack([(r[0] + .5 + u * (r[2] - 1)) / AT, 1 - (r[1] + .5 + v * (r[3] - 1)) / AT], 2); b.add(G.reshape(-1, 3), round_n(.8)(G, N).reshape(-1, 3), UV.reshape(-1, 2), W_HEAD, F, 'lash', 0, None, (J - G).reshape(-1, 3))
    # 口：ふだんは小さな線、笑うと開く
    MY = .0315; sk = D['skin']; bx = (-1.2, 1.2, -1, .6); d = Draw(*bx, 168, 112); P = curve(D.get('mouth', [(-.86, .20), (-.45, -.06), (0, .04), (.45, -.06), (.86, .20)])); d.lay(mix('#8c2f3c', sk[1], .15), d.mask(stroke(P, [(0, .01), (.12, .055), (.5, .040), (.88, .055), (1, .01)]))); d.lay(mix(sk[1], '#e8747c', .5), d.mask(stroke(curve([(-.24, -.46), (0, -.51), (.24, -.46)]), [(0, .004), (.5, .038), (1, .004)])), .8); d2 = Draw(*bx, 168, 144)
    U_ = curve([(-.98, .44), (-.5, .26), (0, .32), (.5, .26), (.98, .44)]); L_ = curve([(-.98, .44), (-.74, -.22), (-.30, -.74), (0, -.82), (.30, -.74), (.74, -.22), (.98, .44)]); sh = np.r_[U_, L_[::-1]]; M = np.asarray(d2.mask(sh), np.float32) / 255; gx, gy = d2.grid(); d2.lay('#a02a3c', M); d2.lay('#ff8c94', ss(1.05, .95, np.hypot(gx / .52, (gy + .78) / .42)) * M); d2.lay('#ffffff', ss(-.02, .02, gy - np.interp(gx, U_[:, 0], U_[:, 1]) + .20) * ss(.86, .80, np.abs(gx)) * M); q = d2.mask(stroke(np.r_[U_, L_[::-1][1:-1], U_[:1]], [(0, .035), (.5, .04), (1, .035)])); d2.lay('#7c2432', q)
    gx, gy = np.meshgrid(np.linspace(bx[0], bx[1], 13), np.linspace(bx[3], bx[2], 9))
    for dr, sc, op in ((d, .0098, 0), (d2, .0158, 1)):
        def pos(k, lift, sc=sc): Xw = gx * sc * k; Yw = MY + gy * sc * k * .92 - (.002 if op else 0); return np.stack([Xw, Yw + CHIN, face_z(Xw, Yw) - lift], -1)
        rgb, al = dr.out('#8c2f3c'); r = b.rect(dr.w, dr.h); b.image(r, rgb, None, al); G, J = (pos(.02, -.006), pos(1, .0012)) if op else (pos(1, .0012), pos(1, -.006)); N, F = grid_mesh(pos(1, 0)); (N, F) = (-N, F[:, ::-1]) if N[..., 2].sum() > 0 else (N, F); u = (gx - bx[0]) / (bx[1] - bx[0]); v = (bx[3] - gy) / (bx[3] - bx[2]); UV = np.stack([(r[0] + .5 + u * (r[2] - 1)) / AT, 1 - (r[1] + .5 + v * (r[3] - 1)) / AT], 2); b.add(G.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2), W_HEAD, F, 'mouth', 0, None, (J - G).reshape(-1, 3))

# ---------- 髪 ----------
class Hair:
    def __init__(s, b, D, seed=1):
        s.b, s.h = b, D['hair']; s.R = np.random.default_rng(seed); w, h = 480, 760; s.r = b.rect(w, h); u, v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); R = s.R; c0, c1, c2, c3 = (hexc(s.h[k]) for k in ('root', 'main', 'tip', 'line'))
        # 根元→毛先の色、筋、光の輪（ゲーム側でも足す）
        col = c0 * (1 - ss(.0, .38, v))[..., None] + c1 * ss(.0, .38, v)[..., None]; tp = s.h.get('tipat', .72); k = ss(tp - .16, tp + .16, v + .05 * np.sin(u * 37) + .03 * np.sin(u * 91)); col = col * (1 - k[..., None]) + c2 * k[..., None]; m = k * (1. if s.h.get('tipteam') else 0.)
        n = np.zeros(w); 
        for f, a in ((6, .7), (15, .4), (37, .16)): n += a * np.interp(np.arange(w), np.linspace(0, w, f), R.uniform(-1, 1, f))
        st = n[None] * (.75 + .25 * np.sin(v * 9 + u * 30)); col = col * (1 + .06 * st[..., None])
        for _ in range(20):
            x0, a, l, y0 = R.uniform(0, 1), R.uniform(-.012, .012), R.uniform(.25, .8), R.uniform(0, .6); d = np.abs(u - x0 - a * np.sin(v * 5 + x0 * 40)); t = np.clip((v - y0) / l, 0, 1); q = ss(.0042, .0010, d) * np.sin(t * np.pi) ** .6; dk = R.random() < .62; col = col * (1 - q[..., None] * .34) + (c3 if dk else np.clip(c1 * 1.22 + .06, 0, 1)) * q[..., None] * .34
        b.image(s.r, col, m)
    def uv(s, u, v): x, y, w, h = s.r; return np.stack([(x + 2 + np.clip(u, 0, 1) * (w - 4)) / AT, 1 - (y + 2 + np.clip(v, 0, 1) * (h - 4)) / AT], -1)
    def at(s, az, y, r):  # 頭の面から r 離れた点。az=前から右回りの角度（度）
        a = np.radians(az); y = np.asarray(y, float); p = head_at(a, np.clip(y, .050, .2675), False); p[..., 1] = CHIN + y; n = norm(np.stack([p[..., 0], np.maximum(p[..., 1] - (CHIN + .133), 0) * 1.0, p[..., 2] - .004], -1)); return p + n * np.asarray(r)[..., None]
    def cap(s, line, off_=.0075):  # 地肌をかくす髪の土台。line=[(角度, 生えぎわの高さ)…]
        L = tab([(np.radians(a), y) for a, y in line]); ph = np.linspace(-np.pi, np.pi, 57); t = np.linspace(0, 1, 15); yl = L(np.abs(ph)); Y = yl[None] + (.2675 - yl[None]) * (1 - (1 - t[:, None]) ** 1.5); G = s.at(np.degrees(np.broadcast_to(ph[None], Y.shape)), Y, off_ * (.35 + .65 * ss(0, .22, t))[:, None] * np.ones_like(Y))[::-1]; N, F = grid_mesh(G, True); N, F = orient(G, N, F, HC); U = s.uv((np.broadcast_to(ph[None], Y.shape) / np.pi * 1.5) % 1 * .0 + (np.abs(((ph / np.pi * 2.) % 2) - 1))[None] * np.ones_like(Y), np.broadcast_to(t[:, None], Y.shape) * .5); s.b.add(G.reshape(-1, 3), round_n(.55)(G, N).reshape(-1, 3), U.reshape(-1, 2), W_HEAD, F, 'hair')
    def lock(s, pts, w=.012, th=.36, n=11, taper=1.5, root=.55, u=None, sway=1., xyz=False, vr=(0, 1), sharp=1., bend=0., kn=.5, wpts=None, belly=0.):
        P = np.array(pts, float) if xyz else s.at(*np.array(pts, float).T); t0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L = t0[-1]; t0 /= L; t = np.linspace(0, 1, n) ** .92; C = PchipInterpolator(t0, P)(t) if len(P) > 2 else np.stack([np.interp(t, t0, P[:, k]) for k in range(3)], 1)
        C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4; T = norm(np.gradient(C, axis=0)); c = np.array([0, 0, .012]); O = C - c; O[:, 1] = np.maximum(C[:, 1] - (CHIN + .133), 0) * 1.1 + 1e-4; O = norm(O - T * (O * T).sum(1, keepdims=True)); Sd = np.cross(T, O)
        if bend: q = bend * t[:, None]; O, Sd = O * np.cos(q) + Sd * np.sin(q), Sd * np.cos(q) - O * np.sin(q)
        wd = w * (root + (1 - root) * ss(0, .34, t)) * np.maximum(1 - t ** (1.6 * sharp + .4), 0) ** (1 / taper) * (1 + belly * np.sin(t * np.pi)); wd[-1] = 0; sec = [(-1, -.10), (-.80, .42), (-.42, .84), (.0, 1.), (.42, .84), (.80, .42), (1, -.10), (.0, -.40), (-1, -.10)]; G = np.stack([C + Sd * (a * wd)[:, None] + O * (q * wd * th)[:, None] for a, q in sec], 1); N, F = grid_mesh(G, True); cen = np.repeat(C[:, None], len(sec), 1)
        if ((G - cen) * N)[2:-2].sum() < 0: N, F = -N, F[:, ::-1]
        u0 = s.R.uniform(0, .66) if u is None else u; uu = np.array([0, .14, .36, .5, .64, .86, 1, .5, 0]); U = s.uv(u0 + uu[None] * .34 * np.ones((n, 1)), vr[0] + (vr[1] - vr[0]) * t[:, None] * np.ones((1, len(sec)))); Pp = G.reshape(-1, 3); y = Pp[:, 1] - CHIN; sw = np.clip(ss(.10, -.22, y) * .85 + np.repeat(t, len(sec)) ** 2 * .22, 0, 1) * sway; k = ss(-.02, -.20, y) * .5 * (1 if sway else 0); W = (1 - k)[:, None] * W_HEAD + k[:, None] * bw(spine_03=1.); s.b.add(Pp, round_n(kn)(G, N).reshape(-1, 3), U.reshape(-1, 2), W, F, 'hair', sw)

# ---------- 体と服の型（高さごとの輪切り） ----------
TORSO = [(.800, .150, .082, .098, .010), (.84, .157, .088, .108, .010), (.88, .158, .090, .110, .010), (.92, .150, .088, .101, .008), (.98, .128, .080, .083, .006), (1.04, .112, .073, .071, .004), (1.08, .108, .072, .068, .003), (1.14, .114, .079, .073, .004), (1.185, .123, .094, .079, .005), (1.22, .129, .102, .083, .006), (1.26, .133, .094, .085, .008), (1.30, .131, .078, .083, .010), (1.338, .118, .062, .076, .013), (1.366, .090, .050, .064, .017), (1.390, .056, .041, .050, .021), (1.408, .043, .038, .043, .022)]
LEG = [(.040, .027, .034, .034, .030), (.085, .027, .031, .036, .030), (.13, .029, .031, .036, .028), (.20, .034, .034, .043, .025), (.30, .044, .039, .055, .021), (.37, .0485, .043, .061, .018), (.43, .0475, .047, .053, .013), (.48, .048, .053, .046, .009), (.53, .052, .056, .050, .007), (.62, .062, .064, .064, .007), (.72, .073, .074, .078, .010), (.80, .081, .080, .092, .012), (.86, .083, .082, .098, .012), (.91, .080, .080, .092, .010)]
ARM = [(.085, .050, .048), (.12, .0485, .047), (.16, .0430, .0425), (.21, .0375, .0375), (.29, .0330, .0335), (.345, .0318, .0322), (.39, .0325, .0325), (.44, .0305, .0305), (.50, .0250, .0265), (.545, .0208, .0235), (.575, .0195, .0245)]
AY, AZ = 1.345, .017
def torso(b, y0, y1, off_, fn, kind='cloth', px=620, ny=26, n=56, T=TORSO, mod=None, W=None, sway=0): G = tube(T, ny, n, off_=off_, y0=y0, y1=y1, mod=mod); surf(b, G, kind, fn, W or (lambda P: w_torso(b, P)), px, True, np.array([0, (y0 + y1) / 2, .008]), extra=dict(a=ang(G)), sway=sway); return G
def leg(b, s, y0, y1, off_, fn, kind='body', px=560, ny=26, n=28, T=LEG, cap0=False, grow=None):
    e = '_l' if s < 0 else '_r'; G = tube(T, ny, n, off_=off_, y0=y0, y1=y1, cx=s * .080)
    if grow is not None: c = np.stack([np.full(ny, s * .080), G[:, 0, 1], np.full(ny, .012)], 1)[:, None]; k = grow(G[:, :1, 1])[..., None]; G = c + (G - c) * np.concatenate([1 + k, np.ones_like(k), 1 + k], 2)
    surf(b, G, kind, fn, lambda P: w_leg(b, P, e), px, True, np.array([s * .08, (y0 + y1) / 2, .01]), extra=dict(a=np.arctan2((G[..., 0] - s * .08) * s, -(G[..., 2] - .012)))); return G   # a: 0=前、+ が外側
def sleeve(b, s, T, fn, kind='cloth', px=560, nx=26, n=26, open_=True, sway=0, thick=.004):  # T=[(x, 縦の半径, 前後の半径, 中心の高さの差)…]
    e = '_l' if s < 0 else '_r'; T = [t if len(t) > 3 else (*t, 0.) for t in T]; xs = [t[0] for t in T]; f = [PchipInterpolator(xs, [t[k] for t in T]) for k in (1, 2, 3)]; X = np.linspace(xs[0], xs[-1], nx); q = np.linspace(-np.pi, np.pi, n + 1); K_ = lambda x: 1 - ss(.090, .185, x); rows = [np.stack([np.full(n + 1, s * x), AY + f[2](x) - .010 * K_(x) + np.cos(q) * f[0](x) * (1 - .22 * K_(x)), AZ + np.sin(q) * f[1](x)], 1) for x in X]   # q=0 が上、±π が下
    if open_:  # 袖口の厚みと内側
        x = X[-1]
        for dx, k in ((.0015, -thick * .5), (.0, -thick), (-.03, -thick * 1.3)): rows.append(np.stack([np.full(n + 1, s * (x + dx)), AY + f[2](x) + np.cos(q) * (f[0](x) + k), AZ + np.sin(q) * (f[1](x) + k)], 1))
    G = np.array(rows); inn = np.zeros(G.shape[:2]); inn[nx + 1:] = 1; surf(b, G, kind, fn, lambda P: w_arm(b, P, e), px, True, np.array([s * (xs[0] + xs[-1]) / 2, AY, AZ]), extra=dict(q=np.broadcast_to(q[None], G.shape[:2]).copy(), x=np.abs(G[..., 0]), inn=inn), sway=sway); return G
def hand(b, s, fn, kind='glove', off_=0.):  # 手：手のひらと5本の指
    e = '_l' if s < 0 else '_r'; J = lambda n: b.j(n + e); h = J('hand'); T = [(-.030, .0200, .0245, 0, 0), (-.008, .0185, .0235, 0, 0), (.015, .0165, .0275, 0, -.001), (.040, .0160, .0335, -.001, .0), (.066, .0150, .0365, -.002, .002), (.086, .0125, .0350, -.003, .005), (.094, .0085, .0300, -.003, .006), (.0965, .0005, .0010, -.003, .006)]; xs = [t[0] for t in T]; f = [PchipInterpolator(xs, [t[k] for t in T]) for k in range(1, 5)]; q = np.linspace(-np.pi, np.pi, 25); rows = []
    for x in np.r_[np.linspace(-.030, .086, 11), .0915, .0955, .0965]: ry, rz = f[0](x) + off_, f[1](x) + off_; c, sn = np.cos(q), np.sin(q); rows.append(np.stack([np.full(25, h[0] + s * x), h[1] + f[2](x) + np.sign(c) * np.abs(c) ** .82 * ry, h[2] + f[3](x) + np.sign(sn) * np.abs(sn) ** .82 * rz], 1))
    G = np.array(rows); X_ = np.abs(G[..., 0]) - abs(h[0]); surf(b, G, kind, fn, lambda P: w_arm(b, P, e), 700, True, h + [s * .04, 0, 0], extra=dict(q=np.broadcast_to(q[None], G.shape[:2]).copy(), x=X_, fi=np.zeros(G.shape[:2])))
    for fi, nm in enumerate(('index', 'middle', 'ring', 'pinky', 'thumb')):
        p = [J(f'{nm}_0{i}') for i in (1, 2, 3)] + [J(nm + '_04_leaf')]; r0 = dict(index=.0088, middle=.0091, ring=.0086, pinky=.0076, thumb=.0104)[nm] + off_; d0 = norm(p[1] - p[0]); C = [p[0] - d0 * (.012 if fi < 4 else .016)] + p; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; L = t[-1]; ts = np.r_[np.linspace(0, L * .90, 13), L * .955, L * .99, L * 1.0]; Cc = np.stack([np.interp(ts, t, np.array(C)[:, k]) for k in range(3)], 1); Tn = norm(np.gradient(Cc, axis=0)); rr = r0 * tab([(0, 1.02), (.3, .98), (.55, .92), (.8, .86), (.9, .78), (.955, .60), (.99, .28), (1, .01)])(ts / L); jt = np.exp(-((ts[:, None] - np.array(t[2:4])) / .0045) ** 2).sum(1) * .04; rr = rr * (1 + jt); up = np.array([0, 1., 0]); rows = []; a = np.linspace(-np.pi, np.pi, 13)
        for c, tt, r in zip(Cc, Tn, rr): u = norm(up - tt * (up @ tt)); v = np.cross(tt, u); rows.append(c + u * np.cos(a)[:, None] * r * .94 + v * np.sin(a)[:, None] * r)
        G = np.array(rows); W = np.zeros((len(ts), NB)); cuts = [t[1], t[2], t[3]]; bn = [ui['hand' + e]] + [ui[f'{nm}_0{i}{e}'] for i in (1, 2, 3)]; W[:, bn[0]] = 1
        for i, c in enumerate(cuts): k = ss(c - .005, c + .005, ts); W *= 1 - k[:, None]; W[:, bn[i + 1]] += k
        surf(b, G, kind, fn, np.repeat(W, 13, 0), 620, True, np.array(C).mean(0), extra=dict(q=np.broadcast_to(a[None], G.shape[:2]).copy(), x=np.broadcast_to((ts / L)[:, None], G.shape[:2]).copy(), fi=np.full(G.shape[:2], fi + 1.)))
SHOE = [(.0735, .012, .050), (.070, .022, .064), (.055, .0325, .084), (.030, .0370, .098), (.0, .0395, .100), (-.030, .0420, .086), (-.060, .0455, .069), (-.090, .0475, .060), (-.118, .0450, .0535), (-.142, .0355, .047), (-.156, .0215, .038), (-.1605, .004, .028)]
def shoe(b, s, fn, sole, W=None, T=SHOE, sole_h=.022, k=1., heel=0.):  # 靴：甲と、厚みのある底
    e = '_l' if s < 0 else '_r'; W = W or (lambda P: w_leg(b, np.minimum(P, [9, .07, 9]), e)); zs = [t[0] for t in T][::-1]; f = [PchipInterpolator(zs, [t[i] for t in T][::-1]) for i in (1, 2)]; Z = np.r_[.0735, .070, .062, np.linspace(.05, -.135, 17), -.148, -.156, -.1605]; q = np.linspace(-np.pi, np.pi, 29); rows = []
    for z in Z: w, h = f[0](z) * k, f[1](z); c, sn = np.cos(q), np.sin(q); xo = -s * .004 * ss(-.05, -.15, z); rows.append(np.stack([s * .080 + xo + np.sign(sn) * np.abs(sn) ** np.where(c < 0, .45, .9) * w, np.where(c > 0, sole_h * .8 + np.abs(c) ** .85 * (h - sole_h * .8), sole_h * .8 - np.abs(c) ** .5 * sole_h * .5), np.full(29, z)], 1))
    G = np.array(rows); surf(b, G, 'shoes', fn, W, 640, True, np.array([s * .08, .04, -.03]), extra=dict(q=np.broadcast_to(q[None], G.shape[:2]).copy())); rows = []   # 底：平らな輪を上下に重ねる
    m = 40; t = np.linspace(-np.pi, np.pi, m + 1); zc, zr = -.0435, .1195
    def outl(o): z = zc - np.cos(t) * (zr + o); w = np.array([float(f[0](np.clip(v, -.1605, .0735))) for v in zc - np.cos(t) * zr]) * k; kx = np.abs(np.sin(t)) ** .0; return s * .080 - s * .004 * ss(-.05, -.15, z) + np.sign(np.sin(t)) * (w + o * np.abs(np.sin(t)) ** .3), z
    for y, o in ((.0, -.012), (.0, .0015), (.004, .0045), (sole_h - .003, .0045), (sole_h, .0025), (sole_h + .0005, -.010)): x, z = outl(o); rows.append(np.stack([x, np.full(m + 1, y), z], 1))
    surf(b, np.array(rows)[::-1], 'shoes', sole, W, 420, True, np.array([s * .08, sole_h / 2, -.04]))
# すそ広がりのスカートや上着のすそ。R=[(高さ, 半幅, 前, 後ろ)…]。pleat=(ひだの数, 深さ)
def skirt(b, y0, y1, T, fn, pleat=None, n=96, ny=12, px=520, sway=.7, open_=0., kind='cloth', hem=None, W=None, thick=.003):
    def mk(o):
        G = tube(T, ny, n, y0=y1, y1=y0, off_=o); a = ang(G, .008); t = ((y0 - G[..., 1]) / (y0 - y1))[..., None]; c = np.array([0, 0, .008]); d = (G - c) * [1, 0, 1]
        if pleat: k = pleat[1] * np.clip(t * 1.6, .15, 1) * (np.abs(((a * pleat[0] / (2 * np.pi)) % 1) - .5) * 2 - .5)[..., None]; G = G + d * k
        if hem is not None: G[..., 1] += hem(a) * t[..., 0] ** 2
        return G, a
    G, a = mk(0); G2, _ = mk(-thick); G = np.concatenate([G, G2[-1:], G2[-2:-3:-1], G2[ny // 2][None], G2[1][None]]); a = np.concatenate([a, a[-1:], a[-2:-3:-1], a[ny // 2][None], a[1][None]]); inn = np.zeros(G.shape[:2]); inn[ny:] = 1
    if open_:  # 前を開ける（ロングコート）
        sel = np.abs(a[0]) >= open_ - 1e-6; i0 = np.nonzero(sel)[0]; mid = len(a[0]) // 2; R_ = np.r_[np.arange(i0[i0 > mid][0], len(a[0])), np.arange(1, i0[i0 < mid][-1] + 1)]; G, a, inn = G[:, R_], a[:, R_], inn[:, R_]
    surf(b, G, kind, fn, W or (lambda P: w_skirt(b, P, y0, y1)), px, not open_, np.array([0, y0 + .1, .008]) if not open_ else None, extra=dict(a=a, inn=inn), sway=lambda P: np.clip((y0 - P[:, 1]) / (y0 - y1), 0, 1) ** 1.3 * sway, out_=None if not open_ else (0, 0, 1)); return G

def export(b, cls):
    g = {k: np.concatenate(v) for k, v in b.g.items()}; P, N, F = g['P'], g['N'], g['F']; nv = len(P); assert nv < 65536 and not np.isnan(P).any() and not np.isnan(N).any(), (nv, np.isnan(P).sum())
    lo, hi = P.min(0), P.max(0); W = g['W'] / np.maximum(g['W'].sum(1, keepdims=True), 1e-9); si = np.argsort(-W, 1)[:, :4]; sw = np.take_along_axis(W, si, 1); sw = np.round(sw / sw.sum(1, keepdims=True) * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); si[sw == 0] = 0; J = b.J.copy(); J[0] = 0
    mo = np.c_[g['B'], g['J']]; ms = float(abs(mo).max()) or 1; mq = np.round(mo / ms * 127).astype('i1'); fv = np.nonzero(abs(mq).max(1))[0]
    out['chars'][cls] = dict(nv=nv, ni=int(F.size), lo=lo.tolist(), hi=hi.tolist(), k=round(float(b.j('thigh_l')[1] / UJ[ui['thigh_l']][1]), 4), pos=put(np.round((P - lo) / (hi - lo) * 65535 - 32768).astype('<i2')), nor=put(np.c_[np.round(N * 127), np.zeros(nv)].astype('i1')), uv=put(np.round(np.clip(g['U'], 0, 1) * 65535).astype('<u2')), skin=put(si.astype('u1')), wgt=put(sw.astype('u1')), kind=put(g['K'].astype('u1')), sway=put(np.round(np.clip(g['S'], 0, 1) * 255).astype('u1')), nm=len(fv), ms=ms, mi=put(fv.astype('<u2')), mo=put(mq[fv]), idx=put(F.astype('<u2').ravel()), joints=put(J.astype('<f4').ravel()))
    al = b.im[..., 3]; im = b.im.copy(); Image.fromarray(np.uint8(np.clip(im, 0, 1) * 255), 'RGBA').save(ROOT / f'assets/tex/{cls}_d.webp', quality=90, method=6, exact=True); Image.fromarray(np.uint8(np.clip(b.mk, 0, 1) * 255)).resize((1024, 1024), Image.LANCZOS).save(ROOT / f'assets/tex/{cls}_m.webp', quality=70, method=6); print(cls, '頂点', nv, '三角', len(F), '高さ %.3f' % (hi[1] - lo[1]), '絵の高さ', b.sky.max(), b.info)

# ---------- 服飾の部品（リボン、フリル、縁取り、ベルト、ブーツ、ケープ） ----------
W1 = lambda b, c: w_torso(b, np.array([c]))[0]
def spl(P, n):  # なめらかな線
    P = np.array(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = np.linspace(0, t[-1], n); return np.stack([PchipInterpolator(t, P[:, k])(q) for k in range(3)], 1)
def trim(b, pts, r, W, col, team=0, n=None, sway=0, k=6): rod(b, spl(pts, n) if n else pts, r, 'cloth', W, k, col, team, sway=sway)   # 縁取りのひも
def ribbon(b, pts, w, nrm, col, W, team=0, n=12, th=.0022, end=None, sway=0, edge=None, wave=0., px=520):  # 厚みのある帯。nrm=面の向き、end='v' で先を切り込む
    C = spl(pts, n); T = norm(np.gradient(C, axis=0)); Nn = np.broadcast_to(np.array(nrm, float), C.shape); S_ = norm(np.cross(T, Nn)); Nn = norm(np.cross(S_, T)); ww = tab(w)(np.linspace(0, 1, n))[:, None]; t = np.linspace(0, 1, n)[:, None]
    if wave: C = C + Nn * np.sin(t * 9) * wave * t
    sec = [(-1, 1), (-.5, 1.15), (0, 1.2), (.5, 1.15), (1, 1), (1, -1), (0, -1), (-1, -1), (-1, 1)]; G = np.stack([C + S_ * a * ww + Nn * q * th * .5 for a, q in sec], 1)
    if end == 'v': G[-1] = G[-1] - T[-1] * (1 - np.abs(np.array([s[0] for s in sec])))[:, None] * ww[-1] * .9
    cen = np.repeat(C[:, None], len(sec), 1); N, F = grid_mesh(G, True)
    if ((G - cen) * N).sum() < 0: N, F = -N, F[:, ::-1]
    U = np.broadcast_to(np.array([abs(s[0]) for s in sec]), G.shape[:2]).copy(); fn = lambda p: (p.fill(col, team), p.put(above(p.e, .80, .04), edge[0], edge[1]) if edge else None, p.dark(band(p.e, -1, .10, .05), .10))
    UV = grid_paint(b, G, px, fn, dict(e=U), wmin=12); P = G.reshape(-1, 3); b.add(P, N.reshape(-1, 3), UV.reshape(-1, 2), W(P) if callable(W) else W, F, 'cloth', np.repeat(np.linspace(0, 1, n) ** 1.3 * sway, len(sec)) if sway else 0)
def puff(b, a0, d, u, L, h, th, col, W, team=0, edge=None, n=9, m=12, sway=0):  # ふくらんだ輪（リボンの片羽）。d=伸びる向き、u=広がる向き
    d, u = norm(np.array(d, float)), np.array(u, float); u = norm(u - d * (u @ d)); o = np.cross(d, u); t = np.linspace(0, 1, n); H = h * tab([(0, .22), (.25, .62), (.62, 1.), (.88, .92), (1, .70)])(t); K = th * np.sin(np.clip(t * 1.12, 0, 1) * np.pi) ** .7 + .0012; a = np.linspace(0, 2 * np.pi, m + 1); rows = [np.array(a0) + d * L * tt + u * np.cos(a)[:, None] * hh * (1 + .05 * np.cos(a * 4))[:, None] + o * np.sin(a)[:, None] * kk - u * .06 * L * tt ** 2 for tt, hh, kk in zip(t, H, K)]; rows.append(rows[-1].mean(0) + (rows[-1] - rows[-1].mean(0)) * .1 - d * L * .10); G = np.array(rows)
    e = np.r_[t, 1][:, None] * np.ones(m + 1); f = np.abs(np.cos(a))[None] * np.ones((n + 1, 1)); surf(b, G, 'cloth', lambda p: (p.fill(col, team), p.dark(ss(.35, .0, p.e) * band((p.f * 5) % 1, .3, .7, .1), .3), p.put(above(p.f, .93, .02) * above(p.e, .3, .05), edge[0], edge[1]) if edge else None), W, 520, True, G.mean((0, 1)), extra=dict(e=e, f=f), sway=sway)
def bow(b, c, n_, up, s, col, W, team=0, tails=1.6, edge=None, knot=None, tilt=.18, sway=.5, droop=.0, tw=1.):  # 蝶結び。n_=手前の向き、s=片羽の長さ
    n_, up = norm(np.array(n_, float)), np.array(up, float); up = norm(up - n_ * (up @ n_)); r = np.cross(up, n_); c = np.array(c, float)
    if tails:
        for k in (-1, 1): d = -up * tails * s; ribbon(b, [c, c + r * k * s * .22 + d * .35 + n_ * s * .10, c + r * k * s * .42 + d * .72 + n_ * s * .04, c + r * k * s * .55 * tw + d + n_ * s * .02], [(0, s * .10), (.4, s * .20), (1, s * .26)], n_, col, W, team, 10, end='v', sway=sway, edge=edge)
    for k in (-1, 1): puff(b, c + n_ * s * .06, r * k + up * (tilt - droop) + n_ * .12, up, s, s * .50, s * .17, col, W, team, edge)
    box(b, c + n_ * s * .12, (s * .15, s * .18, s * .12), np.stack([r, up, n_]), 'cloth', W, s * .06, knot or col) if not team or knot else ball(b, c + n_ * s * .10, s * .17, 'cloth', W, col, team, sc=(1, 1.1, .8))
def buckle(b, c, o, up, w, h, col, W, r=.0022): o, up = norm(np.array(o, float)), np.array(up, float); x = np.cross(up, o); q = [c + x * a * w + up * e * h for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]; [rod(b, [a, e], r, 'cloth', W, 6, col) for a, e in zip(q, q[1:])]; rod(b, [c - x * w, c + x * w * .8 + o * .002], r * .8, 'cloth', W, 6, col)
def on_torso(y, a, off_=.012, T=TORSO):  # 胴の面の上の点と外向き。a=前から右回り（ラジアン）
    G = tube(T, 2, 96, off_=off_, y0=y, y1=y + 1e-4)[0]; A = np.arctan2(G[:, 0], -(G[:, 2] - .008)); o = np.argsort(A); p = np.array([np.interp(a, A[o], G[o, k]) for k in range(3)]); q = np.array([np.interp(a + .06, A[o], G[o, k]) for k in range(3)]) - np.array([np.interp(a - .06, A[o], G[o, k]) for k in range(3)]); n_ = norm(np.cross([0, 1, 0], q)); n_ = n_ if n_ @ (p - [0, y, .008]) > 0 else -n_; return p, n_
def button(b, y, a, r, col, off_=.012, T=TORSO): p, n_ = on_torso(y, a, off_, T); W = W1(b, p); rod(b, [p - n_ * .001, p + n_ * r * .5, p + n_ * r * .62], [r, r * .92, r * .55], 'cloth', W, 10, col)
def belt(b, y, h, off_, col, gold, W=None, holes=True, T=TORSO, slant=0.):
    G = tube(T, 4, 56, y0=y - h, y1=y + h, off_=off_); d = np.array([-.003, 0, 0, -.003]); a = ang(G); n_ = norm((G - [0, 0, .008]) * [1, 0, 1]); G = G + n_ * d[:, None, None]; G[..., 1] += slant * np.sin(a) ; WW = W or (lambda P: w_torso(b, P)); surf(b, G, 'cloth', lambda p: (p.fill(col), p.put(np.maximum(band(p.v, .08, .13, .02), band(p.v, .87, .92, .02)), mix(col, '#ffffff', .25)), p.put((np.hypot((np.abs(p.a) % .22 - .11) * .1, p.Y - y) < .0022) * (np.abs(p.a) < 1.), gold) if holes else None), WW, 620, True, np.array([0, y, .008]), extra=dict(a=a)); q, o = on_torso(y, 0, off_ + .003, T); buckle(b, q, o, [0, 1, 0], h * 1.15, h * 1.05, gold, W1(b, q) if W is None else W(q[None])[0])
def cape(b, y0, y1, a0, a1, off0, off1, fn, n=44, ny=14, sway=.8, flare=None, hem=None, wavy=(9, .10), T=TORSO, W=None, two=.0035, top=None, arm=.0):  # 肩から下がる布。角度 a0〜a1（前=0）
    a = np.linspace(a0, a1, n); rows = []; F0 = top or [on_torso(min(y0, 1.372), x if abs(x) <= np.pi else x - 2 * np.pi * np.sign(x), off0)[0] for x in a]; F0 = np.array(F0); F0[:, 1] = y0 + (F0[:, 1] - min(y0, 1.372)); d = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1); sh = np.exp(-((np.abs(np.sin(a)) - 1) / .45) ** 2)
    for t in np.linspace(0, 1, ny): r = off1 * (t ** (flare or 1.)) + arm * sh * np.sin(np.clip(t * 1.6, 0, 1) * np.pi / 2); w = np.cos(a * wavy[0]) * wavy[1] * off1 * t; rows.append(F0 + d * (r + w)[:, None] - np.array([0, 1, 0]) * ((y0 - y1) * t + (hem(a) if hem else 0) * t ** 2 - .016 * sh * np.sin(t * np.pi))[..., None])
    G = np.array(rows); I = G - d[None] * two; G = np.concatenate([G, I[-1:], I[-2:-4:-1], I[ny // 2][None], I[1][None]]); inn = np.zeros(G.shape[:2]); inn[ny:] = 1; tt = np.r_[np.linspace(0, 1, ny), 1, .92, .85, .5, .1][:, None] * np.ones(n); A = np.broadcast_to(a, G.shape[:2]).copy(); e = np.minimum(np.arange(n), np.arange(n)[::-1])[None] / n * abs(a1 - a0) * np.ones((len(G), 1))
    surf(b, G, 'cloth', fn, W or (lambda P: w_torso(b, np.maximum(P, [-9, 1.16, -9]) * [.62, 1, 1])), 560, extra=dict(a=A, t=tt, inn=inn, e=e), sway=lambda P: np.clip((y0 - .05 - P[:, 1]) / (y0 - y1), 0, 1) ** 1.2 * sway, ctr=None, out_=(0, 0, 1) if a0 > 0 else (0, 0, -1)); return G
def standc(b, fn, y0=1.350, y1=1.412, w0=(.062, .050, .064), w1=(.050, .046, .050), gap=.35, z=(.018, .016), thick=.0035, n=41, tilt=.010):  # 立ちえり
    a = np.linspace(gap, 2 * np.pi - gap, n); R = []
    for t in np.linspace(0, 1, 7): w = [p * (1 - t) + q * t for p, q in zip(w0, w1)]; c = np.cos(a); R.append(np.stack([np.sin(a) * w[0], y0 + (y1 - y0) * t + tilt * -c * -1 * t + 0 * a, z[0] * (1 - t) + z[1] * t - c * np.where(c > 0, w[1], w[2])], 1))
    O = np.array(R)[::-1]; cc = np.array([0, 0, .016]); d = norm((O - cc) * [1, 0, 1]); I = O - d * thick; G = np.concatenate([I[::-1], O]); inn = np.zeros(G.shape[:2]); inn[:7] = 1; v = np.r_[np.linspace(0, 1, 7), np.linspace(1, 0, 7)][:, None] * np.ones(n); e = np.minimum(np.arange(n), np.arange(n)[::-1])[None] / n * np.ones((14, 1)); surf(b, G, 'cloth', fn, lambda P: w_torso(b, P), 700, extra=dict(inn=inn, h=v, e=e), out_=None, ctr=np.array([0, 1.38, .016]))
def lapel(b, pts, col, team=0, edge=None, th=.004, lift=.0035, n=8):  # えりの羽根や前立ての板：胴の面の角度と高さで輪郭を書く。pts=[(角度, 高さ)…] を内側と外側の2本
    A_, B_ = (np.array(p, float) for p in pts); q = np.linspace(0, 1, n); ia = np.linspace(0, 1, len(A_)); s = np.linspace(0, 1, 9); G = np.array([[on_torso(np.interp(t, ia, A_[:, 1]) * (1 - u) + np.interp(t, ia, B_[:, 1]) * u, np.interp(t, ia, A_[:, 0]) * (1 - u) + np.interp(t, ia, B_[:, 0]) * u, lift + th * (np.sin(np.clip(u, .0, 1) * np.pi) ** .3) + .010)[0] for u in s] for t in q]); u = np.broadcast_to(s, G.shape[:2]).copy(); v = np.broadcast_to(q[:, None], G.shape[:2]).copy(); surf(b, G, 'cloth', lambda p: (p.fill(col, team), p.put(np.maximum(above(p.uu, .84, .03), np.maximum(above(p.vv, .93, .02), below(p.vv, .0))), edge[0], edge[1]) if edge else None), lambda P: w_torso(b, P), 700, extra=dict(uu=u, vv=v), ctr=np.array([0, G[..., 1].mean(), .01]))
def boot(b, s, top, fn, sole, k=1., sole_h=.030, heel=.030, laces=None, cuff=None, grow=.0075, T=None):  # 編み上げブーツ：甲、筒、厚い底、かかと
    e = '_l' if s < 0 else '_r'; x0 = s * .080; T_ = T or [(z, w * k, h) for z, w, h in SHOE]; Wf = lambda P: w_leg(b, np.minimum(P, [9, .07, 9]), e)
    shoe(b, s, fn, sole, T=T_, sole_h=sole_h)
    if heel: z0 = .040; G = np.array([np.stack([x0 + np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .6 * w, np.full(21, y), z0 - np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .6 * w * .95], 1) for q in [np.linspace(-np.pi, np.pi, 21)] for y, w in ((sole_h, .0335), (.012, .0300), (.0, .0310), (.0, .001))]); surf(b, G, 'shoes', sole, Wf, 300, True, np.array([x0, .012, z0]))
    if top: G = tube([(y, a + grow, f + grow, bk + grow, z) for y, a, f, bk, z in LEG if y <= top + .1], 16, 30, y0=.075, y1=top, cx=x0); c = np.stack([np.full(16, x0), G[:, 0, 1], np.full(16, .022)], 1)[:, None]; k_ = (ss(.16, .08, G[:, :1, 1]) * .16)[..., None]; G = c + (G - c) * np.concatenate([1 + k_, np.ones_like(k_), 1 + k_], 2); lid = c[:1] + (G[:1] - c[:1]) * [.90, 1, .90]; G = np.concatenate([lid - [0, .02, 0], lid, G]); surf(b, G, 'shoes', fn, lambda P: w_leg(b, P, e), 600, True, np.array([x0, .15, .02]), extra=dict())
    if laces:  # 前の編み上げ
        y0, y1, col = laces; n = int((y1 - y0) / .022); f = PchipInterpolator([t[0] for t in LEG], [t[2] + grow for t in LEG]); cz = PchipInterpolator([t[0] for t in LEG], [t[4] for t in LEG]); P = lambda y, o: np.array([x0 + o * .013, y, cz(y) - f(y) * (1 + .16 * ss(.16, .08, y)) - .0015])
        for i in range(n): a, c = y0 + i * .022, y0 + (i + 1) * .022; [rod(b, [P(a, o), P((a + c) / 2, 0) - [0, 0, .002], P(c, -o)], .0016, 'cloth', w_leg(b, P(a, 0)[None], e)[0], 5, col) for o in (-1, 1)]
        q = P(y1 + .004, 0); bow(b, q - [0, 0, .003], (0, 0, -1), (0, 1, 0), .022, col, w_leg(b, q[None], e)[0], tails=1.3, sway=.3)
    if cuff: y, h, r, col, tm = cuff; f = [PchipInterpolator([t[0] for t in LEG], [t[i] for t in LEG]) for i in (1, 2, 3, 4)]; q = np.linspace(-np.pi, np.pi, 31); v = np.linspace(0, 2 * np.pi, 11); G = np.array([ring(f[0](y) + grow + r * (1 + np.cos(t)) - .002, f[1](y) + grow + r * (1 + np.cos(t)) - .002, f[2](y) + grow + r * (1 + np.cos(t)) - .002, f[3](y), y + h * np.sin(t), n=30, cx=x0) for t in v]); surf(b, G, 'cloth', lambda p: p.fill(col, tm), w_leg(b, np.array([[x0, y, .02]]), e)[0], 300, True, np.array([x0, y, .02]), nrm=lambda G, N: N)
def frill(b, y0, y1, T, col, waves=22, dep=.10, edge=None, W=None, sway=.7, off_=0., n=176): return skirt(b, y0, y1, [(t[0], *(v + off_ for v in t[1:4]), *t[4:]) for t in T], lambda p: (p.fill(col), p.dark(ss(.25, .0, p.v) * .8, .22), p.put(p.inn * .0, col), p.put(band(p.Y, y1 + .004, y1 + .008) * (1 - p.inn), edge[0], edge[1]) if edge else None, p.dark(p.inn, .2)), (waves, dep), n, 7, 380, sway, W=W, thick=.0015)
def star(b, c, n_, r, col, W, team=0, k=5, inner=.45, th=.0035, up=(0, 1, 0)):  # 星の飾り
    n_ = norm(np.array(n_, float)); u = np.array(up, float); u = norm(u - n_ * (u @ n_)); x = np.cross(u, n_); a = np.arange(2 * k) * np.pi / k; R_ = np.where(np.arange(2 * k) % 2 == 0, r, r * inner); P = np.array(c) + (x * np.sin(a)[:, None] + u * np.cos(a)[:, None]) * R_[:, None]; V_ = [np.array(c) + n_ * th]; F = []; m = 2 * k
    V_ = np.r_[V_, P, [np.array(c) - n_ * th * .3]]; F = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [(m + 1, 1 + (i + 1) % m, 1 + i) for i in range(m)]; Vv = V_[np.array(F).ravel()]; fn = np.cross(Vv[1::3] - Vv[::3], Vv[2::3] - Vv[::3]); s_ = np.sign(fn[:m] @ n_); f = np.arange(len(Vv)).reshape(-1, 3); s_ = np.r_[s_, -s_ * -1]; bad = np.r_[(fn[:m] @ n_) < 0, (fn[m:] @ n_) > 0]; f[bad] = f[bad][:, ::-1]; fn[bad] *= -1; b.add(Vv, np.repeat(norm(fn), 3, 0), np.broadcast_to(swatch(b, col, team), (len(Vv), 2)), W, f, 'cloth')
def openjacket(b, G, op, fn, W=None, thick=.0045, sway=0, px=640, m=61):  # 前を開けた上着。op=(高さの列, 開きの角度の列)
    rows = []
    for r in G: y = r[0, 1]; o = float(np.interp(y, op[0], op[1])); t = np.linspace(o, 2 * np.pi - o, m); A = np.arctan2(r[:, 0], -(r[:, 2] - .008)); A = np.where(A < 0, A + 2 * np.pi, A)[:-1]; i = np.argsort(A); q = A[i]; rr = r[:-1][i]; rows.append(np.stack([np.interp(t, np.r_[q - 2 * np.pi, q, q + 2 * np.pi], np.tile(rr[:, k], 3)) for k in range(3)], 1))
    O = np.array(rows); c = O.mean(1, keepdims=True); d = norm((O - c) * [1, 0, 1]); I = O - d * thick; R = np.concatenate([I[:, 3:0:-1], O, I[:, -2:-5:-1]], 1); lo = R[-1:] - np.concatenate([d[-1:, 3:0:-1], d[-1:], d[-1:, -2:-5:-1]], 1) * thick; inn = np.zeros(R.shape[:2]); inn[:, :3] = inn[:, -3:] = 1; I2 = np.concatenate([R, lo, lo + [0, .05, 0]]); inn = np.concatenate([inn, np.ones((2, R.shape[1]))]); A = np.arctan2(I2[..., 0], -(I2[..., 2] - .008)); e = np.minimum(np.arange(R.shape[1]), np.arange(R.shape[1])[::-1])[None] * np.ones((len(I2), 1)) * 1.
    surf(b, I2, 'cloth', fn, W or (lambda P: w_torso(b, P)), px, extra=dict(a=A, inn=inn, e=e), ctr=np.array([0, G[..., 1].mean(), .008]), sway=sway); return O

# ---------- 6人の設計 ----------
SKIN = dict(fair=('#ffe9dc', '#f2b9a6', '#ff9d93'), warm=('#ffe2cd', '#eaa98c', '#ff9079'), tan=('#f4cfae', '#d59b78', '#f0806a'))
skin = lambda k: tuple(SKIN[k])
def seam(p, k): p.dark(k, .16)
# 布のしわ：曲がる所に、先の細い陰をいくつか
def fold(p, u, v, cu, cv, n, l, w, sp, tilt=0., al=.5):
    for i in range(n): dv = (i - (n - 1) / 2) * sp; x = (u - cu) / l; y = v - cv - dv - tilt * (u - cu); p.dark((np.abs(x) < 1) * np.sqrt(np.clip(1 - x ** 2, 0, 1)) * ss(w, w * .3, np.abs(y) / np.maximum(np.sqrt(np.clip(1 - x ** 2, .02, 1)), .1)) * al, .2)

def hayate(b):  # ハヤテ：風の運び屋。白い短い上着、額の上のゴーグル、片側で結んだ髪
    D = dict(skin=skin('warm'), eye=dict(shape='cat', dark='#7a3410', main='#f08a1c', glow='#ffd95e', line='#4a2330', browc='#a88a5e', brow=[(-.92, 1.66), (-.3, 1.96), (.4, 2.06), (1.2, 1.80)]), hair=dict(root='#e9d9b8', main='#fbf3e2', tip='#ffc247', line='#c9ab84', tipat=.70))
    face(b, D); eyes(b, D); h = Hair(b, D, 3)
    h.cap([(0, .200), (35, .190), (62, .148), (80, .100), (110, .075), (140, .030), (180, .004)])
    # 前髪：左寄りの分け目から、大きな束で流す
    for az0, az, y, w in ((14, 33, .112, .0165), (8, 15, .093, .0175), (1, -4, .102, .0170), (-6, -21, .094, .0180), (-14, -38, .104, .0165)): h.lock([(az0, .2650, .010), ((az0 + az) / 2, .232, .023), (az, .180, .021), (az * 1.04, y, .012)], w=w, th=.30, taper=1.8)
    for az0, az, y, w in ((11, 24, .140, .0075), (-3, -12, .132, .0070)): h.lock([(az0, .262, .016), ((az0 + az) / 2, .228, .028), (az, .185, .026), (az, y, .016)], w=w, th=.45, root=.7)
    for s in (1, -1):  # 横の髪
        for a0, a, y, w, r in ((30, 52, .018, .0170, .013), (46, 72, .000, .0185, .015), (64, 94, .012, .0190, .013)): h.lock([(a0 * s, .256, .010), ((a0 + a) / 2 * s, .212, .021), (a * s, .138, .020), (a * s, .070, r), ((a - 5) * s, y, r * .6)], w=w, th=.32, taper=1.8)
        h.lock([(44 * s, .235, .016), (54 * s, .175, .025), (56 * s, .100, .022), (52 * s, .035, .016), (47 * s, -.026, .012)], w=.0085, th=.42)
    for i, a in enumerate(range(104, 262, 19)): h.lock([(a, .252, .010), (a, .210, .022), (a, .135, .023), (a, .055, .017), (a + (4 if i % 2 else -4), -.004 - (i % 3) * .012, .016 + (i % 2) * .008)], w=.0235, th=.28, taper=2.)
    for i, a in enumerate(range(114, 256, 27)): h.lock([(a, .20, .024), (a, .120, .031), (a, .05, .027), (a + 4, .012 - (i % 2) * .014, .034)], w=.0150, th=.34)
    # 右の高い位置の小さな結び髪
    q = h.at(118, .200, .020); d = norm(q - HC)
    for i in range(7): a = i / 7 * 6.283; o = np.array([np.cos(a) * .5, np.sin(a) * .55, np.sin(a) * .2]) * .055; h.lock([q, q + d * .045 + o * .5 + [0, .016, 0], q + d * .085 + o * 1.05 + [.004, -.018, .010], q + d * .095 + o * 1.2 + [.008, -.100 - (i % 3) * .02, .018]], w=.0165, th=.45, xyz=True, kn=.25, sway=.9, root=.45, taper=1.8)
    torus(b, q + d * .010, .0145, .0062, d, 'cloth', W_HEAD, ACC, 1);
    for a in (.6, -.6): u = norm(np.cross(d, [0, 1, 0])); v = np.cross(u, d); c = q + d * .012; rod(b, [c, c + u * np.sin(a) * .05 + v * .022, c + u * np.sin(a) * .085 + v * (.030 + .012 * abs(a))], [.0045, .013, .002], 'cloth', W_HEAD, 8, ACC, 1, flat_=.35, up=d)
    h.lock([(4, .266, .004), (12, .268, .018), (26, .266, .034), (40, .250, .046)], w=.0062, th=.6, kn=.2)   # はねた毛
    # ゴーグル（額の上）
    for s in (-1, 1): c = h.at(19 * s, .205, .034); n_ = norm(c - HC + [0, .03, 0]); torus(b, c, .0245, .0062, n_, 'cloth', W_HEAD, '#f6f4f1'); torus(b, c + n_ * .001, .0190, .0035, n_, 'cloth', W_HEAD, '#2b3150'); ball(b, c - n_ * .002, .0195, 'hard', W_HEAD, n=16, sc=(1, 1, .9)) if 0 else rod(b, [c - n_ * .004, c + n_ * .0035], [.0200, .0175], 'cloth', W_HEAD, 20, '#ff9d2e')
    pts = [h.at(a, .200 - .055 * np.sin(np.radians((a - 33) / 294 * 180)) ** .7, .031) for a in np.r_[np.linspace(33, 327, 40)]]; pts = [np.array(p) for p in pts]; G = np.stack([np.array(pts) + [0, d_, 0] + norm(np.array(pts) - HC) * o for d_, o in ((-.0075, 0), (-.0070, .003), (.0070, .003), (.0075, 0))]); surf(b, G, 'cloth', lambda p: p.fill('#2b3150').put(band(p.v, .42, .58, .03), ACC, 1), W_HEAD, 500, ctr=HC)
    # 服
    NV, WH, GD, GR = '#2a3154', '#f6f4f1', '#ffc247', '#39426b'
    torso(b, .97, 1.392, .0035, lambda p: (p.fill(NV), p.put(band(p.Y, 1.372, 1.379), ACC, 1), p.put(band(np.abs(p.X), -1, .004) * above(p.Y, 1.02) * (np.abs(p.a) < 1), GD), fold(p, np.abs(p.X), p.Y, .05, 1.06, 4, .05, .003, .016, .4)), 'cloth')
    # 前を開けた短い上着：青い肩、金の縁取り、背中の印
    G = tube(TORSO, 20, 72, off_=.0135, y0=1.062, y1=1.372); op = ([1.06, 1.20, 1.36], [.42, .40, .62])
    def jk(p):
        ax = np.abs(p.X); fr = np.abs(p.a) < 1.4; p.fill(WH); p.put(below(p.Y, 1.092), NV); p.put(band(p.Y, 1.092, 1.099), ACC, 1); yk = 1.268 + ax * .10; p.put(above(p.Y, yk), ACC, 1); p.put(band(p.Y, yk - .010, yk - .005), NV); bk = np.abs(p.a) > 1.6
        for i in range(3): p.put(band(p.Y + ax * .5, 1.225 - i * .026, 1.237 - i * .026) * (ax < .062) * bk, NV if i else ACC, 0 if i else 1)   # 背中のV字3本（風の印）
        fold(p, ax, p.Y, .10, 1.135, 3, .035, .004, .018, .5); p.put(band(ax, .062, .098) * band(p.Y, 1.150, 1.205) * fr, mix(WH, '#aab4d0', .35)); p.put(band(ax, .062, .098) * band(p.Y, 1.196, 1.205) * fr, GD); p.put(p.inn, GD)
    O = openjacket(b, G, op, jk)
    for k in (0, -1): trim(b, O[:, k] + norm((O[:, k] - [0, 0, .008]) * [1, 0, 1]) * .001, .0032, lambda P: w_torso(b, P), GD, n=24)
    trim(b, O[-1], .0030, lambda P: w_torso(b, P), GD, n=50)
    for s in (-1, 1): p_, n_ = on_torso(1.300, s * .72, .020); star(b, p_, n_, .015, GD, W1(b, p_), k=4, inner=.36)
    # 首に巻いた長いマフラー：端が背中で風になびく
    for j, (r, y, tk) in enumerate(((.070, 1.372, .021), (.064, 1.394, .017))): q = np.linspace(0, 2 * np.pi, 37); P = np.stack([np.sin(q) * r, y + .010 * np.cos(q + .5) - .012 * np.cos(q), .014 - np.cos(q) * r * .92], 1); rod(b, P, tk * (1 + .10 * np.sin(q * 3 + j)), 'cloth', lambda P: w_torso(b, np.minimum(P, [9, 1.33, 9])), 12, ACC, 1, cap=False)
    for sd, L, w in ((-1, .56, .036), (1, .46, .032)): ribbon(b, [(sd * .030, 1.385, .078), (sd * .050, 1.370, .104), (sd * .070, 1.30, .125), (sd * .085, 1.385 - L * .6, .150), (sd * .095, 1.385 - L, .175)], [(0, w * .55), (.3, w * .9), (1, w * 1.15)], (0, .15, 1), ACC, lambda P: w_torso(b, np.maximum(P, [-9, 1.2, -9]) * [.4, 1, 1]), 1, 16, th=.004, sway=1., edge=('#ffffff', 0), wave=.008)
    for s in (-1, 1):
        def sl(p):
            p.fill(WH); p.put(below(p.x, .165), ACC, 1); p.put(band(p.x, .165, .172), NV); p.put(above(p.x, .515), NV); p.put(band(p.x, .505, .512), ACC, 1); p.put(band(np.abs(p.q), -1, .16, .02) * band(p.x, .19, .49), mix(WH, '#aab4d0', .30)); p.put(band(np.abs(p.q), -1, .05, .02) * band(p.x, .19, .49), ACC, 1)
            fold(p, p.q, p.x, 2.2, .35, 4, .9, .0035, .014); fold(p, p.q, p.x, -2.2, .345, 3, .8, .0035, .016); fold(p, p.q, p.x, .9, .49, 3, .8, .003, .011); p.put(p.inn, GD)
        sleeve(b, s, [(.090, .056, .054), (.13, .057, .056), (.17, .054, .055), (.25, .050, .052, -.004), (.34, .049, .051, -.006), (.42, .049, .050, -.008), (.485, .046, .046, -.008), (.51, .034, .036, -.002), (.545, .031, .033)], sl)
        hand(b, s, lambda p: p.fill(NV).put((p.fi < .5) * band(p.x, -.02, -.012), ACC, 1).put((p.fi < .5) * (np.abs(p.q) < .75) * band(p.x, .018, .052), '#3a4470').put((p.fi > .5) * (p.fi < 4.5) * band(p.x, .30, .36, .01), '#3a4470').put((p.fi > .5) * above(p.x, .62, .01) * (p.fi < 2.5), D['skin'][0]))
        leg(b, s, .065, .90, .0015, lambda p: (p.fill('#23294a'), p.put(band(p.a, 1.45, 1.62, .02) * band(p.Y, .12, .74), ACC, 1), p.put(band(p.a, 1.68, 1.74, .02) * band(p.Y, .12, .74), WH), fold(p, p.a, p.Y, 3.0, .475, 3, .8, .003, .014)))
        leg(b, s, .715, .935, .0095, lambda p: (p.fill(GR), p.put(band(p.Y, .715, .738), NV), p.put(band(p.Y, .742, .747), ACC, 1), p.dark(band(np.abs(p.a - 1.55), -1, .02, .02), .3), p.put(band(p.a, .95, 1.5, .03) * band(p.Y, .765, .835), '#2f3760'), p.put(band(p.a, .95, 1.5, .03) * band(p.Y, .822, .835), GD), fold(p, p.a, p.Y, -1.2, .82, 3, 1., .004, .02, .02)), 'cloth', grow=lambda y: .16 * ss(.86, .72, y))
        W = w_leg(b, np.array([[s * .08, .60, 0]]), '_l' if s < 0 else '_r')[0]
        boot(b, s, .20, lambda p: (p.fill(WH), p.put((p.Z < -.112) * 1., NV), p.put(band(p.Z, -.112, -.106) * below(p.Y, .06), ACC, 1), p.put(above(p.Y, .176), NV), p.put(band(p.Y, .166, .172), ACC, 1), p.put(band(np.abs(p.X - s * .08), -1, .016) * (p.Z < .0) * band(p.Y, .04, .165), '#dfe2ee'), p.put(band(p.Y, .108, .122) * (p.Z > -.02), GD), p.put(band(p.Y, .092, .100) * (p.Z > -.02), ACC, 1)), lambda p: p.fill('#ffffff').put(band(p.Y, .009, .016), ACC, 1).put(band(p.Y, -1, .003), NV), heel=0, sole_h=.030, laces=(.075, .150, GD), cuff=(.200, .010, .0065, WH, 0))
        wf = w_leg(b, np.array([[s * .08, .10, .03]]), '_l' if s < 0 else '_r')[0]   # 足首の小さな羽
        for i in range(3): a0 = np.array([s * (.122), .135 - i * .016, .034]); ribbon(b, [a0, a0 + [s * .014, .012 - i * .008, .030 - i * .004], a0 + [s * .018, .038 - i * .020, .066 - i * .012]], [(0, .006), (.45, .0115), (1, .001)], (s, .25, .2), '#ffffff', wf, 0, 8, th=.0035, edge=(ACC, 1))
    torso(b, .845, 1.005, .0075, lambda p: (p.fill(GR), p.dark(band(np.abs(p.X), -1, .0012) * (p.Y < .965), .4)), 'cloth'); belt(b, .975, .017, .0135, NV, GD)
    belt(b, .925, .010, .0165, ACC and '#8a5a34', GD, holes=False, slant=.022)
    for a, hx_ in ((1.9, .030), (-1.75, .034), (np.pi, .045)): p_, o = on_torso(.945, a, .020); R = np.stack([np.cross([0, 1, 0], o), [0, 1, 0], o]); W = W1(b, p_); box(b, p_ + o * .012, (hx_, .034, .016), R, 'cloth', W, .006, WH); box(b, p_ + o * .015 + [0, .018, 0], (hx_ + .002, .018, .016), R, 'cloth', W, .006, '#e8e6ee'); box(b, p_ + o * .031 + [0, .006, 0], (.007, .009, .002), R, 'cloth', W, .0015, GD); trim(b, [p_ + o * .030 + R[0] * hx_ * k + [0, .001, 0] for k in (-1, 0, 1)], .0016, W, GD)

def hand_fn(col, cuff, skin_=None, fingers=2, cuff_team=1): return lambda p: (p.fill(col), p.put((p.fi < .5) * band(p.x, -.022, -.012), cuff, cuff_team), p.put((p.fi < .5) * (np.abs(p.q) < .8) * band(p.x, .020, .054), mix(col, '#ffffff', .16)), p.put((p.fi > .5) * (p.fi < 4.5) * band(p.x, .30, .36, .01), mix(col, '#ffffff', .16)), p.put((p.fi > .5) * above(p.x, .60, .01), skin_) if skin_ else None)
def seams(p, col=None):  # 服の縫い目：前の中心と、わき
    p.dark(band(np.abs(np.abs(p.a) - np.pi / 2), -1, .010, .008), .22)
SOLE = lambda c, l=None, t=0: lambda p: p.fill(c).put(band(p.Y, .010, .016), l or mix(c, '#000000', .25), t)

def hayate2(b):  # ハヤテ（別の姿）：祭りの花火師。夕焼け色の長い一つ結び、はっぴ、背中の帯結び
    D = dict(skin=skin('warm'), mouth=[(-.86, .26), (-.45, -.10), (0, -.02), (.45, -.10), (.86, .26)], eye=dict(shape='round', dark='#0d5a3c', main='#23b574', glow='#b9ff9a', line='#5a2418', browc='#b0522a', brow=[(-.95, 1.60), (-.3, 1.95), (.45, 2.02), (1.2, 1.70)]), hair=dict(root='#e8662a', main='#ff8a3c', tip='#ffd06a', line='#b34418', tipat=.78))
    face(b, D); eyes(b, D); h = Hair(b, D, 12)
    h.cap([(0, .205), (35, .196), (62, .156), (80, .108), (110, .085), (140, .045), (180, .020)])
    for az0, az, y, w in ((16, 40, .100, .0170), (10, 22, .112, .0150), (3, 7, .118, .0165), (-4, -9, .100, .0175), (-11, -26, .110, .0165), (-17, -42, .096, .0170)): h.lock([(az0, .2650, .010), ((az0 + az) / 2, .235, .025), (az, .182, .024), (az * 1.05, y, .013)], w=w, th=.32, taper=1.7)
    for s in (1, -1):
        for a0, a, y, w, r in ((34, 54, -.012, .0135, .014), (48, 70, .040, .0165, .014), (60, 88, .062, .0170, .012)): h.lock([(a0 * s, .256, .010), ((a0 + a) / 2 * s, .215, .020), (a * s, .140, .019), (a * s, .080, r), ((a - 6) * s, y, r * .6)], w=w, th=.32, taper=1.8)
    q = h.at(180, .222, .030); d = norm(np.array([0, .50, .86]))   # 後ろの高い一つ結び
    for i, a in enumerate(range(98, 264, 15)): h.lock([(a, .040 + .05 * abs(np.cos(np.radians(a))), .008), (a, .110, .016), ((a + 180) / 2, .175, .022), (180, .222, .024)], w=.0190, th=.30, taper=4., root=.8, sharp=2.5, vr=(.0, .4), sway=0)
    for i in range(13): a = i / 13 * 6.283; r = .030 if i % 2 else .016; o = np.array([np.cos(a), np.sin(a) * .8, np.sin(a) * .3]) * r; L = .50 + .07 * np.sin(i * 2.3); h.lock([q, q + d * .050 + o * .8, q + d * .085 + o * 1.6 + [0, -.045, .010], q + [o[0] * 2.3, -.22, .100 + o[1] * .6], q + [o[0] * 2.6 + .012 * np.sin(i), -.38, .085 + o[1] * .8], q + [o[0] * 1.9 + .035 * np.sin(i * 1.7), -L, .115 + o[1]]], w=.0215, th=.42, n=15, xyz=True, kn=.3, sway=1., root=.5, taper=1.9)
    WHT, RD, NV, GD, BG = '#fbf7f0', '#e9573f', '#2b3052', '#f2b93b', '#efe3cf'
    torus(b, q + d * .008, .0185, .0070, d, 'cloth', W_HEAD, GD); bow(b, q + d * .016 + [0, .004, 0], d * .6 + [0, .5, -.2], (0, .6, .8), .072, WHT, W_HEAD, tails=1.9, edge=(ACC, 1), knot=GD, tilt=.35, sway=.55)
    h.lock([(-6, .266, .004), (-14, .270, .020), (-24, .262, .036)], w=.0055, th=.6, kn=.2)
    # ねじりはちまき
    P = np.array([h.at(a, .186 + .010 * np.cos(np.radians(a)), .0235) for a in np.linspace(0, 360, 61)]); rod(b, P, .0085, 'cloth', W_HEAD, 9, WHT, cap=False)
    for i in range(0, 60, 3): c = P[i]; t = norm(P[i + 1] - c); o = norm(c - HC); v = np.cross(t, o); rod(b, [c - t * .008 - v * .006 + o * .0072, c + o * .0092, c + t * .008 + v * .006 + o * .0072], .0017, 'cloth', W_HEAD, 4, ACC, 1, cap=False)
    # 服：胸当て、はっぴ、帯、短いはかま
    torso(b, .97, 1.372, .0035, lambda p: (p.fill(NV), p.put(band(p.Y + np.abs(p.X) * .9, 1.335, 1.350) * (p.Z < 0), WHT), p.put(band(p.Y + np.abs(p.X) * .9, 1.312, 1.322) * (p.Z < 0), GD), p.dark(band(np.abs(p.X), -1, .0010) * (p.Z < 0) * below(p.Y, 1.30), .3)), 'cloth')
    G = tube(TORSO, 24, 72, off_=.0165, y0=.985, y1=1.366); op = ([.98, 1.10, 1.25, 1.36], [.62, .44, .40, .55])
    def hp(p):
        ax = np.abs(p.X); p.fill(WHT); bk = np.abs(p.a) > 1.7; p.put(below(p.Y, 1.030), ACC, 1); w_ = ((p.a * 5.1 + (p.Y > 1.045) * .5) % 1); p.put(band(p.Y, 1.030, 1.062) * band(np.abs(w_ - .5), .0, .28 - (p.Y - 1.030) * 5, .03), ACC, 1)
        r = np.hypot(p.X, p.Y - 1.225); p.put(bk * band(r, .040, .050), ACC, 1); 
        for i in range(8): an = np.arctan2(p.Y - 1.225, p.X); p.put(bk * band(np.abs(np.sin((an - i * np.pi / 4) / 2) * r * 2), -1, .0035) * band(r, .008, .034) * (np.cos(an - i * np.pi / 4) > 0), RD if i % 2 else GD)   # 背中の花火の印
        fold(p, ax, p.Y, .10, 1.13, 3, .035, .004, .020, .45); p.put(p.inn, '#dcd3c4'); p.put(below(p.e, 7.6, .4) * (1 - p.inn), ACC, 1)
    O = openjacket(b, G, op, hp)
    for k in (0, -1): ribbon(b, O[::3, k] + norm((O[::3, k] - [0, 0, .008]) * [1, 0, 1]) * .0035, [(0, .012), (1, .012)], norm(O[12, k] - [0, O[12, k][1], .008]), ACC, lambda P: w_torso(b, P), 1, 14, th=.004, edge=(WHT, 0))
    for s in (-1, 1):
        sleeve(b, s, [(.090, .058, .058), (.13, .060, .062, -.002), (.19, .062, .070, -.008), (.27, .064, .082, -.016), (.36, .068, .094, -.024), (.385, .070, .098, -.027)], lambda p: (p.fill(WHT), p.put(above(p.x, .345), ACC, 1), p.put(band(p.x, .335, .339), GD), p.put(below(p.x, .150), ACC, 1), p.put(band(p.x, .155, .160), GD), fold(p, p.q, p.x, 1.6, .22, 3, .9, .004, .022, 0, .5), fold(p, p.q, p.x, -1.6, .24, 3, .9, .004, .022, 0, .5), p.put(p.inn, '#dcd3c4')), sway=.12)
        sleeve(b, s, [(.30, .0355, .036), (.38, .0350, .035), (.46, .0330, .034), (.52, .0290, .030), (.548, .0290, .031)], lambda p: (p.fill(NV), p.put(band((p.x * 26 + p.q * .16) % 1, -.1, .20, .05), GD), p.put(above(p.x, .530), ACC, 1)), open_=False)
        hand(b, s, hand_fn(NV, ACC, D['skin'][0]))
        leg(b, s, .30, .92, .0015, lambda p: (p.fill('#30365e'), p.put(band(p.a, 1.42, 1.60, .02), ACC, 1)))
        leg(b, s, .655, .95, .0135, lambda p: (p.fill(NV), p.put(band(p.Y, .660, .676), GD), p.put(band(p.Y, .690, .705), ACC, 1), p.dark(ss(.30, .0, np.abs((p.a * 3.2) % 1 - .5)) * below(p.Y, .86), .25), fold(p, p.a, p.Y, .2, .86, 2, 1.2, .004, .02)), 'cloth', grow=lambda y: .34 * ss(.92, .72, y) - .10 * ss(.70, .66, y), n=40)
        boot(b, s, .335, lambda p: (p.fill(BG), p.put(above(p.Y, .300), ACC, 1), p.put(band(p.Y, .290, .295), GD), p.put(band((p.Y * 30 + np.abs(p.X - s * .08) * 9) % 1, -.1, .16, .04) * band(p.Y, .11, .285), mix(BG, '#c98a5a', .7)), p.put((p.Z < -.085) * below(p.Y, .07), NV), p.dark(band(np.abs(p.X - s * .068), -1, .0012) * (p.Z < -.08) * (p.Y < .08), .6)), SOLE('#8a4a30', '#5a2e20'), heel=0, sole_h=.026)
        W = w_leg(b, np.array([[s * .08, .31, .02]]), '_l' if s < 0 else '_r')[0]; bow(b, [s * .137, .312, .022], (s, 0, -.1), (0, 1, 0), .034, GD, W, tails=1.7, sway=.4)
    # 帯と、背中の大きな結び目
    torso(b, .945, 1.045, .0215, lambda p: (p.fill(RD if False else '#3a4274'), p.put(band(p.Y, .988, 1.002), GD), p.put(band((p.a * 7) % 1, .3, .7, .05) * band(p.Y, .955, .975), mix('#3a4274', '#ffffff', .25)), p.put(band((p.a * 7 + .5) % 1, .3, .7, .05) * band(p.Y, 1.015, 1.035), mix('#3a4274', '#ffffff', .25))), 'cloth')
    c, n_ = on_torso(1.005, np.pi, .030); bow(b, c, n_, (0, 1, 0), .105, ACC, W1(b, c), 1, tails=2.4, edge=(GD, 0), knot=GD, tilt=.12, sway=.7)
    for i, a in enumerate((1.25, 1.55, 1.85)): p_, o = on_torso(.985, a, .030); W = W1(b, p_); rod(b, [p_ + [0, -.040, 0], p_ + [0, .030, 0]], .0125, 'cloth', W, 12, (RD, GD, WHT)[i]); rod(b, [p_ + [0, .012, 0], p_ + [0, .020, 0]], .0132, 'cloth', W, 12, ACC, 1); trim(b, [p_ + [0, .030, 0], p_ + [.004, .046, .002], p_ + [.012, .052, .004]], .0014, W, BG)

def mihari(b):  # ミハリ：星見の案内人。藤色の長い二つ結び、ベレー帽、星の刺しゅうのケープ
    D = dict(skin=skin('fair'), eye=dict(shape='soft', dark='#3a1f78', main='#8a5cf0', glow='#ffb3f2', line='#3c2350', browc='#8a74b8', star=1, brow=[(-.95, 1.80), (-.3, 1.98), (.45, 1.92), (1.18, 1.54)]), hair=dict(root='#a58bdc', main='#c9b4f4', tip='#f6c7ea', line='#7d63b4', tipat=.66))
    face(b, D); eyes(b, D); h = Hair(b, D, 21)
    h.cap([(0, .205), (35, .196), (62, .156), (80, .108), (110, .085), (140, .040), (180, .012)])
    for az0, az, y, w in ((13, 34, .098, .0170), (8, 18, .092, .0165), (2, 4, .088, .0165), (-4, -10, .092, .0165), (-9, -23, .096, .0165), (-15, -38, .100, .0170)): h.lock([(az0, .2650, .010), (az * .8, .235, .024), (az, .180, .022), (az * 1.02, y, .012)], w=w, th=.28, taper=2.6, sharp=1.8)
    for s in (1, -1):
        for a0, a, y, w, r in ((34, 53, -.030, .0150, .015), (48, 70, .030, .0165, .013)): h.lock([(a0 * s, .256, .010), ((a0 + a) / 2 * s, .212, .020), (a * s, .138, .020), (a * s, .060, r), ((a - 8) * s, y, r * .6)], w=w, th=.32, taper=1.9)
        for i, a in enumerate(range(92, 182, 14)): h.lock([(a * s, .250, .010), (a * s, .190, .020), (lerp_(a, 118, .45) * s, .100, .021), (118 * s, .030, .024)], w=.0195, th=.30, taper=4., root=.8, sharp=2.5, sway=0, vr=(0, .45))
        q = h.at(118 * s, .028, .026)   # 低い位置の、長い二つ結び
        for i in range(11): a = i / 11 * 6.283; o = np.array([np.cos(a), 0, np.sin(a)]) * (.020 if i % 2 else .010); L = .62 + .05 * np.sin(i * 1.9); h.lock([q, q + o * .9 + [s * .012, -.045, .006], q + o * 2.0 + [s * .030, -.18, .010], q + o * 1.9 + [s * (.040 + .012 * np.sin(i)), -.36, -.004], q + o * 1.5 + [s * (.030 + .02 * np.cos(i * 1.3)), -.50, .012], q + o * 1.0 + [s * (.050 + .03 * np.sin(i * 2.1)), -L, -.012]], w=.0190, th=.45, n=16, xyz=True, kn=.35, sway=1., root=.5, taper=1.9)
        bow(b, q + [s * .010, -.012, -.014], (s * .8, 0, -.7), (0, 1, 0), .052, ACC, W_HEAD, 1, tails=1.8, edge=('#f0c14a', 0), knot='#f0c14a', sway=.5)
    IV, NV, GD, VI = '#fbf6ee', '#2c2f5c', '#f0c14a', '#5a4aa0'
    # ベレー帽：ふくらんだ帽子を斜めにかぶる
    c0 = np.array([-.010, CHIN + .212, .016]); ax_ = norm(np.array([-.24, 1, .16])); u = norm(np.cross(ax_, [0, 0, 1])); v = np.cross(u, ax_); a = np.linspace(-np.pi, np.pi, 45); rows = []
    for hh, r in ((-.016, .098), (-.014, .1085), (.004, .1085), (.008, .111), (.018, .134), (.036, .146), (.056, .139), (.072, .108), (.080, .060), (.082, .0005)): rows.append(c0 + ax_ * hh + (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * r * (1 + (.03 * np.cos(a - .6) if hh > .003 else 0 * a))[:, None] + (np.array([-.012, 0, .008]) if hh > .02 else 0))
    G = np.array(rows)[::-1]; surf(b, G, 'cloth', lambda p: (p.fill(NV), p.put(above(p.v, .86, .01), GD), p.put(above(p.v, .90, .01), NV), p.dark(band((p.u * 8) % 1, -.1, .05, .02) * below(p.v, .62), .22)), W_HEAD, 420, True, c0); ball(b, c0 + ax_ * .090 + [-.012, 0, .008], .0085, 'cloth', W_HEAD, GD); p_ = c0 + ax_ * .032 + norm(-v * .75 + u * .65) * .149 + [-.012, 0, .008]; n_ = norm(-v * .75 + u * .65 + ax_ * .25); star(b, p_, n_, .026, GD, W_HEAD, th=.007); star(b, p_ + n_ * .003 + ax_ * -.0, n_, .012, ACC, W_HEAD, 1, th=.006)
    # ブラウス、胴着、フリルのスカート
    torso(b, .97, 1.385, .0040, lambda p: (p.fill(IV), p.dark(band((np.abs(p.X) * 90) % 1, -.1, .16, .05) * band(np.abs(p.X), .008, .045) * (p.Z < 0) * above(p.Y, 1.16), .18), fold(p, np.abs(p.X), p.Y, .07, 1.25, 2, .04, .003, .02, .4)), 'cloth')
    torso(b, .985, 1.175, .0105, lambda p: (p.fill(NV), p.put(np.maximum(band(p.Y, 1.166, 1.172), band(p.Y, .990, .996)), GD), p.put(band(np.abs(p.X), .024, .027) * (p.Z < 0), GD), p.dark(band(np.abs(np.abs(p.a) - 1.2), -1, .012, .01), .25), seams(p)), 'cloth')
    for i in range(5): y = 1.015 + i * .030; [trim(b, [on_torso(y, k * .20, .0125)[0], on_torso(y + .015, 0, .0150)[0], on_torso(y + .030, -k * .20, .0125)[0]], .0017, W1(b, [0, y, 0]), GD) for k in (-1, 1)]
    torso(b, .84, 1.0, .0060, lambda p: p.fill(NV), 'cloth')
    SK2 = [(.65, .272, .242, .264, .010), (.72, .238, .206, .228, .010), (.80, .205, .165, .185, .010)]
    SK = [(.65, .272, .242, .264, .010), (.72, .238, .206, .228, .010), (.80, .205, .165, .185, .010), (.90, .166, .114, .130, .009), (.985, .126, .088, .090, .006)]
    frill(b, .775, .662, [(t[0], t[1] - .030, t[2] - .030, t[3] - .030, t[4]) for t in SK2], IV, waves=26, dep=.055, edge=(GD, 0))
    skirt(b, .99, .705, SK, lambda p: (p.fill(NV), p.put(band(p.Y, .728, .742) * (1 - p.inn), ACC, 1), p.put(band(p.Y, .750, .754) * (1 - p.inn), GD), stars_(p, GD), p.put(p.inn, '#1f2146')), (18, .055), 144, 12, 520, .7)
    # 肩のケープ：青い布に金の星。前はリボンでとめる
    def cp(p): p.fill(ACC, 1); p.put(band(p.t, .86, .93, .008), GD); p.put(above(p.t, .955, .006), IV); star_field(p, GD); p.put(p.inn, IV); p.put(below(p.e, .06, .01) * (1 - p.inn), GD)
    cape(b, 1.372, 1.135, .50, 2 * np.pi - .50, .012, .062, cp, 88, 12, .45, flare=.8, wavy=(10, .10), arm=.050)
    c, n_ = on_torso(1.345, 0, .024); standc(b, lambda p: (p.fill(IV), p.put(above(p.h, .90, .02) * (1 - p.inn), GD)), 1.352, 1.408, gap=.26); bow(b, c + [0, .010, -.004], n_, (0, 1, 0), .058, NV, W1(b, c), tails=1.9, edge=(GD, 0), knot=GD, sway=.35); star(b, c + n_ * .020 + [0, .010, -.004], n_, .012, '#8ff0ff', W1(b, c), th=.006)
    for s in (-1, 1):
        sleeve(b, s, [(.090, .052, .051), (.16, .052, .052), (.26, .048, .050, -.003), (.36, .052, .056, -.008), (.45, .058, .062, -.014), (.505, .054, .058, -.014), (.525, .030, .032, -.002)], lambda p: (p.fill(IV), fold(p, p.q, p.x, 2.0, .35, 4, 1., .004, .016), fold(p, p.q, p.x, -2.0, .35, 3, 1., .004, .018), p.dark(ss(.49, .52, p.x) * band((p.q * 4) % 1, .3, .7, .15), .35)), open_=False)
        sleeve(b, s, [(.515, .0305, .032), (.530, .0300, .0315), (.548, .0310, .0325)], lambda p: (p.fill(NV), p.put(band(p.x, .519, .523), GD), p.put(band(p.x, .540, .545), ACC, 1)), nx=6)
        hand(b, s, hand_fn('#f4efe8', GD, None, cuff_team=0))
        leg(b, s, .30, .92, .0015, lambda p: (p.fill('#3a3560'), p.put(band((p.Y * 9 + p.a * .5) % 1, .47, .53, .02) * 0., GD), star_leg(p, '#8d84c8')))
        boot(b, s, .345, lambda p: (p.fill('#54407a'), p.put(band(np.abs(p.X - s * .08), -1, .017) * (p.Z < .0) * band(p.Y, .055, .33), '#6d57a0'), p.put(band(p.Y, .318, .324), GD), p.put((p.Z < -.090) * below(p.Y, .062), '#3f2f60'), p.put(band(p.Z, -.090, -.085) * below(p.Y, .07), GD)), SOLE('#3a2c56', '#f0c14a'), laces=(.095, .30, GD), cuff=(.350, .013, .0095, IV, 0))
    belt(b, .985, .015, .0140, '#7a4a34', GD, holes=False)
    c, n_ = on_torso(.950, 1.45, .026); W = w_leg(b, np.array([[.12, .93, 0]]), '_r')[0]; rod(b, [c + [0, .035, 0], c + [.004, -.02, .004], c + [.008, -.10, .010]], [.0135, .0135, .0165], 'cloth', W, 14, '#7a4a34'); [rod(b, [c + [.0005 + y_ * -.04, y_, .001 - y_ * .06], c + [.0005 + y_ * -.04, y_ - .006, .001 - y_ * .06]], r, 'cloth', W, 14, GD) for y_, r in ((.030, .0150), (-.012, .0148), (-.092, .0180))]   # 腰の望遠鏡
def lerp_(a, b, t): return a + (b - a) * t
def star_at(p, cx, cy, x, y, r, col): an = np.arctan2(y - cy, x - cx); q = np.hypot(x - cx, y - cy); p.put(ss(1.12, .9, q / (r * (.42 + .58 * np.abs(np.cos(an * 2)) ** 3))), col)
def star_field(p, col):  # ケープの星（大小をばらまく）
    u = p.a * .16; v = p.t * .22; R = np.random.default_rng(5)
    for i in range(26): star_at(p, R.uniform(.05, .95), R.uniform(.05, .18), u, v, R.choice([.0035, .0050, .0080]), col)
def stars_(p, col):
    R = np.random.default_rng(8)
    for i in range(22): star_at(p, R.uniform(-.62, .62), R.uniform(.775, .95), p.a * .19, p.Y, R.choice([.004, .006, .009]), col)
def star_leg(p, col):
    R = np.random.default_rng(9)
    for i in range(12): star_at(p, R.uniform(-.15, .15), R.uniform(.38, .68), p.a * .055, p.Y, R.choice([.004, .006]), col)

def mihari2(b):  # ミハリ（別の姿）：森の測量士。若草色のふわふわの短い髪、葉の耳のようなフード、ポンチョ
    D = dict(skin=skin('fair'), mouth=[(-.60, .10), (-.30, -.10), (0, -.02), (.30, -.10), (.60, .10)], eye=dict(shape='round', dark='#7a4a10', main='#e0a520', glow='#fff08a', line='#3f3a22', browc='#7f9a5a', brow=[(-.9, 1.84), (-.3, 2.00), (.4, 1.98), (1.1, 1.72)]), hair=dict(root='#7fae6a', main='#a9d08a', tip='#e6f0b0', line='#5a8a50', tipat=.74))
    face(b, D); eyes(b, D); h = Hair(b, D, 33)
    h.cap([(0, .205), (35, .196), (62, .150), (80, .100), (110, .070), (140, .025), (180, .0)])
    for az0, az, y, w in ((12, 30, .104, .0180), (6, 14, .096, .0175), (0, -2, .104, .0175), (-6, -17, .098, .0180), (-13, -35, .104, .0180)): h.lock([(az0, .2650, .010), (az * .8, .236, .025), (az, .184, .026), (az * 1.06, .135, .022), (az * .96, y, .015)], w=w, th=.36, taper=2.0)
    for s in (1, -1):
        for a0, a, y, w, r in ((32, 50, .004, .0175, .020), (44, 66, -.018, .0200, .024), (58, 88, -.012, .0210, .024), (50, 58, -.050, .0110, .022)): h.lock([(a0 * s, .256, .010), ((a0 + a) / 2 * s, .214, .024), (a * s, .140, .029), (a * s, .070, r + .006), ((a - 2) * s, y + .02, r + .004), ((a - 16) * s, y, r * .5)], w=w, th=.40, taper=1.8, n=13)
    for i, a in enumerate(range(100, 262, 17)): h.lock([(a, .252, .010), (a, .212, .024), (a, .140, .030), (a, .070, .030), (a + 3, .010, .026), (a - 8 if i % 2 else a + 10, -.034 - (i % 3) * .008, .010)], w=.0230, th=.34, taper=2., n=13)
    for i, a in enumerate((108, 134, 160, 186, 212, 240)): h.lock([(a, .16, .032), (a, .085, .040), (a + 4, .020, .044), (a + 16 * (-1) ** i, -.030, .040), (a + 26 * (-1) ** i, -.030, .056)], w=.0135, th=.45, taper=1.8)
    h.lock([(8, .266, .004), (18, .272, .022), (34, .262, .040), (46, .238, .046)], w=.0075, th=.6, kn=.2); h.lock([(-4, .266, .004), (-14, .270, .018), (-26, .258, .030)], w=.0060, th=.6, kn=.2)
    CR, OL, BR, GD, DG = '#fff6e0', '#8a9a4a', '#7a4f34', '#e8b84a', '#3f5a40'
    # 葉っぱの髪かざり
    q = h.at(52, .205, .030); o = norm(q - HC)
    for a, L in ((.5, .050), (-.35, .058), (-1.2, .044)): u = np.array([np.cos(a) * .6, np.sin(a), .5]); u = norm(u - o * (u @ o)); ribbon(b, [q, q + u * L * .5 + o * .008, q + u * L], [(0, .003), (.4, .0135), (1, .001)], o, '#4fa85a', W_HEAD, 0, 9, th=.003, edge=('#9ade7a', 0))
    for k in (-1, 0, 1): ball(b, q + o * .008 + np.array([k * .007, -.004 - abs(k) * .003, 0]), .0068, 'cloth', W_HEAD, '#ff6a5a')
    # 服：タートルネック、つなぎの短いズボン、フードつきのポンチョ
    torso(b, .97, 1.392, .0045, lambda p: (p.fill(CR), p.dark(band((np.abs(p.a) * 14) % 1, -.1, .16, .06), .15), p.put(band(p.Y, 1.02, 1.10) * band((p.a * 8) % 1, .2, .5, .05) * 0, OL)), 'cloth')
    G = np.array([ring(.048 + r, .044 + r, .050 + r, .018, y, n=40) for y, r in ((1.425, .004), (1.428, .009), (1.420, .012), (1.405, .0125), (1.392, .010), (1.372, .010))]); surf(b, G, 'cloth', lambda p: (p.fill(CR), p.dark(band((p.u * 40) % 1, -.1, .2, .08), .16)), lambda P: w_torso(b, P), 700, True, np.array([0, 1.4, .018]))
    torso(b, .845, 1.120, .0095, lambda p: (p.fill(DG), p.put(band(p.Y, 1.106, 1.112), GD), p.dark(band(np.abs(p.X), -1, .0012) * (p.Z < 0), .4), seams(p), p.put(band(np.abs(p.X), .038, .082) * band(p.Y, 1.03, 1.085) * (p.Z < 0), mix(DG, '#ffffff', .14)), p.put(band(np.abs(p.X), .038, .082) * band(p.Y, 1.076, 1.085) * (p.Z < 0), GD)), 'cloth')
    for s in (-1, 1): button(b, 1.098, s * .55, .0075, GD, .0125)
    belt(b, .965, .017, .0150, BR, GD)
    def pon(p): p.fill(CR); p.put(above(p.t, .80, .006), ACC, 1); z = np.abs(((p.a * 4.2) % 1) - .5) * 2; p.put(band(p.t, .70 + z * .055, .735 + z * .055, .006), ACC, 1); p.put(band(p.t, .60, .625, .006), OL); p.put(band(p.t, .80, .815, .005), GD); fold(p, p.a, p.t, 1.6, .35, 3, .5, .010, .10); fold(p, p.a, p.t, -1.6, .35, 3, .5, .010, .10); p.put(p.inn, mix(CR, OL, .35)); p.put(band(p.t, .92, .95, .005) * (1 - p.inn), CR)
    cape(b, 1.376, 1.085, .06, 2 * np.pi - .06, .013, .088, pon, 100, 14, .55, flare=.75, wavy=(7, .10), arm=.052, hem=lambda a: .035 * np.cos(a * 2) - .02)
    c, n_ = on_torso(1.355, 0, .030); W = W1(b, c)
    for s in (-1, 1): ball(b, c + [s * .022, 0, 0], .0085, 'cloth', W, BR, sc=(1, 1, .7)); trim(b, [c + [s * .022, 0, 0], c + [s * .010, -.010, -.004], c + [0, -.004, -.005]], .0024, W, BR); trim(b, [c + [0, -.004, -.004], c + [s * .008, -.05, -.004], c + [s * .013, -.095, -.006]], .0024, W, BR, sway=.2); ball(b, c + [s * .013, -.103, -.006], .0105, 'cloth', W, ACC, 1, sway=.2)
    # 背中にたらしたフード：葉の耳つき
    t = np.linspace(-1, 1, 37); rows = []
    for v in np.linspace(0, 1, 16): th = v * np.pi * 1.2; a = t * 2.45 + np.pi; w = .052 * np.cos(t * 1.2) + .014; c = np.stack([np.sin(a) * .080, 1.378 - .020 * np.cos(t * 1.4) * v, .020 - np.cos(a) * .070], 1); od = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1); rows.append(c + od * (w * (1 - np.cos(th)) * .62)[:, None] + np.array([0, 1, 0]) * (w * np.sin(th) * .85 - .030 * np.cos(t * 1.4) * v ** 2)[:, None])
    G = np.array(rows); inn = np.zeros(G.shape[:2]); inn[:6] = 1; surf(b, G, 'cloth', lambda p: (p.fill(CR), p.put(p.inn, OL), p.put(band(p.v, .36, .42, .01), ACC, 1)), lambda P: w_torso(b, P), 520, extra=dict(inn=inn), out_=(0, 1, 0))
    for s in (-1, 1): q = np.array([s * .062, 1.405, .150]); ribbon(b, [q, q + [s * .022, .030, .022], q + [s * .046, .050, .062]], [(0, .020), (.45, .027), (1, .001)], (s * .3, .5, 1), CR, bw(spine_03=1.), 0, 10, th=.008, edge=(ACC, 1), sway=.35)
    for s in (-1, 1):
        sleeve(b, s, [(.090, .049, .049), (.16, .047, .047), (.26, .045, .046, -.003), (.36, .047, .050, -.006), (.45, .050, .053, -.010), (.500, .046, .049, -.010), (.520, .032, .033, -.002), (.545, .033, .034)], lambda p: (p.fill(CR), p.dark(band((np.abs(p.q) * 5) % 1, -.1, .16, .06), .13), fold(p, p.q, p.x, 2.0, .35, 4, 1., .004, .016), p.put(above(p.x, .518), OL), p.put(band(p.x, .524, .530), ACC, 1)), open_=False)
        hand(b, s, hand_fn(BR, ACC, D['skin'][0], 1))
        leg(b, s, .30, .92, .0015, lambda p: (p.fill('#5b4a3a'), p.dark(band((np.abs(p.a) * 5) % 1, -.1, .14, .05), .22)))
        leg(b, s, .690, .935, .0110, lambda p: (p.fill(DG), p.put(band(p.Y, .690, .715), mix(DG, '#ffffff', .16)), p.put(band(p.Y, .719, .723), GD), fold(p, p.a, p.Y, -1.2, .82, 3, 1., .004, .02, .02), p.put(band(p.a, 1.0, 1.9, .03) * band(p.Y, .755, .835), mix(DG, '#ffffff', .12)), p.put(band(p.a, 1.0, 1.9, .03) * band(p.Y, .822, .835), GD)), 'cloth', grow=lambda y: .20 * ss(.88, .70, y))
        boot(b, s, .250, lambda p: (p.fill('#9a6a42'), p.put((p.Z < -.088) * below(p.Y, .066), BR), p.put(band(p.Z, -.088, -.083) * below(p.Y, .07), GD), p.put(band(np.abs(p.X - s * .08), -1, .017) * (p.Z < .0) * band(p.Y, .055, .235), '#b98a5c'), p.put(band(p.Y, .150, .166) * (p.Z > -.03), BR)), SOLE('#5a3a28', '#e8b84a'), laces=(.090, .215, CR), cuff=(.258, .015, .0115, CR, 0))
        leg(b, s, .245, .345, .0050, lambda p: (p.fill(CR), p.dark(band((np.abs(p.a) * 5) % 1, -.1, .16, .06), .15), p.put(band(p.Y, .318, .332), ACC, 1)), 'cloth', ny=8)
    # 肩かけかばんと、巻いた地図
    c, n_ = on_torso(.900, -1.75, .040); R = np.stack([np.cross([0, 1, 0], n_), [0, 1, 0], n_]); W = W1(b, c); box(b, c, (.060, .048, .022), R, 'cloth', W, .009, BR); box(b, c + [0, .018, 0] + n_ * .003, (.062, .032, .022), R, 'cloth', W, .009, '#9a6a42'); buckle(b, c + n_ * .026 + [0, -.008, 0], n_, [0, 1, 0], .008, .009, GD, W); rod(b, [c + [0, .056, -.040], c + [0, .056, .050]], .0135, 'cloth', W, 12, CR); torus(b, c + [0, .056, .0], .0137, .0022, (0, 0, 1), 'cloth', W, ACC, 1)

def iwato(b):  # イオリ：社を守る巫女の盾役。黒くまっすぐな長い髪、白い広袖、金の胸当て、すみれ色のはかま
    D = dict(skin=skin('fair'), mouth=[(-.72, .06), (-.36, -.02), (0, .0), (.36, -.02), (.72, .06)], eye=dict(shape='cool', dark='#5a0f2a', main='#d8344f', glow='#ffb08a', line='#241a30', browc='#2a2038', brow=[(-1., 1.52), (-.3, 1.74), (.45, 1.80), (1.25, 1.66)]), hair=dict(root='#2b2742', main='#38335a', tip='#6a4a8a', line='#15122a', tipat=.86))
    face(b, D); eyes(b, D); h = Hair(b, D, 44)
    h.cap([(0, .205), (35, .196), (62, .150), (80, .100), (110, .070), (140, .025), (180, .0)])
    for i, az in enumerate((-31, -21, -11, 0, 11, 21, 31)): h.lock([(az * .55, .2650, .010), (az * .85, .236, .024), (az, .180, .022), (az, .118 + abs(az) * .0001, .015)], w=.0150, th=.24, taper=6., sharp=3.2)   # まっすぐ切った前髪
    for s in (1, -1):
        for a, y, w in ((44, .020, .0165), (57, .014, .0170)): h.lock([(a * .75 * s, .256, .010), (a * .9 * s, .214, .021), (a * s, .140, .020), (a * s, .070, .014), (a * s, y, .009)], w=w, th=.26, taper=6., sharp=3.2)   # ほおの横で切りそろえた髪
        for a, L in ((72, -.40), (88, -.46)): h.lock([(a * s, .250, .010), (a * s, .200, .020), (a * s, .130, .020), (a * s, .050, .018), (a * s, -.05, .020), (a * s, -.20, .030), (a * s, L, .034)], w=.0210, th=.26, taper=3.4, n=15, sharp=2.2)
    for i, a in enumerate(range(104, 260, 13)): h.lock([(a, .252, .010), (a, .212, .022), (a, .130, .022), (a, .040, .024), (a, -.08, .040), (a, -.28, .056), (a + 3 * (-1) ** i, -.50 - .02 * (i % 3), .060)], w=.0285, th=.22, taper=3.4, n=17, sharp=2.2)
    IV, GD, VI, PU, DK = '#fbf8f3', '#e9b949', '#5b3f9a', '#3d2c72', '#2b2742'
    # 髪かざり：白い花と、たれる金の飾り。後ろに大きな青いリボン
    q = h.at(58, .190, .030); o = norm(q - HC); up = norm(np.array([0, 1, 0]) - o * o[1]); r = np.cross(up, o)
    for i in range(5): a = i * 1.2566; u = up * np.cos(a) + r * np.sin(a); ribbon(b, [q + o * .004, q + u * .016 + o * .011, q + u * .031 + o * .006], [(0, .004), (.55, .0135), (1, .006)], o + u * -.3, '#ffffff', W_HEAD, 0, 8, th=.003, end='v')
    ball(b, q + o * .010, .0072, 'cloth', W_HEAD, GD)
    for k in (-1, 0, 1): p0 = q + r * k * .010 - up * .022; trim(b, [p0, p0 - [0, .028 + .008 * (k == 0), 0]], .0013, W_HEAD, GD, sway=.2); box(b, p0 - [0, .038 + .008 * (k == 0), 0], (.0055, .010, .0012), np.eye(3) if abs(o[2]) > .7 else np.array([[0, 0, 1], [0, 1, 0], [1, 0, 0]]), 'cloth', W_HEAD, .001, GD)
    q = h.at(180, .196, .032); bow(b, q, (0, .15, 1), (0, 1, 0), .100, ACC, W_HEAD, 1, tails=2.6, edge=(IV, 0), knot=GD, tilt=.24, sway=.75)
    # 白い小袖と青い重ねえり、金の胸当て
    torso(b, .97, 1.380, .0050, lambda p: (p.fill(IV), p.put(band(np.abs(p.X) * .85 + (1.385 - p.Y) * .0 + (p.Y - 1.385) * .62, -.010, .006) * (p.Z < 0) * above(p.Y, 1.18), ACC, 1), p.put(band(np.abs(p.X) * .85 + (p.Y - 1.385) * .62, .006, .009) * (p.Z < 0) * above(p.Y, 1.18), GD), fold(p, np.abs(p.X), p.Y, .07, 1.12, 3, .05, .004, .02, .4)), 'cloth')
    G = tube(TORSO, 16, 60, off_=.0150, y0=1.075, y1=1.262); a = ang(G); G[..., 1] += np.where(G[..., 1] > 1.2, -.030 * np.exp(-(a / .42) ** 2) + .012 * np.cos(a * 2), 0); G[..., 1] -= np.where(G[..., 1] < 1.11, .026 * np.exp(-(a / .35) ** 2), 0)
    def ar(p): p.fill(IV); e = np.maximum(above(p.v, .90, .015), below(p.v, .10, .015)); p.put(e, GD); p.put(band(p.v, .16, .19, .006), GD); p.put(band(np.abs(p.a), .92, 1.0, .015), GD); d = np.abs(p.X) + np.abs(p.Y - 1.165) * 1.2; p.put(band(d, .026, .031) * (p.Z < 0), GD); p.put(below(d, .021) * (p.Z < 0), ACC, 1); p.put(below(d, .009) * (p.Z < 0), '#dff8ff'); p.put(band((np.abs(p.a) * 3) % 1, -.1, .06, .02) * (np.abs(p.a) > 1.05) * band(p.v, .20, .88, .01), mix(IV, '#8a86a8', .5))
    surf(b, G, 'cloth', ar, lambda P: w_torso(b, P), 700, True, np.array([0, 1.17, .008]), extra=dict(a=a))
    for i in (0, 15): trim(b, G[i], .0036, lambda P: w_torso(b, P), GD)
    # はかま：深いひだ、前は短め、後ろは長め
    HK = [(.56, .262, .240, .262, .012), (.70, .222, .188, .212, .012), (.84, .186, .130, .150, .010), (.94, .152, .102, .112, .008), (1.02, .131, .093, .092, .005)]
    skirt(b, 1.020, .610, HK, lambda p: (p.fill(VI), p.put(band(p.Y, .632, .650) * (1 - p.inn), GD), p.put(band(p.Y, .660, .664) * (1 - p.inn), GD), p.put((np.abs(p.a) < .20) * (1 - p.inn), PU), p.put(band(np.abs(p.a), .18, .20, .004) * (1 - p.inn), GD), p.put(p.inn, '#2c1f56')), (16, .062), 144, 15, 460, .75, hem=lambda a: .075 * np.cos(a) - .010)
    torso(b, .985, 1.070, .0170, lambda p: (p.fill(PU), p.put(band(p.Y, 1.000, 1.006), GD), p.put(band(p.Y, 1.048, 1.054), GD), p.put(band((p.a * 4) % 1, .25, .75, .03) * band(p.Y, 1.016, 1.038), mix(PU, '#ffffff', .18))), 'cloth')
    c, n_ = on_torso(1.026, 0, .026); bow(b, c, n_, (0, 1, 0), .046, ACC, W1(b, c), 1, tails=3.4, edge=(GD, 0), knot=GD, tilt=.10, sway=.5)
    for s in (-1, 1):
        # 広い袖：手首へ向けて下へ広がる
        sleeve(b, s, [(.090, .050, .050), (.15, .052, .054, -.002), (.25, .062, .062, -.012), (.35, .078, .072, -.030), (.45, .098, .080, -.052), (.505, .110, .084, -.066)], lambda p: (p.fill(IV), p.put(above(p.x, .468), ACC, 1), p.put(band(p.x, .456, .461), GD), p.put(band((p.x * 60) % 1, .3, .6, .08) * 0, GD), fold(p, p.q, p.x, 2.4, .30, 4, 1., .004, .024, .02, .5), fold(p, p.q, p.x, -2.4, .30, 4, 1., .004, .024, -.02, .5), p.put(p.inn, '#d9d4ea'), p.put(band(np.abs(np.abs(p.q) - 2.95), -1, .06, .02) * band(p.x, .12, .455), mix(IV, '#aaa4c8', .4))), sway=lambda P: np.clip((1.30 - P[:, 1]) / .16, 0, 1) * .45, thick=.005)
        for k in range(4): x = s * (.478 + .006 * k * 0); y = AY - .066 - .108; trim(b, [[x, y + .004, AZ], [x, y - .016 - .012 * k, AZ + (k - 1.5) * .006], [x, y - .050, AZ + (k - 1.5) * .010]], .0022, w_arm(b, np.array([[x, 0, 0]]), '_l' if s < 0 else '_r')[0], GD if k % 2 else ACC, 0 if k % 2 else 1, sway=.8)   # 袖のふさ
        sleeve(b, s, [(.40, .0345, .035), (.48, .0315, .033), (.548, .0300, .032)], lambda p: (p.fill(DK), p.put(band(p.x, .500, .506), GD), p.put(band(p.x, .530, .538), ACC, 1)), open_=False, nx=10)
        hand(b, s, hand_fn(DK, GD, D['skin'][0], cuff_team=0))
        # 肩の大袖（板を3枚重ねた肩当て）
        W = bw(**{'upperarm' + ('_l' if s < 0 else '_r'): .75, 'clavicle' + ('_l' if s < 0 else '_r'): .25})
        for k in range(3): q_ = np.linspace(-1.35, 1.35, 19); x0, x1 = .092 + k * .036, .142 + k * .038; r0, r1 = .074 + k * .008, .081 + k * .0105; G = np.array([np.stack([np.full(19, s * x), AY - .004 - k * .007 + np.cos(q_) * r - (.006 if j in (0, 3) else 0), AZ + np.sin(q_) * r], 1) for j, (x, r) in enumerate(((x0, r0), (x0 + .002, r0 + .004), (x1, r1 + .003), (x1 + .002, r1)))]); surf(b, G, 'cloth', lambda p, k=k: (p.fill(IV if k != 1 else ACC, 0 if k != 1 else 1), p.put(np.maximum(above(p.v, .80, .02), np.maximum(below(p.u, .05, .01), above(p.u, .95, .01))), GD)), W, 600, ctr=np.array([s * .15, AY - .08, AZ]))
        leg(b, s, .30, .92, .0015, lambda p: (p.fill('#2c2848')))
        boot(b, s, .330, lambda p: (p.fill(DK), p.put(band(np.abs(p.X - s * .08), -1, .019) * (p.Z < .01) * band(p.Y, .055, .315), PU), p.put((p.Z < -.088) * below(p.Y, .064), IV), p.put(band(p.Z, -.088, -.082) * below(p.Y, .07), GD), p.put(above(p.Y, .306), IV), p.put(np.maximum(band(p.Y, .300, .306), above(p.Y, .324)), GD)), SOLE('#1f1b34', '#e9b949'), laces=(.095, .275, ACC and '#9ad8ee'), cuff=(.332, .009, .0065, GD, 0))

def iwato2(b):  # イオリ（別の姿）：菓子職人の盾役。桃色のふわふわの髪に二つのおだんご、段々フリルのエプロン
    D = dict(skin=skin('fair'), mouth=[(-.80, .26), (-.42, -.08), (0, -.04), (.42, -.08), (.80, .26)], eye=dict(shape='soft', dark='#1a3f8a', main='#3f9af0', glow='#a8fff0', line='#5a2a44', browc='#d07a98', brow=[(-.92, 1.84), (-.3, 1.98), (.4, 1.94), (1.1, 1.62)]), hair=dict(root='#f08ab0', main='#ffafca', tip='#ffe6d0', line='#cc6690', tipat=.70))
    face(b, D); eyes(b, D); h = Hair(b, D, 55)
    h.cap([(0, .205), (35, .196), (62, .150), (80, .100), (110, .070), (140, .025), (180, .0)])
    for az0, az, y, w in ((14, 33, .104, .0180), (7, 14, .094, .0180), (0, -3, .100, .0170), (-6, -18, .095, .0180), (-14, -36, .102, .0180)): h.lock([(az0, .2650, .010), (az * .85, .236, .026), (az, .184, .027), (az * 1.02, .138, .022), (az * .9, y, .013)], w=w, th=.38, taper=2.1)
    for s in (1, -1):
        for a, y, w, r in ((50, -.050, .0195, .022), (68, -.085, .0220, .028), (88, -.070, .0230, .030)):  # 内巻きに波打つ横髪
            h.lock([(a * .75 * s, .256, .010), (a * .9 * s, .214, .024), (a * s, .150, .030), (a * s, .080, r + .012), (a * s, .020, r - .004), (a * s, -.030, r + .010), ((a - 12) * s, y, r * .4)], w=w, th=.42, taper=1.9, n=15)
    for i, a in enumerate(range(104, 260, 17)): h.lock([(a, .252, .010), (a, .212, .024), (a, .145, .032), (a, .075, .026), (a, .010, .036), (a, -.050, .028), (a + 10 * (-1) ** i, -.100 - (i % 3) * .010, .020)], w=.0245, th=.38, taper=2., n=15)
    IV, GD, CH, CR, MT = '#fffaf4', '#f0c04f', '#7a4634', '#fff0d8', '#ff8fb0'
    for s in (1, -1):  # おだんごと、しま模様のリボン
        q = h.at(62 * s, .238, .030); o = norm(q - HC + [0, .03, 0]); 
        for k, (r0, sc_) in enumerate(((.040, 1.),)): 
            u = norm(np.cross(o, [0, 0, 1])); v = np.cross(o, u); n_ = 7
            for i in range(n_): a0 = i / n_ * 6.283; P = [q + o * (.004 + .046 * np.sin(t * np.pi / 2)) + (u * np.cos(a0 + t * 1.5) + v * np.sin(a0 + t * 1.5)) * r0 * np.cos(t * np.pi / 2) ** .7 for t in np.linspace(0, .98, 9)]; h.lock(P, w=.0185, th=.55, xyz=True, kn=.2, sway=0, taper=5., root=.95, sharp=3., n=10, vr=(.05, .6))
        ball(b, q + o * .018, .031, 'hair', W_HEAD); torus(b, q + o * .002, .036, .0065, o, 'cloth', W_HEAD, IV); bow(b, q - o * .002 + np.array([s * .020, -.010, -.026]), (s * .55, -.1, -.8), (0, 1, 0), .046, ACC, W_HEAD, 1, tails=1.7, edge=(IV, 0), knot=GD, sway=.4)
    b.g['U'][-1] = b.g['U'][-1]
    q = h.at(-40, .206, .030); o = norm(q - HC); torus(b, q, .0150, .0068, o, 'cloth', W_HEAD, '#f0b46a'); torus(b, q + o * .0035, .0150, .0060, o, 'cloth', W_HEAD, '#8a4a34' if 0 else MT)   # ドーナツの髪かざり
    # 二列ボタンの白い上着、チョコ色の胴、段々フリルのスカート
    torso(b, .97, 1.385, .0060, lambda p: (p.fill(IV), p.put(above(p.Y, 1.302 - np.abs(p.X) * .15) * 0., ACC, 1), p.dark(band(p.X * 1., .050, .0512) * (p.Z < 0), .4), seams(p), fold(p, np.abs(p.X), p.Y, .09, 1.24, 2, .04, .003, .02, .4)), 'cloth')
    for y in (1.170, 1.215, 1.260, 1.305): [button(b, y, s * (.34 if y > 1.2 else .30), .0072, GD, .0075) for s in (-1, 1)]
    torso(b, .985, 1.150, .0120, lambda p: (p.fill(CH), p.put(np.maximum(band(p.Y, 1.140, 1.146), band(p.Y, .992, .998)), GD), p.put(band((np.abs(p.a) * 2.4) % 1, -.1, .10, .02) * band(p.Y, 1.0, 1.138), mix(CH, '#ffffff', .18))), 'cloth')
    # 首の青いスカーフと、肩の短いケープ
    def cp(p): z = np.abs(((p.a * 3.5) % 1) - .5) * 2; p.fill(ACC, 1); p.put(above(p.t, .78 + z * .08, .01), IV); p.put(band(p.t, .74 + z * .08, .765 + z * .08, .006), GD); p.put(p.inn, CR)
    cape(b, 1.374, 1.205, .30, 2 * np.pi - .30, .012, .058, cp, 88, 10, .30, flare=.7, wavy=(14, .16), arm=.046)
    P = np.array([[np.sin(q) * .066, 1.376 + .010 * np.cos(q), .016 - np.cos(q) * .060] for q in np.linspace(0, 2 * np.pi, 37)]); rod(b, P, .0135, 'cloth', lambda P: w_torso(b, np.minimum(P, [9, 1.34, 9])), 10, IV, cap=False); c, n_ = on_torso(1.350, 0, .028); bow(b, c, n_, (0, 1, 0), .066, MT, W1(b, c), tails=1.6, edge=(IV, 0), knot=GD, sway=.35)
    SK = [(.66, .290, .262, .285, .010), (.74, .258, .226, .250, .010), (.82, .214, .172, .194, .010), (.92, .164, .112, .128, .009), (.99, .126, .088, .090, .006)]
    sub = lambda T, k: [(t[0], t[1] + k, t[2] + k, t[3] + k, t[4]) for t in T]
    frill(b, .775, .655, sub(SK, -.046), IV, waves=28, dep=.060, edge=(ACC, 1)); frill(b, .850, .722, sub(SK, -.023), MT, waves=26, dep=.050, edge=(IV, 0))
    skirt(b, .995, .795, sub(SK, .008), lambda p: (p.fill(CH), p.put(band(p.Y, .808, .820) * (1 - p.inn), GD), p.put(p.inn, '#4a2a22')), (20, .040), 144, 9, 480, .5)
    # 前掛け
    a = np.linspace(-.72, .72, 25); rows = []
    for t in np.linspace(0, 1, 11): y = .985 - t * .245; T_ = sub(SK, .020); f = [PchipInterpolator([q[0] for q in T_], [q[k] for q in T_]) for k in (1, 2)]; aw = a * (.62 + .38 * t); rows.append(np.stack([np.sin(aw) * f[0](y), np.full(25, y) + .035 * t * (1 - np.cos(aw * 1.9)), .010 - np.cos(aw) * f[1](y) - .004 * np.cos(aw * 14) * t], 1))
    G = np.array(rows); surf(b, G, 'cloth', lambda p: (p.fill(IV), p.put(np.maximum(above(p.v, .90, .01), np.maximum(below(p.u, .05, .008), above(p.u, .95, .008))), ACC, 1), p.put(band(p.v, .84, .87, .006), GD), p.put(band(np.abs(p.u - .5), .16, .34, .01) * band(p.v, .34, .60, .01), CR), p.put(band(np.abs(p.u - .5), .16, .34, .01) * band(p.v, .34, .38, .01), GD)), lambda P: w_skirt(b, P, .99, .72), 560, out_=(0, 0, -1), sway=lambda P: np.clip((.95 - P[:, 1]) / .25, 0, 1) * .4)
    belt(b, .985, .015, .0180, IV, GD, holes=False); c, n_ = on_torso(.995, np.pi, .030); bow(b, c, n_, (0, 1, 0), .125, IV, W1(b, c), tails=1.9, edge=(ACC, 1), knot=GD, tilt=.16, sway=.6)
    for s in (-1, 1):
        sleeve(b, s, [(.090, .056, .055), (.13, .064, .064, -.002), (.18, .068, .069, -.006), (.225, .054, .056, -.004), (.240, .040, .041), (.30, .043, .045, -.003), (.40, .046, .050, -.008), (.48, .048, .051, -.010), (.515, .044, .046, -.008)], lambda p: (p.fill(IV), p.put(band(p.x, .228, .246), ACC, 1), p.put(band(p.x, .222, .227), GD), p.dark(ss(.18, .22, p.x) * below(p.x, .225) * band((p.q * 5) % 1, .3, .7, .15), .35), p.put(above(p.x, .485), ACC, 1), p.put(band(p.x, .478, .484), GD), fold(p, p.q, p.x, 2., .35, 4, 1., .004, .016), p.put(p.inn, CR)))
        hand(b, s, lambda p: (p.fill(MT), p.put((p.fi < .5) * below(p.x, -.002), IV), p.put((p.fi < .5) * band(p.x, -.004, .001), GD), p.put((p.fi < .5) * band(np.hypot(p.x - .045, p.q * .03), -1, .014) * (np.abs(p.q) < 1.2), IV)), off_=.0035)
        leg(b, s, .30, .92, .0015, lambda p: (p.fill(CR), p.put(band((p.Y * 14) % 1, .0, .5, .02), MT)))
        boot(b, s, .290, lambda p: (p.fill(CH), p.put((p.Z < -.088) * below(p.Y, .066), MT), p.put(band(p.Z, -.088, -.082) * below(p.Y, .07), IV), p.put(band(np.abs(p.X - s * .08), -1, .017) * (p.Z < .0) * band(p.Y, .055, .275), CR), p.put(band(p.Y, .262, .268), GD)), SOLE(CR, MT), laces=(.095, .245, ACC and '#6fd6ec'), cuff=(.298, .016, .0120, IV, 0))
CHARS = dict(hayate=hayate, hayate2=hayate2, mihari=mihari, mihari2=mihari2, iwato=iwato, iwato2=iwato2)

if __name__ == '__main__':
    for cls in sys.argv[1:] or CHARS: b = Body(cls); CHARS[cls](b); export(b, cls)
    (ROOT / 'assets/model/body.bin').write_bytes(b''.join(parts)); (ROOT / 'assets/model/body.json').write_text(json.dumps(out, separators=(',', ':'))); print('bytes', off)
