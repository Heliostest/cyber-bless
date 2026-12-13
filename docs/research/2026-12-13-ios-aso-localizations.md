# 一日一愿 · 七种语言的商店文案审阅

2026-12-13　简中定稿不变，英语、日语、西班牙语副标题均已确认。其余调整供讨论，未提交 ASC，未更改包内品牌。

## 文案进度

[五店面 100 项逐词核查](2026-12-13-other-subtitles.md) · 建议把法语副标题换为 **Journal de souhaits et rituels**，保留韩语、巴西葡语和繁中现稿。下表与复制栏仍为讨论前的四语候选，备选句见各语言说明。

1. 英文副标题已定为 Wish Journal & Daily Rituals。日语已定为「折り鶴や木魚、風鈴で癒しのひととき。祈りをつづる日記」。西班牙语确认保留 Diario de deseos y rituales。详见[日本与西班牙 48 项逐词核查](2026-12-13-jp-es-subtitles.md)。
2. 第一张图建议用一只折好的纸鹤配一条心愿，第二张图显示同一心愿的补记，第三张展示风铃或木鱼。美区重点区别于节日贺卡，日本区别于读物和单一木鱼工具，西班牙区别于购物清单。
3. 改名后复查新旧名称和旧版可见的词，先观察搜索带来的产品页浏览及首次下载。上架第一周重查，第二、四周再看趋势。图文一起更新时只评价整体表现。

七种语言的交互对照（本机 `artifacts/aso-20261212/Locales.html`） · [九个当地同类产品页](2026-12-13-ios-aso-market-language.md) · [八语全文和原有调查](2026-12-12-ios-aso.md#八语候选稿)

| 商店语言 | 名称 | 副标题 | 名称 / 副标题字符 | 关键词字节 | 推广字符 |
| --- | --- | --- | ---: | ---: | ---: |
| 英语 · 美国 | One Day, One Wish | Wish Journal & Daily Rituals | 17 / 28 | 91 | 128 |
| 日语 · 日本 | 一日一願 - 願い事ノート | 折り鶴や木魚、風鈴で癒しのひととき。祈りをつづる日記 | 13 / 26 | 96 | 66 |
| 西班牙语 · 西班牙 | Un día, un deseo | Diario de deseos y rituales | 16 / 27 | 95 | 157 |
| 繁体中文 · 台湾及香港 | 一日一願 - 祈福物語 | 摺紙鶴、敲木魚，記錄心願，祈福平安，每天邂逅一種小儀式 | 11 / 27 | 96 | 39 |
| 韩语 · 韩国 | 하루 한 소원 | 종이학을 접고 오늘의 바람을 적는 소원 일기 | 7 / 24 | 85 | 83 |
| 葡萄牙语 · 巴西 | Um dia, um desejo | Diário de desejos e rituais | 17 / 27 | 84 | 151 |
| 法语 · 法国 | Un jour, un vœu | Carnet de vœux et rituels | 15 / 25 | 97 | 149 |

## 如何读数据

2026-12-13 10:29 至 10:39（北京时间），从 Apple 公开 Search 接口取得 141 组查询，其中美国 36、日本 39、西班牙 38。另覆盖韩国、法国、巴西、台湾、香港。时间与先前的 214 组抽查分开统计，部分词为复测。下方链接按原始参数重新查询，实时结果可能变化。

每个查询按店面限定 iOS 软件，最多 50 项，按 App ID 6821271597 标记本作。位置为旧版在本次返回中的序号。标题命中数只看前十，统一大小写并移除标点和空格后查连续字串。评分数至少一千的产品数作为成熟产品的粗略参照。两项都不能用来估算搜索人数、转化率或新名称的排名。

已补充[Apple Ads 美国、日本、西班牙的 11 月月榜和三期周报](2026-12-13-ios-aso-heat.md)，另查 73 组公开结果。下方抽查表保留较早的 141 组样本。关键词增减相对最初的七语译稿，热度复核的改动另见该报告。英语按美国、西语按西班牙审阅，不能直接外推到英国、拉美或美区西语。[Apple 的店面与语言对应表](https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations/)把西班牙与墨西哥西语分开处理。

按 [Apple 产品页说明](https://developer.apple.com/app-store/product-page/)检查名称和副标题各 30 字符、推广文本 170 字符、详细介绍 4,000 字符。关键词采用 [ASC 英文参考](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)和[日文参考](https://developer.apple.com/jp/help/app-store-connect/reference/app-information/platform-version-information/)的 100 字节上限，按 UTF-8 计入逗号。非中文词每项至少 3 个字符，繁中两字词仍待 ASC 校验。

功能依据见[可见场景与可许愿清单](../../packages/core/src/daily-scenes.ts)、[小物使用条件](../../packages/app/src/vessels.ts)和[应用内各语种文案](../../packages/i18n/src/catalogs/)。本版保留 90 多个互动场景的描述，上架前按新构建复核。纸鹤可用于许愿，木鱼、风铃是互动例子。各语种未承诺开运、显化、医疗效果或密码锁。

## 英语 · 美国 · en-US

**英文副标题已定为 Wish Journal & Daily Rituals。**

> One Day, One Wish
> Wish Journal & Daily Rituals

**关键词**　91 / 100 字节。加入 gratitude、traditions。移出 private、blessing。

`diary,origami,wind chime,reflection,intentions,keepsakes,offline,notes,gratitude,traditions`

**推广文本**

Who’s on your mind today? Fold a paper crane and write down a wish for them. May you and the people you love find peace and joy.

**详细介绍**

“I’d love to take my parents to the beach this year.”

First you check train times. Then you pick a weekend. One day, there you are, listening to the waves together. With One Day, One Wish, you can keep the story of each wish in one place.

Open the Today tab for a little ritual each day. Fold a paper crane, ring a wind chime, or paint an eye on a daruma doll. Each of the 90+ interactive scenes includes a short note about the object or custom you’re exploring.

Save the keepsakes you collect in Little World. In Wishes, choose a keepsake that can hold a wish, like a paper crane. Write down what you hope for and add notes along the way. When your wish comes true, give thanks and write about how it felt.

No account needed. The built-in rituals work offline. Your wishes, notes, and collection stay on your device.

### 逐项判断

- **名称**　保留 One Day, One Wish。带逗号的名称样本前四项都指向节日祝福，47 项中未见旧版。第一张图应展示纸鹤和一条真实可写的心愿，把用途与贺卡区分开。
- **副标题**　Wish Journal 和 Daily Rituals 两个短语均为 1/5。单查 Journal 和 Rituals 各 3/5。Journal 在美区 11 月为 64/100，三周都是 60/100。Rituals 也关联美妆品牌，配上 Daily 说明有日常互动。
- **关键词**　Origami 单查 2/5，美区前十项中七个标题出现学习、折叠或步骤。留在关键词栏，避免让人以为是折纸教程。Gratitude 和 Reflection 各 1/5，可作补充。保留 notes、offline，11 月分别为 73、61 分。
- **推广文本**　开头用 Who’s on your mind today?，下一句点明纸鹤和为对方写愿望。祝福只留一句，补记放在描述里。
- **详细介绍**　把带父母去海边的心愿单独成段。用纸鹤、风铃和达摩点睛展示三种不同操作，明确选择可许愿的小物、补记和表达感谢。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [美国 · one day, one wish](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=one%20day%2C%20one%20wish) | 未见 / 47 | 0 / 10 | 1 / 10 | [Father's Day Wishes & Quotes](https://apps.apple.com/us/app/fathers-day-wishes-quotes/id1535478499?uo=4) |
| [美国 · wish journal](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=wish%20journal) | 未见 / 49 | 1 / 10 | 7 / 10 | [11:11 - Wish Journal](https://apps.apple.com/us/app/11-11-wish-journal/id6745490563?uo=4) |
| [美国 · daily rituals](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=daily%20rituals) | 未见 / 44 | 5 / 10 | 2 / 10 | [Rituals Home & Body Cosmetics](https://apps.apple.com/us/app/rituals-home-body-cosmetics/id1424241203?uo=4) |
| [美国 · one day one wish journal](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=one%20day%20one%20wish%20journal) | 未见 / 48 | 0 / 10 | 5 / 10 | [Day One: Daily Journal & Diary](https://apps.apple.com/us/app/day-one-daily-journal-diary/id1044867788?uo=4) |
| [美国 · wish journal daily rituals](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=wish%20journal%20daily%20rituals) | 未见 / 49 | 0 / 10 | 7 / 10 | [GraceNotes – Gratitude Journal](https://apps.apple.com/us/app/gracenotes-gratitude-journal/id6749408774?uo=4) |
| [美国 · private journal](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=private%20journal) | 未见 / 46 | 4 / 10 | 5 / 10 | [Diary With Password](https://apps.apple.com/us/app/diary-with-password/id1252208166?uo=4) |
| [美国 · wish list](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=wish%20list) | 未见 / 48 | 9 / 10 | 10 / 10 | [GoWish - Your Digital Wishlist](https://apps.apple.com/us/app/gowish-your-digital-wishlist/id1605170923?uo=4) |
| [美国 · origami](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=origami) | 未见 / 49 | 9 / 10 | 2 / 10 | [Origami - Fold & Learn](https://apps.apple.com/us/app/origami-fold-learn/id1256478184?uo=4) |
| [美国 · origami crane](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=origami%20crane) | 未见 / 41 | 0 / 10 | 1 / 10 | [Origami - Fold & Learn](https://apps.apple.com/us/app/origami-fold-learn/id1256478184?uo=4) |
| [美国 · origami journal](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=origami%20journal) | 未见 / 40 | 0 / 10 | 5 / 10 | [Origami 3D Crafts](https://apps.apple.com/us/app/origami-3d-crafts/id482470301?uo=4) |
| [美国 · wind chime](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=wind%20chime) | 未见 / 42 | 6 / 10 | 1 / 10 | [Ultra Windchimes](https://apps.apple.com/us/app/ultra-windchimes/id1062016509?uo=4) |
| [美国 · gratitude journal](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=gratitude%20journal) | 未见 / 47 | 4 / 10 | 6 / 10 | [Gratitude Plus – Journal](https://apps.apple.com/us/app/gratitude-plus-journal/id1447851477?uo=4) |
| [美国 · blessing](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=blessing) | 未见 / 46 | 3 / 10 | 5 / 10 | [Blessed - Daily Verse & Prayer](https://apps.apple.com/us/app/blessed-daily-verse-prayer/id1634567736?uo=4) |
| [美国 · offline journal](https://itunes.apple.com/search?country=us&entity=software&limit=50&term=offline%20journal) | 未见 / 50 | 1 / 10 | 6 / 10 | [Private Offline Journal](https://apps.apple.com/us/app/private-offline-journal/id6745599626?uo=4) |

## 日语 · 日本 · ja

**日语副标题已定稿，保留「日記」，加入「癒しのひととき」。**

> 一日一願 - 願い事ノート
> 折り鶴や木魚、風鈴で癒しのひととき。祈りをつづる日記

**关键词**　96 / 100 字节。加入 願掛け、七夕の短冊、ジャーナリング、文化体験、習わし。移出 だるま、七夕飾り、木魚の音、日記帳、コレクション。

`お守り,願掛け,七夕の短冊,ジャーナリング,オフライン,文化体験,習わし`

**推广文本**

今日は誰の幸せを願いますか？鶴を一羽折って、伝えたい言葉を書き留めてみませんか。あなたも大切な人も、笑顔で穏やかに過ごせますように。

**详细介绍**

「今年は両親と海を見に行きたい」

電車の時間を調べた日。みんなの予定が合った日。そして、並んで波の音を聞いた日。「一日一願」では、ひとつの願いがかなうまでの出来事を、少しずつ書き足していけます。

「今日」を開くと、毎日ひとつ、小さな体験に出会えます。鶴を折ったり、木魚をそっとたたいたり、風鈴の音に耳を澄ませたり。90を超える場面には、それぞれ道具や習わしにまつわる短い解説がついています。

集めた小物は「小さな世界」へ。「願い」では、折り鶴などの小物に願いを託し、その後のことを書き留められます。願いがかなったら、その日の気持ちとともに、感謝の思いも残せます。

登録は不要です。アプリに収録された体験はオフラインでも楽しめます。願い事や記録、集めた小物はお使いの端末に保存されます。

### 逐项判断

- **名称**　搜「祈りの物語」时，前十项有八个标题含「聖書」。「願い事ノート」的八项以心愿笔记和目标为主。我更看重用户读到标题时能否看懂用途。
- **副标题**　「日記」「ノート」单查均为 4/5，11 月分别为 75 和 74 分。「折り鶴」「木魚」「風鈴」「祈り」单查均为 1/5，前三个词展示不同互动。「癒し」3/5，用「や」和「癒しのひととき」表达还有其他放松体验。
- **关键词**　「オフライン」单查 3/5，相关词以游戏为主。「ジャーナリング」2/5，「ジャーナル」3/5。后者也有月榜支持，可作为下一轮替换测试。「文化体験」「習わし」单查均为 1/5，旧版在公开样本中分别排 9 / 44、4 / 10。
- **推广文本**　「今日は誰の幸せを願いますか？」比直译“为谁许个愿”更自然。折一只纸鹤后，邀请用户写下想说的话，最后以「ますように」送上祝福。
- **详细介绍**　用三个带「日」的短句写从查车次到听见海浪的过程。保留「今日」「小さな世界」「願い」三个界面名。感謝の思い传达还愿时的心情。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [日本 · 一日一願](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E4%B8%80%E6%97%A5%E4%B8%80%E9%A1%98) | 1 / 6 | 0 / 6 | 0 / 6 | [一日一念](https://apps.apple.com/jp/app/%E4%B8%80%E6%97%A5%E4%B8%80%E5%BF%B5/id6821271597?uo=4) |
| [日本 · 一日一願 - 願い事ノート](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E4%B8%80%E6%97%A5%E4%B8%80%E9%A1%98%20-%20%E9%A1%98%E3%81%84%E4%BA%8B%E3%83%8E%E3%83%BC%E3%83%88) | 未见 / 1 | 0 / 1 | 0 / 1 | [人生リスト](https://apps.apple.com/jp/app/%E4%BA%BA%E7%94%9F%E3%83%AA%E3%82%B9%E3%83%88/id6756413717?uo=4) |
| [日本 · 一日一願 - 祈りの物語](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E4%B8%80%E6%97%A5%E4%B8%80%E9%A1%98%20-%20%E7%A5%88%E3%82%8A%E3%81%AE%E7%89%A9%E8%AA%9E) | 1 / 1 | 0 / 1 | 0 / 1 | [一日一念](https://apps.apple.com/jp/app/%E4%B8%80%E6%97%A5%E4%B8%80%E5%BF%B5/id6821271597?uo=4) |
| [日本 · 文化体験](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E6%96%87%E5%8C%96%E4%BD%93%E9%A8%93) | 9 / 44 | 0 / 10 | 1 / 10 | [The HUGE CLUB（ヒュージクラブ）公式アプリ](https://apps.apple.com/jp/app/the-huge-club-%E3%83%92%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%AF%E3%83%A9%E3%83%96-%E5%85%AC%E5%BC%8F%E3%82%A2%E3%83%97%E3%83%AA/id6444393761?uo=4) |
| [日本 · 習わし](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E7%BF%92%E3%82%8F%E3%81%97) | 4 / 10 | 0 / 10 | 1 / 10 | [集中｜勉強時間の記録・スマホ依存対策、資格学習や受験に](https://apps.apple.com/jp/app/%E9%9B%86%E4%B8%AD-%E5%8B%89%E5%BC%B7%E6%99%82%E9%96%93%E3%81%AE%E8%A8%98%E9%8C%B2-%E3%82%B9%E3%83%9E%E3%83%9B%E4%BE%9D%E5%AD%98%E5%AF%BE%E7%AD%96-%E8%B3%87%E6%A0%BC%E5%AD%A6%E7%BF%92%E3%82%84%E5%8F%97%E9%A8%93%E3%81%AB/id1387759250?uo=4) |
| [日本 · 祈りの物語](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E7%A5%88%E3%82%8A%E3%81%AE%E7%89%A9%E8%AA%9E) | 未见 / 14 | 0 / 10 | 0 / 10 | [八王子・高尾山「桑都物語」日本遺産 音声ガイド](https://apps.apple.com/jp/app/%E5%85%AB%E7%8E%8B%E5%AD%90-%E9%AB%98%E5%B0%BE%E5%B1%B1-%E6%A1%91%E9%83%BD%E7%89%A9%E8%AA%9E-%E6%97%A5%E6%9C%AC%E9%81%BA%E7%94%A3-%E9%9F%B3%E5%A3%B0%E3%82%AC%E3%82%A4%E3%83%89/id1560442324?uo=4) |
| [日本 · 願い事ノート](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E9%A1%98%E3%81%84%E4%BA%8B%E3%83%8E%E3%83%BC%E3%83%88) | 未见 / 8 | 0 / 8 | 0 / 8 | [引き寄せの法則 - 願いを育てる Wish Note](https://apps.apple.com/jp/app/%E5%BC%95%E3%81%8D%E5%AF%84%E3%81%9B%E3%81%AE%E6%B3%95%E5%89%87-%E9%A1%98%E3%81%84%E3%82%92%E8%82%B2%E3%81%A6%E3%82%8B-wish-note/id6825135975?uo=4) |
| [日本 · 願いごとノート](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E9%A1%98%E3%81%84%E3%81%94%E3%81%A8%E3%83%8E%E3%83%BC%E3%83%88) | 未见 / 2 | 0 / 2 | 0 / 2 | [本音リスト - 鍵付きのやりたいことリスト・夢リスト](https://apps.apple.com/jp/app/%E6%9C%AC%E9%9F%B3%E3%83%AA%E3%82%B9%E3%83%88-%E9%8D%B5%E4%BB%98%E3%81%8D%E3%81%AE%E3%82%84%E3%82%8A%E3%81%9F%E3%81%84%E3%81%93%E3%81%A8%E3%83%AA%E3%82%B9%E3%83%88-%E5%A4%A2%E3%83%AA%E3%82%B9%E3%83%88/id6834115072?uo=4) |
| [日本 · 願掛け](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E9%A1%98%E6%8E%9B%E3%81%91) | 未见 / 19 | 2 / 10 | 0 / 10 | [だるま目標管理](https://apps.apple.com/jp/app/%E3%81%A0%E3%82%8B%E3%81%BE%E7%9B%AE%E6%A8%99%E7%AE%A1%E7%90%86/id6823175537?uo=4) |
| [日本 · 折り鶴](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E6%8A%98%E3%82%8A%E9%B6%B4) | 19 / 42 | 2 / 10 | 2 / 10 | [折り紙ガイドブック- ステップバイステップ](https://apps.apple.com/jp/app/%E6%8A%98%E3%82%8A%E7%B4%99%E3%82%AC%E3%82%A4%E3%83%89%E3%83%96%E3%83%83%E3%82%AF-%E3%82%B9%E3%83%86%E3%83%83%E3%83%97%E3%83%90%E3%82%A4%E3%82%B9%E3%83%86%E3%83%83%E3%83%97/id1587089067?uo=4) |
| [日本 · 風鈴](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E9%A2%A8%E9%88%B4) | 36 / 43 | 1 / 10 | 3 / 10 | [AI 風鈴 by meditone®](https://apps.apple.com/jp/app/ai-%E9%A2%A8%E9%88%B4-by-meditone/id1130857950?uo=4) |
| [日本 · 木魚](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E6%9C%A8%E9%AD%9A) | 未见 / 50 | 8 / 10 | 0 / 10 | [木魚 - もくぎょ](https://apps.apple.com/jp/app/%E6%9C%A8%E9%AD%9A-%E3%82%82%E3%81%8F%E3%81%8E%E3%82%87/id1522144157?uo=4) |
| [日本 · 木魚の音](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E6%9C%A8%E9%AD%9A%E3%81%AE%E9%9F%B3) | 未见 / 50 | 1 / 10 | 0 / 10 | [木魚 - 木魚の音・叩く・仏教・ストレス解消](https://apps.apple.com/jp/app/%E6%9C%A8%E9%AD%9A-%E6%9C%A8%E9%AD%9A%E3%81%AE%E9%9F%B3-%E5%8F%A9%E3%81%8F-%E4%BB%8F%E6%95%99-%E3%82%B9%E3%83%88%E3%83%AC%E3%82%B9%E8%A7%A3%E6%B6%88/id6816836079?uo=4) |
| [日本 · 七夕の短冊](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E4%B8%83%E5%A4%95%E3%81%AE%E7%9F%AD%E5%86%8A) | 未见 / 5 | 0 / 5 | 0 / 5 | [脱出ゲーム 七夕の願い わかれ道](https://apps.apple.com/jp/app/%E8%84%B1%E5%87%BA%E3%82%B2%E3%83%BC%E3%83%A0-%E4%B8%83%E5%A4%95%E3%81%AE%E9%A1%98%E3%81%84-%E3%82%8F%E3%81%8B%E3%82%8C%E9%81%93/id6748836214?uo=4) |
| [日本 · だるま](https://itunes.apple.com/search?country=jp&entity=software&limit=50&term=%E3%81%A0%E3%82%8B%E3%81%BE) | 未见 / 38 | 6 / 10 | 0 / 10 | [串かつだるま](https://apps.apple.com/jp/app/%E4%B8%B2%E3%81%8B%E3%81%A4%E3%81%A0%E3%82%8B%E3%81%BE/id1587879728?uo=4) |

## 西班牙语 · 西班牙 · es-ES

**西班牙语副标题已定为 Diario de deseos y rituales。**

> Un día, un deseo
> Diario de deseos y rituales

**关键词**　95 / 100 字节。加入 personal、intenciones、gratitud。移出 privado、sin conexión。

`personal,notas,reflexión,origami,grulla,recuerdos,tradiciones,intenciones,gratitud,propósitos`

**推广文本**

¿Para quién pedirías un deseo hoy? Haz una grulla de papel y escribe unas palabras para esa persona. Que la paz y la alegría os acompañen a ti y a los tuyos.

**详细介绍**

«Este año me gustaría ir a ver el mar con mis padres».

Primero miras los horarios de los trenes. Luego elegís un fin de semana. Y un día, por fin, estáis juntos escuchando las olas. En Un día, un deseo puedes guardar la historia de cada deseo, desde la primera idea hasta el día en que se hace realidad.

Cada día te espera un pequeño ritual en «Hoy». Dobla una grulla de papel, haz sonar una campanilla de viento o pinta el ojo de un muñeco daruma. Explora más de 90 escenas interactivas, cada una con un breve texto sobre los objetos y las costumbres que la inspiran.

En «Pequeño Mundo» puedes guardar los objetos que coleccionas. Algunos, como la grulla de papel, te sirven para pedir un deseo. Elige uno en «Deseos». Escribe lo que te gustaría que pasara y añade una nota cuando quieras. Cuando se cumpla tu deseo, vuelve para dar las gracias y contar cómo te sentiste.

No necesitas crear una cuenta. Los rituales incluidos funcionan sin conexión. Tus deseos, tus notas y tu colección se guardan en este dispositivo.

### 逐项判断

- **名称**　Un día, un deseo 保留日常感。用带逗号和不带逗号的写法搜，都能在旧版结果里看到本作。先不在名称里塞入另一组名词。
- **副标题**　diario 单查 3/5，11 月 54 分。diario personal 单查 2/5，搜到的多为通用日记。deseos 和 rituales 均为 1/5，能点出许愿和互动。按完整候选句查询，旧版在 12 项中排第 12。
- **关键词**　notas 单查 1/5，11 月为 67 分，三周为 64、64、63。保留在后台，避免让人期待通用笔记工具。origami 为 2/5，适合配合纸鹤截图。其余八个后台词均为 1/5，personal 可与副标题的 diario 搭配。
- **推广文本**　用 ¿Para quién pedirías un deseo hoy? 直接问读者。用 grulla de papel 说明动作，以 «os acompañen a ti y a los tuyos» 祝福读者和亲友。
- **详细介绍**　用西班牙本地的 elegís 和 estáis 写全家选日子的场景。写清一部分收藏品能用来许愿，随后可 añadir una nota 和 dar las gracias。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [西班牙 · un día, un deseo](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=un%20d%C3%ADa%2C%20un%20deseo) | 3 / 6 | 0 / 6 | 2 / 6 | [Discord – Juega y pasa el rato](https://apps.apple.com/es/app/discord-juega-y-pasa-el-rato/id985746746?uo=4) |
| [西班牙 · diario de deseos](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20de%20deseos) | 未见 / 48 | 0 / 10 | 1 / 10 | [Deseos. Pedidos al Universo](https://apps.apple.com/es/app/deseos-pedidos-al-universo/id1069367630?uo=4) |
| [西班牙 · diario de deseos y rituales](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20de%20deseos%20y%20rituales) | 12 / 12 | 0 / 10 | 0 / 10 | [Sigilo: Manifestar y Enfoque](https://apps.apple.com/es/app/sigilo-manifestar-y-enfoque/id6762600813?uo=4) |
| [西班牙 · diario y pequeños rituales](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20y%20peque%C3%B1os%20rituales) | 未见 / 3 | 0 / 3 | 0 / 3 | [Tracker de Hábitos · Ritual26](https://apps.apple.com/es/app/tracker-de-h%C3%A1bitos-ritual26/id6761065181?uo=4) |
| [西班牙 · diario personal](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20personal) | 未见 / 44 | 4 / 10 | 6 / 10 | [Mi diario - Diario personal](https://apps.apple.com/es/app/mi-diario-diario-personal/id1579321589?uo=4) |
| [西班牙 · lista de deseos](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=lista%20de%20deseos) | 未见 / 50 | 3 / 10 | 4 / 10 | [Listful - Lista de deseos](https://apps.apple.com/es/app/listful-lista-de-deseos/id6505107527?uo=4) |
| [西班牙 · diario de sueños](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20de%20sue%C3%B1os) | 未见 / 48 | 5 / 10 | 3 / 10 | [Oniri - Diario de Sueños](https://apps.apple.com/es/app/oniri-diario-de-sue%C3%B1os/id968737914?uo=4) |
| [西班牙 · origami diario](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=origami%20diario) | 9 / 19 | 0 / 10 | 0 / 10 | [tochofit: Diario de Gimnasio](https://apps.apple.com/es/app/tochofit-diario-de-gimnasio/id6832917842?uo=4) |
| [西班牙 · grulla de papel](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=grulla%20de%20papel) | 未见 / 19 | 0 / 10 | 0 / 10 | [Chirpfold: dobla y aletea](https://apps.apple.com/es/app/chirpfold-dobla-y-aletea/id6823893681?uo=4) |
| [西班牙 · papiroflexia](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=papiroflexia) | 未见 / 39 | 5 / 10 | 0 / 10 | [Pliegue: Origami](https://apps.apple.com/es/app/pliegue-origami/id6816939385?uo=4) |
| [西班牙 · diario privado](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20privado) | 未见 / 49 | 3 / 10 | 4 / 10 | [Diario simple - Mi diario](https://apps.apple.com/es/app/diario-simple-mi-diario/id1252208166?uo=4) |
| [西班牙 · diario sin conexión](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=diario%20sin%20conexi%C3%B3n) | 未见 / 49 | 1 / 10 | 1 / 10 | [Sudoku ▪ Clásico sin conexión](https://apps.apple.com/es/app/sudoku-cl%C3%A1sico-sin-conexi%C3%B3n/id1355673551?uo=4) |
| [西班牙 · buenos deseos](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=buenos%20deseos) | 19 / 19 | 0 / 10 | 1 / 10 | [Buenos días imágenes, tarjetas](https://apps.apple.com/es/app/buenos-d%C3%ADas-im%C3%A1genes-tarjetas/id1477444014?uo=4) |
| [西班牙 · propósitos](https://itunes.apple.com/search?country=es&entity=software&limit=50&term=prop%C3%B3sitos) | 未见 / 39 | 7 / 10 | 0 / 10 | [Propósitos Año Nuevo: Yearvana](https://apps.apple.com/es/app/prop%C3%B3sitos-a%C3%B1o-nuevo-yearvana/id6737163968?uo=4) |

## 繁体中文 · 台湾及香港 · zh-Hant

**建议繁中保留现稿，台港分别核对「木魚」和「日記」。**

> 一日一願 - 祈福物語
> 摺紙鶴、敲木魚，記錄心願，祈福平安，每天邂逅一種小儀式

**关键词**　96 / 100 字节。沿用上一稿。

`儀式感,靜心,放鬆,祈願,許願日記,聽風鈴,平安祝福,文化習俗,許願樹,舒壓`

**推广文本**

今天想為誰許個願？摺一隻紙鶴，把想說的話寫下來。願你和你牽掛的人，都平安喜樂。

**详细介绍**

「希望今年能陪爸媽去看海。」

後來，你查了車次，約好了時間，終於和爸媽一起聽見了海浪聲。《一日一願》讓你把這些小小的進展，記在同一個心願裡。

「今日」每天帶來一個小儀式。輕敲木魚、聽風鈴，或跟著畫面動手摺紙。90 多個互動場景各有一段介紹，想多了解眼前的物件和習俗，隨時可以點開來讀。

把收下的小物放進「小天地」。在「心願」裡，選一件能寄託心願的小物，像是親手摺的紙鶴。寫下願望，之後隨時都能回來記一筆。心願實現時，還可以回來還願，留下當下的心情。

免註冊，內建儀式可離線體驗。心願、進度和收藏都儲存在這部裝置上。

### 逐项判断

- **名称**　沿用「一日一願 - 祈福物語」。相同输入「一日一願」在香港返回 14 项，本作排第 4，台湾 38 项中未见本作。两地共用文案，复查时单列结果。
- **副标题**　两个店面「日記」单查都是 4/5，月榜台湾 66、香港 58。「許願日記」均为 1/5，已在后台。原句保留和简中一致的「記錄心願」及「祈福平安」，先用截图展示心愿的补记。
- **关键词**　「木魚」「舒壓」「解壓」在台湾月榜分别为 54、52、55，香港未列出，单查均为 1/5。保留副标题里的「敲木魚」，后台保留「舒壓」和「許願日記」。
- **推广文本**　保留「願你和你牽掛的人，都平安喜樂」。
- **详细介绍**　把看海心愿独立出来，改用「回來記一筆」呼应实际按钮，明确可寄托心愿的小物。

**备选**　摺紙鶴、敲木魚，寫下許願日記，每天體驗不同的祈福儀式。这一版更突出写日记。台港两地均未显示整句热度优势。「許願日記」已在后台，保留原句能兼顾祝福和每天的小仪式。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [台湾 · 一日一願](https://itunes.apple.com/search?country=tw&entity=software&limit=50&term=%E4%B8%80%E6%97%A5%E4%B8%80%E9%A1%98) | 未见 / 38 | 0 / 10 | 7 / 10 | [聖鬥士星矢：正義傳說](https://apps.apple.com/tw/app/%E8%81%96%E9%AC%A5%E5%A3%AB%E6%98%9F%E7%9F%A2-%E6%AD%A3%E7%BE%A9%E5%82%B3%E8%AA%AA/id1523412508?uo=4) |
| [香港 · 一日一願](https://itunes.apple.com/search?country=hk&entity=software&limit=50&term=%E4%B8%80%E6%97%A5%E4%B8%80%E9%A1%98) | 4 / 14 | 0 / 10 | 0 / 10 | [Winston: 遊戲追蹤器](https://apps.apple.com/hk/app/winston-%E9%81%8A%E6%88%B2%E8%BF%BD%E8%B9%A4%E5%99%A8/id6759166955?uo=4) |
| [台湾 · 祈福物語](https://itunes.apple.com/search?country=tw&entity=software&limit=50&term=%E7%A5%88%E7%A6%8F%E7%89%A9%E8%AA%9E) | 空样本 | — | — | — |
| [香港 · 祈福物語](https://itunes.apple.com/search?country=hk&entity=software&limit=50&term=%E7%A5%88%E7%A6%8F%E7%89%A9%E8%AA%9E) | 空样本 | — | — | — |
| [台湾 · 許願日記](https://itunes.apple.com/search?country=tw&entity=software&limit=50&term=%E8%A8%B1%E9%A1%98%E6%97%A5%E8%A8%98) | 未见 / 46 | 0 / 10 | 0 / 10 | [每日吸引力法則 - 顯化願望的正能量肯定語日記與許願清單](https://apps.apple.com/tw/app/%E6%AF%8F%E6%97%A5%E5%90%B8%E5%BC%95%E5%8A%9B%E6%B3%95%E5%89%87-%E9%A1%AF%E5%8C%96%E9%A1%98%E6%9C%9B%E7%9A%84%E6%AD%A3%E8%83%BD%E9%87%8F%E8%82%AF%E5%AE%9A%E8%AA%9E%E6%97%A5%E8%A8%98%E8%88%87%E8%A8%B1%E9%A1%98%E6%B8%85%E5%96%AE/id841157677?uo=4) |
| [香港 · 許願日記](https://itunes.apple.com/search?country=hk&entity=software&limit=50&term=%E8%A8%B1%E9%A1%98%E6%97%A5%E8%A8%98) | 未见 / 43 | 0 / 10 | 0 / 10 | [每日吸引力法則 - 顯化願望的正能量肯定語日記與許願清單](https://apps.apple.com/hk/app/%E6%AF%8F%E6%97%A5%E5%90%B8%E5%BC%95%E5%8A%9B%E6%B3%95%E5%89%87-%E9%A1%AF%E5%8C%96%E9%A1%98%E6%9C%9B%E7%9A%84%E6%AD%A3%E8%83%BD%E9%87%8F%E8%82%AF%E5%AE%9A%E8%AA%9E%E6%97%A5%E8%A8%98%E8%88%87%E8%A8%B1%E9%A1%98%E6%B8%85%E5%96%AE/id841157677?uo=4) |

## 韩语 · 韩国 · ko

**建议保留韩语副标题，用「소원 일기」说明能记录愿望。**

> 하루 한 소원
> 종이학을 접고 오늘의 바람을 적는 소원 일기

**关键词**　85 / 100 字节。加入 기록장。移出 목탁 소리。

`다이어리,종이접기,풍경 소리,기념품,오프라인,소망노트,기록장`

**推广文本**

오늘은 누구를 위해 소원을 빌고 싶나요? 종이학 한 마리를 접고 전하고 싶은 말을 적어 보세요. 당신과 소중한 사람들이 늘 평안하고 행복하길 바라요.

**详细介绍**

“올해는 부모님과 함께 바다를 보러 가고 싶어요.”

기차 시간을 알아본 날, 함께 떠날 날짜를 정한 날, 드디어 나란히 앉아 파도 소리를 들은 날. ‘하루 한 소원’에서는 하나의 소원에 그동안의 이야기를 차곡차곡 기록할 수 있어요.

‘오늘’을 열면 매일 하나씩 작은 의식을 만날 수 있어요. 종이학을 접거나 풍경 소리에 귀를 기울여 보세요. 목어를 가볍게 두드려도 좋아요. 90가지가 넘는 체험마다 등장하는 물건과 풍습에 얽힌 짧은 이야기도 준비했어요.

모은 기념품은 ‘나만의 공간’에 간직하세요. ‘소원’에서는 종이학처럼 소원을 담을 수 있는 기념품을 골라 바라는 일을 적고, 언제든 그 뒤의 이야기를 덧붙일 수 있어요. 소원이 이루어진 날에는 감사의 마음을 전하고 그날의 기분도 남겨 보세요.

회원 가입이 필요 없어요. 앱에 담긴 체험은 오프라인에서도 즐길 수 있어요. 소원과 기록, 모은 기념품은 이 기기에 저장돼요.

### 逐项判断

- **名称**　「하루 한 소원」短而直接，沿用「一天一个愿望」的意思。
- **副标题**　「일기」单查 3/5，月榜 70，归在生活类。原句能把折纸鹤和写下愿望连起来。「마음」单查 4/5，月榜 71，归在社交类。「힐링」月榜 60，归在游戏类，均不作为主要卖点。
- **关键词**　「다이어리」3/5、月榜 64，建议保留。「오프라인」2/5，关联离线游戏。其余五个后台词均为 1/5。「일기장」3/5、月榜 61，可与「기록장」做替换测试。
- **推广文本**　保留亲切的问句和祝福，使用礼貌的 해요 体。
- **详细介绍**　把看海故事分行，沿用「나만의 공간」与「소원」，明确愿望实现后能表达感谢。

**备选**　종이학을 접고 풍경을 울리는 나만의 소원 일기。这句多举一个风铃互动，但少了明确的「写下」动作。两句单查均为 1/5，建议保留现稿，用第二张图展示风铃。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [韩国 · 하루 한 소원](https://itunes.apple.com/search?country=kr&entity=software&limit=50&term=%ED%95%98%EB%A3%A8%20%ED%95%9C%20%EC%86%8C%EC%9B%90) | 5 / 5 | 0 / 5 | 0 / 5 | [소원연등](https://apps.apple.com/kr/app/%EC%86%8C%EC%9B%90%EC%97%B0%EB%93%B1/id6839991004?uo=4) |
| [韩国 · 소원 일기](https://itunes.apple.com/search?country=kr&entity=software&limit=50&term=%EC%86%8C%EC%9B%90%20%EC%9D%BC%EA%B8%B0) | 未见 / 50 | 0 / 10 | 1 / 10 | [기리고](https://apps.apple.com/kr/app/%EA%B8%B0%EB%A6%AC%EA%B3%A0/id6749406672?uo=4) |
| [韩国 · 종이학](https://itunes.apple.com/search?country=kr&entity=software&limit=50&term=%EC%A2%85%EC%9D%B4%ED%95%99) | 14 / 15 | 3 / 10 | 0 / 10 | [천 마리 학 - 종이학 접기](https://apps.apple.com/kr/app/%EC%B2%9C-%EB%A7%88%EB%A6%AC-%ED%95%99-%EC%A2%85%EC%9D%B4%ED%95%99-%EC%A0%91%EA%B8%B0/id6835943217?uo=4) |
| [韩国 · 목어](https://itunes.apple.com/search?country=kr&entity=software&limit=50&term=%EB%AA%A9%EC%96%B4) | 未见 / 33 | 10 / 10 | 0 / 10 | [목어 - 나무 물고기](https://apps.apple.com/kr/app/%EB%AA%A9%EC%96%B4-%EB%82%98%EB%AC%B4-%EB%AC%BC%EA%B3%A0%EA%B8%B0/id1522144157?uo=4) |
| [韩国 · 목탁](https://itunes.apple.com/search?country=kr&entity=software&limit=50&term=%EB%AA%A9%ED%83%81) | 未见 / 49 | 6 / 10 | 1 / 10 | [석가머니 - 운 모으는 부처](https://apps.apple.com/kr/app/%EC%84%9D%EA%B0%80%EB%A8%B8%EB%8B%88-%EC%9A%B4-%EB%AA%A8%EC%9C%BC%EB%8A%94-%EB%B6%80%EC%B2%98/id6778568911?uo=4) |
| [韩国 · 풍경 소리](https://itunes.apple.com/search?country=kr&entity=software&limit=50&term=%ED%92%8D%EA%B2%BD%20%EC%86%8C%EB%A6%AC) | 34 / 37 | 0 / 10 | 0 / 10 | [Wildfulness 2 - 편안한 자연 소리](https://apps.apple.com/kr/app/wildfulness-2-%ED%8E%B8%EC%95%88%ED%95%9C-%EC%9E%90%EC%97%B0-%EC%86%8C%EB%A6%AC/id1173056260?uo=4) |

## 葡萄牙语 · 巴西 · pt-BR

**建议保留 Diário de desejos e rituais，正文使用规范重音。**

> Um dia, um desejo
> Diário de desejos e rituais

**关键词**　84 / 100 字节。沿用上一稿。

`pessoal,anotações,intenções,reflexão,origami,tsuru,lembranças,costumes,offline`

**推广文本**

Para quem vai o seu desejo de hoje? Dobre um tsuru de papel e escreva o que gostaria de dizer. Que você e as pessoas que você ama tenham paz e alegria.

**详细介绍**

“Este ano quero levar meus pais para ver o mar.”

Você pesquisa os horários do trem, combina uma data com eles e, um dia, lá estão vocês ouvindo as ondas. Com Um dia, um desejo, dá para guardar a história de cada desejo, passo a passo.

Em “Hoje”, você encontra um pequeno ritual por dia. Dobre um tsuru de papel, toque um sino de vento ou pinte o olho de um boneco daruma. São mais de 90 cenas interativas, cada uma com um texto curto sobre os objetos ou costumes que aparecem nela.

Guarde suas lembranças no “Pequeno Mundo”. Em “Desejos”, escolha um objeto que possa receber um pedido, como o tsuru. Escreva o que deseja e acrescente uma nota sempre que quiser. Quando seu desejo se realizar, volte para agradecer e contar como se sentiu.

Não precisa criar uma conta. Os rituais incluídos funcionam offline. Seus desejos, suas anotações e sua coleção ficam neste aparelho.

### 逐项判断

- **名称**　使用 Um dia, um desejo。
- **副标题**　diário 单查 1/5，无重音的 diario 为 3/5，月榜 59。二者分开记录。原句保留正确拼写，既能表达记录愿望，又能说明每天有互动。
- **关键词**　offline 单查 3/5，月榜 62，归在娱乐类，关联离线游戏及音乐。origami 单查 2/5，其余七个后台词均为 1/5。暂不把折纸作为主打功能。
- **推广文本**　以 Para quem vai o seu desejo de hoje? 开场。祝福对象用 você 和 as pessoas que você ama。
- **详细介绍**　用巴西常见的 você、vocês 和 Não precisa criar uma conta，将还愿写成 voltar para agradecer。

**备选**　Diário pessoal de desejos。这句增加了「个人」的含义，却删掉了 rituais。两句均为 1/5，建议保留原来的两项用途。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [巴西 · um dia um desejo](https://itunes.apple.com/search?country=br&entity=software&limit=50&term=um%20dia%20um%20desejo) | 2 / 6 | 0 / 6 | 0 / 6 | [Molduras de fotos e cartões](https://apps.apple.com/br/app/molduras-de-fotos-e-cart%C3%B5es/id1167487056?uo=4) |
| [巴西 · diário de desejos](https://itunes.apple.com/search?country=br&entity=software&limit=50&term=di%C3%A1rio%20de%20desejos) | 未见 / 49 | 0 / 10 | 0 / 10 | [Neelo: Diário de Leitura](https://apps.apple.com/br/app/neelo-di%C3%A1rio-de-leitura/id6833542050?uo=4) |
| [巴西 · diário pessoal](https://itunes.apple.com/search?country=br&entity=software&limit=50&term=di%C3%A1rio%20pessoal) | 未见 / 47 | 3 / 10 | 6 / 10 | [Meu Diário de Senhas, Journal](https://apps.apple.com/br/app/meu-di%C3%A1rio-de-senhas-journal/id1605113008?uo=4) |
| [巴西 · lista de desejos](https://itunes.apple.com/search?country=br&entity=software&limit=50&term=lista%20de%20desejos) | 未见 / 46 | 6 / 10 | 3 / 10 | [Listful - Lista de desejos](https://apps.apple.com/br/app/listful-lista-de-desejos/id6505107527?uo=4) |
| [巴西 · tsuru](https://itunes.apple.com/search?country=br&entity=software&limit=50&term=tsuru) | 33 / 35 | 7 / 10 | 0 / 10 | [Tsuru Sushi Asian Cuisine](https://apps.apple.com/br/app/tsuru-sushi-asian-cuisine/id6751061572?uo=4) |

## 法语 · 法国 · fr-FR

**建议改用 Journal de souhaits et rituels，突出心愿日记。**

> Un jour, un vœu
> Carnet de vœux et rituels

**关键词**　97 / 100 字节。沿用上一稿。

`journal,personnel,souhaits,intentions,notes,origami,grue,carillon,souvenirs,traditions,hors ligne`

**推广文本**

Pour qui aimeriez-vous faire un vœu aujourd’hui ? Pliez une grue en papier et écrivez ce qui vous tient à cœur. Paix et joie à vous et à vos proches.

**详细介绍**

« Cette année, j’aimerais aller voir la mer avec mes parents. »

Vous consultez les horaires des trains, vous choisissez une date ensemble et un jour, vous voilà côte à côte à écouter les vagues. Avec Un jour, un vœu, gardez une trace de chaque petite étape qui vous rapproche de votre vœu.

Dans « Aujourd’hui », un petit rituel vous attend chaque jour. Pliez une grue en papier, faites tinter une clochette à vent ou peignez l’œil d’une figurine daruma. Explorez plus de 90 scènes interactives. Un court texte accompagne chacune d’elles pour vous faire découvrir un objet ou une coutume.

Gardez vos souvenirs dans « Petit Monde ». Dans « Vœux », choisissez un objet auquel confier un vœu, comme la grue en papier. Écrivez ce que vous souhaitez et ajoutez une note quand vous le voulez. Le jour où votre vœu se réalise, revenez exprimer votre gratitude et raconter ce que vous avez ressenti.

Aucun compte nécessaire. Les rituels inclus sont accessibles hors ligne. Vos vœux, vos notes et votre collection restent sur cet appareil.

### 逐项判断

- **名称**　保留 Un jour, un vœu 和合字 œ。
- **副标题**　journal 单查 3/5，月榜 59，carnet 单查 1/5，未列入月榜。carnet de vœux 的公开样本共六项，前三项有两款标题写着 cartes de vœux，容易联想到贺卡。
- **关键词**　若采用新版，后台可移出 journal、souhaits，保留 carnet、vœux 的覆盖。notes 单查 4/5、月榜 65，适合留在后台。journal intime 单查 3/5，可考虑补充 intime，但不用它承诺隐私锁。
- **推广文本**　保留 vous 的语气，以 Paix et joie à vous et à vos proches 为祝福。
- **详细介绍**　句子缩短，使用界面中的「Petit Monde」「Vœux」，以 exprimer votre gratitude 说明还愿。

**备选**　Journal de souhaits et rituels。新句的意思是「心愿日记与仪式」。名称保留 vœu，副标题用 souhaits 对应个人心愿。原句和新句整句均为 1/5，无法据此判断下载量。

### 公开结果抽查

| 店面与查询 | 旧版位置 / 返回数 | 前十标题含原词 | 前十有千条评分 | 首项举例 |
| --- | ---: | ---: | ---: | --- |
| [法国 · un jour un vœu](https://itunes.apple.com/search?country=fr&entity=software&limit=50&term=un%20jour%20un%20v%C5%93u) | 未见 / 2 | 0 / 2 | 0 / 2 | [TimeWishes](https://apps.apple.com/fr/app/timewishes/id6810995162?uo=4) |
| [法国 · carnet de vœux](https://itunes.apple.com/search?country=fr&entity=software&limit=50&term=carnet%20de%20v%C5%93ux) | 6 / 6 | 0 / 6 | 0 / 6 | [Cardkeeper – Cartes de Vœux](https://apps.apple.com/fr/app/cardkeeper-cartes-de-v%C5%93ux/id6755940096?uo=4) |
| [法国 · carnet de voeux](https://itunes.apple.com/search?country=fr&entity=software&limit=50&term=carnet%20de%20voeux) | 6 / 6 | 0 / 6 | 0 / 6 | [Cardkeeper – Cartes de Vœux](https://apps.apple.com/fr/app/cardkeeper-cartes-de-v%C5%93ux/id6755940096?uo=4) |
| [法国 · journal de souhaits](https://itunes.apple.com/search?country=fr&entity=software&limit=50&term=journal%20de%20souhaits) | 未见 / 37 | 0 / 10 | 0 / 10 | [DoBefore: Mes Objectifs](https://apps.apple.com/fr/app/dobefore-mes-objectifs/id6778827659?uo=4) |
| [法国 · vœux](https://itunes.apple.com/search?country=fr&entity=software&limit=50&term=v%C5%93ux) | 未见 / 47 | 8 / 10 | 0 / 10 | [Wisherful – Listes de vœux](https://apps.apple.com/fr/app/wisherful-listes-de-v%C5%93ux/id6794824368?uo=4) |
| [法国 · rituels](https://itunes.apple.com/search?country=fr&entity=software&limit=50&term=rituels) | 未见 / 50 | 4 / 10 | 4 / 10 | [Rituals Corps et maison](https://apps.apple.com/fr/app/rituals-corps-et-maison/id1424241203?uo=4) |
