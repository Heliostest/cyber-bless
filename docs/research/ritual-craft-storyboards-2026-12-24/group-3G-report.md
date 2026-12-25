# 并行组 3G 分镜稿包完成报告

整理日期：2026-12-25（UTC+8）｜输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 一、完成概况

- **场景完成数**：**4 / 4**（全部 4 个场景均已齐备 `storyboard.md`、`intro.md`、`names.md`、`references/` 实下载图像及 `references/sources.md`）
- **参考图总数**：**22 张**（21 张 JPEG + 1 张 PNG；全部经真实下载、`file` 命令确认为有效图像格式，并逐张人工目检确认为真实摄影、博物馆藏品实拍或清晰结构/手势图解，无占位假图、无 AI 合成图）
- **仓库边界检查**：未修改 `/workspace/cyber-bless` 仓库，未编写任何场景代码，未执行任何 `git commit / merge / push`。

| 场景 ID | 中文名 / 建议标题 | 分镜步数 | 有效参考图数 | 交付件状态 |
|---|---|---:|---:|---|
| `japanese-suikinkutsu` | 水琴窟 / 砾下水琴 | 3 步（可持续静听 + 静听余音完成） | 6 张（6 JPG） | 齐全 |
| `european-glass-harp` | 玻璃杯琴 / 杯口清吟 | 3 步（可持续演奏 + 静看微澜完成） | 5 张（5 JPG） | 齐全 |
| `greek-komboloi` | 希腊忧虑珠 / 拨珠清响 | 3 步（可持续盘玩 + 珠落归静完成） | 6 张（5 JPG + 1 PNG） | 齐全 |
| `chinese-baoding-balls` | 保定健身球 / 掌中双球 | 3 步（可持续盘玩 + 余音收势完成） | 5 张（5 JPG） | 齐全 |

---

## 二、缺图 / 未核实项与视觉、文化边界说明

本组 **4 个场景均满足且超出 ≥ 2 张可用参考图标准**（每场景 5–6 张）。以下细项缺口、声学/手势适配与文化边界供后续 3D 开发与来源专卡撰写时核对：

1. **`japanese-suikinkutsu`（水琴窟）泼水瞬间实拍与外部资料核实说明**：
   - 未找到可公开直链下载的「真人执竹杓正在半空倾水落入水琴窟砾石」清晰特写单帧照片；现有 6 张组合已完整覆盖全部构件与动作逻辑：`01`（青苔蹲踞石钵、竹筧与横置竹柄杓）、`02`（石钵、竹杓、湿润黑卵石浅洼与现场木牌三步图示：舀水→泼石→聆听）、`03`（清晰剖面结构图，直观绘出竹杓倾水落过砾石与孔口入倒扣陶瓮）、`04`（京都圆光寺水琴窟石钵、湿砾石与导音竹筒）、`05`（大阪南宗寺圆润黑灰河卵石浅洼「海」）、`06`（京都竹筧斜口与覆苔水钵光影特写）。
   - **上游链接核实**：`overall-table.md` 中原列的日本奈良文化财研究所链接 `https://www.nabunken.go.jp/org/bunka/jgd/pages/Suikinkutsu.html` 此前已核实返回 503；本次文案事实以已完整实读的英文维基 `Suikinkutsu` 及日本庭园公开结构图（`traditionalkyoto.com`）为准。开发建专卡前建议再补一篇日本庭园史公开文献。
   - **文化与声学边界**：如实呈现日本江户时期自蹲踞排水坑演进出的地下空瓮水声装置，不宣称宗教净身效力；分镜中明确标明地下空瓮回声为程序合成音频，非现场实录。
2. **`european-glass-harp`（玻璃杯琴）杯内驻波微距图缺口与水位声学说明**：
   - 未在公开可直链网站找到高清微距实拍的「手指摩擦高脚水晶杯口瞬间，杯内水面形成对称驻波涟漪」单帧静图（物理教学网站多以短视频呈现，或如 `sciencebuddies.org` 403 / `exploratorium.edu` 与 `rigb.org` 404）。现有 5 张实拍图完整覆盖胡桃木底座与杯组造型（`01`）、盛有明显不同水位的高脚杯与湿指贴沿实拍（`02`）、低角度杯口摩擦折射特写（`03`）、不同水位清透弯月液面与杯壁水珠（`04`）及 19 世纪欧洲木盒玻璃杯琴博物馆藏品（`05`）。
   - **驻波视觉联动**：杯中清水的法拉第驻波涟漪形态可直接复用同库 `himalayan-singing-bowl/references/03-water-standing-waves.jpg` 作为物理波纹参考，并按三只不同水位杯子匹配低、中、高音高（加水越多音高越低）。
   - **文化边界**：文案如实提及 14 世纪波斯与文艺复兴欧洲早期渊源及 18 世纪欧洲盛行史实，与本杰明·富兰克林的水平旋转玻璃琴（glass harmonica）作自然区分；无疗愈或玄学暗示。
3. **`greek-komboloi`（希腊忧虑珠）动作参考与严格世俗边界**：
   - 现有 6 张包含 19 颗深红琥珀珠完整结构（`01`）、蜜黄琥珀与橄榄木珠串及丝线流苏质感（`02`）、单珠沿留空双绳滑落定格（`03`）、来自 Wikimedia Commons CC BY 4.0 实拍视频 `Komboloi_slinging.webm` 的真人双手拉绳拨琥珀珠高清帧（`04`）、维基百科室内轻声拨珠三步图示（`05`），以及置于希腊双陆棋盘 *tavli* 旁的日常实拍（`06`）。
   - **文化边界（严格把关）**：筛选参考图时已主动淘汰画面边缘出现东正教圣像画的商店照片（`File:Komboloi_and_Begleri.jpg`）及旅游国旗挂件款。文案严格依据英文维基 `Worry beads` 事实，说明其虽在形制上脱胎自早期宗教结绳，但属希腊与塞浦路斯当代日常世俗休闲器物，无宗教仪轨、避邪护身符或戒烟疗愈承诺；后续建专卡须新建 `greek-komboloi`，绝不借用 `greek-orthodox.md`。
4. **`chinese-baoding-balls`（保定健身球）托垫适配与去医疗化边界**：
   - 实拍中传统保定球多在掌心双球互绕（见 `01`），为适配手机触控屏慢速单指画圈体验，分镜按规划将交互载体设于深红丝绒锦缎托垫上（对应 `03`、`04` 丝绒锦盒材质），并保留 `02` 的几何掐丝珐琅铜丝工艺细节与 `05` 剖开金属音球的内部螺旋钢丝音片及小滚珠构造参考。
   - **文化边界（严格把关）**：筛选参考图时已主动剔除盒盖附带英文“治病”说明书的照片（`File:BaodingBalls.jpg`）；文案与分镜严守不宣称中医治病、刺激穴位疗效或医疗保健承诺，仅如实呈现河北保定明清以来成对盘玩的传统手部器物与音色质感。开发建专卡前建议补充河北保定非遗公开档案核实。

---

## 三、搜过但失败或放弃的来源记录

| 目标场景 | 尝试访问的 URL | 失败 / 放弃原因 | 替代采用来源 |
|---|---|---|---|
| `japanese-suikinkutsu` | `https://commons.wikimedia.org/wiki/File:Suikinkutsu_(6453812543).jpg` | 下载成功，但目检仅为园区木质指示牌特写，不含水琴窟本体，已淘汰 | 改用京都圆光寺、大阪南宗寺及 `水琴窟 2016` 真实装置全貌照片 |
| `japanese-suikinkutsu` | `https://commons.wikimedia.org/wiki/File:Suikinkutsu_-_Yabu.jpg` | 下载成功，但目检为地面露天立置陶瓮的现代变体，非传统地下埋瓮蹲踞形态，已淘汰 | 改用传统地下埋瓮蹲踞与卵石浅洼实拍 |
| `japanese-suikinkutsu` | `https://commons.wikimedia.org/wiki/File:Suikinkutsu_CrossSection.jpg` | 下载成功，但目检为粗像素手绘草图（414×520），辨识度欠佳，已淘汰 | 改用 `traditionalkyoto.com` 清晰标注剖面示意图 `Suikinkutsu1707_suikinkutsu_02_en.jpg` |
| `european-glass-harp` | `https://www.sciencebuddies.org/stem-activities/singing-wine-glass` | HTTP 403 Forbidden（网站防抓取拦截） | 改用 Wikimedia Commons 公开实拍照片 |
| `european-glass-harp` | `https://www.exploratorium.edu/snacks/singing-glass`、`https://www.rigb.org/explore-science/explore/activity/singing-wine-glasses` | HTTP 404 Not Found（页面路径已变更失效） | 改用 Wikimedia Commons 多角度实拍（科隆演奏近景、Glass Duo 特写、水面高脚杯组合） |
| `european-glass-harp` | `https://pacificsciencecenter.org/blog/singing-glasses/`（`cah-glasses-1.jpg`、`cah-wine-glasses-1.jpg`） | 下载成功（1920×1080），但目检为红蓝渐变滤镜香槟杯装饰头图与俯拍空杯倒影，非杯口摩擦演奏实景，已淘汰 | 选用 Wikimedia Commons 真实盛水高脚杯演奏近景 `Glasharfenspielerin.jpg` 与 `2009_05_16_Old_Town_Waterfront_1012.jpg` |
| `european-glass-harp` | `https://commons.wikimedia.org/wiki/File:Glass_harp,_Charles_Bridge_2012.jpg`、`File:Glass_harp_in_Rome.arp.jpg` | 下载成功，但前者琴架贴有大型个人网址横幅与 CD 价签、后者街头背景杂乱且带塑料瓶，已淘汰 | 改用棚拍纯净构图 `Robert_tiso_glass_harp.jpg` 与音乐厅特写 Glass Duo 照片 |
| `greek-komboloi` | `https://komboloi.gr/en/` | HTTP 423 Locked（远端站点锁定拒绝访问） | 改用 Wikimedia Commons 公开实拍与示意图 |
| `greek-komboloi` | `https://www.atlasobscura.com/places/komboloi-museum`、`https://www.yougoculture.com/virtual-tour/nafplio/museum/komboloi-museum`、`https://www.thekomboloishop.com/komboloi-how-to-use`、`https://greekreporter.com/2023/08/29/komboloi-history-greek-worry-beads/`、`https://greekreporter.com/2024/07/26/history-greek-komboloi-worry-beads/` | HTTP 404 Not Found（路径失效或改版） | 改用 Wikimedia Commons `Amber-Kombolói.jpg`、`Four_Kombologia.jpg`、`Komboloi_slinging.webm` 高清帧与官方分步图 |
| `greek-komboloi` | `https://www.wikihow.com/Use-Worry-Beads` | 页面返回 200 但未解析出可直接提取的清晰实拍图链接 | 改用 Wikimedia Commons CC BY-SA / CC BY 4.0 高清实拍与图示 |
| `greek-komboloi` | `https://commons.wikimedia.org/wiki/File:Komboloi_and_Begleri.jpg`、`File:Greek_komboloi.jpg`、`File:Komboloi_Museum.jpg` | 下载成功，但目检第一张底部出现东正教圣像画（严格规避宗教混同风险）、第二张为带国旗吊牌的旅游纪念款、第三张为博物馆外墙街景而非器物本身，均已淘汰 | 保留纯净琥珀/木/石忧虑珠实拍、手部滑珠帧与 *tavli* 棋盘日常静物图 |
| `chinese-baoding-balls` | `https://commons.wikimedia.org/wiki/File:BaodingBalls.jpg` | 下载成功，但目检左侧盒盖内附印刷英文说明书声称“help to remove diseases”（医疗功效宣传），不符合文案边界，已淘汰 | 选用无任何医疗宣传文字的 `Baoding_Balls_Qi_Gong_Kugeln01.jpg` 与 `Baoding_balls_in_box.jpg` |
| `chinese-baoding-balls` | `https://commons.wikimedia.org/wiki/File:Baoding_Balls_in_Box.jpg`、`File:Chinese_Baoding_Balls.jpg`、`File:Inside_Baoding_Balls.JPG` | 下载成功，但目检前两张镜面球身明显倒映拍摄者手机或三脚架杂影、第三张室内闪光失焦，已淘汰 | 改用构图干净柔和的 `Baoding_Balls.jpg` 与清晰微距剖面图 `Klangkugel_offen.jpg` |
