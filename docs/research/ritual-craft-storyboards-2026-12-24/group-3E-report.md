# 并行组 3E 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**4 / 4**（全部 4 个场景均齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**24 张**（22 张 JPEG + 1 张 PNG + 1 张 WebP；全部经 `curl` 实下载、`file` 命令校验为有效图像，并逐张人工目检确认真实摄影/可靠图解、画面洁净度及与分镜步骤对应关系）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 来源卡建议 | 交付件状态 |
|---|---|---:|---:|---|---|
| `east-asian-bonsai` | 盆景蟠扎修剪 / 盆树修枝 | 4 步（含静看/完成） | 6 张（6 JPG） | 新建专卡 `east-asian-bonsai` | 齐全 |
| `andean-quipu` | 安第斯结绳 / 安第斯结绳 | 4 步（含静看/完成） | 6 张（5 JPG + 1 PNG） | 新建专卡 `andean-quipu` | 齐全 |
| `needle-felted-wool` | 针毡戳羊毛 / 细针戳毡 | 4 步（含静看/完成） | 6 张（6 JPG） | 使用 `PRODUCT_ORIGINAL` | 齐全 |
| `japanese-oshibana` | 压花艺 / 纸间压花 | 4 步（含静看/完成） | 6 张（5 JPG + 1 WebP） | 新建专卡 `japanese-oshibana` | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **4 个场景均无缺图**（每场景均为 6 张实下载并目检通过的可用图，覆盖全部核心操作步骤与安静结束态）。以下细节、历史结构对齐说明与视觉适配要点供后续 3D 美术设计与来源专卡核查阶段参考：

1. **`east-asian-bonsai`（盆景蟠扎修剪）浇水动作拆分与器型统一说明**：
   - 未单独采得一张「长嘴铜制盆景浇水壶正在向盆面青苔倾洒细雾」的同框高清实拍；已以两张互补实拍完整覆盖步骤 3：`references/04-japanese-copper-bonsai-watering-can.jpg`（Homo Faber 东京匠人根岸洋一手工铜壶，1500×1000 px）提供长嘴细口赤铜浇水壶的精确器型与金属质感，`references/05-watered-bonsai-moss-surface.jpg`（Bonsai Empire，910×607 px）提供浇水后浅盆青苔润泽发亮的表面效果。
   - `references/01-bonsai-pruning-with-shears.jpg` 示范树种为小叶榕，`02` 为银杏枝干绕铜丝，`06` 为美国国家盆景与盆景艺术博物馆馆藏日本黑松；本场景 3D 资产请统一采用**曲干松树 + 紫砂浅长方盆 + 盆面青苔**，剪枝手势参照 `01`，退火铜丝约 45° 绕距与暗红金属质感参照 `02` 与 `03`，完成态树姿与木案留白氛围参照 `06`。
2. **`andean-quipu`（安第斯结绳）十进位结形位序严谨校正说明**：
   - 经核查石溪大学数学系安第斯结绳专题（引用 L. Leland Locke 经典结构图谱 `references/02-locke-quipu-knot-types-diagram.jpg`）、达拉斯艺术博物馆馆藏实拍（`01`）及安第斯考古公开资料，印加十进位结绳中：**单结（single overhand knot）**用于十位、百位等高位区，而**多圈长结（long knot，2–9 圈）**与**8 字结（figure-eight knot，表 1）**均位于最下方的**个位区**。
   - 原 `overall-table.md` 草拟步骤将长结置于“中段”；为兼顾触控交互流畅度与安第斯真实十进位结构，本分镜调整为：**步骤 1 在垂绳上段（高位）系单结 → 步骤 2 在相邻垂绳下段（个位区）绕多圈长结 → 步骤 3 在末根垂绳下段（个位区）系 8 字结并轻拂理绳 → 步骤 4 静看/完成**。
   - 未采得高清“真实手部现场打印加结绳”的近景摄影，因此步骤 1–3 以博物馆古物实物（`01`）、经典结构图谱（`02`）与绳结实物近景分解（`03`、`04`、`05`）组合替代；3D 材质须按 `01` 与 `06` 统一为**天然植物染棉/驼毛粗捻绳**（勿采用 `03`–`05` 示例中的现代尼龙登山绳光泽）。
3. **`needle-felted-wool`（针毡戳羊毛）海绵垫色调与两色融合说明**：
   - `references/02`、`03`、`06`（Bergin & Bath，2800+ px 高清实拍）中的示范海绵垫为白色、羊毛为姜黄色，清晰呈现了蓬松羊毛在海绵垫上被钢针反复垂直戳实变圆的全过程；`04` 与 `05`（Maruwa House，640×640 px）补充了覆加对比色羊毛轻戳融合与双色条纹成品效果。
   - 场景 3D 资产可按分镜统一为**深灰高密度工作海绵垫 + 奶白底毛 + 暖赭/淡青点缀绒纹 + 素木托碟**，既突出浅色羊毛轮廓对比度，也保持素朴沉静气质。
   - 来源定位明确为 `PRODUCT_ORIGINAL`（现代干戳羊毛毡手作），文案不作任何地域民俗附会或减压/疗愈功效承诺。
4. **`japanese-oshibana`（压花艺）画框材质统一与文化边界说明**：
   - `references/02-tweezers-placing-pressed-flower.webp`（花アート，1024×777 px）实拍背景纸印有装饰法文诗行且旁置胶水瓶；`03`（LOVEGREEN）与 `06`（LOVEGREEN）右下含轻微站点文字角标，且 `06` 左上含雕花绿框。3D 资产请严格统一为**素白无字手工和纸底卡 + 浅原木素窄框透明玻璃盖片**（构图留白与木框质感重点参照 `05` 与 `06` 右下木框，镊夹动作参照 `02`、`03` 与 `04`）。
   - `intro.md` 如实介绍日本押し花与 19 世纪多地压花标本传统，严守 `overall-table.md` 边界要求，未将缺乏确凿史料支持的“武士修心压花”坊间轶事写入介绍。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| `east-asian-bonsai` | `https://www.bonsaiempire.com/images/gallery/pruning-02-ficus.jpeg`、`pruning-03-ficus-done.jpeg`、`wiring-05-wired.jpeg`、`wiring-07-sidebranch.jpeg`、`wiring-08-side-done.jpeg` | 站点 `/images/gallery/` 路径仅为 160×160 px 缩略图，分辨率过低 | 改采同站高清路径 `/images/articles-large/pruning-02-ficus.jpeg`（910×607）、`/images/wiring-bonsai-trees-illustration-large.jpg`（2000×1215）及 `/images/articles-large/watering-04-watered-bonsai.jpeg`（910×607） |
| `east-asian-bonsai` | `wazakurajapan.com`（铜丝与盆景剪页面）及 `daitool.com`（铜浇水壶页面） | HTTP 429（请求限流拦截） | Homo Faber 根岸洋一手工铜壶高清实拍（`homofaber.com`）+ Wikimedia Commons + Bonsai Empire |
| `east-asian-bonsai` | Wikimedia Commons `File:Japanese_scissors.JPG`、`File:Bonsai_Dwarf_Dawn_Redwood_bonsai,_July_14,_2008.jpg`、`File:Watering_can_for_bonsai.jpg`、`File:BonsaiTridentMaple.jpg` | 已成功下载，但人工目检后择优淘汰：剪刀图为铁匠锻造工序陈列展板；水杉图盆土插有显眼白色塑料名牌；旧铜壶图背景桌布花哨；三叉枫为深蓝影棚背景 | 分别以 `01` 剪枝实拍、`02` 银杏绕铜丝微距、`04` 根岸洋一净背景铜壶及 `06` 黑松木案展示照替代 |
| `andean-quipu` | `https://smarthistory.org/inka-khipu/` 及史密森尼（`si.edu`）重定向页 | HTTP 403 Forbidden（拒绝抓取） | 达拉斯艺术博物馆 Wikimedia Commons 馆藏实拍（`01`）+ 石溪大学数学系专题（`02`）+ Enigma Peru（`06`） |
| `andean-quipu` | `https://www.khanacademy.org/humanities/art-americas/south-america-early/inca-art/a/the-inka-khipu` | 返回前端壳页（3036 B），未直接暴露文章正文图片 URL | 石溪大学数学系 L. Leland Locke 结绳结构图谱（`02`） |
| `andean-quipu` | `https://dodona.be/en/activities/833856304/` | 页面不含静态 `<img>` 结绳示意图 | 同上替代来源 |
| `andean-quipu` | `https://www.museolarco.org/wp-content/uploads/2017/09/v058-ML600004_BR2-1024x768.jpg` 及 Wikimedia `52_Quipu_Inca_Larco_Museum_Lima_Peru_1840.jpg`、`Modern_quipus_in_Cusco.jpg`、`Quipu_MKL_Bd._13_1890_(128905524).jpg` | 已下载并校验有效，但前者带上下宽黑边、博物馆玻璃展柜有反光，后者现代展框背景较艳丽；择优保留更清晰干净的 `01`（达拉斯博物馆高清微距）与 `06`（素白墙面自然染色垂绳） | `01-dallas-museum-inca-quipu.jpg` + `06-colored-hanging-quipu-display.png` |
| `needle-felted-wool` | `https://www.berginandbath.co.uk/blogs/news/how-to-needle-felt-a-ball`、`https://bearcreekfelting.com/how-to-needle-felt/` | HTTP 404（旧路径已变动） | 定位到 Bergin & Bath 真实有效文章路径 `https://www.berginandbath.co.uk/post/make-a-perfect-needle-felted-ball`（HTTP 200，2800+ px 高清组图） |
| `needle-felted-wool` | Wikimedia Commons `File:Feutrage_01a.JPG`、`File:Feutrage_02.JPG`（初次批量高频请求） | HTTP 429（短时连续请求触发 Wikimedia 缩略图限流） | 调大请求间隔（1.5 秒）后成功补下 `File:Filznadel.JPG`（`01`）、`Needle-felt-making-1080204-close-up.jpg` 等，并结合 Bergin & Bath 与 Maruwa House 实拍互补 |
| `needle-felted-wool` | `thepapa.com.au`、`woolery.com`、`nomeschoolhouse.com` | 前两者正文多为毛线/工具商品缩略图，后者为低清模糊占位预览图（`blur_2`），无合适球体戳毡过程实拍 | Bergin & Bath 高清步骤实拍（`02`、`03`、`06`）+ Maruwa House 双色针毡球实拍（`04`、`05`） |
| `needle-felted-wool` | Maruwa House `写真10-2.jpeg`（湿毡浸水）、`写真18-2.jpeg`（发夹成品）及 Wikimedia `Felted_balls.jpg`（含卡通笑脸球）、`Needle-felt-making-1080204-close-up.jpg`（动物造型非圆球） | 已下载，但人工目检与本场景“干戳圆润双色羊毛球”不符，筛选后删除 | 仅保留该源干戳双色加毛与成品木桌球照（`04`、`05`） |
| `japanese-oshibana` | `https://hana-art.jp/oshibana-make/`、`https://lovegreen.net/flower/p271608/` | HTTP 404（路径已变更） | 定位到两站真实有效教程页 `https://hana-art.jp/hana-art/pressedflowers/beginner/2858/` 与 `https://lovegreen.net/lifestyle-interior/p351519/`（均 HTTP 200） |
| `japanese-oshibana` | `yumegazai.com`（Grounding 重定向页） | HTTP 403 Forbidden | `hana-art.jp` + `lovegreen.net` + `driedflowercraft.co.uk` + Wikimedia Commons |
| `japanese-oshibana` | `https://www.pf-ease.com/making/valentine.html`（`valen-2.jpg`、`valen-7.jpg`、`valen-11.jpg`） | 图片过小（200×147 至 200×222 px，1.4–3.4 KB），细节模糊，按质检标准淘汰 | Dried Flower Craft 高清 2560×1708 px 装框实拍（`04`、`05`） |
| `japanese-oshibana` | `diy-chocori.com`（`eyecatch-oshibana.jpg`）、`hana-art.jp`（`007-2.jpg` 教室群像）、Wikimedia `Fito-kolaž_01.jpg`（“70”字样生日拼贴画） | 已下载，但人工目检分别存在封面压字广告、教室远景杂乱与非本场景题材问题，筛选后删除 | 保留干花平铺（`01`）、细镊落花（`02`、`03`）、开合玻璃压框（`04`）及素雅完成态（`05`、`06`） |
