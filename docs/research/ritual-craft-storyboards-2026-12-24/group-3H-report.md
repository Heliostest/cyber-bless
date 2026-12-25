# 并行组 3H 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**3 / 3**（全部 3 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**20 张**（全部为真实摄影或博物馆馆藏实拍 JPEG；均经 `curl` 实下载、`file` 命令确认有效图像格式，并经接触表逐张人工目检确认为真实工艺/器物实拍、无 AI 生成图、无干扰性广告横幅）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `soap-carving` | 肥皂雕刻 / 细刀削皂 | 4 步（含静看/完成） | 6 张（6 JPG） | 齐全 |
| `hand-coiled-pottery` | 泥条盘筑制陶 / 盘泥成罐 | 4 步（含静看/完成） | 7 张（7 JPG） | 齐全 |
| `japanese-whetstone-honing` | 砥石磨刀 / 水石研凿 | 4 步（含静看/完成） | 7 张（7 JPG） | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **3 个场景均满足且超出 ≥ 2 张可用真实参考图标准**（每场景 6–7 张），所有分镜步骤均有对应实拍参考图覆盖。以下细节、微小缺口及文化/工艺适配说明供后续 3D 开发与来源专卡撰写时对照留意：

1. **`soap-carving`（肥皂雕刻 / 细刀削皂）**：
   - **视觉适配与素白取向**：`01-soap-bar-and-thai-carving-knife.jpg` 画面左上角包含上色用的液体染料小瓶与画笔（为原教程末步彩绘变体所用），而本场景保持**未上色的素白乳脂肥皂块**（如 `02`–`04` 与 `06` 所示），3D 场景不引入颜料瓶，仅保留木案、浅麻布垫、素白皂块、细木柄尖头雕刀、卷曲皂屑与收尾干软毛刷。
   - **细微缺口说明**：未找到高清无水印且专门特写「方皂削棱阶段成卷薄皂屑飘落」的单一微距实拍照片；现以 `02`（削平顶面印字后起刀定心）、`03`/`04`（刀尖削瓣与散落皂片/皂屑）及 `05`（清迈夜市匠人手持小刀削瓣实拍）组合交代起刀、削屑与成花全流程。
   - **文化与历史核查**：已核实美国 1920 年代肥皂雕刻竞赛背景（1924 年起由宝洁与全国肥皂雕刻委员会发起，密尔沃基艺术学院等机构曾办展）与泰国源自果蔬雕刻（*kae sa lak*）的肥皂花传统；`intro.md` 如实并述两地脉络，不编造疗愈或祈福寓意。
2. **`hand-coiled-pottery`（泥条盘筑制陶 / 盘泥成罐）**：
   - **与 `uzbek-clay-bowl` 的明确区分**：现有 `uzbek-clay-bowl` 为快转陶轮拉坯（wheel-thrown）；本场景严格采用无快轮、纯手工盘叠泥条与指抚抹缝（可置于低矮慢转木垫辅助旋转），并延续诚实边界——止于**未施釉、未入窑烧制的素泥坯**，在分镜步骤 3–4 与 `intro.md` 中均明示未烧制状态。
   - **参考图分辨率与轻水印说明**：4 张主工序图（`01`/`03`/`04`/`05`）均为 Wikimedia Commons 1280×960 高清 CC BY 3.0 实拍（*Aufbaukeramik Wulsttechnik* 序列），清晰覆盖搓条、盘条、内壁抹缝与外壁拇指抹合；其余 3 张（`02`/`06`/`07`，来自 `thepotterywheel.com`）为 400×400–400×473 px 实拍，补足了扁圆底盘起第一圈、双手修圆罐口以及最终抹平素泥罐的完整罐形轮廓（图片边角带有极浅的原站域名文字，仅作内部造型参考）。
   - **文化边界**：筛选时已主动舍弃 Wikimedia Commons 中具明确特定原住民族群归属的成品陶罐照片（如纳瓦霍工艺品 `File:Coiled Pot by Louise Goodman.jpg`），保持跨地域通用手工制陶定位。
3. **`japanese-whetstone-honing`（砥石磨刀 / 水石研凿）**：
   - **安全与器物边界**：严格选用传统日式木工平凿（追入鑿 *oire-nomi*），避开尖刀、厨刀或剃刀等利器联想。初筛下载的 Wikimedia Commons `File:Atagoyama kanmaki henkotsu momijiyama namito nagura.png` 经核查元数据确认图中刃具为日本剃刀（*kamisori*），已果断淘汰删除并替换为木工水砥石与木托水盆实拍（`04-wet-natural-whetstone-on-basin.jpg`）。
   - **细微缺口说明**：未找到单独定格「用水勺/水壶向天然水砥石洒水瞬间」的高清公开实拍；现由 `03`（水光社原木砥石台与多块水砥石）与 `04`（水盆木架上已洒水润湿反光的天然水砥石）配合交代润石前后的干湿质感变化；步骤 2（`05`/`06`）与步骤 3–4（`07`）均为无水印高分辨率真实木工研凿与冲净镜面斜刃特写。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| `soap-carving` | `https://beavercrafttools.com/blogs/diy/how-to-carve-a-soap-flower-detailed-soap-carving-guide`（`soap-carving-1..10.webp`） | 虽成功下载 10 张（实为 JPEG 字节流），但逐张人工目检发现全部为 AI 生成图（刀具结构畸变、双手与背景呈明显合成质感），不符合真实摄影参考标准，已全部淘汰删除 | 改用 *Woodcarving Illustrated* 实拍分步教程、清迈夜市纪实实拍及 Wikimedia Commons CC 实拍 |
| `soap-carving` | `https://en.wikipedia.org/wiki/Soap_carving`（直接 HTML 抓取） | HTTP 429 Too Many Requests（触发 Wikimedia 反爬虫频控） | 通过 MediaWiki API 单次合并查询条目摘要与图片列表，并在拉大间隔后经缩略图直链获取 `File:Soap_art.jpg` |
| `soap-carving` | `https://www.instructables.com/Carved-Soap/`、`https://craftingagreenworld.com/articles/summer-craft-soap-carving-for-kids/` | 页面抓取仅得 0 张可用正文图片（受前端懒加载或页面结构限制） | 改用 `woodcarvingillustrated.com` 与 `holeinthedonut.com` |
| `soap-carving` | `https://hobbystack.net/...`（检索跳转之肥皂雕刻教程页） | 连接超时（timed out） | 同上 |
| `soap-carving` | `https://carvingplus.com/make-soap-sculpture/`（`IMG_0314-1.jpg`、`IMG_0374-2.jpg`、`ナイフ-550x365.jpg`） | 虽下载成功，但目检分别为电视节目翻拍屏、大字日文标题配图与带水印图，已淘汰删除 | 保留无水印实拍 `woodcarvingillustrated.com` 与 `holeinthedonut.com` |
| `soap-carving` | `https://blog.mam.org/2012/08/10/the-heady-appeal-of-soap-sculpture-competitions/`（`soap-sculpting.jpg`） | 实为 1930 年代密尔沃基艺术学院馆刊黑白排版页扫描（含文字排版与人像雕塑小图），作历史史实佐证留档，不选作花苞雕刻操作分镜参考图 | 仅用于核实 1920 年代美国肥皂雕刻比赛史实 |
| `hand-coiled-pottery` | `https://ancientpottery.how/how-to-make-a-coil-pot/`（`coiling.jpg`、`bonding-pinch.jpg`、`flat-pinch.jpg`、`compression-pinch.jpg`、`scrape.jpg`） | 虽下载成功，但画面左上角均压印粗大黑色英文标题横幅（如 `BONDING PINCH`、`SCRAPING`），影响画面纯净度，已淘汰删除 | 改用 Wikimedia Commons 无文字 CC BY 3.0 实拍序列 `Aufbaukeramik_Wulsttechnik` 与 `thepotterywheel.com` |
| `hand-coiled-pottery` | `https://potterings.com/...`（检索跳转之盘泥教程页） | HTTP 403 Forbidden | 改用 Wikimedia Commons 与 `thepotterywheel.com` |
| `hand-coiled-pottery` | `https://juliannakunstler.com/...`（检索跳转之陶艺教学页） | SSL 握手异常（`SSL: UNEXPECTED_EOF_WHILE_READING`） | 同上 |
| `hand-coiled-pottery` | `https://laralooceramics.co.uk/blogs/journal/coil-building-pottery` 与 `https://www.tate.org.uk/art/artists/sir-grayson-perry-cbe-ra-4657/how-make-pot-grayson-perry` | 下载目检发现前者页面图片均为烧成盘碟成品、后者抓取到的图片为美术馆展讯缩略图，均未展现盘泥抹缝步骤，已淘汰删除 | 同上 |
| `hand-coiled-pottery` | `https://commons.wikimedia.org/wiki/File:Coiled_Pot_by_Louise_Goodman.jpg` | 属纳瓦霍（Navajo）艺术家的已烧制松脂陶罐，为避免文化归属混淆及保持跨地域通用未烧素坯定位，主动放弃采用 | 采用中立工坊实拍图 |
| `hand-coiled-pottery` & `japanese-whetstone-honing` | `https://commons.wikimedia.org/w/api.php`（短间隔连续查询时） | 偶发 HTTP 429 Too Many Requests（代理出口触发 Wikimedia 速率限制） | 改为单次合并 `titles=...&prop=imageinfo` 批量请求并在图片下载间加入间隔后全部成功获取 |
| `japanese-whetstone-honing` | `https://commons.wikimedia.org/wiki/File:Atagoyama_kanmaki_henkotsu_momijiyama_namito_nagura.png` | 虽下载成功（1280×720 PNG），但核对 Commons 描述确认为日本剃刀（*kamisori*）而非木工平凿，违反「仅呈现木工平凿、避开利器联想」边界，已删除替换 | 替换为 `diyjapanesejoinery.com` 湿润天然水砥石木托水盆实拍 |
| `japanese-whetstone-honing` | `https://www.fine-tools.com/blog/how-to-sharpen-japanese-chisels`（`scharf30..33.jpg.webp`） | 经 `file` 校验为 99×111 至 129×87 px 极小缩略图（仅 1.1–1.4 KB），细节不足，已淘汰删除 | 改用京都水光社（`suikoushya.com`）2448–3000 px 原图与 `covingtonandsons.com` 1024 px 刃口微距实拍 |
| `japanese-whetstone-honing` | `https://www.diyjapanesejoinery.com/japanese-chisel-sharpening`（`689c33e0cabcf_boundaryonJapanesechisel.png`、`689c360fc696b_diyjapanesejoineryhowtosharpenchiseblade10.jpg`） | 虽为真实高清图，但前者带有红色标注箭头、后者角落带有站点水印，已有更纯净无标注替代图，故仅保留同页无水印的水砥石台图 `689c3c5e5282a_diyjapanesejoineryhowtosetupsharpeningstation7.jpg` | 研磨动作采用京都水光社无水印高清原图，镜面刃口采用 `covingtonandsons.com` 无标注微距图 |
| `japanese-whetstone-honing` | `https://www.tyzacktools.com/soro?page=3&post=japanese-chisel-sharpening-guide` | 页面采用前端模板占位符（`${ data.DefaultPictureModel.ImageUrl }`），静态抓取无法取得正文图片直链 | 改用京都水光社、竹中大工道具馆与 `covingtonandsons.com` |
