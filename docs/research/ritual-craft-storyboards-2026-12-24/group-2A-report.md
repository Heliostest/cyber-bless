# 并行组 2A 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**5 / 5**（全部 5 个场景文件夹及四个必需交付件 `storyboard.md`、`intro.md`、`names.md`、`references/` + `references/sources.md` 均齐全）
- **参考图核验总数**：**27 张**（全部通过 `curl` 真实下载、`file` 命令确认为有效 JPEG / WebP 图像，并逐张人工读图核验内容、构图与文化边界，零占位图、零 HTML 误存、零 AI 合成图、零商图水印）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 来源定位 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---|---:|---:|---|
| `sand-funnel-geometry` | 沙坛城（几何漏沙改编）/ 细沙成纹 | `PRODUCT_ORIGINAL` | 4 步（含静看 / 完成） | 5 张（5 JPG） | 齐全 |
| `indian-rangoli` | 兰戈利 / 门前彩粉 | 新建专卡 `indian-rangoli` | 4 步（含静看 / 完成） | 6 张（6 JPG） | 齐全 |
| `tamil-kolam` | 科拉姆 / 点阵米粉 | 新建专卡 `tamil-kolam` | 4 步（含静看 / 完成） | 5 张（4 JPG + 1 WebP） | 齐全 |
| `layered-sand-bottle` | 沙瓶画 / 彩沙入瓶 | 建议 `PRODUCT_ORIGINAL` | 4 步（含静看 / 完成） | 6 张（6 JPG） | 齐全 |
| `chokwe-sona-sand` | 索纳沙画 / 沙点连环 | 新建专卡 `chokwe-sona-sand` | 4 步（含静看 / 完成） | 5 张（5 JPG） | 齐全 |

---

## 二、缺图 / 未核实项与美术适配说明

本组 **5 个场景均无缺图**（每场景 5–6 张真实照片/原理图，均远超 ≥ 2 张最低要求并覆盖全部主要步骤与结束态）。以下细项需在后续 3D 美术、交互开发与来源专卡编写阶段知悉：

1. **`sand-funnel-geometry`（细沙成纹）严格去宗教化边界**：
   - 依据 `overall-table.md` 与任务规则，本场景定位于 `PRODUCT_ORIGINAL` 原创几何漏沙手作，绝不复刻藏传佛教坛城神像、真言、神圣构图或宗教无常法会仪轨。
   - 收录的 5 张纪实图（Frist Art Museum、Birzer Photo）已人工剔除全部含佛像主体、诵经法器与宗教仪式仪轨的镜头，仅保留几何打线、彩沙碟、细嘴金属漏管铺撒几何色带及扁刷扫平后的视觉质感参考。后续 3D 建模须使用无宗教纹饰的素雅圆形木沙台、素黄铜漏沙管与纯原创径向几何导轨。
2. **`indian-rangoli`（门前彩粉）铜碟道具与花瓣叠加参考说明**：
   - 已有史密森尼国立亚洲艺术博物馆白线轮廓 + 捏粉填充实拍（`01`、`02`）、Artxplores 彩砂颗粒捏撒微距（`03`）、暖陶地面彩粉配万寿菊花环实拍（`04`）及万寿菊花瓣与放射花瓣成品（`05`、`06`）。
   - 未额外找到无商图水印的「小铜碟整齐盛放彩粉」单独特写照；3D 制作小铜彩粉碟器型与颗粒质感时，可结合本场景 `03-hands-sprinkling-colored-sand-closeup.jpg` 颗粒微距与同组 `sand-funnel-geometry/references/02-colored-sand-bowls-filling-funnel.jpg` 的小金属彩沙碟排列比例。
3. **`tamil-kolam`（点阵米粉）步骤 1 独立点阵态与图片格式说明**：
   - `references/01-pulli-dots-and-looping-in-progress.jpg`（Sahapedia）在同一帧实拍中同时呈现了「已点好但尚未连线的整齐白米粉点阵（画面下部）」与「手捏白粉绕点拉出连续回环（画面左中部）」，足以覆盖步骤 1 与步骤 2；暂未另行下载仅含孤立点阵而无任何线条的单独照片。
   - `references/02-dawn-hand-pinching-rice-flour.webp` 为原站直下的标准 WebP 图像（911×1179，`file` 已核验为有效 RIFF Web/P 图像）。
4. **`layered-sand-bottle`（彩沙入瓶）软木塞塞紧瞬间说明**：
   - 已有自然砂岩彩沙碗与小漏斗舀沙（`01`）、波浪彩沙层瓶身（`02`）、细铁针贴瓶内壁按压拨纹双视角特写（`03`、`04`）及封口后的成品瓶（`05`、`06`），暂缺「手指按压软木塞入瓶口瞬间」的单独抓拍，美术可依据 `06-sealed-sand-bottles-wood-table.jpg` 的瓶口与木塞比例还原封口动作。
5. **`chokwe-sona-sand`（索纳沙画）文化边界与纯几何点阵范围**：
   - 收录的 4 张 UNESCO 2023 非遗名录（No. 01994）高清实拍（`02`–`05`）用于严格参考浅暖沙地指压圆点凹坑与单指划出连续沙沟的真实光影、翻边纹理与手部姿态，1 张美国数学会（AMS）专栏示意图（`01`）用于明确互质点阵一笔画的几何路径规则。
   - 场景交互与视觉严格限定于纯数学原创对称点阵，不复述任何特定氏族格言、神话故事或 Mukanda 入会传承内容；进入开发前仍须按仓库规范分别为 `indian-rangoli`、`tamil-kolam`、`chokwe-sona-sand` 补齐独立来源专卡正文核查记录（严禁错绑 `hinduism.md`、`tibetan-buddhism.md` 或 `chokwe-traditional.md` 宗教/总卡）。

---

## 三、搜过但失败或主动放弃的来源记录

| 目标场景 | 尝试访问的 URL / 来源 | 失败或放弃原因 | 替代采用来源 |
|---|---|---|---|
| `sand-funnel-geometry` | `https://en.wikipedia.org/wiki/Sand_mandala`（初次通用浏览器 UA 脚本抓取） | 返回 HTTP 429（Wikimedia 自动化策略拦截） | 改采 Frist Art Museum 与 Birzer Photo 纪实摄影 |
| `sand-funnel-geometry` | `https://archive.asia.si.edu/exhibitions/online/mandala/faq.htm` | 页面可访问（200），但为纯文字 FAQ 页，无可用照片 | Frist Art Museum + Birzer Photo |
| `sand-funnel-geometry` | `https://crowmuseum.org/mysticalartsoftibet/`（4 张展演图）与 `https://fristartmuseum.org/wp-content/uploads/msp-m4-scaled.jpg` | 已下载且清晰，但人工读图确认均展示佛教神像主体、吹号诵经法会或观众席，违背 `PRODUCT_ORIGINAL` 非宗教边界，全部主动剔除 | 仅保留 Frist `msp-m3-scaled.jpg`（外环几何漏沙特写）与 Birzer 5 张无宗教仪式/无神像工序照 |
| `sand-funnel-geometry` | `https://birzerphoto.com/wp-content/uploads/2013/01/BBP_130111_9526.jpg`、`BBP_130110_9442.jpg`、`BBP_130113_9586.jpg`、`BBP_130110_9470.jpg` | 已下载，但前 3 张画面包含明显坛城中心神像或黄帽仪式流程，`9470` 与 `9528` 动作重复，人工筛选后剔除 | 保留 `9403`、`9518`、`9528`、`9592` 四张纯几何打线、装沙、铺带与扫平照 |
| `indian-rangoli` | `https://roots.gov.sg/...`（搜索跳转页） | 代理隧道返回 HTTP 503 Service Unavailable，放弃 | Smithsonian + Wikimedia Commons + Artxplores |
| `indian-rangoli` | `https://homevista-decor.com/rangoli-designs-for-beginners/` | 静态 HTML 未内含可抓取图片直链（imgs=0），放弃 | Smithsonian + Artxplores + Wikimedia Commons |
| `indian-rangoli` | `https://education.asianart.org/wp-content/uploads/sites/6/2020/01/Making_Rangoli_Image_1.jpg` | 已下载，但人工读图为低分辨率黑白旧照（406×597）且为门前星形单色地画，不适合作为彩色兰戈利色彩参考，筛选剔除 | `01`/`02`（史密森尼 3456×2304 高清彩照）+ `06`（Commons 成品彩照） |
| `indian-rangoli` | `https://commons.wikimedia.org/wiki/File:Onam_pookalam.jpg`、`File:Diya_deepak_Diwali_rangoli_in_goa.JPG`、`File:Home_door_rangoli.jpg`、`File:Rangoli_at_Nizampet_01.JPG`、`File:Rangoli3.jpg` | 均已下载核验，但分别存在画质偏糊/灯光过曝/风格与本场景暖陶门廊彩粉+万寿菊瓣设定重叠度略低等问题，择优保留更锐利的 6 张，其余未收入 | `04-powder-rangoli-with-marigolds.jpg`、`05-finished-marigold-petal-rangoli.jpg`、`06-finished-radial-powder-rangoli.jpg` |
| `tamil-kolam` | `https://imp-art.org/...`（搜索跳转页） | 返回 HTTP 403 Forbidden，放弃 | Sahapedia + Atlas Obscura + Marius Comper + Wikimedia Commons |
| `tamil-kolam` | `https://ancientmadurai.com/easy-tamil-new-year-kolam-designs/` | 静态 HTML 无图片直链（imgs=0），放弃 | Sahapedia + Atlas Obscura |
| `tamil-kolam` | `https://www.sahapedia.org/kolam-when-hands-are-drawing`（`2013-04_Kolam_ban_3.png`） | 已下载，人工读图确认为上下带黑边的模糊视频截帧，筛选剔除 | 同站清晰的 `01-pulli-dots-and-looping-in-progress.jpg` |
| `tamil-kolam` | Atlas Obscura `IMG-20190503-WA0020.jpg`（彩色节日科拉姆含泰米尔祝词）与 Commons `File:Traditional_kolam.jpg`（含大片红褐 Kaavi 描边） | 与本场景「纯白米粉绕点连续曲线」视觉定位略有偏差，人工筛选后未收入 | 保留纯白米粉为主的 `01`–`05` 共 5 张高清实拍 |
| `layered-sand-bottle` | `https://encyclocraftsapr.com/...`（搜索跳转页） | 返回 HTTP 404 Not Found，放弃 | AFAR Magazine + Crumbs on Travel |
| `layered-sand-bottle` | `https://commons.wikimedia.org/wiki/Category:Sand_bottles` | 初次抓取返回 HTTP 429，且搜索确认 Commons 缺少约旦沙瓶漏斗/铁丝制作工序图 | AFAR Magazine（Karthika Gupta 纪实摄影）+ Crumbs on Travel 佩特拉工坊系列 |
| `layered-sand-bottle` | `https://lemonicks.com/asia/jordan/sand-art-in-jordan/`（`IMG_2431.2.jpg`、`IMG_2434.2.jpg`、`IMG_2824.2.jpg`、`IMG_2836.2.jpg`） | 均已下载，但图片角落印有作者版权水印（`© Nisha Jha`）且含博主合照，筛选剔除 | 选用无水印高清的 AFAR 3 张 + Crumbs on Travel 3 张 |
| `layered-sand-bottle` | `http://www.crumbs-on-travel.com/wp-content/gallery/sand-art-petra/img_8965.jpg` 与 `img_8967.jpg` | 已下载，但 `8965` 仅为人像侧脸无瓶具、`8967` 视角与 `8966` / AFAR `03` 重复，筛选剔除 | 保留 `8678`、`8966`、`8969` 三张不同工序实拍 |
| `chokwe-sona-sand` | `https://plus.maths.org/...`（"New designs from Africa" 搜索跳转页） | 返回 HTTP 403 Forbidden，放弃 | 美国数学会 AMS Feature Column（`01-dot-grid-single-loop-diagram.jpg`） |
| `chokwe-sona-sand` | `https://en.wikipedia.org/wiki/Lusona`（初次脚本抓 HTML） | 返回 HTTP 429；后续以合规 UA 查 API 确认词条仅含 17 世纪历史版画与 `Kalunga-lusona.jpg`，未含真实沙地实拍 | UNESCO ICH 01994 官方 2023 高清沙地实拍图库（1000px `-HUG.jpg`）+ AMS 数学示意图 |
| `chokwe-sona-sand` | `https://mathvoices.ams.org/.../Curve.jpg` 与 UNESCO `17030`/`17031`/`17034`/`17035`/`17036`/`17037` | `Curve.jpg` 为约当曲线纯概念涂鸦非点阵索纳；UNESCO 其余 6 张图与保留的 2 组「划沙进行中 + 闭合完成态」高清图（`17028`/`17029`、`17032`/`17033`）重复或边角入镜鞋尖，人工择优剔除 | 保留构图最干净、无杂物入镜的 `01`–`05` 共 5 张高清参考图 |
