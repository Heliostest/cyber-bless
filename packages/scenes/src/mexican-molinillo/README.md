# 木旋起沫

## 2026-12-13 产品器物造型

陶杯的腹壁、杯口和内底连成弧面。木搅具的头部加圆，挡圈边缘略收，活动环仍留原有间距。

本次调整限于产品造型，保留原操作和存档。见[来源卡](../../../../content/traditions/molinillo-chocolate-craft.md)与[本轮器形核查](../../../../docs/research/2026-12-13-forms-b.md)。

## 2026-12-12 器物显示

陶杯从杯足至杯沿渐亮，木柄顺轴显纹，木环和巧克力液面的光泽各异。这些调整只涉及产品美术。文化说明与读取状态沿用[来源卡](../../../../content/traditions/molinillo-chocolate-craft.md)及[逐场核查](../../../../docs/research/2026-10-20-scene-narratives-b.md#mexican-molinillo)。见[本组实现与验证](../../../../docs/research/2026-12-12-subjects-2.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 2026-10-24 交互审阅

已按实际器物、步骤、可持续性与触屏验收逐项审阅。保留有实际用途的阶段，不因总数是三而增删传统动作；本轮手势容错与放手采样属于产品输入安排。器物身份、文化归属与传统主张没有增加。

逐场发现、处理、来源边界与验证见[本轮 C 组记录](../../../../docs/research/2026-10-24-scene-interaction-review-c.md#逐场记录)。

`mexican-molinillo` / `molinillo-chocolate-craft` is an original wooden chocolate-whisk appreciation scene. The source rationale and cultural boundaries are in `content/traditions/molinillo-chocolate-craft.md`.

Three direct-material gestures: lower the handle 60 screen pixels, roll right 60 pixels, then left 60 pixels. The fluted head straddles the opaque chocolate surface; two loose rings rest on their collars and rotate with a lag relative to the shaft. Illustrative foam grows inside the cup. The cup remains fixed. No furniture, wish form, copied media, custom shaders, recipe, regional replica, or efficacy claim.

Immediate drag poses reset silently on invalid release, cancellation, pause or blur. Valid release settles within .85 seconds before reporting progress. Keyboard actions are equivalent; reduced motion snaps to the same endpoint. Checkpoints 0–3 restore silently. Sound is an optional quiet acceptance tone, not a recording of the utensil.

Real geometry/raycast tests cover partial immersion, grounded cup, collar contact, bounded foam, alternating rotations, cancellation, full camera bounds, input ownership, reentrant host callbacks, pause/restore and once-only disposal. Browser evidence lives in ignored `artifacts/mexican-molinillo/`.

## 2026-10-20 介绍扩充核查

当前简介已补充地域、文化语境及有据的历史节点，保留来源 `molinillo-chocolate-craft`。核查范围：墨西哥厨房用途、双掌转柄、靠近液面起泡原理和十九世纪晚期实物。

边界：不采用有争论的前西班牙起源断言；环数不代表统一地方类型，两次短拖泡沫为示意而非配方。

来源正文的完整链接、实际阅读位置、访问状态及产品简化见[B 组逐项记录](../../../../docs/research/2026-10-20-scene-narratives-b.md#mexican-molinillo)与[来源卡](../../../../content/traditions/molinillo-chocolate-craft.md)。本节不更改现有交互；用户介绍集中维护于 `packages/core/src/scene-narratives/b.ts`。


## 2026-10-23 共享方向容错

共享方向判定支持同向长拖、合理斜拖与10–20px的小幅纠正，到位后继续同向拖不会丢失成功资格；明显反向、退回起点、取消及多指仍不提交。保留本模块的真实起点、动作与主动结束／留言流程。仅调整产品技术容错，未改变器物、文化主张、动作顺序、来源归属、技术 ID 或存档。验证与文化影响边界见[本轮修复记录](../../../../docs/research/2026-10-23-scene-interaction-fixes.md)。


## 2026-10-26 空间跟手与到位完成

完整木旋器沿杯轴跟手浸入，到深度范围自动完成；后续双向搓转与泡沫增长保留。

这是产品输入与落稳机制调整；器物、文化语境、原先后与来源身份沿用已有核查，不新增传统步骤或效力主张。抓取偏移、单指归属、取消复原、暂停冻结与辅助按钮保留。已到位提交的指针尾事件不会再推动下一步；尚未到位取消会复原。最终逐场结论与验证范围见[C 组落地记录](../../../../docs/research/2026-10-26-spatial-placement-audit-c.md)。

## 2026-11-28 热可可器皿流体旋涡与浮沫起伏升级

在保留陶杯内不透明基础可可底面与全部器物几何边界的前提下，于液面接入 `@wbr/scene-runtime/vessel-liquid`（`'spiced-cocoa'` 预设，基于 `simplex-noise` 与二维弹簧阻尼器皿流体模型），并同步为浮沫泡圈补充随旋涡与波纹联动的柔和起伏；木制搅棒浸入与左右双向搓转时实时注入双向旋涡角速度、搅动波纹与弯月面微晃，检查点几何与减少动态保持确定性。上述液面弯月面、晃动与互动涟漪属产品美术与物理交互优化，不新增饮品配方、宗教礼法或功效主张；来源身份（`molinillo-chocolate-craft`）、文案、步骤、技术 ID、引擎版本与存档兼容性不变，沿用本 README 既有核查记录，外链未重读。
