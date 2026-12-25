# 并行组 3B 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**5 / 5**（全部 5 个「风味慢享组」场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**30 张**（25 张 JPEG + 5 张 WebP，每场景 6 张；全部经 `curl` 实际下载、`file` 命令校验为有效图像，并逐张人工目检确认为真实拍摄照片，已主动剔除所有 AI 合成图、带广告包装图与非对应工艺图）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 来源卡建议 | 交付件状态 |
|---|---|---:|---:|---|---|
| `japanese-neriko` | 炼香（自制合香） / 合粉炼香 | 4 步（含静看/完成） | 6 张（3 JPG + 3 WebP） | 新建专卡 `japanese-neriko` | 齐全 |
| `arabian-bakhoor` | 阿拉伯熏香（Bakhour） / 铜炉薰木 | 4 步（含静看/完成） | 6 张（6 JPG） | 新建专卡 `arabian-bakhoor` | 齐全 |
| `espresso-latte-art` | 咖啡拉花 / 奶泡拉花 | 4 步（含静看/完成） | 6 张（6 JPG） | 使用 `PRODUCT_ORIGINAL` | 齐全 |
| `south-american-mate` | 马黛茶冲泡 / 马黛斜坡 | 4 步（含静看/完成） | 6 张（6 JPG） | 新建专卡 `south-american-mate` | 齐全 |
| `turkish-cezve-coffee` | 土耳其铜壶煮咖啡 / 铜壶起沫 | 4 步（含静看/完成） | 6 张（4 JPG + 2 WebP） | 新建专卡 `turkish-cezve-coffee` | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **5 个场景均无缺图**（每场景 6 张，均超过 ≥ 2 张标准并覆盖核心器物、主要触控动作与安静结束态）。以下细项与美术适配说明请后续 3D 建模与专卡核查阶段留意：

1. **`japanese-neriko`（合粉炼香）容器统一与分辨率说明**：
   - `references/02-charcoal-and-incense-powder.webp`、`03-dripping-amber-honey.webp`、`05-rolling-pellet-in-palm.webp` 来自日本香源（Kohgen）官方步骤实拍，原站提供分辨率为 `300×210 px`，且示范使用的是不锈钢小碗；本场景 3D 器物选型为**粗陶研钵（すり鉢）+ 白瓷小罐**，材质与器形请以 `01-mortar-grinding-incense.jpg`（`1200×800`）与 `04-kneaded-paste-in-mortar.jpg`（`600×399`）为准，黑香丸表面润泽与细颗粒质感以 `06-finished-glossy-neriko-pellets.jpg`（`600×399`）为准。
   - 注：`04` 与 `06` 为 2013 年真实手工博客实拍，画面角落带有极小站点文字署名（`kyarazen.com`），仅作内部制作参考。
   - 文化边界：本轮介绍依据香源公开制作工艺与平安时代薰物传统常识克制撰写，未虚构特定秘方或养生功效；正式立项新建 `japanese-neriko` 专卡前仍需按 `docs/scene-provenance.md` 补核日本香铺或博物馆馆藏一手文献。
2. **`arabian-bakhoor`（铜炉薰木）引巾掠烟动作图缺口与炉型统一说明**：
   - 已采得维多利亚与阿尔伯特博物馆（V&A）马穆鲁克时期错银黄铜香炉馆藏照 `01`、雕花铜炉与黄铜夹及香木实拍 `02`、夹炭/放木/出烟三联步骤实拍 `03`、阿拉伯塔形香炉造型 `04` 以及覆灰炭起白烟实拍 `05`/`06`。
   - **未找到可用图（单一步骤细项）**：未能检索到无商业图库水印且非 AI 合成的「手持折叠素巾或衣袍掠过 bakhoor 白烟」真实实拍动作图（公开搜索命中多为 Shutterstock/Alamy/ArabsStock 付费水印图或 AI 商业配图）。建议 3D 动效制作时，白烟形态与光照严格以 `05`/`06` 为准，素巾轻挥掠烟的布料动效横向复用现有 `persian-esfand` 挥巾机制。
   - 文化边界：严格聚焦阿拉伯半岛及中东北非的居家待客熏香与衣物留香礼俗，绝不绑定 `islam.md` 宗教总卡，不作驱邪或宗教仪轨表述。
3. **`espresso-latte-art`（奶泡拉花）说明**：
   - 6 张实拍均来自 Five Senses Coffee 同一套 1200×810 连续咖啡师拍摄素材（含第 5 张 24 格完整流体演化俯拍分解图），完整覆盖高注融合、压低缸嘴浮白、左右轻摆后退、抬缸前推收尾与成品树叶拉花（Rosetta），无缺项。
   - 明确标注为 `PRODUCT_ORIGINAL`（现代意式咖啡吧台倾注技艺），文案保持现代日常基调，不包装成传统仪式。
4. **`south-american-mate`（马黛斜坡）杯体材质与透明示教参考说明**：
   - `02`–`06`（来源：Urushop 2016 年实拍，1024×768）使用透明玻璃马黛杯拍摄，优势在于能清晰看清斜坡（montañita）倾斜角度、吸管（bombilla）贴壁插底位置与低侧注水浸润边界；但本场景 3D 器物选型为**传统深色天然葫芦杯 + 雕花银口沿（virola）+ 弯柄金属滤吸管**，外部材质、比例与结束态观感请以 `01-traditional-mate-gourd-and-bombilla.jpg`（`3256×3256`）为准。
   - 文化边界：聚焦阿根廷、乌拉圭、巴拉圭与巴西南部日常共饮习俗，绝不借用 `guarani.md` 宗教总卡，不编造神圣戒律。
5. **`turkish-cezve-coffee`（铜壶起沫）热沙近景与舀沫动作说明**：
   - `02-copper-cezve-in-hot-sand-pan.jpg` 为 CNN Travel 真实纪实摄影（土耳其希林杰热沙圆铜盘与长柄铜壶），完整呈现传统热沙盘空间与埋沙姿态；但属中景多人围坐构图，单壶细节与锤纹材质请结合 `01-hammered-copper-cezve-closeup.jpg`（1440×1080）与 `03-dark-gold-foam-rising-to-rim.webp`（1400×788）还原。
   - 未单独采得一张「用小铜匙将泡沫从铜壶舀入小瓷杯瞬间」的非 AI 高清近景，倾注保沫动作由 `04`（侧拍倾倒）与 `05`（俯拍倾注进金属托杯 zarf）覆盖。
   - 文化边界：严格聚焦铜壶慢热起沫与倾注工艺，不涉及杯底占卜（kahve falı）或运势预测。

---

## 三、搜过但失败或主动剔除的来源记录

| 目标场景 | 尝试访问的 URL / 来源 | 失败或剔除原因 | 替代采用来源 |
|---|---|---|---|
| 全部 5 个场景 | `https://commons.wikimedia.org/w/api.php?action=query&list=search...` | 连续查询触发 HTTP 429 Too Many Requests | 改采 V&A 博物馆 Open API、官方工艺站点与实拍新闻/咖啡专业教程 |
| `japanese-neriko` | `https://m-karaku.com/...` | 连接超时（`urlopen error timed out`） | 香源（Kohgen）+ 1-ichi.net + Kyarazen |
| `japanese-neriko` | `https://incensemaking.com/how-to-make-incense/kneaded-pellets/`、`https://sakupochi.com/incense-tools/nerikoh-blending-calculator` | 页面未包含可直接提取的工艺步骤图片（0 imgs） | 同上 |
| `japanese-neriko` | `https://souda-kyoto.jp/blog/00532.html`、`https://www.digistyle-kyoto.com/magazine/51505`、`https://kireinotes.com/110880-2/` | 成功下载后人工目检，三篇实为京都「匂い袋（干香袋）」而非湿揉炼香（練香），主动剔除 | `1-ichi.net/nerikou/` 陶钵研香实拍 + Kohgen + Kyarazen |
| `japanese-neriko` | `https://yamadamatsu.co.jp/workshop/course02/`（`wo_course02_02.jpg`）、`http://goboso.org/welcome_201904.html`（`welcome3/4/7.jpg`） | 虽为真实炼香照，但原图分辨率偏小（`250×313` 拼接图 / `411×200`）或含塑料袋、杂乱背景，择优淘汰 | `1-ichi.net`（`1200×800`）+ Kyarazen（`600×399`）+ Kohgen 清晰步骤图 |
| `arabian-bakhoor` | `https://amiroud.com/blogs/the-scent-blog/how-to-burn-bakhoor-at-home` | 图片文件名含 `_autog_blog_` 标记，属自动生成/AI 博客配图，主动放弃未收入 | Attar Mist 真实铜炉与三联步骤实拍 + Giorgia Rigano 真实炭烟摄影 + V&A 博物馆馆藏 |
| `arabian-bakhoor` | `https://www.metmuseum.org/...`（搜索重定向页）、`https://archive.aramcoworld.com/...`（部分页面） | Met 网页重定向触发 HTTP 429；AramcoWorld 某篇请求超时，另一篇仅含小封面图无清晰香炉特写 | V&A Museum API（`O84669` 埃及错银黄铜香炉）+ EastEast 文化专题实拍 |
| `arabian-bakhoor` | `https://bakhoorstore.com/blogs/how-to-burn`、`https://emiratespride.com/...` | `bakhoorstore` 无静态步骤图；`emiratespride` 跳转页返回 HTTP 404 | Attar Mist + EastEast + Giorgia Rigano |
| `arabian-bakhoor` | `https://mashq.ae/blogs/news/mabkhara-guide-arabian-incense-burners`、`https://www.oudsaray.ae/...`、`https://noratrading.ae/...`、`https://premierepeau.com/...` | 下载目检分别为现代 3D 打印白色方块炉、商业品牌罐包装、大理石现代电炉、树皮原乳香泪滴（非浸香木片），均不符合传统雕花铜/木炭炉审美观，主动剔除 | 保留 V&A、`easteast.world`、Attar Mist、Giorgia Rigano 6 张传统真拍 |
| `arabian-bakhoor` | `https://cdn.easteast.world/uploads/post_image/4665/...`（`easteast_2.jpg`） | 人工目检发现炉座底部带有红色通电开关（属电插款），不符合本场景炭火薰木设定，主动剔除 | 选用同专题无电源开关的经典塔形香炉 `4666` |
| `espresso-latte-art` | `https://espressooutlet.com/blogs/news/latte-art-rosetta-pouring-technique`、`https://clivecoffee.com/blogs/learn/the-top-6-latte-art-mistakes`、`https://chambers.coffee/...` | 前两页正文步骤图由前端/视频嵌入，静态抓取仅得磨豆机或 320px 缩略图；`chambers.coffee` 连接超时 | Five Senses Coffee 完整 1200×810 六步实拍组图（含 24 格连续俯拍） |
| `south-american-mate` | `https://yerbamateargentina.org.ar/en/yerba-mate/how-to-prepare-a-good-mate/`（及西语路径） | 返回 HTTP 404；实际英文页 `traditional-mate.html` 仅提供 `160×160` 圆形小缩略图，分辨率过低放弃 | Urushop 2016 年 1024×768 实拍全流程 + YVY Maté 3256×3256 传统银边葫芦杯实拍 |
| `south-american-mate` | `https://materosunidos.ca/blogs/discover-yerba-mate/how-to-prepare-mate-a-beginners-guide`（`IMG20230901150218-EDIT.jpg`）、`https://mategringonate.com/learn` | 前者目检为泳池边带柠檬的玻璃杯冷泡（tereré）而非传统热泡葫芦杯；后者正文无静态图片 | 同上 |
| `south-american-mate` | `https://yvy-mate.fr/.../montanita.jpg` | 画面覆盖大号法文标注箭头（`La montañita` / `Le puits`）且背景含商业牛皮纸袋，改用更干净的 Urushop 俯拍实图 `03-montanita-slope-top-view.jpg` | Urushop `IMG_9934-1024x768.jpg` |
| `turkish-cezve-coffee` | `https://ich.unesco.org/en/RL/turkish-coffee-culture-and-tradition-00645`、`https://api.vam.ac.uk/v2/objects/search?q=turkish+coffee+pot+copper` | UNESCO 页图库由脚本动态加载未在静态 HTML 返回直接图链；V&A 精确检索返回 0 条 | CNN Travel 纪实摄影 + Günter Coffee Roasters + Lezzet Coffee + Tasting Table |
| `turkish-cezve-coffee` | `https://roasterlab.com.tr/en/stories/how-to-make-turkish-coffee`（`cezve.jpg`、`turk-kahvesi-lifestyle-v2.jpg`）、`https://www.cahvee.com/.../kumda-pisen-turk-kahvesi-kapak.jpg`、`https://www.lezzetcoffee.com/images/brew-water-pour.webp` | 下载后人工目检判定存在明显 AI 合成特征（如裸手捏高温铜壶口沿、金色细沙上异常规整的大颗咖啡豆、无手悬空倒水或大面积商业包装袋），全部主动剔除 | CNN Travel 真实土耳其希林杰热沙铜盘照（`02`）与铜壶倾注照（`04`）+ Lezzet 真实起沫与俯拍倾注实拍（`03`/`05`） |
| `turkish-cezve-coffee` | `https://colipsecoffee.com/blogs/coffee/sand-coffee`（`sand-coffee.webp`）、`https://uniqueistanbulexperiences.com/...`、`https://freshcup.com/brewing-turkish-coffee/` | `colipse` 手指握柄观感可疑故未采用；`uniqueistanbulexperiences` 抓取到的多为土耳其菜肴配图；`freshcup` 为咖啡师酒精炉人物特写而非沙盘煮制 | 以上 6 张高匹配度真实摄影 |
