# 空竹轻扬

## 2026-12-13 产品器物造型

两根空竹杆的握柄两端各留一个圆肩，中间稍细。缠线沿握柄粗细调整，杆尖及牵线位置未动。

本次调整限于产品造型，保留原操作和存档。见[来源卡](../../../../content/traditions/chinese-diabolo.md)与[本轮器形核查](../../../../docs/research/2026-12-13-forms-b.md)。

## 2026-12-12 器物显示

木盖和轴边添木纹与环形明暗，手杆保持竹色，端面的色点和手柄缠线提亮。这些调整只涉及产品美术。文化说明与读取状态沿用[来源卡](../../../../content/traditions/chinese-diabolo.md)及[逐场核查](../../../../docs/research/2026-10-20-scene-narratives-a.md#chinese-diabolo)。见[本组实现与验证](../../../../docs/research/2026-12-12-subjects-2.md)。


## 2026-11-06 Komorebi 默认画风

共享环境默认启用已校准的 Komorebi 草地、光照与调色；按用户后续要求，背景树恢复原先逐场配置（原树及原有场景推荐），Komorebi 树仅作为调试台可选树种、选择后加载。分享、恢复与退出调试使用同一默认组合；夜景、没有植被的环境与器物主题树按原场景保留。这是产品背景美术统一，不新增植物地域、传统寓意或仪式规则；主题器物、动作、文案、来源身份、引擎和存档保持。[范围、来源核查与验证](../../../../docs/research/2026-11-06-komorebi-defaults.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


Original two-wheel bamboo/wood diabolo, hollow drum chambers with real side apertures and wooden caps, an axle, two handsticks and a visible cord. Three 60px drags raise the right stick to spin, spread the left stick for an assisted toss/catch, and lower the right stick to settle on the cord. After catching, the rotor keeps spinning: drag the left stick again (or choose 再抛一次) for another toss, or lower the right stick / choose 收杆结束 to finish. Repeat throws do not advance checkpoints or settle the visit again. Light pull ticks, a medium launch and a stronger catch follow the host's haptics toggle. The rotor separates from the cord in flight. Sunny soft-toon garden without added furniture.

The view omits hands and coordinates the objects through assisted paths. It is not a full rope-length/dynamics/acoustics simulation or a real-world acrobatics tutorial. No copied artifact imagery, efficacy claim, wish input or entry sound. Optional low settlement tone is interface feedback. Cultural scope and public sources: `content/traditions/chinese-diabolo.md`.

Silent checkpoints, real mesh hit tests, cancellation, pointer/callback ownership, keyboard equivalents and resource disposal follow the accepted scene contract. Evidence: `artifacts/chinese-diabolo/`.

## 2026-10-20 当前介绍核查

已按实际器物与用户提示扩充介绍。竹木双轮空竹、木轴、双杆细绳；提杆旋转→抛接（可重复）→收低停稳。

核查重点：明代证据非发明时间/发明人；不采用保健治疗主张；拖动阈值、抛接次数和反馈是简化，不是传统考级规则。

逐项证据、实际阅读位置和访问状态见[本轮介绍研究记录](../../../../docs/research/2026-10-20-scene-narratives-a.md#chinese-diabolo)。


## 2026-10-23 共享方向容错

共享方向判定支持同向长拖、合理斜拖与10–20px的小幅纠正，到位后继续同向拖不会丢失成功资格；明显反向、退回起点、取消及多指仍不提交。保留本模块的真实起点、动作与主动结束／留言流程。仅调整产品技术容错，未改变器物、文化主张、动作顺序、来源归属、技术 ID 或存档。验证与文化影响边界见[本轮修复记录](../../../../docs/research/2026-10-23-scene-interaction-fixes.md)。


## 默认推荐树木与暖阳配色（2026-11-05）

按用户指定，正式默认背景采用垂柳。配色默认采用暖阳小镇。这是考虑地区园林与季节的产品布景，不改变主题器物、动作或文化来源，也不表示该树是仪式必需植物；春景属于产品选景，不构成真实季节或仪式门槛。实际已读证据、对应范围与排除项见[地区树形记录](../../../../docs/research/2026-11-05-regional-tree-evidence.md)；默认启用与分享行为见[默认布景核查](../../../../docs/research/2026-11-05-environment-defaults.md)；树形与许可见[素材记录](../../../../assets/environments/trees/README.md)。

## 2026-11-22 交互绳线物理与抛接弧形改进

接入 `@wbr/scene-runtime/rapier-soft-body` 延迟加载的 33 粒子均匀边长软体绳驱动双杆间的空竹细绳，并补充棉绳纹理。提杆起转与收杆时双侧自由段呈现轻微自重垂弧与牵拉起伏，抛起腾空期间消除原先绕空中假想轴的尖角折弯、改以自然垂弧过渡，落回接住时加入阻尼弹性回弹；减少动态模式保持零 WASM 加载与静止解析弧形。手杆与空竹主体仍使用辅助路径，并非完整力学／声学模拟。此改动仅为产品物理与视觉表现改进，不改变文案、动作顺序、来源身份（`chinese-diabolo`）、技术 ID 或存档兼容性，沿用本 README 既有来源核查记录。
