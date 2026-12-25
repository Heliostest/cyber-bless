# 并行组 1A 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**4 / 4**（全部 4 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**18 张**（全部经 `curl` 实下载、`file` 命令校验为有效 JPEG/PNG 图像，并逐张人工目检确认与对应步骤一致）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `japanese-karesansui` | 枯山水 / 白砂耙纹 | 3 步（含静看/完成） | 4 张（3 JPG + 1 PNG） | 齐全 |
| `japanese-bonseki` | 盆石 / 黑盘扫砂 | 4 步（含静看/完成） | 4 张（4 JPG） | 齐全 |
| `east-asian-ink-grinding` | 研墨 / 慢研松烟 | 3 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `japanese-dorodango` | 光面泥团子 / 光润泥球 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **4 个场景均无缺图**（每场景 4–5 张，均超过 ≥ 2 张标准并覆盖全部主要步骤与完成态）。以下细项需在后续 3D 美术与专卡编写时留意：

1. **`east-asian-ink-grinding`（研墨）步骤 1 水器形态差异**：
   - `references/02-drip-water-on-inkstone.jpg`（来源：PIGMENT TOKYO）清晰展示了向石砚砚堂滴入数滴清水的动作，但图中使用的是金属水匙（水匙）而非瓷质水滴器（水滴 / suiteki）。原尝试下载 Wikimedia Commons 瓷水滴器图 `File:Water-dropper.jpg` 时遭遇 HTTP 429 限流，另一张 `File:Ink_Stone_and_Dropper.jpg` 背景为人工抠图纯黄底，均未保留。若后续 3D 建模需参考传统青瓷水滴器具体器型，可待限流恢复后补采博物馆藏品图。
2. **`japanese-dorodango`（光面泥团子）步骤 3 抛光织物与分辨率说明**：
   - `references/04-cloth-polishing.jpg`（来源：HoiClue，420×560 px）展示的是日本儿童手作中最常见的用丝袜/细软织物抛光泥球的真实手法，清晰度偏中等但动作准确；场景最终材质与亚麻布托底质感请同时结合高分辨率的 `references/05-polished-dorodangos.jpg`（Wikimedia Commons，960×720 px，置于天然亚麻软布与木托上的 5 颗不同光泽阶段泥球）参照。
3. **`japanese-bonseki`（盆石）步骤 2 羽刷近景分辨率说明**：
   - `references/02-bonseki-artist-at-work.jpg`（来源：Wikimedia Commons 原图即 450×338 px）虽尺寸较小，但真实呈现了手持白色鸟羽沿弧扫出白砂浪纹、黑漆盘内置小圆筛的完整细节；高光黑漆盘与白砂细粒质感请以同目录 960×720 px 的 `01 / 03 / 04` 三张细川流实拍为主参考。
4. **文化边界与专卡后续**：
   - 本组 4 个场景的 `intro.md` 与 `storyboard.md` 均已按 `overall-table.md` 边界要求避开功效、疗愈、开运或宗教仪轨承诺；后续进入场景开发前仍需按仓库规范补建各自文化来源专卡（`japanese-karesansui`、`japanese-bonseki`、`east-asian-ink-grinding`、`japanese-dorodango`）。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| `japanese-karesansui` | `https://najga.org/7-common-raking-patterns-in-japanese-dry-landscape-gardens/` | HTTP 403（Cloudflare 拦截） | Wikimedia Commons 银阁寺庭师耙砂照与「箒目」示意图 |
| `japanese-bonseki` | `https://www.bonseki.gr.jp/` | 连接超时 / 无响应（HTTP 000） | Wikimedia Commons `Category:Bonseki` 细川流公开演示与成品实拍 |
| `japanese-bonseki` | `https://commons.wikimedia.org/wiki/File:Mt_fuji_bonseki.jpg` | 已成功下载（450×236 黑白图），但与高分辨率彩照 `03-bonseki-tray-mountains.jpg` 重复，人工筛选后删除 | 同组细川流高分辨率彩照 `01`–`04` |
| `east-asian-ink-grinding` | `https://beyond-calligraphy.com/how-to-grind-ink/` | HTTP 404（页面路径失效） | PIGMENT TOKYO 研墨步骤专题页（`https://pigment.tokyo/blogs/article/grind-sumi-ink`） |
| `east-asian-ink-grinding` | `https://upload.wikimedia.org/wikipedia/commons/3/3e/Water-dropper.jpg` | HTTP 429（返回 HTML 限流页，已依规删除） | `02-drip-water-on-inkstone.jpg`（PIGMENT TOKYO 滴水实拍） |
| `east-asian-ink-grinding` | `https://commons.wikimedia.org/wiki/File:Ink_Stone_and_Dropper.jpg` | 已下载，但人工目检为人工纯黄抠图底、色彩失真，筛选后删除 | `01-duan-inkstone.jpg` + `02-drip-water-on-inkstone.jpg` |
| `japanese-dorodango` | `https://web-japan.org/trends01/article/011005sci_r.html` | HTTP 403 拒绝访问 | Wikimedia Commons + INAX 活态博物馆 + るるぶKids + HoiClue |
| `japanese-dorodango` | `https://www.dorodango.com/making` | HTTP 404（站点仅首页与 `/gallery` 有效） | るるぶKids 裹细土照 + INAX 活态博物馆掌心抚球照 + HoiClue 软布抛光照 |
| `japanese-dorodango` | `https://livingculture.lixil.com/ilm/wp-content/uploads/2022/08/dorodango_05.jpg` 与 `dorodango_07.jpg` | 已下载且画质清晰，但分别展示金属环削球与玻璃瓶口压光（INAX 馆特有教具），与本场景徒手揉圆 + 软布抛光不符，筛选后删除以避免误导 | 保留同源的 `dorodango_06.jpg`（掌心滚抚细土），配 HoiClue 织物抛光照与 Commons 亚麻布成品照 |
| 全部 4 场景 | `https://commons.wikimedia.org/w/api.php` / `https://en.wikipedia.org/w/api.php`（脚本自定义 UA） | HTTP 429（Too Many Requests） | 改用标准浏览器 UA 低频抓取 Wikipedia/Wikimedia Commons 网页及图片直链成功 |
