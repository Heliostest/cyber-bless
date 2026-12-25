# 并行组 2F 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**3 / 3**（全部 3 个「植物与微缩庭园」场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**18 张**（16 张 JPEG + 2 张 WebP，全部经 `curl` 实下载、`file` 命令校验为有效图像，并逐张人工目检确认清晰度、画面真实性与对应分镜步骤一致；已删除所有疑似 AI 生成图、含品牌包装或杂乱背景的淘汰项）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 来源卡建议 | 交付件状态 |
|---|---|---:|---:|---|---|
| `japanese-kokedama` | 苔玉 / 缠线苔玉 | 4 步（含静看/完成） | 5 张（3 JPG + 2 WebP） | 新建专卡 `japanese-kokedama` | 齐全 |
| `japanese-ikebana` | 插花（花道） / 水盘插花 | 4 步（含静看/完成） | 6 张（6 JPG） | 新建专卡 `japanese-ikebana` | 齐全 |
| `moss-terrarium` | 苔藓生态瓶 / 玻璃苔境 | 4 步（含静看/完成） | 7 张（7 JPG） | 使用 `PRODUCT_ORIGINAL` | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **3 个场景均无缺图**（每场景 5–7 张，均远超 ≥ 2 张标准并覆盖核心手部动作、关键材质与安静完成态）。以下细项与视觉适配建议请后续 3D 美术设计与来源专卡核查阶段留意：

1. **`japanese-kokedama`（苔玉）缠线材质与喷雾步骤补照说明**：
   - `references/03-winding-thread-around-kokedama.jpg`（来源：日本「石州ハイゴケ屋」，2048×1536 px）极其清晰地呈现了左手托转苔球、右手执线轴一圈圈拉紧绕线的真实手法，但该工坊使用的是黑色棉线轴；本场景选用的浅棕天然细麻绳交叉绑缚纹理，请结合 `references/04-twine-bound-fern-kokedama.webp`（Swansons Nursery，2500×3333 px）参照。
   - 未单独采得一张「手持喷雾瓶向置于素陶浅碟的苔玉喷水雾」的瞬间动作照；步骤 3 的喷雾动作与水雾颗粒观感可横向参照同组 `moss-terrarium/references/06-misting-moss-terrarium.jpg`，置碟完成态与素陶浅碟质感以 `references/05-kokedama-on-ceramic-saucer.jpg`（Bloomist，1072×1572 px）为准。
   - 另：`02` 与 `04` 源自 Squarespace CDN，实际响应为 WebP 图像，已按 `file` 校验结果统一命名为 `.webp` 扩展名。
2. **`japanese-ikebana`（插花・花道）水盘器型统一与注水补照说明**：
   - `references/02-inserting-branch-into-suiban-kenzan.jpg` 与 `05-adding-accent-blossoms.jpg`（来源：Musubi Kiln，2000×1331 px）准确呈现了手指插枝入水下剑山与补插低矮衬花的实作手势，但示范所用的水盘为带有富士山小浮雕的现代迷你器皿。本场景 3D 主水盘请统一采用 `references/06-finished-moribana-water-basin.jpg`（Wikimedia Commons，2145×2145 px）的**素净深黑圆形浅水盘**，黄铜剑山与水下折射质感以 `references/04-submerged-brass-kenzan-closeup.jpg`（Wikimedia Commons，3456×2592 px）为基准。
   - `references/03-kenzan-angled-branch-technique.jpg`（来源：Wazakura Japan，1920×1280 px）为白底实拍配方向箭头示意图，用于明确「斜切木枝扎入黄铜剑山后调整倾角」的真实物理力学方向，供后续交互动画参考。
   - 未单独采得一张「执水注向浅水盘缓缓添清水」的瞬间近景照；注水时水面漫过剑山底座的透光变化可结合 `04` 与水盘倒影参考 `06` 制作。
3. **`moss-terrarium`（苔藓生态瓶）器物形态统一说明**：
   - 本场景步骤图由三组干净实拍组合覆盖：`01`–`03`（Cornell Farms，1024×683 px）展示透明广口瓶内鹅卵石、活性炭粒、黑土三层清晰剖面；`04`–`06`（道草 Michikusa，1080 px 宽）展示放微缩灰石、长镊精准植苔与喷雾凝珠动作；`07`（The Moss Fairy，1086×1448 px）展示厚壁圆肚透明广口玻璃瓶配厚实天然软木塞的完成态。
   - 建议 3D 资产统一采用 `07` 的**圆肚厚壁广口玻璃瓶 + 天然软木塞**造型，底层砾石色调偏向素雅天然灰白/浅褐小鹅卵石（弱化 `01`/`02` 中偏鲜艳的红色彩石），且遵循 Cyber Bless 朴素沉静审美，不添加卡通小蘑菇或塑料摆件。
4. **文化边界与来源卡后续**：
   - 全部 3 个场景的 `intro.md` 与 `storyboard.md` 均保持朴素、冷静、具体的白描口吻，无营销腔，无疗愈/减压/开运承诺。
   - `japanese-kokedama` 如实说明其源自日本近代盆景“根洗”演化；`japanese-ikebana` 聚焦明治时期兴起的盛花水盘留白形制，不宣称特定流派正统规制；`moss-terrarium` 明确标示为源自 19 世纪英国沃德箱的现代微生态植物手作（`PRODUCT_ORIGINAL`）。后续开发 `japanese-kokedama` 与 `japanese-ikebana` 前须按仓库流程补建文化来源专卡。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| 全部 3 场景 | `https://commons.wikimedia.org/wiki/Category:Kokedama`、`Category:Kenzan`、`Category:Moribana`、`Category:Terrariums` 及 `en.wikipedia.org` 词条（初次使用通用浏览器 UA） | HTTP 429（Wikimedia 限流拦截） | 改用说明性非商业自定义 User-Agent 低频抓取成功（HTTP 200），并结合植物园与专业工艺站点多源互补 |
| `japanese-kokedama` | `https://www.missouribotanicalgarden.org/...`（Google Grounding 重定向页） | SSL 证书链校验失败（`CERTIFICATE_VERIFY_FAILED: unable to get local issuer certificate`） | 布鲁克林植物园（`bbg.org`）+ Swansons Nursery + 石州ハイゴケ屋 + Bloomist |
| `japanese-kokedama` | `https://www.rakuten.ne.jp/gold/nicogusa/howto/kokedama.html` | HTTP 404（页面路径已失效） | 日本「石州ハイゴケ屋」苔玉制作实拍页（`nikkokenzai.jp`） |
| `japanese-kokedama` | `nicogusa.com`（Grounding 重定向页） | 代理隧道 503（`Tunnel connection failed: 503 Service Unavailable`） | 同上替代来源 |
| `japanese-kokedama` | `https://www.komeri.com/contents/howto/html/01220.html` | 页面仅含极小老式 GIF 示意图，无清晰步骤实拍照片 | `bbg.org` + `swansonsnursery.com` + `nikkokenzai.jp` |
| `japanese-kokedama` | `https://sproutsandstems.com/kokedama-tutorial/` | 站点图片采用延迟加载占位符（`blank.gif`），未直接暴露实拍图直链 | Swansons Nursery 清晰直链组图 |
| `japanese-kokedama` | `https://www.plantblueprint.com/wp-content/uploads/2026/10/kokedama.webp` | 已成功下载（1376×768 WebP），但人工目检画面光影与悬绳细节疑似 AI 生成图，依规剔除 | Bloomist 真实摄影素陶浅碟苔玉（`05-kokedama-on-ceramic-saucer.jpg`） |
| `japanese-kokedama` | `https://upload.wikimedia.org/wikipedia/commons/1/1d/Kokedama.jpg` | 已下载，但人工目检含大幅人像自拍干扰主体，筛选后删除 | 同上（`05-kokedama-on-ceramic-saucer.jpg`） |
| `japanese-kokedama` | 石州ハイゴケ屋 `173/202010071441439275.JPG`（无纺布包裹法）、`175/...`、`177/...`（垫白海绵蓝边碟）与 Swansons `Moss.jpg`（塑料盒泡苔） | 已下载，但人工目检无纺布法与本场景直接裹苔有异，且完成态不如 Bloomist 素陶浅碟沉静统一，筛选后删除 | 仅保留该源最清晰的缠线实拍 `176/...`（`03`），配合 BBG 裹苔照（`01`）、Swansons 铁线蕨裹苔/缠麻绳照（`02`/`04`）与 Bloomist 浅碟照（`05`） |
| `japanese-ikebana` | `https://web-japan.org/...`（Grounding 重定向页） | HTTP 403 拒绝访问 | Musubi Kiln 花道实作图 + Wazakura Japan + Wikimedia Commons |
| `japanese-ikebana` | `https://commons.wikimedia.org/wiki/Category:Ikebana_tools` | HTTP 404（无此分类页） | `Category:Kenzan` 与 `Category:Moribana`（均 HTTP 200） |
| `japanese-ikebana` | `https://wazakurajapan.com/blogs/japan-gardening-tips/how-to-use-a-kenzan` | HTTP 404（英文路径变动） | 同站德文版实拍教程页 `https://wazakurajapan.com/de/blogs/ratgeber/kenzan-steckigel-richtig-verwenden`（HTTP 200，高清原图可用） |
| `japanese-ikebana` | Musubi Kiln `42-...`（单持剪刀）、`179-...`/`186-...`（背影居中构图）、`224-...`（旁摆两只彩绘招财猫）及 Wikimedia `2._Moribana_Kansuike...jpg`（重暗角且旁放折纸娃娃） | 已下载，但人工目检含多余摆件干扰沉静审美或与同源步骤图重复，筛选后删除 | 保留 Musubi 剪枝（`01`）、插剑山（`02`）、补衬花（`05`）及 Wikimedia 素净深釉圆水盘盛花（`06`） |
| `japanese-ikebana` | Wazakura `Placing_Branches_on_a_Kenzan.jpg` | 已下载，与同源 `Placing_branches_slanted_on_a_Kenzan.jpg`（`03`）高度重叠，择优保留更直观展现倾角微调的 `03` 并删除冗余图 | `03-kenzan-angled-branch-technique.jpg` |
| `moss-terrarium` | `https://commons.wikimedia.org/wiki/Category:Moss_terrariums` | HTTP 404（无此分类页） | `Category:Terrariums`、Cornell Farms、道草 Michikusa、The Moss Fairy |
| `moss-terrarium` | `https://atlantabg.org/wp-content/uploads/2020/04/Magical-Moss.pdf` | 目标为 PDF 教学单页，不直接提供独立高分辨率实拍图像链接 | Cornell Farms + 道草 Michikusa 实拍组图 |
| `moss-terrarium` | Highland Moss `IMG_9792.jpg`（塑料袋印有大型商业品牌标志）与 `IMG_9635-scaled.jpg`（商业套装摆拍且含卡通小蘑菇摆件） | 已下载，但人工目检商业品牌露标与卡通小摆件不符合 Cyber Bless 朴素沉静视觉，均已删除 | Cornell Farms 纯粹三层铺底实拍（`01`–`03`）+ The Moss Fairy 无杂物软木塞完成态（`07`） |
| `moss-terrarium` | `https://upload.wikimedia.org/wikipedia/commons/3/3e/Moss_with_Container.jpg` | 已下载，但人工目检容器为不透明黑色塑料圆盒而非透明玻璃瓶，不符合本场景，已删除 | The Moss Fairy 圆肚透明玻璃瓶配软木塞成品照（`07-finished-cork-lid-moss-terrarium.jpg`） |
| `moss-terrarium` | 道草 Michikusa `DSC_3211-1080x818.jpg`（纯白底镊夹苔藓离瓶特写）与 `DSC_3235-1080x864.jpg`（玻璃圆盖非软木塞） | 已下载，前者信息量不如瓶内实植的 `DSC_3219`（`05`），后者瓶盖材质与本场景软木塞封口不一致，精简筛选后删除 | 保留同源放石（`04`）、长镊瓶内植苔（`05`）、喷雾凝珠（`06`）三张高贴合实拍，配 The Moss Fairy 软木塞瓶完成态（`07`） |
