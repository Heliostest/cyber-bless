# 并行组 2C 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**5 / 5**（全部 5 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**25 张**（每场景 5 张，全部经 `curl` 实下载、`file` 命令校验为有效 JPEG/PNG 图像，并逐张人工目检确认无 HTML 误存、无无关配图且与步骤吻合）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `chinese-stone-rubbing` | 传拓 / 捶拓碑纹 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `wax-resist-batik` | 蜡染（点蜡） / 点蜡蓝布 | 4 步（含静看/完成） | 5 张（4 JPG + 1 PNG） | 齐全 |
| `japanese-orizome` | 折染和纸 / 折纸浸染 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `east-asian-stab-binding` | 东亚线装书装帧 / 四目线装 | 3 步（含静看/完成） | 5 张（5 JPG） | 齐全 |
| `indian-block-printing` | 印度手印木版布 / 木版印布 | 4 步（含静看/完成） | 5 张（5 JPG） | 齐全 |

---

## 二、缺图 / 未核实项与视觉适配说明

本组 **5 个场景均满足 ≥ 2 张可用参考图标准（各 5 张）**，但存在以下 3 处细分步骤缺口或分辨率适配事项，供后续 3D 美术与专卡核查参考：

1. **`wax-resist-batik`（蜡染）步骤 3「沸水/热水退蜡」独立过程图缺口**：
   - 未在当前可访问的贵州本地或博物馆页面获取到清晰的“热水锅煮退蜂蜡、浮蜡脱离布面”独立实拍图（曾从 Amity Farm Batik 下载 `IMG_0100/0103/0110` 退蜡照，但人工目检为现代西洋电熨斗隔纸烫蜡，与贵州传统热水退蜡不符，已删除）。
   - 当前采用史密森民俗节贵州雷山苗族实物对照图 `04-wax-resist-to-indigo-contrast.jpg`（左侧未染黄蜡素布、右侧退蜡后蓝白花布）与 `05-finished-indigo-batik-crackle.jpg`（退蜡后冰纹特写）作为步骤 3 过渡与结果参考。后续开发时需结合实地文献补核退蜡水汽与浮蜡分离的动态视觉。
2. **`chinese-stone-rubbing`（传拓）步骤 1 与步骤 2 户外石碑图分辨率偏小**：
   - 奈良县下市町政府公开拓本教程的 `01-brush-tamping-damp-paper.jpg`（340×256 px）与 `03-stele-inking-two-dabbers.jpg`（340×256 px）分辨率较低，但真实记录了湿纸覆石、棕刷隔布捶打与双手执拓包分遍上墨的完整动作。
   - 3D 材质、拓包手法与黑白拓片质感请重点结合高分辨率的 `02-ink-dabber-patting-relief.jpg`（615×462 px，东南大学实拍白布拓包近景）、`04-finished-bamboo-stone-rubbing.jpg`（1290×964 px，帕尔马博物馆竹石拓片）与 `05-finished-stele-rubbing-scroll.jpg`（1600×1429 px，澳大利亚博物馆碑帖拓卷）。
3. **`indian-block-printing`（印度手印木版布）成品与木印图分辨率说明**：
   - `04-carved-wooden-blocks-collection.jpg` 与 `05-finished-geometric-block-printed-cloth.jpg`（Mata Traders，480×319 px）尺寸中等，但俯拍木印背柄与阿吉拉克几何成品纹样极清晰；蘸色、长案绷布与逐格套印的高清材质光影请以三张 1000×667 px 的印度孟买理工学院 D'Source 桑加内尔/阿吉拉克现场实拍（`01`、`02`、`03`）为主。
4. **文化边界与专卡后续**：
   - 5 个场景均已按要求去除营销、开运与疗愈表述，采用原创对称花草/几何纹样，并保持准确地域与工艺归属（贵州铜蜡刀画蜡并与印尼峇迪区分、中/日/韩/越共有四目线装、印度古吉拉特/拉贾斯坦与巴基斯坦信德木版印染）。后续进入场景开发前需按 `docs/scene-provenance.md` 补建各自专卡。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| 全部 5 场景 | `https://commons.wikimedia.org/wiki/Category:Stone_rubbings`、`Category:Culture_of_Miao_people`、`Category:Batik`、`Category:Block_printing_in_India`、`Category:Bagru_print`、`Category:Ajrakh`、`Category:Bagh_print` 及多篇中英日维基百科 / Wikibooks 页面 | HTTP 429（Too Many Requests，Wikimedia 触发自动化限流） | 改采博物馆、大学、政府公开指南与专业工艺档案站点（D'Source、史密森、澳大利亚博物馆、帕尔马中国艺术博物馆、东南大学、暨南大学、下市町、Highland Print Studio、Aruhi 等） |
| `chinese-stone-rubbing` | `https://www.vam.ac.uk/blog/caring-for-our-collections/ink-rubbings-are-easy-apparently` | HTTP 202（站方反爬校验挑战，未予绕过） | 东南大学传拓课堂实拍 + 下市町石碑拓本指南 + 帕尔马及澳大利亚博物馆馆藏图 |
| `chinese-stone-rubbing` | `https://www.siva.edu.cn/upload/images/2024/6/77dd1787bdbd5c6a.webp` 等 4 张上海视觉艺术学院体验图 | HTTP 404（图床文件已失效） | 东南大学 `law.seu.edu.cn` 实拍图 + 下市町政府公开指南 |
| `chinese-stone-rubbing` | `https://www.swu.edu.cn/...`（西南大学页面）、`necoast-nsa.gov.tw`、`wlthq.gov.cn` | HTTP 412 / 代理隧道 HTTP 503 不可达 | 东南大学 + 帕尔马博物馆 + 澳大利亚博物馆 |
| `chinese-stone-rubbing` | `https://www.qdhhc.edu.cn/photo/product/20230417150428NPD4FN.jpg` | 已下载但人工目检为公众号二维码，依规删除 | 其余 5 张实拍与博物馆藏品图 |
| `chinese-stone-rubbing` | `http://www.shiyizhang.com/d/file/690e3a7eaf17b8f8aff3e098b34f2673.jpg` 及 `blog.sapporo-ryu.com` 电视截图 | 分别为朱红拓印（非黑墨拓）或带较重电视节目字幕条，人工筛选后放弃删除 | 无字幕黑墨拓实拍（`01`–`05`） |
| `wax-resist-batik` | `ihchina.cn`（中国非遗网）、`chinatravelplus.com`、`hrbtv.net`、`fl.uestc.edu.cn` | 连接超时 / HTTP 503 / HTTP 202 无正文图片 | 史密森民俗节（`festival.si.edu`）、暨南大学传统文化传承基地（`ccjd.jnu.edu.cn`）、CGTN 贵州苗族蜡染专题 |
| `wax-resist-batik` | `https://amityfarmbatik.com/wp-content/uploads/2019/08/IMG_0100-1024x768.jpg` 等 3 张退蜡图 | 已下载但人工目检展示现代电熨斗隔纸熨蜡（非贵州热水煮退蜂蜡工艺），为避免误导已删除 | 史密森对照图 `04` + 暨南大学退蜡冰纹特写 `05` |
| `japanese-orizome` | `judithcampanaro.com`、`perol.jp` | HTTP 403 拒绝访问 / 连接超时 | Aruhi（`aruhi.io`）2K 高清步骤四联图与成品图 + PAC Fabric Dye 沥干实拍 |
| `east-asian-stab-binding` | `ndl.go.jp`（日本国立国会图书馆） | 代理隧道返回 HTTP 503 不可达 | Highland Print Studio（`highlandprintstudio.co.uk`）全流程高清实拍 + Binding Unfolded 19 世纪靛蓝封面实物图 |
| `indian-block-printing` | `studiobagru.com`、`weaveofculture.com`、`dsource.in/resource/bagru-block-printing/making-process` | HTTP 404（页面或子路径不存在） | IIT Bombay D'Source 桑加内尔（`sanganer-block-printing`）与古吉拉特阿吉拉克（`ajrakh-block-printing-kutch-gujarat`）making-process 1000px 实拍 + Mata Traders 木印与成品图 |
| `indian-block-printing` | `https://www.dsource.in/sites/default/files/resource/sanganer-block-printing/making-process/minigallery/12581/07.jpg` 与 `08.jpg` | 已下载但人工目检为线描手绘插图（洗布与晾布），优先保留真实照片故删除 | 同源真实工艺照片 `01`–`05` |
