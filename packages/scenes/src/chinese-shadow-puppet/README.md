# 影偶小戏 / Chinese shadow puppet

## 2026-12-13 产品器物造型

影偶鸟翼的三处羽尖之间以短弧相连，保留羽尖和镂空的清楚折角。铰点、操杆和投影关系不动。

本次调整限于产品造型，保留原操作和存档。见[来源卡](../../../../content/traditions/chinese-shadow-puppet.md)与[本轮器形核查](../../../../docs/research/2026-12-13-forms-b.md)。

## 2026-12-12 器物显示

纸鸟原色块增加透光感，布幕中心暖亮、边缘收暗，木架沿构件方向显纹，灯罩提亮。这些调整只涉及产品美术。文化说明与读取状态沿用[来源卡](../../../../content/traditions/chinese-shadow-puppet.md)及[逐场核查](../../../../docs/research/2026-10-20-scene-narratives-a.md#chinese-shadow-puppet)。见[本组实现与验证](../../../../docs/research/2026-12-12-subjects-2.md)。


## 2026-11-06 Komorebi 默认画风

共享环境保留已校准的 Komorebi 光照与调色；按用户要求，本场背景树改用已有的椿形复叶枝叶模型。旧球状／锥形简模已从运行时删除，原树比较与加载失败也不再使用它们；Komorebi 树仍为可选树种。原灯火、主体器物、操作、文案、来源身份、引擎及存档保持，不新增地区物种或传统植物主张。分享与重置使用新的场景搭配。[替换范围、来源核查与验证](../../../../docs/research/2026-11-06-night-tree-retirement.md)。

## 2026-11-05 小物图标风格正式显示

默认柔和风格现使用连续明暗、减弱描边与柔和阴影，并参照本场图标在原色系内限幅校准明度/饱和度；保留既有材料、贴图、透光/反射及动态反馈。器形、部件、原创图案和动作不变。这些是产品美术参数，不增加传统材料工艺、寓意、规则或功效主张。来源绑定、标题、引擎版本及存档保持；文化外链未重新访问，沿用既有逐场核查支持范围和读取状态。[实际呈现、边界与验证](../../../../docs/research/2026-11-05-icon-style-rollout.md)。较早试做记录为其当时状态，本轮已正式接入。


## 当前产品收尾（2026-10-31）

进入独立的末尾静看／静候段后，使用柔和光泽变化（`glow`）；共享收尾不额外移动或转动目标，固定器物仍留在安放处。该段累计活动时间为3秒，减少动态为0.6秒并关闭共享收尾的位移／旋转；进度结束自动完成，无须再点物件或辅助按钮。前面的真实操作和既有动作动画不包含在这3秒内。

本场目标：`bird`。

独立模块若提供原生写愿表单，输入框获得焦点、IME组合输入或存在非空白未提交草稿时暂停自动计时，保留文字；明确提交仍沿用原保存路径。App继续在动作完成后提供可选祈愿，不把文字输入变成完成门槛。

暂停、失焦或页面隐藏时不计时；退出销毁不补发完成。恢复到原末尾静看检查点会重新播放收尾，已完成存档不重复奖励；尚未完成的物件操作保持原验收。

来源继续使用 `chinese-shadow-puppet`，文化支持范围不变。3秒、0.6秒、柔光、轻摆、轻浮及自动结算均为产品表现，不是传统期限、仪式动作或功效。较早记录中的“再点静看／静听／静立”及以该点按结算的说明不再是当前完成条件。现有文化事实、外链读取状态、技术ID、引擎版本与存档格式保持；逐场范围与验证边界见[自动收尾集中记录](../../../../docs/research/2026-10-31-automatic-quiet-endings.md)。

## 2026-10-19 来源核查修正

现关联改为直接对应器物、工艺或节庆行为的专卡。原地区或宗教总卡不足以单独证明本场景的文化来源；具体证据及产品动作边界见下方审阅记录。

当前来源：`content/traditions/chinese-shadow-puppet.md`。核查依据与原关联的问题见[全场景来源审阅](../../../../docs/research/2026-10-19-scene-culture-audit.md)。


This is an original, contemporary public craft appreciation scene. Its small freestanding timber theatre contains a pierced paper bird, one wing hinge, two attached control rods, a visible lamp and a warm cloth screen. It is not a traditional character, complete performance, religious ceremony, or a claim of efficacy.

## Source and interpretation

[UNESCO, Chinese shadow puppetry, nomination 00421](https://ich.unesco.org/en/RL/chinese-shadow-puppetry-00421), checked 2026-10-15, describes colourful leather or paper figures, rod manipulation, movable joints and a backlit translucent cloth screen. Those broad craft features inform this original bird. No source images, music, recorded performance, traditional character design or third-party assets are copied. The current source card is `chinese-shadow-puppet`, directly documenting the puppet craft and performance.

The backstage view deliberately shows the physical order lamp → puppet → cloth. The screen is rendered as a warm unlit textile gradient to keep its projection readable under the application's cel lighting. The shadow is a geometric point-light projection of the actual current source triangles, clipped to the cloth rectangle. Body and wing cutouts, hinge and rods all contribute to it. Its uniform warm-brown shadow colour is a readability choice; it does not simulate translucent leather colour transmission or a finite lamp's penumbra.

## Interaction and checkpoints

0. Lift the main rod with an upward drag.
1. Move the wing rod right to rotate the jointed wing.
2. Tap the bird to quietly observe, or explicitly submit an optional written wish.
3. Completed pose.

Checkpoints restore silently. Returning visits do not mount a wish writer. Drafts are never saved by observation, restore or return. A native 44px action button supports Enter/Space. The real object grips own the drag, including on touch, and cancellation restores the corresponding checkpoint pose. Accepted animation finishes before progress commits. Reduced motion settles at the same final pose.

## Capture contract

| Step | Mesh | Local cue anchor | Screen gesture |
| --- | --- | --- | --- |
| 0 | `shadow-main-grip` | `[0, 0, 0.075]` | `[0, -60]` |
| 1 | `shadow-wing-grip` | `[0, 0, 0.075]` | `[60, 0]` |
| 2 | `shadow-bird-body` | `[0.16, 0, 0.028]` | tap |

At least 40px along-axis travel is required; 60px reaches the authored pose. A valid owned pointerdown may finish at a displaced pointerup even when the browser omitted move events. Pure cross-axis, clear reverse, returned-to-start, cancelled and second-pointer gestures do not advance. Longer same-direction drags, gentle diagonals and 10–20px corrections remain valid. Cues target the nearest opaque rendered surface, not hidden planes.

## Verification

The scene tests use real Three geometry/raycasting and the actual wish writer, substituting only GPU rendering. They cover physical rod attachment, projection against independent lamp rays (including open holes), all-vertex portrait/desktop framing, nearest-surface cues, gesture rejection, pause/blur/capture loss, callback re-entry, atomic wish saving and exact-once resource disposal. Run `npm run test -w @wbr/scenes -- src/chinese-shadow-puppet/scene.test.ts` from the repository root.

## 2026-10-20 当前介绍核查

已按实际器物与用户提示扩充介绍。原创纸制彩鸟、单片关节翼、双操纵杆、灯与幕；提主杆→移翼杆→静看。

核查重点：形成时代仍不确定；不能把海宁声腔、蚕花戏或任一传统角色套给原创小鸟。没有完整剧目、乐队和戏班表演。

逐项证据、实际阅读位置和访问状态见[本轮介绍研究记录](../../../../docs/research/2026-10-20-scene-narratives-a.md#chinese-shadow-puppet)。


## 2026-10-23 共享方向容错

共享方向判定支持同向长拖、合理斜拖与10–20px的小幅纠正，到位后继续同向拖不会丢失成功资格；明显反向、退回起点、取消及多指仍不提交。保留本模块的真实起点、动作与主动结束／留言流程。仅调整产品技术容错，未改变器物、文化主张、动作顺序、来源归属、技术 ID 或存档。验证与文化影响边界见[本轮修复记录](../../../../docs/research/2026-10-23-scene-interaction-fixes.md)。


## 2026-10-28 光学材质技术更新

布幕保留 Basic 顶点色暖渐变，仅在原有颜色采样中叠加极小幅程序织纹变化；不增加纹理下载、网格细分或受光材质替换，实际镂空三角形的数学投影和亮灯孔保持。该项是显示近似，不声称实现布幕真实漫透射。

本轮为材质显示层技术变化，纸、布与有机表面保持不透明；几何、原有配色/印字、动作、完成条件、来源字段、标题、技术 ID 和存档兼容性不变。文化影响沿用[本 README 既有来源核查与产品边界](README.md)，未新增材料出处、传统步骤或信仰功效主张；技术实现不作为文化证据。统一方案、已读技术来源与验证范围见[本轮接入记录](../../../../docs/research/2026-10-28-ritual-optics-integration.md)。


## 2026-11-26 薄纸影艺与光学质感更新

按本场景既定的当代镂空纸鸟产品设定优化薄纸质感：将彩鸟主纸片厚度由 `0.026` 减薄至 `0.0044`（胸饰、鸟喙、尾羽、冠羽贴片层 `0.0032–0.0034`），收紧层叠间距与细巧铜铆钉/销节，并在原有外部轮廓与开孔覆盖范围内将简略椭圆洞精修为叶形与月牙镂空，叠加淡色切纸边与轻微羽尖弧度。纸鸟材质接入共享 `createRitualMaterial({ kind: 'paper', paper: { layout: 'sheet' } })` 及局部确定性 `DataTexture` 纸浆纤维与夜间背光微透贴图（保持不透明以维持射线命中契约），配合校准后的幕后暖灯与轻柔幕布回光在夜间呈现克制的薄纸透光层次；布幕叠加细密棉布经纬织纹，数学投影保持单网格精确开孔对齐与不透明渲染，以微距 Z 分层区分薄彩纸暖棕微透影与实木杆/铜件的更深不透明影。

本轮仅为当代纸艺道具的视觉与材质显示改进，保持全部用户可见文案、操作步骤、自动静看收尾、传统来源卡（`chinese-shadow-puppet`）、技术 ID 与存档格式不变；不借此声称传统皮影戏必须用纸或把当前纸鸟视作传统兽皮皮影，也不新增材质寓意或仪式规则主张。文化边界与核查依据沿用既有[全场景来源审阅](../../../../docs/research/2026-10-19-scene-culture-audit.md)及[本轮介绍研究记录](../../../../docs/research/2026-10-20-scene-narratives-a.md#chinese-shadow-puppet)。
