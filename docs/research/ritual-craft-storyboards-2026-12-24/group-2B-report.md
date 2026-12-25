# 并行组 2B 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**5 / 5**（全部 5 个「茶、咖啡与倾倒」场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**27 张**（24 张 JPEG + 3 张 WebP，全部经 `curl` 实下载、`file` 命令校验为有效图像，并逐张人工目检确认清晰度、画面内容与对应分镜步骤一致；已删除所有筛选淘汰项与非图像响应）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 来源卡建议 | 交付件状态 |
|---|---|---:|---:|---|---|
| `japanese-matcha-temae` | 日本茶道（点前） / 竹筅点茶 | 3 步（含静看/完成） | 6 张（6 JPG） | 新建专卡 `japanese-matcha-temae` | 齐全 |
| `song-diancha` | 宋代点茶 / 建盏分茶 | 4 步（含静看/完成） | 5 张（5 JPG） | 新建专卡 `song-diancha` | 齐全 |
| `ethiopian-buna-coffee` | 埃塞俄比亚咖啡仪式 / 陶壶长斟 | 3 步（含静看/完成） | 5 张（5 JPG） | 新建专卡 `ethiopian-buna-coffee` | 齐全 |
| `pour-over-coffee` | 手冲咖啡 / 绕水手冲 | 3 步（含静看/完成） | 6 张（6 JPG） | 使用 `PRODUCT_ORIGINAL` | 齐全 |
| `maghrebi-mint-tea` | 摩洛哥薄荷茶 / 高冲薄荷茶 | 3 步（含静看/完成） | 5 张（2 JPG + 3 WebP） | 新建专卡 `maghrebi-mint-tea` | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **5 个场景均无缺图**（每场景 5–6 张，均超过 ≥ 2 张标准并覆盖核心器物、主要触控动作与安静结束态）。以下细节与视觉适配项请后续 3D 美术与专卡核查阶段留意：

1. **`japanese-matcha-temae`（日本茶道・点前）步骤碗色差异与合成参考**：
   - `references/02-scoop-sift-matcha.jpg`、`03-pour-hot-water.jpg`、`04-chasen-m-motion.jpg`（来源：京都一保堂茶铺）精准展示了竹茶杓舀粉、注热水与竹茶筅「M/W」字击拂轨迹，但示范用碗为米白釉茶碗；本场景 3D 器物选型为深黑乐烧茶碗，请以大都会艺术博物馆桃山黑乐茶碗 `01-black-raku-chawan.jpg` 与深色陶碗微距击拂实拍 `05-whisking-jade-foam-closeup.jpg` 为材质与色差基准。
   - 另外，`02` 与 `03` 原站点提供分辨率为 444×372 px（虽已足够清晰辨认动作，但细节建模仍以 888×744 px 的 `04` 与 1000–1200 px 的 `05`/`06` 为主）。
2. **`song-diancha`（宋代点茶）步骤 1 执壶注汤实拍与动作合成**：
   - 本场景以大都会艺术博物馆宋代建窑兔毫黑釉盏 `01-jian-hares-fur-bowl.jpg`、北宋景德镇青白釉长流执壶 `02-song-qingbai-ewer.jpg` 分别覆盖器物造型，并以 China Daily 实拍 `03-diancha-white-foam.jpg`、`04-chabaixi-spoon-drawing.jpg`、`05-finished-bamboo-foam-pattern.jpg` 覆盖雪白汤花咬盏、执匙点画与完成态疏竹水纹。
   - 未单独采得一张「执壶向黑釉建盏倾注热汤瞬间」的近景动作照，且未单独采得一张「竹茶筅高速击拂宋茶白沫瞬间」动态照；茶筅击拂手势与碗内起沫运动可横向参照同组 `japanese-matcha-temae/references/04-chasen-m-motion.jpg`，但泡沫色泽必须以 `song-diancha/references/03-diancha-white-foam.jpg` 的纯雪白色为准（而非日本抹茶的翠绿色）。
3. **`ethiopian-buna-coffee`（埃塞俄比亚咖啡仪式）炒豆铁盘动作图说明**：
   - `references/01-roasting-beans-stages.jpg`（来源：Global Table Adventure，600×279 px）是六格连拍图，清晰呈现生豆由淡青绿渐焙至深棕油亮的色泽演进；完整炭炉、黑陶 jebena 与木托盘小瓷杯空间布局见 Smithsonian 纪实黑白照 `02-charcoal-brazier-jebena-cini.jpg`（1000×750 px）。若后续需要「手持长柄铁盘（menkeshkesh）在埃塞俄比亚炭炉上晃动生豆的彩色近景」，可在专卡资料核查时再补采一张。
   - 文化边界：本场景聚焦世俗待客的炒豆与高斟片段，不绑定 `ethiopian-orthodox.md` 宗教来源卡，亦不宣称完整三轮（Abol / Tona / Baraka）饮茶礼全流程。
4. **`pour-over-coffee`（手冲咖啡）器物形态统一说明**：
   - `references/05-spiral-pour-glass-carafe.jpg` 展示的是木领一体式玻璃手冲壶（Chemex），而 `03-gooseneck-stream-closeup.jpg`、`04-dripper-on-glass-server.jpg` 展示的是分体式肋纹锥形滤杯（V60）+ 透明玻璃分享壶。建议本场景 3D 资产统一采用 **分体式肋纹锥形滤杯 + 滤纸 + 透明玻璃分享壶 + 鹅颈细嘴壶**（与 `overall-table.md` 与 `04` 一致），`05` 与 `06` 主要参考倾注水流弧度与安静窗光下的玻璃壶氛围。
   - 本场景明确标注为 `PRODUCT_ORIGINAL`（现代日常冲煮体验），文案中未附会传统民俗或古老仪式头衔。
5. **`maghrebi-mint-tea`（摩洛哥薄荷茶）玻璃杯纹饰说明**：
   - `references/02-engraved-teapot-pouring.webp`、`04-amber-stream-bubbles.webp` 展示传统细腰无彩纹玻璃杯，`03-high-pour-arc.jpg` 与 `05-tea-glasses-foam-crown.jpg` 展示直筒/带纹传统玻璃杯与杯顶泡沫冠。3D 建模可根据美术方向选择细腰玻璃杯或金彩几何纹摩洛哥玻璃杯，高冲水弧高度与杯顶白色微沫冠以 `03`、`04`、`05` 为准。
   - 另：`01`/`02`/`04` 源自 Squarespace CDN，响应实际编码为 WebP 格式，已按 `file` 校验结果命名为 `.webp` 扩展名以确保格式一致。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| `japanese-matcha-temae` | `https://en.wikipedia.org/wiki/Matcha`、`https://commons.wikimedia.org/wiki/Category:Chasen` | HTTP 429（Wikimedia 限流拦截） | 大都会艺术博物馆 API（`62898` 黑乐茶碗）+ 京都一保堂茶铺 + Tezumi 薄茶指南 |
| `japanese-matcha-temae` | `https://collectionapi.metmuseum.org/public/collection/v1/search?q=Black+Raku+tea+bowl&hasImages=true` | HTTP 410 Gone（搜索端点已变动/不可用） | 通过网页检索定位馆藏编号后直接访问 Met `/objects/{id}` 接口成功获取 `62898` |
| `japanese-matcha-temae` | `https://ippodotea.com/cdn/shop/articles/ippodo-blog-about-chasen_...jpg`、`recipe-matcha-usucha-feature.jpg` | 已成功下载，但人工目检显示为现代带耳马克杯而非传统无柄茶碗，筛选后删除 | Tezumi 传统茶碗击拂微距与无柄茶碗成品俯拍（`05`、`06`） |
| `song-diancha` | `https://en.wikipedia.org/wiki/Jian_ware`、`https://zh.wikipedia.org/wiki/%E9%BB%9E%E8%8C%B6` | HTTP 429（Wikimedia 限流拦截） | 大都会艺术博物馆馆藏（`48117` 兔毫建盏、`48483` 北宋青白釉执壶）+ China Daily 非遗点茶/茶百戏专题实拍 |
| `song-diancha` | `https://www.metmuseum.org/art/collection/search/49204`（耀州窑青釉凤纹提梁壶） | 已下载，但人工目检为圆腹提梁壶而非点茶常用长颈执壶（汤瓶），筛选后删除 | 大都会博物馆 `48483` 北宋景德镇青白釉长流执壶（`02-song-qingbai-ewer.jpg`） |
| `song-diancha` | `https://www.metmuseum.org/art/collection/search/50547`（青白釉带盖瓜棱执壶） | 已下载，画质清晰但与经典高颈汤瓶 `48483` 重复，择优保留 `48483` 并删除冗余图 | `02-song-qingbai-ewer.jpg`（`48483`） |
| `song-diancha` | China Daily `62391417a310fd2bec7cceb7.jpeg`（石磨）、`62391417a310fd2bec7ccebd.jpeg`（现代室内围观人群与环形灯）、`62788c80a310fd2bec87c93f.jpeg`（卡通吉祥物茶百戏） | 已下载，但人工目检分别偏离场景步骤、含现代杂乱灯具或现代卡通图案不符合 Cyber Bless 沉静审美，均已删除 | 保留同源三张沉静纯粹的点茶白沫、执匙分茶与疏竹成品照（`03`、`04`、`05`） |
| `ethiopian-buna-coffee` | `https://en.wikipedia.org/wiki/Coffee_ceremony_of_Ethiopia_and_Eritrea`、`https://commons.wikimedia.org/wiki/Category:Coffee_ceremony_of_Ethiopia_and_Eritrea` | HTTP 429（Wikimedia 限流拦截） | Smithsonian Magazine + National Geographic + Ethio Coffee Export + Buna Utopia + Global Table Adventure |
| `ethiopian-buna-coffee` | `https://orogoldco.com/blog/ethiopian-coffee-ceremony/`、`https://perfectdailygrind.com/2016/05/laos-ethiopia-nepal-3-insider-videos-of-street-vendor-coffee/` | 远端主动断开连接（Remote end closed connection） | 改采上述 5 处可用来源 |
| `ethiopian-buna-coffee` | `https://www.theguardian.com/global-development/2024/apr/23/...` 图片直链（`i.guim.co.uk` 改写宽幅参数） | HTTP 401（签名参数 `s=` 校验失败，已依规删除空 HTML 响应） | National Geographic 高清高斟原图 `03-jebena-high-pour-cini.jpg`（3072×2304 px）与 Smithsonian 炭炉纪实照 `02` |
| `ethiopian-buna-coffee` | `https://sagebrushcoffee.com/cdn/shop/articles/ethiopia-coffee-ceremony.jpg`、`https://corococoffee.com/cdn/shop/articles/ethiopiablogimage_1024x1024.png` | 已下载，但人工目检前者为纯文字标题插画卡、后者为欧式木格与带耳浓缩杯，均已删除 | 保留真实黑陶 jebena、小瓷杯与炒豆连拍实拍（`01`–`05`） |
| `pour-over-coffee` | `https://en.wikipedia.org/wiki/Pour_over_coffee`、`https://commons.wikimedia.org/wiki/Category:Pour-over_coffee` | HTTP 429（Wikimedia 限流拦截） | Stumptown Coffee + Fellow Products + Counter Culture Coffee |
| `pour-over-coffee` | `https://perfectdailygrind.com/2025/09/swirl-or-stir-coffee-bloom-best-practices/` | 远端主动断开连接（Remote end closed connection） | Fellow Products 咖啡焖蒸微距特写 `02-coffee-bed-bloom.jpg` |
| `pour-over-coffee` | `https://www.intelligentsia.com/pages/pour-over` | 页面正文未返回直接可解析的静态步骤图（前端动态渲染） | Stumptown Coffee + Counter Culture Coffee 实拍组图 |
| `pour-over-coffee` | Stumptown Coffee `STC_Shopify_Blog_How_to_Perfect_Pourover_Landscape_Desktop_198d5b35...` | 已下载，但画面左侧明显露出品牌咖啡袋商业包装，筛选后删除 | 同源其余 4 张无商业包装干扰的纯粹器具实拍 + Fellow + Counter Culture |
| `maghrebi-mint-tea` | `https://commons.wikimedia.org/wiki/Category:Moroccan_Mint_Tea`、`https://upload.wikimedia.org/wikipedia/commons/9/91/ThiMil_The1.jpg` | HTTP 429（返回 HTML 限流页，已依规删除） | `05-tea-glasses-foam-crown.jpg`（同词条实下成功的 `ThiMil_The5.jpg`）+ Atlas Obscura 高冲照 + My Moroccan Food 实拍组图 |
| `maghrebi-mint-tea` | My Moroccan Food `1430176334204...`（空杯置薄荷）与 `1430176161950...`（茶壶柄部局部裁切） | 已下载，但相比同源的高冲水流与气泡特写信息量偏弱，精简筛选后删除 | 保留同源三张高信息量实拍（`01` 原料、`02` 雕花银壶倾注、`04` 琥珀细流气泡）+ `03` Atlas Obscura + `05` Wikimedia |
