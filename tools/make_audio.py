"""assets/audio/ の効果音を、ElevenLabsで生成した原音（mp3）から作り直す（ふだんのビルドでは不要）。
使い方： python3 tools/make_audio.py 原音フォルダ
原音フォルダの中身： 名前_番号.mp3（例 ar_0.mp3、salt_3.mp3、kill_0.mp3）。生成に使った文は assets/audio/CREDITS.md にある。
やること：モノラルにして、頭の無音を詰め、終わりの無音を切って短くフェードし、音量をそろえて Opus（.ogg）にする。
BGM（bgm_*.ogg）と、ここに原音がない名前のファイルには触らない。
必要なもの：ffmpeg、numpy
"""
import subprocess, sys
from pathlib import Path
import numpy as np
SRC = Path(sys.argv[1]).resolve()
OUT = Path(__file__).resolve().parent.parent / 'assets/audio'
SR = 48000
MANY = {'ar', 'smg', 'sg', 'dmr', 'sr', 'br', 'lmg', 'db', 'rv', 'rg', 'case', 'crack', 'hurt', 'boom', 'salt', 'hard'}  # 番号つきで複数持つ音
SOFT = {'heal', 'cell', 'slide', 'charge', 'whiz'}  # 小さな立ち上がりも音の一部なので、頭を詰めすぎない
CUT = {'db0': .15, 'rv0': .09, 'rv1': .03}  # 頭に弱い前置きがある音：山の手前まで切る（秒）
RATE = {'ar': '72k', 'smg': '72k', 'sg': '72k', 'dmr': '72k', 'sr': '72k', 'br': '72k', 'lmg': '72k', 'db': '72k', 'rv': '72k', 'rg': '72k', 'boom': '64k', 'low': '48k'}

def load(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(np.float64)

def save(name, x, rate='56k', peak=.89):
    x = x / np.abs(x).max() * peak
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libopus', '-b:a', rate, '-map_metadata', '-1', '-fflags', '+bitexact', str(OUT / f'{name}.ogg')], input=x.astype(np.float32).tobytes(), check=True)

def trim(x, soft=False):
    a = np.abs(x); pk = a.max(); on = int(np.argmax(a > pk * (.006 if soft else .04))); s = max(0, on - int(.004 * SR))
    w = 480; e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)); loud = np.nonzero(e > e.max() * .012)[0]
    end = min(len(x), (loud[-1] + 2) * w) if len(loud) else len(x); y = x[s:end].copy()
    n = min(len(y), int(.03 * SR)); y[-n:] *= np.linspace(1, 0, n) ** 2; m = min(len(y), 96); y[:m] *= np.linspace(0, 1, m)
    return y, on / SR

for p in sorted(SRC.glob('*.mp3')):
    name, i = p.stem.rsplit('_', 1); out = name + i if name in MANY else name
    if name not in MANY and i != '0': continue
    x = load(p); x = x[int(CUT.get(out, 0) * SR):]; x, on = trim(x, name in SOFT); save(out, x, RATE.get(name, '56k'))
    print(f'{out:8s} {len(x) / SR:5.2f}秒  頭の無音 {on * 1000:4.0f}ms  実効値 {20 * np.log10(np.sqrt((x ** 2).mean()) / np.abs(x).max() + 1e-9):6.1f}dB')
