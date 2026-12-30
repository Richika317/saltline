# 人のモデルと動きの出典

CC0（作者が権利を放棄した素材）です。再配布、改変、商用利用ができ、表記の義務もありません。確認日は、動きが2026-12-29、体が2026-12-31です。

| 中身 | 原データ | 作者 | 入手先 |
|---|---|---|---|
| 動きの骨と動き11種 | Universal Animation Library（Standard版）の `UAL1_Standard.fbx` | [Quaternius](https://quaternius.com) | [配布ページ](https://quaternius.com/packs/universalanimationlibrary.html)、[GitHubのミラー](https://github.com/IAFahim/quaternius.universalAnimationLibrary.standard) |
| 3人の体、肌、髪、眉、目、服、靴 | [MakeHuman](http://www.makehumancommunity.org) の基本素材 | Data Collection AB、Joel Palmius、Jonas Hauquier | npm の [ara3d-data](https://www.npmjs.com/package/ara3d-data) 1.4.0（MakeHumanのデータを詰め直したもの。`assets/LICENSE.txt` に出典がある） |

使った体の素材：ハヤテは肌 young_asian_female、髪 ponytail01、服 female_sportsuit01、靴 shoes02。ミハリは肌 middleage_caucasian_male、髪 short02、服 male_casualsuit01、靴 shoes04。イワトは肌 young_african_male、服 male_casualsuit05、靴 shoes02。

ara3d-data に入っている動き（CMUのモーションデータ）は使っていません。ara3d のプログラムも使っていません。

使った動き：Idle_Loop、Pistol_Idle_Loop、Walk_Loop、Jog_Fwd_Loop、Sprint_Loop、Crouch_Idle_Loop、Crouch_Fwd_Loop、Jump_Loop、Death01、Hit_Chest、Sitting_Idle_Loop。

加工：体つきの型を混ぜて3人の体を作り、両腕を広げた姿勢に組み替え、動きの骨に付け替えました。肌、髪、服、靴の絵は1人1枚にまとめ、服は灰色にしてゲーム側で色と迷彩を付けています（`tools/make_people.py`）。防弾ベスト、ポーチ、ベルト、ひざ当て、通信機、腕章は同じスクリプトで作ったオリジナル、能力に関わる装備は `src/1b-body.js` で作ったオリジナルです。
