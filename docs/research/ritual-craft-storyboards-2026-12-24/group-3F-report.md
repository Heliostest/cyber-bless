# 并行组 3F 分镜稿包产出报告

完成日期：2026-12-25（UTC+8）｜输出根目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **完成数**：**4 / 4**（本组 4 个场景文件夹、四项交付件与真实参考图均齐全，全部图片经 `file` 命令校验为有效 JPEG 图像，并逐张人工目检确认无 HTML 误存、无水印、无 AI 假图且贴合对应步骤）
- **参考图总数**：**25 张**（`gold-leaf-gilding` 6 张、`european-stained-glass` 6 张、`metal-repousse-relief` 6 张、`japanese-yosegi` 7 张）
- **仓库约束核验**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文标题 | 分镜步数 | 参考图数量 | 交付件核验 |
|---|---|---:|---:|---|
| `gold-leaf-gilding` | 竹镊贴金 | 4 步（含静看完成） | 6 张（6 JPEG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |
| `european-stained-glass` | 彩玻焊光 | 4 步（含静看完成） | 6 张（6 JPEG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |
| `metal-repousse-relief` | 铜箔压纹 | 4 步（含静看完成） | 6 张（6 JPEG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |
| `japanese-yosegi` | 寄木刨片 | 4 步（含静看完成） | 7 张（7 JPEG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |

---

## 二、缺图 / 未核实项与工艺边界说明

本组 **4 个场景均已达到并超过“每场景至少 2 张可用参考图”的标准**，以下如实记录细分步骤的视觉缺口、分辨率说明以及后续 3D 开发需注意的工艺与文化边界：

1. **`gold-leaf-gilding`（竹镊贴金）**
   - 已完整覆盖深黑漆木板箔下漆备板（`01`）、竹镊凌空轻托薄金箔（`02`）、竹镊向深黑漆板铺贴金箔（`03`）、极软毛刷拂落多余金屑（`04`）、正方纯金箔与竹镊俯拍（`05`）及金泽贴金黑漆器成品（`06`）。
   - **细分缺口**：步骤 1「执宽扁刷往黑漆方牌表面直接刷涂透明贴金胶」的无水印高清单张特写未在开放源中取得（金箔屋さくだ `trial05.jpg` 仅 `230×153 px`，冨田工藝 `flow-img3-03.jpg` 带 `(C)冨田工藝` 版权字样，Woodworkers Institute `013_WCAR_205-3.jpg` 画面含商业胶瓶标签且为巴洛克雕花木线）；当前步骤 1 采用日本山村金箔箔押工坊黑漆木板拭匀备板实拍 `01-lacquer-board-prep.jpg`（`716×458 px`），后续 3D 美术可结合扁平宽刷在黑漆面薄涂半哑微黏透明胶层的视觉语言表现。
   - **文化边界**：如实说明捶打金箔与贴金工艺见于东亚（如日本金泽）与欧洲多地传统；应用聚焦柔和、屏息慢手的贴金动作体验，省略真实传统漆艺的漫长荫室固化与多道下地工序，不附会宗教或开运功效。

2. **`european-stained-glass`（彩玻焊光）**
   - 全部 6 张参考图均来自 Wikimedia Commons 公开图像（宽 `1280 px`），完整覆盖铅条槽框嵌装彩色玻璃与马蹄钉定位（`01`）、电烙焊笔沿金属接缝滑焊（`02`）、工坊匠人封焊几何铅条接点（`03`）、逆光铅槽气泡琥珀玻璃与银亮焊点微距（`04`）以及纯几何铅条彩窗迎光透彩成品（`05`、`06`）。
   - **细分缺口与技法对照**：步骤 3「竖立小型桌面彩窗迎向斜射日光并在木质桌面投出斑斓彩色投影」的单一桌面小品实拍未在无水印开放源中直接获得；当前以法国工坊铅条彩窗（`05`，含琥珀/翠绿/海蓝透光色块）与 1912 年苏博蒂察市政厅纯几何彩窗（`06`）作为透光质感与铅条构图参考。另步骤 2 中 `02-soldering-iron-along-seams.jpg` 展示的是铜箔包边连续走焊，而 `03`、`04` 为传统 H 形铅条接点焊接——`intro.md` 已如实区分传统铅条法与近代铜箔法两种工艺。
   - **文化边界**：采用原创几何与自然曲线彩玻窗格，不复刻特定教堂宗教圣像。

3. **`metal-repousse-relief`（铜箔压纹）**
   - 已完整覆盖薄铜箔覆于深色软垫上以圆头压笔推压（`01`）、压好浮雕的薄黄铜箔与圆珠压笔俯拍（`02`）、背面顶凸成形后翻看正面柔和鼓面（`03`）、正面修边后的立体黄铜浮雕高光反差（`04`）、传统金属正面修凿（Chasing）匠人工作坊实拍（`05`）以及深色底面圆形铜浮雕成品光影（`06`）。
   - **细分缺口与分辨率说明**：`01-stylus-embossing-foil-soft-pad.jpg` 分辨率为 `500×400 px`，但极清晰地展示了薄铜箔、黑色氯丁橡胶软垫与圆头压笔三要素组合；步骤 2/3 中 `02` 与 `04` 展示的薄黄铜箔剪裁成了人偶剪影，本场景 3D 器物仍保持完整方形/圆形薄黄铜片配原创太阳与叶瓣浮雕（成品体量与侧光浮雕感可重点参照 `06-finished-copper-repousse-medallion.jpg`，`1600×1332 px`）。
   - **与既有场景区分**：已只读核对既有场景 `purepecha-copper-bowl`（墨西哥米却肯铜碗器身锤打与擦拭抛光）；本场严格聚焦跨地域（欧洲、西亚、美洲及多地）薄铜片软垫压纹的正反两面「背面推压顶凸（Repoussé）→ 翻面 → 正面修边收廓（Chasing）」浮雕手感，采用原创太阳与叶瓣构图，不宣称特定宗教护符功效。

4. **`japanese-yosegi`（寄木刨片）**
   - 已完整覆盖无染色多色天然原木板材色阶（`01`）、手工拼合麻叶几何细木条（`02`）、大寄压紧成形的厚实「种板」（`03`）、双手执大木刨平稳拉出纸般轻薄卷曲「ヅク」花纹木片（`04`、`05`）、薄花纹木片平整贴覆素木小盒（`06`）以及箱根寄木细工贴片小盒成品（`07`）。
   - **分辨率说明**：来自箱根本间寄木美术馆官方工序页的两张关键实拍 `04-planing-zuku-with-large-kanna.jpg` 与 `06-pasting-zuku-onto-wooden-box.jpg` 为官网原图尺寸 `400×300 px`，构图和动作（大刨吐出成卷彩色薄片、双手将薄片覆贴木盒）极具权威参考价值；细节木纹与大刨结构可同步参照同场景高分辨率实拍 `01`、`02`、`03`、`05`、`07`（均为 `1000 px` 宽）。
   - **与既有场景区分与工艺边界**：已核对批次 2 场景 `japanese-kanna-planing`（单一桧木方料三道精刨薄透白木花）；本场聚焦箱根寄木细工独有的「无染色多色原木拼块成种板 → 一刨卷出彩色几何薄木片（ヅク）→ 贴覆素木小盒」完整链路。真实工序中种板需经多次胶合、棉绳捆扎阴干，且刨出的薄木片常需熨斗展平与背面裱和纸加固，本场景为交互流畅作合理简化，文案已客观说明。

---

## 三、搜过但失败或弃用的来源记录

| 目标场景 | 尝试访问的来源 / URL | 失败或弃用原因 | 替代采用来源 |
|---|---|---|---|
| `gold-leaf-gilding` | `https://visitkanazawa.jp/en/activities/detail_103.html` | HTTP 404 Not Found | 同站有效深度报道 `detail_377.html` 与 `detail_286.html`（`1320×880 px`） |
| `gold-leaf-gilding` | `https://www.japan.travel/en/japan-magazine/2103_kanazawa-gold-leaf-an-art-passed-down-through-generations/`、`https://www.k-katani.com/archives/1206`、`https://www.gomei.ne.jp/column/7961/`、`https://www.gildingstudio.com/an-historical-narrative` | 静态页面抓取未返回正文工序照片直链（0 imgs） | `visitkanazawa.jp` + `yamamura-goldleaf.com/ourwork.html` |
| `gold-leaf-gilding` | `https://note.com/orientarisu/n/n414c373b3961`（`assets.st-note.com` 配图） | 直链下载返回 HTTP 403 Forbidden | `yamamura-goldleaf.com/ourwork.html` 与 `visitkanazawa.jp` |
| `gold-leaf-gilding` | `https://goldleaf-sakuda.jp/trial/`（`trial05.jpg`–`trial09.jpg`）、`https://enkanazawa.hakuichi.co.jp/experience/`（`s1_process3.jpg`、`s2_process2.jpg`） | 已下载核验为真实照片，但尺寸仅为 `230×153 px` 与 `300×300 px`，清晰度不足，优先弃用 | `visitkanazawa.jp`（`1320×880 px`）与 `yamamura-goldleaf.com`（`712×458 px`） |
| `gold-leaf-gilding` | `https://www.tomita-k.jp/flow-03.html`（`flow-img3-02..10.jpg`） | 已下载目检，右下角均带 `(C)冨田工藝` 文字水印，全部弃用 | `yamamura-goldleaf.com/ourwork.html` 无水印箔押工序实拍 |
| `gold-leaf-gilding` | `https://woodworkersinstitute.com/gilding/`（`013_WCAR_205-3.jpg`、`013_WCAR_205-4.jpg`） | 已下载目检，刷胶图含明显商业胶瓶标签（GEDEO）且雕花巴洛克线脚与本场深黑漆木板设定偏离，弃用 | `yamamura-goldleaf.com/ourwork.html` 深黑漆板箔押系列 |
| `european-stained-glass` | `https://www.everythingstainedglass.com/lead-came-stained-glass.html`、`https://www.everythingstainedglass.com/how-to-solder-stained-glass.html` | 原始猜测路径返回 HTTP 404（后经搜索跳转定位至 `/stained-glass-making` 与 `/stained-glass-solder`） | Wikimedia Commons 1280px 开放实拍 |
| `european-stained-glass` | `https://everythingstainedglass.com/stained-glass-making`（`leading-stained-glass.jpg` 等 3 张） | 已下载目检，画面布满教学箭头、大段英文批注与底部网址水印（`everything-stained-glass.com`），弃用 | Wikimedia Commons `Stained_glass_before_solder.jpg`、`CopperFoil_glasswork_soldering.jpg`、`Soldering.JPG` |
| `european-stained-glass` | `https://www.instructables.com/How-To-Stained-Glass/` | 静态抓取未暴露正文图直链（0 imgs） | Wikimedia Commons |
| `european-stained-glass` | `https://upload.wikimedia.org/wikipedia/commons/9/9c/Theo_van_Doesburg_Leaded_Glass_Composition_I.jpg` | `upload.wikimedia.org` 原图直链触发 HTTP 429 限流返回 HTML，已删除 | 改用 `thumb.wikimedia.org` 1280px 缩略直链（`Vitrail_au_plomb` 与 `Subotica_City_Hall`） |
| `european-stained-glass` | Wikimedia Commons `File:Horseshoe_nails_for_lead_came_glasswork_01.jpg`、`File:Wood_window_with_geometric_pattern_and_colorful_glass.jpg` | 已下载目检：前者仅拍四枚铁钉无玻璃面板；后者为伊朗传统木格彩玻窗（Orosi），非欧洲铅条彩窗，均弃用 | `File:Stained_glass_before_solder.jpg`、`File:Vitrail_au_plomb,_atelier_Roccella.jpg`、`File:Geometric_stained-glass_window_in_Subotica_City_Hall.jpg` |
| `metal-repousse-relief` | `https://www.instructables.com/How-to-Emboss-Metal-for-Beginners/`、`https://www.wikihow.com/Emboss-Metal` | 静态抓取未返回正文图片直链（0 imgs） | `basiccopper.com` + `thefabledthread.com` + `metal-artist-sculptor.blogspot.com` + Wikimedia Commons |
| `metal-repousse-relief` | `https://upload.wikimedia.org/wikipedia/commons/d/d5/BeatenCopper-Wheels70percent-wiki.jpg` | `upload.wikimedia.org` 触发 HTTP 429 限流返回 HTML，已删除 | `metal-artist-sculptor.blogspot.com` 高清实拍 + `File:The_copper_chaser.jpg` |
| `metal-repousse-relief` | `http://afaithfulattempt.blogspot.com/2011/08/foil-embossing-repousse.html`、`http://dianesalter.blogspot.com/2010/05/metal-embossing-tutorial-my-way.html` | 已下载目检：前者为铝箔套娃、后者为彩绘公鸡锡箔画，视觉风格与薄黄铜/红铜素雅立体浮雕不符，弃用 | `basiccopper.com` + `thefabledthread.com` + `metal-artist-sculptor.blogspot.com` |
| `metal-repousse-relief` | `http://metal-artist-sculptor.blogspot.com/2010/10/repousse-and-chasing-tutorial-copper.html`（`repousse-metal-wall-art-4.JPG`、`7.JPG`） | 已下载目检出现现代气动风锤工具，偏离手工压花氛围，未选用 | 同页纯手工阶段 `3.JPG` 与圆形浮雕成品 `15.jpg` |
| `metal-repousse-relief` | `https://elvestidor.wordpress.com/2010/03/16/repujado-en-estano/`（`tec1.jpg`、`tec2.jpg`、`buriles.jpg`） | 下载结果仅 `2–3 KB` 极低清缩略图，弃用 | `basiccopper.com` 与 `thefabledthread.com` |
| `japanese-yosegi` | `https://www.yoseki-museum.com/process/` | 猜测路径返回 HTTP 404（后经检索定位至真实页 `/yoseki-koubou/yosegi-product-process/`） | `https://www.yoseki-museum.com/yoseki-koubou/yosegi-product-process/` |
| `japanese-yosegi` | `https://yosegi.com/how-yosegi-is-made.html`、`https://kougeihin.jp/craft/0610/` | 前者静态页仅见侧栏商品图；后者工序缩略图仅 `154×116 px` 至 `214×214 px`，分辨率偏低 | `intojapanwaraku.com`（`1000×750 px` 浜松屋专访实拍）+ 本间寄木美术馆官方工序实拍 |
| `japanese-yosegi` | Wikimedia Commons `Category:Yosegi` / `Category:Hakone_yosegi-zaiku`；日文维基「箱根寄木細工」 | 分类无文件（0 files）或词条无配图（0 imgs） | `intojapanwaraku.com` + `yoseki-museum.com` |
