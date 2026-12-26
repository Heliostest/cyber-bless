# 通用场景检查（scene:audit）

`npm run scene:audit` 对全部仪式场景运行一组通用检查：157 个程序化场景，外加木鱼（标为不适用）。报告写到 `artifacts/scene-audit/<时间>/`，该目录已被 Git 忽略。检查只读源码，不修改场景、存档或正式资源。

> [!IMPORTANT]
> 这是技术检查，不能代替[场景来源与文化关联核查](scene-provenance.md)。字段一致、几何无误或提示点在画面内，都不说明文化主张有证据。来源审阅仍须人工完成，并与本报告分开记录。

已实现的检查分两批：

- 第一批：结构登记（A）、检查点快照 harness、退化几何（G1）、交互提示点出画（F1）。
- 第二批：单物件支撑（G3）、依赖脱离（G4）、共面闪烁（G5）、cue 被遮挡（F3）、生命周期与资源释放（D）。另有共用的三角网格几何内核和角色推断。
- 第三批：场景贴地（G2，收编现有接地测试的规则）、场地出界（G6）、重复网格（G7）、尺度合理（G8）、穿插（G9）、主体投影裁切（F2）、cue 拥挤（F4）。

其余检查见各批记录。空旷、建筑背面、描边过乱和玻璃这几项不适用于本项目，不会实现。

## 运行

```bash
npm run scene:audit                                   # 全部检查、全部场景
npm run scene:audit -- --visible-only                 # 只跑 App 可见场景
npm run scene:audit -- --ids crane,chinese-incense    # 指定场景
npm run scene:audit -- --checks structure             # 只跑结构登记（几秒）
npm run scene:audit -- --checks geometry,cues --jobs 6
npm run scene:audit -- --checks first                 # 只跑第一批（structure,geometry,cues）
npm run scene:audit -- --checks support,coplanar      # 第二批中的单项
npm run scene:audit -- --checks third                 # 只跑第三批（second 同理）
npm run scene:audit -- --gate-hidden --strict-warnings
```

退出码：

| 退出码 | 含义 |
| --- | --- |
| `0` | 门禁通过 |
| `1` | 门禁未通过 |
| `2` | 审计自身没能完成，例如 vitest 进程异常退出、某个场景缺结果或参数错误 |

默认门禁范围是全部结构问题，加上 App 可见场景的 error。隐藏场景的问题只报告，不拦截；加 `--gate-hidden` 后也拦截。`--strict-warnings` 会让门禁范围内的警告和未触发的豁免也拦截。

本命令暂未加入 `npm test` 或 `verify`，等标定完成后再决定是否接入。

### 输出

| 文件 | 内容 |
| --- | --- |
| `report.json` | 汇总报告，格式见下文 |
| `summary.md` | 人读摘要：按问题码计数、有错误的场景、错误与警告明细 |
| `structure.json` | A 组原始结果 |
| `scenes/<id>.json` | 每个场景的挂载检查结果 |
| `shards/*.json` | 各分片的目标场景清单，用来发现缺结果的场景 |
| `logs/*.log` | 每个 vitest 进程的输出 |

## 组成

| 文件 | 作用 |
| --- | --- |
| `scripts/scene-audit.mjs` | 入口：分片启动 vitest、汇总报告、判门禁 |
| `packages/scenes/vitest.audit.config.ts` | 审计专用 vitest 配置。只匹配 `src/audit/*.audit.ts`，普通 `vitest run` 不会执行它们 |
| `packages/scenes/src/audit/audit-setup.ts` | 与 `ritual-stands-grounding.test.ts` 相同的 mock：WebGLRenderer 桩、截获 `createDebugRenderStyle`、2D canvas |
| `packages/scenes/src/audit/capture.ts` | 检查点快照 harness：`mountSceneSnapshot(id, checkpoint, viewport)` |
| `packages/scenes/src/audit/report.ts` | 问题码、严重度和报告类型 |
| `packages/scenes/src/audit/conventions.ts` | `userData.audit` 约定、对象路径、豁免校验与匹配 |
| `packages/scenes/src/audit/checks/*.ts` | 各检查的纯函数：`structure`、`geometry-integrity`、`cue-framing`（第一批）；`support`、`dependency`、`coplanar`、`cue-occlusion`、`lifecycle`、`solid-meshes`（第二批）；`grounding`、`stage-scale`、`duplicates`、`interpenetration`、`framing-crowding`（第三批） |
| `packages/scenes/src/audit/geometry-kernel.ts` | 世界坐标三角网格、每网格 BVH、精确网格间距离、点到网格距离、共面三角形重叠裁剪。移植自 scene-stickers `scene-geometry.ts`（提交 32820f31） |
| `packages/scenes/src/audit/roles.ts` | 角色推断（见“角色推断”一节） |
| `packages/scenes/src/audit/scene-runner.ts` | 对单个场景按检查点和视口挂载并调用检查 |
| `packages/scenes/src/audit/*.audit.ts` | vitest 入口，写出原始 JSON |
| `packages/scenes/src/audit/audit.test.ts`、`audit-batch2.test.ts`、`audit-lifecycle.test.ts`、`audit-batch3.test.ts` | 用合成场景测试各检查，生命周期检查用可注入的假场景测试；属于普通 `vitest run` |
| `packages/scenes/src/audit/exceptions.json` | 集中豁免表 |

## 检查点快照是什么

对每个场景，按 `sceneStepCount` 取检查点 0..N，用 `initialProgress` 恢复到该检查点，并打开减少动态。依次调用 `create()`、`start()`、`update(0)`、`update(0.025)`，然后取场景交给 `createDebugRenderStyle` 的 `THREE.Scene` 和相机。

视口沿用现有 jsdom 测试的画布尺寸：

| 名称 | 尺寸 | 来源 |
| --- | --- | --- |
| `short` | 320×408 | spatial-placement 测试 |
| `phone` | 390×560 | 接地扫描，主视口 |
| `desktop` | 1280×600 | close-inspection 测试 |

这些只是代表性的宽高比，不是某台设备的实测尺寸；App 内的真实尺寸只有浏览器舞台审计会量。

快照的局限：

- 快照是场景恢复路径给出的姿态，不是拖动途中的姿态，也不是 rapier 实时物理或顶点形变某一帧的姿态。
- 着色器不编译，CanvasTexture 为空，共享 cozy 环境（地面、树、水）、后处理和提示牌都被 mock 掉了，所以只能判断几何、变换和投影。
- 需要“拿近查看”后才进入放置阶段的场景，快照停在初始状态；这一阶段的提示点不在快照里。

## 问题码

严重度含义：

- `error`：在门禁范围内拦截。
- `warning`：只报告；`--strict-warnings` 时拦截。
- `info`：仅供统计，从不拦截。

### A 结构登记（不挂载场景）

| code | 级别 | 判定 |
| --- | --- | --- |
| `registry-duplicate-id` | error | `sceneRegistry` 中 id 重复 |
| `scene-dir-unregistered` | error | `packages/scenes/src/<dir>/index.ts` 存在但未注册 |
| `registry-dir-missing` | error | 已注册但目录或 `index.ts` 缺失 |
| `registry-not-loadable` | error | `isSceneImplemented` 为假，或 `loadScene` 抛错 |
| `module-meta-mismatch` | error | 模块 `meta` 的 id、title、traditionSlug、grade、sensitivity、gestures 与注册表不一致；覆盖全部 157 个场景 |
| `host-entry-missing` / `host-entry-unregistered` | error | 注册表与 `builtInScenes` 不对应（woodfish@1 例外） |
| `host-title-mismatch` | error | 宿主目录标题与注册表不同 |
| `host-slug-mismatch` | error | 宿主 slug 与注册表不同；product-original 场景的宿主条目必须省略 slug |
| `tradition-card-missing` | error | 绑定的 `content/traditions/<slug>.md` 不存在 |
| `environment-profile-missing` | error | 宿主条目没有环境 profile |
| `scene-readme-missing` | warning | 场景目录没有 `README.md` |
| `scene-test-missing` | info | 场景目录没有 `*.test.ts` |
| `audit-exception-invalid` | error | `exceptions.json` 格式或内容不合规 |

### Harness 健康

这一组描述审计自身的覆盖情况，不是场景缺陷，但要先排除，否则会掩盖其他检查的结果。

| code | 级别 | 判定 |
| --- | --- | --- |
| `harness-mount-failed` | error | `create`、`start` 或 `update` 在 jsdom 中抛错 |
| `harness-no-scene-captured` | error | 场景没有调用 `createDebugRenderStyle` |
| `harness-camera-aspect` | warning | 相机 aspect 与画布宽高比相差超过 0.012，说明这次投影可能与 App 不一致 |

### G1 退化几何（每个检查点，主视口）

只检查可见的 Mesh、Line、Points，任一祖先 `visible = false` 的对象都跳过。蒙皮和 morph 不展开。

| code | 级别 | 判定 |
| --- | --- | --- |
| `geometry-nonfinite-position` | error | 顶点含 NaN 或 Infinity |
| `geometry-nonfinite-attribute` | error | normal、uv、color 等属性含 NaN 或 Infinity |
| `geometry-nonfinite-transform` | error | `matrixWorld` 或 InstancedMesh 实例矩阵含非有限值 |
| `geometry-index-out-of-range` | error | 索引超出顶点数 |
| `geometry-attribute-count-mismatch` | error | 非实例属性的数量与 position 数量不同 |
| `geometry-extreme-coordinates` | error | 世界坐标超出 10 km |
| `material-missing` | error | 没有材质，或几何分组引用的材质槽为空 |
| `geometry-empty` | warning | 可见但没有可绘制的顶点；常见于延迟填充的折痕线或绳子 |
| `mesh-zero-world-area` | info | 可见但全部三角面面积为 0；常见于入场前缩放为 0 的物件 |

### F1 交互提示点出画（检查点 0..N−1，三个视口）

运行时的提示层（`scene-runtime/src/interaction-cues.ts`）会静默丢弃投影超出画布（|NDC| > 1）的已启用 cue。目标点出画时，也不会画目标标记。F1 用场景的真实透视相机复算这一投影。

| code | 级别 | 判定 |
| --- | --- | --- |
| `cue-source-offscreen` | error | 已启用 cue 的锚点投影在画布外，玩家看不到这一步的引导 |
| `cue-destination-offscreen` | error | 目标点在画布外：函数目标，或可见的目标对象 |
| `cue-anchor-nonfinite` | error | 锚点或目标投影为 NaN，或 `destination()` 抛错 |
| `cue-source-near-edge` | warning | 锚点离画布边不足 12 px，48 px 的提示环会被裁掉一半 |
| `cue-on-hidden-object` | warning | cue 已启用，但所在对象被隐藏，App 不会显示 |
| `cue-missing-at-checkpoint` | info | 未完成的检查点上没有任何已启用 cue。这一步可能由按钮、拿近查看或留言驱动 |

不判断的情况：目标对象本身被隐藏时，App 同样不画目标；只给 `direction` 而没有目标的方向拖动 cue，只检查起点。

### 第二批：共用部分

第二批的几何检查（G3、G4、G5）都基于“实体网格”：主视口下可见、推断角色不是 `effect` 的 Mesh，先转成世界坐标三角形并建 BVH（`geometry-kernel.ts`）。InstancedMesh 按实例展开；单个网格超过 20 万三角形时均匀抽样。

#### 角色推断（`roles.ts`）

场景目前没有 `userData.audit` 标注，审计按下面的顺序推断角色。命中第一条即停止；同一条规则内，离网格最近的祖先优先。

| 顺序 | 依据 | 推断结果 | 是否锚定 |
| --- | --- | --- | --- |
| 1 | `userData.audit.role` | 原值；`hanging`、`floating`、`held` 视为锚定 | 视角色 |
| 2 | `userData.effect === true` | `effect` | — |
| 3 | 材质不写实体深度：ShadowMaterial、材质隐藏、`colorWrite` 关闭、只画背面的描边壳（BackSide），或透明且关闭 `depthWrite`、或不透明度 ≤ 0.05 | `effect` | — |
| 4 | 共享水面 `stylized-water-surface` 或 `waterRendering` 材质 | `support` | 锚定 |
| 4 | 水底焦散层 `stylized-water-caustic-bed` | `effect` | — |
| 5 | `userData.intentionalCrop` | `held` | 锚定 |
| 6 | 名称含 held、hand、arm、finger、wrist、palm、thumb、sleeve、cuff、chibi、human | `held` | 锚定 |
| 6 | 名称含 furniture、table、stand、pedestal、cradle、rack、shelf、altar、plinth、counter、bench | `support` | 不锚定 |
| 7 | 以上都不满足 | `solid` | 不锚定 |

“锚定”表示物件挂在审计场景图之外的东西上，例如手、画面边缘、水面，或显式标注的悬挂物，因此本身就算有承托。推断结果的计数写在每个场景的 `coverage.roles` 和报告的 `roleTotals` 里；推断错了，应在建模代码里加显式标注来纠正。

### 第二批：问题码

| code | 级别 | 判定 |
| --- | --- | --- |
| `object-unsupported`（G3） | warning | 在每个快照里建接触图。两个实体网格的精确表面距离 ≤ 1 cm 视为接触；网格最低点离环境地面 ≤ 1 cm 视为落地（共享地面被 mock 掉了，以 `getEnvironmentSurfaceY` 代替；河流场景另加河床高度）。一个连通簇既不落地、也不含锚定网格时报告一次，位置取簇内网格的最深公共祖先，并给出离最近表面的距离和成员列表 |
| `dependency-detached`（G4） | warning | 检查点 k 时记录每个已启用拖拽 cue 的“cue 物件 → 目标 Object3D”。到 k+1，若 cue 物件确实移动过（≥ 1 cm），它或它两层以内的父组件（不含顶层世界组）离目标表面应 ≤ 2 cm。以下情况不判：目标是函数（屏幕点）、目标是没有网格的空位标记（实测多为手势方向点），以及 cue 物件没有移动（工具用完回到原处） |
| `dependency-unresolved`（G4） | info | 到 k+1 时 cue 物件已不存在、被隐藏或没有实体网格（被合并、消耗或替换） |
| `coplanar-z-fighting`（G5） | warning | 两个不同网格的三角面同向、都朝相机，平面间隙 ≤ 0.1 mm，同向重叠面积合计 ≥ 1 cm²，且最大的 8 块重叠中至少一块从相机看不被第三个网格挡住。排除不写深度、使用 polygonOffset、不透明度 < 0.99 的材质。消息中给出按真实相机算出的深度步长数（步长 ≈ d² / (near · 2²⁴)） |
| `coplanar-overlap-same-look`（G5） | info | 同上，但两者是同一材质，或同为无贴图的同一平色，闪烁看不出来 |
| `coplanar-overlap-hidden`（G5） | info | 同上，但所有采样的重叠点都被第三个网格挡住 |
| `cue-anchor-occluded`（F3） | warning | 从相机向画面内、已启用 cue 的锚点发射射线，在锚点前 2 mm 以外先打到另一个不透明、可见、非 effect 的网格 |
| `cue-anchor-occluded-own-assembly`（F3） | info | 遮挡物在 cue 物件往上两层以内的组件里（不含顶层世界组），或与 cue 物件网格相距 ≤ 1 cm（例如灯罩包住灯芯、浮雕贴在牌上） |
| `lifecycle-dispose-throws`（D） | error | `dispose()` 抛错 |
| `lifecycle-double-dispose-throws` / `lifecycle-update-after-dispose-throws`（D） | warning | 第二次 `dispose()`，或 dispose 之后调用 `update()`，抛错 |
| `lifecycle-render-after-dispose`（D） | warning | dispose 之后调用 `update()` 仍然渲染 |
| `lifecycle-style-not-disposed`（D） | warning | 没有释放 `createDebugRenderStyle` 返回的渲染风格 |
| `lifecycle-resource-leak`（D） | warning | 本次挂载的场景图里，有几何体、材质或纹理没有收到 three 的 `dispose` 事件。第一次挂载就已存在、第二次挂载又复用的同一对象视为模块级缓存，不算泄漏 |
| `lifecycle-listener-leak`（D） | warning | 场景代码在 window/document 上添加的监听器，dispose 后没有移除 |
| `lifecycle-frame-after-dispose`（D） | warning | dispose 之后，场景代码仍在调度 rAF 或计时器（循环还在跑） |
| `lifecycle-timer-pending`（D） | info | dispose 之前调度的 rAF 或计时器，既没有执行也没有被取消 |
| `harness-check-failed` | error | 某项检查自身抛错。只报告该项，不影响同一快照上的其他检查 |

静态几何（桌子、固定挂架）会在每个检查点重复出现同一问题。G3、G5、G1 的空几何和零面积问题，同一对象、同一配对只报一次，`metrics.checkpoints` 记录出现过的全部检查点。

#### D 的做法与归因

- 同一检查点挂载两次（A、B），D 对 B 亲自执行 `dispose`、`update`、第二次 `dispose`，然后等 80 ms。在检查点 0 和完成检查点各做一次。
- 资源释放靠监听 three 的 `dispose` 事件判断，不修改任何原型。
- 监听器和计时器只在挂载 B 期间包装 window/document 和全局计时函数，结束后恢复原始属性描述符。
- 一次调用只有同时满足两个条件才算到场景头上：发生在被审场景自己的调用链里（挂载、dispose、update，以及由它们调度的回调）；调用栈中第一个仓库代码帧位于 `packages/` 下、而不是审计实现本身。前一个场景泄漏的循环跑在调用链外，不会算到当前场景头上。

### 第二批：标定记录（厘米级）

道具大约按实物的 2–3 倍建模，相机距离多在 5–10 m。标定前后的阈值和规则如下；逐条分类见 `第二批检查脚本.md` 及其附带的 CSV。

| 检查 | 标定前 | 标定后 | 依据 |
| --- | --- | --- | --- |
| G3 接触距离 | 5 mm | 1 cm | 0.5–1 cm 的悬浮几乎都是叠放余量，例如石块、纹样、食材；与接地扫描的 1 cm 一致 |
| G3 角色 | 名称不认 held | 名称含 held 视为手持（如 crane-held-paper） | — |
| G4 空位标记 | 按标记原点判断 | 不判 | 标记多为手势方向点（如 omikuji 摇签） |
| G4 手柄 | 只量 cue 物件本身 | 往上量两层父组件 | 炉盖钮、握把等 |
| G4 工具 | 照常判断 | 未移动的工具不判 | 握把、勺子、布用完回到原处 |
| G5 遮挡 | 不考虑 | 被遮挡的重叠降为提示 | 车轮辐条交叉处被轮毂盖住 |
| G5 描边壳 | 当作实体 | 不参与判断 | BackSide 描边壳与本体共面不是闪烁 |
| F3 组件判断 | 只看父组件 | 两层组件，或相接 ≤ 1 cm | 灯罩内的灯芯、陶牌上的浮雕 |
| 全部 | — | 同名兄弟节点路径加序号；静态问题跨检查点合并 | — |

### 第三批：问题码

第三批补齐评估中剩余的通用检查。G2、G6、G7、G8、G9 在主视口的每个检查点上运行；F2、F4 和 G6 的视野判断，在未完成检查点的三个视口上运行。

| code | 级别 | 判定 |
| --- | --- | --- |
| `scene-not-grounded`（G2） | warning | 全场景最低的支撑候选比 `getEnvironmentSurfaceY` 高出 1 cm 以上。候选过滤与 `ritual-stands-grounding.test.ts` 相同；该测试未修改，这里只是在审计里收编同一规则，并扩展到全部场景和全部检查点 |
| `scene-legacy-floor`（G2） | warning | 环境地面比 −2.5 cm 更低（河流除外），场景最低点却仍在 y ≥ −0.005，即还停在旧的 y=0 上 |
| `object-below-ground`（G6） | warning | 实体网格整体低于最低地面（河流场景取河床）5 cm 以上，透过共享地面永远看不到 |
| `object-outside-view`（G6） | warning | 按装配体判断（路径前两段）：一个装配体的全部实体网格，在该检查点的三个视口里都不与相机视锥相交时报告一次。支撑类（家具等常伸出画面）和锚定的手部不判。注意：完成检查点只挂载主视口 |
| `duplicate-mesh`（G7） | warning | 两个可见网格的几何数据（同一对象，或 position 与 index 完全相同）、材质和世界矩阵（误差 ≤ 1e-6）都一样，重复绘制 |
| `scene-scale-extreme`（G8） | warning | 一个快照内实体内容的包围盒对角线超过 60 m |
| `cue-object-scale-tiny` / `cue-object-scale-huge`（G8） | warning | 已启用 cue 所在物件（空把手则取父组件，但不进入顶层世界组）的最大边小于 1 cm 或大于 4 m。道具约为实物的 2–3 倍，这个范围只拦单位错误和失控缩放 |
| `interpenetration`（G9） | warning | 两个闭合（水密）实体网格包围盒重叠时，各抽最多 400 个顶点，用射线奇偶测试判断是否在对方内部，取最深点到对方表面的距离作为穿入深度。不同组件、深度 ≥ 1.5 cm，且至少一方是可交互物件时报告。开放网格（管、平面、无盖车削体）无法判断，计入 `interpenetrationSkippedOpen` |
| `interpenetration-same-assembly`（G9） | info | 同上，但两者属于同一组件：都推断为支撑件（家具榫接），或名称前缀至少有两段相同，或往上三层内有共同父组（不含顶层世界组） |
| `interpenetration-static`（G9） | info | 同上，但两者都不是可交互物件（本检查点及之前出现过的 cue 物件或 cue 目标），属于静态布景内的嵌入，例如根入土、豆在斗里 |
| `subject-cropped`（F2） | warning | 已启用 cue 的物件及其可见目标物件（不含 `intentionalCrop` 的手臂）投影后，超过 2% 的顶点落在画布外，或越界超过画幅的 10% |
| `subject-larger-than-frame`（F2） | info | 同上，但物件本身大于画幅 1.5 倍（门、树），按设计放不下 |
| `cue-crowding`（F4） | warning | 按运行时的规则，选出优先级最高的 3 个非紧凑 cue；不同物件的两个锚点相距不足 44 px（两倍 22 px 触控半径）。紧凑 cue（乐器键位等）按设计相邻，不判 |

G2 的白名单：接地测试中的特例（crane、slavic-wreath、floating-lantern-loy-krathong、udo-undama，以及 furin-wind-chime 的完成态），按测试注释中的几何理由写入 `exceptions.json`，只登记实际触发的条目。实测只有 crane 和 furin-wind-chime 触发，共 4 条，全部被用上；另外三个场景在审计口径下本来就贴地。

第三批标定（详见 `第三批检查脚本.md`）：

| 检查 | 初版 | 标定后 |
| --- | --- | --- |
| G9 同组件判断 | 只看共同父组 | 加上：两者都是支撑件、名称前缀相同 |
| G9 静态布景 | 照常报警告 | 不涉及可交互物件的穿插降为提示 |
| G6 判断粒度 | 逐个网格 | 按装配体判断，且不判支撑件 |
| G8 空把手 | 可回退到顶层世界组 | 不进入顶层世界组 |
| 警告数 | G9 372 条、G6 163 条、G8 5 条 | G9 39 条、G6 58 条、G8 2 条 |

## 对象标注约定：`userData.audit`

场景目前都不需要标注；第一批检查只读取其中的 `exempt`。`role` 是为后续支撑、悬空、穿插检查约定的词汇，在场景补上标注之前，后续检查会先做推断。

```ts
object.userData.audit = {
  role: 'hanging',                       // support | subject | held | hanging | floating | effect | decor
  exempt: {
    'cue-source-near-edge': '挂绳顶端按设计贴近画面上缘',
  },
}
```

规则：

- 标注沿子树向下继承，同一个键取最近的祖先。已有的 `userData.effect = true` 视为 `role: 'effect'`。
- `exempt` 只能写几何或交互理由，例如“穿在线上”“漂在水面”“手持”“入场前缩放为 0”。不得写“传统如此”这类文化理由；文化主张走来源核查规范。
- 被豁免的问题仍留在报告里，带 `exemptedBy` 字段，只是不再计数。

## 集中豁免表：`packages/scenes/src/audit/exceptions.json`

只在不便写进建模代码时使用，例如场景级的问题。每条都要写明理由和复核日期：

```json
{
  "schemaVersion": 1,
  "exceptions": [
    {
      "id": "crane-preview-edge",
      "scene": "crane",
      "code": "cue-source-near-edge",
      "object": "crane-sheet",
      "checkpoint": 1,
      "viewport": "short",
      "reason": "预览镜头推近时纸角贴边",
      "reviewed": "2026-12-26"
    }
  ]
}
```

字段说明：

- `object` 按对象路径前缀匹配。
- `checkpoint` 和 `viewport` 可省略，省略表示不限。
- 格式错误由 A 组报 `audit-exception-invalid`。
- 场景与检查都跑过、却没有匹配任何问题的条目，列入 `unusedExceptions` 并计为警告，提示清理。

不要为了让报告变绿而成批加入豁免。隐藏场景沿用现有做法：已知问题跟踪，移出隐藏列表时自动进入门禁。

## 对象路径

对象路径从场景根逐级拼接 `name`，例如 `incense-censer/incense-stick-foot`。无名节点写成 `类型[i]`，i 是它在同类型的无名兄弟节点中的序号。与兄弟节点同名的节点写成 `name[i]`，i 是它在同名兄弟中的序号；cozy-furniture 会重复使用销钉和桌腿的名字，第二批起需要这样区分。代码不变时，同一对象的路径在两次运行间保持一致；对象改名后，相关豁免会失效，并作为未触发的豁免被报出来。

## 报告格式（`report.json`，schemaVersion 1）

信封字段与 scene-stickers 的审计报告一致（`status`、`errors`、`warnings`、`unitCount`、`details`），便于用同一套面板读取。

```jsonc
{
  "schemaVersion": 1,
  "tool": "scene-audit",
  "createdAt": "…",
  "source": { "gitHead": "…", "gitDirtyFiles": 0 },
  "config": { "checks": ["structure", "geometry", "cues"], "ids": null, "visibleOnly": false, "jobs": 4, "gateHidden": false, "strictWarnings": false },
  "status": "pass | fail | error",   // error = 审计自身未完成，见 toolProblems
  "passed": true,
  "errors": 0, "warnings": 0, "infos": 0, "exempted": 0,
  "gatedErrors": 0, "gatedWarnings": 0,
  "unitCount": 158,                    // 有结果的场景数
  "details": ["[error] code scene@checkpoint viewport: message", "…"],
  "issueCountsByCode": { "<code>": { "error": 0, "warning": 0, "info": 0, "exempted": 0 } },
  "harness": { "mounts": 0, "failedMounts": 0 },
  "durationMs": 0,
  "toolProblems": [],
  "unusedExceptions": [],
  "structure": { "registry": 157, "hostEntries": 158, "sceneDirs": 157, "errors": 0, "…": "…" },
  "scenes": [{ "scene": "crane", "visible": true, "engine": "crane@1", "steps": 3, "checks": ["geometry", "cues"],
               "status": "pass | fail | not-applicable", "errors": 0, "warnings": 0, "infos": 0, "exempted": 0,
               "harness": { "mounts": 10, "failedMounts": 0, "maxCapturesPerMount": 1, "durationMs": 0 } }],
  "issues": [{ "code": "…", "severity": "error", "scene": "…", "message": "…",
               "checkpoint": 1, "viewport": "short", "object": "a/b", "metrics": {}, "exemptedBy": "…" }]
}
```
