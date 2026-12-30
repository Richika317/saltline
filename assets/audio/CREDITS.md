# 音の出典

確認日は2026-12-29です。

## 効果音：ElevenLabsで生成

BGM以外の音（58本）は、[elevenlabs.io](https://elevenlabs.io) の効果音生成（Text to Sound Effects v3）で作りました。使ったのは持ち主のアカウントの**無料プラン**です。

- 無料プランで作った音は、**商用には使えません**。非商用で公開するときは **elevenlabs.io で作ったと表記する**決まりです（[ElevenLabsの説明](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)）。表記はこのファイル、`README.md`、ゲームのメニューの下に入れています。消さないでください。
- このゲームを売る、広告を付けるなど商用にするときは、有料プランで作り直すか、CC0の素材に戻します（戻し方は下）。
- 生成したあと `tools/make_audio.py` で、頭と終わりの無音を切り、音量をそろえ、モノラルのOpusにしています。

| 音 | 生成に使った文（英語） |
|---|---|
| `ar0` `ar1` | Single assault rifle gunshot, outdoors, close-mic, sharp crack with punchy low-end thump and short natural tail |
| `smg0` `smg1` | Single submachine gun shot, 9mm, outdoors, close-mic, tight snappy crack, very short tail |
| `sg0` `sg1` | Single 12-gauge pump shotgun blast, outdoors, close-mic, heavy boom with deep body and short echo |
| `dmr0` `dmr1` | Single semi-automatic marksman rifle shot, 7.62mm, outdoors, close-mic, loud hard crack with echo tail |
| `sr0` `sr1` | Single bolt-action sniper rifle shot, .308, outdoors, powerful crack with long rolling echo across open terrain |
| `br0` `br1` | Single battle rifle gunshot, outdoors, close-mic, crisp punchy crack with metallic bolt clack, short natural tail, one shot only |
| `lmg0` `lmg1` | Single shot from a heavy belt-fed machine gun, outdoors, close-mic, deep mechanical slam with a hard low-end crack, short tail, one shot only |
| `db0` `db1` | Single sawed-off double-barrel shotgun blast, outdoors, close-mic, explosive violent boom with deep bass, short tail, one shot only |
| `rv0` `rv1` | Single heavy .44 magnum revolver gunshot, outdoors, close-mic, booming crack with thick low-end punch and short natural tail |
| `rg0` `rg1` | Futuristic electromagnetic railgun firing one shot, sharp electric snap, heavy bass impact, sizzling energy tail, close-mic |
| `charge` | Energy rifle charging up quickly, rising electric whine with coil hum, starts immediately, no shot at the end |
| `case0` `case1` | One brass bullet casing dropping on concrete, bright metallic tinkle with two small bounces, close-mic, dry |
| `whiz` | Bullet whizzing past very close to the ear, supersonic snap and fast whoosh fly-by, no gunshot |
| `crack0` `crack1` | Energy shield shattering, glassy electric crack with a short fizz |
| `hit` | Bullet impact on body armor, short dry thud, close-mic |
| `head` | Bullet hitting a steel helmet, sharp bright metallic ping, close-mic |
| `kill` | Low punchy thump followed by a short metallic ring, dry, kill confirmation |
| `hurt0` `hurt1` | Bullet hitting flesh through clothing, dull wet thud, close-mic, no voice |
| `reload` | Rifle magazine release and removal, metallic click and slide, close-mic |
| `loaded` | Rifle magazine slapped in and charging handle racked, crisp metallic clack, close-mic |
| `swap` | Quick weapon switch, gear rattle and a metal latch click |
| `holster` | Rifle slung onto the back, fabric rustle and strap buckle |
| `slide` | Person sliding fast across gritty gravel, body and gear scraping |
| `jump` | Soldier jumping, quick fabric swish and light gear rattle |
| `land` | Heavy boots landing hard on concrete after a jump, solid thud with gear rattle |
| `swing` | Fast melee punch whoosh through the air, short and sharp |
| `salt0`〜`salt3` | Single boot footstep on crunchy dry salt crust, gritty crunch, close-mic（後半2本は末尾に slightly lighter step） |
| `hard0`〜`hard3` | Single boot footstep on a metal grating walkway, hollow metallic clank, close-mic（後半2本は末尾に slightly heavier step） |
| `boom0` `boom1` | Hand grenade explosion outdoors, sharp violent blast with debris scatter and short echo |
| `low` | Deep sub-bass explosion rumble, distant heavy boom with long low tail |
| `hook` | Grappling hook launcher firing, compressed-air shot with cable zip and a metal clank |
| `dome` | Energy shield dome deploying, rising electric hum that locks into a steady shimmer |
| `pulse` | Sonar scan pulse, deep electronic ping sweeping outward |
| `launch` | Jump pad launching a person upward, pneumatic burst with a rising whoosh |
| `heal` | Shield battery fully charged, bright electric power-up pop with a short shimmer |
| `cell` | Small handheld shield cell device taken out and twisted open, plastic click and soft electric hum starting |
| `pin` | Grenade safety pin pulled out, metallic ring click and spring lever ping, close-mic |
| `ult` | Powerful rising energy charge-up that releases in a deep cinematic impact, ultimate ability activation |
| `win` | Short triumphant victory stinger, bold brass and drums, cinematic, resolves on a major chord |
| `lose` | Short somber defeat stinger, low strings and a falling brass phrase, cinematic, fades out |

長さは0.5〜3秒で指定しました。同じ文から複数作った音は、番号つきで入れています。

## BGM：CC0の素材

作者が権利を放棄した素材で、再配布、改変、商用利用ができ、表記の義務もありません。

| 音 | 原音 | 作者 | 入手先 |
|---|---|---|---|
| `bgm_battle` | Planetary Assault（44.0〜181.8秒を切り出し、終わりを頭へ2.5秒重ねて繰り返せるようにした） | vitalezzz | [OpenGameArt](https://opengameart.org/content/planetary-assault)、[GitHubのミラー](https://github.com/zuujis-cc0/opengameart-music-52) |
| `bgm_menu` | Epic Main Menu Theme ~ Loop（ファイル名は Übermensch [ Main Menu ].wav。そのまま繰り返せる曲なので、全体を使った） | CleytonKauffman | [OpenGameArt](https://opengameart.org/content/epic-main-menu-theme-loop)、[GitHubのミラー](https://github.com/zuujis-cc0/opengameart-music-68) |

入手はGitHubのミラーからで、ミラーはOpenGameArtでCC0として公開された作品だけを集めたものです。作り直しは `tools/make_bgm.py`（上の秒数を引数に渡す）。

前の曲（Cyber Runner Music と April's Finale v2）もCC0で、コミット `69e61b1` の `assets/audio/` にあります。

BGMをElevenLabsの曲にしなかった理由：無料プランでは、作曲（Eleven Music）の曲はダウンロードが認められていません（[Eleven Musicの規約](https://elevenlabs.io/eleven-music-model-specific-terms) の表、Free の「Monthly download limit: Not permitted」）。

## CC0の効果音に戻すには

ElevenLabsに替える前の効果音（すべてCC0）は、コミット `69e61b1` の `assets/audio/` と `tools/make_audio.py` にあります。そこから取り出せば戻せます（`salt4` と `hard4` もあるので、`src/2-game.js` の足音の本数を5に戻す）。
