# 一日一愿 · 美国、日本、西班牙商店用词核查

2026-12-13。与[八语候选稿](2026-12-12-ios-aso.md#八语候选稿)配套。以下九个样本均读过对应地区 App Store 产品页的标题、相关副标题或描述正文。产品页能说明开发者如何介绍功能，无法证明用户搜索频率、后台关键词或排名效果。本页建议用于判断用户点进来会期待什么。

## 美国 · en-US

| 产品页 | 用户从文案中能读出什么 | 对本作的启发 |
| --- | --- | --- |
| [PON PON! Wish Journal](https://apps.apple.com/us/app/pon-pon-wish-journal/id6826823486) | 以去书店为例，展示用盖章和照片记录读书进度。 | Wish Journal 能承接愿望和后续进展。保留陪父母看海的例子，避免让人以为需要打卡。 |
| [11:11 - Make a Wish](https://apps.apple.com/us/app/11-11-make-a-wish/id6739253739) | 许愿后可以写下缘由，另提供定时提醒和引导冥想。 | 推广文本可以写许愿这种动作。若把时间、提醒或冥想当主要卖点，受众可能期待另一类功能。 |
| [Intentional: Daily Rituals](https://apps.apple.com/us/app/intentional-daily-rituals/id6816698130) | 日常仪式包括观察、创意练习和回顾。 | Daily Rituals 本身没有说清互动内容。给它搭配 Wish Journal，再尽快让读者看见纸鹤、风铃或木鱼。 |

**编辑建议**　可先试 *One Day, One Wish* 和 *Wish Journal & Daily Rituals*。用 *Fold a paper crane* 描述实际动作。英文文案中提到木鱼时，可配敲击动作与声音，帮助第一次接触这种物件的用户理解。把进展记录留在描述里，让推广文本以祝福结束。

## 日本 · ja

| 产品页 | 用户从文案中能读出什么 | 对本作的启发 |
| --- | --- | --- |
| [PON PON! 願いごと手帳](https://apps.apple.com/jp/app/pon-pon-願いごと手帳/id6826823486) | 和美国表中的第一款同一 App，日版标题用「願いごと手帳」，副标题把愿望与日常记录放在一起。内有贴章、照片等手帐功能。 | 「願いごと」读来轻柔。没有手帐排版需求时，可用「願いをつづる」或「願いごとノート」表达记录。 |
| [木魚 - 心を落ち着かせ、功徳を積む](https://apps.apple.com/jp/app/木魚-心を落ち着かせ-功徳を積む/id6756784787) | 以木鱼声作为主要体验，描述延伸到功德、冥想与读经。 | 可把「木魚」与折鹤并列作为场景举例，避免暗示产品提供读经或积累功德的功能。 |
| [Pliegue](https://apps.apple.com/jp/app/pliegue-簡単な折り紙の折り方-折り鶴/id6816939385) | 以手势折纸解谜为主，有折鹤等多项作品。 | 「折り鶴」适合做具体入口，单独突出「折り方」会让人期待折纸教程。 |

**编辑建议**　对照这三款产品，「一日一願 - 祈りの物語」可以保留作强调故事感的备选。进一步核对[日本店面两种候选名与实际返回](2026-12-13-ios-aso-localizations.md#日语--日本--ja)后，优先建议「一日一願 - 願い事ノート」。副标题用「折り鶴」「木魚」「風鈴」展示互动，详细介绍写清从可许愿的小物里选一件，避免让用户误以为敲木鱼就能直接新建心愿。详见[小物使用条件](../../packages/app/src/vessels.ts)。

## 西班牙 · es-ES

| 产品页 | 用户从文案中能读出什么 | 对本作的启发 |
| --- | --- | --- |
| [GiftList: Lista de deseos](https://apps.apple.com/es/app/giftlist-lista-de-deseos/id6736836276) | 介绍如何添加商品、分享礼单、让亲友预订礼物。 | lista de deseos 有购物和礼品含义，写心愿时优先用 diario 和 pedir un deseo。 |
| [Manifiesta: Deseos y Mantras](https://apps.apple.com/es/app/manifiesta-deseos-y-mantras/id6839731483) | 将心愿与愿景板、肯定语、仪式联系起来，也提到记录第一步和把心愿标为已实现。 | 可以借用 marcar un deseo como cumplido 这种达成表达。避免用显化或肯定语吸引对相关工具有需求的人。 |
| [Apple · Diario](https://apps.apple.com/es/app/diario/id6447391597) | 用 entradas 指日记条目，并介绍照片、视频、位置和语音等记录方式。 | diario 能表达记录，但范围很宽。用 de deseos 限定用途，在详细介绍写清是在同一心愿下补记近况。 |

**编辑建议**　可先试 *Un día, un deseo* 和 *Diario de deseos y rituales*。推广文本用 *grulla de papel* 展示折鹤，描述可写 *Cuando se haga realidad, márcalo como cumplido y cuenta cómo te sentiste.* 这轮面向西班牙店面，未单独验证拉美用词。

## 名称检索的边界

对美国、日本、西班牙三地公开产品页分别用带引号的候选名称做网页检索，范围限定为相应的 `apps.apple.com/{地区}/app`。这次网页样本中未发现可直接核实的完全同名标题。结果只是一轮网页抽查，不能据此判断名称能否在 App Store Connect 保存，也不涉及商标可用性。提交前仍需按 [Apple 的 App 名称说明](https://developer.apple.com/cn/help/app-store-connect/reference/app-information/app-information/)与实际商店记录复核。
