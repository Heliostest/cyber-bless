# 并行组 1C 交付报告

日期：2026-12-25  
范围：批次 1 并行组 1C（共 3 个场景，仅产出文案、多语言标题与参考图包，未改动 `/workspace/cyber-bless` 仓库，未写代码，未执行任何 git 写操作）。

---

## 一、完成统计

- **场景完成数**：**3 / 3**（全部交付件 `storyboard.md`、`intro.md`、`names.md`、`references/` + `references/sources.md` 均齐全）
- **参考图核验总数**：**17 张**（全部通过 `curl` 实际下载、`file` 格式确认为有效 JPEG 图像，并逐张人工读图确认为真实拍摄照片，零占位图、零 HTML 误存、零 AI 合成图）

| 场景 ID | 建议中文名 | 分镜步数 | 交付件齐全 | 可用参考图数 | 参考图覆盖情况 |
| --- | --- | --- | --- | ---: | --- |
| `chinese-incense-seal` | 灰上打篆 | 4 步（含静看完成） | 是 | 6 | 香具与白灰炉、铜灰压特写、拖勺填粉入铜模、起模后完整篆纹与引火、中段缓燃起烟、科学博物馆馆藏中国香印 |
| `japanese-senko-hanabi` | 夏夜花火 | 3 步（含静看完成） | 是 | 6 | 职人搓和纸捻（长手牡丹）、蕾／牡丹／松叶／散菊全部四态实拍、夏夜手持线香花火实拍 |
| `wax-seal-stamp` | 火漆落印 | 4 步（含静看完成） | 是 | 5 | 铜勺倾倒融蜡、垂直压下铜章、冷却提章显印、酒红火漆封信成品与烛台铜章、比利时馆藏古董木柄铜章 |

---

## 二、缺图与未核实项说明

本组 3 个场景均无“缺图”情况（每场景 ≥ 5 张真实照片，均覆盖核心步骤），但有以下细项需在后续美术/研发阶段知悉：

1. **`chinese-incense-seal`（灰上打篆）**
   - 已有完整实拍覆盖全套工具与灰炉、填粉入模、提模后点篆与缓燃状态，暂缺「铜灰压贴面下压瞬间」与「铜模垂直悬空提离半寸瞬间」两帧的高清非 AI 实拍特写（网络上相关步骤图多为近两年 AI 合成图，已剔除，见下文）。研发建模可结合 `01`–`04` 实拍图与 `06` 馆藏实物图还原结构。
   - 本轮介绍文本（`intro.md`）依据中文维基百科「篆香」与英文维基百科「Incense clock」已读正文编写，克制在唐宋以来品香与香印计时史实之内；后续新建来源专卡 `chinese-incense-seal` 时仍须按 `docs/scene-provenance.md` 补核博物馆馆藏或香学文献。
2. **`japanese-senko-hanabi`（夏夜花火）**
   - 筒井时正玩具花火制造所官网四态图（`02`–`05`，蕾／牡丹／松叶／散菊）原图尺寸为 `230×344`，清晰呈现四态火花形态差异；如需更高分辨率特写参考，美术制作时可辅以 `06-holding-sparkler-night.jpg`（`768×512`）及 `01-twisting-washi-sparkler.jpg`（`1000×614`）的纸捻与火光细节。
   - 本轮介绍文本依据日文维基百科「線香花火」与筒井时正官网公开工艺说明编写，明确区分西日本稻秆（スボ手）与东日本和纸纸捻（長手）历史由来，未作开运或祈福外推。
3. **`wax-seal-stamp`（火漆落印）**
   - Artisaire 的三张分步动作实拍（`01` 倾倒、`02` 压章、`03` 提章）展示的是暖金色火漆与黄铜直柄印章；本场景最终材质与配色（酒红色火漆 + 木柄黄铜印章）以 `04-sealed-letters-and-stamp.jpg` 和 `05-antique-brass-wax-stamp.jpg` 为准。
   - 本轮介绍文本依据英文维基百科「Sealing wax」已读正文编写，印章纹样在分镜中明确约定为原创简约枝叶纹，不冒用特定王室或家族纹章。

---

## 三、搜过但失败或主动剔除的来源记录

| 来源 / URL | 对应场景 | 处理结果与原因 |
| --- | --- | --- |
| `https://commons.wikimedia.org/w/api.php?action=query&list=search...` | 全部 3 个场景 | 连续全文搜索触发 HTTP 429 Too Many Requests；改用单次批量 `categorymembers` 与 `imageinfo` API 后成功拉取全部馆藏及 CC 实拍图。 |
| `https://easternstory.com/story/how-to-make-incense-seal/` | `chinese-incense-seal` | 图片可正常下载，但人工读图核验为 AI 合成图（如提模图中镂空铜格与下方香粉呈不合物理规律的正负形重叠），主动剔除未收入。 |
| `https://www.xinyi-incense.com/blogs/guide/how-to-use-incense-powder` | `chinese-incense-seal` | 图片可正常下载，但人工读图核验为 AI 合成图（香篆文字形变失真），主动剔除未收入。 |
| `https://commons.wikimedia.org/wiki/Category:Chinese_incense_burner-MHS_2004` | `chinese-incense-seal` | 成功下载 3 张日内瓦科学史博物馆馆藏照，经读图核验为“龙舟挂线燃香钟”（烧线落球式线香钟），非粉香打篆器物，未收入。 |
| `https://www.nsteaset.com/...`（搜索跳转页） | `chinese-incense-seal` | 访问返回 HTTP 403 Forbidden，放弃。 |
| `https://www.mujieliving.com/posts/214`（后半段 4 张图） | `chinese-incense-seal` | 经读图核验为颂钵与抄经活动照，与香篆无关，仅保留该页 3 张真实打篆步骤照。 |
| `https://tsutsuitokimasa.jp/en/` | `japanese-senko-hanabi` | 访问返回 HTTP 404 Not Found；改访日文官网专页 `https://tsutsuitokimasa.jp/senkohanabi-tokimasa` 成功获取全部工坊与四态实拍。 |
| `https://artisaire.com/blogs/journal/how-to-make-wax-seals`（`2022_08_24_5156.jpg`） | `wax-seal-stamp` | 实拍使用热熔胶枪挤蜡，与本场景“铜勺融蜡倾倒”不符，未收入；仅保留同页铜勺倾倒、压章与提章三张。 |
| `https://heroarts.com/blogs/spellbinders-blog/how-to-make-wax-seals` | `wax-seal-stamp` | 实拍在带品牌标识的硅胶垫上操作而非信封封口，因 Artisaire 与 Wikimedia Commons 图更贴合书信封印，未收入。 |
| 若干猜测路径（`kinobjects.com/blogs/journal/how-to-use-incense-seal`、`letterseals.com/pages/how-to-make-a-wax-seal`、`saffronavenue.com/blog/how-to-make-wax-seals/` 等） | `chinese-incense-seal` / `wax-seal-stamp` | 返回 HTTP 404；随后改由搜索结果真实地址成功抓取核验。 |
