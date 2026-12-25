# 并行组 2D 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**4 / 4**（全部 4 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**21 张**（19 张 JPEG + 2 张 WebP；全部经 `curl` 实下载、`file` 命令校验为有效图像，并逐张人工目检确认均为真实工艺摄影、与对应步骤一致、无 AI 合成图及无关水印）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `chinese-sugar-painting` | 糖画 / 铜勺糖画 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `chinese-water-calligraphy` | 水写地书 / 清水地书 | 3 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `chinese-seal-stamping` | 篆刻与钤印 / 朱泥钤印 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `jingdezhen-blue-white` | 青花瓷手绘 / 素坯青花 | 4 步（含静看/完成） | 6 张（4 JPG + 2 WebP） | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **4 个场景均无缺图**（每场景 5–6 张，均超过 ≥ 2 张标准并覆盖全部主要步骤与完成态）。以下细项需在后续 3D 美术与专卡核查时留意：

1. **`chinese-seal-stamping`（篆刻与钤印）步骤 3「手执印章垂直按压落印」实拍说明**：
   - 本批曾于 `asiasealart.jp` 检索到一张手持石章悬于宣纸上方的构图照，但高分辨率目检后识别出其人物手指与印面篆文存在明显 AI 生成特征，依「优先真实照片、杜绝虚假图」原则已全部剔除。
   - 现保留的 5 张均为 100% 真实摄影：`01`（木印床夹青田石与铁刻刀实刻、带白石屑）、`02`（香港茶具文物馆实拍印石与刻刀形制）、`03`（真实桌面青花瓷印泥盒与艾绒朱砂印泥）、`04`（朱砂印泥纤维质感特写）、`05`（蘸满朱泥的方石章与宣纸朱红印影实拍），已完整覆盖全部材质与起落状态；若后续 3D 动效需补充真人垂直按压手势实拍，可结合公开篆刻教学视频逐帧参考。
2. **`jingdezhen-blue-white`（青花瓷手绘）步骤 1/3 工坊图尺寸与窑烧简化说明**：
   - `references/01-cobalt-painting-rings-on-wheel.webp` 与 `references/04-glazing-painted-bowl-on-wheel.webp`（来源：`porcelaincharm.com`，432×768 px）为景德镇真实工坊竖拍画面，画面角落带有「绘画」「施釉」中文工序小标，清晰还原了转盘画弦纹、勾花瓣以及未烧钴料呈深灰褐色施釉的真实状态；成品瓷碗高分辨率造型、分水浓淡与透明釉高光请以 `05`（3391×3391 px）与 `06`（3906×3906 px）为主参考。
   - 真实景德镇青花瓷需先罩釉再经约 1300℃ 高温烧窑，原本灰暗的氧化钴料方能化作清亮钴蓝；本场景按 `overall-table.md` 交互规划省略高温烧窑环节，在步骤 3 施釉后以简洁光影过渡呈现成瓷釉下青花效果，并已在 `intro.md` 与 `storyboard.md` 中如实交代。
3. **`chinese-sugar-painting`（糖画）底板材质对照**：
   - `references/02`、`03`、`05` 展示最常见的白色光滑大理石板（与本场景 3D 设定一致），`references/04`（Wikimedia Commons）则以光滑铜板呈现近距离平铲起糖画与琥珀焦糖半透明折光细节，3D 材质开发时请以白色大理石板为主底面，参照 `04` 的焦糖透光与贴板铲离质感。
4. **文化边界与专卡后续**：
   - 本组 4 个场景均已核对文化边界：`chinese-water-calligraphy` 在 `intro.md` 中明确写明其为上世纪九十年代起兴起于中国城市公园的日常休闲练字方式，不包装成古代神秘仪式；`chinese-seal-stamping`、`chinese-sugar-painting`、`jingdezhen-blue-white` 均采用原创简洁纹样，不复刻名家印章或特定馆藏纹样，无功效、开运或疗愈承诺。后续进入开发前仍须按仓库规范逐项补建各自专卡（`chinese-sugar-painting`、`chinese-dishu`、`chinese-seal-stamping`、`jingdezhen-blue-white`）。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| 全部 4 场景 | `commons.wikimedia.org` / `en.wikipedia.org`（初始采用通用浏览器 UA 批量抓取） | HTTP 429（Wikimedia 限流拦截自动化请求） | 改用规范说明性 User-Agent 并降低请求频次后正常获取全部高清原图/缩略图 |
| `chinese-seal-stamping` | `https://www.inkston.com/stories/guides/chinese-seal-paste-guide/` 与 `.../how-to-carve-a-chinese-seal/` | HTTP 404（路径调整为 `/chinese-seal-paste/` 与 `/chinese-seals/`） | 访问正确路径后另行筛选；其印泥盒为纯白抠图底、印影含宗教经文，最终改用更贴近实景与中性主题的 Commons 及 AsiaSealArt 实拍 |
| `chinese-seal-stamping` | `https://www.syoyu-e.com/` | HTTP 403 Forbidden | 改用 Wikimedia Commons 篆刻现场与博物馆藏品实拍 |
| `chinese-seal-stamping` | `https://www.michihamono.co.jp/c/column/tenkoku`、`https://asiasealart.jp/blogs/news`、`https://www.syoyu-e.com/c/tenkoku` | HTTP 404（栏目路径不存在） | 通过 `asiasealart.jp/sitemap.xml` 找到具体文章页并核验实拍图 |
| `chinese-seal-stamping` | `https://ich.unesco.org/en/RL/art-of-chinese-seal-engraving-00217` | 页面可访问（HTTP 200），但未返回可直链下载的工艺照片资源 | 改用 Wikimedia Commons `Category:Seal_carving` 与香港茶具文物馆实拍 |
| `chinese-seal-stamping` | `asiasealart.jp` 部分文章配图（`14d885b8...webp`、`ba39988c...png`、`eb7bbc1d...jpg`、`e749aee8...png`） | 成功下载，但高分辨率人工目检判定为 AI 生成展示图或含日文宣传字样，依规剔除删除 | 仅保留该站真实工作台实拍 `unnamed.jpg`（青花印泥盒挑泥），其余步骤改用 Wikimedia Commons 实拍 |
| `chinese-seal-stamping` | Wikimedia Commons `File:HK_Admiralty_..._Px3_059.jpg`、`File:Round_seal_and_red_ink_pad.jpg`、`File:放情物外印.jpg` 等 | 分别因图片倒置、现代塑胶章垫不符传统器物、黑白低分辨率扫描图等原因，目检筛选后删除 | 保留 `01`–`05` 五张实拍清晰图 |
| `jingdezhen-blue-white` | `https://commons.wikimedia.org/wiki/Category:Porcelain_manufacturing_in_Jingdezhen` | HTTP 404（分类名不存在） | 改用 `Category:Jingdezhen`、`porcelaincharm.com` 工坊实拍与 `mudandleaves.com` 景德镇瓷坊纪实文章 |
| `jingdezhen-blue-white` | `mudandleaves.com` 同文其余图片（`IMG_3439.jpg`、`IMG_3440.jpg`、`IMG_3430...jpg`、`IMG_3427.jpg`、`DSC09504.jpg`）及 `jingdezhenheritage.com` `craft-artisan-hand-painting-porcelain-vase.webp` | 目检发现分别为窑变废品、釉上粉彩/斗彩绘色阶段或粉彩百花瓶，与本场景「釉下素坯青花」工序不符，筛选后删除以避免误导 | 保留同源真实青花画桌照 `03` 与手绘青花瓷碗成品照 `05`、`06`，配 `porcelaincharm.com` 素坯画弦与施釉图及 Commons 景德镇青花画工照 |
| `chinese-sugar-painting` / `chinese-water-calligraphy` | Wikimedia Commons 同分类多张冗余街头/人群远景照（如海口转盘图、人群遮挡水书图等） | 与已选近景步骤图重复或人物遮挡主体，人工筛选后删除 | 各保留最清晰、步骤对应最准确的 5 张实拍 |
