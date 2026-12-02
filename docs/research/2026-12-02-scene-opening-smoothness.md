# 2026-12-02 场景打开流畅度与揭幕过渡优化

## 背景与目标

针对用户进入 3D 场景时出现的点击假死、主线程长耗时卡顿、揭幕跳动与补加载闪入问题，在生产构建（390×844、DPR 2、ANGLE D3D11 WebGL2，含 1× 与 4× CPU 节流）下进行了端到端帧耗时采样、V8 CPU 剖析与 WebGL 着色器编译探针分析，并落地分阶段挂载、多通道并行着色器预编译、环境资产同步命中与幕布尺寸对齐。

本次改动均属渲染管线、生命周期调度、缓存与幕布过渡的技术/体验优化，不改变任何场景的器物造型、动作完成条件、文案、文化来源绑定、技术 ID、引擎版本或存档结构。

---

## 根因定位

1. **WebGL 多通道着色器串行同步编译 + 二次重编译（占主线程阻塞 78.9%，约 4.7s）**
   - 首帧渲染时，Three.js `onFirstUse` 逐个材质调用 `gl.getProgramParameter(LINK_STATUS)` / `gl.getProgramInfoLog()`，打断驱动层 `KHR_parallel_shader_compile` 并行编译，约 53–62 个着色器程序逐一在主线程串行等待。
   - `loadCachedHdrSky` 即使已缓存也通过 `.then()` 异步赋值 `scene.environment = texture`：第 0 帧先以 `scene.environment === null` 编译一整套着色器，紧接着微任务挂载 HDR 环境贴图使所有材质宏（`ENVMAP_TYPE_CUBE_UV`）失效，再被 `document.fonts.ready.then(refreshFont)` 立即触发第二次全套重编译。
2. **微任务抢占路由首帧绘制（`curtainFrames: 0` 点击假死）**
   - 当场景模块已预热缓存时，`mountScene` 的 `await config.load()` 在浏览器尚未绘制新路由和 `.scene-stage-curtain` 前就在微任务中同步恢复，直接开始构建网格与编译着色器，导致界面冻结在旧卡片上数秒才切页。
3. **沉浸态幕布与真实画布存在 `81.6px` 高度落差**
   - `.scene-stage-curtain` 硬编码 `--stage-canvas-h: max(228px, min(65vh, 540px) - 132px)`（390×844 下为 `408px`），而真实沉浸态舞台高度为 `--scene-canvas-size`（`326.39px`），导致幕布向下覆盖 `.scene-intention` 并在揭幕瞬间向上跳变 `81.6px`；夜景幕布配色亦与实际紫蓝夜景舞台脱节。
4. **背景树预热缓存键错配（命中率 0%）与逐次顶点扫描**
   - `warmCachedTreeModels()` 原先预热了未默认启用的 `'komorebi'` GLB（`km:...`），而生产默认 `DEFAULT_TREE_METHOD = 'scene'` 加载 `simple-tree/*`，缓存完全未命中，每次进场异步补闪背景树并重复扫描全部顶点计算包围盒。
5. **个别重几何与纹理校准阻塞**
   - `woodfish-scene.ts` 每次进场在 CPU 逐像素重算两张 `1024×1024` 木纹贴图且缺少 `styleRenderer.warmupAsync()` 及 `SceneStageCard` 幕布属性；
   - `yusheng-lohei/model.ts` 首次构建时对 216 块食材的全部顶点向全体已落位网格做未剪枝射线求交并执行 864 次 `root.updateMatrixWorld(true)`，冷启动耗时约 `5.2s`。

---

## 核心改动

### 1. 多通道并行着色器预编译与环境同步命中（`@wbr/scene-runtime`）
- `packages/scene-runtime/src/stage-warmup.ts`（新增）与 `packages/scene-runtime/src/index.ts`：提供零重依赖的 `WeakMap` 舞台预热注册表（`registerStageWarmup` / `getStageWarmup`），保持入口分包体积不被拉大；`releasePooledStageCanvas` 支持在幕布期提前返回时安全归还池化 `WebGLRenderer`。
- `packages/scene-runtime/src/render-style.ts`、`packages/scene-runtime/src/moebius-normals.ts`、`packages/scene-runtime/src/debug-render-style.ts`：
  - 新增 `warmupAsync()`，对主 `toon-soft` 通道（对齐 `composer.inputBuffer` 与 `NoToneMapping`）、`MoebiusNormals` 选中材质代理组、自定义阴影深度代理、全屏后处理 `EffectPass` 以及 `interaction-cue-presentations` 统一并行派发 `renderer.compileAsync(...)`（利用 `KHR_parallel_shader_compile` 在 GPU 后台线程并行编译），并在同步恢复全部渲染器/材质状态后等待完成，使首帧正式绘制零编译卡顿。
  - 冷启动时最多等待 `220ms` 让未缓存的环境贴图与背景树先就位，合并为单次编译。
- `packages/scene-runtime/src/cozy-environment.ts`：新增同步 `RESOLVED_HDR_SKY_CACHE`，命中缓存时在创建阶段同步挂载 `scene.environment`，彻底消除二次着色器重编译；空闲预热同时覆盖日景与夜景 HDR，并按 `sceneId` 预热对应树种。
- `packages/scene-runtime/src/imported-trees.ts`：修正 `warmCachedTreeModels` 使其预热生产实际使用的 `DEFAULT_TREE_METHOD`（`simple-tree/*`）树种；新增 `RESOLVED_TREE_PROTOTYPE_CACHE` 缓存归一化矩阵与包围盒并按需惰性计算 `previewPoints`，热态同步生成 `InstancedMesh`，消除背景树延迟闪入。
- `packages/scene-runtime/src/interaction-cues.ts`：仅当 `document.fonts.status !== 'loaded'` 时才在 `document.fonts.ready` 后触发重绘，避免首帧后无意义的微任务整帧重绘。

### 2. 分帧渐进挂载、无缝幕布与入口预热（`@wbr/app`、`@wbr/scenes`）
- `packages/app/src/procedural-scene.ts`：在真实浏览器 WebGL2 环境下采用分帧渐进启动：
  1. `afterNextPaint()`：点击后 `<16–50ms` 立即绘出新场景外壳与 `.scene-stage-curtain`；
  2. 幕后构建场景网格与交互层；
  3. `afterNextPaint()` + `getStageWarmup(canvas)`：保持幕布动画呼吸的同时并行完成 GPU 着色器编译；
  4. `nextAnimationFrame()`：渲染完整首帧并触发 `ready()` 平滑揭幕；中途点击「返回」可在任意阶段即时中断并回收画布。`jsdom` 与静态预览保持原同步契约。
- `packages/app/src/style.css`：将沉浸态 `.scene-stage-curtain` 的 `--stage-canvas-h` 与 `--stage-tray` 精确对齐 `--scene-canvas-size` 与 `--scene-tray-space`（高度差 `0px`），统一 `[data-stage="night"]` 幕布渐变色板，并在未揭幕态启用合成层提示。
- `packages/app/src/woodfish-scene.ts` 与 `packages/app/src/ritual.tsx`：为木鱼校准像素缓冲增加有界缓存 `WOODFISH_CALIBRATED_CACHE`，接入 `renderer.compileAsync` + `styleRenderer.warmupAsync()`，并为木鱼卡片补齐 `sceneId="woodfish"` 幕布过渡。
- `packages/app/src/{scene-engines.ts,home.tsx,opening.tsx,wish-ritual-picker.tsx,wish-ritual-rack.tsx,pages.tsx}`：在各场景入口统一透传 `sceneId` 预热场景模块与对应环境资产。
- `packages/scenes/src/yusheng-lohei/model.ts` 与 `packages/scenes/src/yusheng-lohei/README.md`：对首次构建 `stack()` 的垂直向下射线按已落位盘面/食材的世界 `XZ` 包围盒与 `maxY` 上界做数学等价预筛，收敛循环内矩阵更新范围，保持顶点落点高度一致并将首次冷构建耗时压缩逾一半。

---

## 实测前后对比（390×844，DPR 2，生产构建）

| 指标 / 场景 | 优化前 | 优化后 | 改善幅度 |
| --- | --- | --- | --- |
| 今日主卡（`korean-bojagi-wrap`，1× CPU）点击到切页首帧 | `6,277 ms`（`curtainFrames: 0`） | `51.5 ms`（`curtainFrames: 9`） | **提速 122×** |
| `daruma-eye-painting`（1× CPU）最大单帧阻塞 / 总进场耗时 | `5,116.9 ms` / `5,255 ms` | `133.3 ms` / `1,346 ms` | **最大阻塞降 97.4%，总耗时快 3.9×** |
| `daruma-eye-painting`（4× CPU 节流）最大单帧阻塞 / 总进场耗时 | `5,400 ms` / `6,980 ms` | `800 ms` / `3,652 ms` | **最大阻塞降 85.2%，总耗时快 1.9×** |
| `floating-lantern-loy-krathong` 夜景（1× CPU）最大单帧阻塞 / 总进场耗时 | `4,450 ms`（另含二次重编译 `4,133 ms`）/ `8,705 ms` | `116.5 ms` / `1,470 ms` | **最大阻塞降 97.4%，总耗时快 5.9×** |
| `floating-lantern-loy-krathong` 夜景（4× CPU 节流）最大单帧阻塞 / 总进场耗时 | `3,967 ms`（+`3,950 ms`）/ `9,307 ms` | `383.4 ms` / `2,994 ms` | **最大阻塞降 90.3%，总耗时快 3.1×** |
| `clootie-well-rag`（1× CPU）最大单帧阻塞 / 总进场耗时 | `2,416.7 ms` / `2,543 ms` | `366.6 ms` / `1,061 ms` | **最大阻塞降 84.8%，总耗时快 2.4×** |
| 首次打开单场景 WebGL `LINK_STATUS` 主线程停顿总和（`daruma`） | `~4,700 ms`（62 次 `linkProgram`） | `5.5 ms`（39 次 `linkProgram`） | **消除 99.9% 着色器链接停顿** |
| 沉浸态幕布与真实画布高度差 / `.scene-intention` 遮挡 | 跳变 `81.6 px`（遮挡底部提示栏） | `0.0 px`（零遮挡、零跳变） | **100% 消除跳变** |
| 揭幕后 350ms 内掉帧数（`postUnveilJank`） | 存在二次贴图/字体重编译卡顿 | `0` | **揭幕丝滑过渡** |

---

## 验证结果

- `@wbr/scene-runtime` 单元测试：58/58 文件（566 项测试）通过（含新增 `src/render-style-warmup.test.ts`）。
- `@wbr/app` 单元测试：74/74 文件（1,732 项测试）通过（含新增分帧挂载、提前取消回收与幕布对齐断言）。
- `@wbr/scenes`（`yusheng-lohei` 模型姿态一致性与交互测试）：2/2 文件（71 项测试）通过。
- 多语言与场景修订校验：`npm run i18n:verify`（8 语种 × 3,295 条目）、`npm run build`、`npm run scene:revisions:check`（158 个仪式）全部通过。
- 移动端与离线包校验：`@wbr/mobile` 类型检查、`check-mobile-framework.mjs`（Metro DOM 导出 + 477 张小组件封面哈希 + 207 项离线资产哈希）及 `apps/mobile-expo` 6/6 测试文件（28 项测试）全部通过。
- 浏览器 WebGL2 冒烟验证：幕布期提前点「返回」中断重进、日景/夜景揭幕交互、木鱼揭幕敲击全程 `pageErrors: 0`、`consoleErrors: 0`。
