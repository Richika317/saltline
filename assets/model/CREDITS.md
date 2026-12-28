# 人のモデルと動きの出典

CC0（作者が権利を放棄した素材）です。再配布、改変、商用利用ができ、表記の義務もありません。確認日は2026-12-29です。

| 中身 | 原データ | 作者 | 入手先 |
|---|---|---|---|
| 体の形と骨（`body.bin`）、動き11種 | Universal Animation Library（Standard版）の `UAL1_Standard.fbx` | [Quaternius](https://quaternius.com) | [配布ページ](https://quaternius.com/packs/universalanimationlibrary.html)、[GitHubのミラー](https://github.com/IAFahim/quaternius.universalAnimationLibrary.standard) |

使った動き：Idle_Loop、Pistol_Idle_Loop、Walk_Loop、Jog_Fwd_Loop、Sprint_Loop、Crouch_Idle_Loop、Crouch_Fwd_Loop、Jump_Loop、Death01、Hit_Chest、Sitting_Idle_Loop。

加工：重なった頂点をまとめ、数値を小さく詰め、指以外の骨の回転だけを取り出しています。手順は `tools/make_model.mjs` にあります。兜や装甲などの装備と、銃は、このリポジトリのコード（`src/1b-body.js`）で作ったオリジナルです。
