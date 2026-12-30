"""src/ をつなげて配布用のHTMLを作る。
index.html     three.js をCDNから読む軽い版
saltline.html  three.js を含む単体ファイル版
build/         テスト用（window.SALT から中身を触れる）
"""
from base64 import b64encode
from pathlib import Path

root = Path(__file__).resolve().parent
read = lambda p: (root / p).read_text(encoding='utf-8')
CDN = '<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>'

page = read('src/shell.html') + ''.join(read(f'src/{n}.js') for n in ('1-world', '1b-body', '2-game', '2b-post', '2c-hands', '3-ui')) + '</script></body></html>\n'
assert page.count(CDN) == 1
# 音は base64 にしてHTMLの中へ入れる（Claude内の版は外部の音を読めないため）
sounds = ','.join(f'{p.stem}:"{b64encode(p.read_bytes()).decode()}"' for p in sorted((root / 'assets/audio').glob('*.ogg')))
assert sounds
# 人のモデルも同じ理由でHTMLの中へ入れる
model = '{meta:' + read('assets/model/body.json') + ',bin:"' + b64encode((root / 'assets/model/body.bin').read_bytes()).decode() + '"}'
# 質感の絵と小道具のモデルも同じ
b64 = lambda p: b64encode(p.read_bytes()).decode()
tex = ','.join(f'"{p.stem}":"{b64(p)}"' for d in ('tex', 'props') for p in sorted((root / 'assets' / d).glob('*.webp')))
props = '{meta:' + read('assets/props/props.json') + ',bin:"' + b64(root / 'assets/props/props.bin') + '"}'
page = page.replace(CDN, f'<script>window.SALT_AUDIO={{{sounds}}};window.SALT_MODEL={model};window.SALT_TEX={{{tex}}};window.SALT_PROPS={props}</script>\n' + CDN)
single = page.replace(CDN, '<script>' + read('node_modules/three/build/three.min.js') + '</script>')
release = lambda t: '\n'.join(l for l in t.split('\n') if not l.startswith('window.SALT='))

(root / 'build').mkdir(exist_ok=True)
for name, text in {'index.html': release(page), 'saltline.html': release(single), 'build/index.html': page, 'build/standalone_test.html': single}.items():
    (root / name).write_text(text, encoding='utf-8')
print('ok')
