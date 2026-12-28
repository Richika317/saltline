# 人のモデルと動きの出典

CC0（作者が権利を放棄した素材）です。再配布、改変、商用利用ができ、表記の義務もありません。確認日は2026-12-29です。

| 中身 | 原データ | 作者 | 入手先 |
|---|---|---|---|
| 動きの骨と動き11種 | Universal Animation Library（Standard版）の `UAL1_Standard.fbx` | [Quaternius](https://quaternius.com) | [配布ページ](https://quaternius.com/packs/universalanimationlibrary.html)、[GitHubのミラー](https://github.com/IAFahim/quaternius.universalAnimationLibrary.standard) |
| ハヤテの体 | Ultimate Modular Women の `SciFi` | Quaternius | [配布ページ](https://quaternius.com/packs/ultimatemodularwomen.html)、[GitHubのミラー](https://github.com/trebeljahr/quaternius-showcase)（`public/glb/modular_women/`） |
| ミハリの体 | Ultimate Modular Men の `Adventurer` | Quaternius | [配布ページ](https://quaternius.com/packs/ultimatemodularcharacters.html)、同じミラー（`public/glb/modular_men/`） |
| イワトの体 | Ultimate Modular Men の `Swat`（体）と `Casual2`（頭） | Quaternius | 同上 |

使った動き：Idle_Loop、Pistol_Idle_Loop、Walk_Loop、Jog_Fwd_Loop、Sprint_Loop、Crouch_Idle_Loop、Crouch_Fwd_Loop、Jump_Loop、Death01、Hit_Chest、Sitting_Idle_Loop。

加工：人の体は、重なった頂点をまとめ、数値を小さく詰め、腕を少し伸ばして手を少し縮め、動きの骨に付け替えています。服の一部はチームの色に塗り替えています。動きは指以外の骨の回転だけを取り出しています。手順は `tools/make_model.mjs` にあります。背中や腕の小さな装備と、銃は、このリポジトリのコード（`src/1b-body.js`）で作ったオリジナルです。
