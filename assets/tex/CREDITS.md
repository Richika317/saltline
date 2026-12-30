# 世界の質感と空、小道具、狙撃銃の出典

すべて [Poly Haven](https://polyhaven.com) の素材で、CC0（作者が権利を放棄した素材）です。再配布、改変、商用利用ができ、表記の義務もありません。入手先は、GitHubのミラー [zuujis-cc0](https://github.com/zuujis-cc0) の `polyhaven-*`。確認日は2026-12-31です。それぞれの原典は `https://polyhaven.com/a/素材名` にあります。

## `assets/tex/`（質感と空）

| ファイル | 素材名 | 作者 | 使う所 |
|---|---|---|---|
| `ground_*` | asphalt_02 | Rob Tuytel | 地面 |
| `conc_*` | concrete_wall_007 | Charlotte Baglioni、Dario Barresi、Rico Cilliers | コンクリートの壁、柱 |
| `plaster_*` | concrete_wall_003 | Dimitrios Savva、Rico Cilliers | 建物、塩の山 |
| `corr_*` | container_side | Dimitrios Savva | コンテナ |
| `metal_*` | green_metal_rust | Rob Tuytel | 塗装した鉄、銃の傷と手あか |
| `grate_*` | metal_plate | Rob Tuytel | 足場 |
| `sky` | evening_road_01_puresky（HDRI） | Jarod Guest、Sergej Majboroda | 空と、映り込みの光 |

`hayate_*`、`mihari_*`、`iwato_*` は人の絵です。出典は [assets/model/CREDITS.md](../model/CREDITS.md) にあります。

## `assets/props/`（小道具）

| 素材名 | 作者 |
|---|---|
| concrete_road_barrier、concrete_road_barrier_02 | Amal Kumar |
| utility_box_01、portable_generator | James Ray Cock |
| exterior_aircon_unit | Monsta3D |
| wooden_military_crate | Prabhjinder Singh |
| old_military_crate | Jack Mava |
| barrel_03 | Serhii Khromov |
| Barrel_01 | Jorge Camacho |
| cement_bag | PierreB3D |
| metal_jerrycan_green | Ulan Cabanilla |
| rollershutter_door、rollershutter_window_01 | MP |
| bolt_action_rifle_7_62（狙撃銃ハクロの形） | Mateusz Sadek |

加工：絵は大きさを縮め、色みとむらを抑え、塗装の色を抜いてゲーム側で塗れるようにしました（`tools/make_tex.py`）。形は三角形を減らし、数値を小さく詰めました（`tools/make_props.mjs`）。ハクロの弾倉は、このリポジトリのコードで作ったものです。
