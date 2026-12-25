# 并行组 3D 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**5 / 5**（全部 5 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**28 张**（26 张 JPEG + 2 张 PNG；全部经 `curl` / HTTP 实下载、`file` 命令确认有效图像格式，并逐张人工目检确认为真实摄影或博物馆藏品实拍、与对应步骤一致、无 AI 合成图）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `dot-pattern-stone` | 圆点曼陀罗画 / 同心点彩盘 | 4 步（含静看/完成） | 5 张（3 JPG + 2 PNG） | 齐全 |
| `henna-mehndi-drawing` | 指甲花彩绘 / 海娜细纹 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `malian-bogolanfini` | 马里泥染布 / 河泥绘布 | 4 步（含静看/完成） | 6 张（6 JPG） | 齐全 |
| `polynesian-tapa-cloth` | 波利尼西亚树皮布 / 木槌拓皮 | 4 步（含静看/完成） | 6 张（6 JPG） | 齐全 |
| `dipped-beeswax-candle` | 蘸蜡制烛 / 层蘸蜂蜡 | 4 步（含静看/完成） | 6 张（6 JPG） | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **5 个场景均满足且超出 ≥ 2 张可用真实参考图标准**（每场景 5–6 张）。以下具体细节、缺口与文化/工艺简化边界供后续 3D 开发与来源专卡撰写时对照留意：

1. **`polynesian-tapa-cloth`（波利尼西亚树皮布）步骤 2「现场手持颜料布团在拓板上揉擦」单帧实拍缺口说明**：
   - 未找到可公开直链下载且画面清晰的「匠人手持赭料布团正在木拓板上揉擦树皮布瞬间」实拍照片（检索到的揉拓现场演示主要存于视频平台或受权限限制图库）。
   - 现保留的 6 张均为高质量博物馆藏品与工艺现场实拍：`01`（Wikimedia Commons 实拍坐席木槌捶打构树内皮于长木砧 *tutua* 上，背景亦可见木拓板）、`02`（新西兰蒂帕帕国家博物馆萨摩亚纵纹硬木槌 *i'e*）、`03`（密苏里大学人类学博物馆萨摩亚雕纹木拓板 *'upeti*）、`04`（蒂帕帕博物馆萨摩亚草绳浮雕拓板 *'upeti fala*）、`05`（史密森尼库珀·休伊特博物馆揉拓树皮布成品 *siapo 'elei*）、`06`（密苏里大学人类学博物馆构树皮纤维与天然赭黑颜料微距特写）。上述组合已完整交代工具形制、捶打动作、拓板浮雕结构与揉拓后成色；如 3D 动效需核对揉擦手势节奏，建议开发时补充观看太平洋博物馆公开揉拓纪录片片段。
   - **文化边界**：筛选时已主动淘汰蒂帕帕网页中带有汤加王室纹章及现代飞机纹样的 *ngatu* 照片；文案与分镜严守「采用原创大地色几何格纹、不复刻王室谱系或神圣徽记」原则，并如实说明萨摩亚（*siapo*）、汤加（*ngatu*）、斐济（*masi*）、夏威夷（*kapa*）等诸岛共有传统与差异。
2. **`dot-pattern-stone`（圆点曼陀罗画）底材对照与 `PRODUCT_ORIGINAL` 边界**：
   - 参考图 `02`/`03`（`Rock Painting 101`）以哑光黑圆木片分步演示中心点到同心外环的真实递进过程，左下角带有原博客署名小字；`01`（800×800）、`04`（手托深灰点彩卵石与颜料盘）和 `05`（2837×2837 暖色微凸点彩特写）补充了天然圆石、粗细点画棒与暖色光泽质感。
   - **文化边界**：按规划归属 `PRODUCT_ORIGINAL`，`intro.md`、`storyboard.md` 与 8 语种名称均已严格避开宗教“曼陀罗仪轨”称谓与疗愈/开运暗示，仅如实呈现现代欧美及网络流行的圆石同心点彩手工。
3. **`henna-mehndi-drawing`（指甲花彩绘）载体替换与氧化时长简化说明**：
   - 现有 5 张实拍图全部为真实手部海娜彩绘（涵盖执锥挤线 `01`、新鲜微凸膏线与锥筒 `02`/`03`、干膏裂开剥落露亮橙底色 `04` 以及 8 小时→24 小时→48 小时自然氧化转深棕红对照 `05`）。
   - 本场景 3D 实现按规划改以素白陶瓷手模作为器物载体（非真人皮肤），使用原创花藤纹样，不冒充特定宗教婚礼仪式；真实海娜干膏剥落后需数小时至两日氧化沉色，分镜步骤 3 中已如实说明采用柔和渐变缩略该时长。
   - 另：`05-stain-oxidation-to-reddish-brown.jpg` 原始 CDN 链接扩展名为 `.png`，但经 `file` 校验其真实字节流为 JPEG 图像，落盘已规范保存为 `.jpg` 后缀。
4. **`malian-bogolanfini`（马里泥染布）步骤图分辨率与文化边界说明**：
   - 现场泥绘两张特写图（`02` 549×413 px、`03` 587×428 px，均来自 `contemporary-african-art.com` 纪实页面）清晰展示了灰黑发酵河泥罐、细木枝/绘具在黄棉布上勾画几何线条的真实动作；高分辨率织纹、拼接窄幅手织布缝线与漂洗成色请结合 `01`（1280×888）、`04`（2500×1875）、`05`（1280×960）及 `06`（1280×1920）综合参考。
   - **文化边界**：严格采用原创抽象几何带纹与折线，不复制班巴拉成人礼、猎人防护或秘社符号含义；后续建专卡须新建 `malian-bogolanfini`，绝不绑定 `bambara-bamana.md`。
5. **`dipped-beeswax-candle`（蘸蜡制烛）蘸次简化与悬架参考说明**：
   - 真实手工蘸制一对蜂蜡长锥烛通常需重复浸提冷却 25–40 次；分镜按交互节奏凝缩为 5–6 轮明显增厚的层蘸循环。
   - 参考图兼顾了两种传统形态：`02`/`04`/`05` 展示经典成对棉芯连挂手蘸与冷却后的水滴蜡尖，`01`/`03`/`06` 展示隔水深桶熔蜡、金属悬架齐蘸与最终温润蜜黄蜡身质感。无宗教圣烛祝福表述。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| 全部 5 场景 | `https://commons.wikimedia.org/w/api.php`（连续短间隔查询 `Category:Candle-makers`、`Category:Tapa_cloth`、`Category:Bògòlanfini`、`Category:Mehndi` 及搜索接口） | HTTP 429 Too Many Requests（代理出口触发 Wikimedia 频控） | 改为单次合并 `titles=...&prop=imageinfo` 批量查询并拉大请求间隔后成功获取所需全部 Wikimedia Commons 实拍图 |
| `dot-pattern-stone` | `https://news.foxchapelpublishing.com/wp-content/uploads/2018/08/dot1-3.png` | 虽下载成功，但目检画面中央绘有英文单词 “dream”，不符合中性纯几何同心点彩设定，已淘汰删除 | 选用同站纯几何点彩圆石与调色盘实拍 `finished-rock-1.png` 及 `Rock Painting 101` 分步图 |
| `dot-pattern-stone` | `https://www.teachkidsart.net/wp-content/uploads/2019/01/{1..7,9}.png` | 虽下载成功（800×800 PNG），但目检均为卡通表情/风景点彩画或带标题文字拼图，非同心圆点结构，仅保留工具材料全览实拍 `8.png` | 保留 `8.png` 作为工具与圆石参考，主图案步骤采用 `Rock Painting 101`、`Fox Chapel` 与 `Ranger Ink` 实拍 |
| `henna-mehndi-drawing` | `https://hennacat.com/...` | 连接被远端主动关闭（Remote end closed connection） | 改用 `luxeorganichenna.com` 干膏剥落与氧化进程实拍及 Wikimedia Commons 高清图 |
| `henna-mehndi-drawing` | `https://gopi-henna.com/blogs/news/how-to-hold-a-henna-cone`（`DSC09754` / `DSC09753`）与 `https://commons.wikimedia.org/wiki/File:Henna_painting_(6277548601).jpg`、`https://cdn.shopify.com/.../custom_resized_ff9eb3f6...jpg` | 虽下载成功，但目检分别为正面人物肖像、展位合照及贴满医用胶带与剪刀的护理照，偏离挤线/褪膏工艺主体，已筛选剔除 | 保留 Wikimedia Commons 执筒实拍、新鲜膏纹与锥筒俯拍、双掌细纹及 `luxeorganichenna` 剥落氧化图 |
| `malian-bogolanfini` | `https://www.metmuseum.org/...`（经检索跳转访问 Met 藏品页） | HTTP 429 Too Many Requests（大都会博物馆网站限流） | 改用 `rubiahandwork.org` 马里塞古工坊实拍、`contemporary-african-art.com` 河泥绘布特写及 Wikimedia Commons 马里实拍全幅泥染布 |
| `polynesian-tapa-cloth` | `https://byu.edu/...`（检索跳转之 BYU 树皮布介绍页） | HTTP 403 Forbidden | 改用新西兰蒂帕帕国家博物馆（Te Papa）、美国密苏里大学人类学博物馆与史密森尼库珀·休伊特博物馆藏品实拍 |
| `polynesian-tapa-cloth` | `http://www.siapo.com/making-siapo.html`、`https://www.tepapa.govt.nz/discover-collections/read-watch-play/pacific/tapa-pacific-style/making-tapa` | HTTP 404 Not Found（旧路径失效）；`http://www.siapo.com/about-siapo.html` 所载图片经核验为低分辨率旧装饰小图（98–455 px） | 直接访问 Te Papa 藏品页（`object/148134`、`object/163830`）、密苏里大学线上展及 Wikimedia Commons `File:Beating_siapo.jpg` |
| `polynesian-tapa-cloth` | `https://www.tepapa.govt.nz/assets/76067/1695767589-ngatu-tapa-cloth.jpeg`、`https://hmsc.harvard.edu/files/2025/08/reggie-727x1024.jpg` | 虽下载成功，但目检前者绘有汤加王室徽记与飞机图案（避免文化边界风险），后者为艺术家个人肖像，已筛选剔除 | 选用纯大地色几何纹样的 Cooper Hewitt 萨摩亚 *siapo 'elei* 与密苏里大学树皮布特写 |
| `dipped-beeswax-candle` | `https://woodlarkblog.com/...`（经检索跳转） | 代理隧道返回 503 Service Unavailable | 改用 `homestead-honey.com` 与 `themakinglife.com` 两套完整高清手蘸蜂蜡步骤实拍 |
| `dipped-beeswax-candle` | `https://warmthandweather.ca/cdn/shop/articles/Candle_Dipping_cover_1445x.png` 与 `https://homestead-honey.com/wp-content/uploads/2013/12/Candles3.jpg` | 虽下载成功，但目检前者底部带宣传标题与网址横幅、后者为幼童人物特写，已筛选剔除 | 保留同组纯净工艺步骤图（深桶注蜡、双芯初浸、悬架下沉、早期挂蜡、成对垂凉、成品近景） |
