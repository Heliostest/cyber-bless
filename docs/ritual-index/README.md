# 仪式管理系统与文件索引

本目录以**单个仪式**为管理单位，把同一个仪式散落在仓库各处的图片、柔和 3D 图标、代码目录、Three.js 文件、介绍文案、8 语种名称、分镜、参考图、来源卡、研究计划文档、小组件封面与商店截图关联起来，统一支持**登记、更新、查询、反查、校验与刷新**。系统只记录与关联当前路径，不移动 Three.js 代码、文档或图片，也不改变 App 运行行为。

## 目录与文件

| 文件 / 目录 | 性质 | 用途 |
|---|---|---|
| `rituals/<场景 ID>.json` | **维护源数据** | 一份文件对应一个仪式（当前共 242 份）。记录仪式的身份、归属、开发状态、App 可见性、来源卡 `traditionSlug`、核心目录锚点（`roots`）、搜集规划元数据（`collection`）以及手工补充/排除的文件关联（`links`）。并行分支各自登记或更新不同仪式时互不冲突。 |
| [ritual-catalog.json](ritual-catalog.json) | 自动生成 | 全部仪式的完整结构化解析目录（含 8 语种名称、介绍文案预览、目录锚点与按类别分组的文件列表），供命令行查询、自动化工具和本地只读视图读取。 |
| [ritual-index.csv](ritual-index.csv) | 自动生成 | 一行一个仪式（23 列，UTF-8 带 BOM），适合表格软件筛选、排序。 |
| [ritual-index.md](ritual-index.md) | 自动生成 | 同一张总表的 Markdown 可读版（参考图和商店截图较多时折叠为目录与数量，完整路径见 CSV / JSON）。 |
| [ritual-files.csv](ritual-files.csv) | 自动生成 | 一行一个文件关联（场景 ID、归属、类别、路径，UTF-8 带 BOM），适合按文件路径反查仪式。 |
| [unmatched-files.csv](unmatched-files.csv) | 自动生成 | 位于仪式资料目录、但不属于单一仪式的共享或批次资料（如图集、总览图、小组报告）。 |
| [ritual-index.xlsx](ritual-index.xlsx) | 自动生成 | 含「按仪式」「按文件」「共享文件」三个工作表，每次 `refresh` 自动比对单元格内容并同步更新，不会沦为过期副本；内容无变化时不重复改写二进制文件。 |
| [viewer.html](viewer.html) | 只读工具页 | 零依赖本地只读查看页，配合 `serve` 命令在浏览器中按归属、状态、批次或关键词浏览图标、多语种名称、参考图和文件链接。 |

管理入口脚本为 `scripts/ritual-manager.py`；原有 `scripts/build-ritual-index.py` 保留为兼容入口（直接调用 `refresh`）。

## 范围

当前共管理 **242 个仪式**：

- **现有仪式 158 个**：`packages/core/src/daily-scenes.ts` 中的 `builtInScenes`（91 个 App 可见 + 67 个隐藏保留；含实现位于 `packages/app/src/` 的 `woodfish`）。
- **新增搜集 84 个**：总体开发表中建议开发的仪式。目前已具备柔和 3D 图标、分镜、客户介绍文案、8 语种名称和参考图；场景代码尚未开发，也未接入 App。
- 总体开发表中标为「不做」的 26 项没有场景 ID 和独立资料目录，不列入仪式库。

## 常用命令

所有命令均在仓库根目录执行：

### 1. 查询单个仪式及其关联文件（`show` / `query`）

支持按精确场景 ID、中文名或任意语种名称查询：

```bash
# 查询新增搜集仪式：枯山水（白砂耙纹）
python3 scripts/ritual-manager.py show japanese-karesansui

# 查询现有仪式：折一只纸鹤
python3 scripts/ritual-manager.py show crane

# 也可直接按中文名/多语种名查询，或按文件类别过滤、输出 JSON
python3 scripts/ritual-manager.py query 枯山水
python3 scripts/ritual-manager.py show crane --category "Three.js"
python3 scripts/ritual-manager.py show crane --json
```

### 2. 条件筛选与检索仪式列表（`list` / `search`）

```bash
python3 scripts/ritual-manager.py list --cohort 新增搜集 --batch "批次 1"
python3 scripts/ritual-manager.py list --cohort 现有仪式 --visibility 隐藏保留
python3 scripts/ritual-manager.py search 砂
```

### 3. 按文件路径反查所属仪式（`trace` / `who-owns`）

```bash
python3 scripts/ritual-manager.py trace packages/scenes/src/crane/scene.ts
python3 scripts/ritual-manager.py trace content/traditions/origami-crane-senbazuru.md
```

### 4. 登记新仪式（`register`）

新增仪式时**不要手改生成的 CSV / Markdown / XLSX**。通过 `register` 创建 `docs/ritual-index/rituals/<场景 ID>.json` 并自动刷新索引：

```bash
python3 scripts/ritual-manager.py register <scene-id> \
  --name "仪式中文名" \
  --scene-title "客户侧场景名" \
  --cohort 新增搜集 \
  --status 未开发 \
  --visibility 未接入 \
  --storyboard-dir "docs/research/<专题目录>/<scene-id>/" \
  --batch "批次 5" \
  --group "5A" \
  --proposed-tradition "新建专卡 `<scene-id>`" \
  --refresh
```

也可以直接新建或编辑 `docs/ritual-index/rituals/<scene-id>.json`，再执行 `refresh`。

### 5. 更新已有仪式或绑定非标准路径文件（`update`）

当某个仪式的开发状态变更、补充备注，或者存在文件名不含 `<场景 ID>` 的专属研究文档/脚本时，使用 `update` 维护该仪式的登记文件：

```bash
# 更新状态与备注并立即刷新索引
python3 scripts/ritual-manager.py update japanese-karesansui \
  --status 开发中 \
  --append-note "已建立独立分支准备实现" \
  --refresh

# 手工绑定或解除文件名不含完整场景 ID 的相关文件
python3 scripts/ritual-manager.py update woodfish \
  --link "研究与计划文档:specs/notes-mokugyo.md" \
  --refresh
```

当某个「新增搜集」仪式完成场景代码开发并写入 `packages/core/src/daily-scenes.ts` 后，运行 `refresh` 会自动将其状态同步为 `已实现`、同步可见性与 `traditionSlug`、关联 `packages/scenes/src/<id>/` 下的 Three.js 代码和 i18n 目录，同时完整保留原有的分镜目录、参考图和搜集记录。

### 6. 刷新索引（`refresh`）与校验（`validate`）

```bash
# 刷新 ritual-catalog.json、CSV、Markdown 和 XLSX
python3 scripts/ritual-manager.py refresh
# （兼容原命令：python3 scripts/build-ritual-index.py）

# 校验全部 242 份登记文件、代码状态、App 隔离边界、磁盘路径存在性及索引新鲜度
python3 scripts/ritual-manager.py validate
```

`validate` 会检查：
1. 每份 `rituals/<id>.json` 字段格式合法、ID 与文件名一致、手工绑定的目录和文件真实存在。
2. `daily-scenes.ts` 的 `builtInScenes` 与登记库完全对齐；已实现仪式具备代码目录、Three.js 文件、8 语种名称；非 `product-original` 场景具备对应 `content/traditions/<slug>.md` 来源卡，而 `product-original` 场景不保留错误绑定的活跃来源卡（遵守 `AGENTS.md` 与 `docs/scene-provenance.md`）。
3. 状态为 `未开发` / `开发中` 的未接入仪式**未混入** `SCENE_ICON_IDS`、`assets/scene-icons/soft3d/subjects.json`、`builtInScenes` 或 `packages/scenes/src/registry.ts`。
4. `ritual-catalog.json`、`ritual-index.csv`、`ritual-index.md`、`ritual-files.csv`、`unmatched-files.csv` 与 `ritual-index.xlsx` 均与当前状态一致、无过期副本。

### 7. 本地只读视图（可选，`serve`）

```bash
python3 scripts/ritual-manager.py serve --port 8765
```

在本地浏览器打开 `http://127.0.0.1:8765/docs/ritual-index/viewer.html` 即可按归属、状态、可见性、批次或关键词直观查看仪式图标、8 语种名称、介绍文案、参考图缩略图与分散文件路径。

## 文件关联规则

1. **显式锚点优先**：`rituals/<id>.json` 中 `roots` 声明的 `codeDir`、`storyboardDir`、`referenceDirs`、`extraOwnedPrefixes`（如 `woodfish` 的 `packages/app/src/woodfish`、`assets/woodfish/`、`content/woodfish/`）下的文件优先归属对应仪式。
2. **同名目录与边界匹配**：目录名等于场景 ID 时归属该仪式；否则按 `/`、`.`、`_`、`-` 为边界匹配路径中的场景 ID（较短 ID 不会抢走较长 ID 命名的文件）。
3. **手工绑定与排除**：`links.include` 可按类别显式纳入文件名不含完整场景 ID 的单仪式资料（如 `scripts/gen-orizuru-cp.py` -> `crane`、`specs/notes-mokugyo.md` -> `woodfish`）；`links.exclude` 可排除误匹配路径。
4. **来源卡严格按 `traditionSlug` 绑定**：仅当仪式具有明确且非 `product-original` 的 `traditionSlug` 时关联 `content/traditions/<slug>.*` 与 `content/display-notes/<slug>.*`，绝不按文件名片段猜测文化归属。

## 图标位置与 App 边界

现有 158 个仪式和新增 84 个仪式的图标均位于 `assets/scene-icons/soft3d/<场景 ID>.webp`（由 Git LFS 跟踪 `*.webp`）。

App 仅通过 `packages/app/src/scene-icon-assets.ts` 中的 `SCENE_ICON_IDS` 决定打包哪些图标，不会因为目录中存在新 `.webp` 或 `docs/ritual-index/` 下存在登记文件就自动注册新场景。新增的 84 个图标未写入 `SCENE_ICON_IDS` 或 `subjects.json`，不会影响 App 展示与打包。
