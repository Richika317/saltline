# ソルトライン

アニメ調の、チームデスマッチFPSです。相手と味方はAIで、5つのマップと、3つの役割（見た目は2つずつ）から選べます。キーボードとマウスで遊びます。

## 遊び方

`saltline.html` をダウンロードして、パソコンのChromeかEdgeで開きます。インストールは不要です。全画面で始まり、試合中はCtrl+Wでタブが閉じません。Escはメニューの開閉です。

`index.html` は同じゲームで、three.jsをインターネットから読み込みます。

## 開発

必要なもの：Node.js、Python 3

```
npm install
npm run build
```

`src/` を編集してからビルドします。`index.html` と `saltline.html` は自動で作られるので、直接は編集しません。

| ファイル | 内容 |
|---|---|
| `src/shell.html` | 画面のHTMLとCSS |
| `assets/audio/` | 効果音とBGM。ビルド時にHTMLへ入る |
| `assets/model/` | 人の体。ビルド時にHTMLへ入る |
| `assets/tex/` | 人の絵と、メニューの絵。ビルド時にHTMLへ入る |
| `tools/make_chars.py`、`tools/make_lod.mjs` | 6人の体と絵を作るスクリプト。この順に続けて実行する（ふだんは不要） |
| `tools/make_audio.py` | 効果音を、ElevenLabsで生成した原音から作り直すスクリプト（ふだんは不要） |
| `tools/make_bgm.py` | BGMを原曲から、つなぎ目のない繰り返し用に作り直すスクリプト（ふだんは不要） |
| `src/1-data.js` | 武器とキャラの数値、キー設定、保存する設定 |
| `src/1a-render.js` | アニメ調の塗りの材質と、空を描く道具 |
| `src/1c-world.js` | 壁や地面の材質と、マップの部品（家、窓、木、看板など） |
| `src/1e-nav.js` | 当たり判定と経路探索 |
| `src/1f-load.js` | マップの読み込み、海、舞う花びら |
| `src/1g-maps.js` | 5つのマップ |
| `src/1b-body.js` | 銃のモデル、人のモデルと装備、体の動き |
| `src/2-game.js` | 音、効果、移動、戦闘、ボット |
| `src/2b-post.js` | 描画の仕上げ（輪郭の線、隅の陰、にじみ、色づくり） |
| `kando.html` | マウス感度測定（ゲームとは別の、1ファイルで動くページ。ビルド不要） |
| `shiya.html` | 測定した感度を、別の視野角やゲームの値に変換するページ（ビルド不要） |
| `src/2c-hands.js` | 一人称の腕と手（指の形、銃ごとの握る所） |
| `src/3-ui.js` | 一人称の銃、入力、感度、HUD、試合の進行、メニュー |

移動の数値は `src/2-game.js` の `PH` と `move()`、武器は `src/1-data.js` の `WEAPONS` にあります。

## テスト

Playwright（Python版）を使います。先にビルドしてください。

```
python3 tests/apex_test.py       # よじ登り、反動の形、育つシールド、ピン、キルリーダー
python3 tests/guns_test.py       # 10挺の威力、弾の速さ、バースト、ため、弾込めの動き
python3 tests/movement_test.py   # 速度、ジャンプ、壁ジャン、バニホの計測とボット
python3 tests/maps_test.py       # 5つのマップで、ボットが詰まらずに戦うか
python3 tests/input_test.py      # 感度とキー割り当て
python3 tests/sound_test.py      # 効果音の再生とBGMの切り替え
python3 tests/graphics_test.py   # 画質ごとの描画と、体の動き
python3 tests/keys_test.py       # 本物のCtrl+WとEsc（LinuxとXvfb、python-xlibが必要）
```

## 使用ライブラリと参考

- [three.js](https://threejs.org/) 0.160.0（MITライセンス）
- 効果音：[elevenlabs.io](https://elevenlabs.io) で生成（無料プランなので非商用のみ、表記が必要）。BGM：CC0の素材。生成に使った文と入手先は [CREDITS.md](assets/audio/CREDITS.md)
- キャラクター、マップ、銃、絵：自作。骨の並びだけは Quaternius の Universal Animation Library（CC0）。詳しくは [CREDITS.md](assets/model/CREDITS.md)
- 移動の数値：[Apex Movement Wiki](https://apexmovement.tech/)、[legendary-movement](https://github.com/sanford/legendary-movement)

Apex LegendsおよびRespawn Entertainmentとは関係のない個人制作です。

## 引き継ぎ

経緯、仕様、数値の出典、壊しやすいところは [CLAUDE.md](CLAUDE.md) にまとめています。
