# 并行组 3A 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**3 / 3**（全部 3 个场景文件夹及四个必需交付件 `storyboard.md`、`intro.md`、`names.md`、`references/` + `references/sources.md` 均齐全）
- **参考图核验总数**：**16 张**（全部经 `curl` 真实下载、`file` 命令确认为有效 JPEG / WebP 图像，并逐张人工读图核验内容、构图、无商图水印及文化/生态边界，零占位图、零 HTML 误存、零 AI 合成图）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 来源定位 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---|---:|---:|---|
| `balanced-stone-stack` | 平衡叠石 / 静石叠衡 | `PRODUCT_ORIGINAL` | 4 步（含静看 / 完成） | 5 张（5 JPG） | 齐全 |
| `lightbox-sand-art` | 沙画（沙动画）/ 光台沙绘 | `PRODUCT_ORIGINAL` | 4 步（含静看 / 完成） | 5 张（3 JPG + 2 WebP） | 齐全 |
| `sand-pendulum` | 谐振摆画线（沙摆）/ 沙摆画韵 | `PRODUCT_ORIGINAL` | 3 步（含静看 / 完成） | 6 张（5 JPG + 1 WebP） | 齐全 |

---

## 二、缺图 / 未核实项与美术适配说明

本组 **3 个场景均无缺图**（每场景 5–6 张真实照片，均远超 ≥ 2 张最低要求并覆盖主要操作步骤与结束态）。以下细项需在后续 3D 美术制作与交互开发阶段知悉：

1. **`balanced-stone-stack`（静石叠衡）室内木盘与生态边界说明**：
   - 依据 `overall-table.md` 要求，本场景严格设于**室内木桌浅木盘**上，明确区别于野外溪谷、海滩与徒步山径叠石（避免鼓励扰动野生栖息地或误导徒步路标），并与仓库现有 `sumiyoshi-godairiki`（拾三字石入布袋）及 `mongolian-ovoo`（顺时针绕敖包添石）保持明显差异。
   - 5 张参考图中，`01`（浅盘承鹅卵石木桌静物）、`02`（棚拍三枚扁石叠衡）与 `05`（室内素光光滑扁圆卵石塔）均为无野外背景的室内实拍；`03-hand-placing-top-stone.jpg`（指尖轻捏顶石微调）与 `04-four-stone-balance-contact-points.jpg`（四层石块接触点平衡结构）原拍背景含水域，仅作手部握持微调手势与四层接触点重心对位参考，3D 场景不引入户外水域环境。
   - 暂未搜到无商图水印的「单帧同时包含浅木盘 + 四层光滑鹅卵石 + 人手微调」室内实拍，建议美术将 `01` 的桌面浅盘基调、`02`/`05` 的扁圆卵石材质与 `03`/`04` 的四层重心接触关系组合建模。
2. **`lightbox-sand-art`（光台沙绘）灯箱结构与图片格式说明**：
   - 5 张实拍覆盖了原木框暖光玻璃灯箱与指间轻撒细沙（`01`、`02`）、高俯角指尖推抹拨开暖光（`03`）、推沙形成的流线沙脊与颗粒灰阶（`04`）及无水印暖琥珀剪影风景完成态（`05`）。
   - `02-pouring-sand-dim-light-table.webp`（1100×1467）与 `05-finished-backlit-sand-landscape.webp`（770×600）为原站提供的标准 WebP 图像（已按真实编码统一为 `.webp` 扩展名并通过 `file` 核验）。
   - 开发时注意 `04-swept-sand-ridges-and-shading.jpg` 右下角带有作者 Daria Tym 的细小手写画签，属原作绘画签名而非商图水印，3D 渲染仅参考其沙脊与半透颗粒过渡，不复刻具体建筑或签名。
3. **`sand-pendulum`（沙摆画韵）黄铜锥体与手拉释放瞬间说明**：
   - 6 张参考图组合覆盖了布莱克本双点 V 形悬绳与锥形漏沙斗力学结构（`01`、`02`，爱荷华大学物理演示 3A80.10）、桌面木架与圆形低盘装置比例（`03` Science Playground、`04` Make: Magazine）、动态摆动漏沙织出网格状李萨如纹（`05` Wikimedia Commons）及金属锥尖与深色圆盘嵌套衰减沙纹特写（`06` Wikimedia Commons）。
   - 未搜到高清无水印的「纯黄铜色漏沙锥 + 人手拉偏摆锤释放瞬间」单独特写实拍（所收 `01`/`02`/`06` 实拍锥体为深色烤漆金属或银色车制钢锥，`03` 为原木色/浅色立架）；3D 美术可结合 `01`/`02` 的三绳吊挂漏沙斗结构、`03`/`04` 的木质桌面悬架与深色圆盘比例及 `06` 的车制金属锥形几何，按策划要求赋予温润微哑的黄铜质感与深胡桃木盘面。
   - 场景明确作为现代科学艺术与物理谐振视觉静观（`PRODUCT_ORIGINAL`），不附会占卜或玄学含义。

---

## 三、搜过但失败或主动放弃的来源记录

| 目标场景 | 尝试访问的 URL / 来源 | 失败或放弃原因 | 替代采用来源 |
|---|---|---|---|
| 全部 3 场景 | `https://api.openverse.org/v1/images/` | 返回 HTTP 429 Too Many Requests（代理出口限流），放弃 | Wikimedia Commons API + 大学物理库 + 工艺/艺术公开页 |
| `balanced-stone-stack` | `https://unsplash.com/photos/a-stack-of-balanced-stones-on-a-wooden-surface-...` 与 `https://unsplash.com/s/photos/stone-balance`（搜索跳转页） | 返回 HTTP 401 Unauthorized（拦截非浏览器会话），放弃 | Wikimedia Commons 室内静物与叠石实拍 |
| `balanced-stone-stack` | `https://frisingdecor.com/...`（搜索跳转页） | 代理隧道返回 HTTP 503 Service Unavailable，放弃 | Wikimedia Commons（`01`、`02`、`05`） |
| `balanced-stone-stack` | Wikimedia Commons `File:Balance_at_home_(149764786).jpg`、`File:Rock_Stacking_Championship-5714_(16262755354).jpg`、`File:THE_MASTER_AT_WORK_(765458388).jpg`、`File:Zen_in_stacking_Rocks.1.jpg`、`File:Zen_in_stacking_Rocks6.jpg`、`File:Pebble_Stack_(Unsplash).jpg`、`File:Stone_-Balance.jpg`、`File:Zen_wikimedia.jpg` | 已下载并人工读图核验，分别因：垫有凌乱塑料膜、户外拱门人群、街头混凝土块、森林溪流/荒漠野外叠石（违背本场景室内木盘生态边界）或 EXIF 标明为数字绘画（非实拍）等原因主动剔除 | 保留室内棚拍与结构最干净的 `01`–`05` 共 5 张实拍 |
| `balanced-stone-stack` | `https://magnifissance.com/print-edition/issue-111/rock-balancing/`（4 张配图）与 `http://makethebestofthings.blogspot.com/2016/02/diy-zen-stone-stacks.html` | 已下载核验：`magnifissance` 4 张均为湖畔/雪山/海滩户外照；`blogspot` 室内照为胶水粘合盆栽摆件且背景杂乱，不符合无胶平衡叠石定位，主动放弃 | Wikimedia Commons 5 张无胶平衡实拍 |
| `lightbox-sand-art` | `https://www.sand-artist.com/live-performances`、`https://www.sand-artist.com/sand-art` | 猜测子路径返回 HTTP 404 Not Found；改访首页 `https://www.sand-artist.com/` 成功提取作品图 | `https://www.sand-artist.com/` 首页顶拍沙画风景图 `05` |
| `lightbox-sand-art` | Wikimedia Commons `File:Sand_Artist_Lawrence_Asia_International_Sand_Animation_Art.jpg`（及 `9.jpg`） | 连续无间隔抓取 `upload.wikimedia.org` 时触发限流返回 3526 字节 HTML 错误页；已立即删除，后续改用间隔抓取并优先选取构图更佳来源 | `Konofalskaya.jpg`、`Katrin-weissensee-10.jpg`、`Dancing_Polish_Church_in_Lviv_-_by_artist_Daria_Tym.jpg` |
| `lightbox-sand-art` | Wikimedia Commons `File:Gala-Nacht_des_Sports_2013_Wien_show_Katrin_Weißensee_1.jpg`、`2.jpg`、`File:Katrin-weissensee-01.jpg` 与 `sand-artist.com` 人像/彩沙漩涡图（`charlene_1`–`4`、`spirals`） | 已下载核验：舞台紫光/体育晚会字样、礼服人像摆拍或五彩染色沙与本场景「暗室暖光磨砂玻璃 + 单色细沙剪影」基调不符，人工筛选剔除 | 保留纯暖光细沙的 `01`–`05` 共 5 张高清实拍 |
| `sand-pendulum` | `https://www.artofplay.com/products/sand-pendulum`、`https://naefusa.com/...` | 返回 HTTP 429 Too Many Requests，放弃 | University of Iowa + Science Playground + Make: Magazine + Wikimedia Commons |
| `sand-pendulum` | `https://sciencedemonstrations.fas.harvard.edu/presentations/foucault-pendulum`、`.../coupled-pendula` | 返回 HTTP 403 Forbidden，放弃 | 爱荷华大学物理演示库 3A80.10 |
| `sand-pendulum` | `https://demos.phy.sunysb.edu/`、`https://sciencefirst.com.au/...` | 代理连接返回 503 或超时（timed out），放弃 | 爱荷华大学物理演示库 3A80.10 + Wikimedia Commons |
| `sand-pendulum` | `https://www.instructables.com/Sand-Art-Pendulum/`、`https://woodgears.ca/harmonograph/index.html`、`https://makezine.com/projects/sand-pendulum/` | `instructables` 静态 HTML 无图片直链（imgs=0）；后两者路径 404（后续通过检索跳转确认 `makezine` 实际文章路径与 `woodgears.ca/physics/lissajous.html`） | Make: Magazine 实际文章页 `finishedpendulum`（2448×1656） |
| `sand-pendulum` | `https://www.exploratorium.edu/exhibits/sand-graph`（`fading-motion-sq.jpg`）、`https://woodgears.ca/physics/lissajous.html`（4 张）、`https://www.ncsm.city.nagoya.jp/...`（`S207-photo.jpg`）、爱荷华大学 `3A80.10c_5.JPG` / `3A80.10d_2.JPG`、Wikimedia `File:Harmonógrafo.jpg` / `File:Lissajous_figure_-_sand_on_paper.jpg` / `File:Croquis_pendol_Blackburn.png` | 均已下载并人工读图核验：Exploratorium 为线性传送带沙摆、`woodgears` 与 `Harmonógrafo` 为钢笔绘线而非漏沙、名古屋科学馆官网缩略图偏小（300×200）、爱荷华 `10c`/`10d` 为商业成品铁针摆玩具盒、`sand_on_paper` 拼接胶带纸面偏杂乱、`Croquis` 为 175×320 小图，故择优淘汰，保留更清晰贴合的 6 张 | 爱荷华 `10a`/`10b` + Science Playground（1200×1600）+ Make:（2448×1656）+ Wikimedia `nevit`（1280×960）+ `Lissajous-Pendel`（1280×1280） |
