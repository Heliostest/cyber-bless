# 浮彩成笺 / Turkish Ebru paper

## 2026-12-13 产品器物造型

浮彩梳的木柄从连接处渐细，掌端略鼓并收圆。梳背与九枚金属针继续沿原路径梳过颜料。

本次调整限于产品造型，保留原操作和存档。见[来源卡](../../../../content/traditions/turkish-ebru.md)与[本轮器形核查](../../../../docs/research/2026-12-13-forms-b.md)。

## 2026-12-12 器物显示

铜色槽框与木梳分别映光，浮彩表面添柔和光带，转印纸保留原图与细纤维。这些调整只涉及产品美术。文化说明与读取状态沿用[来源卡](../../../../content/traditions/turkish-ebru.md)及[逐场核查](../../../../docs/research/2026-10-20-scene-narratives-c.md#turkish-ebru-paper)。见[本组实现与验证](../../../../docs/research/2026-12-12-subjects-2.md)。

## 2026-11-26 纸张光学与薄纸边优化

将白纸顶面（`ebru-paper-blank`）、接触前底面（`ebru-paper-print`）与转印后画纸面（共享既有 `pigment` 纹理）统一接入共享片状纸张光学（`ritual-optics` `layout: 'sheet'`，UV 锚定双尺度纸浆/纸牙微法线、细密纤维与 Komorebi 高光收敛），配克制的纸面边缘柔色，消除 `p0`/`p1` 白纸阶段 `#FFFFFF` 过曝，并让揭起后的浮彩纹样自然融入哑光纸纹。将原顶边中央厚白砖（`0.82 × 0.042 × 0.14`）改建为随纸面实时形变的四边连续薄纸切边（`ebru-paper-edge`），并在卷纸态与揭起态补充克制的纸角微垂与轻柔弧度（平铺水面接触态 `p1` 及所有拾取/静看锚点保持不变）。铜盘、木梳、承载液 `water` 光学、浮彩转印机制、三步交互、文案、来源绑定（`turkish-ebru`）、技术 ID、引擎版本与存档兼容性均保持不变；本次仅优化既有纸张部件的产品美术表现，未新增传统纸种、工艺步骤或寓意主张，文化边界沿用本 README 既有核查记录，未重读外链。

## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 当前产品收尾（2026-10-31）

进入独立的末尾静看／静候段后，使用柔和光泽变化（`glow`）；共享收尾不额外移动或转动目标，固定器物仍留在安放处。该段累计活动时间为3秒，减少动态为0.6秒并关闭共享收尾的位移／旋转；进度结束自动完成，无须再点物件或辅助按钮。前面的真实操作和既有动作动画不包含在这3秒内。

本场目标：`print`。

独立模块若提供原生写愿表单，输入框获得焦点、IME组合输入或存在非空白未提交草稿时暂停自动计时，保留文字；明确提交仍沿用原保存路径。App继续在动作完成后提供可选祈愿，不把文字输入变成完成门槛。

暂停、失焦或页面隐藏时不计时；退出销毁不补发完成。恢复到原末尾静看检查点会重新播放收尾，已完成存档不重复奖励；尚未完成的物件操作保持原验收。

来源继续使用 `turkish-ebru`，文化支持范围不变。3秒、0.6秒、柔光、轻摆、轻浮及自动结算均为产品表现，不是传统期限、仪式动作或功效。较早记录中的“再点静看／静听／静立”及以该点按结算的说明不再是当前完成条件。现有文化事实、外链读取状态、技术ID、引擎版本与存档格式保持；逐场范围与验证边界见[自动收尾集中记录](../../../../docs/research/2026-10-31-automatic-quiet-endings.md)。

## 2026-10-24 交互审阅

已按实际器物、步骤、可持续性与触屏验收逐项审阅。保留有实际用途的阶段，不因总数是三而增删传统动作；本轮手势容错与放手采样属于产品输入安排。器物身份、文化归属与传统主张没有增加。

逐场发现、处理、来源边界与验证见[本轮 C 组记录](../../../../docs/research/2026-10-24-scene-interaction-review-c.md#逐场记录)。

An original contemporary public craft appreciation: a shallow copper tray, floating teal/coral/ochre pigment, a wooden comb with nine metal pins, and a flexible sheet. There is no miniature table or display board. This is an abbreviated appreciation of paper marbling, not a religious ceremony, complete craft lesson, or claim of efficacy.

## Source and original interpretation

The [source card](../../../../content/traditions/turkish-ebru.md) and [2026-10-19 source audit](../../../../docs/research/2026-10-19-scene-culture-audit-c.md) record the read Ebru section of the Turkish culture ministry's French information page, supporting pigment on prepared liquid and transfer to paper. The UNESCO entry could not be re-read on that date because of human verification; its index is not treated as a newly read primary text. The procedural palette and flow field here are original. No source photographs, traditional motifs, music, or third-party assets are copied. The public craft has its own `turkish-ebru` tradition card.

## Physical interaction and checkpoints

0. Drag the actual wooden comb grip right. Its pins move through the liquid while a bounded inverse flow field deforms the floating pigment. Accepted settling clears the comb and lays the blank sheet onto the liquid.
1. Grab any visible part of the paper and pull upward. The authored peel starts at the near edge while the far strip remains in contact during the early pull. The sheet reveals its printed underside as it lifts. This forgiving pickup area is a product interaction choice.
2. Tap the printed paper to quietly observe, or explicitly submit an optional wish.
3. Completed pose.

The paper and floating pattern use identical UV coordinates and one shared procedural texture. The underside remains blank until full contact. At contact its immutable blank material is replaced with the immutable mapped material; this is compatible with the host's cached soft-toon materials. The covered water layer is omitted at contact to prevent coplanar depth conflict. The blank upper face and printed underside retain opposite culling, so the pattern is exposed by the sheet's actual geometry.

The prepared paper curl, comb flow, and peel are authored geometric approximations. They do not simulate fluid viscosity, pigment chemistry, capillary absorption, or exact paper inextensibility. Sound is restrained original feedback, not a traditional composition.

## Capture contract

| Checkpoint | Mesh | Local cue anchor | Screen gesture |
| --- | --- | --- | --- |
| 0 | `ebru-comb-grip` | `[0, 0, 0.09]` | `[60, 0]` |
| 1 | `ebru-paper-blank` | initially `[0, 0.45, 0.7125]`, follows sheet UV `[.5,.125]` | `[0, -60]` |
| 2 | `ebru-paper-print` | `[0, 1.6, 0.28]` | tap |

The mesh vertices of the sheet are deformed in subject coordinates; its final quiet anchor therefore uses the raised sheet coordinates. Subject group: `ebru-subject`. Floating pigment: `ebru-floating-pattern`. Blank paper top: `ebru-paper-blank`. Paper underside: `ebru-paper-print`. Moving tool: `ebru-comb`.

Each cue hits the nearest opaque rendered surface at 284×390, 350×408, and 1280×600. The peel cue is inset onto exposed paper, away from the front rim. Pickup accepts either rendered paper face or the existing small paper-edge mesh, rather than only the .82-unit central edge strip. It does not add invisible geometry or reach through the tray rim or another opaque object. A deliberate drag needs actual movement and at least 40px along the intended axis; 60px reaches the authored pose. Wrong starts, too-short drags, clear reverse, pure cross-axis, returned-to-start, cancelled and multitouch inputs do not advance. Longer same-direction drags, gentle diagonals and 10–20px corrections remain valid. A native 44px action button supports Enter/Space.

## Lifecycle and verification

Checkpoints 0–3 and returning visits restore silently. Progress commits only after settling; reduced motion produces identical final geometry. Pauses freeze accepted transitions, while blur/cancel/lost capture discard partial input. Callback reentry is guarded, including input injected outside the hit layer and pause/resume boundaries during preparation. A callback lifecycle version also suppresses stale sound, haptic and completion continuations when the host synchronously pauses/resumes or blurs/refocuses. Quiet observation and returning visits never save wish drafts; explicit submission trims and saves once. A committed wish still reports progress atomically after a host pause, while stale feedback is suppressed. Both immutable underside materials, the shared texture, geometry, UI, cues, listeners, feedback, lights and renderer are disposed exactly once.

Run `npm run test -w @wbr/scenes -- src/turkish-ebru-paper/scene.test.ts`. The tests retain real Three geometry, raycasting, interaction cues, the actual wish form, and an explicit real soft-toon adapter regression; only GPU rendering is substituted. They include six pickup points over three viewport sizes, following the grab before release, and rejecting the rim and an opaque blocker. `node scripts/verify-ebru-paper-pickup.mjs` checks the actual scene-review App with mouse and native Chrome touch on the running development server. See the [pickup repair record](../../../../docs/research/2026-10-19-ebru-paper-pickup.md) for the verification and source boundaries.

## 2026-10-20 介绍扩充核查

适用场景：`turkish-ebru-paper`；最终来源：`turkish-ebru`。

当前物件与动作：梳具右移显彩纹、自动落纸、近边揭纸转印、静看。

文化说明范围：土耳其纸艺、书籍装饰、师徒经验与当代交流。

简化边界：预制液面与颜料、自动贴纸、即时固色和留言为产品，不是配方教学。

完整来源、访问状态、年代限定和不能外推的范围见[本轮逐项核查](../../../../docs/research/2026-10-20-scene-narratives-c.md#turkish-ebru-paper)。用户介绍集中维护于 `packages/core/src/scene-narratives/c.ts`，此处不复制正文。


## 2026-10-23 共享方向容错

共享方向判定支持同向长拖、合理斜拖与10–20px的小幅纠正，到位后继续同向拖不会丢失成功资格；明显反向、退回起点、取消及多指仍不提交。保留本模块的真实起点、动作与主动结束／留言流程。仅调整产品技术容错，未改变器物、文化主张、动作顺序、来源归属、技术 ID 或存档。验证与文化影响边界见[本轮修复记录](../../../../docs/research/2026-10-23-scene-interaction-fixes.md)。


## 2026-10-28 材质光效接入

仅揭纸后露出的浴液接入轻量受光水材质；浮彩覆盖、纸与印纹保持原样。 仅调整已审查部件的技术光学表现，器物、材料身份、动作、文案、来源、技术 ID 与存档不变；文化边界沿用本 README 既有核查及[逐场材质审查](../../../../docs/research/2026-10-28-material-lighting-audit.md)，不新增传统主张。实现与验证见[集中记录](../../../../docs/research/2026-10-28-ritual-optics-integration.md)。


## 2026-11-04 调试台水体渲染

浮彩承载液显式排除共享 Toon Water 清水调试选项，颜料纹样保持原样，不因既有通用水光学参数而改成清水。器形、材料身份、动作、文化主张、来源、技术 ID 与存档保持；文化核查沿用本 README 既有记录。[水体清单、技术来源与验证](../../../../docs/research/2026-11-04-toon-water.md)。

## 2026-11-28 画槽胶液弯月面与梳齿／揭纸微幅波动升级

将铜盘画槽内的承载液面（`ebru-liquid-meniscus`）升级为带四壁毛细弯月面与粘稠柔光的动态液面（继续保持 `waterRendering = false`，不触碰纸张光学、薄纸边与共享浮彩转印机制）；在静候、画梳划过、覆纸贴合与近边轻揭阶段呈现柔和的胶液微幅波动、梳齿尾迹涟漪与揭纸线余波，减少动态与检查点恢复时复原平整基线。上述液面与互动波纹属产品美术与实时交互反馈优化，不新增传统工艺配方、宗教规制或功效承诺；既有 `turkish-ebru` 来源核查、文案、动作、技术 ID、引擎版本与存档兼容性保持不变，外链未重读。
