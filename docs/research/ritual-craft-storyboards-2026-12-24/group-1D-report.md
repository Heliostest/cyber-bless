# 并行组 1D 分镜稿包产出报告

完成日期：2026-12-25（UTC+8）｜输出根目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **完成数**：**3 / 3**（全部场景文件夹、四项交付件与真实参考图均齐全，经 `file` 命令校验全部为有效图像文件）
- **参考图总数**：**14 张**（`japanese-kintsugi` 5 张、`himalayan-singing-bowl` 5 张、`andean-rainstick` 4 张）
- **仓库约束核验**：未修改 `/workspace/cyber-bless` 仓库，未编写场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文标题 | 分镜步数 | 参考图数量 | 交付件核验 |
|---|---|---:|---:|---|
| `japanese-kintsugi` | 金缮补器 | 4 步（含静看完成） | 5 张（全部 JPEG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |
| `himalayan-singing-bowl` | 钵沿泛音 | 3 步（含可持续演奏 + 静听余韵） | 5 张（全部 JPEG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |
| `andean-rainstick` | 缓倾雨棒 | 3 步（含可持续翻转 + 雨声渐止） | 4 张（3 JPEG + 1 PNG） | `storyboard.md`、`intro.md`、`names.md`、`references/sources.md` 齐全 |

## 二、缺图 / 未核实项与视觉边界说明

1. **`japanese-kintsugi`（金缮补器）**
   - 已覆盖碎陶待拼（`01`）、细笔描刷红褐生漆（`02`）、红漆覆敷细金粉（`03`）、同器完工金线对照（`04`）及博物馆粗陶茶碗静置态（`05`）。
   - **缺口说明**：传统金缮步骤 3 中「竹制毛管（粉筒 / funzutsu）凌空轻撒金粉」与「软毛刷拂净余粉」的单一高清特写未在可直访开放源中获取到；目前用真实传统金缮工序中的「真绵敷金粉使红漆转金线」实拍（`03-applying-gold-powder.jpg`）与「拂净余粉后的同器完工对照」（`04-kintsugi-repaired-lid.jpg`）组合覆盖该步骤。
   - **工序边界**：交互已按需求浓缩为「拼合→描漆→撒金拂粉→静看」，真实传统金缮还包含麦漆粘合、漆室阴干、锖漆填缝与水磨等长周期工序，文案未夸大或包装心理疗愈功效。

2. **`himalayan-singing-bowl`（钵沿泛音）**
   - 已覆盖手工锻打铜钵轻叩起音（`01`）、包皮木槌斜贴外口沿画圈摩擦（`02`）、盛水颂钵共振时的法拉第驻波实拍（`03`）、素面铜钵静置完成态（`04`）及无铭文素面老铜钵材质参考（`05`）。
   - **文化边界**：主动剔除了带有藏文铭文或宗教眼纹的候选图，保留素面手工锤纹铜钵参考；介绍文案如实说明其工艺渊源与近代流行的钵沿泛音奏法，不宣称古代秘传或医疗疗效。
   - **未核实/可补充项**：`02-rubbing-bowl-rim.jpg` 分辨率为 `719×480`，清晰展示持槌手势与贴沿角度，但背景为户外海滩；场景建模与灯光仍以 `04-hammered-bronze-bowl.jpg`、`05-antique-himalayan-bowls.jpg` 与 `03-water-standing-waves.jpg` 为室内材质基准。

3. **`andean-rainstick`（缓倾雨棒）**
   - 已覆盖智利风干仙人掌雨声棒直立全貌（`01`）、倾斜视角含木塞封口与向内入刺孔特写（`02`）、竖直翻转断面与织绳细节（`03`）及智利手工仙人掌雨声棒近景质感（`04`），四张均为 CC0 或 Public Domain 实拍。
   - **缺口说明**：未在可访问的公开博物馆/百科源中找到「剖开显示内部螺旋仙人掌刺与细籽」的高清解剖实拍，也未找到干净无杂景的「双手缓慢倾斜仙人掌雨声棒」开放授权照片；`02-cactus-rainstick-oblique.png` 清晰展示了管壁外侧向内敲入的深色刺点阵列与木塞封口，可作为结构与倾斜姿态参考，内部螺旋刺阵与细籽滑落表现需在制作时按说明设计。
   - **文化边界**：介绍文案如实说明马普切等拉美地区仙人掌雨声棒的构造、民间盼雨传说与当代乐器/聆听用途，不宣称招雨功效，不冒充原住民祈雨仪式。

## 三、搜过但失败或弃用的来源

| 场景 | 目标来源 / URL | 失败或弃用原因 |
|---|---|---|
| 全部 3 场景 | Metropolitan Museum of Art Open Access API (`https://collectionapi.metmuseum.org/public/collection/v1/search`) | 返回 `HTTP 410 Gone`，接口查询不可用 |
| `japanese-kintsugi` | Highlighting Japan (`gov-online.go.jp` 多篇金缮/漆艺文章) | 经代理访问返回 `Tunnel connection failed: 503 Service Unavailable` |
| `japanese-kintsugi` | Japan House London (`japanhouselondon.uk`) | 返回 `HTTP 403 Forbidden` |
| `japanese-kintsugi` | Smithsonian (`si.edu` 金缮相关藏品/展览页) | 返回 `HTTP 403 Forbidden` |
| `himalayan-singing-bowl` | The Singing Bowl Museum (`singingbowlmuseum.com`) | 连接被远端直接中断（`Remote end closed connection without response`） |
| `himalayan-singing-bowl` | iSingingBowls (`https://www.isingingbowls.com/how-to-play-singing-bowls/`) | 页面内敲击与摩擦示范图仅为 `200×200` / `200×204` 缩略图，分辨率过低，已删除换源 |
| `himalayan-singing-bowl` | Wikimedia Commons `File:Bowl_with_wooden_striker_01.jpg`、`File:Healing_with_Tibetan_Singing_Bowls_on_Arambol_Beach.jpg`、`File:Nepal_singing_bowl.jpg`、`File:Tibetan_bowl_14_cm.jpg` | 视觉核查后发现背景杂乱（商铺硬币/塑珠、海滩人群）或钵壁含宗教铭文/眼纹，为保持素面器物边界已删除弃用 |
| `andean-rainstick` | Grinnell College Musical Instrument Collection (`grinnell.edu` 雨声棒条目) | 返回 `HTTP 403 Forbidden` |
| `andean-rainstick` | Yuni Crafts (`yunicrafts.com` 智利仙人掌雨声棒制作介绍) | 返回 `HTTP 429 Too Many Requests` |
| `andean-rainstick` | Futuro Pasado (`https://futuropasado.com/2006/07/03/el-palo-de-lluvia/`) | 配图（`500×375`）为竹管钉木栓样式而非仙人掌雨声棒，已删除弃用 |
| `andean-rainstick` | Wikimedia Commons `File:Rainstick.JPG`、`File:Pau_de_chuva_02.jpg`、`File:Costa_Rica_-_Malekus_05c.jpg`、`File:Belize_City,_Belize,_May_2007_Waiting_at_the_Port_Gates.jpg` | 前三者为藤编/彩绘木管而非安第斯风干仙人掌材质，已删除弃用；后者访问 API 时触发 Wikimedia 频率限制（`HTTP 429`）未再继续请求 |
