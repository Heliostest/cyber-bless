# iPhone 全量仪式用户操作逻辑与触控适配性代码审查报告

- **审查日期**：2026-11-30
- **审查范围**：`packages/core/src/daily-scenes.ts` (`builtInScenes`) 注册的全部 **158 个仪式场景**
  - **iPhone 正式可见仪式（91 个）**：`isSceneVisibleInApp === true`（含 `woodfish` 原生/3D 混合舞台 + 90 个程序化 3D 仪式），面向 App Store / TestFlight 用户直接开放。
  - **库存隐藏场景（67 个）**：列入 `APP_HIDDEN_SCENE_IDS`（保留于 `/dev/gallery` 及历史存档兼容；其中 `lantern` 仍可通过旧版 `Ritual -> LegacySceneRitual` 路径触达）。
- **审查维度**：
  1. **指示是否明确**：3D 交互浮标（`addInteractionCue` / `cue-placard`）、底部提示（`.scene-hint`）、顶部心意引导（`.scene-intention`）、步骤圆点与按钮文案是否清晰一致、有无被 CSS 裁切或方向反指。
  2. **点击与拖拽区域是否足够**：对照 Apple HIG `44×44 pt`（CSS px）触控标准，核查在 iPhone 实际舞台尺寸下的三维投影面积、是否接入 `createTouchTarget(22px)`、前景容器遮挡（`clearPath` / `touch.occluded`）、轨道走廊宽度与画布边界裁切。
  3. **结束评判机制和位置是否正常**：核查 `complete` 触发时机、`createQuietEnding`（3s 自动收尾）与手动结束按钮分工、`createPosePlacement` 到达半径、心愿后置模式（`deferWishWriting: true`）下的完成门禁，以及底部固定托盘（`132px`）内按钮与步骤点的位置和可见性。

---

## 一、iPhone 真实舞台几何基准与评级总览

### 1.1 iPhone 宿主容器与 `.scene-canvas` 真实像素尺寸

iPhone 端通过 `apps/mobile-expo/App.tsx` + `BlessingDom.tsx`（`@expo/dom-webview` 全屏 WebView，`scrollEnabled={false}`）承载 `packages/app`。进入任一仪式（`SceneExperience`）后，外层激活 `.app-shell[data-immersive] [data-stable-stage]`（`packages/app/src/style.css:5057-5135`）：

- **纵向固定预留开销**（合计约 `512 px`）：
  - 顶部安全区 + 顶栏约 `68 px`、内边距 `16 px`
  - 标题区 `.scene-heading` 固定 `48 px`、说明行 `24 px`
  - 画布下方托盘 `--scene-tray-space` **硬编码固定 `132 px`**（`style.css:5061, 5104, 5115`）
  - 仪式心意卡 `.scene-intention` 固定 `80 px`
  - 底部收尾说明栏 `.scene-footer` 固定 `112 px` + 间距边框约 `32 px`
- **各机型 `.scene-canvas` 实得视口尺寸**（`--scene-canvas-size: clamp(224px, calc(var(--app-viewport-height) - 512px - safe-area), 420px)`）：

| iPhone 机型 | 逻辑视口 (CSS px) | `.scene-canvas` 实得尺寸 | 画布宽高比 `aspect` | 纵向溢出 / 备注 |
| --- | --- | --- | --- | --- |
| **iPhone SE (2/3 代)** | `375 × 667` | **`339 × 224 px`**（触底 `224px` 下限） | **`1.513`（扁横屏）** | `.app-content` 总高约 `756px`，超出视口约 `89px`（`overflow-y: auto` 产生内部滚动风险） |
| **iPhone 12 / 13 mini** | `375 × 812` | **`339 × 224 px`**（扣除 Safe Area 后触底） | **`1.513`（扁横屏）** | 刚好贴合下限，纵向拖拽余量极窄 |
| **iPhone 15 / 16 Pro** | `393 × 852` | **`357 × 247 px`** | **`1.445`（扁横屏）** | 主流机型画布高度仅 `247px` |
| **iPhone 15 / 16 Pro Max** | `430 × 932` | **`394 × 327 px`** | **`1.205`（横宽矩形）** | 全系无任何机型 `aspect < 1.0` |

> **关键推论**：尽管手机处于竖屏握持，仪式 3D 画布在 **所有 iPhone 上均为扁宽横屏比例（`aspect = 1.20 ~ 1.51`）且高度仅 `224–327 px`**。凡假设手机画布为竖屏（`aspect < 0.8`）或高度充裕（`>= 360px`）的相机 framing、拖拽阈值和浮标尺寸，在真机上都会发生系统性退化。

### 1.2 审查严重度分布统计

| 场景分组 | 总数 | **High（高风险：软死锁 / `<20px` 裸点选 / 核心提示不可见 / 越界重置）** | **Medium（中风险：`<44pt` 偏小 / 遮挡误拒 / 文案或方向偏差）** | **Low（低风险：轻微偏移 / 动画等待偏长）** | **OK（体验顺畅）** |
| --- | --- | --- | --- | --- | --- |
| **iPhone 正式可见仪式 (`V01`–`V12`)** | **91** | **32 (35.2%)** | **30 (33.0%)** | **23 (25.3%)** | **6 (6.6%)** |
| **库存隐藏场景 (`H01`–`H08`)** | **67** | **21 (31.3%)** | **27 (40.3%)** | **17 (25.4%)** | **2 (3.0%)** |
| **全库合计** | **158** | **53 (33.5%)** | **57 (36.1%)** | **40 (25.3%)** | **8 (5.1%)** |

---

## 二、十大跨场景系统性根因剖析（底层共性问题）

单场景的诸多异常并非孤立 bug，而是由以下 **10 个底层运行时/样式/交互基元机制** 在 iPhone `339×224` / `357×247` 舞台上叠加放大所致。优先修复这 10 项基元即可一次性消除全库约 75% 的中高风险问题：

### 根因 1：扁宽矮画布（`224–247 px`）导致 `portraitBoost` 永远为 `0`，自动取景把小物件缩至 `2–20 px`
- **代码位置**：
  - `packages/app/src/style.css:5057-5135`（`[data-stable-stage]` 高度公式）
  - `packages/scenes/src/procedural-kit.ts:537`（`portraitBoost(aspect)`：`aspect < 0.8 ? (0.8 - aspect) * 1.35 : 0`）
- **机制分析**：
  - 全系 iPhone 画布 `aspect` 介于 `1.205` 到 `1.513`，`aspect < 0.8` **永远不成立**，`portraitBoost` 恒为 `0`。
  - 同时 Three.js 透视相机纵向 `fov` 按 `height = 224px` 缩放画面，远景相机（`5.5m–9.4m`）下的石子、粉笔、丝带、签条、柳枝投影仅剩 **`1.5–19 px`**；上下拖拽走廊距顶底边界往往不足 `15–35 px`，手指稍滑入下方 `132px` 托盘即触发 `!insideCanvas -> reset()`。
- **修复建议**：压缩或折叠沉浸态下的静态外框（如合并标题/心意卡或将说明下移至抽屉），将 iPhone 画布高度释放至 `300–360 px`；将相机补偿条件改为基于 `min(width, height) < 300` 或物理短边计算，而非 `aspect < 0.8`。

### 根因 2：`.scene-bow-tap` 本地化逻辑将明确步骤/收尾按钮强行替换为 12px 灰字 `"辅助"`，造成多处软死锁
- **代码位置**：
  - `packages/scenes/src/scene-localization.ts:51-64`（`renderText()`）
  - `packages/app/src/style.css:3937-3960`（`.scene-bow-tap[data-localized-helper]` 与 `.scene-helper-action` `1×1 px` 裁切）
- **机制分析**：
  - 任何带有 `.scene-bow-tap` 类名、但不含 `.scene-inspection-action` 且类名不含 `finish` 的按钮，其原始文案会被隐藏进 `1×1 px` 的 `.scene-helper-action`，界面上统一只显示无边框 `12px` 灰字 **`"辅助"`**（英文 `"Assist"`）。
  - 在多个**画布已禁用且无 `quietEnding` 自动收尾**的步骤中，`.scene-hint` 明确指示用户点击具体按钮名，但用户界面上根本找不到该按钮，只剩语义不明的 `"辅助"`：
    1. **`slavic-wreath`（火边花环，可见）Step 3 `drift`**：无 `quietEnding`，画布已禁用，提示写 `再点「目送远去」结束`，按钮却显示 `"辅助"`；约 59 秒后花环缩小消失，进度永久卡在 `2/3`。
    2. **`korean-bojagi-wrap`（方巾裹礼，可见）Step 6 (`at=6`)**：画布禁用，无 `quietEnding`，提示写 `轻点「完成裹礼」`，按钮仅显示 `"辅助"`。
    3. **`mizuhiki`（水引结愿，可见）Step 2**：`deferWishWriting: true` 隐藏了心愿框，画布禁用，无 `quietEnding`，提示写 `想着收礼的人，静静放好这份赠礼心意。`（连“点击”二字都没有），原按钮 `"静放赠礼心意"` 变成 `"辅助"`，极易被误认为等待自动结束而卡死。
    4. **`phuang-malai`（串花寄意，可见）Step 2b**：花环挂上供台后 `complete=false`、画布禁用、无 `quietEnding`，提示写 `点「留下致谢」静静致意`，按钮仅显示 `"辅助"`。
    5. **`ema-votive-plaque`（木牌记愿）与 `daruma-eye-painting`（达摩点睛）Step 1（首次体验）**：`deferWishWriting: true` 隐藏了心愿输入，画布禁用，提示写 `点「先留白」` / `点「暂留心意」`，按钮却只显示 `"辅助"`。
    6. **`milagros`（留一枚感谢，可见）Step 0**：点底部药丸仅切换高亮不推进步骤，确认按钮 `'选好这枚'` 被替换成 `"辅助"`。
    7. **`uchide-wishing-mallet` / `paper-pinwheel`**：重玩按钮 `.scene-toy-repeat`（`再摇一会儿` / `再转一会儿`）被替换成 `"辅助"`。
- **修复建议**：废除将业务按钮强行改写为 `"辅助"` 的通配逻辑，直接使用 `scene-localization` 字典翻译按钮真实文案；对承担推进/收尾职责的按钮赋予胶囊边框与 `min-height: 44px`。

### 根因 3：活跃的非 compact `addInteractionCue` 将 `.scene-hint` 裁切至 `1×1 px`，吞没签文、纠错与收尾提示
- **代码位置**：
  - `packages/scene-runtime/src/interaction-cues.ts:274-286`（设置 `data-cue-active="true"`）
  - `packages/app/src/style.css:4244-4252`（`.scene-stage[data-cue-active='true'] .scene-hint:not([data-ready='true']):not([data-drop-ready='true']):not([data-progress='true'])` 设为 `clip-path: inset(50%); width: 1px; height: 1px`）
- **机制分析**：
  - 只要场上有任意非 `compact` 的 3D 浮标处于激活且在屏内，底部 `.scene-hint` 就会被彻底隐藏。
  - **典型重灾区**：
    - **`omikuji`（签纸慢读，可见）**：签纸模型上**没有 3D 文字贴图**，签文提醒（如 `把今天能照顾的一件小事，慢慢做好。`）仅在 `checkpoint=2` 写入 `ui.hintEl`（`COPY.read`）；但此时 `将纸签收进信封 · 信封开口` 浮标同步激活，导致 **整场仪式的核心签文在 iPhone 上 100% 不可见**！
    - **`tibetan-wheel`（廊前轻转，可见）**：用户从左向右反推转经筒时写入 `COPY.hintReverse`（`反向推不动…请从右向左轻滑`），因未挂 `data-ready`/`data-progress` 被 `cueTurn` 裁切隐藏，用户完全看不到反向纠错原因。
    - **所有持续赏玩后手动收尾的场景**（`irish-bodhran`、`czech-wooden-ratchet`、`puerto-rican-guiro`、`spanish-castanets`、`german-jumping-jack`、`finnish-kantele`、`estonian-village-swing`、`chinese-rattle-drum`、`chinese-diabolo`、`korean-yutnori`、`malawi-sansi`、`vietnamese-bamboo-dragonfly`、`indonesian-angklung`）：达到可收尾步数后继续保留操作浮标，导致 `"想收尾时点「结束仪式」"` 的提示被永久裁切。
- **修复建议**：当 `.scene-hint` 承载签文、错误反馈或可结束提示时显式标记 `data-ready="true"` / `data-notice="true"`，或在固定 `132px` 托盘首行保留单行 `.scene-hint` 可见而不再 `1×1 px` 裁切（托盘空间原本就已预留，隐藏并不会增加画布高度）。

### 根因 4：过半场景手写 `0px` 裸 Raycast（未用 `createTouchTarget`），且 `createCloseInspection` 拾取无容差、锚点落空
- **代码位置**：
  - `packages/scenes/src/touch-target.ts:56-85`（标准 `22px` 容差光环，直径 `44px`）
  - `packages/scenes/src/close-inspection.ts:132-146`（`ready` 阶段 `ray.hits(options.subject)` **0px 裸射线** + 包围盒几何中心锚点）
  - 各场景 `scene.ts` 手写 `nearest(x, y)` / `ray.hits(...)`
- **机制分析**：
  - **`createCloseInspection` 漏洞**：即便场景在安放阶段接入了 `createTouchTarget`，第一阶段 `拿近看看` 仍强制走 `close-inspection.ts:144` 的 `0px` 裸射线，且浮标圆点画在 `Box3.getCenter()`：
    - `pucara-rooftop-bulls`（陶牛护家，可见）：包围盒中心恰好落在**两只陶牛之间的空气缝隙**，用户直接点浮标圆点 **100% 射空**！
    - `furin-wind-chime`（风铃一响，可见）：中心落在玻璃铃与短册之间 **`0.73 px` 细吊绳**上，点中率不足 5%！
    - `korean-sotdae`（`4.5 px` 细木杆）、`japanese-hamaya`（`5.4 px` 细箭杆）同理。
  - **正式可见仪式中的极端微型裸点选目标（远低于 `44×44 pt`）**：
    - `bonfim-ribbon`（`2.0 px` 丝带，且 Rapier 物理下垂使丝带掉到静态浮标下方 `10–12 px` 处，点浮标必空！）
    - `lao-baci-wrist`（`1.5 px` 空心棉线圈 + `±3px` 采样 ≈ `7.5 px` 环带，圆心悬空）
    - `finnish-virpominen`（`1.6–2.3 px` 柳枝杆、`8.9×15.5 px` 彩蛋）
    - `romanian-martisor`（`2.7 px` 空心红白绳圈，`>90%` 面积悬空）
    - `yusheng-lohei`（浮标落在 `3.0 px` 细筷尖上）
    - `mongolian-ovoo`（`9.44m` 远景下石子仅 `5.4×5.1 px`）
    - `sternsinger-house-blessing`（粉笔仅 `18.5×4.7 px` / `11×11 px`）
    - `aland-votive-ship`（底座插槽仅 `9×3 px`、船柄 `15×7 px`，整艘船体不可点）
    - `floating-lantern-loy-krathong`（花蕊 `12.2×8.9 px`、烛芯 `9.3 px`、叶舟仅 `10.6×5.3 px` 窄条可点，98% 舟体无响应）
    - `bulgarian-survakane`（`5.0×12.5 px` 握柄 / `2.0 px` 枝圈）、`basque-sunflower`（`9.5×9.1 px` 木钉）、`chinowa-kuguri`（`16 px` 空心茅环）、`japanese-kumade`（`19×23 px` 小牌）、`greek-vasilopita`（糕块遮挡铲面后仅剩 `25×11 px` 铲柄）。
- **修复建议**：在 `createCloseInspection` 内统一接入 `createTouchTarget(stage, { objects: [subject], radiusPx: 22 })` 并将浮标锚在可见网格表面最近点；将裸 `ray.hits` 场景批量迁移至 `createTouchTarget` 或绑定完整器物父节点（含持握的手部/花瓣/船身）。

### 根因 5：`createPosePlacement` 短位移自适应公式将落点半径坍缩至 `1.7–10.9 px`，且中途松手触发“芝诺缩圈”
- **代码位置**：`packages/scenes/src/pose-placement.ts:117`（`radius = Math.min(22, Math.hypot(to.x - from.x, to.y - from.y) * 0.42)`）
- **机制分析**：
  - 当起点与终点在 `339×224` 画布上的投影间距较短，或运动方向接近相机视线轴（透视缩短）时，`dist * 0.42` 没有最小像素下限，导致合法松手圆半径坍缩到肉眼不可控的级别：
    - `tamagushi-offering` Step 3（偏角仅 `3.7°`，屏幕位移 `4.03 px`）：**`radius = 1.69 px`**！
    - `daruma-eye-painting` Step 2（下移 `10.7 px`）：**`radius = 4.49 px`**！
    - `tibetan-water-bowls` Steps 2–8（壶嘴倾倒位移 `11 px`）：**`radius = 4.6 px`**（连续 7 碗）！
    - `zeniarai-coin-washing` Step 2（`17.5 px`）：**`radius = 7.3 px`**！
    - `tibetan-khata-greeting` Steps 1–2（`18.4 px`）：**`radius = 7.7 px`**！
    - `phuang-malai` Step 2a（`21.5 px`）：**`radius = 9.0 px`**！
    - `rosh-hashanah-apple-honey` Step 2（`22.7 px`）：**`radius = 9.5 px`**！
    - `kagami-biraki-sake` Step 1（`23 px`）：**`radius = 9.7 px`**！
    - `korean-sotdae`（`26 px`）：**`radius = 10.9 px`**！
  - **中途松手“芝诺缩圈”**：使用 `createFreePlacementPointer` 的场景（`korean-sotdae`、`japanese-kadomatsu`、`pucara-rooftop-bulls`、`tibetan-khata-greeting`）以及 `tibetan-prayer-flags` 在画布内未到位松手时会停在半途；再次抓取时 `from` 更新为当前位置，`remainingDist * 0.42` 进一步缩小（例如距目标 `6px` 处重抓，`radius` 缩至 `2.5px`），越靠近目标越难放进！
- **修复建议**：为 `pose-placement.ts` 的 `radius` 增加硬下限 `Math.max(18, Math.min(24, initialSpan * 0.42))`，且始终基于**该步初始起点到终点**的距离计算，不随中途暂放重抓而衰减。

### 根因 6：前景容器口沿/水面/自身网格深度遮挡（`clearPath` / `touch.occluded`）误拒合法落点
- **代码位置**：`packages/scenes/src/pose-placement.ts:72-98`（`clearPath`）、`packages/scenes/src/touch-target.ts:32-54`（`occluded`）
- **机制分析**：
  - 遮挡检测以**手指触点 `(x, y)`** 发射射线比对目标深度。当用户捏住物件下半部将器物中心对准礼盒/竹篮/香炉/锦囊内部时，手指触点恰好位于更靠近镜头的**容器前壁/口沿**上方，射线先打中前壁（`hit.distance + 0.06 < targetDistance`），判定为“被遮挡”而拒绝落位甚至弹回起点！
  - **受影响可见仪式**：`chinese-longevity-lock`（锦盒前垫）、`neapolitan-cornicello`（礼盒前壁）、`finnish-virpominen`（篮筐前沿）、`sumiyoshi-godairiki`（御守袋口前唇）、`chinese-incense`（香炉前腹）、`polish-blessing-basket`（食篮前沿）、`omamori-cycle`（纳札箱盖前檐）、`navruz-sumalak`（碗沿）、`setsubun-mamemaki`（木升前壁）、`zeniarai-coin-washing`（半透明水面 `opacity: 0.50` 触发 `>= 0.5` 遮挡水下柄杓）、`daruma-eye-painting`（`touch.hit(eyes)` 漏传 `{ ignore: brush }` 导致毛笔自身遮挡眼睛！）。
- **修复建议**：对已进入目标二维吸附半径的落点检测，改用**被拖拽物件的锚点投影坐标**（而非偏移后的手指坐标）做遮挡校验，并将目标容器外壳加入白名单，同时在 `daruma-eye-painting` 补齐 `{ ignore: brush }`。

### 根因 7：悬挂/安放接触锚点取“器身几何中心”而非“顶部挂环”，存在 `30–68 px` 视觉错位
- **机制分析**：用户在直觉上会把挂环/绳圈拖到木钉上松手，但代码检测的是器物中心点与木钉的距离，迫使用户把器物继续往上猛推 `30–68 px`（在 `224px` 矮画布上常把器物上半截顶出画布上边界）才能吸附：
  - `turkish-nazar-bead`（错位 `67.6 px`）、`ema-votive-plaque`（错位 `58 px`）、`st-brigids-cross`（错位 `52 px`，十字顶直冲画布外）、`croatian-licitar-heart`（引导点偏下 `50 px`）、`basque-sunflower`（错位 `39 px`）、`phuang-malai` Step 1（右侧 `firstRing` 与正上 `tieGoal` 水平错位 `35.7 px`，按提示“向上拖” **100% 失败**！）、`tibetan-prayer-flags`（偏下 `35 px`）、`omamori-cycle`（错位 `31.6 px`）、`sicilian-painted-cart`（车把顶对桌面错位 `53 px`）。
- **修复建议**：所有悬挂/插放步骤统一使用 `projectedGuide` 或挂环局部坐标 `loopAnchor` 与挂钩对齐（参考 `welsh-love-spoon` 与 `slovak-wire-bird` 的正确做法）。

### 根因 8：双指旋转查看要求第二根手指也命中目标否则重置进度 + `248×76–92 px` 巨型浮标遮挡小画布
- **代码位置**：
  - `packages/scenes/src/free-placement-pointer.ts:53-54`（第二指 `pointerdown` 校验 `!options.canStart(x, y)` 即调用 `reject() -> abandon() -> reset()`）
  - `packages/scene-runtime/src/cue-placard.ts:169, 215`（`maxWidth = 248px`，含副标题 `detail` 时高 `76–92 px`）
- **机制分析**：
  - `setPlacementHint` 默认注入副标题 `"双指拖动可转动查看。"`：一方面把 3D 浮标撑大到 **`248 × 76–92 px`**（占 `339×224` 画布 **73% 宽 × 34%–41% 高**！）；另一方面用户真的按提示放上第二根手指时，由于小物件仅 `25–60 px`，第二指极易落在物件外侧，瞬间触发 `reset()` 把拖到一半的器物弹回起点！
- **修复建议**：`free-placement-pointer.ts` 在首指已抓取（`activeId !== null`）或处于双指手势时，允许第二指落在画布任意位置旋转；在小画布（`height < 280px`）下默认省略第二行 `detail` 提示并收窄 `cue-placard` 最大宽度至 `196px`。

### 根因 9：固定 `--scene-tray-space: 132px` 吞没多行控件，以及 `closeInspection` 步骤圆点数中途跳变
- **代码位置**：`packages/app/src/style.css:5061, 5104, 5115`；`packages/scenes/src/close-inspection.ts:116`
- **机制分析**：
  - `[data-stable-stage]` 将舞台总高锁死为 `canvas + 132px`。当托盘同时渲染多行选择器 + 按钮时发生溢出重叠：`milagros`（可见）四枚银牌选择行 + 按钮行达 `134px`（大字号或英文换行即裁切第二行）；`malawi-sansi`（隐藏）双排 9 键（`106px`）+ 结束按钮（`49px`）= `167px`，底部琴键与结束按钮直接重叠约 `35px`！
  - `turkish-nazar-bead` 与 `romanian-martisor` 在 `at < 2` 时由 `closeInspection` 渲染 **2 个圆点**，到 `at = 2` 突然变成 **3 个圆点**；此外 `closeInspection` 细看态退出按钮 `继续安放` 设了 `autoReturn: false`，却沿用 `12px` 无边框灰字样式，缺少主操作视觉引导。

### 根因 10：iOS WebView 下陀螺仪权限缺失、`createPathSweep` 走廊透视压缩至 `±3–5 px`、旧档重玩死按钮
- **代码位置**：
  - `packages/gestures/src/gyro.ts` + `apps/mobile-expo/app.json`（无 `NSMotionUsageDescription`，`@expo/dom-webview` `file://` 未实现 `WKUIDelegate` 运动权限代理，`shinto-torii` / `celtic-folk-spring` 陀螺仪在 iOS 正式包不可用；且 `shinto-torii` `cueBow` 漏传 `direction: [0, 1]`，`"向下轻滑一礼"` 旁画了**向上的箭头 `↑`**！）
  - `packages/scenes/src/path-sweep.ts:47`：门控半径按 3D 世界坐标计算，斜向透视后压缩至极限：`italian-ex-voto` 擦窗仅 **`±3.1 px`**，`hongsheng-red-string` 仅 **`±4.7 px`**，`diya-oil-lamp` 远端仅 **`±4.8 px`** 且终点松手窗口仅 **`±8.7 px`**（偏出即从 `100%` 清零重来！）。
  - `packages/app/src/ritual.tsx:221` + `scene-library.tsx:122`：旧版 `lantern` 完成后点 `Complete` 页的 `重新体验`，`useOpenScene` 因 `!isSceneVisibleInApp(lantern)` 静默 `return`，形成无反应的**死按钮**。

---

## 三、高优修复路线图（按阻断优先级排序）

| 优先级 | 修复项 | 涉及文件 | 收益覆盖面 |
| --- | --- | --- | --- |
| **P0-1** | 移除 `.scene-bow-tap` 强行替换为 `"辅助"` 的逻辑，恢复真实翻译文案与 `44px` 胶囊按钮样式 | `packages/scenes/src/scene-localization.ts:51-64`, `packages/app/src/style.css:3937-3960` | 立即解除 `slavic-wreath`、`korean-bojagi-wrap`、`mizuhiki`、`phuang-malai`、`ema-votive-plaque`、`daruma-eye-painting`、`milagros` 等 **9 个仪式的软死锁/盲猜出口** |
| **P0-2** | 保护 `.scene-hint` 关键文本不被 `data-cue-active` 裁切（尤其是签文、纠错提示、可收尾提示） | `packages/app/src/style.css:4244-4252`, `packages/scenes/src/omikuji/scene.ts`, `tibetan-wheel/scene.ts` | 立即恢复 `omikuji` 100% 丢失的签文、`tibetan-wheel` 反向提示及 13 个连续赏玩场景的收尾引导 |
| **P0-3** | 为 `createCloseInspection` 增加 `22px` `createTouchTarget` 容差并修正双主体锚点（避免落入空隙/细线） | `packages/scenes/src/close-inspection.ts:132-146`, `pucara-rooftop-bulls`, `furin-wind-chime` | 修复 `pucara-rooftop-bulls`（100% 射空）、`furin-wind-chime`（`0.73px` 细绳）及全部 16 个近看检视场景的首步点选 |
| **P0-4** | 为 `createPosePlacement` 设定像素半径下限 `>= 18px` 并锁定初始跨度，消除中途 `release()` 芝诺缩圈 | `packages/scenes/src/pose-placement.ts:117`, `tibetan-prayer-flags/scene.ts:57` | 修复 `tamagushi-offering` (`1.69px`)、`daruma-eye-painting` (`4.49px`)、`tibetan-water-bowls` (`4.6px`) 等 **12+ 个场景的严苛落点** |
| **P1-1** | 为裸 raycast 微型目标接入 `createTouchTarget(22px)` 并修正物理/锚点错位 | `bonfim-ribbon`, `lao-baci-wrist`, `finnish-virpominen`, `romanian-martisor`, `yusheng-lohei`, `mongolian-ovoo`, `sternsinger-house-blessing`, `aland-votive-ship`, `floating-lantern-loy-krathong`, `phuang-malai`, `udo-undama` 等 | 消除 25+ 个 `<20px` 裸点选及方向/挂环错位导致的反复失败 |
| **P1-2** | 修正 `clearPath` / `touch.occluded` 容器前壁与自遮挡，允许双指第二指在目标外落指，并为 `createPathSweep` 增加屏幕像素容差下限（`>= 18px`） | `pose-placement.ts:72-98`, `touch-target.ts:32-54`, `free-placement-pointer.ts:53-54`, `path-sweep.ts`, `daruma-eye-painting/scene.ts:436` | 解决 11 个容器落位误拒、双指查看误重置及 `italian-ex-voto` / `diya-oil-lamp` 窄走廊断触 |
| **P1-3** | 优化 iPhone 沉浸态纵向空间分配（画布增高至 `>= 300px`、收窄 `cue-placard`、放开多行托盘高度上限）及修正 `shinto-torii` 箭头方向与 `woodfish` `8px` 抖动阈值 | `packages/app/src/style.css:5057-5135`, `cue-placard.ts`, `shinto-torii/scene.ts:448`, `woodfish-input.ts:20`, `ritual.tsx:221` | 全面改善 iPhone SE / Pro 全系画布视野、消除越界重置与托盘遮挡 |

---

## 四、91 个 iPhone 正式可见仪式逐项审查详情（`V01`–`V12`）

> 说明：以下像素尺寸除特别注明外，均以 iPhone 最严苛视口 **`339 × 224 px`**（iPhone SE / mini）及主流视口 **`357 × 247 px`**（iPhone 15/16 Pro）实测投影为准。每个条目依次评估：**[操作步骤]**、**1) 指示**、**2) 点击区域**、**3) 结束评判与位置**。

### 批次 V01（#1–#7）

#### #1 `nanakusa-gayu`（七草祈安）— 评级：**Low**
- **代码**：`packages/scenes/src/nanakusa-gayu/scene.ts`, `model.ts`
- **操作步骤**：3 步（2 步 `PosePlacement` 添草与搅锅 + 1 步向下 `DirectionalDrag` 舀粥入碗，3 个步骤点）。
- **1) 指示**：3D 浮标与方向箭头清晰；细节瑕疵是 Step 3 拖拽木杓移动过程中杓内无粥（`model.ts:152` 仅在落位结算动画才显示粥面），视觉反馈略滞后。
- **2) 点击区域**：接入 `createTouchTarget(22px)`，有效触控区约 `64 × 92 px`，高于 `44pt` 标准，距画布边缘留有安全余量。
- **3) 结束评判与位置**：Step 1–2 到位后 `0.28s` 自动收尾，Step 3 切换为必须手动松手 + `2.5s` 盛粥动画后自动置 `complete = true`；无额外按钮遮挡，位置正常。

#### #2 `brat-bride-cloth`（窗布祈护）— 评级：**High**
- **代码**：`packages/scenes/src/brat-bride-cloth/scene.ts:198-235`
- **操作步骤**：2 阶段（先挂上窗布，再近景涂抹抚平褶皱，2 个步骤点）。
- **1) 指示**：Phase 2 浮标仅写 `抹平方布 →`，未说明需**多道往复涂抹累计达到 `82%` 覆盖率**，单次横滑后无进度条易误以为失灵。
- **2) 点击区域**：Phase 2 起手与松手均被严格限制在 `surfacePoint` 布面网格内（距边缘仅约 `5px` 余量），手指稍偏出布边无法起手。
- **3) 结束评判与位置**：**严重越界惩罚**——在 `scene.ts:219, 222` 中，若涂抹时手指滑出布面边缘哪怕 `6px` 后松手，即调用 `cancelStroke()` **将本道已涂抹的平整度全部回滚清零**！在 `224px` 矮画布上极易反复回滚。达到 `82%` 后自动完成。

#### #3 `korean-sotdae`（鸟竿祈安）— 评级：**High**
- **代码**：`packages/scenes/src/korean-sotdae/scene.ts`, `close-inspection.ts:144`
- **操作步骤**：`closeInspection` 拿近细看 + 1 步拖拽立竿（2 个步骤点）。
- **1) 指示**：`HINTS[2]` 文案写向下安插，实际三维轨迹却是向右上移动（虽被浮标覆盖但语义矛盾）；`248 × 76 px` 双行浮标占满小画布大半面积。
- **2) 点击区域**：**首步 `拿近看看` 走 `0px` 裸射线**，鸟竿杆身投影仅 **`4.5 px` 宽**，极难选中；安放阶段虽有容差但双指旋转第二指落空会重置。
- **3) 结束评判与位置**：安放屏幕跨度仅 `26 px`，`createPosePlacement` 将到达半径压缩至 **`10.9 px`**；若中途松手触发 `placement.release()`，重抓后半径进一步坍缩至 **`< 5 px`**。`继续安放` 按钮为 `12px` 无边框灰字。

#### #4 `japanese-kadomatsu`（门松迎岁）— 评级：**Medium**
- **代码**：`packages/scenes/src/japanese-kadomatsu/scene.ts`
- **操作步骤**：`closeInspection` 细看 + 1 步拖拽安放门松（2 个步骤点）。
- **1) 指示**：`248 × 76 px` 浮标在 `339×224` 画布上偏大；`继续安放` 按钮无胶囊边框，视觉权重弱。
- **2) 点击区域**：首步 `closeInspection` 为 `0px` 裸射线，但竹松主体有 `30 × 68 px` 尚可点中；安放阶段接入 `touchTarget(22px)`（`74 × 112 px`）。
- **3) 结束评判与位置**：使用 `createFreePlacementPointer`，若拖拽中途松手再重抓，剩余距离缩短会导致 `PosePlacement` 到达半径按比例缩小。落位后自动完成。

#### #5 `pucara-rooftop-bulls`（陶牛护家）— 评级：**High**
- **代码**：`packages/scenes/src/pucara-rooftop-bulls/scene.ts`, `close-inspection.ts:132-146`
- **操作步骤**：`closeInspection` 细看 + 1 步安放双牛屋脊瓦座（2 个步骤点）。
- **1) 指示**：浮标圆点画在双牛组合包围盒正中央，误导用户直点圆点。
- **2) 点击区域**：**致命拾取缺陷**——包围盒中心恰好位于**两只陶牛之间的镂空缝隙**且高于底座，配合 `closeInspection` 的 `0px` 裸射线，**用户点击浮标圆点时 100% 射空无响应**！必须偏点左右两侧牛身才能进入下一步。
- **3) 结束评判与位置**：安放中途松手同样存在 `release()` 重抓缩圈问题；到位后自动结束。

#### #6 `chinese-longevity-lock`（银锁寄安）— 评级：**Medium**
- **代码**：`packages/scenes/src/chinese-longevity-lock/scene.ts`, `pose-placement.ts:98`
- **操作步骤**：`closeInspection` 细看 + 1 步将长命锁放入锦盒（2 个步骤点）。
- **1) 指示**：`248 × 76 px` 浮标偏大；`继续安放` 为 `12px` 弱样式按钮。
- **2) 点击区域**：银锁本体宽大扎实（`105 × 62 px`），点选容易。
- **3) 结束评判与位置**：**前景遮挡误拒**——若用户捏住银锁前下侧 `1/4` 区域往盒内拖，当银锁中心已对准盒心时，手指坐标落在**锦盒前垫/前壁**上，`pose-placement.ts:98` 的 `clearPath(x, y)` 判定前景遮挡而拒绝落位！必须改抓锁身上半部才能放进。

#### #7 `uchide-wishing-mallet`（振槌寄愿）— 评级：**Medium**
- **代码**：`packages/scenes/src/uchide-wishing-mallet/scene.ts:55-95`
- **操作步骤**：提起宝槌 -> 摇槌祈愿（可重复）-> 放回垫上（3 个步骤点）。
- **1) 指示**：`at = 1, 2` 同时激活 **2 个非 compact 浮标** 挤占画布；底部重玩按钮 `.scene-toy-repeat`（`再摇一会儿`）被本地化逻辑强行替换成语义不明的 **`"辅助"`**。
- **2) 点击区域**：提起/放回位移仅 `34.8 px`，`PosePlacement` 半径缩至 `14.6 px`；若手指下移越过 `224px` 底边，`scene.ts:76` 将 `invalid` 置为 `true` 导致本轮拖拽作废。
- **3) 结束评判与位置**：在 `at = 1`（刚拿起未摇动）时即可直接向下拖回垫上跳到 `at = 3` 结束（跳过核心摇槌步骤）；底部 `放回小槌` 按钮可正常收尾。

---

### 批次 V02（#8–#15）

#### #8 `ukrainian-didukh`（迪杜赫麦束）— 评级：**Low**
- **代码**：`packages/scenes/src/ukrainian-didukh/scene.ts`
- **操作步骤**：3 步 `DirectionalDrag`（束麦、系带、立于桌角，3 个步骤点）。
- **1) 指示**：Step 3 目标桌角在画面右上方，但 `DirectionalDrag` 配置为向下滑 `↓ [0, 1]`，视觉目标方位与手势方向略违和。
- **2) 点击区域**：接入 `createTouchTarget(22px)`，麦束触控区达 `97 × 160 px`，非常充裕。
- **3) 结束评判与位置**：每步结算动画长达 `2.5s`（总计 `7.5s` 不可跳过的过渡动画），节奏偏慢但收尾可靠。

#### #9 `sri-lankan-bodhi-puja`（菩提供水）— 评级：**OK**
- **代码**：`packages/scenes/src/sri-lankan-bodhi-puja/scene.ts`
- **操作步骤**：3 步 `DirectionalDrag`（捧钵、行至树前、倾水敬献，3 个步骤点）。
- **1) 指示**：`↑ / → / ↓` 三步方向浮标与器物运动完全一致。
- **2) 点击区域**：接入 `createTouchTarget(22px)`，触控区 `80 × 77 px`，四周边距充裕。
- **3) 结束评判与位置**：滑动达标后自动推进并在第 3 步平顺收尾，iPhone 适配优秀。

#### #10 `mezuzah-doorpost`（门柱祈安）— 评级：**Low**
- **代码**：`packages/scenes/src/mezuzah-doorpost/scene.ts`
- **操作步骤**：3 步 `DirectionalDrag`（卷入经卷、贴近门框、固定盒体，3 个步骤点）。
- **1) 指示**：Step 3 实际向右贴合门柱（`+9.5 px`）且拖拽预览位移不足 `2 px`，却要求向下拖拽 `↓`，反馈感偏弱。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（Step 3 实得 `43 × 74 px`），满足触控下限。
- **3) 结束评判与位置**：3 步达标后自动完成，无按钮异常。

#### #11 `alasita-miniature-house`（微屋寄愿）— 评级：**Medium**
- **代码**：`packages/scenes/src/alasita-miniature-house/scene.ts`
- **操作步骤**：`closeInspection` 细看 + 1 步自由安放微缩房屋（2 个步骤点）。
- **1) 指示**：`248 × 76 px` 双行浮标遮住仅 `48 px` 的拖拽路径；`继续安放` 按钮为 `12px` 弱文本。
- **2) 点击区域**：`0px` 裸射线，但微屋实体约 `61 × 62 px` 单指易点中；**问题在于按浮标提示“双指转动查看”时，第二根手指若未命中 `61px` 小屋（`free-placement-pointer.ts:54`），会直接触发 `reset()` 重置位置**。
- **3) 结束评判与位置**：落入台面容差圈后自动完成。

#### #12 `yusheng-lohei`（鱼生捞起）— 评级：**High**
- **代码**：`packages/scenes/src/yusheng-lohei/scene.ts:42-54`
- **操作步骤**：3 步向上 `DirectionalDrag` 挑起鱼生（3 个步骤点）。
- **1) 指示**：场上同时有另外 2 双纯装饰伴手筷子，易混淆主操作目标。
- **2) 点击区域**：**严重过小**——手写 `0px` 裸射线（未用 `touchTarget`），**浮标圆点落在仅 `3.0 px` 宽、中间还有 `2.7 px` 空隙的细筷尖上**，后方手掌/袖口也仅 `11–16 px`，拇指点击极易落空！
- **3) 结束评判与位置**：一旦成功起手，向上滑动 `>= 40px` 判定正常，3 步后自动完成。

#### #13 `kitano-nadeushi`（抚牛寄愿）— 评级：**High**
- **代码**：`packages/scenes/src/kitano-nadeushi/scene.ts:38-62`
- **操作步骤**：3 步抚摸卧牛与轻拍寄愿（3 个步骤点）。
- **1) 指示**：视觉上玩家的手（`visitor-hand`）正贴在牛额上引导抚摸。
- **2) 点击区域**：**目标绑定反直觉且过小**——`0px` 裸射线；Steps 0/2 的 `visitor-hand` 仅 **`18 × 19 px`**；而 **Step 1 将 `roots[1]` 设为 `ox-head`，反而把正贴在牛头中央的 `visitor-hand` 以及 `ox-muzzle`/`eye-1` 排除在可点击列表之外**，用户顺手按住画面上的手去抚摸牛头会 100% 失败！
- **3) 结束评判与位置**：完成第 3 步后自动结束。

#### #14 `lao-baci-wrist`（白线祝归）— 评级：**High**
- **代码**：`packages/scenes/src/lao-baci-wrist/scene.ts:56-65`
- **操作步骤**：3 步绕腕系结白棉线（3 个步骤点）。
- **1) 指示**：浮标圆点位于空心棉线圈中心。
- **2) 点击区域**：**极小空心环**——白棉线本身仅 **`1.5 px` 粗**，代码仅手写了 `±3 px` 十字采样（合算环带仅约 **`7.5 px` 宽**，圆心镂空区完全射空），远低于 `44pt` 标准，iPhone 上极难抓中。
- **3) 结束评判与位置**：3 步完成后自动收尾。

#### #15 `finnish-virpominen`（柳枝祝春）— 评级：**High**
- **代码**：`packages/scenes/src/finnish-virpominen/scene.ts`
- **操作步骤**：轻挥彩饰柳枝 -> 递出祝福 -> 接过彩蛋放入篮中（3 个步骤点）。
- **1) 指示**：流程语义清晰，但未提示需避开手部与篮沿。
- **2) 点击区域**：**`0px` 裸射线微型目标**——柳枝主干仅 **`1.6–2.3 px` 宽**（握枝的双手未纳入 `roots`），Step 2 锡纸彩蛋仅 **`8.9 × 15.5 px`**！
- **3) 结束评判与位置**：Step 2 彩蛋目标点下方仅 `6.8 px` 即为竹篮前唇，手指稍偏下就会触发 `clearPath` 前景遮挡拒绝落篮。

---

### 批次 V03（#16–#22）

#### #16 `scottish-first-footing`（煤火迎年）— 评级：**High**
- **代码**：`packages/scenes/src/scottish-first-footing/scene.ts`, `carry.ts:72`
- **操作步骤**：`closeInspection` 细看煤块 + 1 步绕过门框送入壁炉（2 个步骤点）。
- **1) 指示**：**引导箭头穿墙误导**——直线引导箭头直接穿过门柱/壁炉实心隔墙，用户沿箭头直拖必撞墙。
- **2) 点击区域**：`0px` 裸射线（煤块 `34 × 28 px`，双指旋转第二指落空即重置）；更严重的是壁炉口有效无碰撞屏幕走廊高度仅约 **`1.8–2.2 px`**，撞墙时 `carry.ts:72` 调用 `placement.rebase` 导致手指与煤块发生渐进脱节！
- **3) 结束评判与位置**：极难一次顺畅送入炉膛；送入后自动完成。

#### #17 `hiiragi-iwashi`（柊鰯守门）— 评级：**Low**
- **代码**：`packages/scenes/src/hiiragi-iwashi/scene.ts:106`
- **操作步骤**：3 步 `PosePlacement` 组装柊叶与沙丁鱼头并插上门框（3 个步骤点）。
- **1) 指示**：3 步浮标与落点清晰。
- **2) 点击区域**：接入 `createTouchTarget(22px)`，触控区 `77–87 px`，手感稳健。
- **3) 结束评判与位置**：手动精准拖到位松手后仍固定播放 `2.5s` 慢速插放动画（`scene.ts:106`），无卡死风险。

#### #18 `tamagushi-offering`（玉串奉愿）— 评级：**High**
- **代码**：`packages/scenes/src/tamagushi-offering/scene.ts`
- **操作步骤**：捧起玉串 -> 顺时针转柄朝向神前 -> 奉上案台（3 个步骤点）。
- **1) 指示**：Step 2 要求旋转玉串，但拖拽过程预览旋转角为 `0°`（松手后才突变旋转），缺乏实时旋转反馈。
- **2) 点击区域**：`0px` 裸射线，纸垂与枝叶仅 `14 × 18 px`、枝干仅 `4.5 px`，且部分被双手网格遮挡。
- **3) 结束评判与位置**：**全库最极端半径坍缩**——Step 3 奉上案台的位移方向与相机视线夹角仅 `3.7°`，在 `339×224` 画布上二维投影移动仅 **`4.03 px`**，`createPosePlacement` 算出的合法松手半径仅 **`1.69 px`（直径 `3.4 px`）**！手指多移 `2px` 即判定未到位而弹回。

#### #19 `tibetan-water-bowls`（清水七供）— 评级：**High**
- **代码**：`packages/scenes/src/tibetan-water-bowls/scene.ts`
- **操作步骤**：提壶 -> 依次注满 7 只铜碗 -> 收壶（共 **9 个步骤**，9 个步骤点）。
- **1) 指示**：Steps 2–8 起点与目标浮标圆环高度重叠，难以分辨当前倾倒微位移终点。
- **2) 点击区域**：铜壶采用 `0px` 裸射线（`31 × 35 px`，低于 `44pt`）。
- **3) 结束评判与位置**：**连续 7 步超小落点半径**——每步开始时壶已悬在对应铜碗正上方，倾倒动作屏幕位移仅约 `11 px`，导致 `PosePlacement` 到达半径缩至 **`4.6 px`**，连续 7 次要求 `±4.6 px` 精准松手极易挫败！底部 9 个步骤点总宽约 `172 px`，在 `311px` 托盘内未溢出。

#### #20 `kagami-biraki-sake`（开樽祝愿）— 评级：**Medium**
- **代码**：`packages/scenes/src/kagami-biraki-sake/scene.ts`
- **操作步骤**：举起木槌 -> 对准酒樽木盖 -> 敲开镜盖（3 个步骤点）。
- **1) 指示**：浮标提示明确。
- **2) 点击区域**：`0px` 裸射线仅绑定木槌（槌头 `38 × 26 px`、槌柄 `5.4 px`），点击下方硕大酒樽无响应。
- **3) 结束评判与位置**：Step 1 举槌受透视缩短影响屏幕位移仅 `23 px`，到达半径缩至 **`9.7 px`**；后续敲击完成正常。

#### #21 `tibetan-prayer-flags`（经幡迎风）— 评级：**Medium**
- **代码**：`packages/scenes/src/tibetan-prayer-flags/scene.ts:57, 63`
- **操作步骤**：合并为 2 步（展开经幡 -> 系挂横绳，2 个步骤点）。
- **1) 指示**：Step 2 目标浮标写 `'绳环挂点'`，但圆环实际锚在木桩下方 `35 px` 的经幡中心处。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`77 × 83 px`），起手容易。
- **3) 结束评判与位置**：**芝诺缩圈缺陷**——`scene.ts:57, 63` 在每次松手重抓时用当前剩余距离重算 `radius = dist * 0.42`，若用户在离目标 `8px` 处松手微调，下次半径缩至 `3.3px` 反而放不上去。

#### #22 `rosh-hashanah-apple-honey`（蘸蜜迎岁）— 评级：**Medium**
- **代码**：`packages/scenes/src/rosh-hashanah-apple-honey/scene.ts`
- **操作步骤**：拿起苹果片 -> 浸入蜂蜜碟 -> 放回盘中（3 个步骤点）。
- **1) 指示**：三步引导清晰。
- **2) 点击区域**：`0px` 裸射线，月牙形苹果片 `66 × 28 px`（纵向略窄于 `44pt`）。
- **3) 结束评判与位置**：Step 2 蘸蜜下移仅 `22.7 px`，落点半径缩至 **`9.5 px`**——用户若把苹果往蜜碟深处多按 `10 px` 再松手，反而超出 `9.5px` 圆被弹回起点！

---

### 批次 V04（#23–#30）

#### #23 `thai-songkran-elders`（浇水敬老）— 评级：**Low**
- **代码**：`packages/scenes/src/thai-songkran-elders/scene.ts`
- **操作步骤**：合并 2 步（捧起银碗花水 -> 轻浇长辈双手，2 个步骤点）。
- **1) 指示**：清晰，唯 `248 × 76–92 px` 大浮标遮住长辈上半身。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`74 × 73 px`），边距安全。
- **3) 结束评判与位置**：落位后自动完成，体验顺畅。

#### #24 `kameido-usokae`（木鷽迎福）— 评级：**Low**
- **代码**：`packages/scenes/src/kameido-usokae/scene.ts`
- **操作步骤**：合并 2 步（递出旧木鷽 -> 迎回新木鷽安放，2 个步骤点）。
- **1) 指示**：清晰，Step 2 浮标 `248 × 76 px` 略大。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`69 × 100 px`），触控充裕。
- **3) 结束评判与位置**：自动完成正常。

#### #25 `persian-esfand`（熏籽祈安）— 评级：**High**
- **代码**：`packages/scenes/src/persian-esfand/scene.ts:94`
- **操作步骤**：撒籽入炭盘 -> 挥布引烟（2 个步骤点）。
- **1) 指示**：Step 2 烟雾在左上方升起，浮标却要求**向下拖 `↓`** 挥布，视觉方向相反。
- **2) 点击区域**：`0px` 裸射线（布片 `51 × 36 px`）；**严重贴底越界**——Step 2 布片中心位于 `y = 183.7 px`（底边已达 `204 px`，距 `224px` 画布底仅剩 **`20 px`**！），按要求向下拖 `40–60 px` 必然冲出画布滑入底部托盘！
- **3) 结束评判与位置**：`scene.ts:94` 手动完成挥动时误传了 `advance(true)`（快进标志），把原本舒缓的挥烟收尾动画压缩成 **`0.32s` 瞬闪结束**。

#### #26 `mochigase-nagashibina`（纸雏祈安）— 评级：**Low**
- **代码**：`packages/scenes/src/mochigase-nagashibina/scene.ts`
- **操作步骤**：`closeInspection` 细看草碟纸偶 + 1 步放入溪流（2 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：虽为 `0px` 裸射线，但圆形草编碟为实心圆盘（`67 × 68 px`），点击稳健。
- **3) 结束评判与位置**：入水后 `0.42s` 即快速完成（漂流余韵偏短），无阻断问题。

#### #27 `greek-vasilopita`（新岁分糕）— 评级：**High**
- **代码**：`packages/scenes/src/greek-vasilopita/scene.ts`
- **操作步骤**：合并 2 步（用银铲托出蛋糕块 -> 近景取出幸运币，2 个步骤点）。
- **1) 指示**：`.scene-hint` 中 `"握住糕铲柄"` 被活跃浮标裁切隐藏，用户看到浮标指在切好的蛋糕块附近便直接去点蛋糕块。
- **2) 点击区域**：**兄弟节点自遮挡**——Step 1 中蛋糕切片 `model.slice`（`32 × 29 px`）是独立兄弟节点，100% 挡住了下方的铲面！`0px` 裸射线只认铲子，导致点蛋糕块完全无效，全画面仅剩右侧裸露的 **`25 × 11 px`（约 `140 px²`）细铲柄**可点！Step 2 硬币目标 `y = 181.9 px` 也紧贴画布底边。
- **3) 结束评判与位置**：2 步完成后自动收尾。

#### #28 `tibetan-khata-greeting`（白绢迎客）— 评级：**High**
- **代码**：`packages/scenes/src/tibetan-khata-greeting/scene.ts`
- **操作步骤**：合并 2 步（双手捧起哈达 -> 向前敬献，2 个步骤点）。
- **1) 指示**：浮标清晰但两步屏幕跨度极短。
- **2) 点击区域**：`0px` 裸射线，哈达投影 `24 × 40 px` 且下摆流苏有镂空缝隙。
- **3) 结束评判与位置**：**双步极小落点 + 芝诺缩圈**——两步屏幕位移均仅 **`18.4 px`**，初始 `PosePlacement` 半径仅 **`7.7 px`**；且 `at = 2` 时 `onRelease` 调用 `placement.release()`，一旦差几像素松手，重抓后有效半径暴跌至 **`< 2.5 px`**，极难完成！

#### #29 `shichigosan-chitose-ame`（千岁赠糖）— 评级：**Medium**
- **代码**：`packages/scenes/src/shichigosan-chitose-ame/scene.ts:104`
- **操作步骤**：`closeInspection` 细看千岁饴糖袋 + 1 步递交（2 个步骤点）。
- **1) 指示**：浮标文案写 `"放低"`，但实际轨迹是向左上 `-10°` 抬移；`248 × 92 px` 三行浮标占去画布 `41%` 高度。
- **2) 点击区域**：`0px` 裸射线（糖袋主体 `39 × 76 px` 尚可，顶部提绳镂空不可点）。
- **3) 结束评判与位置**：**上边缘静默失效 bug**——`scene.ts:104` 的 `action()` 在松手时校验顶部提手投影 `gripY >= 0`；若用户捏住糖袋中下部往上递，提手刚好越出 `224px` 画布顶边（`gripY < 0`），松手会静默判定失败！

#### #30 `mongolian-ovoo`（敖包祈护）— 评级：**High**
- **代码**：`packages/scenes/src/mongolian-ovoo/scene.ts`
- **操作步骤**：3 步 `DirectionalDrag` 拾石顺时针绕敖包添石（3 个步骤点）。
- **1) 指示**：浮标写 `"绕行添石 ←"`，极易诱导用户在屏幕上画弧圈绕行，而 `completesDirectionalDrag` 只认单向直线位移，画圈会导致净位移抵消失败。
- **2) 点击区域**：**全库最小裸目标之一**——相机拉远至 `9.44m` 以容纳整座敖包，地上 3 颗待拾石子投影仅 **`5.4 × 5.1 px`（面积约 `22 px²`）**，且使用 `0px` 裸射线，手指几乎无法一次点中！
- **3) 结束评判与位置**：每步绕行相机动画长达 `6.0s`（3 步共 `18s` 等待），结束后自动完成。

---

### 批次 V05（#31–#37）

#### #31 `fgs-buddha-bathing`（浴佛发愿）— 评级：**Low**
- **代码**：`packages/scenes/src/fgs-buddha-bathing/scene.ts`
- **操作步骤**：3 步 `PosePlacement` 舀起香汤沐浴太子像双肩（3 个步骤点）。
- **1) 指示**：清晰，双行浮标略宽。
- **2) 点击区域**：接入 `createTouchTarget(22px)`；水下杓斗虽被 `opacity: 0.62` 水面遮挡，但露出水面的杓柄提供 `58 × 55 px` 可靠触控区。
- **3) 结束评判与位置**：3 步完成后自动收尾。

#### #32 `balinese-canang-sari`（叶盘献谢）— 评级：**Low**
- **代码**：`packages/scenes/src/balinese-canang-sari/scene.ts`
- **操作步骤**：合并 2 步（添放白花入椰叶盘 -> 双手敬献叶盘，2 个步骤点）。
- **1) 指示**：清晰明确。
- **2) 点击区域**：白花本体虽仅 `14 × 10 px`，但正确接入了 `createTouchTarget(22px)` 将触控区扩展至 `58 × 54 px`（叶盘 `112 × 84 px`），是小物件容差适配的正面范例。
- **3) 结束评判与位置**：2 步后自动完成。

#### #33 `bulgarian-survakane`（彩枝贺年）— 评级：**High**
- **代码**：`packages/scenes/src/bulgarian-survakane/scene.ts`
- **操作步骤**：合并 2 步（拿起茱萸花枝 -> 轻拍长辈肩背祝福，2 个步骤点）。
- **1) 指示**：**动作动词误导**——Phase 2 浮标写 `[↑] 轻拍送福`，“轻拍”强烈暗示点击（Tap），实际却要求向上拖拽 `>= 40 px`，点按完全无反应！
- **2) 点击区域**：**极细镂空裸射线**——未用 `touchTarget`，握柄仅 **`5.0 × 12.5 px`**，缠枝圆圈线条仅 **`2.0–2.6 px` 粗**（圆心全空，双指查看必触发重置）。
- **3) 结束评判与位置**：向上滑动达标后自动完成。

#### #34 `lanna-sand-pagoda`（沙塔献幡）— 评级：**Medium**
- **代码**：`packages/scenes/src/lanna-sand-pagoda/scene.ts`
- **操作步骤**：`closeInspection` 细看彩幡 + 1 步插上沙塔顶（2 个步骤点）。
- **1) 指示**：目标浮标悬浮在半空旗面中心而非沙塔插孔处，视觉落点不够直观。
- **2) 点击区域**：`closeInspection` 走 `0px` 裸射线（纸幡宽 `18.9 px`）；安放时若捏住下方竹竿（`y = 175..200 px`）往下插孔拖，手指极易越过 `224px` 底边触发 `!insideCanvas -> reset()`。
- **3) 结束评判与位置**：落位后自动完成。

#### #35 `chinese-fu-paper`（贴福迎春）— 评级：**Low**
- **代码**：`packages/scenes/src/chinese-fu-paper/scene.ts`
- **操作步骤**：`closeInspection` 细看福字斗方 + 1 步贴上门心（2 个步骤点）。
- **1) 指示**：清晰居中，唯 `继续安放` 按钮沿用 `12px` 无边框弱样式。
- **2) 点击区域**：菱形红纸本体 `75 × 75 px`，叠加 `touchTarget(22px)` 达 `118 × 118 px`，非常舒适。
- **3) 结束评判与位置**：贴合门心后自动完成。

#### #36 `turkish-nazar-bead`（蓝珠祈安）— 评级：**Medium**
- **代码**：`packages/scenes/src/turkish-nazar-bead/scene.ts:124`
- **操作步骤**：`closeInspection` 细看蓝眼琉璃珠 -> 挂上木钉 -> 轻拨摇晃（步骤圆点中途从 2 变 3）。
- **1) 指示**：**步骤点数跳变 + 锚点偏下**——前两阶段渲染 **2 个步骤点**，挂稳进入 `at = 2` 时（`scene.ts:124`）突然跳变为 **3 个步骤点**！此外 `"落环悬稳"` 目标圆点画在木钉下方 **`67.6 px`** 的琉璃珠圆心处。
- **2) 点击区域**：`0px` 裸射线，珠体 `52 × 51 px` 易点，但顶部 `1.3 px` 挂环中空不可点，双指旋转第二指落空会重置。
- **3) 结束评判与位置**：底部 `132px` 托盘内 `[3 圆点 | 结束欣赏 | 轻拨挂件]` 排版正常，`结束欣赏` 含 `finish` 类名可正常显示并收尾。

#### #37 `japanese-hamaya`（饰矢祈安）— 评级：**Medium**
- **代码**：`packages/scenes/src/japanese-hamaya/scene.ts`
- **操作步骤**：`closeInspection` 细看破魔矢 + 1 步安放矢架（2 个步骤点）。
- **1) 指示**：清晰，目标点偏右（`x = 278.6 / 339 px`）。
- **2) 点击区域**：**首步 `拿近看看` 浮标圆点正好压在仅 `5.4 px` 粗的裸箭杆上（`0px` 裸射线）**，直点圆点极易点空（点两侧矢羽或绘马牌更容易命中）。
- **3) 结束评判与位置**：安放就位后自动完成。

---

### 批次 V06（#38–#45）

#### #38 `vietnamese-five-fruit-tray`（五果迎春）— 评级：**Medium**
- **代码**：`packages/scenes/src/vietnamese-five-fruit-tray/scene.ts`
- **操作步骤**：3 步 `PosePlacement` 依次摆放柑橘、苹果与香梨入五果盘（3 个步骤点）。
- **1) 指示**：三步浮标明确。
- **2) 点击区域**：未用 `touchTarget`（`0px` 裸射线），柑橘 `34 × 32 px`、苹果 `39 × 36 px` 均略小于 `44×44 pt`。
- **3) 结束评判与位置**：Step 3 若捏住香梨底部往果盘放，手指触点会先打中果盘底托触发 `clearPath` 遮挡拒绝。

#### #39 `chinese-ruyi-scepter`（如意寄愿）— 评级：**High**
- **代码**：`packages/scenes/src/chinese-ruyi-scepter/scene.ts`
- **操作步骤**：`closeInspection` 细看如意 + 1 步安放雕花座（2 个步骤点）。
- **1) 指示**：页面下方 `.scene-intention` 引导安放，首步实际却是点击细看；`继续安放` 设 `autoReturn: false` 且无边框；安放期 `248 × 72 px` 浮标偏大。
- **2) 点击区域**：首步 `closeInspection` `0px` 裸射线，如意曲柄中段仅 **`15 × 11.5 px`**；安放期虽有 `22px` 容差，但双指旋转第二指偏出柄身 `>22px` 即触发重置。
- **3) 结束评判与位置**：落入底座后自动完成。

#### #40 `japanese-kumade`（熊手纳福）— 评级：**High**
- **代码**：`packages/scenes/src/japanese-kumade/scene.ts`
- **操作步骤**：3 步 `PosePlacement` 将三枚吉兆小牌插上竹耙熊手（3 个步骤点）。
- **1) 指示**：浮标清晰。
- **2) 点击区域**：**远景小目标裸点选**——相机距舞台 `5.47m` 且未用 `touchTarget`，三枚小牌投影仅 **`19.1 × 22.5 px`（约 `330 px²`）**，彼此间距仅 `22 px`，拇指极易漏点或误点相邻牌。
- **3) 结束评判与位置**：三枚插完后自动完成。

#### #41 `neapolitan-cornicello`（红角赠福）— 评级：**High**
- **代码**：`packages/scenes/src/neapolitan-cornicello/scene.ts`
- **操作步骤**：放入红辣椒护符 -> 放入祝愿小卡 -> 合上礼盒盖（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`0px` 裸射线——弯月形红角宽仅 **`6–14 px`**（包围盒 75% 为空白），Step 1 小卡片也仅 `26.5 × 30.9 px`。
- **3) 结束评判与位置**：**礼盒前壁遮挡卡死**——Step 1 小卡目标点 `y = 115.0 px`，而礼盒前壁口沿就在 `y = 118.7 px`；用户只要捏在小卡中心偏下 `4 px` 处拖过去，`clearPath` 就会撞上礼盒前壁拒绝落入！Step 2 盒盖目标 `y = 179.5 px` 也逼近 `224px` 下边缘。

#### #42 `spanish-twelve-grapes`（葡萄迎岁）— 评级：**Low**
- **代码**：`packages/scenes/src/spanish-twelve-grapes/scene.ts`
- **操作步骤**：3 步 `PosePlacement` 拾取葡萄串放入高脚杯（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：接入 `createTouchTarget(22px)`，触控区达 `90 × 77 px` 以上，手感极佳。
- **3) 结束评判与位置**：手动到位松手后固定播放 `0.85s` 落杯动画，3 步正常结束。

#### #43 `horseshoe-doorway-luck`（蹄铁护家）— 评级：**High**
- **代码**：`packages/scenes/src/horseshoe-doorway-luck/scene.ts`
- **操作步骤**：3 步 `PosePlacement` 取起U形马蹄铁并钉上门楣（3 个步骤点）。
- **1) 指示**：浮标圆点贴近蹄铁底部弯弧，正上方即是U形大空洞。
- **2) 点击区域**：**U 形镂空 `0px` 裸射线**——蹄铁两臂宽仅 **`9.7–11 px`**（还带钉孔），中央是 `25 × 32 px` 的大片空白，拇指按向蹄铁中心极易射穿空洞失灵！
- **3) 结束评判与位置**：钉稳后自动完成。

#### #44 `setsubun-mamemaki`（节分撒豆）— 评级：**Medium**
- **代码**：`packages/scenes/src/setsubun-mamemaki/scene.ts`, `model.ts:357`
- **操作步骤**：1 步端起木升盒 + 2 步向外/向内撒豆（3 个步骤点）。
- **1) 指示**：Step 2 要求**向下滑 `↓`**，但拖拽前 `20%` 行程豆粒静止（`model.ts:357`），随后豆粒反而向上抛起，手势与视觉初段脱节。
- **2) 点击区域**：`8.37m` 远景下豆堆仅 `15 × 19 px`；虽挂了 `touchTarget(22px)`，但木升盒前壁遮挡了下半圈容差光环（下侧有效余量仅 `12 px`）。
- **3) 结束评判与位置**：撒完两把豆后自动收尾。

#### #45 `sternsinger-house-blessing`（门楣祝家）— 评级：**High**
- **代码**：`packages/scenes/src/sternsinger-house-blessing/scene.ts`
- **操作步骤**：拿起白粉笔 -> 书写前半段门楣祝铭 -> 写完后半段（3 个步骤点）。
- **1) 指示**：浮标清晰。
- **2) 点击区域**：**极端微型裸目标**——相机远在 `6.02m` 且使用 `0px` 裸射线，粉笔在 Step 0 投影仅 **`18.5 × 7.7 px`（笔杆粗仅 `4.7 px`）**，在 Steps 1–2 更是缩成 **`11 × 11 px`（约 `60–85 px²`）**，不到 Apple `44pt` 面积标准的 **1/20**！
- **3) 结束评判与位置**：完成书写后自动收尾。

---

### 批次 V07（#46–#53）

#### #46 `lam-tsuen-wishing-tree`（林村抛愿）— 评级：**Medium**
- **代码**：`packages/scenes/src/lam-tsuen-wishing-tree/scene.ts`
- **操作步骤**：折好宝牒 -> 系好重橙 -> 向上抛挂许愿树枝（3 个步骤点）。
- **1) 指示**：Step 1 浮标写 `"系好纸橙 →"`，纸牒在左、橙子在右，手势却要求把右侧橙子继续**向右拖离纸牒**，方向与物理直觉相反。
- **2) 点击区域**：`0px` 裸射线，宝牒 `38 × 22 px`、橘子仅 **`21.4 × 21.4 px`**，均小于 `44pt`；Step 2 向上抛掷无 `insideCanvas` 拦截，滑出上边缘仍可正常完成。
- **3) 结束评判与位置**：抛上树枝后自动结束。

#### #47 `kagami-mochi-offering`（镜饼迎岁）— 评级：**Medium**
- **代码**：`packages/scenes/src/kagami-mochi-offering/scene.ts`
- **操作步骤**：安放大圆饼 -> 叠放小圆饼 -> 顶上放橙（代代柑）（3 个步骤点）。
- **1) 指示**：三步叠放清晰。
- **2) 点击区域**：`0px` 裸射线——前两步年糕块较大（`80 × 46 px`、`60 × 35 px`），但 **Step 2 位于后方 `z = -0.85` 的代代柑投影仅 `20 × 19 px`**，拇指点击偏小。
- **3) 结束评判与位置**：叠好后自动完成。

#### #48 `romanian-martisor`（红白寄春）— 评级：**High**
- **代码**：`packages/scenes/src/romanian-martisor/scene.ts`
- **操作步骤**：`closeInspection` 细看红白双色绳饰 -> 挂上枝头 -> 拨动流苏（步骤点从 2 跳变为 3）。
- **1) 指示**：地面起始浮标误标为 `"轻放流苏"`；进入 `at = 2` 时**步骤圆点从 2 个突变为 3 个**。
- **2) 点击区域**：**超细空心环裸射线**——红白绳圈线宽仅 **`2.7 px`**（中间 `26 px` 大圆孔完全射空），下方双流苏宽仅 **`5 px`**，整个包围盒 `>90%` 为空白！按提示双指旋转时第二指几乎 100% 射空触发 `reset()`。
- **3) 结束评判与位置**：挂上后可通过底部 `结束欣赏` 按钮正常收尾。

#### #49 `sumiyoshi-godairiki`（三石寄愿）— 评级：**Low**
- **代码**：`packages/scenes/src/sumiyoshi-godairiki/scene.ts`
- **操作步骤**：3 步 `PosePlacement` 拾取「五、大、力」三颗小石装入守袋（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`82 × 74 px`），起手顺畅。
- **3) 结束评判与位置**：Step 2 锦囊前唇遮挡了目标圆底端约 `16 px` 高度（`clearPath`），捏石偏下时需略往上提一点松手。

#### #50 `polish-oplatek-sharing`（薄饼相祝）— 评级：**Medium**
- **代码**：`packages/scenes/src/polish-oplatek-sharing/scene.ts`
- **操作步骤**：捧起圣饼 -> 掰下一角 -> 递给对方手心（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`0px` 裸射线——前两步整片薄饼达 `100 × 95 px`，但 **Step 2 将 `roots[2]` 仅绑定到掰下的三角碎块 `piece`（`36 × 22 px`，内切圆仅 `13 px`），排除了托着它的手掌**，点击偏小。
- **3) 结束评判与位置**：递交后自动完成。

#### #51 `greek-new-year-pomegranate`（破榴迎新）— 评级：**Medium**
- **代码**：`packages/scenes/src/greek-new-year-pomegranate/scene.ts:81`
- **操作步骤**：合并 2 步（门前举起石榴 -> 向下掷地破榴见籽，2 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`7.95m` 远景 + `0px` 裸射线，石榴仅 **`28 × 26 px`**（双指查看易脱靶重置）；向下滑动越过 `224px` 底边可正常结算。
- **3) 结束评判与位置**：**快进闪跳 bug**——`scene.ts:81` 手动向下滑满时调用了 `advance(true)`，导致精心制作的 `2.0s` 摔碎爆籽动画被压缩成 **`0.32s` 一闪而过**即宣告完成！

#### #52 `hindu-coconut-offering`（椰果献愿）— 评级：**Low**
- **代码**：`packages/scenes/src/hindu-coconut-offering/scene.ts`
- **操作步骤**：3 步 `DirectionalDrag` 捧椰、破壳、敬献（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`99 × 104 px`），下边缘滑动安全。
- **3) 结束评判与位置**：每步动画 `2.5s`（共 `7.5s`），稳健完成。

#### #53 `bonfim-ribbon`（栏前结愿）— 评级：**High**
- **代码**：`packages/scenes/src/bonfim-ribbon/scene.ts`, `model.ts:302, 445`
- **操作步骤**：3 步 `DirectionalDrag` 在教堂铁栏上连打三道祈愿结（3 个步骤点）。
- **1) 指示**：**浮标与真实丝带脱节悬空**——浮标锚在静态坐标 `anchors`，但丝带开启了 Rapier 物理重力（`sagGravity = 6.8`，`model.ts:302, 445`），真实绳结下垂到静态浮标圆点正下方 **`10–12 px`** 处！
- **2) 点击区域**：**点击浮标必空**——采用 `0px` 裸射线 + `isKnotFace` 过滤，丝带本身仅 **`2.0 px` 宽**，用户对准浮标圆点按下去时摸到的是丝带上方的空气，**100% 无法触发拖拽**！
- **3) 结束评判与位置**：一旦侥幸摸中下垂丝带完成三结，自动结束正常。

---

### 批次 V08（#54–#60）

#### #54 `chinowa-kuguri`（茅环祈安）— 评级：**High**
- **代码**：`packages/scenes/src/chinowa-kuguri/scene.ts`
- **操作步骤**：3 步 `DirectionalDrag` 按“左绕—右绕—直进”穿过神社大茅轮（3 个步骤点）。
- **1) 指示**：浮标锚在茅轮顶部写 `"穿环左绕"`，极易诱导用户去点茅轮中心的“环洞”或在屏幕上画 `8` 字弧线（两者均无效）。
- **2) 点击区域**：**巨型空心环 `0px` 裸射线**——茅轮圆环管径仅 **`16.0 px`**，而中央是直径 **`131 px` 的巨大空洞**！用户直点茅轮中央准备“穿环”时 100% 射穿背景失灵。
- **3) 结束评判与位置**：每步穿环走位动画长达 `5.0s`（共 `15s`），走完自动结束。

#### #55 `zeniarai-coin-washing`（泉水净币）— 评级：**Medium**
- **代码**：`packages/scenes/src/zeniarai-coin-washing/scene.ts:51`
- **操作步骤**：舀起泉水 -> 移至竹篓硬币上方 -> 倾水洗币（3 个步骤点）。
- **1) 指示**：Step 2 目标浮标 `"硬币上方"` 偏在硬币右侧 `31 px` 处。
- **2) 点击区域**：**半透明水面误判遮挡**——`scene.ts:51` 水面材质 `opacity: 0.50` 刚好踩中 `touch-target.ts` 的 `>= 0.5` 不透明遮挡阈值，导致浸在水面下的杓斗被判定为遮挡，只有点水面以上的木柄才有效！
- **3) 结束评判与位置**：Step 2 屏幕位移仅 `17.5 px`，`PosePlacement` 到达半径缩至 **`7.3 px`**。

#### #56 `udo-undama`（龟岩投愿）— 评级：**High**
- **代码**：`packages/scenes/src/udo-undama/scene.ts`
- **操作步骤**：合并 2 步（捧起运玉陶石 -> 投向海边龟石背洼，2 个步骤点）。
- **1) 指示 & 判定冲突**：**视觉方位与手势方向严重错位 90°**——Step 2 中手中运玉位于 `(96, 109)`，而目标龟背洼坑位于正右方 `(215, 108)`（`Δx = +119 px, Δy = -1 px`）；但 `directions[2]` 硬编码为 `[0, -1]`（纯垂直向上 `↑`）！**用户朝右侧龟石方向挥手抛掷（偏角 `> 26.6°`）会被 100% 判定方向错误拒绝**，必须违背视觉直觉朝正上方空海面直拉才能投进！
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`61 px`），起手没问题。
- **3) 结束评判与位置**：投中后自动完成。

#### #57 `japanese-koinobori`（鲤旗迎风）— 评级：**Low**
- **代码**：`packages/scenes/src/japanese-koinobori/scene.ts`
- **操作步骤**：系上鲤鱼旗扣 + 2 步沿旗杆 1D 轨道拉绳升旗（3 个步骤点）。
- **1) 指示**：Step 3 起止浮标圆环相距仅 `13.3 px` 略有重叠，但升旗语义直观。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`53–78 px`），1D 轨道自动钳制不会因拖过头失败。
- **3) 结束评判与位置**：升顶后自动完成。

#### #58 `korean-bojagi-wrap`（方巾裹礼）— 评级：**High**
- **代码**：`packages/scenes/src/korean-bojagi-wrap/scene.ts`
- **操作步骤**：四角依次折起包袱皮 + 穿系双结 + 点击收尾（共 **7 个子步骤** `bojagi-step-0..7`，7 个步骤点）。
- **1) 指示 & 终步软死锁**：**Step 6 (`at = 6`) 阻断级异常**——打完结后画布交互已关闭，未接入 `quietEnding`，`.scene-hint` 提示用户 `轻点「完成裹礼」`；但该按钮是未带 `finish` 类的 `.scene-bow-tap`，**界面上被强行替换成 12px 灰字 `"辅助"`**，用户找不到「完成裹礼」极易卡死在 `6/7`！
- **2) 点击区域**：自定义 `canPickUp` 拒绝布角/丝带外侧点击：上下布角尖端仅 `4.5 px` 且贴近 `y = 32 / 195 px` 边缘，丝带尖端 `16 px`；Step 5 向右拉结（`x = 271..339 px`）要求在画布内松手，极易滑出右边缘。
- **3) 结束评判与位置**：7 个步骤点在托盘内排得下，但必须修复第 7 步按钮文案与样式。

#### #59 `welsh-love-spoon`（木勺寄情）— 评级：**OK**
- **代码**：`packages/scenes/src/welsh-love-spoon/scene.ts`
- **操作步骤**：涂刷蜂蜡护理木勺 -> 挂上墙钉（`projectedGuide` 精准对齐勺柄挂孔）+ `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：浮标与实际挂孔完全吻合。
- **2) 点击区域**：全程 `createTouchTarget(22px)`，在 `339×224` 上触控宽裕。
- **3) 结束评判与位置**：挂稳后 `3s` `quietEnding` 自动收尾，堪称悬挂类场景标杆实现。

#### #60 `barcelos-clay-rooster`（陶鸡报晓）— 评级：**OK**
- **代码**：`packages/scenes/src/barcelos-clay-rooster/scene.ts`
- **操作步骤**：持画笔为陶公鸡点彩 -> 端起安放展台 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`createTouchTarget(22px)`（画笔 `66 × 50 px`，陶鸡 `104 × 139 px`）。
- **3) 结束评判与位置**：`3s` `quietEnding` 平稳完成，体验极佳。

---

### 批次 V09（#61–#68）

#### #61 `croatian-licitar-heart`（彩心相赠）— 评级：**Low**
- **代码**：`packages/scenes/src/croatian-licitar-heart/scene.ts`
- **操作步骤**：点缀糖霜小镜 -> 挂上展架木钉 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：Step 1 `"展架木钉"` 目标引导环跟随后方 `HEART_ANCHOR`（`y = 109 px`），比真实木钉（`y = 59.5 px`）偏下约 `50 px`。
- **2) 点击区域**：`createTouchTarget(22px)` 充足。
- **3) 结束评判与位置**：`3s` `quietEnding` 自动完成。

#### #62 `sorbian-painted-egg`（彩蛋寄春）— 评级：**Medium**
- **代码**：`packages/scenes/src/sorbian-painted-egg/scene.ts`
- **操作步骤**：蜂蜡笔点绘蛋壳 -> 浸入染杯上色 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：Step 1 `"浅色杯沿"` 引导圈悬在杯沿上方 `25.4 px` 处。
- **2) 点击区域 & 瞬时跳步**：`createTouchTarget(22px)` 充裕；但 **Step 0 起始时笔尖 `BRUSH_HOME` 距蛋壳仅 `11.8 px`（已经落在 `22px` 命中半径内部！）且无离开发起校验——用户手指刚按住画笔哪怕微抖 `1 px` 就瞬间宣告画完了 Step 0**！
- **3) 结束评判与位置**：浸染后 `3s` `quietEnding` 自动完成。

#### #63 `basque-sunflower`（太阳花迎门）— 评级：**High**
- **代码**：`packages/scenes/src/basque-sunflower/scene.ts`
- **操作步骤**：轻抚干花盘 -> 挂上门楣木钉 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：`.scene-hint` 中 `"握住花心"` 被浮标裁切隐藏，用户不知道周围整圈花瓣都不可抓取。
- **2) 点击区域**：**`0px` 裸射线 + 微型木钉 + 挂环错位三重叠加**——Step 1 只有中央 `30 × 30 px` `centerPiece` 可抓（整圈花瓣完全无响应）；目标木钉 `peg` 投影仅 **`9.5 × 9.1 px`（`62 px²`，还被钉头圆环自遮挡一部分）**；且 `placementHit` 追踪花心而非顶部 `hanging-loop`（错位 `39 px`）！
- **3) 结束评判与位置**：一旦成功挂上，`3s` `quietEnding` 正常。

#### #64 `lithuanian-straw-garden`（草穗悬园）— 评级：**Low**
- **代码**：`packages/scenes/src/lithuanian-straw-garden/scene.ts`
- **操作步骤**：缀上麦秆小饰 -> 提顶珠悬起麦秆挂饰 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：Step 1 仅顶部木珠 `lift` 可提（浮标圆点标在顶珠上，但文字未写明“提顶部木珠”）。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`54–86 px`），按浮标点顶珠很顺畅。
- **3) 结束评判与位置**：`3s` `quietEnding` 自动完成。

#### #65 `aland-votive-ship`（舟模寄谢）— 评级：**High**
- **代码**：`packages/scenes/src/aland-votive-ship/scene.ts`
- **操作步骤**：插好主桅杆 -> 端船安放木托架 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：用户看到近 `2m` 长的帆船模型会自然去拖船身，但整艘船壳完全不响应交互。
- **2) 点击区域**：**全场景极端微孔 `0px` 裸射线**——Step 0 桅杆握点 `grip` 仅 **`11 × 9 px`**，甲板插槽 `socket` 仅 **`9 × 3 px`（`20 px²` 细缝，且被桅领遮挡！）**；Step 1 提船点 `handle` 仅 **`15 × 7 px`**，托架落点 `cradleTarget` 仅 **`12 × 4 px`（`39 px²`）**！在 iPhone 上几乎像穿针引线一样困难。
- **3) 结束评判与位置**：安放成功后 `3s` `quietEnding` 自动收尾。

#### #66 `chinese-incense`（炉前一炷）— 评级：**Medium**
- **代码**：`packages/scenes/src/chinese-incense/scene.ts`
- **操作步骤**：凑近烛火引燃线香 -> 竖插入香炉灰心 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：接入 `createTouchTarget(22px)`，起手容易。
- **3) 结束评判与位置**：**香炉前腹深度遮挡**——Step 1 香炉鼓腹位于 `z = +0.354`（灰心插孔在 `z = -0.055`）；只要用户捏住香脚偏下方，使手指屏幕坐标落在插孔中心偏下 `>= 5 px`（`y >= 104.7 px`），`touch.occluded(x, y)` 就会先撞上香炉前腹而拒绝插香！

#### #67 `italian-ex-voto`（绘牌记谢）— 评级：**High**
- **代码**：`packages/scenes/src/italian-ex-voto/scene.ts:195`
- **操作步骤**：挂好感恩小绘牌 -> 擦拭木框玻璃窗 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：Step 1 浮标仅显示横滑擦窗，看不出严苛窄轨限制。
- **2) 点击区域**：**`±3.1 px` 钢丝级窄走廊**——`scene.ts:195` 中 `windowPath = createPathSweep(..., 0.055)` 使用世界半径 `0.055`，投影到 `339×224` 屏幕后是一段长 `28.5 px`、**上下容差仅 `±3.1 px`（总宽 `6.2 px`）** 的细线，且到达末端不会自动过关，必须在终点圈内精准松手，手指稍抖即断触重来！
- **3) 结束评判与位置**：擦完后 `3s` `quietEnding` 正常。

#### #68 `omikuji`（签纸慢读）— 评级：**High**
- **代码**：`packages/scenes/src/omikuji/scene.ts`
- **操作步骤**：摇筒抽出一支签 -> 展开签纸慢读 -> 将签纸收进随身信封（3 个步骤点，无 `quietEnding`）。
- **1) 指示（P0 核心内容丢失）**：**签文在 iPhone 上 100% 不可见**——签纸 3D 模型上没有渲染任何文字贴图，整场仪式的灵魂签语（`COPY.read`，如 `把今天能照顾的一件小事，慢慢做好。`）在 `checkpoint = 2` 仅写入 `ui.hintEl`；而此时非 compact 浮标 `将纸签收进信封 · 信封开口` 同步处于激活态，CSS 规则 `[data-cue-active='true'] .scene-hint` 将 `ui.hintEl` **直接裁切成 `1 × 1 px` 隐藏**！用户名为“签纸慢读”，全程却一个字都读不到！
- **2) 点击区域**：全部 3 步目标均使用 `0px` `ray.hits`——Step 0 顶部抽签口 `drawTarget` 仅 **`11.3 × 18.0 px`**，且贴近画布顶边 `y = 35.6 px`（往上可超调余量仅 `2.2 px`）。
- **3) 结束评判与位置**：签纸收入信封后直接置 `complete = true` 完成。

---

### 批次 V10（#69–#75）

#### #69 `polish-blessing-basket`（一篮春食）— 评级：**Medium**
- **代码**：`packages/scenes/src/polish-blessing-basket/scene.ts`
- **操作步骤**：放入彩蛋入铺布柳篮 -> 盖上白亚麻餐巾 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`canStart` 采用 `0px` `ray.hits`（Step 1 `eggBody` 仅 **`20 × 27.6 px`**，小于 `44pt`）。
- **3) 结束评判与位置**：柳篮前沿高于篮内落点，偏下捏持时会触发 `touch.occluded(x, y)` 遮挡拒绝；盖布后 `3s` `quietEnding` 正常。

#### #70 `navruz-sumalak`（春锅共煮）— 评级：**Medium**
- **代码**：`packages/scenes/src/navruz-sumalak/scene.ts:288`
- **操作步骤**：持长木铲顺锅画弧慢搅 -> 放入净石 -> 盛入小碗（3 个步骤点，无 `quietEnding`）。
- **1) 指示**：搅拌轨迹珠链清晰。
- **2) 点击区域**：**排除铲柄反直觉**——Step 0 `canStart`（`scene.ts:288`）只允许点击浸在麦芽糊里的铲头 `head/hollow`，**把伸出锅外长达 `48 px` 的木铲柄 `handle` 排除在外**，用户去握铲柄完全拖不动！Step 1 前碗壁也会局部遮挡锅心。
- **3) 结束评判与位置**：Step 0 画弧搅满 `100%` 后若手指松手位置超出终点珠 `beads[7]` `> 26 px`，整圈搅拌进度直接清零重来；Step 2 完成后直接结束。

#### #71 `floating-lantern-loy-krathong`（叶舟寄意）— 评级：**High**
- **代码**：`packages/scenes/src/floating-lantern-loy-krathong/scene.ts`
- **操作步骤**：插上莲花蕊 -> 点亮蜡烛 -> 推香蕉叶水灯入河漂流（3 个步骤点，无 `quietEnding`）。
- **1) 指示**：视觉上莲花与叶舟都很大，但实际可点击的隐藏子网格极小。
- **2) 点击区域**：**三步全为微型 `0px` 裸射线**——Step 0 `flowerSource` 仅花心雄蕊 **`12.2 × 8.9 px`**（周围 **85% 的莲花瓣**点击全死！）；Step 1 `wick + candle` 宽仅 **`9.3 px`**；Step 2 推船时整艘 `120 × 75 px` 的大叶舟只有 **`10.6 × 5.3 px` 的 `boatSource` 窄条**可点（**`>98%` 的船体点击无响应**）！
- **3) 结束评判与位置**：推船入水漂远后直接完成。

#### #72 `omamori-cycle`（御守伴行）— 评级：**Medium**
- **代码**：`packages/scenes/src/omamori-cycle/scene.ts`
- **操作步骤**：点选一枚御守 -> 挂上随身包扣（回访态 `returning` 为解下归还古札纳箱）+ `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰，首次与回访双路径完整。
- **2) 点击区域**：`0px` 裸射线，御守锦囊 `23–26 × 34 px`（略窄于 `44pt`）。
- **3) 结束评判与位置**：首次模式 Step 1 挂绳顶环与锦囊中心存在 **`31.6 px` 锚点错位**；回访模式纳札箱顶盖前檐可能触发 `touch.occluded(x, y)`；挂好/投箱后 `3s` `quietEnding` 正常。

#### #73 `shrine-suzu-bell`（庭前一铃）— 评级：**Medium**
- **代码**：`packages/scenes/src/shrine-suzu-bell/scene.ts`
- **操作步骤**：向下拉动麻绳（`dy >= 45 px`）-> 轻点麻绳摇响本坪铃 -> 再点铜铃余音收束（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：接入 `createTouchTarget(22px)`（`60 × 148 px`）；但麻绳握点位于 `y = 157.4 px`（流苏在 `193 px`），向下拉满 `45 px` 会到达 `y = 202.4..238 px` 穿过 `224px` 画布底边（底层有 `setPointerCapture` 不断触，但不敢拖出画布边框的用户会拉不够行程）；Step 2 点击容忍位移严格（`>= 12 px` 即算滑动拒绝）。
- **3) 结束评判与位置**：第 3 步敲响后直接收尾。

#### #74 `st-brigids-cross`（草编迎春）— 评级：**High**
- **代码**：`packages/scenes/src/st-brigids-cross/scene.ts`
- **操作步骤**：连续 **4 次**折编灯心草 -> 将十字草结挂上门楣木钉 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：Step 0 需重复 4 次拖拽，期间底部步骤点一直冻结在 `0/3`，且散草切换时位置瞬移，易让用户以为没编上。
- **2) 点击区域**：全 `0px` `ray.hits`（`weaveTarget` `27 × 28.5 px`，`crossHit` 仅中心 `31 × 32.6 px` 方块而四条草臂全不可抓，`hangTarget` `28.7 × 29.4 px`）。
- **3) 结束评判与位置**：**`52 px` 挂环错位冲出顶边**——Step 1 判定中心点对木钉而非顶部挂环，用户必须把十字结中心硬推到木钉位置，此时十字结上半截已完全捅出 `224px` 画布上边界！

#### #75 `bokjori`（竹筛迎岁）— 评级：**Low**
- **代码**：`packages/scenes/src/bokjori/scene.ts`
- **操作步骤**：执福笊篱水中淘米祈福 -> 握竹柄挂上墙钉 + `3.0s` `quietEnding` + `0.55s` 落定（3 个步骤点）。
- **1) 指示**：清晰，Step 2 贴心地将抓取源动态从筛斗切到竹柄。
- **2) 点击区域**：全程 `createTouchTarget(22px)` 充足。
- **3) 结束评判与位置**：`3.55s` 安静收尾顺畅。

---

### 批次 V11（#76–#83）

#### #76 `ema-votive-plaque`（木牌记愿）— 评级：**High**
- **代码**：`packages/scenes/src/ema-votive-plaque/scene.ts`
- **操作步骤**：翻转绘马木牌 -> 留存心意（首次 `deferWishWriting` 跳过输入 / 回访致谢）-> 挂上绘马架（3 个步骤点）。
- **1) 指示 & 中步阻断**：**首次体验 Step 1 按钮变 `"辅助"`**——因 `deferWishWriting: true` 隐藏了心愿输入框且画布已禁用，`.scene-hint` 明确指示 `点「先留白」继续去挂木牌`，但该按钮是 `.scene-bow-tap`，**屏幕上只显示 `"辅助"`**！
- **2) 点击区域**：Step 2 挂钩 `target` 使用 `0px` `ray.hits`（`25.1 px`），且追踪绘马 `[0, 0, 0]` 中心而非 `[0, 0.8, 0]` 顶绳（**`58 px` 纵向错位**）。
- **3) 结束评判与位置**：挂上绘马架后完成。

#### #77 `clootie-well-rag`（井边放下）— 评级：**Medium**
- **代码**：`packages/scenes/src/clootie-well-rag/scene.ts`
- **操作步骤**：将棉布条浸入圣井泉水 -> 系上井畔树枝 + `3s` `quietEnding` + `0.65s` 垂落（3 个步骤点）。
- **1) 指示**：`quietEnding` 走完后的最后 `0.65s` 才短暂闪过 `'松开手，布片轻轻垂下…'`。
- **2) 点击区域**：`0px` `ray.hits`——干布片 `30 × 24 px`，**Step 1 树枝系挂球 `branchTarget` 直径仅 `16.2 px`**，外加 `17.4 px` 中心偏置。
- **3) 结束评判与位置**：系上后 `3.65s` 自动完成。

#### #78 `diya-oil-lamp`（灯旋一瞥）— 评级：**High**
- **代码**：`packages/scenes/src/diya-oil-lamp/scene.ts`
- **操作步骤**：依次点亮 3 根棉捻 -> 托盘顺时针画圆旋灯礼敬（`PathSweep`）-> 放回供盘（3 个步骤点）。
- **1) 指示**：圆环轨迹可见，但未提示松手精度的苛刻要求。
- **2) 点击区域 & 严苛归零惩罚**：Step 1 圆环在 `31.7°` 俯视透视下压扁为 `100 × 46 px` 椭圆，**远端纵向门控走廊仅 `±4.8 px`**；更致命的是画满一整圈（`100%`）后不会自动完成，**必须在距起点 `±8.7 px` 内松手，否则 `100%` 进度瞬间清零重转**！
- **3) 结束评判与位置**：Step 2 放回铜盘后直接完成。

#### #79 `votive-candle-catholic`（留一盏烛光）— 评级：**Medium**
- **代码**：`packages/scenes/src/votive-candle-catholic/scene.ts`
- **操作步骤**：将小杯烛放入烛台空位 -> 轻点烛芯引燃 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`0px` `ray.hits`——Step 0 `heldTarget` 直径 `30.7 px`（蜡烛上下两端各约 `20 px` 点击无效），**Step 1 烛芯 `wickTarget` 仅 `23.4 × 23.4 px`**（低于 `44pt`）。
- **3) 结束评判与位置**：点亮后 `3s` `quietEnding` 自动完成。

#### #80 `daruma-eye-painting`（达摩点睛）— 评级：**High**
- **代码**：`packages/scenes/src/daruma-eye-painting/scene.ts:436`
- **操作步骤**：执墨笔点左眼（回访点右眼）-> 暂留心意 -> 端稳安放达摩（3 个步骤点）。
- **1) 指示 & 中步阻断**：首次体验 Step 1 画布禁用，`.scene-hint` 写 `点「暂留心意」`，按钮同样被 `.scene-bow-tap` 变成 **`"辅助"`**！
- **2) 点击区域（毛笔自遮挡 bug）**：Step 0 拖毛笔去点眼睛时，`scene.ts:436` 调用 `touch.hit(eyes)` **漏传了 `{ ignore: brush }`**——当笔尖正好移到白眼仁正前方时，毛笔网格自己挡住了眼睛，触发 `occluded` 判定点睛失败！
- **3) 结束评判与位置（`4.49 px` 落点）**：Step 2 安放达摩仅下移 `0.12m`（屏幕 `10.7 px`），`createPosePlacement` 将合法松手半径坍缩至 **`4.49 px`（直径仅 `9 px`）**，极难放稳！

#### #81 `mizuhiki`（水引结愿）— 评级：**High**
- **代码**：`packages/scenes/src/mizuhiki/scene.ts`
- **操作步骤**：左纸绳穿环（`PathSweep`）-> 右纸绳收紧梅结（`PathSweep`）-> 静放赠礼心意（3 个步骤点，无 `quietEnding`）。
- **1) 指示 & 终步软死锁**：**极高卡死风险**——Step 2 进入后无 `quietEnding`、画布交互禁用、`deferWishWriting` 隐藏了输入框，`.scene-hint` 写 `想着收礼的人，静静放好这份赠礼心意。`（语气完全像自动等待收尾，只字未提点击按钮），而唯一推进按钮 `"静放赠礼心意"` 被替换成了 `12px` 灰字 **`"辅助"`**！
- **2) 点击区域**：前两步 `PathSweep` 纵向走廊仅 `±8.1 px`，终点松手窗口仅 `±9.0 px`（偏出即归零）。
- **3) 结束评判与位置**：必须修复 Step 2 为 `quietEnding` 自动收尾或恢复明确主按钮。

#### #82 `milagros`（留一枚感谢）— 评级：**High**
- **代码**：`packages/scenes/src/milagros/scene.ts`
- **操作步骤**：从 4 枚银质小挂件（心/手/脚/星）中选一枚 -> 别上天鹅绒布板 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示 & 确认按钮变 `"辅助"`**：点击托盘里的 `.scene-craft-choices` 药丸按钮只会切换高亮、**不会进入下一步**，而旁边的确认按钮 `'选好这枚'` 被 `.scene-bow-tap` 替换成了 **`"辅助"`**！（直接点 3D 挂件虽可直接推进，但用户被底部醒目的药丸吸走注意力后不知如何确认。）
- **2) 点击区域 & 托盘溢出**：3D 挂件采用 `0px` `ray.hits`（尺寸仅 `21–30 px`，手形宽仅 `16 px`）；且底部 `.scene-craft-choices` + 按钮行总高约 **`134 px > 132 px` 固定托盘上限**，在大字号或英文换行下直接裁切第二行！
- **3) 结束评判与位置**：别上布板后 `3s` `quietEnding` 正常。

#### #83 `phuang-malai`（串花寄意）— 评级：**High**
- **代码**：`packages/scenes/src/phuang-malai/scene.ts`
- **操作步骤**：连续 4 次穿串茉莉花苞 -> 系合花环顶结 -> 安放供盘 -> 点击留下致谢（3 个步骤点，无 `quietEnding`）。
- **1) 指示 & 100% 方向陷阱**：**Step 1 按提示操作必败**——浮标写 `"向上拖花环系结"`，但代码检测的是花环 **2 点钟方向的 `firstRing`**（偏右 `+35.7 px`）与 **12 点钟方向的 `tieGoal`** 的重合度；用户按提示垂直向上拖时两者水平永远相差 `35.7 px`，**100% 失败弹回**！必须往左上方斜拖才能系上！
- **2) 点击区域**：Step 2a 安放位移仅 `21.5 px`，`arrivalRadius` 缩至 **`9.0 px`**。
- **3) 结束评判与位置（终步 `"辅助"` 阻断）**：Step 2b 花环放上供盘后 `placeGarland` 保持 `complete = false`、禁用画布，`.scene-hint` 写 `点「留下致谢」静静致意`，按钮却只显示 **`"辅助"`**！

---

### 批次 V12（#84–#91：核心/早期代表仪式）

#### #84 `woodfish`（敲一敲木鱼）— 评级：**Medium**
- **代码**：`packages/app/src/woodfish.tsx`, `woodfish-input.ts:20`, `woodfish-scene.ts`
- **操作步骤**：点击敲击木鱼满 12 下解锁收尾（12 个步骤点），可继续自由敲击或点 `结束仪式` 完成。
- **1) 指示**：满 12 下后 `data-ready="true"` 将 19 字提示投射为 3D 大浮标（`248 × 68 px`），占去 `339×224` 画布 **`73% 宽 × 30% 高`**，略遮木鱼上方空间。
- **2) 点击区域（`8px` 抖动误吞快速连敲）**：整块画布都是 `<button>` 响应面，面积极大；但 `woodfish-input.ts:20` 将手指按下到抬起的最大允许位移设为 **`distance > 8`（`8 px`，严于其余场景的 `12 px`）**——iPhone 单手大拇指快速连敲时肉垫滚动极易产生 `9–12 px` 微移，导致敲击被静默吞掉！
- **3) 结束评判与位置**：满 12 下后底部托盘中列显式渲染 `.scene-woodfish-finish`（`结束仪式`，含 `finish` 类名不会被改成 `"辅助"`，高 `44 px`），点击立即完成，位置合理。

#### #85 `tanzaku-tanabata`（短册系竹）— 评级：**Medium**
- **代码**：`packages/scenes/src/tanzaku-tanabata/scene.ts:938-969`
- **操作步骤**：拾起五色短册纸签 -> 系上竹枝挂环 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：拾取球 `71 px`、悬挂容差 `<= 22 px` 均充足（`hangZone` 为未使用死代码）。
- **3) 结束评判与位置（轻点穿模 bug）**：在 `pick` 阶段若用户**轻点**（而非拖拽）短册，`scene.ts:938-969` 先调用 `goHang()` 将短册竖立，紧接着又把 `grabHome` 覆盖回地面高度 `y = 0.43`，导致竖起的短册下半截直接穿透木托盘（`y = 0.01 < 0.058`）！挂上竹枝后 `3s` `quietEnding` 正常。

#### #86 `yeondeunghoe`（燃灯上浮）— 评级：**Low**
- **代码**：`packages/scenes/src/yeondeunghoe/scene.ts`
- **操作步骤**：轻点或竖滑放飞莲花灯 + `3.2s` 升空 + `3.0s` `quietEnding`（3 个步骤点）。
- **1) 指示**：清晰。
- **2) 点击区域**：`70 px` 球体触控充裕；唯点击（`< 12 px`）与 `createTilt`（`>= 40 px`）之间存在 **`12–39 px` 轻推死区**（轻推二三十像素松手不触发放飞），且向下拉 `>= 40 px` 也会向上放飞。
- **3) 结束评判与位置**：放飞后共 `6.2s` 升空与静默收尾，自动完成。

#### #87 `furin-wind-chime`（风铃一响）— 评级：**High**
- **代码**：`packages/scenes/src/furin-wind-chime/scene.ts`
- **操作步骤**：5 步流程——`closeInspection` 拿近细看（`0→1`）-> 挂上檐钩（`1→2`）-> 轻拨短册听风（`2→3`）-> `2.2s` 摇曳（`3→4`）-> `3s` `quietEnding`（`4→5`）。
- **1) 指示**：Step 2 对准檐钩时缺少 `data-ready` 视觉变色反馈；Step 3 在 `224px` 矮画布上同时出现 2 块大浮标。
- **2) 点击区域（`0.73 px` 细绳射空）**：**Step 1 `closeInspection` 将 `"拿近看看"` 浮标圆点锚在 `pivot` 包围盒中心 `[0, -0.688, 0]`——该处正好是玻璃铃口下方、纸短册上方的 `0.73 px` 极细吊线**！配合 `0px` 裸射线，用户点击浮标圆点时 **约 95% 概率射空无响应**！
- **3) 结束评判与位置**：拨响后经 `2.2s + 3.0s` 自动收尾完成。

#### #88 `shinto-torii`（庭前一礼）— 评级：**Medium**
- **代码**：`packages/scenes/src/shinto-torii/scene.ts:448-453`
- **操作步骤**：轻点走近朱红鸟居 -> 向下轻滑鞠躬一礼 + `3s` `quietEnding`（3 个步骤点）。
- **1) 指示（箭头画反 `↑`）**：**`scene.ts:448-453` 中 `cueBow` 文案写 `"向下轻滑一礼"`，却漏传了 `direction: [0, 1]`，导致默认按 `[0, -1]` 画出了朝上的箭头 `↑`**！此外接入的 `createGyro` 在 iOS `DomWebView`（`file://` 缺 `WKUIDelegate` 运动权限与 `NSMotionUsageDescription`）下无法工作，所幸不影响触屏走近与下滑行礼。
- **2) 点击区域**：`toriiZone` 达 `92 × 100 px` / `143 × 155 px`，点击与下滑区域充足。
- **3) 结束评判与位置**：行礼后 `3s` `quietEnding` 自动完成。

#### #89 `tibetan-wheel`（廊前轻转）— 评级：**Medium**
- **代码**：`packages/scenes/src/tibetan-wheel/scene.ts`
- **操作步骤**：从右向左轻滑（或轻点）转动转经筒 -> 持续转动期可点 `结束仪式`（约 `1s` 停稳）或等自然减速（约 `4.9s` 惯性 + `3s` `quietEnding`）。
- **1) 指示（反向纠错提示被吞）**：若用户习惯性从左向右滑，代码写入 `COPY.hintReverse`（`反向推不动…请从右向左轻滑`），但未挂 `data-ready` 或 `data-progress`，**被活跃的 `cueTurn` 浮标直接裁切成 `1 × 1 px` 不可见**，用户只看到转经筒纹丝不动却不知原因！（metadata 声明了 `gyro` 实未接入。）
- **2) 点击区域**：`drumZone` `93 × 108 px` 充裕，右向左滑 `27–32 px` 即可起转。
- **3) 结束评判与位置**：自动惯性收尾与手动 `结束仪式` 双通道均工作正常。

#### #90 `slavic-wreath`（火边花环）— 评级：**High**
- **代码**：`packages/scenes/src/slavic-wreath/scene.ts`
- **操作步骤**：编织花环（`132 px` 球）-> 放入河面（`<= 22 px`）-> `drift` 目送漂远（3 个步骤点）。
- **1) 指示 & 终步永久卡死（P0）**：前两步顺畅；**进入 Step 3 `drift` 后未接入 `quietEnding`，画布点击已关闭，`.scene-hint` 提示 `再点「目送远去」结束`，但底部 `actionBtn` 是不含 `finish` 类的 `.scene-bow-tap`，被强行替换成 `12px` 灰字 `"辅助"`**！若用户未猜到去点 `"辅助"`，约 59 秒后花环在河面彻底缩小消失，进度永远卡死在 `2/3`！
- **2) 点击区域**：前两步触控区域宽大（`132 px`），终步 `"辅助"` 文本按钮无边框且小。
- **3) 结束评判与位置**：必须将 `actionBtn` 改为显式收尾按钮或接入 `createQuietEnding`。

#### #91 `crane`（折一只纸鹤）— 评级：**Low**
- **代码**：`packages/scenes/src/crane/scene.ts`
- **操作步骤**：连续 4 次轻点折纸（每次折叠动画共累计约 `9.0s`，期间步骤点保持在首格 `◉ ○ ○`）-> 向上轻托约 `26 px`（`radius = 18.7 px`）-> `3s` `quietEnding` 振翅收尾。
- **1) 指示**：清晰，唯前 4 折期间圆点不推进略显漫长。
- **2) 点击区域**：`tapZone` 达 `140 px`，轻托容差舒适。
- **3) 结束评判与位置**：`3s` `quietEnding` 平稳完成。

---

## 五、67 个库存隐藏场景逐项审查详情（`H01`–`H08`）

> 说明：以下 67 个场景位于 `APP_HIDDEN_SCENE_IDS`（`packages/core/src/daily-scenes.ts`），不在正式版选单中直接展示，但保留在 `packages/scenes` 供开发画廊（`/dev/gallery`）、后续重新上架候选及旧存档兼容使用（其中 `#158 lantern` 仍可通过旧版 `Ritual -> LegacySceneRitual` 路径进入）。若未来恢复上架，须先对照下表修复对应问题。

### 批次 H01（#92–#99）

- **#92 `japanese-daruma-otoshi`（木槌落片）— High**：3 步横敲木片。指示清晰；**`0px` 裸射线仅绑定透视缩短后的槌柄（`8.6 × 42 px`，`scene.ts:56`），直径 `34 px` 的大木槌头反而完全不可点**；3 敲后自动结束。
- **#93 `paper-pinwheel`（纸翼转风）— Medium**：举起风车 -> 拨转 -> 放回。举起位移仅 `11.3 px` 使 `PosePlacement` 半径缩至 **`4.7 px`**；风车杆 `22px` 容差光环会抢走下侧纸翼的拨转手势误判为 `mode = 'return'`；上侧距画布顶仅 `15 px`（越界触发 `!insideCanvas` 重置旋转）；底部 `.scene-toy-repeat`（`再转一会儿`）被替换成 `"辅助"`。
- **#94 `chinese-steelyard`（移砣平衡）— High**：挂秤钩 -> 拨秤砣 -> 提纽平秤。**`placementStep(1) === 2` 将提起与放下合并导致起止高度相同（`y = 0 -> y = 0`）**，起点与终点浮标圆环完全重叠且画出 `0°` 水平右箭头，却暗中要求 `>= 24 px` `requireDeparture` 离开原位再折返才能完成！
- **#95 `garden-croquet`（草坪过门）— Low**：3 步槌球过铁门。接入 `touchTarget(22px)`（`51–66 px`），仅顶部 `grip` 可抓（长杆身不可抓），Step 0 偏左 `x ≈ 55 px`；过门后自动结束。
- **#96 `welsh-drop-spindle`（悬锤纺线）— Medium**：3 步捻锤纺纱。`0px` 裸射线，纺轮 `74 × 39 px` 被上方纱团 `cop` 遮挡后仅剩 `27–39 px` 裸露环面；3 步后自动完成。
- **#97 `scottish-plunge-churn`（木杆搅乳）— High**：3 步上下捣乳桶。**`0px` 裸射线仅绑定桶顶深色小握头 `grip`（仅 `10.1 × 17.9 px`），整根木捣杆 `rod` 被排除**，极难抓中；完成后自动收尾。
- **#98 `irish-bodhran`（鼓面轻拍）— Medium**：持双头鼓槌击拍框鼓。接入 `touchTarget(22px)`（`58 px`）；竖直拖拽映射为鼓槌水平摆动略反直觉；满 3 拍后活跃浮标将 `"想停下时点「结束仪式」"` 裁切隐藏（底部 `结束仪式` 按钮正常可见）。
- **#99 `french-coffee-mill`（手磨晨光）— Low**：添豆 -> 摇柄研磨 -> 拉开木抽屉。接入 `touchTarget(22px)`（`53–62 px`）；Step 2 抽屉铜钮拉至 `y = 196 / 224 px` 逼近下边缘（`moveRail` 校验 `insideCanvas`），略需留意。

### 批次 H02（#100–#107）

- **#100 `japanese-wagasa`（纸伞舒晴）— Medium**：撑开和伞 -> 轻转赏伞 / 收拢结束（跳过 `at = 1`，2 个步骤点）。`at = 2` 同时弹出 **2 块 `248px` 大浮标** 且写 `"双指拖动"` 与单指拨转冲突；伞骨内侧收伞滑环 `runner` 仅 **`12 × 10 px`** 且被 24 根竹骨半遮挡，点偏即静默退化为转伞而无法收伞。
- **#101 `spanish-castanets`（木壳轻拍）— Medium**：轻敲响板。自定义 `48 × 48 px` 触控垫存在 `9–39 px` 微滑死区；`at = 2` 浮标遮蔽收尾提示；`.scene-castanets-buttons` 无边框文字按钮挤在一起且步骤圆点对齐跳动（`style.css:3040, 3933`）。
- **#102 `japanese-shishi-odoshi`（竹筒叩石）— High**：引水入添水竹筒叩石。**`0px` 裸射线**，导水竹袖仅 **`43 × 12.6 px`（`radius ≈ 12 px`）**，惊鹿竹筒宽仅 `18 px` 且浮标锚在管壁边缘易点空。
- **#103 `german-jumping-jack`（牵绳木偶）— High**：向下拉绳牵动木偶。背景 `4.3m` 高树把相机拉远至 `7.1m`，**拉绳木珠缩至仅 `10–12 px`（`0px` 裸射线）**，且位于 `y = 164..170 px`，向下拉 `40–60 px` 极易撞上 `224px` 底边；`at = 2` 第三圆点停留在橙色且收尾提示被浮标隐藏。
- **#104 `finnish-kantele`（五弦轻拨）— Low**：拨奏五弦琴。接入 `touchTarget(22px)`（有效弦区 `200 × 47 px`，1、3 号弦不发声）；`at >= 3` 浮标隐藏收尾提示；`finish()` 漏调 `prepareInput()`。
- **#105 `estonian-village-swing`（秋千轻荡）— Medium**：拉动木秋千。`0px` 裸射线绑定窄薄踏板（`104 × 15–19 px`，`y = 149..158 px` 下拉近底边）；`at = 2` 第三圆点保持橙色且隐藏收尾提示。
- **#106 `french-petanque`（银球近靶）— High**：滚铁球靠拢目标木球。**`0px` 裸射线，首步目标小木球 `jack` 仅 `15.6 × 15.6 px`**（铁球 `39 × 39 px` 也小于 `44pt`）。
- **#107 `english-hearth-bellows`（风囊轻送）— OK**：3 步开合壁炉风箱。接入 `touchTarget(22px)`（`230 × 84 px`），`↑ / ↓ / ↑` 清晰居中，体验优秀。

### 批次 H03（#108–#116）

- **#108 `mexican-metate`（石面磨香）— Low**：3 步推拉石碾磨可可。`0px` 裸射线绑定横长石棒（`97 × 18–22 px`）；Step 2 推满后 `0s` 瞬时完成，略缺停顿余韵。
- **#109 `czech-wooden-ratchet`（木齿轻转）— Medium**：摇转木棘轮。`0px` 裸射线，顶握柄 `61 × 18 px` 距上边缘仅 `19 px`；`readyToFinish` 浮标隐藏收尾提示且锁在 `at = 2`（第 3 圆点不亮）；`scene.ts:71` `onMove` 误读 `HINTS[at]`；点 `finish()` 时木框角度瞬移跳帧。
- **#110 `puerto-rican-guiro`（瓜棱轻奏）— Medium**：木棒刮奏葫芦琴。`0px` 裸射线，握柄仅 `16 × 28 px`、刮棒粗仅 `7 px`；第 2 刮后 `finishButton` 提前解锁且第 3 圆点永不点亮；`at = 2` 拖拽过半（`n > 0.5`）预览方向反转。
- **#111 `valencian-folding-fan`（折扇轻风）— High**：展扇、扇风、合扇。**极端微型 `0px` 裸射线**——Step 1 扇钉 `frontCap` 仅 **`12 × 13 px`**，Steps 0/2 大扇骨外端被扇面遮挡后仅露 **`6 × 10 px` 尖角** 且紧贴右边缘 `x = 309 / 339 px`！
- **#112 `mexican-tortilla-press`（木压成圆）— Medium**：放面团、合盖、压杆压饼。`8.03m` 远景 + `0px` 裸射线：压杆宽仅 `9 px`，握头 `grip` 仅 `13 × 20 px`（Step 1 在顶边 `y = 31 px`，Step 2 与 `lidJoint` 重叠）。
- **#113 `ghanaian-oware`（木窝播籽）— Low**：3 步播撒棋籽。接入 `touchTarget(22px)`（`56 × 57 px`），仅 `roots` 绑在单颗偏心棋籽上有 `7–8 px` 偏移，整体顺畅。
- **#114 `chinese-rattle-drum`（拨浪轻响）— Medium**：摇响拨浪鼓。接入 `touchTarget(22px)`（`61 × 83 px`）；Step 2 握柄在 `y = 165..206 px` 要求向下拖（穿过 `224px` 底边）而鼓身水平旋转；`finish()` 漏调 `prepareInput()`。
- **#115 `chinese-tangram`（七巧归方）— Medium**：拼合最后几块七巧板。`0px` 裸射线，小三角等效仅 `24 × 24 px`、平行四边形宽 `22 px`；拖拽过程木块不预旋转直至吸附瞬间才转正（`HINTS[1]` 被隐藏）。
- **#116 `chinese-diabolo`（空竹轻扬）— High**：抖空竹抛接。`0px` 裸射线，左侧短杆握柄透视后仅 `26 × 21 px` 且位于 `x = 68..95 px`——向左拉满 `60 px` 会滑到 **`x ≈ 10 px` 触发 iOS 系统侧滑返回手势**！漏调 `updateDirectionalDragHint`；`at = 2` 双浮标拥挤且 `再抛一次` 胶囊样式强于无边框的 `收杆结束`。

### 批次 H04（#117–#124）

- **#117 `korean-yutnori`（木柶行棋）— Medium**：掷柶木并走棋马。`0px` 裸射线，棋子 `yut-token` 仅 **`18.5 × 16.1 px` -> `14 × 12 px`**；掷出一步（`Do`）时位移极短使 `PosePlacement` 半径缩至 **`6.8 px`**；浮标隐藏卦名与收尾提示。
- **#118 `russian-matryoshka`（套娃相藏）— Low**：合拢俄罗斯套娃。接入 `touchTarget(22px)`（`68 × 92 px`+）；唯 Step 0 浮标写 `'向上提开外壳'`（位于 `y = 42 px`），实际却是向左下移至 `(88.6, 110.6)`。
- **#119 `japanese-kendama`（剑玉轻接）— Medium**：提拉剑玉接球入皿。`0px` 裸射线仅绑定竖直剑柄 `handle`（`15 × 58 px` / `60 × 16 px`），两侧大皿小皿横木点击无效。
- **#120 `indian-charkha`（棉线慢成）— High**：引棉条、摇曲柄纺车。**`0px` 裸射线，Step 1 摇柄 `crank` 仅 `14 × 18 px`（`201 px²`）**，Step 0 棉团 `29 × 17 px` 贴近左边缘。
- **#121 `german-nutcracker`（木偶开果）— High**：抬背杆、塞核桃、压杆破壳。`6.87m` 远景 + `0px` 裸射线：**Step 1 核桃 `walnut` 仅 `12 × 12 px`（`117 px²`）**，背杆 `lever` 仅 `16 × 38 px` / `10 px` 窄条。
- **#122 `mexican-molinillo`（木旋起沫）— OK**：搓转木搅棒打起可可泡沫。接入 `touchTarget(22px)`（`58 × 124 px`），居中轨道 + 左右搓动清晰顺畅。
- **#123 `malawi-sansi`（铁舌轻鸣）— High**：拨奏拇指琴。**严重托盘溢出遮挡**——在 `[data-stable-stage]` 固定 `132px` 托盘内，双排 9 键 `.scene-sansi-keys`（`106 px`）+ `.scene-sansi-finish`（`49 px`，按钮高 `38 px < 44pt`）合计 **`167 px`**，下排琴键直接与 `结束仪式` 按钮重叠约 **`35 px`**！3D 铁舌亦为 `14–18 px` `0px` 裸射线。
- **#124 `chinese-suanpan`（拨珠见数）— High**：拨打算盘珠。49 颗算珠密集排列 + `0px` 单颗精确射线（每颗仅 **`17–21 × 13–14 px`**），连动珠 `lower[6][0..1]` 被排除在命中外，且下侧邻珠会遮挡目标珠射线。

### 批次 H05（#125–#132）

- **#125 `mongolian-felt-ger`（毡屋向阳）— Low**：搭天窗陶脑、覆毛毡围壁。接入 `touchTarget(22px)`（`44 × 67 px`+）；Step 2 整顶毡包（`150 × 95 px`）高亮但仅右前锚点 `(197, 109.5)` `<= 22 px` 算落定。
- **#126 `peruvian-engraved-gourd`（葫芦刻光）— Low**：刻刀雕纹并擦亮葫芦 + `3s` `quietEnding`。虽为 `0px` 裸射线但葫芦壳硕大（`127 × 157 px`）；Step 1 偏下抓取会穿过 `224px` 底边但 `pointerCapture` 不断触。
- **#127 `venetian-glass-bead`（玻珠凝彩）— Medium**：转烧琉璃珠。接入 `touchTarget(22px)`；Step 0 木柄 `grip` 浮标误写为 `'金属杆柄'`（点金属芯杆反而无响应），且位于 `y = 60.6 px`，向上拖满 `60 px` 刚好顶到 `y ≈ 0 px` 画布上边缘。
- **#128 `vietnamese-bamboo-dragonfly`（竹蜓点风）— Medium**：将竹蜻蜓立于指尖平衡。`0px` 裸射线，Step 0 仅 `22.7 × 25.1 px` 蜻蜓头 `head` 可抓（两翼不可抓）；Step 2 浮标隐藏收尾提示（底部 `.scene-dragonfly-finish` 按钮正常可见）。
- **#129 `turkish-ebru-paper`（浮彩成笺）— Low**：画梳拉纹、覆纸拓印湿拓画 + `3s` `quietEnding`。接入 `touchTarget(22px)`（画梳 `71 × 77 px`，纸张 `197 × 75 px`），手感顺畅。
- **#130 `indonesian-angklung`（竹音轻摇）— Medium**：摇奏昂格隆竹筒琴。`0px` 裸射线绑定镂空竹框，正中央留有 **`26.2 × 150 px` 竖向穿透死区**（按正中必射空）；`at = 2` 浮标隐藏收尾提示（`.scene-angklung-finish` 正常可见）。
- **#131 `weifang-paper-kite`（纸鸢乘风）— Medium**：放飞沙燕风筝。`0px` 裸射线；**Step 1 线轮握柄位于 `y = 189.7 / 224 px`（SE）及 `209.2 / 247 px`（Pro），要求向下拖 `42–60 px`，100% 冲出画布下边缘滑入托盘**！
- **#132 `chinese-shadow-puppet`（影偶小戏）— High**：操纵皮影戏双杆。`7.14m` 远景 + `0px` 裸射线：**操纵握把仅 `8.5 × 15.7 px`**（细签杆被排除），且 Step 1 前景 `mainGrip` 距目标 `wingGrip` 仅 `6.8 px` 极易误挡。

### 批次 H06（#133–#141）

- **#133 `faroese-wool-knit`（毛线织暖）— Medium**：挑针编织羊毛花纹。`scene.ts:475-491` 采用 `0px` 裸射线绑定仅 **`6.5 px` 粗**的毛衣针。
- **#134 `niue-shell-necklace`（贝链留光）— Low**：穿缀海贝项链 + `3s` `quietEnding`。接入 `touchTarget(22px)`（`46–56 px`）配合短程自动完成轨道，顺畅易用。
- **#135 `polish-paper-cut`（剪纸开花）— Low**：剪刀裁切对称彩色剪纸 + `3s` `quietEnding`。接入 `touchTarget(22px)`（剪刀 `73 × 109 px`，纸面 `110 × 174 px`），体验良好。
- **#136 `uzbek-clay-bowl`（陶轮慢成）— High**：拉坯盘转轮绘纹。`0px` 裸射线 + `r >= 1.0` 过滤仅留 **`~12 px` 宽轮沿**，且被同级装饰环 `band/mark/markEnd`（`hit.object !== rim`）打出多处断触死孔；旋转图标诱导画弧却被 `|dy| <= max(18, dx * 0.4)` 直线约束拒绝。
- **#137 `chinese-woodblock-print`（木版留春）— High**：棕擦拓印并揭起年画。`0px` 裸射线：Step 0 棕擦 `pad` `19.5 × 20.4 px`（在仅 `34.8 px` 高的纸面外松手会丢弃整道拓印），**Step 1 揭纸角 `corner` 仅 `12.7 × 6.3 px`**！
- **#138 `czech-bead-star`（珠星映光）— High**：串珠收紧星饰。`0px` 裸射线（珠粒 `7.5 px` -> **节点 `joint` `7.0 × 7.7 px`**）；且 **`scene.ts:206` 中 `ending.sync(checkpoint > 0 && checkpoint < 3)` 在到达 `checkpoint = 2` 瞬间直接触发 `quietEnding`，将原本设计的 Step 2 拨转珠星交互彻底锁死跳过**！
- **#139 `fijian-woven-fan`（叶扇纳凉）— High**：编结棕榈叶扇并立上木座。`0px` 裸射线（`binding` `12.1 × 13.3 px` -> `joint` `9.1 × 11.4 px`）；Step 1 `grip` 比 `seat` 高 `15.2 px` 且撞上靠背 `fan-display-back-rest` 遮挡，仅剩 **`6.9 px` 高**的无遮挡窄缝可落位。
- **#140 `amazigh-woven-rug`（织毯寄暖）— Low**：穿梭织毯 + `3s` `quietEnding`。接入 `touchTarget(22px)`（木梭 `78 × 52 px`，毯面 `99 × 114 px`），体验良好。
- **#141 `slovak-wire-bird`（铁线栖鸟）— Low**：弯折铁丝小鸟栖于木枝 + `3s` `quietEnding`。接入 `touchTarget(22px)`（`84 × 76 px`）并用 `projectedGuide` 精准补偿栖枝落点，体验良好。

### 批次 H07（#142–#149）

- **#142 `hungarian-embroidery-hoop`（花绣寄语）— Medium**：引线刺绣绷架。接入 `touchTarget(22px)`；Step 0 追踪线轴顶 `spoolGrip`（偏上 `10.3 px`）使 `arrivalRadius` 缩至 `13.8 px`。
- **#143 `andalusian-ceramic-tile`（釉彩映晴）— Low**：点釉并镶嵌花砖 + `3s` `quietEnding`。`touchTarget(22px)`（`64 × 54 px`+）对齐精准。
- **#144 `sicilian-painted-cart`（彩车迎晴）— Medium**：彩绘车轮并摆上展垫。接入 `touchTarget(22px)`；**Step 1 将比车轮高 `53 px` 的顶部车把 `grip` 直接与桌面 `mat` 比对距离**，迫使用户把彩车下半截往桌面底下硬塞才能触发吸附！
- **#145 `bai-indigo-cloth`（蓝白晾晴）— Medium**：浸染扎染布、挂杆晾晒、抚平。接入 `touchTarget(22px)`；Step 1 按手指 `carryGrabU` 捏布却用左下角 `CLOTH_ANCHOR` 判距；**`ending.sync(at === 2)` 在进入 `at = 2` 时立即启动自动收尾，将 `applySmoothingStroke` 抚平布面步骤锁死跳过**。
- **#146 `ndebele-painted-house`（彩墙寄家）— Low**：描边几何彩墙模型 + `3s` `quietEnding`。`touchTarget(22px)`（`63–64 px`），顺畅。
- **#147 `purepecha-copper-bowl`（铜碗拾暖）— Low**：擦亮锤纹铜碗安放 + `3s` `quietEnding`。`touchTarget(22px)`（擦垫 `68 × 55 px`，铜碗 `127 × 92 px`），顺畅。
- **#148 `finnish-birch-basket`（桦篮拾光）— High**：穿插桦树皮条编篮。**`0px` 单网格精确射线**：Step 0 **`handleGrip` 仅 `14.8 × 3.0 px`** -> **`rimGrip` 仅 `17.0 × 4.5 px`**，且桌垫 `displayMat` 上 58 个独立缝线子网格会拦截拒收射线！
- **#149 `catalan-festival-giant`（巨偶待游）— Low**：组装节庆巨偶披肩并扶立 + `3s` `quietEnding`。接入 `touchTarget(22px)`（`48–56 px`），正常完成。

### 批次 H08（#150–#158，含 `lantern` 旧档路径）

- **#150 `breton-banner`（节旗轻展）— High**：扣好流苏扣并插立节旗。**`0px` 裸射线微型零件**：Step 0 **`tab` `8.4 × 7.6 px` -> `clip` `8.4 × 6.8 px`**；Step 1 旗杆 `grip`（`7.6 × 14.7 px`）外包了 7 圈独立兄弟圆环（`ring !== grip` 反而挡死射线！），底座 `socket` 仅 `17 × 6 px`。
- **#151 `dalarna-wooden-horse`（木马安放）— High**：擦拭并安放达拉木马。**子节点自遮挡 `0px` 精确网格射线**：擦布 `cloth`（`19 × 8 px`）被自己的子条纹网格 `clothStripe` 拦截失效，马鞍 `saddle`（`24 × 15 px`）被表面装饰花叶线条网格拦截失效！
- **#152 `blang-tea`（茶山一盏）— Low**：竹勺添茶入罐、倾茶入盏。接入 `touchTarget(22px)` + `28°` 近景（`76–82 px`）；唯 Step 0 检测勺尾 `grip` 比勺斗偏后 `31 px`。
- **#153 `minangkabau-spinning-top`（木陀轻转）— Medium**：顶部 `.top-cultural-context` 横幅占去 `224px` 画布顶上 `31 px`；**Step 1 陀螺顶盖 `cap`（`18 × 11 px`）在按下 `canStart`（`L144`）用了 `touchTarget(22px)`，抬手 `onRelease`（`L161`）却改用 `0px` `visibleHit`，导致外圈 `22px` 光环内的点击全部按下有效、抬手作废**！
- **#154 `hongsheng-red-string`（红绳自持）— High**：顶部 `.red-string-context-layers` 双层卡片高 `60 px`（占 `224px` 画布 **31%**）遮挡上方珠串，且在 `deferWishWriting: true` 下仍错误提示写心愿；Step 0 `PathSweep` 走廊半径仅 **`±4.7 px`** 且松手偏出即归零。
- **#155 `czech-pilgrim-journal`（旅途一页）— Medium**：翻开朝圣手账夹入干叶。接入 `touchTarget(22px)`；Step 0 拖拽中途书封视觉上已 `180°` 完全翻开（`hinge.rotation.z = π`）却不自动完成，若在左侧 `coverRest` 外（`x >= 84` 或 `y >= 103`）松手，已翻开的封面会瞬间弹回扣死。
- **#156 `celtic-folk-spring`（泉边一念）— Medium**：带 `scene-overlay--stage` 文字对比度正常；Step 0 `createGyro` 在 iOS `DomWebView` 下不可用（仅靠触屏替代）；Step 1 泉石 `token` 仅 `18 × 18 px`（`0px` 裸射线）且相机持续上下浮动。
- **#157 `theravada-water`（花水位一倾）— Medium**：带 `scene-overlay--stage`；**Step 0 向下滑动倾水时水壶反而向后仰起 `+28°`（壶嘴朝天，`scene.ts:518`）同时水流往前倒**；Step 1 花瓣 `29 × 18 px` `0px` 裸射线；Step 2 无 `quietEnding` 需手动点击。
- **#158 `lantern`（月下一灯，旧版 `Ritual -> LegacySceneRitual` 仍可达）— Medium**：
  - **代码**：`packages/scenes/src/lantern/scene.ts`, `packages/app/src/legacy-scene-ritual.tsx`, `ritual.tsx:221`, `scene-library.tsx:122`
  - **1) 指示**：Step 1 点亮过渡期 `litT < 1`（`1.6s`）内关闭了浮标，使 `.scene-hint` 露出 `"可写一句心愿…"`，但此时 `wishSlot` 处于隐藏态，文案与界面状态短暂不符。
  - **2) 点击区域**：代理热区 `58 × 73 px` 与 `46 × 46 px`，符合 `44pt` 要求。
  - **3) 结束评判与位置（完成页死按钮 bug）**：放飞收尾本身正常；但进入 `Complete` 完成页后（`ritual.tsx:221`），点击 **`<SceneRestartButton>`（「重新体验」）** 会调用 `useOpenScene(lantern)`，而在 `scene-library.tsx:122` 中因 `!isSceneVisibleInApp(entry)` 直接 `return` 中止——导致用户在完成页点击「重新体验」毫无反应！

---

## 附录：20 路并发审查批次索引

| 批次编号 | 负责范围 | 数量 | 覆盖场景序号 |
| --- | --- | --- | --- |
| `V01`–`V12` | `isSceneVisibleInApp === true` 全部 iPhone 正式可见仪式 | **91** | `#1` `nanakusa-gayu` ～ `#91` `crane` |
| `H01`–`H08` | `APP_HIDDEN_SCENE_IDS` 全部库存隐藏场景及 `lantern` 旧档链路 | **67** | `#92` `japanese-daruma-otoshi` ～ `#158` `lantern` |
| **合计** | `packages/core/src/daily-scenes.ts` (`builtInScenes`) 全集 | **158** | **100% 零遗漏覆盖** |


---

## 六、2026-11-30 修复落地记录与核查清单回执

### 6.1 文化关联与来源核查说明（按 `docs/scene-provenance.md` 第 1、6 节）
- **文化主张影响判断**：本次变更全部属于 **iPhone 触控命中容差（`createTouchTarget` `22px`）、落点半径下限、前景遮挡裕度、已有按钮显式可见性（解除误替换 `"辅助"`）、已有签文/提示防 CSS 裁切（`data-notice="true"`）、浮标箭头方向补齐及旧档重开路由** 的纯技术交互与布局适配。
- **零文化主张变动**：未新增、删改或外推任何器物造型、文化归属（`traditionSlug` / `PRODUCT_ORIGINAL`）、操作寓意、步骤数量或多语言文案字面量；各场景的文化来源核查继续沿用 [2026-10-19 全场景文化核查](2026-10-19-scene-culture-audit.md) 及对应单场景研究记录。

### 6.2 共享基元与宿主层修复汇总（7 项根因级修复）
1. **显式动作按钮不再被改写为 `"辅助"`**：更新 `packages/scenes/src/scene-localization.ts`（`explicitAction` 识别 `.scene-step-action`、`.scene-toy-repeat`、`.scene-hanging-flick`、`*repeat*`、`*stop*`）与 `packages/app/src/style.css`（赋予 `44px` 高胶囊边框样式），彻底解除 `slavic-wreath`、`korean-bojagi-wrap`、`mizuhiki`、`phuang-malai`、`ema-votive-plaque`、`daruma-eye-painting`、`milagros`、`theravada-water` 及玩具重玩按钮的盲猜/软死锁问题。
2. **关键 `.scene-hint` 防 `1×1 px` 裁切**：在 `packages/app/src/style.css` 为 `.scene-hint[data-notice='true']` 增加豁免规则，恢复 **`omikuji` 100% 丢失的签文提醒**、`tibetan-wheel` 反向纠错提示、`woodfish` 满 12 次收尾说明及全部 13 个连续赏玩场景的收尾引导（同时不覆盖 3D 浮标文案）。
3. **多行底部托盘自适应高度**：在 `packages/app/src/style.css`（`[data-stable-stage]`）为含 `.scene-craft-choices`（`milagros`）和 `.scene-sansi-keys`（`malawi-sansi`）的舞台动态放宽 `--scene-tray-space` 至 `152px` / `192px`，消除双排控件裁切与按钮重叠。
4. **`createCloseInspection` 接入 `22px` 触控容差**：更新 `packages/scenes/src/close-inspection.ts`，将首步 `拿近看看` 从 `0px` 裸射线升级为 `createTouchTarget(22px)`，一次性修复 `pucara-rooftop-bulls`（双牛间隙 100% 射空）、`furin-wind-chime`（`0.73px` 细吊绳）、`korean-sotdae`（`4.5px` 细杆）、`japanese-hamaya`（`5.4px` 箭杆）、`chinese-ruyi-scepter` 等全部 16 个近看场景的首步点选。
5. **`createPosePlacement` 消除芝诺缩圈、短位移坍缩与容器口沿误拒**：更新 `packages/scenes/src/pose-placement.ts`，将基准跨度锁定至步骤初始姿态（消除中途 `release()` 重抓缩圈），在有效拖拽后为短位移步骤提供 `12.5px`（直径 `25px`）吸附半径保底（修复 `tamagushi-offering` `1.69px`、`daruma-eye-painting` `4.49px`、`tibetan-water-bowls` `4.6px`、`tibetan-khata-greeting` `7.7px` 等），并将偏移指尖的前景遮挡容差放宽至 `0.42m` 以容纳礼盒/篮筐前唇（接触锚点仍保持 `0.08m` 严格遮挡校验）。
6. **矮画布 3D 浮标收窄**：更新 `packages/scene-runtime/src/cue-placard.ts`，在视口高度 `< 280px`（iPhone SE / mini / Pro）时将浮标最大宽度由 `248px` 收窄至 `212px`、安全间距优化至 `52px`。
7. **木鱼拇指连敲防吞与旧档重开修复**：将 `packages/app/src/woodfish-input.ts` 点击允许微移由 `8px` 放宽至 iOS 标准 `12px`；修复 `packages/app/src/ritual.tsx` 旧版 `lantern` 完成页「从头体验」按钮静默失效问题。

### 6.3 场景级专项修复覆盖面（共直接修改 83 个场景目录 + 共享基元惠及 20+ 场景）
- **正式可见仪式专项修复（51 个场景目录，`F01`–`F06`）**：
  - 显式步骤/收尾按钮与签文/提示可见性：`slavic-wreath`、`korean-bojagi-wrap`、`mizuhiki`、`phuang-malai`、`ema-votive-plaque`、`daruma-eye-painting`（含修复毛笔自遮挡眼睛）、`milagros`、`omikuji`、`tibetan-wheel`。
  - 微型/镂空/物理下垂目标 `22px` 热区升级：`bonfim-ribbon`（含 Rapier 重力下垂动态锚点同步）、`lao-baci-wrist`、`finnish-virpominen`、`yusheng-lohei`、`kitano-nadeushi`（含牛额手部联检）、`mongolian-ovoo`、`sternsinger-house-blessing`、`bulgarian-survakane`、`greek-vasilopita`（含糕块与铲子联检）、`japanese-kumade`、`horseshoe-doorway-luck`、`neapolitan-cornicello`、`romanian-martisor`（含固定 3 圆点不跳变）、`turkish-nazar-bead`（含固定 3 圆点不跳变）、`chinowa-kuguri`（含环内圆孔起手）、`floating-lantern-loy-krathong`（全花朵/全船体可点）、`aland-votive-ship`、`basque-sunflower`、`st-brigids-cross`（含顶环与中心双锚点挂接）、`polish-blessing-basket`、`omamori-cycle`（含挂绳顶环双锚点）、`votive-candle-catholic`、`clootie-well-rag`、`scottish-first-footing`、`alasita-miniature-house`、`shichigosan-chitose-ame`（含上边缘越顶容错）、`tibetan-water-bowls`、`kagami-biraki-sake`、`rosh-hashanah-apple-honey`、`tibetan-khata-greeting`、`tamagushi-offering`、`vietnamese-five-fruit-tray`、`kagami-mochi-offering`、`polish-oplatek-sharing`、`lam-tsuen-wishing-tree`。
  - 方向/窄走廊/遮挡/时序专项修正：`udo-undama`（支持朝右侧龟石方向直投/斜投）、`shinto-torii`（修正鞠躬箭头朝下 `[0, 1]`）、`italian-ex-voto` & `diya-oil-lamp`（`PathSweep` 走廊与终点容差翻倍）、`brat-bride-cloth`（画布内松手保留已抹平进度）、`persian-esfand` & `greek-new-year-pomegranate`（恢复手动完成时的完整自然动画时长）、`chinese-incense`（香炉前腹防误挡）、`zeniarai-coin-washing`（水面透明度 `0.45` 解除水下杓斗遮挡）、`sorbian-painted-egg`（首步 `12px` 防瞬跳）、`navruz-sumalak`（木铲长柄可抓 + 放宽收圈容差）、`tibetan-prayer-flags`（消除中途松手缩圈）、`tanzaku-tanabata`（修复轻点拾取穿托盘）。
- **库存隐藏场景专项修复（32 个场景目录，`F07`–`F08`）**：
  - `czech-bead-star`、`bai-indigo-cloth`、`japanese-daruma-otoshi`、`scottish-plunge-churn`、`japanese-shishi-odoshi`、`german-jumping-jack`、`french-petanque`、`valencian-folding-fan`、`indian-charkha`、`german-nutcracker`、`chinese-shadow-puppet`、`malawi-sansi`、`dalarna-wooden-horse`、`breton-banner`、`finnish-birch-basket`、`fijian-woven-fan`、`chinese-woodblock-print`、`uzbek-clay-bowl`、`minangkabau-spinning-top`、`hongsheng-red-string`、`theravada-water`（修正倾水壶嘴前倾方向与合十显式按钮），以及 `irish-bodhran`、`spanish-castanets`、`finnish-kantele`、`estonian-village-swing`、`czech-wooden-ratchet`、`puerto-rican-guiro`、`chinese-rattle-drum`、`chinese-diabolo`、`korean-yutnori`、`vietnamese-bamboo-dragonfly`、`indonesian-angklung` 收尾提示可见性与热区增强。
