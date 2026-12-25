# 并行组 2H 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**5 / 5**（全部 5 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**30 张**（29 张真实摄影 JPEG + 1 张官方工艺结构示意 PNG；全部经 `curl` 实下载、`file` 命令确认有效图像格式，并逐张人工目检核实与对应步骤一致、无 AI 合成图、无错绑器物）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `chinese-indirect-incense` | 隔火熏香 / 隔火熏香 | 4 步（含静看/完成） | 7 张（7 JPG） | 齐全 |
| `swiss-handpan` | 手碟 / 轻叩手碟 | 3 步（含静听/完成） | 5 张（5 JPG） | 齐全 |
| `japanese-kanna-planing` | 日式刨花木工 / 桧木推刨 | 4 步（含静看/完成） | 6 张（6 JPG） | 齐全 |
| `japanese-nerikiri` | 和果子练切 / 练切压瓣 | 4 步（含静赏/完成） | 5 张（5 JPG） | 齐全 |
| `japanese-kumiko-joinery` | 组子细工与榫卯 / 无钉组子 | 4 步（含静看/完成） | 7 张（6 JPG + 1 PNG） | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **5 个场景均无缺图**（每场景 5–7 张，均远高于 ≥ 2 张底线，覆盖起手器具、关键动作步骤与完成态）。以下细项需在后续 3D 美术、文案复核与专卡建档时留意：

1. **`chinese-indirect-incense`（隔火熏香）实拍香材与水印说明**：
   - `references/01`–`06`（来源：`chen-xiang.com/wenhua/475.html`）完整覆盖青瓷香炉器具、烧透红炭、埋炭入灰、戳气孔、放云母片与置香材全部真实操作流程，右下角带有极小站名角标（`沉香 chen-xiang.com`），不遮挡主体。步骤 3 实拍中放入云母片的是天然沉香小片（本场景 3D 规划为深棕合香丸，夹取放置手法与隔火慢炙态完全一致）；`references/07`（来源：`xuwenqi.com/baike/2018/1054.html`）为无角标素瓷三足小香炉完成态，供 3D 素瓷炉与压纹灰山参考（实拍为银叶隔火片，3D 请以透明薄云母片 + 深棕香丸实现）。
   - 未将日本香道（聞香/組香）专用器具混作中国隔火熏香主参考，并已剔除目检判为 AI 生成的 `teazenes.com` 图组。
2. **`swiss-handpan`（轻叩手碟）乐器类型与文化边界说明**：
   - 核图时发现 Wikimedia Commons 的 `File:Handpan.jpg` 实为切舌式钢舌鼓（steel tongue drum），并非锤锻凹陷音区手碟，已果断剔除；最终保留的 5 张均为正宗锤锻双壳手碟 / 瑞士原版 PANArt Hang 实拍，其中 `01` 精准呈现「哑光烟蓝/古铜氮化钢 + 中央凸顶 Ding + 环绕 8 个椭圆凹陷音区」结构。
   - `intro.md` 已明确写清其为 2000 年在瑞士伯尔尼发明的现代乐器，区分原始商标名 *Hang* 与通用乐器家族名 *handpan*，绝不包装成古代东方神器或附会疗愈功效。
3. **`japanese-kanna-planing`（日式刨花木工）中文标题用字建议**：
   - 为与 `_scenes.json` 及 `overall-table.md` 全表保持一致，本包 `storyboard.md` 与 `names.md` 的 `zh-Hans` / `zh-Hant` 沿用既定建议标题「桧木推刨 / 檜木推刨」。
   - **重要工艺核实**：日本传统木刨（鉋，kanna）与西式推刨相反，作业方向严格为**朝自身方向长拉**（引き鉋），本包 `storyboard.md`、`intro.md` 以及 `en/ja/ko/es/pt/fr` 译名均已如实按「拉刨 / 削刨」撰写；建议后续正式入库 i18n 前，评估是否将中文短标题微调为「**桧木拉刨**」或「**桧木刨花**」，以消除“推”字与真实手势之间的字面歧义。
4. **`japanese-nerikiri`（和果子练切）步骤图与摆盘说明**：
   - `references/01`、`03`、`04`、`05` 取自日本老字号和果子店「巌邑堂（かしあわせ）」菊花练切官方步骤实拍（`600×440` 至 `800×800` JPEG），精准覆盖粉白柔雾渐变整圆、木质三角棒（三角べら）径向压瓣、点压花心与成品菊花练切；辅以 Wikimedia Commons 高清职人执三角棒实拍（`02`，`1172×877`）。成品图 `05` 承放于深色器盘上，3D 制作时按分镜补入素白怀纸（懐紙）与细竹黑文字签（黒文字）。
5. **`japanese-kumiko-joinery`（组子细工与榫卯）东亚渊源与结构说明**：
   - 已保留 `01`（大川组子未组装半搭方槽与斜切原木零件）、`02`（六角三组手麻叶格与斜角治具）、`03`（福井县家具建具协同组合官方地组/叶组子嵌合原理图）、`04`–`05`（无钉斜切咬合微距与半成态）、`06`（六角麻叶成品）与 `07`（迎光几何木影），完整支撑 3D 六角外框与斜切卡合动效。
   - `intro.md` 如实写明无钉榫卯木作为东亚建筑与家具共享传统、日本组子细工承续其技，无宗教或玄学附会。
6. **后续开发专卡核查提醒**：
   - 进入代码开发前，仍须按仓库规范分别为 5 个场景补建各自文化来源专卡：`chinese-indirect-incense`、`swiss-handpan`、`japanese-kanna-planing`、`japanese-nerikiri`、`japanese-kumiko-joinery`。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| `chinese-indirect-incense` | `https://teazenes.com/mastering-indirect-heating-incense/`（`tz-51798-hero.jpg`、`tz-51798-fig3.jpg`） | 成功下载，但人工读图目检识别出画面具有明显 AI 生成特征（过度平滑光影、悬空感云母片与虚假失焦梅枝），依「优先真实照片、杜绝虚假图」原则剔除删除 | 改用 `chen-xiang.com/wenhua/475.html` 与 `xuwenqi.com/baike/2018/1054.html` 100% 真实操作摄影 |
| `chinese-indirect-incense` | `https://leafspirit.store/knowledge/chinese-incense-ceremony`（`ac88ac99...webp`、`281a385b...webp`） | 页面正文无步骤实拍，侧边栏商品缩略图仅 `344×344` 像素过小，放弃 | 改用 `chen-xiang.com` 与 `xuwenqi.com` 清晰步骤图 |
| `chinese-indirect-incense` | `https://www.ryoko-online.com/howtoburn` | Wix 站点静态 HTML 仅暴露 `w_97`–`w_147` 极低清模糊占位缩略图（`blur_2`），放弃 | 改用 `chen-xiang.com` 清晰步骤实拍 |
| `chinese-indirect-incense` | `https://news.gmw.cn/2023-08/25/content_36786958.htm` 与 `http://www.xinhuanet.com/edu/20231227/04524d465c1c44928bd75f36b7344489/c.html` | 光明网页面未含工艺配图（0 张），新华网页面仅含版式二维码及新闻栏配图，无隔火熏香实操图，放弃 | 改用 `chen-xiang.com` 与 `xuwenqi.com` 实拍 |
| `chinese-indirect-incense` | `https://www.xuwenqi.com/book/bentong/xiangdao/487.html`（部分配图 `xw_02`、`xw_03`、`xw_04`） | 经下载目检，裁切带米色拼图边框或分辨率较低（291×461），不如同站 `baike/2018/1054.html` 的 1080×720 素瓷炉高清实拍清晰，择优舍弃 | 保留 `xuwenqi.com/baike/2018/1054.html` 高清实拍 `07` 与 `chen-xiang.com` 成套步骤图 `01`–`06` |
| `swiss-handpan` | `https://commons.wikimedia.org/wiki/File:Handpan.jpg` | 成功下载但人工读图发现实为**钢舌鼓（steel tongue drum）**，非锤锻手碟，误标器物，剔除 | 改用 `File:Handpan_player_showing_handpan_at_cathedral,_Milan,_Italy.jpg`（清晰 1+8 凹陷音区手碟） |
| `swiss-handpan` | `https://commons.wikimedia.org/wiki/File:Bereiche_des_Hang_Balu.png`、`File:Handpan_Tuning_diagram.png` | 前者为罕见反向开口 Hang Balu 结构（中央为 Gu 音孔而非凸顶 Ding），后者为粗糙简笔画，均不符合本场景视觉与材质标准，放弃 | 改用真实摄影 `01`–`05`（覆盖正面音区、双手奏法与侧轮廓） |
| `swiss-handpan` | `https://commons.wikimedia.org/wiki/File:Musician_Drumkoon_playing_handpan_drum_at_Bredmoseg%C3%A5%C3%A5rd_in_Br%C3%B8ndbjerg.jpg`、`File:Handpan_player_at_cathedral,_Milan,_Italy.jpg`、`File:2023_-Pol%E2%80%99and%E2%80%99Rock_(038)_Handpan.jpg` | 分别为重度卡通滤镜处理照、主体极小的广场远景照与帐篷杂乱音乐节远景照，目检后剔除 | 保留清晰近景实拍 `01`–`05` |
| `japanese-kanna-planing` | `https://www.kezuroukai.us/` | 返回 `Bot Verification` 人机验证拦截页，按合规边界立即停止访问，不绕过 | 改用 `bigsandwoodworking.com/kezurou-kai-39/` 实拍报道与 Wikimedia Commons 竹中大工道具馆藏品照 |
| `japanese-kanna-planing` | `https://www.dougukan.jp/english/` 与 `https://www.dougukan.jp/content_a/kezuroukai-miki_pre-event` | 页面动态渲染未在初始 HTML 返回可直链工艺照片（0 张），放弃 | 改用 Wikimedia Commons 收录的竹中大工道具馆（神户）馆藏高清实拍 `01` |
| `japanese-kanna-planing` | `https://ichizo-hamono.com/en/articles/20261222-kanna-shavings.html` | 核验页面 `alt` 说明其配图为 3D 渲染示意图而非真实摄影，优先采用真实照片故未选用 | 改用 `bigsandwoodworking.com` 与 `brianholcombewoodworker.com` 真实摄影 |
| `japanese-nerikiri` | `https://yourwagashi.com/en/wagashi/nerikiri/` | 站内多处引用 `/ai-intro/` 路径且缺少菊花压瓣步骤实拍，放弃 | 改用老字号和果子店「巌邑堂（kashiawase.com）」官方菊花练切步骤实拍与 Wikimedia Commons 实拍 |
| `japanese-nerikiri` | `https://commons.wikimedia.org/wiki/File:Nerikiri_-_Tokyo_area_-_May_26_2020_02-23PM.jpeg`、`File:Nerikiri_(fuyo).JPG` | 前者为带标价牌的橱窗远景杂合照，后者为芙蓉（fuyo）而非菊花压瓣造型，目检后未采用 | 保留专注菊花练切与三角棒的 `01`–`05` |
| `japanese-kumiko-joinery` | `https://www.abekogyo.co.jp/...` | TLS 证书域名不匹配（`SSL: CERTIFICATE_VERIFY_FAILED`），放弃 | 改用福井县家具建具协同组合、大川木工（仁田原建具制作所）、RBT 与 Wikimedia Commons |
| `japanese-kumiko-joinery` | `https://www.instructables.com/How-to-Do-Kumiko-Woodworking-Asanoha-Pattern/` | 抓取仅返回空壳框架（0 张可提取图片），放弃 | 改用 `fukui-kagutategu.or.jp`、`okawa-mokkoufes.net` 与 `rbt.tools` |
| `japanese-kumiko-joinery` | `https://www.tanihata.co.jp/story/spirit/`（`main.jpg`） | 下载目检为含大字宣传文案与书籍封面的商业横幅图，剔除 | 改用干净无宣传字样的 `okawa-mokkoufes.net`、`fukui-kagutategu.or.jp`、`rbt.tools` 与 Commons 实拍 |
