# 木柶行棋

## 2026-12-22 掷数提示

按平面朝上的根数 0、1、2、3、4 取结果，依次前行 5、1、2、3、4 格。结果名通过场景词表随提示一起切换语言。中文在落面和步数之间标出结果名，韩文用本名，日文用片假名，英、西、葡、法文沿用罗马字。存档仍只记录棋位、落面、掷数和阶段。

中文采用一种有记载的动物译法。「羊」对应 걸 的解释有不同说法，见[来源卡](../../../../content/traditions/korean-yutnori.md)和[本轮语言核查](../../../../docs/research/2026-12-22-prompt-i18n.md)。

## 2026-12-13 产品器物造型

行棋的小棋子保留平底，外缘由宽脚向内收束，再向顶面的小圈展开。掷柶的四片木形未动。

本次调整限于产品造型，保留原操作和存档。见[来源卡](../../../../content/traditions/korean-yutnori.md)与[本轮器形核查](../../../../docs/research/2026-12-13-forms-b.md)。

## 2026-12-12 器物显示

木柶顺长轴加深木丝，原平面标志保持。布棋盘带浅绿织纹，棋子加蓝色亮面。这些调整只涉及产品美术。文化说明与读取状态沿用[来源卡](../../../../content/traditions/korean-yutnori.md)及[逐场核查](../../../../docs/research/2026-10-20-scene-narratives-b.md#korean-yutnori)。见[本组实现与验证](../../../../docs/research/2026-12-12-subjects-2.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


`korean-yutnori` is an original single-piece free-play scene based on public museum/educational descriptions of yutnori. Cultural sources and scope are in `content/traditions/korean-yutnori.md`.

Object drags gather four half-round wooden sticks, toss them, then move one blue token according to their visible landing faces. Each toss randomly samples the four faces: one to four flat faces up mean one to four steps; no flat faces up means five steps. The token stays on the board plane and follows the held pointer to the indicated destination. That destination counts the rolled steps around the 20-station outer loop, retaining position between rounds and wrapping around the loop. Arrival settles automatically; remaining finger motion cannot start another turn. After moving, the user may toss again or choose “结束仪式” to finish. The cloth board has 29 distinct stations and lies on a low woven playing mat. Stick bodies have real closed geometry, flat and curved faces, distinct end grain and original short marks. Every stick remains grounded at rest and clears its neighbors during flight.

This assisted free play allows another toss after every result. Traditional multiplayer yutnori grants an extra throw for yut or mo; this scene has no opponents, stacking, capture, shortcuts or victory condition. Random sampling does not model physical tossing or historical result probabilities. The set is an original design, with no divination or efficacy claim. No table, board stand, wish form or entry sound. Optional quiet settlement tone. Silent restoration, real material hit testing, callback/pointer ownership, cancellation, keyboard equivalence and disposal follow the accepted scene lifecycle. Evidence is retained in `artifacts/korean-yutnori/`.

## 2026-10-20 介绍扩充核查

当前简介已补充地域、文化语境及有据的历史节点，保留来源 `korean-yutnori`。核查范围：韩国新年至正月十五、四柶步数及重投、多年龄参与和过去胜方丰收信念。

边界：没有可靠起源年月；只一枚棋子，不含完整分队、拦截和胜负，不能把单次结果视作占断。

来源正文的完整链接、实际阅读位置、访问状态及产品简化见[B 组逐项记录](../../../../docs/research/2026-10-20-scene-narratives-b.md#korean-yutnori)与[来源卡](../../../../content/traditions/korean-yutnori.md)。本节不更改现有交互；用户介绍集中维护于 `packages/core/src/scene-narratives/b.ts`。


## 2026-10-23 共享方向容错

共享方向判定支持同向长拖、合理斜拖与10–20px的小幅纠正，到位后继续同向拖不会丢失成功资格；明显反向、退回起点、取消及多指仍不提交。保留本模块的真实起点、动作与主动结束／留言流程。仅调整产品技术容错，未改变器物、文化主张、动作顺序、来源归属、技术 ID 或存档。验证与文化影响边界见[本轮修复记录](../../../../docs/research/2026-10-23-scene-interaction-fixes.md)。

## 2026-10-26 棋子跟手到本轮落点

合拢与抛柶保留动作约束；仅将行棋从固定向上拖距改为棋子到达本次掷数对应的外圈格点。每次新结果重建目标，保留随机结果、累计位置、继续投掷、主动结束和旧variant存档。沿用既有规则来源，不新增传统游戏规则或概率主张；吸附和触屏容错是产品机制。验证见[空间交互审阅](../../../../docs/research/2026-10-26-spatial-placement-review.md)。

## 2026-11-26 四根木柶与苇草席面材质风格化升级

为四根半圆木柶接入沿局部长度轴 `axis: 'z'` 的风格化 `kind: 'wood'` 程序木纹（四根略具独立木纹尺度与温润手感，并保留浅色平剖面、较深弧背与端面切口的明暗区分及木刻短纹），同时将整块前景苇席与席边织条替换为确定性暖稻草／苇草编席贴图（`yut-materials.ts`，零 DOM 依赖，256×256 sRGB＋凹凸＋粗糙度贴图），以柔和横向草茎与克制经线压痕保持比木柶更沉静的哑光席面。原有木柶造型、棋盘 29 格、棋子与自由行棋机制全部保持不变；本轮仅为产品表面美术提升，不新增传统规则、占断或历史起源主张，文案、来源身份（`korean-yutnori`）、技术 ID 与存档兼容性保持不变，沿用既有核查记录，外链未重读。
