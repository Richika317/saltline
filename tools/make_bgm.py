"""BGMを原曲から作り直す（ふだんのビルドでは不要）。原曲と切り出した範囲は assets/audio/CREDITS.md にある。
使い方： python3 tools/make_bgm.py 原曲 名前(battle か menu) [使う範囲の始まり秒 終わり秒 [重ねる秒数]]
重ねる秒数を0にすると、切り出すだけ（原曲がそのまま繰り返せる作りのとき）。
やること：使う範囲を切り出し、終わりの数秒を頭へ重ねてつなぎ目をなくし（ゲームは曲を繰り返し再生する）、音量をそろえて Opus（.ogg）にする。
必要なもの：ffmpeg、numpy
"""
import subprocess, sys
from pathlib import Path
import numpy as np
SR = 48000; X = float(sys.argv[5]) if len(sys.argv) > 5 else 2.5  # つなぎ目で重ねる秒数
src, name = sys.argv[1], sys.argv[2]
r = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
x = np.frombuffer(r.stdout, np.float32).astype(np.float64).reshape(-1, 2)
if len(sys.argv) > 4: x = x[int(float(sys.argv[3]) * SR):int(float(sys.argv[4]) * SR) or None]
f = int(X * SR); t = np.linspace(0, np.pi / 2, f)[:, None]
y = x[f:].copy()
if f: y[-f:] = y[-f:] * np.cos(t) + x[:f] * np.sin(t)  # 終わりが消えながら、頭が入ってくる。続きは x[f] から
y *= 10 ** (-19 / 20) / np.sqrt((y ** 2).mean()); y = np.clip(y, -.97, .97)
out = Path(__file__).resolve().parent.parent / 'assets/audio' / f'bgm_{name}.ogg'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libopus', '-b:a', '72k', '-map_metadata', '-1', '-fflags', '+bitexact', str(out)], input=y.astype(np.float32).tobytes(), check=True)
print(name, f'{len(y) / SR:.1f}秒', f'{out.stat().st_size / 1024:.0f}KB', f'切れた割合 {(np.abs(y) >= .97).mean() * 100:.3f}%')
