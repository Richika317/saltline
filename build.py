"""src/ をつなげて配布用のHTMLを作る。
index.html     three.js をCDNから読む軽い版
saltline.html  three.js を含む単体ファイル版
build/         テスト用（window.SALT から中身を触れる）
"""
from pathlib import Path

root = Path(__file__).resolve().parent
read = lambda p: (root / p).read_text(encoding='utf-8')
CDN = '<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>'

page = read('src/shell.html') + ''.join(read(f'src/{n}.js') for n in ('1-world', '2-game', '3-ui')) + '</script></body></html>\n'
assert page.count(CDN) == 1
single = page.replace(CDN, '<script>' + read('node_modules/three/build/three.min.js') + '</script>')
release = lambda t: '\n'.join(l for l in t.split('\n') if not l.startswith('window.SALT='))

(root / 'build').mkdir(exist_ok=True)
for name, text in {'index.html': release(page), 'saltline.html': release(single), 'build/index.html': page, 'build/standalone_test.html': single}.items():
    (root / name).write_text(text, encoding='utf-8')
print('ok')
