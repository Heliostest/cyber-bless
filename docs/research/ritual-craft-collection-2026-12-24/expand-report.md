# Cyber Bless 新一批仪式场景扩展与规划报告（第一阶段）

- **完成时间**：2026-12-24 19:46（UTC+8）
- **工作阶段**：第一阶段（仅内容扩展、来源核对、总体开发表与接入规划；**未编写任何场景代码、未注册场景、未提交/合并/推送，未修改 `/workspace/cyber-bless` 与 `/workspace/cyber-bless-ritual-collection-plan`**）
- **参考仓库基线**：`/workspace/cyber-bless-ritual-collection-plan`（`origin/master` `27bf6752`，含 158 个现有场景：91 个可见 / 67 个隐藏保留）

## 一、数量汇总

| 统计项 | 数量 | 说明 |
|---|---:|---|
| 扩展前清单 | 70 | 原 `/workspace/cyber-bless-ritual-collection/rituals.md` & `rituals.csv`（12 类），保持原样留档 |
| 本轮新增项目 | 40 | 补全大洋洲、非洲、拉美、北非、西亚、南亚、东南亚、欧洲、东亚及现代慢手工（#71–#110） |
| **扩展后总计** | **110** | 详见 `rituals-expanded.md` / `rituals-expanded.csv` |
| 对照状态：新 / 相近 / 已有 | 64 / 44 / 2 | 已有 2 项为 #16 土耳其水拓画（`turkish-ebru-paper`）、#34 折纸（`crane`） |
| **建议开发** | **84** | 批次 1（14）、批次 2（34）、批次 3（32）、批次 4（4）；拆分为 21 个并行 `agy` 开发组；全部 84 个场景 ID 与现有 158 场景零冲突 |
| **不做** | **26** | 含已有 2 项、资料库红线/中高敏感 2 项（#8 纳瓦霍沙画、#71 瓦努阿图沙画）、与现有或更优候选高度重复 14 项、纯被动/视觉弱/难单指操控/商标或实地参拜限制 8 项 |
| 开发难度分布（建议开发项） | 低 20 / 中 51 / 高 13 | 首批已优先纳入 3 个已有外部原型的场景（枯山水、漆扇、香篆） |

## 二、本阶段读取过的规范、核心代码与参考场景

### 项目规范与架构文档（只读）
- `AGENTS.md`（项目协作规范、文化来源核查红线与发布约束）
- `docs/scene-provenance.md`（场景来源与文化关联核查规范、总卡禁借用规则、`PRODUCT_ORIGINAL` 规范与核查清单）
- `docs/scene-content.md`（内置随包分发策略、长介绍维护、步数与可持续操作/主动「结束仪式」规范、触控验收与渲染预设）
- `docs/scene-development-workflow.md`（独立分支工作流与验收边界）
- `docs/ritual-scene-inventory.md`（158 场景完整代码与共享资产总表）
- `packages/scenes/src/contract.ts`、`registry.ts`、`registry.test.ts`、`scene-localization.ts`、`path-sweep.ts`、`quiet-ending.ts`
- `packages/core/src/daily-scenes.ts`、`scene-steps.ts`、`scene-intentions.ts`、`scene-narratives/index.ts`、`app-scene-visibility.test.ts`
- `packages/app/src/scene-engines.ts`、`scene-placement.ts`、`scene-icon-assets.ts`、`wish-object-feedback.ts`、`ritual-narrative.test.ts`
- `packages/scene-runtime/src/{environment-profiles,tree-profiles,courtyard-skins,ritual-focus,scene-visual-features}.ts`
- `apps/cyber-bless/src/SceneReview.tsx`、`scripts/{scene-testing-revisions,i18n-extract,render-widget-previews,prepare-scene-soft3d-icons}.mjs`、`scripts/widget-preview/scene.ts`、`apps/mobile-expo/widgets/TodayWidget.tsx`、`WidgetCatalog.kt`

### 细读的代表性现有场景与来源卡
- **场景模块**：`turkish-ebru-paper`（`index.ts`、`scene.ts`、`README.md`）、`lanna-sand-pagoda`（`index.ts`、`scene.ts`、`README.md`）、`chinese-incense`（`index.ts`、`scene.ts`、`README.md`）、`crane`（`index.ts`、`scene.ts`），以及代表提交 `3d0a1b1d`（`uchide-wishing-mallet`）和 `f984a2c6`（8 语种 i18n 更新）
- **来源卡核对**：`turkish-ebru.md`、`navajo-blessingway.md`、`vanuatu-kastom.md`、`chokwe-traditional.md`、`bambara-bamana.md`、`ukrainian-folk.md`、`hinduism.md` 及检索全库 874 张来源卡标题确认不重复建卡且不错绑总卡
- **外部原型参考**：`/workspace/ritual-relax/src/{karesansui,qishan,xiangzhuan}.js`

## 三、来源查证状态与未核实的来源

### 新增 40 项（#71–#110）
- 全部 40 项均通过在线检索并直接抓取页面正文/摘要（Wikipedia REST API / 页面正文与 UNESCO 公开页面），确认页面 HTTP 200 且正文主题与所列工艺一致（过程中主动剔除了同名误指页面如英文 `Dishu` 消歧义页与中文歌曲《绒花》页）。
- **需在第二阶段开发前补强的一级来源**：本阶段新增项以维基百科等二手百科为首要查证入口；按 `docs/scene-provenance.md` 第 2 节，第二阶段为具体场景撰写正式 `content/traditions/<slug>.md` 时，须对每一项需要文化背书的场景补读并登记一级来源（博物馆藏品说明、UNESCO/官方文化遗产正文或传承机构自述），不得仅靠维基百科支撑超出范围的起源或规则主张。

### 原有 70 项（#1–#70）外链逐条抽检结果（共 86 条 URL）
- **直接访问 HTTP 200**：73 / 86 条。
- **本环境未能核实读取正文的 13 条原始链接（已如实登记为未核实，不得记作已读正文）**：
  1. `#7 沙瓶画`：`https://baike.baidu.com/item/%E6%B2%99%E7%93%B6%E7%94%BB/1591909` — 请求超时（该项同条 `afar.com` 链接返回 200，建议开发归 `PRODUCT_ORIGINAL` 或另补证）。
  2. `#8 纳瓦霍沙画`：`https://www.britannica.com/art/sand-painting` — HTTP 403 Forbidden（该项已依仓库内 `navajo-blessingway.md` 列为不做）。
  3. `#14 漆扇`：`https://baike.baidu.com/item/%E6%BC%86%E6%89%87/67237463` — 请求超时（同条新浪报道 200；该项判定为现代创新工艺，归 `PRODUCT_ORIGINAL`）。
  4. `#17 水拓画`：`https://baike.baidu.com/item/%E6%B0%B4%E6%8B%93%E7%94%BB/10934429` — 请求超时（该项与已有 `turkish-ebru-paper` 重复，列为不做）。
  5. `#20 香篆（打篆）`：`https://www.tcpc.org.cn/16447.html` — 请求超时（同条 `xinyi-incense.com` 200；本轮已补读中文维基「篆香」与英文维基 `Incense_clock` 确认三步工艺，正式建卡前补博物馆/香学研究文献）。
  6. `#27 宋代点茶`：`https://baike.baidu.com/item/%E5%AE%8B%E4%BB%A3%E7%82%B9%E8%8C%B6/69579129` — 请求超时（本轮已补读中文维基「点茶」；正式建卡前补学术/博物馆文献）。
  7. `#28 工夫茶`：`https://www.tearora.com/blogs/blog/what-is-a-fairness-cup-a` — HTTP 404 Not Found（同条维基 200；该项已列为不做）。
  8. `#36 传拓`：`https://baike.baidu.com/item/%E4%BC%A0%E6%8B%93%E6%8A%80%E8%89%BA/68029745` — 请求超时（同条故宫网页归档 200；本轮亦已补读中文维基「拓片」与英文维基 `Stone_rubbing`）。
  9. `#41 研墨`：`https://baike.baidu.com/item/%E7%A3%A8%E5%A2%A8/896913` — 请求超时（同条英文维基 `Inkstone` 200，本轮亦补读 `Inkstick`）。
  10. `#45 蜡染（点蜡）`：`https://baike.baidu.com/item/%E8%B4%B5%E5%B7%9E%E8%9C%A1%E6%9F%93/7614799` — 请求超时（同条英文维基 `Batik` 200；正式开发贵州蜡染或印尼峇迪前须补对应一级非遗资料）。
  11. `#64 螺钿镶嵌`：`https://baike.baidu.com/item/%E8%9E%BA%E9%92%BF%E5%88%B6%E4%BD%9C%E6%8A%80%E8%89%BA/60099525` — 请求超时（本轮已补读中文维基「螺钿」与英文维基 `Najeonchilgi`）。
  12. `#65 掐丝珐琅（景泰蓝）`：`https://www.tcpc.org.cn/22087.html` — 请求超时（同条英文维基 `Cloisonné` 200；开发前补景泰蓝博物馆/非遗资料）。
  13. `#68 水琴窟`：`https://www.nabunken.go.jp/org/bunka/jgd/pages/Suikinkutsu.html` — 代理通道 503 无法连接（同条英文维基 `Suikinkutsu` 200；开发前补日本庭园公开资料）。

## 四、本阶段产出文件清单

- `/workspace/cyber-bless-ritual-collection/overall-table.md` — 110 项总体开发表、84 项开发要点、新场景接入清单、21 个并行分组与冲突处理方案、26 项不做清单
- `/workspace/cyber-bless-ritual-collection/overall-table.csv` — 110 项总体开发表 CSV（UTF-8 BOM）
- `/workspace/cyber-bless-ritual-collection/rituals-expanded.md` — 扩展后 110 项完整仪式与手作清单（12 类）
- `/workspace/cyber-bless-ritual-collection/rituals-expanded.csv` — 扩展后 110 项完整清单 CSV（UTF-8 BOM）
- `/workspace/cyber-bless-ritual-collection/expand-report.md` — 本报告
