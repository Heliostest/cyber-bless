# 铜碗拾暖 / Purepecha copper bowl

## 2026-12-13 器物轮廓

把铜碗平底到碗腹的曲线稍向里收，以短圆弧连接口沿两侧，保留原来分布的锤痕。这些形体细节属于应用造型，沿用既有来源和操作。见[造型与来源核查](../../../../docs/research/2026-12-13-forms-c.md)。

## 2026-12-12 器物显示

铜碗沿既有锤纹反出暖色明暗，口沿提亮，碗足压暗。保留擦拭色差，冷绿毡座衬托暖铜。仅调整产品美术，文化说明与外链读取状态沿用原记录。见[本组核查](../../../../docs/research/2026-12-12-subjects-3.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 当前产品收尾（2026-10-31）

进入独立的末尾静看／静候段后，使用柔和光泽变化（`glow`）；共享收尾不额外移动或转动目标，固定器物仍留在安放处。该段累计活动时间为3秒，减少动态为0.6秒并关闭共享收尾的位移／旋转；进度结束自动完成，无须再点物件或辅助按钮。前面的真实操作和既有动作动画不包含在这3秒内。

本场目标：`bowl`。

独立模块若提供原生写愿表单，输入框获得焦点、IME组合输入或存在非空白未提交草稿时暂停自动计时，保留文字；明确提交仍沿用原保存路径。App继续在动作完成后提供可选祈愿，不把文字输入变成完成门槛。

暂停、失焦或页面隐藏时不计时；退出销毁不补发完成。恢复到原末尾静看检查点会重新播放收尾，已完成存档不重复奖励；尚未完成的物件操作保持原验收。

来源继续使用 `santa-clara-copper-craft`，文化支持范围不变。3秒、0.6秒、柔光、轻摆、轻浮及自动结算均为产品表现，不是传统期限、仪式动作或功效。较早记录中的“再点静看／静听／静立”及以该点按结算的说明不再是当前完成条件。现有文化事实、外链读取状态、技术ID、引擎版本与存档格式保持；逐场范围与验证边界见[自动收尾集中记录](../../../../docs/research/2026-10-31-automatic-quiet-endings.md)。

## 2026-10-24 交互审阅

已按实际器物、步骤、可持续性与触屏验收逐项审阅。保留有实际用途的阶段，不因总数是三而增删传统动作；本轮手势容错与放手采样属于产品输入安排。器物身份、文化归属与传统主张没有增加。

逐场发现、处理、来源边界与验证见[本轮 C 组记录](../../../../docs/research/2026-10-24-scene-interaction-review-c.md#逐场记录)。

## 2026-10-19 来源核查修正

现关联改为直接对应器物、工艺或节庆行为的专卡。原地区或宗教总卡不足以单独证明本场景的文化来源；具体证据及产品动作边界见下方审阅记录。

当前来源：`content/traditions/santa-clara-copper-craft.md`。核查依据与原关联的问题见[全场景来源审阅](../../../../docs/research/2026-10-19-scene-culture-audit.md)。


An original contemporary workshop appreciation scene for public copper craft associated with Santa Clara del Cobre, Michoacán. It uses the `santa-clara-copper-craft` source card, grade C, and the shared veranda environment. The card says sensitivity 低至中; the runtime accepts only 低/中/高, so this module conservatively uses 中. Gestures: `['drag']`. Entry point: `createPurepechaCopperBowl` (also exported as `create`).

This is an invented small everyday bowl and a short appreciation exercise, not a ritual vessel, altar, memorial offering, cargo ceremony, afterlife practice, or reproduction of an identifiable artisan's work. No ritual efficacy, sacred motifs, community authority, or craft certification is claimed. The experience has no wish form and never calls `saveWish`.

## Source review

Reviewed 2026-10-13:

- Local `content/traditions/purepecha.md` and its adjacent JPG. The JPG depicts the Janitzio Noche de Muertos memorial vigil, including flowers and candles. It supplies cultural-boundary context only; it is not a copper bowl or a craft workshop reference, and none of that memorial imagery is reproduced.
- [Instituto Nacional de Antropología e Historia: Santa Clara del Cobre](https://lugares.inah.gob.mx/es/node/4804), readable primary source. It documents copper working in the locality before Spanish occupation, current public workshop demonstrations, and the display and sale of copper folk art. These facts ground the public craft setting; the bowl's shape, subdued hammer texture, pad, support and interaction are original design decisions. The source also discusses local religious and cargo institutions, which are outside this scene's scope. No source photographs or designs are imported.
- [Secretaría de Educación Pública: Artesanos de Santa Clara del Cobre, Michoacán](https://www.gob.mx/sep/acciones-y-programas/artesanos-de-santa-clara-del-cobre-michoacan?state=published), attempted but returned HTTP 403. It remains an unavailable lead, not evidence used for visual or factual claims.

## Object and interaction

1. Drag the actual soft polishing pad onto the visible bowl wall. The pad makes a short wipe on the exterior, then returns to its fabric rest. The copper warms slightly in color.
2. Drag the bowl by its exposed wall or rolled rim onto the right-hand felt cradle.
3. Tap the bowl to quietly finish the appreciation exercise. Completion fires once; the native auxiliary button uses the same guarded path.

The bowl is one closed lathe-generated mathematical cross-section: flat underside, thick floor, curved outer wall, inner concavity and an open mouth. The lathe is a geometry construction technique, not a claim about how local craftspeople make their work. Shallow hammer depressions deform the shell vertices rather than floating as dots above it. The rolled lip intersects the shell. Mesh `toonSurface` hints retain restrained copper metalness and roughness in the shared `toon-soft` render style.

The work felt, wood base, display felt and pad rest physically meet the tabletop. The finished bowl's underside meets the display felt. Pad stitches and folded edge remain children of the pad assembly during dragging and cancellation.

## Integration anchors and poses

| Role | Mesh or group | Anchor / pose |
| --- | --- | --- |
| First source | `copper-polishing-pad` | Mesh center; local to pad group `[0, .045, 0]` |
| First destination | `copper-bowl-shell` | Bowl local `[0, .43, .705]`, on the front exterior |
| Second source / finish tap | `copper-bowl-shell`, also accepts real `copper-rolled-lip` | Same exterior cue anchor; never the empty mouth center |
| Second destination | `copper-display-felt` | World mesh center `[.94, .855, -.12]` |
| Complete bowl group | `copper-bowl` | Home `[-.63, .745, -.12]`; displayed `[.94, .87, -.12]`; zero rotation |
| Complete pad group | `copper-pad-group` | Home `[-1.25, .74, .66]`; zero rotation |
| Pad contact during wipe | `copper-pad-group` | Bowl local `[0, .43, .708]`, rotation x `2.075`; its thickness extends outside the bowl |

All source and drop decisions use the first visible opaque scene mesh. Drops exclude the held assembly. Invalid or obscured targets, wrong sources, tiny drags, extra pointers, pointer cancellation, lost capture, blur and host inactivity cannot commit progress. Cancelled drags restore the complete assemblies. Accepted motion pauses while inactive. Reduced motion settles immediately. Restoration never emits progress, haptics, wishes, or completion.

## Verification

`npm test --workspace=@wbr/scenes -- src/purepecha-copper-bowl/scene.test.ts`

25 focused tests pass. Initial TDD RED was the real missing startup action against a minimal stub. A further physical-contact RED caught the initial pad orientation pushing its thickness toward the shell; the repaired positive tilt and contact point pass. Tests retain real Three geometry, raycasts, cues, pointer lifecycle and DOM; only WebGL/debug rendering is replaced at the renderer boundary. Covered: the three checkpoints, native action parity, no wish form, silent restoration, foreground blockers, invalid movement, cancellation of full groups, inactivity and reentrancy, camera-safe first-hit anchors at 320/390/1280 pixels, concavity and thickness, resting support, integral rim, polish contact and disposal.

GPU appearance, shared registration, full-suite integration, browser screenshots and mobile builds remain with the parent integration task. This module does not edit shared environment assets.

## 2026-10-20 介绍扩充核查

适用场景：`purepecha-copper-bowl`；最终来源：`santa-clara-copper-craft`。

当前物件与动作：软布擦铜碗、移到毡座、静看锤纹和卷边。

文化说明范围：米却肯Santa Clara地方铜业与日用容器；非普雷佩查宗教仪式。

简化边界：擦拭、毡座和铜色变化为欣赏片段，没有展示熔炼锤锻。

完整来源、访问状态、年代限定和不能外推的范围见[本轮逐项核查](../../../../docs/research/2026-10-20-scene-narratives-c.md#purepecha-copper-bowl)。用户介绍集中维护于 `packages/core/src/scene-narratives/c.ts`，此处不复制正文。


## 2026-10-26 空间跟手与到位完成

软布工作面到铜碗外壁开始原短擦、整碗底到毡座自动落稳，静看保留。

这是产品输入与落稳机制调整；器物、文化语境、原先后与来源身份沿用已有核查，不新增传统步骤或效力主张。抓取偏移、单指归属、取消复原、暂停冻结与辅助按钮保留。已到位提交的指针尾事件不会再推动下一步；尚未到位取消会复原。最终逐场结论与验证范围见[C 组落地记录](../../../../docs/research/2026-10-26-spatial-placement-audit-c.md)。
