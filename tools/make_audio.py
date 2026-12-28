"""assets/audio/ の音を、CC0の原音から作り直す（ふだんのビルドでは不要）。
使い方： python3 tools/make_audio.py 原音フォルダ
原音フォルダの中身（入手先は assets/audio/CREDITS.md）
  gse/     npm の game-sound-effects の public/sounds
  fm/      npm の @fastmotion/sfx の sounds
  guns/    FreeFirearmsSFXLibrary の "Prepared SFX"
  bgm/     battle.ogg（Cyber Runner）と menu.mp3（April's Finale v2）
必要なもの：ffmpeg、numpy
"""
import subprocess, sys
from pathlib import Path
import numpy as np
SRC = Path(sys.argv[1]).resolve()
OUT = Path(__file__).resolve().parent.parent / 'assets/audio'
SR = 48000

def load(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(np.float64)

def save(name, x, rate='56k', peak=.89):
    x = x / np.abs(x).max() * peak
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libopus', '-b:a', rate, '-map_metadata', '-1', '-fflags', '+bitexact', str(OUT / f'{name}.ogg')], input=x.astype(np.float32).tobytes(), check=True)

def fade(x, out):
    n = min(len(x), int(out * SR)); x = x.copy(); x[-n:] *= np.linspace(1, 0, n) ** 2
    return x

# --- 銃声：近い録音の鋭さに、少し離れた録音の胴鳴りを足し、響きを持ち上げる
def shots(p, dur):
    x = load(p); w = 480; e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)); out = []; i = 0
    while i < len(e):
        if e[i] > e.max() * .4:
            s = i * w; k = s + int(np.argmax(np.abs(x[max(0, s - w):s + 4 * w]))) - w
            a = max(0, k - 90)
            if a + int(dur * SR) <= len(x): out.append(x[a:a + int(dur * SR)])
            i += int(.8 * SR / w)
        else: i += 1
    return out

GUNS = {  # 武器: (近い録音, 離れた録音, 長さ, 離れた録音の割合, 押し上げ)
    'ar': ('AK-47/C_28P', 'AK-47/C_31P', .55, .8, 5), 'smg': ('PPSh/P_30P', 'PPSh/P_16P', .42, .6, 4),
    'sg': ('Nova/O_21P', 'Nova/O_17P', .85, 1, 7), 'dmr': ('SKS/U_14P', 'SKS/U_19P', .7, .8, 5),
    'sr': ('Tikka/W_29P', 'Tikka/W_24P', 1.3, 1, 8)}
for g, (near, mid, dur, k, drive) in GUNS.items():
    a, b = shots(SRC / f'guns/{near}.wav', dur), shots(SRC / f'guns/{mid}.wav', dur)
    for i in range(2):
        n, m = a[i % len(a)], b[i % len(b)]
        x = np.tanh((n / np.abs(n).max() + k * m / np.abs(m).max()) * drive)
        save(f'{g}{i}', fade(x, dur * .6), '72k')

# --- そのほか： 名前: (原音, 長さの上限)
FX = {'hit': ('impact-sounds/impactGeneric_light_000', .2), 'head': ('impact-sounds/impactMetal_light_001', .3),
      'crack0': ('impact-sounds/impactGlass_heavy_001', .5), 'crack1': ('impact-sounds/impactGlass_heavy_004', .5),
      'kill': ('interface-sounds/confirmation_004', .6), 'hurt0': ('impact-sounds/impactPunch_heavy_000', .4), 'hurt1': ('impact-sounds/impactPunch_heavy_003', .4),
      'reload': ('opengameart/reload-1', .5), 'loaded': ('opengameart/reload-4', .5), 'swap': ('rpg-audio/metalLatch', .3),
      'holster': ('rpg-audio/clothBelt2', .6), 'slide': ('rpg-audio/cloth3', .5), 'jump': ('rpg-audio/cloth2', .3), 'land': ('impact-sounds/impactSoft_heavy_000', .4),
      'boom0': ('sci-fi-sounds/explosionCrunch_000', 1.2), 'boom1': ('sci-fi-sounds/explosionCrunch_001', 1.4), 'low': ('sci-fi-sounds/lowFrequency_explosion_000', 1.6),
      'hook': ('rpg-audio/drawKnife1', .4), 'dome': ('sci-fi-sounds/forceField_000', 1), 'pulse': ('sci-fi-sounds/forceField_002', 1),
      'heal': ('digital-audio/powerUp2', .4), 'ult': ('digital-audio/powerUp1', 1.1), 'win': ('music-jingles/jingles_STEEL02', 1.4), 'lose': ('music-jingles/jingles_STEEL14', 1.4)}
for i in range(5):
    FX[f'salt{i}'] = (f'impact-sounds/footstep_snow_00{i}', .3)      # 塩の地面
    FX[f'hard{i}'] = (f'impact-sounds/footstep_concrete_00{i}', .15)  # 床や箱の上
for n, (p, t) in FX.items(): x = load(SRC / f'gse/{p}.mp3')[:int(t * SR)]; save(n, fade(x, .03))
for n, p in {'swing': 'swipes/swipe-fast-firm', 'launch': 'whooshes/whoosh-fast-hard'}.items(): x = load(SRC / f'fm/{p}.flac')[:int(.8 * SR)]; save(n, fade(x, .05))

# --- BGM：音量をそろえて軽くする。どちらも継ぎ目なしで繰り返せる曲なので切らない
for n, f in {'bgm_battle': 'battle.ogg', 'bgm_menu': 'menu.mp3'}.items():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(SRC / 'bgm' / f), '-af', 'volume=' + ('-5dB' if n == 'bgm_battle' else '-3dB'), '-ar', '48000', '-c:a', 'libopus', '-b:a', '72k' if n == 'bgm_battle' else '56k', '-map_metadata', '-1', '-fflags', '+bitexact', str(OUT / f'{n}.ogg')], check=True)
print('ok', sum(p.stat().st_size for p in OUT.glob('*.ogg')) // 1024, 'KB')
