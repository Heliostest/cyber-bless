# 木陀轻转

## 2026-12-13 器物轮廓

木陀肩部的曲面过渡更平滑，轴柄在根部和顶帽之间收出一段窄腰，嵌线保留原有高度。本场保留产品原创分类。见[造型与来源核查](../../../../docs/research/2026-12-13-forms-c.md)。

## 2026-12-12 器物显示

陀螺沿旋转面加深木色与细木纹，突出腰线和浅色棉绳，底板保留直木纹。保留 `product-original`，本轮仅调整产品美术。见[本组核查](../../../../docs/research/2026-12-12-subjects-3.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 当前产品收尾（2026-10-31）

进入独立的末尾静看／静候段后，使用柔和光泽变化（`glow`）；共享收尾不额外移动或转动目标，固定器物仍留在安放处。该段累计活动时间为3秒，减少动态为0.6秒并关闭共享收尾的位移／旋转；进度结束自动完成，无须再点物件或辅助按钮。前面的真实操作和既有动作动画不包含在这3秒内。

本场目标：`rotor`。

独立模块若提供原生写愿表单，输入框获得焦点、IME组合输入或存在非空白未提交草稿时暂停自动计时，保留文字；明确提交仍沿用原保存路径。App继续在动作完成后提供可选祈愿，不把文字输入变成完成门槛。

暂停、失焦或页面隐藏时不计时；退出销毁不补发完成。恢复到原末尾静看检查点会重新播放收尾，已完成存档不重复奖励；尚未完成的物件操作保持原验收。

来源仍为 `product-original`，不新建传统卡。3秒、0.6秒、柔光、轻摆、轻浮及自动结算均为产品表现，不是传统期限、仪式动作或功效。较早记录中的“再点静看／静听／静立”及以该点按结算的说明不再是当前完成条件。现有文化事实、外链读取状态、技术ID、引擎版本与存档格式保持；逐场范围与验证边界见[自动收尾集中记录](../../../../docs/research/2026-10-31-automatic-quiet-endings.md)。

## 2026-10-24 交互审阅

已按实际器物、步骤、可持续性与触屏验收逐项审阅。保留有实际用途的阶段，不因总数是三而增删传统动作；本轮手势容错与放手采样属于产品输入安排。器物身份、文化归属与传统主张没有增加。

逐场发现、处理、来源边界与验证见[本轮 C 组记录](../../../../docs/research/2026-10-24-scene-interaction-review-c.md#逐场记录)。

An original tabletop wooden-top toy: pull the wooden bead to unwind the cord, tap the cap to slow the top, then quietly look or submit an optional line. It has no regional or ritual provenance assignment.

## Provenance correction · 2026-10-19

- The former title and Minangkabau association combined the local editorial brief's suggested departure/return metaphor with an invented tabletop mechanism. [Traditional Settlement at Nagari Sijunjung](https://whc.unesco.org/en/tentativelists/6059/) describes settlement and matrilineal houses; it does not establish the top's mechanism or a homecoming meaning.
- Official Indonesian documentation does record regional gasiang games. That fact alone does not establish this model's board-mounted pull-bead choreography or its former departure/return narrative. Evidence and reading limits are recorded in [the source review](../../../../docs/research/2026-10-19-yeondeunghoe-spinning-top.md).
- The scene now uses `PRODUCT_ORIGINAL`; the app catalog has no `traditionSlug`. No other culture is substituted. `minangkabau-spinning-top`, `minangkabau-spinning-top@1` and the factory export keep their legacy names for record and engine compatibility.

## Pointer choreography

1. Checkpoint 0: press visible opaque mesh `top-pull-bead`, move it toward visible opaque mesh `top-pull-anchor` on the board, and release over the anchor. At least one pointer move with more than eight pixels of travel is required. The cotton cord follows the bead, coils unwind, and the top starts rotating around its vertical spindle.
2. Checkpoint 1: press and release `top-cap` without more than twelve pixels of travel. The top decelerates and settles on its board contact point.
3. Checkpoint 2: tap `top-cap` quietly, or explicitly submit the optional wish form. A quiet tap discards the draft. Returning visits have no writer and create no new wish.

The auxiliary button runs the same acceptance and completion paths. Pointer starts and releases require the nearest visible opaque mesh to be the intended object; another opaque surface blocks the gesture. During a drop only the held bead and its moving cord are excluded. Progress is exactly 0 → 1 → 2 → 3. Reduced motion settles each accepted operation immediately, with no continuing spin or wobble. Pause and blur cancel unfinished input and freeze accepted animation.

## 2026-10-20 介绍扩充

“了解这个仪式”补充木陀、棉绳、木珠与起转、停下的关系，将短暂停留的意义留给体验者。文案在 [`scene-narratives/original.ts`](../../../core/src/scene-narratives/original.ts) 维护；没有新增米南加保、返乡或古老起源主张，来源分类仍为 `product-original`。实际呈现和边界见[本轮研究](../../../../docs/research/2026-10-20-scene-narratives-original.md#六个产品原创场景)。未改交互或结束条件。

## Validation

`npm run test -w @wbr/scenes -- src/minangkabau-spinning-top/scene.test.ts`

The 25 tests preserve real Three geometry, whole-scene occlusion raycasts and projected DOM cues, mocking only GPU rendering. They exercise 320/390/1280px framing, pointer ownership, invalid start/drop, cancellation, pause/blur, explicit wishes, silent restore, reduced motion and disposal. Six added regressions first failed on a real opaque occluder in front of the source or release target, then passed with nearest-surface validation. Root handles application integration, full-suite/build/mobile and actual browser review.


## 2026-10-26 空间跟手与到位完成

木拉珠与棉绳联动到板上锚点自动拉绳起转；点帽停转与静看保留。

这是产品输入与落稳机制调整；器物、文化语境、原先后与来源身份沿用已有核查，不新增传统步骤或效力主张。抓取偏移、单指归属、取消复原、暂停冻结与辅助按钮保留。已到位提交的指针尾事件不会再推动下一步；尚未到位取消会复原。最终逐场结论与验证范围见[C 组落地记录](../../../../docs/research/2026-10-26-spatial-placement-audit-c.md)。

## 2026-11-22 螺旋棉绳、陀肩避让与 Rapier 退绳回落

针对棉绳视觉与退绳动作作技术升级，保持原棉绳半径 `0.021`、刚体木陀与拉珠轨迹、镜头、三步手势、文案与 `product-original` 归属不变：6 圈轴绕改为连续螺旋棉绳（随退绳平滑缩减绘制段数并随轴转动），绳身与绕线接入 `cord` 表面细纹及双股截面，木珠接点增加绳结领圈；修正原实现中棉绳斜穿木陀肩部的问题。非减少动态激活态复用 `@wbr/scene-runtime/rapier-soft-body` 驱动 25 粒子软绳（构造不加载 WASM；受木板／陀身近似刚体碰撞与显式陀廓／桌面／木珠间隙保护约束），在拉绳末段解钉内端实现脱轴甩落与板面静置；木陀旋转与拉珠轨迹仍为既有引导路径，并非刚体扭矩或摩擦发声仿真。减少动态不加载 WASM，直接使用稳定的解析垂顺与板面静置曲线。未新增地域或传统主张，文化边界沿用本 README 既有 `product-original` 核查记录。
