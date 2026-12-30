"""assets/tex/ と assets/props/*.webp を、Poly Haven（CC0）の原データから作る（ふだんのビルドでは不要）。
使い方： python3 tools/make_tex.py 素材フォルダ
素材フォルダの中身：GitHub の zuujis-cc0/polyhaven-* を、そのままの名前で clone したもの（出典は assets/tex/CREDITS.md）。
やること：
  世界の質感  名前_d（色）、名前_n（面の向き）、名前_r（陰、粗さ、金属らしさ）の3枚。tint つきは、元の塗装の色を抜いて、ゲーム側で塗れるようにする
  小道具      同じ3枚を小さくする
  空          HDRの空を、明るさをそろえて1枚の絵にする（太陽はゲーム側で足す）
必要なもの：Pillow、numpy
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path(sys.argv[1]).resolve()
ROOT = Path(__file__).resolve().parent.parent
# 名前: (リポジトリ, 素材, 大きさ, 塗装の色を抜くか)
WORLD = {
    'ground': ('textures-asphalt-and-bitumen', 'asphalt_02', 2048, (.7, .6)),
    'conc': ('textures-concrete', 'concrete_wall_007', 2048, (.25, .5)),
    'plaster': ('textures-concrete', 'concrete_wall_003', 2048, (.6, .75)),
    'corr': ('textures-metal', 'container_side', 1024, 1),
    'metal': ('textures-metal', 'green_metal_rust', 1024, 1),
    'grate': ('textures-metal', 'metal_plate', 1024, 0),
}
PROPS = {
    'concrete_road_barrier': ('models-industrial-and-infrastructure', 1024), 'concrete_road_barrier_02': ('models-industrial-and-infrastructure', 1024),
    'utility_box_01': ('models-industrial-and-infrastructure', 512), 'exterior_aircon_unit': ('models-industrial-and-infrastructure', 512),
    'portable_generator': ('models-industrial-and-infrastructure', 512), 'wooden_military_crate': ('models-containers-and-storage', 1024, (.2, .0, .22)),
    'old_military_crate': ('models-containers-and-storage', 1024, (.2, .0, .2)), 'barrel_03': ('models-containers-and-storage', 512), 'Barrel_01': ('models-containers-and-storage', 512),
    'cement_bag': ('models-containers-and-storage', 512, (.25, .0)), 'metal_jerrycan_green': ('models-containers-and-storage', 256),
    'rollershutter_door': ('models-architecture', 512), 'rollershutter_window_01': ('models-architecture', 512),
    'bolt_action_rifle_7_62': ('models-weapons', 1024),
}

def img(p, n):
    return Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS)

def save(im, p, q):
    im.save(p, quality=q, method=6); return p.stat().st_size

def untint(im):
    """いちばん多い塗装の色を抜いて灰色にし、さびや汚れの色だけを残す"""
    a = (np.asarray(im, np.float32) / 255) ** 2.2; L = a @ [.2126, .7152, .0722]; c = a / np.maximum(L, 1e-3)[..., None] - 1
    m = np.median(c.reshape(-1, 3), 0); r = c - m; k = np.clip(np.abs(r).sum(2) / np.abs(m).sum() * 1.3 - .35, 0, 1)[..., None]
    out = L[..., None] * (1 + c * k); out *= .62 / np.median(L); return Image.fromarray((np.clip(out, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))

def calm(im, sat, con, mean=0):
    """色みを薄め、大きなむらを弱めて、くり返しを目立たなくする。mean を入れると平均の明るさもそろえる"""
    a = (np.asarray(im, np.float32) / 255) ** 2.2; L = (a @ [.2126, .7152, .0722])[..., None]; n = a.shape[0]
    low = np.asarray(Image.fromarray(np.uint8(np.clip(L[..., 0], 0, 1) ** (1 / 2.2) * 255)).resize((8, 8), Image.BOX).resize((n, n), Image.BICUBIC), np.float32)[..., None] / 255; low = np.maximum(low ** 2.2, .01)
    a = (L + (a - L) * sat) * (L.mean() / low) ** con; a = a * mean / L.mean() if mean else a; return Image.fromarray(np.uint8(np.clip(a, 0, 1) ** (1 / 2.2) * 255))

def three(d, name, res, out, stem, tint=0, qd=82):
    big = res > 1024; qd = 72 if big else qd
    f = lambda k: next(iter(sorted((p for p in d.glob('*.jpg') if name.lower() in p.name.lower() and f'_{k}_' in p.name and ('accesories' in p.name) == ('accesories' in name)), key=lambda p: len(p.name))))
    a = img(f('diff'), res); a = untint(a) if tint == 1 else calm(a, *tint) if tint else a
    s = save(a, out / f'{stem}_d.webp', qd) + save(img(f('nor_gl'), res), out / f'{stem}_n.webp', 70 if big else 84) + save(img(f('arm'), res // 2 if res > 256 else res), out / f'{stem}_r.webp', 78)
    print(f'{stem:28s} {res} {s // 1024:5d} KB')

total = 0
for k, (repo, name, res, tint) in WORLD.items():
    three(SRC / f'polyhaven-{repo}' / name / f'{res // 1024}k', name, res, ROOT / 'assets/tex', k, tint)
for name, (repo, res, *t) in PROPS.items():
    base = SRC / f'polyhaven-{repo}' / name; d = (base / '2k' if (base / '2k').exists() else base / '1k') / 'textures'
    if name == 'bolt_action_rifle_7_62':
        three(d, name + '_accesories', 512, ROOT / 'assets/props', name + '_b')
    three(d, name + '_01' if name == 'exterior_aircon_unit' else name, res, ROOT / 'assets/props', name, t[0] if t else 0)

# 空：Radiance HDR を読み、明るさをそろえ、太陽の近くは白く飛ばしておく
def hdr(p):
    f = open(p, 'rb')
    while f.readline().strip(): pass
    h, w = (int(x) for x in f.readline().split()[1::2]); d = np.frombuffer(f.read(), np.uint8); o = np.zeros((h, w, 4), np.uint8); i = 0
    for y in range(h):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[i]); i += 1
                if n > 128: o[y, x:x + n - 128, c] = d[i]; i += 1; x += n - 128
                else: o[y, x:x + n, c] = d[i:i + n]; i += n; x += n
    return o[..., :3].astype(np.float32) * np.exp2(o[..., 3:].astype(np.float32) - 136)
a = hdr(SRC / 'polyhaven-hdris-pure-skies/evening_road_01_puresky/evening_road_01_puresky_2k.hdr')
h = a.shape[0]; a = a[:h // 2 + 16] / 3.2; a = a * (1 + a * .16) / (1 + a)  # 明るい所をなだらかに丸める
im = Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + np.random.rand(*a.shape) - .5).clip(0, 255).astype(np.uint8)); print('sky', im.size, save(im, ROOT / 'assets/tex/sky.webp', 90) // 1024, 'KB')
